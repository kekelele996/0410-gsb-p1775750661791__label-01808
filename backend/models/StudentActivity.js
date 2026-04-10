const mongoose = require('mongoose');

const InputEventSchema = new mongoose.Schema({
  timestamp: {
    type: Number,
    required: true
  },
  type: {
    type: String,
    enum: ['input', 'delete', 'paste', 'undo', 'redo']
  },
  position: {
    line: Number,
    column: Number
  }
}, { _id: false });

const StudentActivitySchema = new mongoose.Schema({
  sessionId: {
    type: String,
    required: true,
    index: true
  },
  studentId: {
    type: String,
    required: true,
    index: true
  },
  events: [InputEventSchema],
  totalInputs: {
    type: Number,
    default: 0
  },
  totalDeletes: {
    type: Number,
    default: 0
  },
  sessionDuration: {
    type: Number, // 毫秒
    default: 0
  },
  createdAt: {
    type: Date,
    default: Date.now
  },
  updatedAt: {
    type: Date,
    default: Date.now
  }
});

// 复合索引
StudentActivitySchema.index({ sessionId: 1, studentId: 1 });

module.exports = mongoose.model('StudentActivity', StudentActivitySchema);
