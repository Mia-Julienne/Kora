'use client';

import { useEffect, useMemo, useState } from 'react';
import { Activity, Search } from 'lucide-react';
import api from '@/lib/api';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, Td, Th } from '@/components/ui/table';

interface StudentResultRow {
  student: {
    id: string;
    name: string;
    email: string;
    studentId?: string;
    department?: string;
    level?: number | null;
    programme?: string;
  };
  exam: {
    id: string;
    title: string;
    subject: string;
    passMark: number;
    totalMarks: number;
  };
  totalScore: number;
  status: string;
  submittedAt: string;
}

interface StudentResultsResponse {
  results: StudentResultRow[];
  summary: {
    totalStudents: number;
    averageScore: number;
    highestScore: number;
    lowestScore: number;
  };
}

export default function AdminStudentResultsPage() {
  const [results, setResults] = useState<StudentResultRow[]>([]);
  const [summary, setSummary] = useState<StudentResultsResponse['summary'] | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [department, setDepartment] = useState('');
  const [level, setLevel] = useState('');
  const [search, setSearch] = useState('');

  const fetchResults = async ({ quiet = false }: { quiet?: boolean } = {}) => {
    if (quiet) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const query = new URLSearchParams();
      if (department) query.set('department', department);
      if (level) query.set('level', level);
      if (search) query.set('search', search);

      const response = await api.get(`/api/reports/student-results?${query.toString()}`);
      setResults(response.data.results || []);
      setSummary(response.data.summary || null);
    } catch (error) {
      console.error('Failed to load student results', error);
      setResults([]);
      setSummary(null);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    let mounted = true;

    if (!mounted) return;

    fetchResults();

    return () => {
      mounted = false;
    };
  }, []);

  const summaryCards = useMemo(
    () => [
      { label: 'Students with Results', value: summary?.totalStudents ?? 0 },
      { label: 'Average Score', value: summary?.averageScore ?? 0 },
      { label: 'Highest Score', value: summary?.highestScore ?? 0 },
      { label: 'Lowest Score', value: summary?.lowestScore ?? 0 },
    ],
    [summary]
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-slate-500">Admin</p>
          <h1 className="text-3xl font-black tracking-tight text-slate-950">Student Results</h1>
          <p className="mt-2 max-w-2xl text-sm text-slate-600">Review the latest performance summary for students by class and department.</p>
        </div>

        <div className="grid w-full max-w-md gap-3 sm:grid-cols-3">
          <Select
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
            options={[
              { label: 'All Departments', value: '' },
              { label: 'SWE', value: 'SWE' },
              { label: 'CSN', value: 'CSN' },
              { label: 'MKT', value: 'MKT' },
              { label: 'LT', value: 'LT' },
              { label: 'MIDWIFERY', value: 'MIDWIFERY' },
              { label: 'NURSING', value: 'NURSING' },
              { label: 'LAB TECHNOLOGY', value: 'LAB TECHNOLOGY' },
            ]}
          />
          <Select
            value={level}
            onChange={(event) => setLevel(event.target.value)}
            options={[
              { label: 'All Levels', value: '' },
              { label: 'Level 100', value: '100' },
              { label: 'Level 200', value: '200' },
              { label: 'Level 300', value: '300' },
            ]}
          />
          <div className="flex gap-2">
            <Input
              placeholder="Search students"
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              className="flex-1"
            />
            <Button variant="outline" size="icon" onClick={() => fetchResults({ quiet: true })}>
              <Search className={`h-4 w-4 ${refreshing ? 'animate-spin' : ''}`} />
            </Button>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {summaryCards.map((card) => (
          <Card key={card.label}>
            <CardHeader className="pb-2">
              <CardTitle className="text-sm font-semibold text-slate-600">{card.label}</CardTitle>
            </CardHeader>
            <CardContent>
              <p className="text-3xl font-black tracking-tight text-slate-950">{card.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card>
        <CardHeader className="flex items-center justify-between gap-4">
          <div>
            <CardTitle className="text-base font-semibold">Student Performance</CardTitle>
            <p className="text-sm text-slate-500">Latest submission results by student.</p>
          </div>
          <Button variant="ghost" onClick={() => fetchResults({ quiet: true })}>
            {refreshing ? 'Refreshing…' : 'Refresh'}
          </Button>
        </CardHeader>
        <CardContent className="overflow-x-auto">
          <Table>
            <thead>
              <tr>
                <Th>Student</Th>
                <Th>Class</Th>
                <Th>Exam</Th>
                <Th>Score</Th>
                <Th>Status</Th>
                <Th>Submitted</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {loading ? (
                <tr>
                  <Td colSpan={6} className="py-12 text-center text-slate-400">
                    Loading results...
                  </Td>
                </tr>
              ) : results.length === 0 ? (
                <tr>
                  <Td colSpan={6} className="py-12 text-center text-slate-400">
                    No results available.
                  </Td>
                </tr>
              ) : (
                results.map((row) => (
                  <tr key={`${row.student.id}-${row.exam.id}`} className="transition hover:bg-slate-50">
                    <Td>
                      <div className="font-medium text-slate-900">{row.student.name}</div>
                      <div className="text-sm text-slate-500">{row.student.email}</div>
                    </Td>
                    <Td>
                      <div>{row.student.department || '—'}</div>
                      <div className="text-sm text-slate-500">{row.student.level ? `Level ${row.student.level}` : 'Level —'}</div>
                    </Td>
                    <Td>
                      <div className="font-medium text-slate-900">{row.exam.title}</div>
                      <div className="text-sm text-slate-500">{row.exam.subject}</div>
                    </Td>
                    <Td>{row.totalScore}/{row.exam.totalMarks}</Td>
                    <Td>
                      <Badge className={row.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-700'}>
                        {row.status}
                      </Badge>
                    </Td>
                    <Td>{new Date(row.submittedAt).toLocaleString()}</Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </CardContent>
      </Card>
    </div>
  );
}
