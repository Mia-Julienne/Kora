'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Activity, Plus, FileText, Clock, Users, ChevronRight } from 'lucide-react';
import api from '@/lib/api';
import { Exam } from '@/types';
import { format } from 'date-fns';

const statusColor: Record<string, string> = {
  draft: 'bg-slate-100 text-slate-600',
  published: 'bg-green-100 text-green-700',
  closed: 'bg-red-100 text-red-600',
};

export default function TeacherExamsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/exams')
      .then((res) => setExams(res.data.exams))
      .catch(() => setExams([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-500 shadow-sm">
            <Activity className="h-3.5 w-3.5 text-cyan-500" />
            Exam workspace
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950">My Exams</h1>
          <p className="mt-2 text-sm text-slate-500">Create and manage your examinations with the same clean dashboard layout.</p>
        </div>
        <Link href="/teacher/exams/new">
          <Button className="bg-slate-900 text-white hover:bg-slate-800">
            <Plus className="h-4 w-4" />
            New Exam
          </Button>
        </Link>
      </section>

      {loading ? (
        <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
      ) : exams.length === 0 ? (
        <Card className="border-slate-200 shadow-sm">
          <CardContent className="py-16 text-center">
            <FileText className="mx-auto mb-3 h-10 w-10 text-slate-300" />
            <p className="font-medium text-slate-500">No exams yet</p>
            <p className="mt-1 text-sm text-slate-400">Create your first exam to get started.</p>
            <Link href="/teacher/exams/new" className="mt-4 inline-block">
              <Button className="mt-3 bg-slate-900 text-white hover:bg-slate-800">
                <Plus className="h-4 w-4" />
                Create Exam
              </Button>
            </Link>
          </CardContent>
        </Card>
      ) : (
        <div className="space-y-3">
          {exams.map((exam) => (
            <Link key={exam._id} href={`/teacher/exams/${exam._id}`}>
              <div className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
                <div className="flex items-start gap-4">
                  <div className="mt-0.5 flex h-11 w-11 items-center justify-center rounded-xl text-blue-700">
                    <FileText className="h-5 w-5" />
                  </div>
                  <div>
                    <div className="mb-1 flex items-center gap-2">
                      <h3 className="font-semibold text-slate-900">{exam.title}</h3>
                      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusColor[exam.status]}`}>
                        {exam.status}
                      </span>
                    </div>
                    <p className="text-sm text-slate-500">{exam.subject || 'No subject'}</p>
                    <div className="mt-2 flex items-center gap-4 text-xs text-slate-400">
                      <span className="flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {format(new Date(exam.startTime), 'dd MMM yyyy, HH:mm')}
                      </span>
                      <span className="flex items-center gap-1">
                        <Users className="h-3 w-3" />
                        {exam.assignedStudents.length} student{exam.assignedStudents.length !== 1 ? 's' : ''}
                      </span>
                      <span>{exam.questions.length} question{exam.questions.length !== 1 ? 's' : ''}</span>
                      <span>{exam.durationMinutes} min</span>
                    </div>
                  </div>
                </div>
                <ChevronRight className="h-5 w-5 text-slate-400" />
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}
