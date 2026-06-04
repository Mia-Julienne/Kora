'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import Link from 'next/link';
import { format } from 'date-fns';
import { ArrowLeft, Pencil, Plus, Radio, Search, Send, Trash2, UserPlus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Textarea } from '@/components/ui/textarea';
import api from '@/lib/api';
import { Exam, Question, User } from '@/types';

const statusColor: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-600',
  published: 'bg-green-100 text-green-700',
  closed: 'bg-red-100 text-red-600',
};

export default function ExamDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [exam, setExam] = useState<Exam | null>(null);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [qDialogOpen, setQDialogOpen] = useState(false);
  const [editingQuestion, setEditingQuestion] = useState<Question | null>(null);
  const [qType, setQType] = useState<'mcq' | 'structural'>('mcq');
  const [qText, setQText] = useState('');
  const [qMarks, setQMarks] = useState('');
  const [qOptions, setQOptions] = useState(['', '', '', '']);
  const [qCorrect, setQCorrect] = useState('A');
  const [qRubric, setQRubric] = useState('');
  const [qError, setQError] = useState('');
  const [qLoading, setQLoading] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [studentSearch, setStudentSearch] = useState('');
  const [allStudents, setAllStudents] = useState<User[]>([]);
  const [selectedStudentIds, setSelectedStudentIds] = useState<string[]>([]);
  const [assignLoading, setAssignLoading] = useState(false);
  const [assignError, setAssignError] = useState('');
  const [editExamOpen, setEditExamOpen] = useState(false);
  const [editLoading, setEditLoading] = useState(false);
  const [editExamError, setEditExamError] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editSubject, setEditSubject] = useState('');
  const [editStartTime, setEditStartTime] = useState('');
  const [editDurationMinutes, setEditDurationMinutes] = useState('');
  const [editTotalMarks, setEditTotalMarks] = useState('');
  const [editPassMark, setEditPassMark] = useState('');
  const [editFreezeDurationMins, setEditFreezeDurationMins] = useState('');

  const fetchExam = useCallback(async ({ quiet = false }: { quiet?: boolean } = {}) => {
    try {
      const res = await api.get(`/api/exams/${id}`);
      setExam(res.data.exam);
      setSelectedStudentIds(res.data.exam.assignedStudents || []);
      setEditTitle(res.data.exam.title || '');
      setEditSubject(res.data.exam.subject || '');
      setEditStartTime(res.data.exam.startTimeLocal || new Date(res.data.exam.startTime).toISOString().slice(0, 16));
      setEditDurationMinutes(String(res.data.exam.durationMinutes || ''));
      setEditTotalMarks(String(res.data.exam.totalMarks || ''));
      setEditPassMark(String(res.data.exam.passMark || ''));
      setEditFreezeDurationMins(String(res.data.exam.freezeDurationMins || '15'));
    } catch {
      if (!quiet) router.push('/teacher/exams');
    } finally {
      setLoading(false);
    }
  }, [id, router]);

  useEffect(() => {
    fetchExam();
    const interval = window.setInterval(() => fetchExam({ quiet: true }), 20_000);
    return () => window.clearInterval(interval);
  }, [fetchExam]);

  const resetQuestionForm = () => {
    setEditingQuestion(null);
    setQType('mcq');
    setQText('');
    setQMarks('');
    setQOptions(['', '', '', '']);
    setQCorrect('A');
    setQRubric('');
    setQError('');
  };

  const openAddQuestion = () => {
    resetQuestionForm();
    setQDialogOpen(true);
  };

  const openEditQuestion = (question: Question) => {
    setEditingQuestion(question);
    setQType(question.type);
    setQText(question.questionText);
    setQMarks(String(question.marks));
    setQOptions(question.options?.map((option) => option.text) || ['', '', '', '']);
    setQCorrect(question.correctAnswer || 'A');
    setQRubric(question.modelAnswer || '');
    setQError('');
    setQDialogOpen(true);
  };

  const handleSaveQuestion = async () => {
    setQError('');
    if (!qText.trim()) return setQError('Question text is required.');
    if (!qMarks || Number(qMarks) <= 0) return setQError('Marks must be a positive number.');
    if (qType === 'mcq' && qOptions.some((option) => !option.trim())) return setQError('All 4 MCQ options are required.');

    setQLoading(true);
    const payload: any = { type: qType, questionText: qText.trim(), marks: Number(qMarks) };

    if (qType === 'mcq') {
      payload.options = qOptions.map((text, index) => ({ label: ['A', 'B', 'C', 'D'][index], text: text.trim() }));
      payload.correctAnswer = qCorrect;
    } else {
      payload.modelAnswer = qRubric.trim();
    }

    const previousExam = exam;
    try {
      setQDialogOpen(false);
      if (editingQuestion) {
        const optimisticQuestion = { ...editingQuestion, ...payload } as Question;
        setExam((current) => current ? {
          ...current,
          questions: current.questions.map((question) => question._id === editingQuestion._id ? optimisticQuestion : question),
        } : current);
        const response = await api.put(`/api/exams/${id}/questions/${editingQuestion._id}`, payload);
        setExam((current) => current ? {
          ...current,
          questions: current.questions.map((question) => question._id === editingQuestion._id ? response.data.question : question),
        } : current);
      } else {
        const tempQuestion = { ...payload, _id: `temp-${Date.now()}` } as Question;
        setExam((current) => current ? { ...current, questions: [...current.questions, tempQuestion] } : current);
        const response = await api.post(`/api/exams/${id}/questions`, payload);
        setExam((current) => current ? {
          ...current,
          questions: current.questions.map((question) => question._id === tempQuestion._id ? response.data.question : question),
        } : current);
      }
      fetchExam({ quiet: true });
    } catch (err: any) {
      setExam(previousExam);
      setQDialogOpen(true);
      setQError(err.response?.data?.error || 'Failed to save question.');
    } finally {
      setQLoading(false);
    }
  };

  const handleDeleteQuestion = async (questionId: string) => {
    if (!confirm('Delete this question?')) return;
    const previousExam = exam;
    setExam((current) => current ? {
      ...current,
      questions: current.questions.filter((question) => question._id !== questionId),
    } : current);

    try {
      await api.delete(`/api/exams/${id}/questions/${questionId}`);
      fetchExam({ quiet: true });
    } catch (err: any) {
      setExam(previousExam);
      alert(err.response?.data?.error || 'Failed to delete question.');
    }
  };

  const handlePublish = async () => {
    if (!confirm('Publish this exam? It can still be updated until it is closed.') ) return;
    setPublishing(true);
    const previousExam = exam;
    setExam((current) => current ? { ...current, status: 'published' } : current);

    try {
      const response = await api.post(`/api/exams/${id}/publish`);
      setExam(response.data.exam);
      fetchExam({ quiet: true });
    } catch (err: any) {
      setExam(previousExam);
      alert(err.response?.data?.error || 'Failed to publish exam.');
    } finally {
      setPublishing(false);
    }
  };

  const handleUpdateExam = async () => {
    setEditExamError('');
    if (!editTitle.trim()) return setEditExamError('Title is required.');
    if (!editSubject.trim()) return setEditExamError('Subject is required.');
    if (!editStartTime.trim()) return setEditExamError('Start time is required.');
    if (!editDurationMinutes || Number(editDurationMinutes) <= 0) return setEditExamError('Duration must be greater than 0.');
    if (!editTotalMarks || Number(editTotalMarks) <= 0) return setEditExamError('Total marks must be greater than 0.');
    if (!editPassMark || Number(editPassMark) <= 0) return setEditExamError('Pass mark must be greater than 0.');

    setEditLoading(true);
    try {
      const payload = {
        title: editTitle.trim(),
        subject: editSubject.trim(),
        startTime: new Date(editStartTime).toISOString(),
        durationMinutes: Number(editDurationMinutes),
        totalMarks: Number(editTotalMarks),
        passMark: Number(editPassMark),
        freezeDurationMins: Number(editFreezeDurationMins) || 15,
      };
      const response = await api.put(`/api/exams/${id}`, payload);
      setExam(response.data.exam);
      setEditExamOpen(false);
    } catch (err: any) {
      setEditExamError(err.response?.data?.error || 'Failed to update exam.');
    } finally {
      setEditLoading(false);
    }
  };

  const openAssign = async () => {
    setAssignError('');
    try {
      const res = await api.get('/api/users', { params: { role: 'student' } });
      setAllStudents(res.data.users);
    } catch (err: any) {
      setAllStudents([]);
      setAssignError(err.response?.data?.error || 'Could not load students from the database API.');
    }
    setAssignOpen(true);
  };

  const toggleStudent = (userId: string) => {
    setSelectedStudentIds((prev) => prev.includes(userId) ? prev.filter((id) => id !== userId) : [...prev, userId]);
  };

  const handleAssign = async () => {
    setAssignLoading(true);
    const previousExam = exam;
    const nextStudentIds = [...selectedStudentIds];
    setAssignOpen(false);
    setExam((current) => current ? { ...current, assignedStudents: nextStudentIds } : current);

    try {
      const response = await api.put(`/api/exams/${id}/assign`, { studentIds: selectedStudentIds });
      setSelectedStudentIds(response.data.assignedStudentIds || nextStudentIds);
      setExam(response.data.exam);
    } catch (err: any) {
      setExam(previousExam);
      setAssignOpen(true);
      setAssignError(err.response?.data?.error || 'Failed to assign students.');
    } finally {
      setAssignLoading(false);
    }
  };

  const filteredStudents = allStudents.filter((student) =>
    student.name.toLowerCase().includes(studentSearch.toLowerCase()) ||
    student.email.toLowerCase().includes(studentSearch.toLowerCase()) ||
    (student.studentId || '').toLowerCase().includes(studentSearch.toLowerCase())
  );

  if (loading) return <div className="text-sm text-slate-400">Loading exam...</div>;
  if (!exam) return null;

  return (
    <div>
      <div className="mb-6 flex items-start justify-between">
        <div className="flex items-start gap-3">
          <Link href="/teacher/exams">
            <Button variant="ghost" size="icon" className="mt-0.5">
              <ArrowLeft className="h-4 w-4" />
            </Button>
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-2xl font-bold text-slate-900">{exam.title}</h1>
              <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColor[exam.status]}`}>{exam.status}</span>
            </div>
            <p className="mt-1 text-sm text-slate-500">
              {exam.subject || 'No subject'} | {format(new Date(exam.startTime), 'dd MMM yyyy, HH:mm')} | {exam.durationMinutes} min | {exam.totalMarks} marks
            </p>
          </div>
        </div>
        <div className="flex gap-2">
          {exam.status === 'published' && (
            <Link href={`/teacher/live/${id}`}>
              <Button variant="outline" className="border-green-300 text-green-700 hover:bg-green-50">
                <Radio className="h-4 w-4" />
                Live Monitor
              </Button>
            </Link>
          )}
          <Button variant="outline" onClick={() => setEditExamOpen(true)}>
            <Pencil className="h-4 w-4" />
            Edit Exam
          </Button>
          <Button variant="outline" onClick={openAssign}>
            <UserPlus className="h-4 w-4" />
            Assign Students ({exam.assignedStudents.length})
          </Button>
          {exam.status === 'draft' && (
            <Button onClick={handlePublish} disabled={publishing} className="bg-green-600 text-white hover:bg-green-700">
              <Send className="h-4 w-4" />
              {publishing ? 'Publishing...' : 'Publish Exam'}
            </Button>
          )}
        </div>
      </div>

      <div className="mb-4 flex items-center justify-between">
        <h2 className="text-lg font-semibold text-slate-900">Questions ({exam.questions.length})</h2>
        {exam.status !== 'closed' && (
          <Button onClick={openAddQuestion} className="bg-slate-900 text-white hover:bg-slate-800">
            <Plus className="h-4 w-4" />
            Add Question
          </Button>
        )}
      </div>

      {exam.questions.length === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-12 text-center text-slate-400">No questions yet. Click Add Question to begin building this exam.</CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {exam.questions.map((question, index) => (
            <div key={question._id} className="rounded-xl border border-slate-200 bg-white p-5">
              <div className="flex items-start justify-between">
                <div className="flex-1">
                  <div className="mb-2 flex items-center gap-2">
                    <span className="text-xs font-semibold text-slate-400">Q{index + 1}</span>
                    <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${question.type === 'mcq' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                      {question.type === 'mcq' ? 'MCQ' : 'Structural'}
                    </span>
                    <span className="text-xs text-slate-400">{question.marks} mark{question.marks !== 1 ? 's' : ''}</span>
                  </div>
                  <p className="font-medium text-slate-800">{question.questionText}</p>
                  {question.type === 'mcq' && question.options && (
                    <div className="mt-3 grid grid-cols-2 gap-1.5">
                      {question.options.map((option) => (
                        <div key={option.label} className={`rounded-lg px-3 py-1.5 text-sm ${option.label === question.correctAnswer ? 'border border-green-200 bg-green-50 font-medium text-green-800' : 'bg-slate-50 text-slate-600'}`}>
                          <span className="mr-1 font-semibold">{option.label}.</span>{option.text}
                        </div>
                      ))}
                    </div>
                  )}
                  {question.type === 'structural' && question.modelAnswer && (
                    <p className="mt-2 text-xs italic text-slate-400">Rubric: {question.modelAnswer}</p>
                  )}
                </div>
                {exam.status !== 'closed' && (
                  <div className="ml-4 flex gap-1">
                    <Button variant="ghost" size="icon" className="h-8 w-8" onClick={() => openEditQuestion(question)}>
                      <Pencil className="h-3.5 w-3.5" />
                    </Button>
                    <Button variant="ghost" size="icon" className="h-8 w-8 text-red-500 hover:bg-red-50 hover:text-red-700" onClick={() => handleDeleteQuestion(question._id)}>
                      <Trash2 className="h-3.5 w-3.5" />
                    </Button>
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      <Dialog open={qDialogOpen} onOpenChange={setQDialogOpen}>
        <DialogContent className="max-h-[90vh] max-w-xl overflow-y-auto">
          <DialogHeader><DialogTitle>{editingQuestion ? 'Edit Question' : 'Add Question'}</DialogTitle></DialogHeader>
          <div className="space-y-4 py-2">
            {!editingQuestion && (
              <div className="space-y-1.5">
                <Label>Question Type</Label>
                <Select value={qType} onValueChange={(value) => setQType(value as 'mcq' | 'structural')}>
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="mcq">Multiple Choice (MCQ)</SelectItem>
                    <SelectItem value="structural">Structural (Open-ended)</SelectItem>
                  </SelectContent>
                </Select>
              </div>
            )}
            <div className="space-y-1.5">
              <Label>Question Text *</Label>
              <Textarea value={qText} onChange={(event) => setQText(event.target.value)} placeholder="Enter the question..." rows={3} />
            </div>
            <div className="space-y-1.5">
              <Label>Marks *</Label>
              <Input type="number" min="1" value={qMarks} onChange={(event) => setQMarks(event.target.value)} placeholder="10" />
            </div>
            {qType === 'mcq' && (
              <>
                <div className="space-y-2">
                  <Label>Answer Options *</Label>
                  {['A', 'B', 'C', 'D'].map((label, index) => (
                    <div key={label} className="flex items-center gap-2">
                      <span className="w-6 text-sm font-semibold text-slate-600">{label}.</span>
                      <Input value={qOptions[index]} onChange={(event) => {
                        const updated = [...qOptions];
                        updated[index] = event.target.value;
                        setQOptions(updated);
                      }} placeholder={`Option ${label}`} />
                    </div>
                  ))}
                </div>
                <div className="space-y-1.5">
                  <Label>Correct Answer *</Label>
                  <Select value={qCorrect} onValueChange={setQCorrect}>
                    <SelectTrigger><SelectValue /></SelectTrigger>
                    <SelectContent>{['A', 'B', 'C', 'D'].map((label) => <SelectItem key={label} value={label}>{label}</SelectItem>)}</SelectContent>
                  </Select>
                </div>
              </>
            )}
            {qType === 'structural' && (
              <div className="space-y-1.5">
                <Label>Model Answer / Grading Rubric</Label>
                <Textarea value={qRubric} onChange={(event) => setQRubric(event.target.value)} placeholder="Key points the AI should look for..." rows={4} />
              </div>
            )}
            {qError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{qError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setQDialogOpen(false)}>Cancel</Button>
            <Button onClick={handleSaveQuestion} disabled={qLoading} className="bg-slate-900 text-white hover:bg-slate-800">
              {qLoading ? 'Saving...' : editingQuestion ? 'Save Changes' : 'Add Question'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={editExamOpen} onOpenChange={setEditExamOpen}>
        <DialogContent className="max-w-xl">
          <DialogHeader>
            <DialogTitle>Edit Exam Details</DialogTitle>
          </DialogHeader>
          <div className="space-y-4 py-2">
            <div className="space-y-1.5">
              <Label>Title *</Label>
              <Input value={editTitle} onChange={(event) => setEditTitle(event.target.value)} placeholder="Exam title" />
            </div>
            <div className="space-y-1.5">
              <Label>Subject *</Label>
              <Input value={editSubject} onChange={(event) => setEditSubject(event.target.value)} placeholder="Subject name" />
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Start Time *</Label>
                <Input type="datetime-local" value={editStartTime} onChange={(event) => setEditStartTime(event.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Duration (minutes) *</Label>
                <Input type="number" min="1" value={editDurationMinutes} onChange={(event) => setEditDurationMinutes(event.target.value)} />
              </div>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label>Total Marks *</Label>
                <Input type="number" min="1" value={editTotalMarks} onChange={(event) => setEditTotalMarks(event.target.value)} />
              </div>
              <div className="space-y-1.5">
                <Label>Pass Mark *</Label>
                <Input type="number" min="1" value={editPassMark} onChange={(event) => setEditPassMark(event.target.value)} />
              </div>
            </div>
            <div className="space-y-1.5">
              <Label>Freeze Duration (minutes)</Label>
              <Input type="number" min="0" value={editFreezeDurationMins} onChange={(event) => setEditFreezeDurationMins(event.target.value)} />
            </div>
            {editExamError && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-600">{editExamError}</p>}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setEditExamOpen(false)}>Cancel</Button>
            <Button onClick={handleUpdateExam} disabled={editLoading} className="bg-slate-900 text-white hover:bg-slate-800">
              {editLoading ? 'Saving...' : 'Save Changes'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      <Dialog open={assignOpen} onOpenChange={setAssignOpen}>
        <DialogContent className="flex max-h-[80vh] max-w-lg flex-col">
          <DialogHeader><DialogTitle>Assign Students to Exam</DialogTitle></DialogHeader>
          <div className="relative mb-3">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input placeholder="Search students..." className="pl-9" value={studentSearch} onChange={(event) => setStudentSearch(event.target.value)} />
          </div>
          <div className="min-h-0 flex-1 space-y-1 overflow-y-auto">
            {assignError && (
              <p className="mb-2 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{assignError}</p>
            )}
            {filteredStudents.length === 0 ? (
              <p className="py-4 text-center text-sm text-slate-400">No students found.</p>
            ) : filteredStudents.map((student) => {
              const checked = selectedStudentIds.includes(student.id);
              return (
                <button key={student.id} type="button" className={`flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left transition-colors ${checked ? 'bg-slate-900 text-white' : 'hover:bg-slate-50'}`} onClick={() => toggleStudent(student.id)}>
                  <span className={`flex h-4 w-4 items-center justify-center rounded border-2 ${checked ? 'border-white bg-white' : 'border-slate-300'}`}>{checked && <span className="h-2 w-2 rounded-sm bg-slate-900" />}</span>
                  <span>
                    <span className={`block text-sm font-medium ${checked ? 'text-white' : 'text-slate-800'}`}>{student.name}</span>
                    <span className={`block text-xs ${checked ? 'text-slate-300' : 'text-slate-400'}`}>{student.studentId || student.email}</span>
                  </span>
                </button>
              );
            })}
          </div>
          <div className="border-t border-slate-100 pt-3">
            <p className="mb-3 text-xs text-slate-400">{selectedStudentIds.length} student{selectedStudentIds.length !== 1 ? 's' : ''} selected</p>
            <DialogFooter>
              <Button variant="outline" onClick={() => setAssignOpen(false)}>Cancel</Button>
              <Button onClick={handleAssign} disabled={assignLoading} className="bg-slate-900 text-white hover:bg-slate-800">
                {assignLoading ? 'Saving...' : 'Save Assignment'}
              </Button>
            </DialogFooter>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
