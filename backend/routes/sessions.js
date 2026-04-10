const express = require('express');
const { v4: uuidv4 } = require('uuid');
const Session = require('../models/Session');
const router = express.Router();

// 创建新会话
router.post('/', async (req, res) => {
  try {
    const { title, language, initialContent, teacherId } = req.body;
    
    const sessionId = uuidv4();
    const session = new Session({
      sessionId,
      title: title || '未命名会话',
      language: language || 'javascript',
      initialContent: initialContent || '',
      currentContent: initialContent || '', // 初始化当前内容
      teacherId: teacherId || 'anonymous',
      operations: []
    });

    await session.save();
    
    res.json({
      success: true,
      session: {
        sessionId,
        title: session.title,
        language: session.language,
        createdAt: session.createdAt
      }
    });
  } catch (error) {
    console.error('创建会话错误:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 获取会话信息
router.get('/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = await Session.findOne({ sessionId });
    
    if (!session) {
      return res.status(404).json({ success: false, error: '会话不存在' });
    }

    res.json({
      success: true,
      session: {
        sessionId: session.sessionId,
        title: session.title,
        language: session.language,
        initialContent: session.initialContent,
        currentContent: session.currentContent || session.initialContent,
        operationCount: session.operations.length,
        teacherId: session.teacherId,
        students: session.students,
        createdAt: session.createdAt,
        updatedAt: session.updatedAt
      }
    });
  } catch (error) {
    console.error('获取会话错误:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 获取教师的所有会话
router.get('/teacher/:teacherId', async (req, res) => {
  try {
    const { teacherId } = req.params;
    const sessions = await Session.find({ teacherId })
      .sort({ createdAt: -1 })
      .select('sessionId title language createdAt updatedAt')
      .limit(100);

    res.json({
      success: true,
      sessions
    });
  } catch (error) {
    console.error('获取教师会话错误:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 保存代码内容
router.put('/:sessionId/content', async (req, res) => {
  try {
    const { sessionId } = req.params;
    const { content } = req.body;
    
    await Session.updateOne(
      { sessionId },
      {
        $set: {
          currentContent: content || '',
          updatedAt: new Date()
        }
      }
    );
    
    res.json({ success: true, message: '代码已保存' });
  } catch (error) {
    console.error('保存代码错误:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

// 删除会话
router.delete('/:sessionId', async (req, res) => {
  try {
    const { sessionId } = req.params;
    await Session.deleteOne({ sessionId });
    
    res.json({ success: true, message: '会话已删除' });
  } catch (error) {
    console.error('删除会话错误:', error);
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;
