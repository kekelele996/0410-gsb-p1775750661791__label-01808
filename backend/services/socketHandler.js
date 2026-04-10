const { v4: uuidv4 } = require('uuid');
const Session = require('../models/Session');
const StudentActivity = require('../models/StudentActivity');

// 存储活跃会话的房间信息
const activeRooms = new Map();

module.exports = (io, socket) => {
  // 加入会话房间
  socket.on('join-session', async ({ sessionId, userId, userType }) => {
    try {
      await socket.join(sessionId);
      
      // 记录房间信息
      if (!activeRooms.has(sessionId)) {
        activeRooms.set(sessionId, {
          sessionId,
          participants: new Map(),
          currentContent: ''
        });
      }
      
      const room = activeRooms.get(sessionId);
      room.participants.set(socket.id, { userId, userType });
      
      // 如果是学生，初始化活动记录
      if (userType === 'student') {
        let activity = await StudentActivity.findOne({ sessionId, studentId: userId });
        if (!activity) {
          activity = new StudentActivity({
            sessionId,
            studentId: userId,
            events: []
          });
          await activity.save();
        }
      }
      
      // 获取会话当前状态
      const session = await Session.findOne({ sessionId });
      if (session) {
        // 优先使用 currentContent，如果没有则使用 initialContent
        const content = session.currentContent || session.initialContent || '';
        // 发送当前内容给新加入的用户
        socket.emit('session-state', {
          content: content,
          operations: session.operations,
          language: session.language
        });
      }
      
      // 通知其他用户
      socket.to(sessionId).emit('user-joined', { userId, userType });
      
      console.log(`✅ 用户 ${userId} (${userType}) 加入会话 ${sessionId}`);
    } catch (error) {
      console.error('❌ 加入会话错误:', error);
      socket.emit('error', { message: '加入会话失败' });
    }
  });

  // 处理代码变更操作
  socket.on('code-change', async ({ sessionId, operation, userId, userType }) => {
    try {
      const room = activeRooms.get(sessionId);
      if (!room) {
        return socket.emit('error', { message: '会话不存在' });
      }

      // 添加时间戳和用户ID
      const operationWithMeta = {
        ...operation,
        timestamp: Date.now(),
        userId
      };

      // 更新房间中的当前内容（从操作计算）
      // 这里我们只保存操作，实际内容会在前端定期保存
      
      // 保存操作到数据库
      await Session.updateOne(
        { sessionId },
        {
          $push: { operations: operationWithMeta },
          $set: { updatedAt: new Date() }
        }
      );

      // 如果是学生操作，记录到活动分析
      if (userType === 'student') {
        await StudentActivity.updateOne(
          { sessionId, studentId: userId },
          {
            $push: {
              events: {
                timestamp: Date.now(),
                type: operation.type === 'insert' ? 'input' : 'delete',
                position: operation.position
              }
            },
            $inc: {
              totalInputs: operation.type === 'insert' ? 1 : 0,
              totalDeletes: operation.type === 'delete' ? 1 : 0
            },
            $set: { updatedAt: new Date() }
          }
        );
      }

      // 广播给房间内其他用户（除了发送者）
      socket.to(sessionId).emit('code-change', {
        operation: operationWithMeta,
        userId
      });

      console.log(`📝 会话 ${sessionId} 收到代码变更操作`);
    } catch (error) {
      console.error('❌ 处理代码变更错误:', error);
      socket.emit('error', { message: '保存操作失败' });
    }
  });

  // 请求回放数据
  socket.on('request-replay', async ({ sessionId, userId, startTime, endTime }) => {
    try {
      const session = await Session.findOne({ sessionId });
      if (!session) {
        return socket.emit('error', { message: '会话不存在' });
      }

      // 过滤指定时间范围的操作
      let operations = session.operations;
      if (startTime || endTime) {
        operations = session.operations.filter(op => {
          if (startTime && op.timestamp < startTime) return false;
          if (endTime && op.timestamp > endTime) return false;
          return true;
        });
      }

      socket.emit('replay-data', {
        sessionId,
        initialContent: session.initialContent,
        operations,
        language: session.language
      });

      console.log(`🎬 发送回放数据给用户 ${userId}`);
    } catch (error) {
      console.error('❌ 获取回放数据错误:', error);
      socket.emit('error', { message: '获取回放数据失败' });
    }
  });

  // 请求学生活动数据
  socket.on('request-student-activity', async ({ sessionId, studentId }) => {
    try {
      const activity = await StudentActivity.findOne({ sessionId, studentId });
      if (!activity) {
        return socket.emit('student-activity', {
          sessionId,
          studentId,
          events: [],
          frequencyData: []
        });
      }

      // 计算输入频率数据（按时间窗口）
      const frequencyData = calculateFrequencyData(activity.events);

      socket.emit('student-activity', {
        sessionId,
        studentId,
        events: activity.events,
        frequencyData,
        totalInputs: activity.totalInputs,
        totalDeletes: activity.totalDeletes
      });

      console.log(`📊 发送学生活动数据: ${studentId}`);
    } catch (error) {
      console.error('❌ 获取学生活动数据错误:', error);
      socket.emit('error', { message: '获取活动数据失败' });
    }
  });

  // 断开连接
  socket.on('disconnect', () => {
    // 清理房间信息
    for (const [sessionId, room] of activeRooms.entries()) {
      if (room.participants.has(socket.id)) {
        const { userId } = room.participants.get(socket.id);
        room.participants.delete(socket.id);
        
        // 如果房间为空，清理
        if (room.participants.size === 0) {
          activeRooms.delete(sessionId);
        } else {
          // 通知其他用户
          io.to(sessionId).emit('user-left', { userId });
        }
        break;
      }
    }
    console.log('👋 用户断开连接:', socket.id);
  });
};

// 计算输入频率数据（用于热力图）
function calculateFrequencyData(events, windowSize = 60000) { // 默认1分钟窗口
  if (!events || events.length === 0) return [];

  const sortedEvents = [...events].sort((a, b) => a.timestamp - b.timestamp);
  const startTime = sortedEvents[0].timestamp;
  const endTime = sortedEvents[sortedEvents.length - 1].timestamp;

  const windows = [];
  let currentWindow = startTime;

  while (currentWindow <= endTime) {
    const windowEnd = currentWindow + windowSize;
    const count = sortedEvents.filter(
      e => e.timestamp >= currentWindow && e.timestamp < windowEnd
    ).length;

    windows.push({
      time: currentWindow,
      count,
      intensity: Math.min(count / 10, 1) // 归一化到 0-1
    });

    currentWindow = windowEnd;
  }

  return windows;
}
