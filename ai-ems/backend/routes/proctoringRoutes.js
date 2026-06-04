const express = require('express');
const router = express.Router();
const Submission = require('../models/Submission');
const Exam = require('../models/Exam');
const { protect, allowRoles } = require('../middleware/auth');

router.post('/event', protect, allowRoles('student'), async (req, res) => {
  const { submissionId, type, thumbnail } = req.body;
  const validTypes = [
    'TAB_SWITCH', 'HEAD_TURN', 'FACE_ABSENT',
    'CAMERA_BLUR', 'MULTIPLE_FACES',
    'EXTENDED_INACTIVITY', 'SUSPICIOUS_RESUME', 'FORCE_FREEZE',
  ];

  if (!submissionId || !type || !validTypes.includes(type)) {
    return res.status(400).json({ error: 'submissionId and valid type are required.' });
  }

  try {
    const submission = await Submission.findById(submissionId);
    if (!submission) return res.status(404).json({ error: 'Submission not found.' });
    if (submission.studentId.toString() !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const freezeTypes = ['TAB_SWITCH', 'HEAD_TURN', 'FACE_ABSENT', 'CAMERA_BLUR', 'MULTIPLE_FACES'];
    const freezeApplied = freezeTypes.includes(type) && submission.cheatingEvents.length >= 1;

    submission.cheatingEvents.push({
      type,
      thumbnail: thumbnail || null,
      freezeApplied,
    });

    await submission.save();

    return res.status(201).json({
      message: 'Cheat event logged.',
      totalEvents: submission.cheatingEvents.length,
      freezeApplied,
    });
  } catch (err) {
    console.error('Proctoring event error:', err);
    return res.status(500).json({ error: 'Server error logging event.' });
  }
});

router.get('/events/:submissionId', protect, allowRoles('teacher', 'admin'), async (req, res) => {
  try {
    const submission = await Submission.findById(req.params.submissionId)
      .populate('examId', 'title teacherId')
      .populate('studentId', 'name email studentId');

    if (!submission) return res.status(404).json({ error: 'Submission not found.' });

    if (req.user.role === 'teacher') {
      const teacherId = submission.examId?.teacherId?.toString();
      if (teacherId !== req.user.userId) {
        return res.status(403).json({ error: 'Access denied.' });
      }
    }

    return res.status(200).json({
      cheatingEvents: submission.cheatingEvents,
      totalEvents: submission.cheatingEvents.length,
      student: submission.studentId,
    });
  } catch (err) {
    console.error('Get proctoring events error:', err);
    return res.status(500).json({ error: 'Server error fetching events.' });
  }
});

router.get('/live/:examId', protect, allowRoles('teacher'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.examId);
    if (!exam) return res.status(404).json({ error: 'Exam not found.' });
    if (exam.teacherId.toString() !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const submissions = await Submission.find({
      examId: req.params.examId,
      status: 'in_progress',
    }).populate('studentId', 'name email studentId');

    const liveData = submissions.map((sub) => ({
      submissionId: sub._id,
      student: sub.studentId,
      cheatEventCount: sub.cheatingEvents.length,
      lastEvent: sub.cheatingEvents[sub.cheatingEvents.length - 1] || null,
      startedAt: sub.serverStartTime,
    }));

    return res.status(200).json({ liveStudents: liveData });
  } catch (err) {
    console.error('Live proctoring error:', err);
    return res.status(500).json({ error: 'Server error fetching live data.' });
  }
});

module.exports = router;
