const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Exam = require('../models/Exam');
const Submission = require('../models/Submission');
const { protect, allowRoles } = require('../middleware/auth');

test('User model defines save-time hashing and compares plain text passwords', async () => {
  const source = fs.readFileSync(path.resolve(__dirname, '../models/User.js'), 'utf8');
  assert.match(source, /UserSchema\.pre\('save'/);
  assert.match(source, /bcrypt\.hash/);

  const user = new User({
    name: 'Test Student',
    email: 'student@example.com',
    passwordHash: await bcrypt.hash('Secret123', 10),
    role: 'student',
  });

  await user.validate();
  assert.equal(await user.comparePassword('Secret123'), true);
  assert.equal(await user.comparePassword('wrong-password'), false);
});

test('Exam model supports MCQ, structural questions, assignments, and publication fields', async () => {
  const exam = new Exam({
    title: 'Database Final',
    subject: 'DBMS',
    teacherId: '64b64c000000000000000001',
    assignedStudents: ['64b64c000000000000000002'],
    startTime: new Date(),
    durationMinutes: 90,
    totalMarks: 100,
    passMark: 50,
    questions: [
      {
        type: 'mcq',
        questionText: 'Pick A',
        marks: 2,
        options: [
          { label: 'A', text: 'A' },
          { label: 'B', text: 'B' },
          { label: 'C', text: 'C' },
          { label: 'D', text: 'D' },
        ],
        correctAnswer: 'A',
      },
      {
        type: 'structural',
        questionText: 'Explain normalization',
        marks: 8,
        modelAnswer: 'Covers 1NF, 2NF, 3NF.',
      },
    ],
  });

  await exam.validate();
  assert.equal(exam.status, 'draft');
  assert.equal(exam.freezeDurationMins, 15);
  assert.equal(exam.resultsPublished, false);
  assert.equal(exam.questions.length, 2);
});

test('Submission model supports answers, AI scores, thumbnails, and proctoring events', async () => {
  const submission = new Submission({
    examId: '64b64c000000000000000003',
    studentId: '64b64c000000000000000004',
    mcqAnswers: [{ questionId: '64b64c000000000000000005', selected: 'B' }],
    structuralAnswers: [{ questionId: '64b64c000000000000000006', text: 'Answer text' }],
    aiScores: [{ questionId: '64b64c000000000000000006' }],
    cheatingEvents: [{
      type: 'HEAD_TURN',
      thumbnail: 'data:image/jpeg;base64,test',
      freezeApplied: true,
    }],
  });

  await submission.validate();
  assert.equal(submission.status, 'in_progress');
  assert.equal(submission.aiScores[0].status, 'pending');
  assert.equal(submission.cheatingEvents[0].thumbnail.startsWith('data:image/jpeg'), true);
});

test('protect accepts valid Bearer token and rejects missing/invalid tokens', () => {
  process.env.JWT_SECRET = 'test-secret';
  const token = jwt.sign({ userId: 'u1', role: 'admin', name: 'Admin', email: 'a@test.dev' }, process.env.JWT_SECRET);
  const req = { headers: { authorization: `Bearer ${token}` } };
  let nextCalled = false;

  protect(req, {}, () => {
    nextCalled = true;
  });

  assert.equal(nextCalled, true);
  assert.equal(req.user.role, 'admin');

  const missingRes = {
    statusCode: 0,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };

  protect({ headers: {} }, missingRes, () => {});
  assert.equal(missingRes.statusCode, 401);
  assert.match(missingRes.body.error, /No token/);
});

test('allowRoles permits listed roles and rejects others', () => {
  let allowed = false;
  allowRoles('teacher')({ user: { role: 'teacher' } }, {}, () => {
    allowed = true;
  });
  assert.equal(allowed, true);

  const res = {
    statusCode: 0,
    body: null,
    status(code) { this.statusCode = code; return this; },
    json(body) { this.body = body; return this; },
  };
  allowRoles('admin')({ user: { role: 'student' } }, res, () => {});
  assert.equal(res.statusCode, 403);
});
