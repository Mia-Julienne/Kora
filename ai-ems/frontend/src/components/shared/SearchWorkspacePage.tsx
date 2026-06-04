'use client';

import type { FormEvent } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useMemo, useState } from 'react';
import { ArrowRight, Calendar, FileText, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import api from '@/lib/api';
import { Exam } from '@/types';
import { format } from 'date-fns';

interface SearchWorkspacePageProps {
  role: 'admin' | 'teacher' | 'student';
  basePath: string;
}

const searchEndpoint = {
  admin: '/api/exams',
  teacher: '/api/exams',
  student: '/api/exams/my-exams',
} as const;

const examLink = {
  admin: '/admin/exams',
  teacher: '/teacher/exams',
  student: '/student/exam',
} as const;

const roleTitle = {
  admin: 'Admin',
  teacher: 'Teacher',
  student: 'Student',
} as const;

export default function SearchWorkspacePage({ role, basePath }: SearchWorkspacePageProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  const activeQuery = searchParams?.get('q') ?? '';

  useEffect(() => {
    setQuery(activeQuery);
  }, [activeQuery]);

  useEffect(() => {
    let isMounted = true;
    setLoading(true);
    setError('');

    api
      .get(searchEndpoint[role])
      .then((res) => {
        if (isMounted) setExams(res.data.exams || []);
      })
      .catch(() => {
        if (isMounted) setError('Unable to load exams for search.');
      })
      .finally(() => {
        if (isMounted) setLoading(false);
      });

    return () => {
      isMounted = false;
    };
  }, [role]);

  const normalizedQuery = query.trim().toLowerCase();

  const filteredExams = useMemo(() => {
    if (!normalizedQuery) return exams;

    return exams.filter((exam) => {
      const formattedDate = format(new Date(exam.startTime), 'dd MMM yyyy');
      const searchable = [
        exam.title,
        exam.subject,
        exam.status,
        formattedDate,
        exam.durationMinutes.toString(),
        exam._id,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();

      return searchable.includes(normalizedQuery);
    });
  }, [exams, normalizedQuery]);

  const handleSubmit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const queryParam = query.trim() ? `?q=${encodeURIComponent(query.trim())}` : '';
    router.push(`${basePath}${queryParam}`);
  };

  const detailsRoute = role === 'admin' ? examLink.admin : `${examLink[role]}/`;

  return (
    <div className="space-y-6">
      <section>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500">
          <Search className="h-3.5 w-3.5 text-slate-600" />
          Search
        </div>
        <h1 className="text-3xl font-black tracking-tight text-slate-950">{roleTitle[role]} Search</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">
          Search exams by title, subject, status, or scheduled date. Use the input below to filter your active workspace.
        </p>
      </section>

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Search exams</CardTitle>
          <CardDescription>Type a keyword and press Enter to search across exams.</CardDescription>
        </CardHeader>
        <CardContent>
          <form className="flex flex-col gap-3 sm:flex-row sm:items-center" onSubmit={handleSubmit}>
            <Input
              placeholder="Search by exam title, subject, start date, or status"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
            <Button type="submit" className="w-full sm:w-auto bg-slate-900 text-white hover:bg-slate-800">
              Search
            </Button>
          </form>
        </CardContent>
      </Card>

      {error ? (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      ) : null}

      <div className="space-y-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-slate-900">Results</p>
            <p className="text-sm text-slate-500">{filteredExams.length} exam{filteredExams.length === 1 ? '' : 's'} found</p>
          </div>
          {normalizedQuery && filteredExams.length === 0 ? (
            <p className="text-sm text-slate-500">Try a broader search term, like a date or exam subject.</p>
          ) : null}
        </div>

        {loading ? (
          <div className="grid gap-4 md:grid-cols-2">
            {[...Array(4)].map((_, index) => (
              <div key={index} className="h-28 rounded-2xl border border-slate-200 bg-slate-100 animate-pulse" />
            ))}
          </div>
        ) : filteredExams.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-slate-200 p-8 text-center text-sm text-slate-500">
            No exams matched your search yet.
          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {filteredExams.map((exam) => (
              <Card key={exam._id} className="group overflow-hidden transition hover:-translate-y-0.5 hover:shadow-[0_16px_40px_rgba(15,23,42,0.08)]">
                <div className="border-b border-slate-200 px-6 py-4">
                  <div className="flex items-center justify-between gap-4">
                    <div>
                      <p className="text-sm font-semibold text-slate-500">{exam.subject}</p>
                      <h2 className="mt-2 text-xl font-bold text-slate-950">{exam.title}</h2>
                    </div>
                    <div className="rounded-full bg-slate-100 px-3 py-1 text-xs font-semibold text-slate-600">
                      {exam.status}
                    </div>
                  </div>
                </div>
                <CardContent className="grid gap-3">
                  <div className="flex items-center gap-3 text-sm text-slate-500">
                    <Calendar className="h-4 w-4" />
                    <span>{format(new Date(exam.startTime), 'dd MMM yyyy, HH:mm')}</span>
                  </div>
                  <div className="flex items-center gap-3 text-sm text-slate-500">
                    <FileText className="h-4 w-4" />
                    <span>{exam.durationMinutes} minute{exam.durationMinutes === 1 ? '' : 's'}</span>
                  </div>
                  <div className="flex items-center justify-between gap-4 pt-2">
                    {role === 'admin' ? (
                      <Link href={detailsRoute} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 transition hover:text-slate-700">
                        View exam list <ArrowRight className="h-4 w-4" />
                      </Link>
                    ) : (
                      <Link href={`${detailsRoute}${exam._id}`} className="inline-flex items-center gap-2 text-sm font-semibold text-slate-900 transition hover:text-slate-700">
                        Open exam <ArrowRight className="h-4 w-4" />
                      </Link>
                    )}
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
