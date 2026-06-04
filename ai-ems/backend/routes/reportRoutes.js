const express = require('express');
const router = express.Router();
const Submission = require('../models/Submission');
const Exam = require('../models/Exam');
const User = require('../models/User');
const { protect, allowRoles } = require('../middleware/auth');

router.get('/class/:examId', protect, allowRoles('teacher', 'admin'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.examId);
    if (!exam) return res.status(404).json({ error: 'Exam not found.' });

    if (req.user.role === 'teacher' && exam.teacherId.toString() !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const submissions = await Submission.find({
      examId: req.params.examId,
      status: { $in: ['submitted', 'ai_graded', 'published'] },
    }).populate('studentId', 'name email studentId');

    if (submissions.length === 0) {
      return res.status(200).json({ report: null, message: 'No submissions yet.' });
    }

    const scores = submissions.map((s) => s.totalScore || s.mcqScore || 0);
    const average = scores.reduce((a, b) => a + b, 0) / scores.length;
    const highest = Math.max(...scores);
    const lowest = Math.min(...scores);
    const passed = submissions.filter((s) => (s.totalScore || s.mcqScore) >= exam.passMark).length;

    const questionDifficulty = exam.questions
      .filter((q) => q.type === 'mcq')
      .map((q) => {
        const correct = submissions.filter((sub) =>
          sub.mcqAnswers.some(
            (a) => a.questionId.toString() === q._id.toString() && a.selected === q.correctAnswer
          )
        ).length;
        return {
          questionId: q._id,
          questionText: q.questionText.length > 60 ? `${q.questionText.substring(0, 60)}...` : q.questionText,
          correctRate: submissions.length > 0 ? Math.round((correct / submissions.length) * 100) : 0,
        };
      });

    const ranked = submissions
      .map((s) => ({
        student: s.studentId,
        mcqScore: s.mcqScore,
        structuralScore: s.finalStructuralScore,
        totalScore: s.totalScore || s.mcqScore,
        passed: (s.totalScore || s.mcqScore) >= exam.passMark,
        cheatEvents: s.cheatingEvents.length,
        submittedAt: s.submittedAt,
      }))
      .sort((a, b) => b.totalScore - a.totalScore);

    return res.status(200).json({
      report: {
        examTitle: exam.title,
        subject: exam.subject,
        totalStudents: submissions.length,
        totalMarks: exam.totalMarks,
        passMark: exam.passMark,
        average: Math.round(average * 10) / 10,
        highest,
        lowest,
        passRate: Math.round((passed / submissions.length) * 100),
        ranked,
        questionDifficulty,
      },
    });
  } catch (err) {
    console.error('Class report error:', err);
    return res.status(500).json({ error: 'Server error generating report.' });
  }
});

router.get('/student-results', protect, allowRoles('admin'), async (req, res) => {
  try {
    const { department, level, search } = req.query;
    const studentFilter = { role: 'student' };

    if (department) studentFilter.department = department;
    if (level) studentFilter.level = Number(level);
    if (search) {
      const queryRegex = { $regex: search, $options: 'i' };
      studentFilter.$or = [
        { name: queryRegex },
        { email: queryRegex },
        { studentId: queryRegex },
      ];
    }

    const students = await User.find(studentFilter)
      .select('name email studentId department level programme')
      .lean();

    const studentIds = students.map((student) => student._id);

    const submissions = await Submission.find({
      studentId: { $in: studentIds },
      status: { $in: ['submitted', 'ai_graded', 'published'] },
    })
      .populate('studentId', 'name email studentId department level programme')
      .populate('examId', 'title subject totalMarks passMark')
      .lean();

    const studentResults = {};

    for (const submission of submissions) {
      const studentKey = submission.studentId._id.toString();
      if (!studentResults[studentKey] || new Date(submission.submittedAt) > new Date(studentResults[studentKey].submittedAt)) {
        studentResults[studentKey] = submission;
      }
    }

    const results = Object.values(studentResults)
      .map((submission) => ({
        student: {
          id: submission.studentId._id.toString(),
          name: submission.studentId.name,
          email: submission.studentId.email,
          studentId: submission.studentId.studentId,
          department: submission.studentId.department,
          level: submission.studentId.level,
          programme: submission.studentId.programme,
        },
        exam: {
          id: submission.examId._id.toString(),
          title: submission.examId.title,
          subject: submission.examId.subject,
          passMark: submission.examId.passMark,
          totalMarks: submission.examId.totalMarks,
        },
        totalScore: submission.totalScore ?? submission.mcqScore,
        status: submission.status,
        submittedAt: submission.submittedAt,
      }))
      .sort((a, b) => (b.totalScore || 0) - (a.totalScore || 0));

    const scoreValues = results.map((row) => row.totalScore || 0);
    const totalStudents = results.length;
    const averageScore = totalStudents > 0 ? Math.round((scoreValues.reduce((sum, v) => sum + v, 0) / totalStudents) * 10) / 10 : 0;
    const highestScore = totalStudents > 0 ? Math.max(...scoreValues) : 0;
    const lowestScore = totalStudents > 0 ? Math.min(...scoreValues) : 0;

    return res.status(200).json({
      results,
      summary: {
        totalStudents,
        averageScore,
        highestScore,
        lowestScore,
      },
    });
  } catch (err) {
    console.error('Student results error:', err);
    return res.status(500).json({ error: 'Server error fetching student results.' });
  }
});

router.get('/institution', protect, allowRoles('admin'), async (req, res) => {
  try {
    const filter = {};
    if (req.query.from || req.query.to) {
      filter.createdAt = {};
      if (req.query.from) filter.createdAt.$gte = new Date(req.query.from);
      if (req.query.to) filter.createdAt.$lte = new Date(req.query.to);
    }

    const [
      totalExams,
      totalStudents,
      totalTeachers,
      totalSubmissions,
      allSubmissions,
    ] = await Promise.all([
      Exam.countDocuments(filter),
      User.countDocuments({ role: 'student' }),
      User.countDocuments({ role: 'teacher' }),
      Submission.countDocuments(),
      Submission.find().select('cheatingEvents totalScore mcqScore'),
    ]);

    const totalCheatEvents = allSubmissions.reduce((sum, s) => sum + s.cheatingEvents.length, 0);
    const submissionsWithScores = allSubmissions.filter((s) => (s.totalScore || s.mcqScore) > 0);
    const avgScore = submissionsWithScores.length > 0
      ? submissionsWithScores.reduce((sum, s) => sum + (s.totalScore || s.mcqScore), 0) / submissionsWithScores.length
      : 0;

    return res.status(200).json({
      report: {
        totalExams,
        totalStudents,
        totalTeachers,
        totalSubmissions,
        totalCheatEvents,
        averageScore: Math.round(avgScore * 10) / 10,
      },
    });
  } catch (err) {
    console.error('Institution report error:', err);
    return res.status(500).json({ error: 'Server error generating institution report.' });
  }
});

// Active exams with current in-progress student counts
router.get('/active-exams', protect, allowRoles('admin'), async (req, res) => {
  try {
    // find published exams
    const exams = await Exam.find({ status: 'published' }).select('title startTime durationMinutes assignedStudents').lean();

    const results = await Promise.all(
      exams.map(async (exam) => {
        const activeCount = await Submission.countDocuments({ examId: exam._id, status: 'in_progress' });
        const cheatEventsAgg = await Submission.aggregate([
          { $match: { examId: exam._id } },
          { $unwind: { path: '$cheatingEvents', preserveNullAndEmptyArrays: true } },
          { $group: { _id: null, totalCheatEvents: { $sum: { $cond: [{ $ifNull: ['$cheatingEvents', false] }, 1, 0] } } } },
        ]);
        const totalCheatEvents = cheatEventsAgg && cheatEventsAgg[0] ? cheatEventsAgg[0].totalCheatEvents : 0;
        const recentSubs = await Submission.find({ examId: exam._id }).select('studentId cheatingEvents status').populate('studentId', 'name email studentId').lean();
        const studentList = recentSubs.map((s) => ({ id: s.studentId?._id?.toString() || null, name: s.studentId?.name || 'Unknown', status: s.status, cheatEvents: Array.isArray(s.cheatingEvents) ? s.cheatingEvents.length : 0 }));
        return {
          id: exam._id.toString(),
          title: exam.title,
          startTime: exam.startTime,
          durationMinutes: exam.durationMinutes,
          assignedCount: Array.isArray(exam.assignedStudents) ? exam.assignedStudents.length : 0,
          activeCount,
          totalCheatEvents,
          students: studentList,
        };
      })
    );

    return res.status(200).json({ exams: results });
  } catch (err) {
    console.error('Active exams error:', err);
    return res.status(500).json({ error: 'Server error fetching active exams.' });
  }
});

router.get('/exam/:examId/live', protect, allowRoles('teacher', 'admin'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.examId).select('title startTime durationMinutes assignedStudents status teacherId').lean();
    if (!exam) return res.status(404).json({ error: 'Exam not found.' });

    if (req.user.role === 'teacher' && exam.teacherId?.toString() !== req.user.userId) {
      return res.status(403).json({ error: 'Access denied.' });
    }

    const submissions = await Submission.find({ examId: exam._id, status: 'in_progress' })
      .populate('studentId', 'name email studentId')
      .lean();

    const students = submissions.map((submission) => ({
      id: submission.studentId?._id?.toString() || null,
      name: submission.studentId?.name || 'Unknown Student',
      email: submission.studentId?.email || null,
      studentId: submission.studentId?.studentId || null,
      status: submission.status,
      cheatEventsCount: Array.isArray(submission.cheatingEvents) ? submission.cheatingEvents.length : 0,
      startedAt: submission.serverStartTime,
    }));

    const totalCheatEvents = students.reduce((sum, student) => sum + student.cheatEventsCount, 0);

    return res.status(200).json({
      exam: {
        id: exam._id.toString(),
        title: exam.title,
        startTime: exam.startTime,
        durationMinutes: exam.durationMinutes,
        assignedCount: Array.isArray(exam.assignedStudents) ? exam.assignedStudents.length : 0,
        status: exam.status,
      },
      activeCount: students.length,
      totalCheatEvents,
      students,
    });
  } catch (err) {
    console.error('Exam live details error:', err);
    return res.status(500).json({ error: 'Server error fetching exam live details.' });
  }
});

module.exports = router;
