'use client';

import { useCallback, useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Check, Globe, Pencil } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';
import { Exam, Submission } from '@/types';

export default function GradingDetailPage() {
  const { examId } = useParams<{ examId: string }>();
  const [exam, setExam] = useState<Exam | null>(null);
  const [submissions, setSubmissions] = useState<Submission[]>([]);
  const [loading, setLoading] = useState(true);
  const [publishing, setPublishing] = useState(false);
  const [overrideInputs, setOverrideInputs] = useState<Record<string, string>>({});

  const fetchData = useCallback(async ({ quiet = false }: { quiet?: boolean } = {}) => {
    try {
      const [examRes, subRes] = await Promise.all([
        api.get(`/api/exams/${examId}`),
        api.get(`/api/submissions/exam/${examId}`),
      ]);
      setExam(examRes.data.exam);
      setSubmissions(subRes.data.submissions);
    } catch {
      if (!quiet) {
        setExam(null);
        setSubmissions([]);
      }
    } finally {
      setLoading(false);
    }
  }, [examId]);

  useEffect(() => {
    fetchData();
    const interval = window.setInterval(() => fetchData({ quiet: true }), 20_000);
    return () => window.clearInterval(interval);
  }, [fetchData]);

  const approveScoreLocally = (submissionId: string, questionId: string, score: number, note?: string) => {
    setSubmissions((current) => current.map((submission) => {
      if (submission._id !== submissionId) return submission;

      const aiScores = submission.aiScores.map((aiScore) =>
        String(aiScore.questionId) === questionId
          ? { ...aiScore, teacherScore: score, teacherNote: note || aiScore.teacherNote, status: 'teacher_approved' as const }
          : aiScore
      );
      const finalStructuralScore = aiScores
        .filter((aiScore) => aiScore.status === 'teacher_approved')
        .reduce((sum, aiScore) => sum + (aiScore.teacherScore ?? aiScore.score ?? 0), 0);

      return {
        ...submission,
        aiScores,
        finalStructuralScore,
        totalScore: submission.mcqScore + finalStructuralScore,
      };
    }));
  };

  const handleApprove = async (submissionId: string, questionId: string, score: number) => {
    const previousSubmissions = submissions;
    approveScoreLocally(submissionId, questionId, score);

    try {
      await api.put(`/api/submissions/${submissionId}/approve-grade`, { questionId, score });
      fetchData({ quiet: true });
    } catch (err: any) {
      setSubmissions(previousSubmissions);
      alert(err.response?.data?.error || 'Failed to approve.');
    }
  };

  const handleOverride = async (submissionId: string, questionId: string) => {
    const key = `${submissionId}-${questionId}`;
    const score = Number(overrideInputs[key]);
    if (Number.isNaN(score)) return alert('Enter a valid score.');
    const previousSubmissions = submissions;
    approveScoreLocally(submissionId, questionId, score, 'Teacher override');

    try {
      await api.put(`/api/submissions/${submissionId}/approve-grade`, { questionId, score, note: 'Teacher override' });
      setOverrideInputs((current) => ({ ...current, [key]: '' }));
      fetchData({ quiet: true });
    } catch (err: any) {
      setSubmissions(previousSubmissions);
      alert(err.response?.data?.error || 'Failed to override.');
    }
  };

  const handleBulkApprove = async (submissionId: string) => {
    const previousSubmissions = submissions;
    setSubmissions((current) => current.map((submission) => {
      if (submission._id !== submissionId) return submission;

      const aiScores = submission.aiScores.map((aiScore) =>
        aiScore.status === 'ai_graded'
          ? { ...aiScore, teacherScore: aiScore.score, status: 'teacher_approved' as const }
          : aiScore
      );
      const finalStructuralScore = aiScores
        .filter((aiScore) => aiScore.status === 'teacher_approved')
        .reduce((sum, aiScore) => sum + (aiScore.teacherScore ?? aiScore.score ?? 0), 0);

      return {
        ...submission,
        aiScores,
        finalStructuralScore,
        totalScore: submission.mcqScore + finalStructuralScore,
      };
    }));

    try {
      await api.put(`/api/submissions/${submissionId}/bulk-approve`);
      fetchData({ quiet: true });
    } catch (err: any) {
      setSubmissions(previousSubmissions);
      alert(err.response?.data?.error || 'Failed to bulk approve.');
    }
  };

  const handlePublishResults = async () => {
    if (!confirm('Publish results? All students will be able to see their scores.')) return;
    setPublishing(true);
    const previousExam = exam;
    setExam((current) => current ? { ...current, resultsPublished: true } : current);

    try {
      await api.post(`/api/exams/${examId}/publish-results`);
      fetchData({ quiet: true });
    } catch (err: any) {
      setExam(previousExam);
      alert(err.response?.data?.error || 'Failed to publish results.');
    } finally {
      setPublishing(false);
    }
  };

  const statusBadge = (status: string) => {
    if (status === 'pending') return 'bg-yellow-100 text-yellow-700';
    if (status === 'ai_graded') return 'bg-blue-100 text-blue-700';
    if (status === 'teacher_approved') return 'bg-green-100 text-green-700';
    return 'bg-red-100 text-red-600';
  };

  if (loading) return <div className="text-sm text-slate-400">Loading...</div>;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/teacher/grading">
            <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{exam?.title}</h1>
            <p className="mt-0.5 text-sm text-slate-500">{submissions.length} submission{submissions.length !== 1 ? 's' : ''}</p>
          </div>
        </div>
        {exam && !exam.resultsPublished && (
          <Button onClick={handlePublishResults} disabled={publishing} className="bg-green-600 text-white hover:bg-green-700">
            <Globe className="h-4 w-4" />
            {publishing ? 'Publishing...' : 'Publish Results'}
          </Button>
        )}
        {exam?.resultsPublished && <span className="rounded-full bg-green-100 px-3 py-1 text-sm font-medium text-green-700">Results Published</span>}
      </div>

      {submissions.length === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-12 text-center text-slate-400">No submissions yet for this exam.</CardContent>
        </Card>
      ) : (
        <div className="space-y-6">
          {submissions.map((submission) => {
            const student = submission.studentId as any;
            return (
              <div key={submission._id} className="overflow-hidden rounded-xl border border-slate-200 bg-white">
                <div className="flex items-center justify-between border-b border-slate-200 bg-slate-50 px-5 py-4">
                  <div>
                    <p className="font-semibold text-slate-900">{student?.name}</p>
                    <p className="text-xs text-slate-400">{student?.email} | MCQ: {submission.mcqScore} pts</p>
                  </div>
                  <div className="flex items-center gap-3">
                    <span className="text-sm font-medium text-slate-700">Total: {submission.totalScore} / {exam?.totalMarks}</span>
                    {submission.aiScores.some((score) => score.status === 'ai_graded') && (
                      <Button size="sm" variant="outline" onClick={() => handleBulkApprove(submission._id)}>
                        <Check className="h-3.5 w-3.5" />
                        Approve All
                      </Button>
                    )}
                  </div>
                </div>
                <div className="divide-y divide-slate-100">
                  {submission.aiScores.length === 0 && <p className="px-5 py-4 text-sm text-slate-400">No structural questions in this exam.</p>}
                  {submission.aiScores.map((aiScore) => {
                    const questionId = String(aiScore.questionId);
                    const question = exam?.questions.find((item) => item._id === questionId);
                    const structuralAnswer = submission.structuralAnswers.find((answer) => answer.questionId === questionId);
                    const overrideKey = `${submission._id}-${questionId}`;

                    return (
                      <div key={questionId} className="px-5 py-4">
                        <div className="mb-2 flex items-start justify-between">
                          <p className="flex-1 pr-4 text-sm font-medium text-slate-800">{question?.questionText || 'Question'}</p>
                          <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusBadge(aiScore.status)}`}>{aiScore.status.replace('_', ' ')}</span>
                        </div>
                        <div className="mb-3 rounded-lg bg-slate-50 p-3">
                          <p className="mb-1 text-xs text-slate-400">Student answer:</p>
                          <p className="text-sm text-slate-700">{structuralAnswer?.text || '(No answer provided)'}</p>
                        </div>
                        <div className="flex items-center gap-4">
                          <div>
                            <p className="text-xs text-slate-400">AI Score</p>
                            <p className="font-semibold text-slate-900">{aiScore.score} / {question?.marks}</p>
                          </div>
                          <div className="flex-1">
                            <p className="text-xs text-slate-400">AI Justification</p>
                            <p className="text-sm text-slate-600">{aiScore.justification || '-'}</p>
                          </div>
                        </div>
                        {aiScore.status !== 'teacher_approved' ? (
                          <div className="mt-3 flex items-center gap-2">
                            <Button size="sm" className="bg-green-600 text-white hover:bg-green-700" onClick={() => handleApprove(submission._id, questionId, aiScore.score)}>
                              <Check className="h-3.5 w-3.5" />
                              Accept AI Score
                            </Button>
                            <Input type="number" min="0" max={question?.marks} className="h-8 w-20 text-sm" placeholder="Score" value={overrideInputs[overrideKey] || ''} onChange={(event) => setOverrideInputs({ ...overrideInputs, [overrideKey]: event.target.value })} />
                            <Button size="sm" variant="outline" onClick={() => handleOverride(submission._id, questionId)}>
                              <Pencil className="h-3.5 w-3.5" />
                              Override
                            </Button>
                          </div>
                        ) : (
                          <p className="mt-2 text-xs font-medium text-green-600">Approved. Final score: {aiScore.teacherScore ?? aiScore.score}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
