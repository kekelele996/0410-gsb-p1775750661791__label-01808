const request = require('supertest');
const express = require('express');
const { MongoMemoryServer } = require('mongodb-memory-server');
const mongoose = require('mongoose');
const StudentActivity = require('../models/StudentActivity');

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
  const replayRoutes = require('../routes/replay');
  app.use('/api/replay', replayRoutes);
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

describe('Student Input Frequency Statistics Module', () => {

  describe('Boundary Cases for Input Frequency Calculation', () => {

    test('should return empty frequency data when student has no activity', async () => {
      const sessionId = 'test_session_001';
      const studentId = 'student_no_activity';

      const response = await request(app)
        .get(`/api/replay/${sessionId}/student/${studentId}/activity`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.frequencyData).toEqual([]);
      expect(response.body.totalInputs).toBe(0);
      expect(response.body.totalDeletes).toBe(0);
    });

    test('should calculate frequency correctly with single input event', async () => {
      const sessionId = 'test_session_002';
      const studentId = 'student_single_event';

      await StudentActivity.create({
        sessionId,
        studentId,
        events: [
          { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } }
        ],
        totalInputs: 1,
        totalDeletes: 0
      });

      const response = await request(app)
        .get(`/api/replay/${sessionId}/student/${studentId}/activity`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.frequencyData.length).toBe(1);
      expect(response.body.frequencyData[0].count).toBe(1);
      expect(response.body.totalInputs).toBe(1);
    });

    test('should calculate frequency correctly with events in same time window', async () => {
      const sessionId = 'test_session_003';
      const studentId = 'student_same_window';

      const events = [];
      for (let i = 0; i < 15; i++) {
        events.push({ timestamp: i * 1000, type: 'input', position: { line: 1, column: i } });
      }

      await StudentActivity.create({
        sessionId,
        studentId,
        events,
        totalInputs: 15,
        totalDeletes: 0
      });

      const response = await request(app)
        .get(`/api/replay/${sessionId}/student/${studentId}/activity`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.frequencyData.length).toBe(1);
      expect(response.body.frequencyData[0].count).toBe(15);
      expect(response.body.frequencyData[0].intensity).toBe(1);
    });

    test('should calculate frequency correctly with events spanning multiple windows', async () => {
      const sessionId = 'test_session_004';
      const studentId = 'student_multi_window';

      const events = [
        { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: 30000, type: 'input', position: { line: 1, column: 2 } },
        { timestamp: 70000, type: 'input', position: { line: 1, column: 3 } },
        { timestamp: 130000, type: 'input', position: { line: 1, column: 4 } }
      ];

      await StudentActivity.create({
        sessionId,
        studentId,
        events,
        totalInputs: 4,
        totalDeletes: 0
      });

      const response = await request(app)
        .get(`/api/replay/${sessionId}/student/${studentId}/activity`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.frequencyData.length).toBe(3);
      expect(response.body.frequencyData[0].count).toBe(2);
      expect(response.body.frequencyData[1].count).toBe(1);
      expect(response.body.frequencyData[2].count).toBe(1);
    });

    test('should handle custom window size correctly', async () => {
      const sessionId = 'test_session_005';
      const studentId = 'student_custom_window';

      const events = [
        { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: 15000, type: 'input', position: { line: 1, column: 2 } },
        { timestamp: 35000, type: 'input', position: { line: 1, column: 3 } }
      ];

      await StudentActivity.create({
        sessionId,
        studentId,
        events,
        totalInputs: 3,
        totalDeletes: 0
      });

      const windowSize = 30000;
      const response = await request(app)
        .get(`/api/replay/${sessionId}/student/${studentId}/activity`)
        .query({ windowSize });

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.frequencyData.length).toBe(2);
      expect(response.body.frequencyData[0].count).toBe(2);
      expect(response.body.frequencyData[1].count).toBe(1);
    });

    test('should handle events with extremely high frequency (1000 events in short time)', async () => {
      const sessionId = 'test_session_006';
      const studentId = 'student_high_frequency';

      const events = [];
      for (let i = 0; i < 1000; i++) {
        events.push({ timestamp: i * 10, type: 'input', position: { line: 1, column: i } });
      }

      await StudentActivity.create({
        sessionId,
        studentId,
        events,
        totalInputs: 1000,
        totalDeletes: 0
      });

      const response = await request(app)
        .get(`/api/replay/${sessionId}/student/${studentId}/activity`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.frequencyData.length).toBe(1);
      expect(response.body.frequencyData[0].count).toBe(1000);
      expect(response.body.frequencyData[0].intensity).toBe(1);
    });

    test('should handle events spread over very long time period', async () => {
      const sessionId = 'test_session_007';
      const studentId = 'student_long_period';

      const events = [
        { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: 3600000, type: 'input', position: { line: 1, column: 2 } }
      ];

      await StudentActivity.create({
        sessionId,
        studentId,
        events,
        totalInputs: 2,
        totalDeletes: 0
      });

      const response = await request(app)
        .get(`/api/replay/${sessionId}/student/${studentId}/activity`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.frequencyData.length).toBe(61);
    });

    test('should handle events not in chronological order', async () => {
      const sessionId = 'test_session_008';
      const studentId = 'student_unsorted';

      const events = [
        { timestamp: 70000, type: 'input', position: { line: 1, column: 3 } },
        { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: 30000, type: 'input', position: { line: 1, column: 2 } }
      ];

      await StudentActivity.create({
        sessionId,
        studentId,
        events,
        totalInputs: 3,
        totalDeletes: 0
      });

      const response = await request(app)
        .get(`/api/replay/${sessionId}/student/${studentId}/activity`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.frequencyData.length).toBe(2);
      expect(response.body.frequencyData[0].count).toBe(2);
      expect(response.body.frequencyData[1].count).toBe(1);
    });

  });

  describe('Students Overview Edge Cases', () => {

    test('should return empty overview when session has no students', async () => {
      const sessionId = 'session_no_students';

      const response = await request(app)
        .get(`/api/replay/${sessionId}/students/overview`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.students).toEqual([]);
    });

    test('should return correct overview when session has multiple students', async () => {
      const sessionId = 'session_multi_students';

      await StudentActivity.create([
        {
          sessionId,
          studentId: 'student_1',
          events: [{ timestamp: 1000, type: 'input' }],
          totalInputs: 5,
          totalDeletes: 2
        },
        {
          sessionId,
          studentId: 'student_2',
          events: [{ timestamp: 2000, type: 'delete' }],
          totalInputs: 10,
          totalDeletes: 5
        }
      ]);

      const response = await request(app)
        .get(`/api/replay/${sessionId}/students/overview`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.students.length).toBe(2);
      
      const student1 = response.body.students.find(s => s.studentId === 'student_1');
      const student2 = response.body.students.find(s => s.studentId === 'student_2');
      
      expect(student1.totalInputs).toBe(5);
      expect(student1.totalDeletes).toBe(2);
      expect(student2.totalInputs).toBe(10);
      expect(student2.totalDeletes).toBe(5);
    });

  });

  describe('Operations Edge Cases', () => {

    test('should return 404 when session has no operations', async () => {
      const sessionId = 'session_no_operations';

      const response = await request(app)
        .get(`/api/replay/${sessionId}/operations`);

      expect(response.statusCode).toBe(404);
      expect(response.body.success).toBe(false);
      expect(response.body.error).toBe('会话不存在');
    });

  });

});
