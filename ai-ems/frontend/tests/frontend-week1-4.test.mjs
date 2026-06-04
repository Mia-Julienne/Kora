import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const read = (file) => fs.readFileSync(path.join(root, file), 'utf8');

test('Week 1 auth, providers, role redirects, API client, and protected layouts exist', () => {
  const auth = read('src/lib/auth.ts');
  const api = read('src/lib/api.ts');
  const rootPage = read('src/app/page.tsx');
  const providers = read('src/app/providers.tsx');
  const adminLayout = read('src/app/admin/layout.tsx');
  const teacherLayout = read('src/app/teacher/layout.tsx');
  const studentLayout = read('src/app/student/layout.tsx');

  assert.match(auth, /CredentialsProvider/);
  assert.match(auth, /\/api\/auth\/login/);
  assert.match(auth, /strategy:\s*'jwt'/);
  assert.match(api, /axios\.create/);
  assert.match(api, /getSession/);
  assert.match(api, /Authorization/);
  assert.match(rootPage, /redirect\('\/admin'\)/);
  assert.match(rootPage, /redirect\('\/teacher'\)/);
  assert.match(rootPage, /redirect\('\/student'\)/);
  assert.match(providers, /NextAuthSessionProvider/);
  assert.match(adminLayout, /role !== 'admin'/);
  assert.match(teacherLayout, /role !== 'teacher'/);
  assert.match(studentLayout, /role !== 'student'/);
});

test('Week 2 teacher exam builder, grading pages, and student assigned exams are wired', () => {
  const teacherExams = read('src/app/teacher/exams/page.tsx');
  const newExam = read('src/app/teacher/exams/new/page.tsx');
  const examDetail = read('src/app/teacher/exams/[id]/page.tsx');
  const grading = read('src/app/teacher/grading/[examId]/page.tsx');
  const student = read('src/app/student/page.tsx');

  for (const snippet of [
    '/api/exams',
    '/teacher/exams/new',
  ]) {
    assert.ok(teacherExams.includes(snippet), snippet);
  }

  assert.ok(newExam.includes("api.post('/api/exams'"));
  for (const snippet of [
    'openAddQuestion',
    'openEditQuestion',
    '/questions',
    '/publish',
    '/assign',
    'correctAnswer',
  ]) {
    assert.ok(examDetail.includes(snippet), snippet);
  }
  for (const snippet of [
    '/api/submissions/exam/',
    '/approve-grade',
    '/bulk-approve',
    '/publish-results',
  ]) {
    assert.ok(grading.includes(snippet), snippet);
  }
  assert.ok(student.includes('/api/exams/my-exams'));
  assert.ok(student.includes('/student/exam/'));
  assert.ok(student.includes('/student/results/'));
});

test('Week 3 sockets, reports, lockdown, inactivity, and result layouts are present', () => {
  const socketHook = read('src/hooks/useSocket.ts');
  const exam = read('src/app/student/exam/[examId]/page.tsx');
  const live = read('src/app/teacher/live/[examId]/page.tsx');
  const reports = read('src/app/teacher/reports/[examId]/page.tsx');
  const adminReports = read('src/app/admin/reports/page.tsx');
  const config = read('src/components/shared/dashboard-config.ts');

  assert.match(socketHook, /socket\.io-client/);
  assert.match(socketHook, /reconnection/);
  for (const snippet of [
    'visibilitychange',
    'fullscreenchange',
    'beforeunload',
    'student-heartbeat',
    'freeze-triggered',
    'exam-terminated',
    'EXTENDED_INACTIVITY',
  ]) {
    assert.ok(exam.includes(snippet), snippet);
  }
  for (const snippet of ['student-cheat-alert', 'force-freeze', 'terminate-exam', 'student-escalation']) {
    assert.ok(live.includes(snippet), snippet);
  }
  assert.ok(reports.includes('/api/reports/class/'));
  assert.ok(adminReports.includes('/api/reports/institution'));
  assert.ok(config.includes('/teacher/reports'));
  assert.ok(config.includes('/admin/reports'));
});

test('Week 4 camera proctoring, model files, PDF export, and Next config are present', () => {
  const faceHook = read('src/hooks/useFaceProctoring.ts');
  const cameraGate = read('src/components/exam/CameraGate.tsx');
  const proctoringCamera = read('src/components/exam/ProctoringCamera.tsx');
  const exam = read('src/app/student/exam/[examId]/page.tsx');
  const live = read('src/app/teacher/live/[examId]/page.tsx');
  const pdf = read('src/lib/exportPDF.ts');
  const nextConfig = read('next.config.js');

  for (const snippet of [
    "import('face-api.js')",
    'loadSsdMobilenetv1Model',
    'loadFaceLandmarkModel',
    'FACE_ABSENT',
    'MULTIPLE_FACES',
    'CAMERA_BLUR',
    'HEAD_TURN',
    'toDataURL',
  ]) {
    assert.ok(faceHook.includes(snippet), snippet);
  }

  assert.match(cameraGate, /getUserMedia/);
  assert.match(proctoringCamera, /canvasRef/);
  assert.match(exam, /CameraGate/);
  assert.match(exam, /ProctoringCamera/);
  assert.match(live, /lastThumbnail/);
  assert.match(pdf, /jspdf-autotable/);
  assert.match(pdf, /doc\.save/);
  assert.match(nextConfig, /canvas:\s*false/);
  assert.match(nextConfig, /fs:\s*false/);
  assert.match(nextConfig, /\/models\/:path\*/);

  const modelFiles = [
    'ssd_mobilenetv1_model-weights_manifest.json',
    'ssd_mobilenetv1_model-shard1',
    'ssd_mobilenetv1_model-shard2',
    'face_landmark_68_model-weights_manifest.json',
    'face_landmark_68_model-shard1',
  ];

  for (const file of modelFiles) {
    const fullPath = path.join(root, 'public/models', file);
    assert.ok(fs.existsSync(fullPath), file);
    assert.ok(fs.statSync(fullPath).size > 0, `${file} is not empty`);
  }
});
