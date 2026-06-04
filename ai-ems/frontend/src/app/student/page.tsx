'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useSession } from 'next-auth/react';
import { Card, CardContent } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Activity, ArrowUpRight, BookOpen, Calendar, CheckCircle2, Clock, FileText } from 'lucide-react';
import api from '@/lib/api';
import { ExamWithServerLocalTime, getExamAvailability, getExamDisplayStart } from '@/lib/examTime';
import { format } from 'date-fns';

export default function StudentDashboard() {
  const { data: session } = useSession();
  const [exams, setExams] = useState<ExamWithServerLocalTime[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    api.get('/api/exams/my-exams')
      .then((res) => {
        setExams(res.data.exams);
        setError('');
      })
      .catch((err) => {
        setExams([]);
        setError(err.response?.data?.error || 'Could not load your assigned exams. Make sure the backend is running and the exam is published.');
      })
      .finally(() => setLoading(false));
  }, []);

  const active = exams.filter((exam) => getExamAvailability(exam).label === 'Active Now').length;
  const upcoming = exams.filter((exam) => getExamAvailability(exam).label === 'Upcoming').length;
  const publishedResults = exams.filter((exam) => exam.resultsPublished).length;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[1.35rem] border border-slate-200 bg-slate-950 px-6 py-6 text-white shadow-[0_24px_70px_rgba(15,23,42,0.18)]">
        <div className="absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(circle_at_65%_30%,rgba(45,212,191,0.26),transparent_34%),radial-gradient(circle_at_80%_78%,rgba(200,162,79,0.2),transparent_30%)]" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-slate-300">
              <Activity className="h-3.5 w-3.5 text-emerald-300" />
              Student Workspace
            </div>
            <h2 className="max-w-xl text-3xl font-black tracking-tight sm:text-4xl">
              Welcome, {session?.user?.name || 'Student'}.
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">Track assigned exams, enter active sessions, and review published results from one clean dashboard.</p>
          </div>

          <div className="grid min-w-[250px] grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.08] p-4 backdrop-blur">
              <p className="text-xs text-slate-400">Active</p>
              <p className="mt-1 text-3xl font-black">{loading ? '...' : active}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.08] p-4 backdrop-blur">
              <p className="text-xs text-slate-400">Assigned</p>
              <p className="mt-1 text-3xl font-black">{loading ? '...' : exams.length}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { label: 'Assigned Exams', value: exams.length, icon: FileText, accent: 'from-blue-500 to-cyan-400', tint: 'text-blue-700' },
          { label: 'Upcoming', value: upcoming, icon: Calendar, accent: 'from-amber-500 to-orange-400', tint: 'text-amber-700' },
          { label: 'Results Ready', value: publishedResults, icon: CheckCircle2, accent: 'from-emerald-500 to-teal-400', tint: 'text-emerald-700' },
        ].map((item) => {
          const Icon = item.icon;
          return (
            <div key={item.label} className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
              <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${item.accent}`} />
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-500">{item.label}</p>
                  <p className="mt-3 text-4xl font-black tracking-tight text-slate-950">{loading ? '...' : item.value}</p>
                </div>
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.tint}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </div>
          );
        })}
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      {loading ? (
        <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
      ) : exams.length === 0 ? (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="py-16 text-center">
            <BookOpen className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <p className="font-medium text-slate-500">No exams assigned yet</p>
            <p className="mt-1 text-sm text-slate-400">Your teacher will assign exams to you when ready.</p>
          </CardContent>
        </Card>
      ) : (
        <section className="space-y-3">
          {exams.map((exam) => {
            const state = getExamAvailability(exam);
            return (
              <div key={exam._id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="flex-1">
                    <div className="mb-1 flex items-center gap-2">
                      <h3 className="text-lg font-semibold text-slate-900">{exam.title}</h3>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${state.color}`}>{state.label}</span>
                    </div>
                    <p className="mb-3 text-sm text-slate-500">{exam.subject || 'No subject'}</p>
                    <div className="flex flex-wrap gap-4 text-xs text-slate-400">
                      <span className="flex items-center gap-1"><Calendar className="h-3.5 w-3.5" />{format(getExamDisplayStart(exam), 'dd MMM yyyy, HH:mm')}</span>
                      <span className="flex items-center gap-1"><Clock className="h-3.5 w-3.5" />{exam.durationMinutes} minutes</span>
                      <span>{exam.totalMarks} total marks | Pass: {exam.passMark}</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row lg:ml-4 lg:flex-col">
                    {state.canEnter && (
                      <Link href={`/student/exam/${exam._id}`}>
                        <Button className="bg-green-600 text-white hover:bg-green-700">Enter Exam</Button>
                      </Link>
                    )}
                    {exam.resultsPublished && (
                      <Link href={`/student/results/${exam._id}`}>
                        <Button variant="outline" size="sm">
                          View Results
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Button>
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
