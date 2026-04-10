const request = require('supertest');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');
const app = require('../app');
const StudentActivity = require('../models/StudentActivity');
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

describe('Student Input Frequency Statistics', () => {
  describe('calculateFrequencyData function', () => {
    test('should return empty array when events array is empty', async () => {
      const sessionData = {
        sessionId: 'test-session-empty',
        title: 'Test Session',
        teacherId: 'teacher1'
      };
      await new Session(sessionData).save();

      const response = await request(app)
        .get(`/api/replay/${sessionData.sessionId}/student/test-student-1/activity`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.frequencyData).toEqual([]);
      expect(response.body.totalInputs).toBe(0);
      expect(response.body.totalDeletes).toBe(0);
    });

    test('should return empty array when student activity does not exist', async () => {
      const sessionData = {
        sessionId: 'test-session-no-activity',
        title: 'Test Session',
        teacherId: 'teacher1'
      };
      await new Session(sessionData).save();

      const response = await request(app)
        .get(`/api/replay/${sessionData.sessionId}/student/non-existent-student/activity`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.frequencyData).toEqual([]);
      expect(response.body.events).toEqual([]);
    });

    test('should calculate frequency for single event', async () => {
      const sessionId = 'test-session-single';
      const studentId = 'student-single-event';
      
      await new Session({ sessionId, title: 'Test', teacherId: 'teacher1' }).save();
      
      const now = Date.now();
      await new StudentActivity({
        sessionId,
        studentId,
        events: [{ timestamp: now, type: 'input', position: { line: 1, column: 1 } }],
        totalInputs: 1,
        totalDeletes: 0
      }).save();

      const response = await request(app)
        .get(`/api/replay/${sessionId}/student/${studentId}/activity`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.frequencyData.length).toBe(1);
      expect(response.body.frequencyData[0].count).toBe(1);
      expect(response.body.totalInputs).toBe(1);
    });

    test('should calculate frequency for all events in single time window', async () => {
      const sessionId = 'test-session-window';
      const studentId = 'student-window';
      
      await new Session({ sessionId, title: 'Test', teacherId: 'teacher1' }).save();
      
      const now = Date.now();
      const events = [];
      for (let i = 0; i < 5; i++) {
        events.push({ timestamp: now + i * 1000, type: 'input', position: { line: 1, column: i } });
      }
      
      await new StudentActivity({
        sessionId,
        studentId,
        events,
        totalInputs: 5,
        totalDeletes: 0
      }).save();

      const response = await request(app)
        .get(`/api/replay/${sessionId}/student/${studentId}/activity`)
        .query({ windowSize: 60000 });

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.frequencyData.length).toBe(1);
      expect(response.body.frequencyData[0].count).toBe(5);
      expect(response.body.totalInputs).toBe(5);
    });

    test('should distribute events across multiple time windows', async () => {
      const sessionId = 'test-session-multi';
      const studentId = 'student-multi';
      
      await new Session({ sessionId, title: 'Test', teacherId: 'teacher1' }).save();
      
      const now = Date.now();
      const events = [];
      for (let i = 0; i < 3; i++) {
        events.push({ timestamp: now + i * 1000, type: 'input', position: { line: 1, column: i } });
      }
      for (let i = 0; i < 4; i++) {
        events.push({ timestamp: now + 70000 + i * 1000, type: 'input', position: { line: 2, column: i } });
      }
      
      await new StudentActivity({
        sessionId,
        studentId,
        events,
        totalInputs: 7,
        totalDeletes: 0
      }).save();

      const response = await request(app)
        .get(`/api/replay/${sessionId}/student/${studentId}/activity`)
        .query({ windowSize: 60000 });

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.frequencyData.length).toBe(2);
      expect(response.body.frequencyData[0].count).toBe(3);
      expect(response.body.frequencyData[1].count).toBe(4);
      expect(response.body.totalInputs).toBe(7);
    });

    test('should handle zero window size gracefully', async () => {
      const sessionId = 'test-session-zero';
      const studentId = 'student-zero';
      
      await new Session({ sessionId, title: 'Test', teacherId: 'teacher1' }).save();
      
      const now = Date.now();
      await new StudentActivity({
        sessionId,
        studentId,
        events: [
          { timestamp: now, type: 'input', position: { line: 1, column: 1 } },
          { timestamp: now + 1000, type: 'input', position: { line: 1, column: 2 } }
        ],
        totalInputs: 2,
        totalDeletes: 0
      }).save();

      const response = await request(app)
        .get(`/api/replay/${sessionId}/student/${studentId}/activity`)
        .query({ windowSize: 0 });

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.frequencyData.length).toBeGreaterThan(0);
    });

    test('session duration should be zero when there are no events', async () => {
      const sessionId = 'test-session-duration-zero';
      const studentId = 'student-duration-zero';
      
      await new Session({ sessionId, title: 'Test', teacherId: 'teacher1' }).save();
      
      await new StudentActivity({
        sessionId,
        studentId,
        events: [],
        totalInputs: 0,
        totalDeletes: 0,
        sessionDuration: 0
      }).save();

      const response = await request(app)
        .get(`/api/replay/${sessionId}/student/${studentId}/activity`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.sessionDuration).toBe(0);
    });

    test('should return correct session duration with very short session', async () => {
      const sessionId = 'test-session-short-duration';
      const studentId = 'student-short-duration';
      
      await new Session({ sessionId, title: 'Test', teacherId: 'teacher1' }).save();
      
      const now = Date.now();
      const events = [
        { timestamp: now, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: now + 100, type: 'input', position: { line: 1, column: 2 } }
      ];
      
      await new StudentActivity({
        sessionId,
        studentId,
        events,
        totalInputs: 2,
        totalDeletes: 0
      }).save();

      const response = await request(app)
        .get(`/api/replay/${sessionId}/student/${studentId}/activity`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.sessionDuration).toBe(100);
    });

    test('students overview should be empty when session has no student activity', async () => {
      const sessionId = 'test-session-overview-empty';
      await new Session({ sessionId, title: 'Test Session Overview', teacherId: 'teacher1' }).save();

      const response = await request(app)
        .get(`/api/replay/${sessionId}/students/overview`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.students).toEqual([]);
    });

    test('students overview should summarize all student activities', async () => {
      const sessionId = 'test-session-overview';
      await new Session({ sessionId, title: 'Test', teacherId: 'teacher1' }).save();

      await new StudentActivity({
        sessionId,
        studentId: 'student1',
        events: Array.from({ length: 10 }, () => ({ timestamp: Date.now(), type: 'input', position: { line: 0, column: 0 } })),
        totalInputs: 10,
        totalDeletes: 2
      }).save();

      await new StudentActivity({
        sessionId,
        studentId: 'student2',
        events: Array.from({ length: 5 }, () => ({ timestamp: Date.now(), type: 'delete', position: { line: 0, column: 0 } })),
        totalInputs: 3,
        totalDeletes: 5
      }).save();

      const response = await request(app)
        .get(`/api/replay/${sessionId}/students/overview`);

      expect(response.statusCode).toBe(200);
      expect(response.body.success).toBe(true);
      expect(response.body.students.length).toBe(2);
      
      const student1 = response.body.students.find(s => s.studentId === 'student1');
      const student2 = response.body.students.find(s => s.studentId === 'student2');
      
      expect(student1.totalInputs).toBe(10);
      expect(student1.totalDeletes).toBe(2);
      expect(student2.totalInputs).toBe(3);
      expect(student2.totalDeletes).toBe(5);
    });
  });
});
