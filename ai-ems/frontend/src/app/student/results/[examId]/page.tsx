'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, CheckCircle, Clock, Trophy, XCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import api from '@/lib/api';

export default function StudentResultsPage() {
  const { examId } = useParams<{ examId: string }>();
  const [loading, setLoading] = useState(true);
  const [exam, setExam] = useState<any>(null);
  const [submission, setSubmission] = useState<any>(null);
  const [resultsPublished, setResultsPublished] = useState(false);

  useEffect(() => {
    let mounted = true;
    let interval: ReturnType<typeof setInterval> | null = null;

    const load = async () => {
      try {
        const examsRes = await api.get('/api/exams/my-exams');
        const foundExam = examsRes.data.exams.find((item: any) => item._id === examId);
        if (mounted) setExam(foundExam);

        const submissionRes = await api.get(`/api/submissions/mine/${examId}`);
        if (mounted) {
          setSubmission(submissionRes.data.submission);
          setResultsPublished(submissionRes.data.resultsPublished);
          if (submissionRes.data.resultsPublished && interval) {
            clearInterval(interval);
            interval = null;
          }
        }
      } catch {
        if (mounted) setResultsPublished(false);
      } finally {
        if (mounted) setLoading(false);
      }
    };

    load();
    interval = setInterval(load, 4_000);

    return () => {
      mounted = false;
      if (interval) clearInterval(interval);
    };
  }, [examId]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="h-8 w-8 animate-spin rounded-full border-4 border-slate-300 border-t-slate-900" />
      </div>
    );
  }

  const passMark = submission?.examId?.passMark ?? exam?.passMark ?? 0;
  const totalMarks = submission?.examId?.totalMarks ?? exam?.totalMarks ?? 0;
  const totalScore = submission?.totalScore ?? 0;
  const passed = totalScore >= passMark;

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
      <div className="w-full max-w-lg">
        <Link href="/student" className="mb-6 inline-flex items-center text-sm text-slate-500 hover:text-slate-700">
          <ArrowLeft className="mr-1 h-4 w-4" />
          Back to Dashboard
        </Link>

        {resultsPublished && submission ? (
          <Card className="border-0 text-center shadow-lg">
            <CardHeader className="pb-2">
              {passed ? <Trophy className="mx-auto mb-3 h-16 w-16 text-green-500" /> : <XCircle className="mx-auto mb-3 h-16 w-16 text-red-500" />}
              <CardTitle className="text-2xl">Results Published</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="mb-6 text-slate-500">
                Your results for <strong>{submission.examId?.title || exam?.title}</strong> are now available.
              </p>

              <div className="mb-6 rounded-xl bg-slate-50 p-4 text-left">
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm text-slate-500">MCQ Score</span>
                  <span className="font-semibold text-slate-900">{submission.mcqScore}</span>
                </div>
                <div className="mb-3 flex items-center justify-between">
                  <span className="text-sm text-slate-500">Structural Score</span>
                  <span className="font-semibold text-slate-900">{submission.finalStructuralScore}</span>
                </div>
                <div className="border-t border-slate-200 pt-3">
                  <div className="flex items-center justify-between">
                    <span className="font-medium text-slate-700">Total Score</span>
                    <span className="text-xl font-bold text-slate-900">{totalScore} / {totalMarks}</span>
                  </div>
                  <div className="mt-2 flex items-center justify-between">
                    <span className="text-sm text-slate-500">Pass Mark</span>
                    <span className="text-sm font-medium text-slate-700">{passMark}</span>
                  </div>
                </div>
              </div>

              <div className={`mb-6 rounded-xl px-4 py-3 text-sm font-semibold ${passed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                {passed ? 'PASS' : 'FAIL'}
              </div>

              <Link href="/student">
                <Button className="w-full bg-slate-900 text-white hover:bg-slate-800">Return to Dashboard</Button>
              </Link>
            </CardContent>
          </Card>
        ) : (
          <Card className="border-0 text-center shadow-lg">
            <CardHeader className="pb-2">
              <Clock className="mx-auto mb-3 h-16 w-16 text-blue-400" />
              <CardTitle className="text-2xl">Exam Submitted</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="mb-6 space-y-2 rounded-xl bg-slate-50 p-4 text-left">
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <CheckCircle className="h-4 w-4 flex-shrink-0 text-green-500" />
                  Answers received and saved
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <CheckCircle className="h-4 w-4 flex-shrink-0 text-green-500" />
                  MCQ answers auto-graded
                </div>
                <div className="flex items-center gap-2 text-sm text-slate-600">
                  <Clock className="h-4 w-4 flex-shrink-0 text-blue-400" />
                  Structural answers being reviewed by AI and teacher
                </div>
              </div>
              <p className="mb-6 text-sm text-slate-400">Results will be visible here once your teacher publishes them.</p>
              <Link href="/student">
                <Button className="w-full bg-slate-900 text-white hover:bg-slate-800">Return to Dashboard</Button>
              </Link>
            </CardContent>
          </Card>
        )}
      </div>
    </div>
  );
}
