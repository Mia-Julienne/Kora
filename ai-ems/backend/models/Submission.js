const mongoose = require('mongoose');

const CheatEventSchema = new mongoose.Schema({
  type: {
    type: String,
    enum: [
      'TAB_SWITCH',
      'HEAD_TURN',
      'FACE_ABSENT',
      'CAMERA_BLUR',
      'MULTIPLE_FACES',
      'EXTENDED_INACTIVITY',
      'SUSPICIOUS_RESUME',
      'FORCE_FREEZE',
    ],
    required: true,
  },
  timestamp: {
    type: Date,
    default: Date.now,
  },
  thumbnail: {
    type: String,
    default: null,
  },
  freezeApplied: {
    type: Boolean,
    default: false,
  },
});

const AiScoreSchema = new mongoose.Schema({
  questionId: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
  },
  score: {
    type: Number,
    default: 0,
  },
  justification: {
    type: String,
    default: '',
  },
  status: {
    type: String,
    enum: ['pending', 'ai_graded', 'teacher_approved', 'manual_review'],
    default: 'pending',
  },
  teacherScore: {
    type: Number,
    default: null,
  },
  teacherNote: {
    type: String,
    default: null,
  },
});

const SubmissionSchema = new mongoose.Schema({
  examId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Exam',
    required: true,
  },
  studentId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
  },
  mcqAnswers: [
    {
      questionId: mongoose.Schema.Types.ObjectId,
      selected: String,
    },
  ],
  structuralAnswers: [
    {
      questionId: mongoose.Schema.Types.ObjectId,
      text: String,
    },
  ],
  mcqScore: {
    type: Number,
    default: 0,
  },
  aiScores: [AiScoreSchema],
  finalStructuralScore: {
    type: Number,
    default: 0,
  },
  totalScore: {
    type: Number,
    default: 0,
  },
  cheatingEvents: [CheatEventSchema],
  submittedAt: {
    type: Date,
    default: null,
  },
  status: {
    type: String,
    enum: ['in_progress', 'submitted', 'ai_graded', 'published'],
    default: 'in_progress',
  },
  serverStartTime: {
    type: Date,
    default: Date.now,
  },
});

module.exports = mongoose.model('Submission', SubmissionSchema);
