const mongoose = require('mongoose');

const OperationSchema = new mongoose.Schema({
  type: {
    type: String,
    required: true,
    enum: ['insert', 'delete', 'retain']
  },
  position: {
    line: Number,
    column: Number
  },
  text: String,
  length: Number,
  timestamp: {
    type: Number,
    required: true
  },
  userId: {
    type: String,
    required: true
  }
}, { _id: false });

const SessionSchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    unique: true
  },
  title: {
    type: String,
    default: '未命名会话'
  },
  language: {
    type: String,
    default: 'javascript'
  },
  initialContent: {
    type: String,
    default: ''
  },
  currentContent: {
    type: String,
    default: ''
  },
  operations: [OperationSchema],
  teacherId: {
    type: String,
    required: true
  },
  students: [{
    userId: String,
    joinedAt: Date
  }],
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// 索引优化
SessionSchema.index({ sessionId: 1 });
SessionSchema.index({ teacherId: 1 });
SessionSchema.index({ 'operations.timestamp': 1 });

module.exports = mongoose.model('Session', SessionSchema);
