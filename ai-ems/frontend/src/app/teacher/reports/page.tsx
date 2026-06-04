'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { Activity, BarChart2, ChevronRight } from 'lucide-react';
import { Card, CardContent } from '@/components/ui/card';
import api from '@/lib/api';
import { Exam } from '@/types';

export default function TeacherReportsPage() {
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get('/api/exams')
      .then((res) => setExams(res.data.exams.filter((exam: Exam) => exam.status !== 'draft')))
      .catch(() => setExams([]))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="space-y-6">
      <section>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-500 shadow-sm">
          <Activity className="h-3.5 w-3.5 text-cyan-500" />
          Analytics
        </div>
        <h1 className="text-3xl font-black tracking-tight text-slate-950">Class Reports</h1>
        <p className="mt-2 text-sm text-slate-500">View performance analytics for your published exams.</p>
      </section>
      {loading ? (
        <div className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
      ) : exams.length === 0 ? (
        <Card className="border-slate-200 shadow-sm"><CardContent className="py-12 text-center text-slate-400">No published exams yet. Publish an exam to see reports.</CardContent></Card>
      ) : (
        <div className="space-y-3">
          {exams.map((exam) => (
            <Link key={exam._id} href={`/teacher/reports/${exam._id}`}>
              <div className="flex cursor-pointer items-center justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
                <div className="flex items-center gap-4">
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl text-amber-700"><BarChart2 className="h-5 w-5" /></div>
                  <div>
                    <h3 className="font-semibold text-slate-900">{exam.title}</h3>
                    <p className="text-sm text-slate-500">{exam.subject} | {exam.assignedStudents.length} students</p>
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
