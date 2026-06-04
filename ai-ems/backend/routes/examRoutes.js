const express = require('express');
const router = express.Router();
const mongoose = require('mongoose');
const Exam = require('../models/Exam');
const User = require('../models/User');
const { protect, allowRoles } = require('../middleware/auth');
const { sendAdminNotification } = require('../utils/adminNotifier');

const pad = (value) => String(value).padStart(2, '0');

const formatLocalDateTime = (dateValue) => {
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return null;

  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
};

router.post('/', protect, allowRoles('teacher', 'admin'), async (req, res) => {
  const { title, subject, startTime, startTimeLocal, durationMinutes, totalMarks, passMark, freezeDurationMins, teacherId } = req.body;

  if (!title || !startTime || !durationMinutes || !totalMarks || !passMark) {
    return res.status(400).json({ error: 'Title, startTime, durationMinutes, totalMarks, and passMark are required.' });
  }

  try {
    let assignedTeacherId = req.user.userId;
    if (req.user.role === 'admin' && teacherId && mongoose.Types.ObjectId.isValid(teacherId)) {
      const teacher = await User.findOne({ _id: teacherId, role: 'teacher' });
      if (teacher) assignedTeacherId = teacher._id.toString();
    }

    const exam = new Exam({
      title: title.trim(),
      subject: subject?.trim() || '',
      teacherId: assignedTeacherId,
      startTime: new Date(startTime),
      startTimeLocal: startTimeLocal || null,
      durationMinutes: Number(durationMinutes),
      totalMarks: Number(totalMarks),
      passMark: Number(passMark),
      freezeDurationMins: Number(freezeDurationMins) || 15,
      status: 'draft',
    });

    await exam.save();
    sendAdminNotification({
      type: 'exam-created',
      title: 'Exam created',
      message: `${req.user.name} created a new exam: ${exam.title}.`,
      examId: exam._id.toString(),
      examTitle: exam.title,
      teacherId: assignedTeacherId,
      teacherName: req.user.name,
      timestamp: new Date().toISOString(),
    });
    return res.status(201).json({ message: 'Exam created as draft.', exam });
  } catch (err) {
    console.error('Create exam error:', err);
    return res.status(500).json({ error: 'Server error creating exam.' });
  }
});

router.get('/', protect, allowRoles('teacher', 'admin'), async (req, res) => {
  try {
    const filter = req.user.role === 'teacher' ? { teacherId: req.user.userId } : {};
    const exams = await Exam.find(filter)
      .select('-questions.correctAnswer -questions.modelAnswer')
      .sort({ createdAt: -1 });

    return res.status(200).json({ exams });
  } catch (err) {
    console.error('Get exams error:', err);
    return res.status(500).json({ error: 'Server error fetching exams.' });
  }
});

router.get('/my-exams', protect, allowRoles('student'), async (req, res) => {
  try {
    const exams = await Exam.find({
      assignedStudents: { $in: [req.user.userId] },
      status: 'published',
    })
      .select('-questions.correctAnswer -questions.modelAnswer')
      .sort({ startTime: 1 })
      .lean();

    return res.status(200).json({
      exams: exams.map((exam) => ({
        ...exam,
        serverLocalStartTime: exam.startTimeLocal || formatLocalDateTime(exam.startTime),
      })),
    });
  } catch (err) {
    console.error('Get my-exams error:', err);
    return res.status(500).json({ error: 'Server error fetching your exams.' });
  }
});

router.get('/:id', protect, allowRoles('teacher', 'admin'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);

    if (!exam) return res.status(404).json({ error: 'Exam not found.' });

    if (req.user.role === 'teacher' && exam.teacherId.toString() !== req.user.userId) {
      return res.status(403).json({ error: 'You do not own this exam.' });
    }

    return res.status(200).json({ exam });
  } catch (err) {
    console.error('Get exam error:', err);
    return res.status(500).json({ error: 'Server error fetching exam.' });
  }
});

router.put('/:id', protect, allowRoles('teacher', 'admin'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);

    if (!exam) return res.status(404).json({ error: 'Exam not found.' });
    if (req.user.role === 'teacher' && exam.teacherId.toString() !== req.user.userId) return res.status(403).json({ error: 'You do not own this exam.' });
    if (exam.status === 'closed') return res.status(400).json({ error: 'Closed exams cannot be edited.' });

    const { title, subject, startTime, startTimeLocal, durationMinutes, totalMarks, passMark, freezeDurationMins } = req.body;

    if (title) exam.title = title.trim();
    if (subject !== undefined) exam.subject = subject.trim();
    if (startTime) exam.startTime = new Date(startTime);
    if (startTimeLocal !== undefined) exam.startTimeLocal = startTimeLocal || null;
    if (durationMinutes) exam.durationMinutes = Number(durationMinutes);
    if (totalMarks) exam.totalMarks = Number(totalMarks);
    if (passMark) exam.passMark = Number(passMark);
    if (freezeDurationMins) exam.freezeDurationMins = Number(freezeDurationMins);

    await exam.save();
    return res.status(200).json({ message: 'Exam updated.', exam });
  } catch (err) {
    console.error('Update exam error:', err);
    return res.status(500).json({ error: 'Server error updating exam.' });
  }
});

router.delete('/:id', protect, allowRoles('admin'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);

    if (!exam) return res.status(404).json({ error: 'Exam not found.' });

    await Exam.findByIdAndDelete(req.params.id);
    return res.status(200).json({ message: 'Exam deleted successfully.' });
  } catch (err) {
    console.error('Delete exam error:', err);
    return res.status(500).json({ error: 'Server error deleting exam.' });
  }
});

router.post('/:id/questions', protect, allowRoles('teacher', 'admin'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);

    if (!exam) return res.status(404).json({ error: 'Exam not found.' });
    if (req.user.role === 'teacher' && exam.teacherId.toString() !== req.user.userId) return res.status(403).json({ error: 'You do not own this exam.' });
    if (exam.status === 'closed') return res.status(400).json({ error: 'Cannot add questions to a closed exam.' });

    const { type, questionText, marks, options, correctAnswer, modelAnswer } = req.body;

    if (!type || !questionText || !marks) {
      return res.status(400).json({ error: 'type, questionText, and marks are required.' });
    }

    if (type === 'mcq') {
      if (!options || options.length !== 4) return res.status(400).json({ error: 'MCQ requires exactly 4 options.' });
      if (!correctAnswer) return res.status(400).json({ error: 'MCQ requires a correctAnswer (A, B, C, or D).' });
    }

    const question = {
      type,
      questionText: questionText.trim(),
      marks: Number(marks),
      options: type === 'mcq' ? options : [],
      correctAnswer: type === 'mcq' ? correctAnswer : null,
      modelAnswer: type === 'structural' ? (modelAnswer?.trim() || null) : null,
    };

    exam.questions.push(question);
    await exam.save();

    return res.status(201).json({ message: 'Question added.', question: exam.questions[exam.questions.length - 1] });
  } catch (err) {
    console.error('Add question error:', err);
    return res.status(500).json({ error: 'Server error adding question.' });
  }
});

router.put('/:id/questions/:questionId', protect, allowRoles('teacher', 'admin'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);

    if (!exam) return res.status(404).json({ error: 'Exam not found.' });
    if (req.user.role === 'teacher' && exam.teacherId.toString() !== req.user.userId) return res.status(403).json({ error: 'You do not own this exam.' });
    if (exam.status === 'closed') return res.status(400).json({ error: 'Cannot edit questions in a closed exam.' });

    const question = exam.questions.id(req.params.questionId);
    if (!question) return res.status(404).json({ error: 'Question not found.' });

    const { questionText, marks, options, correctAnswer, modelAnswer } = req.body;

    if (questionText) question.questionText = questionText.trim();
    if (marks) question.marks = Number(marks);
    if (options && question.type === 'mcq') question.options = options;
    if (correctAnswer && question.type === 'mcq') question.correctAnswer = correctAnswer;
    if (modelAnswer !== undefined && question.type === 'structural') question.modelAnswer = modelAnswer.trim();

    await exam.save();
    return res.status(200).json({ message: 'Question updated.', question });
  } catch (err) {
    console.error('Edit question error:', err);
    return res.status(500).json({ error: 'Server error editing question.' });
  }
});

router.delete('/:id/questions/:questionId', protect, allowRoles('teacher', 'admin'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);

    if (!exam) return res.status(404).json({ error: 'Exam not found.' });
    if (req.user.role === 'teacher' && exam.teacherId.toString() !== req.user.userId) return res.status(403).json({ error: 'You do not own this exam.' });
    if (exam.status === 'closed') return res.status(400).json({ error: 'Cannot delete questions from a closed exam.' });

    exam.questions = exam.questions.filter((q) => q._id.toString() !== req.params.questionId);

    await exam.save();
    return res.status(200).json({ message: 'Question deleted.' });
  } catch (err) {
    console.error('Delete question error:', err);
    return res.status(500).json({ error: 'Server error deleting question.' });
  }
});

router.post('/:id/publish', protect, allowRoles('teacher', 'admin'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);

    if (!exam) return res.status(404).json({ error: 'Exam not found.' });
    if (req.user.role === 'teacher' && exam.teacherId.toString() !== req.user.userId) return res.status(403).json({ error: 'You do not own this exam.' });
    if (exam.status !== 'draft') return res.status(400).json({ error: 'Exam is already published or closed.' });
    if (exam.questions.length === 0) return res.status(400).json({ error: 'Cannot publish an exam with no questions.' });

    exam.status = 'published';
    await exam.save();

    sendAdminNotification({
      type: 'exam-published',
      title: 'Exam published',
      message: `${req.user.name} published exam: ${exam.title}.`,
      examId: exam._id.toString(),
      examTitle: exam.title,
      teacherId: req.user.userId,
      teacherName: req.user.name,
      timestamp: new Date().toISOString(),
    });

    return res.status(200).json({ message: 'Exam published successfully.', exam });
  } catch (err) {
    console.error('Publish exam error:', err);
    return res.status(500).json({ error: 'Server error publishing exam.' });
  }
});

router.put('/:id/assign', protect, allowRoles('teacher', 'admin'), async (req, res) => {
  const { studentIds } = req.body;

  if (!Array.isArray(studentIds)) {
    return res.status(400).json({ error: 'studentIds must be an array.' });
  }

  const normalizedStudentIds = [...new Set(studentIds.map((studentId) => String(studentId)))];
  const invalidStudentIds = normalizedStudentIds.filter((studentId) => !mongoose.Types.ObjectId.isValid(studentId));

  if (invalidStudentIds.length > 0) {
    return res.status(400).json({ error: 'One or more selected students are invalid.' });
  }

  try {
    const exam = await Exam.findById(req.params.id);

    if (!exam) return res.status(404).json({ error: 'Exam not found.' });
    if (req.user.role === 'teacher' && exam.teacherId.toString() !== req.user.userId) return res.status(403).json({ error: 'You do not own this exam.' });

    const students = await User.find({ _id: { $in: normalizedStudentIds }, role: 'student' });
    const validIds = students.map((s) => s._id);

    exam.assignedStudents = validIds;
    await exam.save();

    return res.status(200).json({
      message: `${validIds.length} student(s) assigned.`,
      assignedCount: validIds.length,
      assignedStudentIds: validIds.map((id) => id.toString()),
      exam,
    });
  } catch (err) {
    console.error('Assign students error:', err);
    return res.status(500).json({ error: 'Server error assigning students.' });
  }
});

router.post('/:id/publish-results', protect, allowRoles('teacher', 'admin'), async (req, res) => {
  try {
    const exam = await Exam.findById(req.params.id);

    if (!exam) return res.status(404).json({ error: 'Exam not found.' });
    if (req.user.role === 'teacher' && exam.teacherId.toString() !== req.user.userId) return res.status(403).json({ error: 'You do not own this exam.' });

    exam.resultsPublished = true;
    await exam.save();

    sendAdminNotification({
      type: 'results-published',
      title: 'Exam results published',
      message: `${req.user.name} published results for exam: ${exam.title}.`,
      examId: exam._id.toString(),
      examTitle: exam.title,
      teacherId: req.user.role === 'teacher' ? req.user.userId : null,
      teacherName: req.user.name,
      role: req.user.role,
      timestamp: new Date().toISOString(),
    });

    return res.status(200).json({ message: 'Results published. Students can now view their scores.' });
  } catch (err) {
    console.error('Publish results error:', err);
    return res.status(500).json({ error: 'Server error publishing results.' });
  }
});

module.exports = router;
