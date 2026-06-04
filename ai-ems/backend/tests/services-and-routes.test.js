const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const test = require('node:test');
const { gradeMCQ } = require('../services/mcqGrader');

const root = path.resolve(__dirname, '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('MCQ grader awards only matching answers and ignores missing answers', () => {
  const questions = [
    { _id: 'q1', type: 'mcq', correctAnswer: 'A', marks: 2 },
    { _id: 'q2', type: 'mcq', correctAnswer: 'C', marks: 3 },
    { _id: 'q3', type: 'structural', marks: 10 },
  ];
  const answers = [
    { questionId: 'q1', selected: 'A' },
    { questionId: 'q2', selected: 'B' },
  ];

  assert.equal(gradeMCQ(questions, answers), 2);
});

test('auth routes expose login, change-password, and me endpoints', () => {
  const source = read('routes/authRoutes.js');
  assert.match(source, /router\.post\('\/login'/);
  assert.match(source, /router\.post\('\/change-password', protect/);
  assert.match(source, /router\.get\('\/me', protect/);
  assert.match(source, /jwt\.sign/);
  assert.match(source, /comparePassword/);
});

test('user routes cover admin CRUD, stats, filtering, and password reset', () => {
  const source = read('routes/userRoutes.js');
  for (const snippet of [
    "router.get('/stats'",
    "router.get('/', protect",
    "router.post('/', protect",
    "router.put('/:id'",
    "router.delete('/:id'",
    "router.post('/:id/reset-password'",
    'req.query.search',
    'allowRoles(\'admin\', \'teacher\')',
  ]) {
    assert.ok(source.includes(snippet), snippet);
  }
});

test('exam routes cover creation, assignment, question editing, publishing, and student assigned exams', () => {
  const source = read('routes/examRoutes.js');
  for (const snippet of [
    "router.post('/', protect, allowRoles('teacher')",
    "router.get('/my-exams', protect, allowRoles('student')",
    "router.post('/:id/questions'",
    "router.put('/:id/questions/:questionId'",
    "router.delete('/:id/questions/:questionId'",
    "router.post('/:id/publish'",
    "router.put('/:id/assign'",
    "router.post('/:id/publish-results'",
    '-questions.correctAnswer -questions.modelAnswer',
  ]) {
    assert.ok(source.includes(snippet), snippet);
  }
});

test('submission routes cover start, restore, save, submit, grading, results, and proctoring fallback', () => {
  const source = read('routes/submissionRoutes.js');
  for (const snippet of [
    "router.post('/', protect, allowRoles('student')",
    "router.put('/:id/save'",
    "router.put('/:id/submit'",
    "router.get('/mine/:examId'",
    "router.get('/exam/:examId'",
    "router.put('/:id/approve-grade'",
    "router.put('/:id/bulk-approve'",
    "router.post('/:id/cheat-event'",
    'safeQuestions',
    'freezeDurationMins',
    'examTitle',
    'setImmediate',
  ]) {
    assert.ok(source.includes(snippet), snippet);
  }
});

test('proctoring, reporting, and socket modules expose Week 3 and Week 4 behavior', () => {
  const proctoring = read('routes/proctoringRoutes.js');
  const reports = read('routes/reportRoutes.js');
  const socket = read('sockets/proctoringSocket.js');

  for (const snippet of [
    "router.post('/event'",
    "router.get('/events/:submissionId'",
    "router.get('/live/:examId'",
    'thumbnail',
    'MULTIPLE_FACES',
  ]) {
    assert.ok(proctoring.includes(snippet), snippet);
  }

  for (const snippet of [
    "router.get('/class/:examId'",
    "router.get('/institution'",
    'questionDifficulty',
    'passRate',
    'totalCheatEvents',
  ]) {
    assert.ok(reports.includes(snippet), snippet);
  }

  for (const snippet of [
    'join-exam-session',
    'join-teacher-room',
    'student-cheat-alert',
    'student-heartbeat',
    'force-freeze',
    'terminate-exam',
    'student-escalation',
    'skipPersistence',
  ]) {
    assert.ok(socket.includes(snippet), snippet);
  }
});

test('server wires all routes, Socket.IO, health, JSON thumbnail limit, and admin seeding', () => {
  const source = read('server.js');
  for (const snippet of [
    "app.use('/api/auth'",
    "app.use('/api/users'",
    "app.use('/api/exams'",
    "app.use('/api/submissions'",
    "app.use('/api/proctoring'",
    "app.use('/api/reports'",
    "app.get('/health'",
    "express.json({ limit: '10mb' })",
    "require('./sockets/proctoringSocket')(io)",
    'seedAdmin',
  ]) {
    assert.ok(source.includes(snippet), snippet);
  }
});
