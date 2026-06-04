export type UserRole = 'admin' | 'teacher' | 'student';
export type UserStatus = 'active' | 'suspended';

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: UserStatus;
  studentId?: string;
  department?: string;
  level?: number | null;
  programme?: string;
  createdAt?: string;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  token: string;
}

export type ExamStatus = 'draft' | 'published' | 'closed';
export type QuestionType = 'mcq' | 'structural';

export interface MCQOption {
  label: string;
  text: string;
}

export interface Question {
  _id: string;
  type: QuestionType;
  questionText: string;
  marks: number;
  options?: MCQOption[];
  correctAnswer?: string;
  modelAnswer?: string;
}

export interface Exam {
  _id: string;
  title: string;
  subject: string;
  teacherId: string;
  assignedStudents: string[];
  questions: Question[];
  startTime: string;
  startTimeLocal?: string | null;
  durationMinutes: number;
  totalMarks: number;
  passMark: number;
  status: ExamStatus;
  freezeDurationMins: number;
  resultsPublished: boolean;
  createdAt: string;
}

export interface AdminStats {
  totalAdmins: number;
  totalTeachers: number;
  totalStudents: number;
  suspendedUsers: number;
  totalUsers: number;
}

export interface MCQAnswer {
  questionId: string;
  selected: string;
}

export interface StructuralAnswer {
  questionId: string;
  text: string;
}

export interface AiScore {
  questionId: string;
  score: number;
  justification: string;
  status: 'pending' | 'ai_graded' | 'teacher_approved' | 'manual_review';
  teacherScore?: number;
  teacherNote?: string;
}

export interface CheatEvent {
  type: string;
  timestamp: string;
  thumbnail?: string;
  freezeApplied: boolean;
}

export interface Submission {
  _id: string;
  examId: string | Exam;
  studentId: string;
  mcqAnswers: MCQAnswer[];
  structuralAnswers: StructuralAnswer[];
  mcqScore: number;
  aiScores: AiScore[];
  finalStructuralScore: number;
  totalScore: number;
  cheatingEvents: CheatEvent[];
  submittedAt: string;
  status: 'in_progress' | 'submitted' | 'ai_graded' | 'published';
  serverStartTime: string;
}
