const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../app');
const Session = require('../models/Session');

let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const uri = mongoServer.getUri();
  await mongoose.connect(uri);
});

afterAll(async () => {
  await mongoose.connection.dropDatabase();
  await mongoose.connection.close();
  await mongoServer.stop();
});

afterEach(async () => {
  const collections = mongoose.connection.collections;
  for (const key in collections) {
    await collections[key].deleteMany({});
  }
});

describe('Session Management', () => {
  describe('Create Session', () => {
    test('should create a new session with valid data', async () => {
      const sessionData = {
        title: 'Test Session',
        language: 'python',
        initialContent: 'print("hello")',
        teacherId: 'teacher123'
      };

      const response = await request(app)
        .post('/api/sessions')
        .send(sessionData);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.session.sessionId).toBeDefined();
      expect(response.body.session.title).toBe(sessionData.title);
      expect(response.body.session.language).toBe(sessionData.language);
    });

    test('should create session with default values when no data provided', async () => {
      const response = await request(app)
        .post('/api/sessions')
        .send({});

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.session.title).toBe('未命名会话');
      expect(response.body.session.language).toBe('javascript');
    });

    test('should return 500 with invalid database operations', async () => {
      const originalFindOne = Session.findOne;
      Session.findOne = jest.fn().mockRejectedValue(new Error('Database error'));

      const response = await request(app)
        .get('/api/sessions/any-id');

      expect(response.statusCode).toBe(500);
      expect(response.body.success).toBe(false);
      
      Session.findOne = originalFindOne;
    });
  });

  describe('Query Session', () => {
    test('should get session by valid sessionId', async () => {
      const createResponse = await request(app)
        .post('/api/sessions')
        .send({ title: 'Query Test' });

      const sessionId = createResponse.body.session.sessionId;

      const getResponse = await request(app)
        .get(`/api/sessions/${sessionId}`);

      expect(getResponse.statusCode).toBe(200);
      expect(getResponse.body.success).toBe(true);
      expect(getResponse.body.session.sessionId).toBe(sessionId);
      expect(getResponse.body.session.title).toBe('Query Test');
    });

    test('should return 404 when session does not exist', async () => {
      const response = await request(app)
        .get('/api/sessions/non-existent-id');

      expect(response.statusCode).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('会话不存在');
    });

    test('should get all sessions by teacherId', async () => {
      const teacherId = 'teacher-query-test';
      
      await request(app).post('/api/sessions').send({ teacherId, title: 'Session 1' });
      await request(app).post('/api/sessions').send({ teacherId, title: 'Session 2' });

      const response = await request(app)
        .get(`/api/sessions/teacher/${teacherId}`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.sessions.length).toBe(2);
    });

    test('should return empty array when teacher has no sessions', async () => {
      const response = await request(app)
        .get('/api/sessions/teacher/no-sessions-teacher');

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.sessions.length).toBe(0);
    });
  });

  describe('Delete Session', () => {
    test('should delete session by valid sessionId', async () => {
      const createResponse = await request(app)
        .post('/api/sessions')
        .send({ title: 'Delete Test' });

      const sessionId = createResponse.body.session.sessionId;

      const deleteResponse = await request(app)
        .delete(`/api/sessions/${sessionId}`);

      expect(deleteResponse.statusCode).toBe(200);
      expect(deleteResponse.body.success).toBe(true);
      expect(deleteResponse.body.message).toBe('会话已删除');

      const getResponse = await request(app)
        .get(`/api/sessions/${sessionId}`);

      expect(getResponse.statusCode).toBe(404);
    });

    test('should return success even when deleting non-existent session', async () => {
      const response = await request(app)
        .delete('/api/sessions/non-existent-delete-id');

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('会话已删除');
    });
  });
});
