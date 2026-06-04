const mongoose = require('mongoose');

const QuestionSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: ['mcq', 'structural'],
    required: true,
  },
  questionText: {
    type: String,
    required: true,
  },
  marks: {
    type: Number,
    required: true,
  },
  options: [
    {
      label: { type: String },
      text: { type: String },
    },
  ],
  correctAnswer: {
    type: String,
    default: null,
  },
  modelAnswer: {
    type: String,
    default: null,
  },
});

const ExamSchema = new mongoose.Schema({
  title: {
    type: String,
    required: [true, 'Exam title is required'],
    trim: true,
  },
  subject: {
    type: String,
    trim: true,
  },
  teacherId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  assignedStudents: [
    {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
    },
  ],
  questions: [QuestionSchema],
  startTime: {
    type: Date,
    required: [true, 'Start time is required'],
  },
  startTimeLocal: {
    type: String,
    default: null,
  },
  durationMinutes: {
    type: Number,
    required: [true, 'Duration is required'],
  },
  totalMarks: {
    type: Number,
    required: [true, 'Total marks is required'],
  },
  passMark: {
    type: Number,
    required: [true, 'Pass mark is required'],
  },
  status: {
    type: String,
    enum: ['draft', 'published', 'closed'],
    default: 'draft',
  },
  freezeDurationMins: {
    type: Number,
    default: 15,
  },
  resultsPublished: {
    type: Boolean,
    default: false,
  },
  createdAt: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Exam', ExamSchema);
