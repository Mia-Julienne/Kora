const express = require('express');
const router = express.Router();
const Submission = require('../models/Submission');
const Exam = require('../models/Exam');
const { protect, allowRoles } = require('../middleware/auth');
const { gradeMCQ } = require('../services/mcqGrader');
const { gradeStructuralAnswer } = require('../services/gradingService');
const { sendAdminNotification } = require('../utils/adminNotifier');

const pad = (value) => String(value).padStart(2, '0');

const formatLocalDateTime = (dateValue) => {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

const isClientWallTimeInExamWindow = ({ clientWallTime, examStart, examEnd }) => {
  if (!clientWallTime || typeof clientWallTime !== 'string') return false;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(clientWallTime)) return false;

  const normalizedClientTime = clientWallTime.length === 16 ? `${clientWallTime}:00` : clientWallTime;
  const localStart = formatLocalDateTime(examStart);
  const localEnd = formatLocalDateTime(examEnd);

  if (!localStart || !localEnd) return false;
  return normalizedClientTime >= localStart && normalizedClientTime <= localEnd;
};

const addMinutesToLocalDateTime = (localDateTime, minutes) => {
  if (!localDateTime || typeof localDateTime !== 'string') return null;
  const normalizedLocalDateTime = localDateTime.length === 16 ? `${localDateTime}:00` : localDateTime;
  const date = new Date(normalizedLocalDateTime);
  if (Number.isNaN(date.getTime())) return null;
  return formatLocalDateTime(new Date(date.getTime() + Number(minutes) * 60 * 1000));
};

const getClientWallTimeStatus = ({ clientWallTime, exam, examStart, examEnd }) => {
  if (!clientWallTime || typeof clientWallTime !== 'string') return null;
  if (!/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2})?$/.test(clientWallTime)) return null;

  const normalizedClientTime = clientWallTime.length === 16 ? `${clientWallTime}:00` : clientWallTime;
  const localStart = exam.startTimeLocal
    ? (exam.startTimeLocal.length === 16 ? `${exam.startTimeLocal}:00` : exam.startTimeLocal)
    : formatLocalDateTime(examStart);
  const localEnd = exam.startTimeLocal
    ? addMinutesToLocalDateTime(exam.startTimeLocal, exam.durationMinutes)
    : formatLocalDateTime(examEnd);

  if (!localStart || !localEnd) return null;
  if (normalizedClientTime < localStart) return 'before';
  if (normalizedClientTime > localEnd) return 'after';
  return 'active';
};

const getRemainingSecondsForExamWindow = (exam) => {
  const now = new Date();
  const examStart = new Date(exam.startTime);
  if (Number.isNaN(examStart.getTime())) return null;

  const totalSeconds = Number(exam.durationMinutes) * 60;
  if (now <= examStart) return totalSeconds;

  const elapsed = Math.floor((now.getTime() - examStart.getTime()) / 1000);
  if (elapsed >= totalSeconds) return totalSeconds;
  return Math.max(0, totalSeconds - elapsed);
};

const getRemainingSecondsForSubmission = (serverStartTime, durationMinutes) => {
  const now = new Date();
  const startTime = new Date(serverStartTime);
  if (Number.isNaN(startTime.getTime())) return null;

  const totalSeconds = Number(durationMinutes) * 60;
  const elapsed = Math.floor((now.getTime() - startTime.getTime()) / 1000);
  if (elapsed <= 0) return totalSeconds;
  if (elapsed >= totalSeconds) return 0;
  return totalSeconds - elapsed;
};

const getLateSeconds = (exam) => {
  const now = new Date();
  const examStart = new Date(exam.startTime);
  if (Number.isNaN(examStart.getTime())) return 0;

  const elapsed = Math.floor((now.getTime() - examStart.getTime()) / 1000);
  const totalSeconds = Number(exam.durationMinutes) * 60;
  if (elapsed <= 0 || elapsed >= totalSeconds) return 0;
  return elapsed;
};

router.post('/', protect, allowRoles('student'), async (req, res) => {
  const { examId, clientWallTime } = req.body;

  if (!examId) return res.status(400).json({ error: 'examId is required.' });

  try {
    const exam = await Exam.findById(examId);

    if (!exam) return res.status(404).json({ error: 'Exam not found.' });
    if (exam.status !== 'published') return res.status(400).json({ error: 'This exam is not available.' });

    const isAssigned = exam.assignedStudents.some((id) => id.toString() === req.user.userId);
    if (!isAssigned) return res.status(403).json({ error: 'You are not assigned to this exam.' });

    const now = new Date();
    const examStart = new Date(exam.startTime);
    const examEnd = new Date(examStart.getTime() + exam.durationMinutes * 60 * 1000);
    const clientWallTimeStatus = getClientWallTimeStatus({ clientWallTime, exam, examStart, examEnd });
    const clientWallTimeIsActive = clientWallTimeStatus === 'active' || isClientWallTimeInExamWindow({ clientWallTime, examStart, examEnd });

    if ((clientWallTimeStatus === 'before' || now < examStart) && !clientWallTimeIsActive) {
      return res.status(400).json({ error: 'This exam has not started yet.' });
    }

    const existing = await Submission.findOne({
      examId,
      studentId: req.user.userId,
      status: 'in_progress',
    });

    const safeQuestions = exam.questions.map(({ _id, type, questionText, marks, options }) => ({
      _id,
      type,
      questionText,
      marks,
      options: type === 'mcq' ? options : [],
    }));

    const remainingExamWindowSeconds = getRemainingSecondsForExamWindow(exam);
    if (remainingExamWindowSeconds === null) {
      return res.status(500).json({ error: 'Invalid exam schedule.' });
    }

    if (existing) {
      const restoredTimeLeft = getRemainingSecondsForSubmission(existing.serverStartTime, exam.durationMinutes);
      return res.status(200).json({
        message: 'Session restored.',
        submission: existing,
        questions: safeQuestions,
        serverStartTime: existing.serverStartTime,
        durationMinutes: exam.durationMinutes,
        timeLeftSeconds: restoredTimeLeft,
        lateSeconds: getLateSeconds(exam),
        freezeDurationMins: exam.freezeDurationMins,
        examTitle: exam.title,
      });
    }

    const submission = new Submission({
      examId,
      studentId: req.user.userId,
      status: 'in_progress',
      serverStartTime: new Date(),
    });

    await submission.save();

    const activeStudentCount = await Submission.countDocuments({ examId, status: 'in_progress' });

    sendAdminNotification({
      type: 'exam-started',
      title: 'Exam session started',
      message: `${req.user.name} started exam: ${exam.title}. Active students now sitting: ${activeStudentCount}.`,
      examId: exam._id.toString(),
      examTitle: exam.title,
      studentId: req.user.userId,
      studentName: req.user.name,
      role: req.user.role,
      metadata: {
        activeStudentCount,
      },
      timestamp: new Date().toISOString(),
    });

    return res.status(201).json({
      message: 'Exam session started.',
      submission,
      questions: safeQuestions,
      serverStartTime: submission.serverStartTime,
      durationMinutes: exam.durationMinutes,
      timeLeftSeconds: remainingExamWindowSeconds,
      lateSeconds: getLateSeconds(exam),
      freezeDurationMins: exam.freezeDurationMins,
      examTitle: exam.title,
    });
  } catch (err) {
    console.error('Start session error:', err);
    return res.status(500).json({ error: 'Server error starting exam session.' });
  }
});

router.put('/:id/save', protect, allowRoles('student'), async (req, res) => {
  const { mcqAnswers, structuralAnswers } = req.body;

  try {
    const submission = await Submission.findById(req.params.id);

    if (!submission) return res.status(404).json({ error: 'Submission not found.' });
    if (submission.studentId.toString() !== req.user.userId) return res.status(403).json({ error: 'Access denied.' });
    if (submission.status !== 'in_progress') return res.status(400).json({ error: 'Exam already submitted.' });

    if (mcqAnswers) submission.mcqAnswers = mcqAnswers;
    if (structuralAnswers) submission.structuralAnswers = structuralAnswers;

    await submission.save();
    return res.status(200).json({ message: 'Answers saved.' });
  } catch (err) {
    console.error('Auto-save error:', err);
    return res.status(500).json({ error: 'Server error saving answers.' });
  }
});

router.put('/:id/submit', protect, allowRoles('student'), async (req, res) => {
  const { mcqAnswers, structuralAnswers } = req.body;

  try {
    const submission = await Submission.findById(req.params.id);

    if (!submission) return res.status(404).json({ error: 'Submission not found.' });
    if (submission.studentId.toString() !== req.user.userId) return res.status(403).json({ error: 'Access denied.' });
    if (submission.status !== 'in_progress') return res.status(400).json({ error: 'Exam already submitted.' });

    const exam = await Exam.findById(submission.examId);
    if (!exam) return res.status(404).json({ error: 'Exam not found.' });

    if (mcqAnswers) submission.mcqAnswers = mcqAnswers;
    if (structuralAnswers) submission.structuralAnswers = structuralAnswers;

    const mcqScore = gradeMCQ(exam.questions, submission.mcqAnswers);
    submission.mcqScore = mcqScore;
    submission.totalScore = mcqScore;
    submission.submittedAt = new Date();
    submission.status = 'submitted';

    const structuralQuestions = exam.questions.filter((q) => q.type === 'structural');
    submission.aiScores = structuralQuestions.map((q) => ({
      questionId: q._id,
      score: 0,
      justification: '',
      status: 'pending',
    }));

    if (structuralQuestions.length === 0) {
      submission.status = 'published';
    }

    await submission.save();

    res.status(200).json({
      message: 'Exam submitted successfully.',
      mcqScore,
      totalMCQMarks: exam.questions.filter((q) => q.type === 'mcq').reduce((sum, q) => sum + q.marks, 0),
      structuralStatus: structuralQuestions.length === 0 ? 'not_required' : 'pending_ai_review',
      submittedAt: submission.submittedAt,
    });

    if (structuralQuestions.length === 0) return;

    setImmediate(async () => {
      try {
        for (const aiScore of submission.aiScores) {
          const question = exam.questions.id(aiScore.questionId);
          if (!question) continue;

          const studentAnswer = submission.structuralAnswers.find(
            (a) => a.questionId.toString() === aiScore.questionId.toString()
          );

          try {
            const result = await gradeStructuralAnswer(
              question.questionText,
              question.modelAnswer,
              studentAnswer?.text || '',
              question.marks
            );

            aiScore.score = result.score;
            aiScore.justification = result.justification;
            aiScore.status = 'ai_graded';
          } catch (gradingErr) {
            console.error(`AI grading failed for question ${aiScore.questionId}:`, gradingErr.message);
            aiScore.status = 'manual_review';
            aiScore.justification = 'AI grading failed. Please grade manually.';
          }
        }

        submission.finalStructuralScore = submission.aiScores
          .filter((score) => score.status === 'ai_graded' || score.status === 'teacher_approved')
          .reduce((sum, score) => sum + (score.teacherScore ?? score.score ?? 0), 0);
        submission.totalScore = submission.mcqScore + submission.finalStructuralScore;
        submission.status = submission.aiScores.some((score) => score.status === 'manual_review') ? 'ai_graded' : 'published';
        await submission.save();
        console.log(`AI grading complete for submission ${submission._id}`);
      } catch (err) {
        console.error('Async grading error:', err);
      }
    });
  } catch (err) {
    console.error('Submit exam error:', err);
    return res.status(500).json({ error: 'Server error submitting exam.' });
  }
});

router.get('/mine/:examId', protect, allowRoles('student'), async (req, res) => {
  try {
    const submission = await Submission.findOne({
      examId: req.params.examId,
      studentId: req.user.userId,
      status: { $ne: 'in_progress' },
    }).populate('examId', 'title subject resultsPublished passMark totalMarks');

    if (!submission) return res.status(404).json({ error: 'Submission not found.' });

    const canSeeResults = submission.examId.resultsPublished || submission.status === 'published';

    if (!canSeeResults) {
      const safeSubmission = submission.toObject();
      safeSubmission.mcqScore = undefined;
      safeSubmission.aiScores = undefined;
      safeSubmission.finalStructuralScore = undefined;
      safeSubmission.totalScore = undefined;
      return res.status(200).json({ submission: safeSubmission, resultsPublished: false });
    }

    return res.status(200).json({ submission, resultsPublished: true });
  } catch (err) {
    console.error('Get my submission error:', err);
    return res.status(500).json({ error: 'Server error fetching submission.' });
  }
});

router.get('/exam/:examId', protect, allowRoles('teacher', 'admin'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.examId);
    if (!exam) return res.status(404).json({ error: 'Exam not found.' });

    if (req.user.role === 'teacher' && exam.teacherId.toString() !== req.user.userId) {
      return res.status(403).json({ error: 'You do not own this exam.' });
    }

    const submissions = await Submission.find({ examId: req.params.examId })
      .populate('studentId', 'name email studentId')
      .sort({ submittedAt: -1 });

    return res.status(200).json({ submissions });
  } catch (err) {
    console.error('Get exam submissions error:', err);
    return res.status(500).json({ error: 'Server error fetching submissions.' });
  }
});

router.get('/:id', protect, async (req, res) => {
  try {
    const submission = await Submission.findById(req.params.id).populate('examId', 'title subject resultsPublished passMark totalMarks');

    if (!submission) return res.status(404).json({ error: 'Submission not found.' });

    if (req.user.role === 'student' && submission.studentId.toString() !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const canSeeResults = submission.examId.resultsPublished || submission.status === 'published';

    if (req.user.role === 'student' && !canSeeResults) {
      const safeSubmission = submission.toObject();
      safeSubmission.mcqScore = undefined;
      safeSubmission.aiScores = undefined;
      safeSubmission.finalStructuralScore = undefined;
      safeSubmission.totalScore = undefined;
      return res.status(200).json({ submission: safeSubmission, resultsPublished: false });
    }

    return res.status(200).json({ submission, resultsPublished: true });
  } catch (err) {
    console.error('Get submission error:', err);
    return res.status(500).json({ error: 'Server error fetching submission.' });
  }
});

router.put('/:id/approve-grade', protect, allowRoles('teacher'), async (req, res) => {
  const { questionId, score, note } = req.body;

  if (questionId === undefined || score === undefined) {
    return res.status(400).json({ error: 'questionId and score are required.' });
  }

  try {
    const submission = await Submission.findById(req.params.id);
    if (!submission) return res.status(404).json({ error: 'Submission not found.' });

    const exam = await Exam.findById(submission.examId);
    if (!exam) return res.status(404).json({ error: 'Exam not found.' });
    if (exam.teacherId.toString() !== req.user.userId) return res.status(403).json({ error: 'You do not own this exam.' });

    const aiScore = submission.aiScores.find((a) => a.questionId.toString() === questionId);
    if (!aiScore) return res.status(404).json({ error: 'AI score record not found.' });

    const question = exam.questions.id(questionId);
    const maxMarks = question ? question.marks : Infinity;
    const clampedScore = Math.max(0, Math.min(maxMarks, Number(score)));

    aiScore.teacherScore = clampedScore;
    aiScore.teacherNote = note || null;
    aiScore.status = 'teacher_approved';

    const approvedScores = submission.aiScores.filter((a) => a.status === 'teacher_approved');
    submission.finalStructuralScore = approvedScores.reduce((sum, a) => sum + (a.teacherScore || 0), 0);
    submission.totalScore = submission.mcqScore + submission.finalStructuralScore;

    await submission.save();
    return res.status(200).json({ message: 'Score approved.', totalScore: submission.totalScore });
  } catch (err) {
    console.error('Approve grade error:', err);
    return res.status(500).json({ error: 'Server error approving grade.' });
  }
});

router.put('/:id/bulk-approve', protect, allowRoles('teacher'), async (req, res) => {
  try {
    const submission = await Submission.findById(req.params.id);
    if (!submission) return res.status(404).json({ error: 'Submission not found.' });

    const exam = await Exam.findById(submission.examId);
    if (!exam) return res.status(404).json({ error: 'Exam not found.' });
    if (exam.teacherId.toString() !== req.user.userId) return res.status(403).json({ error: 'You do not own this exam.' });

    for (const aiScore of submission.aiScores) {
      if (aiScore.status === 'ai_graded') {
        aiScore.teacherScore = aiScore.score;
        aiScore.status = 'teacher_approved';
      }
    }

    submission.finalStructuralScore = submission.aiScores
      .filter((a) => a.status === 'teacher_approved')
      .reduce((sum, a) => sum + (a.teacherScore || 0), 0);

    submission.totalScore = submission.mcqScore + submission.finalStructuralScore;
    submission.status = 'published';

    await submission.save();
    return res.status(200).json({ message: 'All AI scores approved.', totalScore: submission.totalScore });
  } catch (err) {
    console.error('Bulk approve error:', err);
    return res.status(500).json({ error: 'Server error during bulk approval.' });
  }
});

router.post('/:id/cheat-event', protect, allowRoles('student'), async (req, res) => {
  const { type, thumbnail } = req.body;
  const validTypes = ['TAB_SWITCH', 'HEAD_TURN', 'FACE_ABSENT', 'CAMERA_BLUR', 'MULTIPLE_FACES', 'EXTENDED_INACTIVITY', 'SUSPICIOUS_RESUME', 'FORCE_FREEZE'];

  if (!type || !validTypes.includes(type)) {
    return res.status(400).json({ error: 'Invalid cheat event type.' });
  }

  try {
    const submission = await Submission.findById(req.params.id);
    if (!submission) return res.status(404).json({ error: 'Submission not found.' });
    if (submission.studentId.toString() !== req.user.userId) return res.status(403).json({ error: 'Access denied.' });

    const freezeTypes = ['TAB_SWITCH', 'HEAD_TURN', 'FACE_ABSENT', 'CAMERA_BLUR', 'MULTIPLE_FACES'];
    const freezeApplied = freezeTypes.includes(type);

    submission.cheatingEvents.push({ type, thumbnail: thumbnail || null, freezeApplied });
    await submission.save();

    return res.status(201).json({ message: 'Cheat event logged.', freezeApplied });
  } catch (err) {
    console.error('Cheat event error:', err);
    return res.status(500).json({ error: 'Server error logging cheat event.' });
  }
});

module.exports = router;
