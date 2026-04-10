const express = require('express');
const Session = require('../models/Session');
const StudentActivity = require('../models/StudentActivity');
const router = express.Router();

// 获取会话的所有操作（用于回放）
router.get('/:sessionId/operations', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { startTime, endTime, userId } = req.query;

    const session = await Session.findOne({ sessionId });
    if (!session) {
      return res.status(404).json({ success: false, error: '会话不存在' });
    }

    let operations = session.operations;

    // 过滤用户
    if (userId) {
      operations = operations.filter(op => op.userId === userId);
    }

    // 过滤时间范围
    if (startTime || endTime) {
      operations = operations.filter(op => {
        if (startTime && op.timestamp < parseInt(startTime)) return false;
        if (endTime && op.timestamp > parseInt(endTime)) return false;
        return true;
      });
    }

    res.json({
      success: true,
      sessionId,
      initialContent: session.initialContent,
      language: session.language,
      operations,
      totalOperations: operations.length
    });
  } catch (error) {
    console.error('获取操作序列错误:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 获取学生活动分析数据
router.get('/:sessionId/student/:studentId/activity', async (req, res) => {
  try {
    const { sessionId, studentId } = req.params;
    const { windowSize = 60000 } = req.query; // 默认1分钟窗口

    const activity = await StudentActivity.findOne({ sessionId, studentId });
    if (!activity) {
      return res.json({
        success: true,
        sessionId,
        studentId,
        events: [],
        frequencyData: [],
        totalInputs: 0,
        totalDeletes: 0
      });
    }

    // 计算输入频率数据
    const frequencyData = calculateFrequencyData(activity.events, parseInt(windowSize));

    res.json({
      success: true,
      sessionId,
      studentId,
      events: activity.events,
      frequencyData,
      totalInputs: activity.totalInputs,
      totalDeletes: activity.totalDeletes,
      sessionDuration: activity.sessionDuration || 
        (activity.events.length > 0 
          ? activity.events[activity.events.length - 1].timestamp - activity.events[0].timestamp
          : 0)
    });
  } catch (error) {
    console.error('获取学生活动数据错误:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 获取会话中所有学生的活动概览
router.get('/:sessionId/students/overview', async (req, res) => {
  try {
    const { sessionId } = req.params;

    const activities = await StudentActivity.find({ sessionId });
    
    const overview = activities.map(activity => ({
      studentId: activity.studentId,
      totalInputs: activity.totalInputs,
      totalDeletes: activity.totalDeletes,
      totalEvents: activity.events.length,
      sessionDuration: activity.sessionDuration || 
        (activity.events.length > 0 
          ? activity.events[activity.events.length - 1].timestamp - activity.events[0].timestamp
          : 0)
    }));

    res.json({
      success: true,
      sessionId,
      students: overview
    });
  } catch (error) {
    console.error('获取学生概览错误:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 计算输入频率数据
function calculateFrequencyData(events, windowSize = 60000) {
  if (!events || events.length === 0) return [];

  // 防止 windowSize <= 0 导致的无限死循环，最小设置为 1 秒
  const safeWindowSize = Math.max(parseInt(windowSize) || 1000, 1000);

  const sortedEvents = [...events].sort((a, b) => a.timestamp - b.timestamp);
  const startTime = sortedEvents[0].timestamp;
  const endTime = sortedEvents[sortedEvents.length - 1].timestamp;

  const windows = [];
  let currentWindow = startTime;

  while (currentWindow <= endTime) {
    const windowEnd = currentWindow + safeWindowSize;
    const count = sortedEvents.filter(
      e => e.timestamp >= currentWindow && e.timestamp < windowEnd
    ).length;

    windows.push({
      time: currentWindow,
      count,
      intensity: Math.min(count / 10, 1) // 归一化到 0-1，假设10次/分钟为最大值
    });

    currentWindow = windowEnd;
  }

  return windows;
}

module.exports = router;
