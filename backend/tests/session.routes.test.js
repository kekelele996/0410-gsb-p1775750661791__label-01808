const request = require('supertest');
const express = require('express');
const sessionRoutes = require('../routes/sessions');
const Session = require('../models/Session');

const app = express();
app.use(express.json());
app.use('/api/sessions', sessionRoutes);

describe('Session Management - Create Session', () => {
  test('should create a new session with all required fields provided', async () => {
    const requestBody = {
      title: 'Test Session',
      language: 'python',
      initialContent: 'print("hello")',
      teacherId: 'teacher-123'
    };

    const response = await request(app)
      .post('/api/sessions')
      .send(requestBody);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.session.title).toBe('Test Session');
    expect(response.body.session.language).toBe('python');
    expect(response.body.session.sessionId).toBeDefined();
  });

  test('should create a session with default values when optional fields are omitted', async () => {
    const requestBody = {
      teacherId: 'teacher-456'
    };

    const response = await request(app)
      .post('/api/sessions')
      .send(requestBody);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.session.title).toBe('未命名会话');
    expect(response.body.session.language).toBe('javascript');
    expect(response.body.session.sessionId).toBeDefined();
  });

  test('should create a session with empty string defaults when teacherId is not provided', async () => {
    const requestBody = {};

    const response = await request(app)
      .post('/api/sessions')
      .send(requestBody);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.session.title).toBe('未命名会话');
    expect(response.body.session.language).toBe('javascript');
  });
});

describe('Session Management - Query Session', () => {
  test('should return session details when querying an existing session', async () => {
    const session = new Session({
      sessionId: 'test-session-001',
      title: 'Existing Session',
      language: 'java',
      initialContent: 'public class Main {}',
      currentContent: 'public class Main { }',
      teacherId: 'teacher-789',
      students: [{ userId: 'student-001', joinedAt: new Date() }],
      operations: []
    });
    await session.save();

    const response = await request(app)
      .get('/api/sessions/test-session-001');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.session.sessionId).toBe('test-session-001');
    expect(response.body.session.title).toBe('Existing Session');
    expect(response.body.session.language).toBe('java');
    expect(response.body.session.operationCount).toBe(0);
    expect(response.body.session.students).toHaveLength(1);
  });

  test('should return 404 when querying a non-existent session', async () => {
    const response = await request(app)
      .get('/api/sessions/non-existent-session');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error).toBe('会话不存在');
  });

  test('should return all sessions for a specific teacher', async () => {
    const session1 = new Session({
      sessionId: 'session-001',
      title: 'Session 1',
      teacherId: 'teacher-abc',
      language: 'javascript'
    });
    const session2 = new Session({
      sessionId: 'session-002',
      title: 'Session 2',
      teacherId: 'teacher-abc',
      language: 'python'
    });
    const session3 = new Session({
      sessionId: 'session-003',
      title: 'Session 3',
      teacherId: 'teacher-xyz',
      language: 'java'
    });
    await session1.save();
    await session2.save();
    await session3.save();

    const response = await request(app)
      .get('/api/sessions/teacher/teacher-abc');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.sessions).toHaveLength(2);
  });

  test('should return empty array when teacher has no sessions', async () => {
    const response = await request(app)
      .get('/api/sessions/teacher/teacher-no-sessions');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.sessions).toEqual([]);
  });
});

describe('Session Management - Delete Session', () => {
  test('should successfully delete an existing session', async () => {
    const session = new Session({
      sessionId: 'session-to-delete',
      title: 'Session to Delete',
      teacherId: 'teacher-001',
      language: 'javascript'
    });
    await session.save();

    const response = await request(app)
      .delete('/api/sessions/session-to-delete');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('会话已删除');

    const deletedSession = await Session.findOne({ sessionId: 'session-to-delete' });
    expect(deletedSession).toBeNull();
  });

  test('should return success when deleting a non-existent session', async () => {
    const response = await request(app)
      .delete('/api/sessions/non-existent-session');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('会话已删除');
  });
});

describe('Session Management - Update Session Content', () => {
  test('should successfully update session content', async () => {
    const session = new Session({
      sessionId: 'session-update',
      title: 'Update Test',
      teacherId: 'teacher-001',
      initialContent: 'initial',
      currentContent: 'initial'
    });
    await session.save();

    const requestBody = {
      content: 'updated content'
    };

    const response = await request(app)
      .put('/api/sessions/session-update/content')
      .send(requestBody);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.message).toBe('代码已保存');

    const updatedSession = await Session.findOne({ sessionId: 'session-update' });
    expect(updatedSession.currentContent).toBe('updated content');
  });

  test('should handle empty content update', async () => {
    const session = new Session({
      sessionId: 'session-empty-update',
      title: 'Empty Update Test',
      teacherId: 'teacher-001',
      initialContent: 'content'
    });
    await session.save();

    const requestBody = {
      content: ''
    };

    const response = await request(app)
      .put('/api/sessions/session-empty-update/content')
      .send(requestBody);

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);

    const updatedSession = await Session.findOne({ sessionId: 'session-empty-update' });
    expect(updatedSession.currentContent).toBe('');
  });
});

describe('Session Management - Error Handling', () => {
  test('should handle database connection errors gracefully during session creation', async () => {
    const originalSave = Session.prototype.save;
    Session.prototype.save = jest.fn().mockRejectedValue(new Error('Database connection failed'));

    const requestBody = {
      title: 'Test Session',
      teacherId: 'teacher-001'
    };

    const response = await request(app)
      .post('/api/sessions')
      .send(requestBody);

    expect(response.status).toBe(500);
    expect(response.body.success).toBe(false);
    expect(response.body.error).toBe('Database connection failed');

    Session.prototype.save = originalSave;
  });

  test('should handle database errors during session query', async () => {
    const originalFindOne = Session.findOne;
    Session.findOne = jest.fn().mockRejectedValue(new Error('Query timeout'));

    const response = await request(app)
      .get('/api/sessions/test-session');

    expect(response.status).toBe(500);
    expect(response.body.success).toBe(false);
    expect(response.body.error).toBe('Query timeout');

    Session.findOne = originalFindOne;
  });

  test('should handle database errors during teacher sessions query', async () => {
    const originalFind = Session.find;
    const mockChain = {
      sort: jest.fn().mockReturnThis(),
      select: jest.fn().mockReturnThis(),
      limit: jest.fn().mockRejectedValue(new Error('Database error'))
    };
    Session.find = jest.fn().mockReturnValue(mockChain);

    const response = await request(app)
      .get('/api/sessions/teacher/teacher-001');

    expect(response.status).toBe(500);
    expect(response.body.success).toBe(false);
    expect(response.body.error).toBe('Database error');

    Session.find = originalFind;
  });

  test('should handle database errors during session deletion', async () => {
    const originalDeleteOne = Session.deleteOne;
    Session.deleteOne = jest.fn().mockRejectedValue(new Error('Delete operation failed'));

    const response = await request(app)
      .delete('/api/sessions/session-001');

    expect(response.status).toBe(500);
    expect(response.body.success).toBe(false);
    expect(response.body.error).toBe('Delete operation failed');

    Session.deleteOne = originalDeleteOne;
  });
});
