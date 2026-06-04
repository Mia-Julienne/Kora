'use client';

import { useEffect, useState } from 'react';
import { useSession } from 'next-auth/react';
import Link from 'next/link';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Activity, ArrowUpRight, CheckSquare, Clock, FileText, Plus, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import api from '@/lib/api';
import { Exam } from '@/types';

export default function TeacherDashboard() {
  const { data: session } = useSession();
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/exams')
      .then((res) => setExams(res.data.exams))
      .catch(() => setExams([]))
      .finally(() => setLoading(false));
  }, []);

  const draft = exams.filter((exam) => exam.status === 'draft').length;
  const published = exams.filter((exam) => exam.status === 'published').length;

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[1.35rem] border border-slate-200 bg-slate-950 px-6 py-6 text-white shadow-[0_24px_70px_rgba(15,23,42,0.18)]">
        <div className="absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(circle_at_65%_30%,rgba(45,212,191,0.26),transparent_34%),radial-gradient(circle_at_80%_78%,rgba(200,162,79,0.2),transparent_30%)]" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-slate-300">
              <Activity className="h-3.5 w-3.5 text-emerald-300" />
              Teaching Portal
            </div>
            <h2 className="max-w-xl text-3xl font-black tracking-tight sm:text-4xl">
              Welcome, {session?.user?.name || 'Teacher'}.
            </h2>
            <p className="mt-2 max-w-2xl text-sm text-slate-300">Build exams, assign students, monitor integrity, and publish results from a focused academic workspace.</p>
          </div>

          <div className="grid min-w-[250px] grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.08] p-4 backdrop-blur">
              <p className="text-xs text-slate-400">Published</p>
              <p className="mt-1 text-3xl font-black">{loading ? '...' : published}</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.08] p-4 backdrop-blur">
              <p className="text-xs text-slate-400">Exams</p>
              <p className="mt-1 text-3xl font-black">{loading ? '...' : exams.length}</p>
            </div>
          </div>
        </div>
      </section>

      <section className="grid grid-cols-1 gap-4 md:grid-cols-3">
        {[
          { title: 'Total Exams', value: loading ? '...' : exams.length, icon: FileText, accent: 'from-blue-500 to-cyan-400', tint: 'text-blue-700' },
          { title: 'Published', value: loading ? '...' : published, icon: CheckSquare, accent: 'from-emerald-500 to-teal-400', tint: 'text-emerald-700' },
          { title: 'Drafts', value: loading ? '...' : draft, icon: Clock, accent: 'from-amber-500 to-orange-400', tint: 'text-amber-700' },
        ].map((card) => (
          <Card key={card.title} className="relative overflow-hidden border-slate-200 shadow-sm transition hover:-translate-y-0.5 hover:shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
            <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${card.accent}`} />
            <CardHeader className="flex flex-row items-center justify-between pb-2">
              <CardTitle className="text-sm font-medium text-slate-500">{card.title}</CardTitle>
              <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${card.tint}`}>
                <card.icon className="h-5 w-5" />
              </div>
            </CardHeader>
            <CardContent><p className="text-4xl font-black tracking-tight text-slate-950">{card.value}</p></CardContent>
          </Card>
        ))}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="mb-5 flex items-center justify-between gap-4">
        <div>
          <h2 className="text-base font-bold text-slate-950">Recent Exams</h2>
          <p className="text-sm text-slate-400">Latest exam work in your queue</p>
        </div>
        <Link href="/teacher/exams/new">
          <Button size="sm" className="bg-slate-900 text-white hover:bg-slate-800">
            <Plus className="h-3.5 w-3.5" />
            New Exam
          </Button>
        </Link>
      </div>

      {loading ? (
        <p className="text-sm text-slate-400">Loading...</p>
      ) : exams.length === 0 ? (
        <Card className="border-slate-100 shadow-none">
          <CardContent className="py-8 text-center text-sm text-slate-400">
            <Users className="mx-auto mb-3 h-9 w-9 text-slate-300" />
            No exams yet. Create your first exam to get started.
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {exams.slice(0, 5).map((exam) => (
            <Link key={exam._id} href={`/teacher/exams/${exam._id}`}>
              <div className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3 transition hover:bg-slate-50">
                <div>
                  <p className="font-medium text-slate-900">{exam.title}</p>
                  <p className="mt-0.5 text-xs text-slate-400">{exam.subject} | {exam.questions.length} questions</p>
                </div>
                <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${exam.status === 'draft' ? 'bg-slate-100 text-slate-600' : 'bg-green-100 text-green-700'}`}>
                  {exam.status}
                </span>
                <ArrowUpRight className="ml-3 h-4 w-4 text-slate-300" />
              </div>
            </Link>
          ))}
        </div>
      )}
      </section>
    </div>
  );
}
