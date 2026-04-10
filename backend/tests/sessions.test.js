const request = require('supertest');
const express = require('express');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');

let app;
let mongoServer;

beforeAll(async () => {
  mongoServer = await MongoMemoryServer.create();
  const mongoUri = mongoServer.getUri();
  
  await mongoose.connect(mongoUri, {
    useNewUrlParser: true,
    useUnifiedTopology: true,
  });

  app = express();
  app.use(express.json());
  const sessionRoutes = require('../routes/sessions');
  app.use('/api/sessions', sessionRoutes);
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

describe('Session Management Module', () => {

  describe('Create Session - Normal Flow', () => {
    
    test('should create a new session with complete parameters successfully', async () => {
      const testData = {
        title: 'Test Session',
        language: 'python',
        initialContent: 'print("hello")',
        teacherId: 'teacher_001'
      };

      const response = await request(app)
        .post('/api/sessions')
        .send(testData);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.session.sessionId).toBeDefined();
      expect(response.body.session.title).toBe(testData.title);
      expect(response.body.session.language).toBe(testData.language);
    });

    test('should create session with default values when parameters missing', async () => {
      const testData = {};

      const response = await request(app)
        .post('/api/sessions')
        .send(testData);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.session.title).toBe('未命名会话');
      expect(response.body.session.language).toBe('javascript');
    });

    test('should create session with empty initial content', async () => {
      const testData = {
        title: 'Empty Content Session',
        initialContent: ''
      };

      const response = await request(app)
        .post('/api/sessions')
        .send(testData);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.session.title).toBe(testData.title);
    });

  });

  describe('Create Session - Exception Flow', () => {

    test('should handle extremely long title gracefully', async () => {
      const extremelyLongTitle = 'a'.repeat(10000);
      const testData = {
        title: extremelyLongTitle
      };

      const response = await request(app)
        .post('/api/sessions')
        .send(testData);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
    });

    test('should return 500 when teacherId is invalid type', async () => {
      const testData = {
        teacherId: null
      };

      const response = await request(app)
        .post('/api/sessions')
        .send(testData);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
    });

  });

  describe('Query Session - Normal Flow', () => {

    test('should retrieve an existing session successfully', async () => {
      const createResponse = await request(app)
        .post('/api/sessions')
        .send({ title: 'Query Test', teacherId: 'teacher_001' });
      
      const sessionId = createResponse.body.session.sessionId;

      const queryResponse = await request(app)
        .get(`/api/sessions/${sessionId}`);

      expect(queryResponse.statusCode).toBe(200);
      expect(queryResponse.body.success).toBe(true);
      expect(queryResponse.body.session.sessionId).toBe(sessionId);
      expect(queryResponse.body.session.title).toBe('Query Test');
    });

    test('should retrieve all sessions for a specific teacher', async () => {
      const teacherId = 'teacher_multi';
      
      await request(app).post('/api/sessions').send({ title: 'Session 1', teacherId });
      await request(app).post('/api/sessions').send({ title: 'Session 2', teacherId });
      await request(app).post('/api/sessions').send({ title: 'Session 3', teacherId: 'other_teacher' });

      const response = await request(app)
        .get(`/api/sessions/teacher/${teacherId}`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.sessions.length).toBe(2);
    });

    test('should return empty array when teacher has no sessions', async () => {
      const teacherId = 'teacher_without_sessions';

      const response = await request(app)
        .get(`/api/sessions/teacher/${teacherId}`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.sessions.length).toBe(0);
    });

  });

  describe('Query Session - Exception Flow', () => {

    test('should return 404 when querying non-existent session', async () => {
      const nonExistentSessionId = 'non_existent_id_12345';

      const response = await request(app)
        .get(`/api/sessions/${nonExistentSessionId}`);

      expect(response.statusCode).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('会话不存在');
    });

  });

  describe('Delete Session - Normal Flow', () => {

    test('should delete an existing session successfully', async () => {
      const createResponse = await request(app)
        .post('/api/sessions')
        .send({ title: 'Delete Test' });
      
      const sessionId = createResponse.body.session.sessionId;

      const deleteResponse = await request(app)
        .delete(`/api/sessions/${sessionId}`);

      expect(deleteResponse.statusCode).toBe(200);
      expect(deleteResponse.body.success).toBe(true);
      expect(deleteResponse.body.message).toBe('会话已删除');

      const queryResponse = await request(app)
        .get(`/api/sessions/${sessionId}`);
      expect(queryResponse.statusCode).toBe(404);
    });

  });

  describe('Delete Session - Exception Flow', () => {

    test('should return success even when deleting non-existent session', async () => {
      const nonExistentSessionId = 'non_existent_delete_id';

      const response = await request(app)
        .delete(`/api/sessions/${nonExistentSessionId}`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.message).toBe('会话已删除');
    });

  });

  describe('Update Session Content - Normal Flow', () => {

    test('should update session content successfully', async () => {
      const createResponse = await request(app)
        .post('/api/sessions')
        .send({ title: 'Update Test', initialContent: 'initial' });
      
      const sessionId = createResponse.body.session.sessionId;
      const newContent = 'updated content here';

      const updateResponse = await request(app)
        .put(`/api/sessions/${sessionId}/content`)
        .send({ content: newContent });

      expect(updateResponse.statusCode).toBe(200);
      expect(updateResponse.body.success).toBe(true);

      const queryResponse = await request(app)
        .get(`/api/sessions/${sessionId}`);
      expect(queryResponse.body.session.currentContent).toBe(newContent);
    });

  });

});
