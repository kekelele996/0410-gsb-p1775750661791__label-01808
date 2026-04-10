const request = require('supertest');
const express = require('express');
const replayRoutes = require('../routes/replay');
const Session = require('../models/Session');
const StudentActivity = require('../models/StudentActivity');

const app = express();
app.use(express.json());
app.use('/api/replay', replayRoutes);

describe('Replay Operations - Query Operations', () => {
  test('should return all operations for an existing session', async () => {
    const session = new Session({
      sessionId: 'replay-session-001',
      title: 'Replay Test',
      language: 'javascript',
      initialContent: 'const x = 1;',
      teacherId: 'teacher-001',
      operations: [
        { type: 'insert', position: { line: 1, column: 1 }, text: 'hello', timestamp: 1000, userId: 'student-001' },
        { type: 'delete', position: { line: 1, column: 1 }, length: 5, timestamp: 2000, userId: 'student-001' }
      ]
    });
    await session.save();

    const response = await request(app)
      .get('/api/replay/replay-session-001/operations');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.operations).toHaveLength(2);
    expect(response.body.totalOperations).toBe(2);
    expect(response.body.initialContent).toBe('const x = 1;');
  });

  test('should return 404 when querying operations for non-existent session', async () => {
    const response = await request(app)
      .get('/api/replay/non-existent-session/operations');

    expect(response.status).toBe(404);
    expect(response.body.success).toBe(false);
    expect(response.body.error).toBe('会话不存在');
  });

  test('should filter operations by userId when specified', async () => {
    const session = new Session({
      sessionId: 'filter-session',
      title: 'Filter Test',
      language: 'javascript',
      initialContent: '',
      teacherId: 'teacher-001',
      operations: [
        { type: 'insert', position: { line: 1, column: 1 }, text: 'a', timestamp: 1000, userId: 'student-001' },
        { type: 'insert', position: { line: 1, column: 2 }, text: 'b', timestamp: 2000, userId: 'student-002' },
        { type: 'insert', position: { line: 1, column: 3 }, text: 'c', timestamp: 3000, userId: 'student-001' }
      ]
    });
    await session.save();

    const response = await request(app)
      .get('/api/replay/filter-session/operations?userId=student-001');

    expect(response.status).toBe(200);
    expect(response.body.operations).toHaveLength(2);
    expect(response.body.operations.every(op => op.userId === 'student-001')).toBe(true);
  });

  test('should filter operations by time range when startTime and endTime are provided', async () => {
    const session = new Session({
      sessionId: 'time-filter-session',
      title: 'Time Filter Test',
      language: 'javascript',
      initialContent: '',
      teacherId: 'teacher-001',
      operations: [
        { type: 'insert', position: { line: 1, column: 1 }, text: 'a', timestamp: 1000, userId: 'student-001' },
        { type: 'insert', position: { line: 1, column: 2 }, text: 'b', timestamp: 2000, userId: 'student-001' },
        { type: 'insert', position: { line: 1, column: 3 }, text: 'c', timestamp: 3000, userId: 'student-001' },
        { type: 'insert', position: { line: 1, column: 4 }, text: 'd', timestamp: 4000, userId: 'student-001' }
      ]
    });
    await session.save();

    const response = await request(app)
      .get('/api/replay/time-filter-session/operations?startTime=1500&endTime=3500');

    expect(response.status).toBe(200);
    expect(response.body.operations).toHaveLength(2);
    expect(response.body.operations[0].timestamp).toBe(2000);
    expect(response.body.operations[1].timestamp).toBe(3000);
  });
});

describe('Student Activity - Input Frequency Statistics', () => {
  test('should return empty frequency data when student has no activity records', async () => {
    const session = new Session({
      sessionId: 'empty-activity-session',
      title: 'Empty Activity Test',
      language: 'javascript',
      teacherId: 'teacher-001',
      operations: []
    });
    await session.save();

    const response = await request(app)
      .get('/api/replay/empty-activity-session/student/student-no-activity/activity');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.events).toEqual([]);
    expect(response.body.frequencyData).toEqual([]);
    expect(response.body.totalInputs).toBe(0);
    expect(response.body.totalDeletes).toBe(0);
  });

  test('should calculate frequency data correctly with single event', async () => {
    const activity = new StudentActivity({
      sessionId: 'single-event-session',
      studentId: 'student-001',
      events: [
        { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } }
      ],
      totalInputs: 1,
      totalDeletes: 0
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/single-event-session/student/student-001/activity');

    expect(response.status).toBe(200);
    expect(response.body.frequencyData).toHaveLength(1);
    expect(response.body.frequencyData[0].count).toBe(1);
    expect(response.body.frequencyData[0].intensity).toBe(0.1);
  });

  test('should calculate frequency data correctly with events in same time window', async () => {
    const activity = new StudentActivity({
      sessionId: 'same-window-session',
      studentId: 'student-001',
      events: [
        { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: 5000, type: 'input', position: { line: 1, column: 2 } },
        { timestamp: 10000, type: 'input', position: { line: 1, column: 3 } },
        { timestamp: 15000, type: 'input', position: { line: 1, column: 4 } },
        { timestamp: 20000, type: 'input', position: { line: 1, column: 5 } }
      ],
      totalInputs: 5,
      totalDeletes: 0
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/same-window-session/student/student-001/activity?windowSize=60000');

    expect(response.status).toBe(200);
    expect(response.body.frequencyData).toHaveLength(1);
    expect(response.body.frequencyData[0].count).toBe(5);
    expect(response.body.frequencyData[0].intensity).toBe(0.5);
  });

  test('should calculate frequency data correctly with events spanning multiple time windows', async () => {
    const activity = new StudentActivity({
      sessionId: 'multi-window-session',
      studentId: 'student-001',
      events: [
        { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: 30000, type: 'input', position: { line: 1, column: 2 } },
        { timestamp: 65000, type: 'input', position: { line: 1, column: 3 } },
        { timestamp: 90000, type: 'input', position: { line: 1, column: 4 } },
        { timestamp: 125000, type: 'input', position: { line: 1, column: 5 } }
      ],
      totalInputs: 5,
      totalDeletes: 0
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/multi-window-session/student/student-001/activity?windowSize=60000');

    expect(response.status).toBe(200);
    expect(response.body.frequencyData).toHaveLength(3);
    expect(response.body.frequencyData[0].count).toBe(2);
    expect(response.body.frequencyData[1].count).toBe(2);
    expect(response.body.frequencyData[2].count).toBe(1);
  });

  test('should handle intensity normalization when event count exceeds threshold', async () => {
    const events = [];
    for (let i = 0; i < 15; i++) {
      events.push({
        timestamp: i * 1000,
        type: 'input',
        position: { line: 1, column: i + 1 }
      });
    }

    const activity = new StudentActivity({
      sessionId: 'high-intensity-session',
      studentId: 'student-001',
      events,
      totalInputs: 15,
      totalDeletes: 0
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/high-intensity-session/student/student-001/activity?windowSize=60000');

    expect(response.status).toBe(200);
    expect(response.body.frequencyData[0].intensity).toBe(1);
  });

  test('should handle unsorted events by sorting them chronologically', async () => {
    const activity = new StudentActivity({
      sessionId: 'unsorted-session',
      studentId: 'student-001',
      events: [
        { timestamp: 5000, type: 'input', position: { line: 1, column: 2 } },
        { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: 9000, type: 'input', position: { line: 1, column: 3 } },
        { timestamp: 3000, type: 'input', position: { line: 1, column: 4 } }
      ],
      totalInputs: 4,
      totalDeletes: 0
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/unsorted-session/student/student-001/activity?windowSize=60000');

    expect(response.status).toBe(200);
    expect(response.body.frequencyData).toHaveLength(1);
    expect(response.body.frequencyData[0].count).toBe(4);
  });

  test('should handle empty events array', async () => {
    const activity = new StudentActivity({
      sessionId: 'empty-events-session',
      studentId: 'student-001',
      events: [],
      totalInputs: 0,
      totalDeletes: 0
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/empty-events-session/student/student-001/activity');

    expect(response.status).toBe(200);
    expect(response.body.frequencyData).toEqual([]);
    expect(response.body.totalInputs).toBe(0);
    expect(response.body.totalDeletes).toBe(0);
  });

  test('should handle null events field gracefully', async () => {
    const activity = new StudentActivity({
      sessionId: 'null-events-session',
      studentId: 'student-001',
      events: null,
      totalInputs: 0,
      totalDeletes: 0
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/null-events-session/student/student-001/activity');

    expect(response.status).toBe(200);
    expect(response.body.frequencyData).toEqual([]);
  });

  test('should handle undefined events field gracefully', async () => {
    const activity = new StudentActivity({
      sessionId: 'undefined-events-session',
      studentId: 'student-001',
      totalInputs: 0,
      totalDeletes: 0
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/undefined-events-session/student/student-001/activity');

    expect(response.status).toBe(200);
    expect(response.body.frequencyData).toEqual([]);
  });

  test('should calculate session duration from events when not explicitly set', async () => {
    const activity = new StudentActivity({
      sessionId: 'duration-calc-session',
      studentId: 'student-001',
      events: [
        { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: 60000, type: 'input', position: { line: 1, column: 2 } },
        { timestamp: 120000, type: 'input', position: { line: 1, column: 3 } }
      ],
      totalInputs: 3,
      totalDeletes: 0
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/duration-calc-session/student/student-001/activity');

    expect(response.status).toBe(200);
    expect(response.body.sessionDuration).toBe(119000);
  });

  test('should return zero duration when no events exist', async () => {
    const activity = new StudentActivity({
      sessionId: 'zero-duration-session',
      studentId: 'student-001',
      events: [],
      totalInputs: 0,
      totalDeletes: 0
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/zero-duration-session/student/student-001/activity');

    expect(response.status).toBe(200);
    expect(response.body.sessionDuration).toBe(0);
  });

  test('should use explicit sessionDuration when available', async () => {
    const activity = new StudentActivity({
      sessionId: 'explicit-duration-session',
      studentId: 'student-001',
      events: [
        { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: 5000, type: 'input', position: { line: 1, column: 2 } }
      ],
      totalInputs: 2,
      totalDeletes: 0,
      sessionDuration: 3600000
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/explicit-duration-session/student/student-001/activity');

    expect(response.status).toBe(200);
    expect(response.body.sessionDuration).toBe(3600000);
  });

  test('should handle custom window size parameter', async () => {
    const activity = new StudentActivity({
      sessionId: 'custom-window-session',
      studentId: 'student-001',
      events: [
        { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: 15000, type: 'input', position: { line: 1, column: 2 } },
        { timestamp: 30000, type: 'input', position: { line: 1, column: 3 } },
        { timestamp: 45000, type: 'input', position: { line: 1, column: 4 } }
      ],
      totalInputs: 4,
      totalDeletes: 0
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/custom-window-session/student/student-001/activity?windowSize=30000');

    expect(response.status).toBe(200);
    expect(response.body.frequencyData).toHaveLength(2);
    expect(response.body.frequencyData[0].count).toBe(3);
    expect(response.body.frequencyData[1].count).toBe(1);
  });

  test('should handle very small window size', async () => {
    const activity = new StudentActivity({
      sessionId: 'small-window-session',
      studentId: 'student-001',
      events: [
        { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: 2000, type: 'input', position: { line: 1, column: 2 } },
        { timestamp: 5000, type: 'input', position: { line: 1, column: 3 } }
      ],
      totalInputs: 3,
      totalDeletes: 0
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/small-window-session/student/student-001/activity?windowSize=1000');

    expect(response.status).toBe(200);
    expect(response.body.frequencyData.length).toBeGreaterThanOrEqual(3);
  });

  test('should handle events at exact window boundaries', async () => {
    const activity = new StudentActivity({
      sessionId: 'boundary-session',
      studentId: 'student-001',
      events: [
        { timestamp: 0, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: 60000, type: 'input', position: { line: 1, column: 2 } },
        { timestamp: 120000, type: 'input', position: { line: 1, column: 3 } }
      ],
      totalInputs: 3,
      totalDeletes: 0
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/boundary-session/student/student-001/activity?windowSize=60000');

    expect(response.status).toBe(200);
    expect(response.body.frequencyData).toHaveLength(3);
    expect(response.body.frequencyData[0].count).toBe(1);
    expect(response.body.frequencyData[1].count).toBe(1);
    expect(response.body.frequencyData[2].count).toBe(1);
  });

  test('should include all event types in frequency calculation', async () => {
    const activity = new StudentActivity({
      sessionId: 'mixed-events-session',
      studentId: 'student-001',
      events: [
        { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: 2000, type: 'delete', position: { line: 1, column: 1 } },
        { timestamp: 3000, type: 'paste', position: { line: 1, column: 1 } },
        { timestamp: 4000, type: 'undo', position: { line: 1, column: 1 } },
        { timestamp: 5000, type: 'redo', position: { line: 1, column: 1 } }
      ],
      totalInputs: 3,
      totalDeletes: 1
    });
    await activity.save();

    const response = await request(app)
      .get('/api/replay/mixed-events-session/student/student-001/activity');

    expect(response.status).toBe(200);
    expect(response.body.frequencyData[0].count).toBe(5);
    expect(response.body.totalInputs).toBe(3);
    expect(response.body.totalDeletes).toBe(1);
  });
});

describe('Student Activity - Overview', () => {
  test('should return overview for all students in a session', async () => {
    const activity1 = new StudentActivity({
      sessionId: 'overview-session',
      studentId: 'student-001',
      events: [
        { timestamp: 1000, type: 'input', position: { line: 1, column: 1 } }
      ],
      totalInputs: 1,
      totalDeletes: 0
    });
    const activity2 = new StudentActivity({
      sessionId: 'overview-session',
      studentId: 'student-002',
      events: [
        { timestamp: 2000, type: 'input', position: { line: 1, column: 1 } },
        { timestamp: 3000, type: 'delete', position: { line: 1, column: 1 } }
      ],
      totalInputs: 1,
      totalDeletes: 1
    });
    await activity1.save();
    await activity2.save();

    const response = await request(app)
      .get('/api/replay/overview-session/students/overview');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.students).toHaveLength(2);
    expect(response.body.students[0].totalEvents).toBe(1);
    expect(response.body.students[1].totalEvents).toBe(2);
  });

  test('should return empty array when session has no student activities', async () => {
    const response = await request(app)
      .get('/api/replay/no-students-session/students/overview');

    expect(response.status).toBe(200);
    expect(response.body.success).toBe(true);
    expect(response.body.students).toEqual([]);
  });
});

describe('Replay Routes - Error Handling', () => {
  test('should handle database errors when querying operations', async () => {
    const originalFindOne = Session.findOne;
    Session.findOne = jest.fn().mockRejectedValue(new Error('Database error'));

    const response = await request(app)
      .get('/api/replay/test-session/operations');

    expect(response.status).toBe(500);
    expect(response.body.success).toBe(false);

    Session.findOne = originalFindOne;
  });

  test('should handle database errors when querying student activity', async () => {
    const originalFindOne = StudentActivity.findOne;
    StudentActivity.findOne = jest.fn().mockRejectedValue(new Error('Database error'));

    const response = await request(app)
      .get('/api/replay/test-session/student/student-001/activity');

    expect(response.status).toBe(500);
    expect(response.body.success).toBe(false);

    StudentActivity.findOne = originalFindOne;
  });

  test('should handle database errors when querying students overview', async () => {
    const originalFind = StudentActivity.find;
    StudentActivity.find = jest.fn().mockRejectedValue(new Error('Database error'));

    const response = await request(app)
      .get('/api/replay/test-session/students/overview');

    expect(response.status).toBe(500);
    expect(response.body.success).toBe(false);

    StudentActivity.find = originalFind;
  });
});
