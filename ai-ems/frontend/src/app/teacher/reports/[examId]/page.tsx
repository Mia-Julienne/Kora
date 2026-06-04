'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowLeft, Download, Radio } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import api from '@/lib/api';
import { exportReportPDF } from '@/lib/exportPDF';

interface ClassReport {
  examTitle: string;
  subject: string;
  totalStudents: number;
  totalMarks: number;
  passMark: number;
  average: number;
  highest: number;
  lowest: number;
  passRate: number;
  ranked: Array<{
    student: { name: string; email: string; studentId?: string };
    mcqScore: number;
    structuralScore: number;
    totalScore: number;
    passed: boolean;
    cheatEvents: number;
    submittedAt: string;
  }>;
  questionDifficulty: Array<{
    questionId: string;
    questionText: string;
    correctRate: number;
  }>;
}

export default function ReportDetailPage() {
  const { examId } = useParams<{ examId: string }>();
  const [report, setReport] = useState<ClassReport | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api.get(`/api/reports/class/${examId}`)
      .then((res) => setReport(res.data.report))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [examId]);

  const exportCSV = () => {
    if (!report) return;
    const rows = [
      ['Rank', 'Name', 'Student ID', 'MCQ Score', 'Structural Score', 'Total', 'Pass/Fail', 'Cheat Events'],
      ...report.ranked.map((row, index) => [
        index + 1,
        row.student.name,
        row.student.studentId || '-',
        row.mcqScore,
        row.structuralScore,
        row.totalScore,
        row.passed ? 'PASS' : 'FAIL',
        row.cheatEvents,
      ]),
    ];
    const csv = rows.map((row) => row.join(',')).join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${report.examTitle}_results.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  if (loading) return <div className="text-sm text-slate-400">Loading report...</div>;
  if (!report) return <div className="py-12 text-center text-slate-400">No submissions found for this exam yet.</div>;

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/teacher/reports"><Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button></Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">{report.examTitle}</h1>
            <p className="text-sm text-slate-500">{report.subject}</p>
          </div>
        </div>
        <div className="flex gap-2">
          <Link href={`/teacher/live/${examId}`}>
            <Button variant="outline"><Radio className="h-4 w-4 text-green-500" />Live Monitor</Button>
          </Link>
          <Button variant="outline" onClick={exportCSV}><Download className="h-4 w-4" />CSV</Button>
          <Button variant="outline" onClick={() => exportReportPDF(report)}><Download className="h-4 w-4" />PDF</Button>
        </div>
      </div>

      <div className="mb-8 grid grid-cols-2 gap-4 md:grid-cols-4">
        {[
          { label: 'Average Score', value: `${report.average} / ${report.totalMarks}` },
          { label: 'Highest Score', value: report.highest },
          { label: 'Lowest Score', value: report.lowest },
          { label: 'Pass Rate', value: `${report.passRate}%` },
        ].map((stat) => (
          <Card key={stat.label} className="border-0 shadow-sm">
            <CardContent className="pb-4 pt-5">
              <p className="mb-1 text-xs text-slate-500">{stat.label}</p>
              <p className="text-2xl font-bold text-slate-900">{stat.value}</p>
            </CardContent>
          </Card>
        ))}
      </div>

      <Card className="mb-8 border-0 shadow-sm">
        <CardHeader><CardTitle className="text-base font-semibold">Results ({report.totalStudents} students)</CardTitle></CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-y border-slate-100 bg-slate-50">
                <tr>
                  {['Rank', 'Name', 'Student ID', 'MCQ', 'Structural', 'Total', 'Result', 'Violations'].map((heading) => (
                    <th key={heading} className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-50">
                {report.ranked.map((row, index) => (
                  <tr key={`${row.student.email}-${index}`} className="hover:bg-slate-50">
                    <td className="px-4 py-3 font-semibold text-slate-600">#{index + 1}</td>
                    <td className="px-4 py-3 font-medium text-slate-900">{row.student.name}</td>
                    <td className="px-4 py-3 text-slate-500">{row.student.studentId || '-'}</td>
                    <td className="px-4 py-3 text-slate-700">{row.mcqScore}</td>
                    <td className="px-4 py-3 text-slate-700">{row.structuralScore}</td>
                    <td className="px-4 py-3 font-bold text-slate-900">{row.totalScore}</td>
                    <td className="px-4 py-3">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${row.passed ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-600'}`}>
                        {row.passed ? 'PASS' : 'FAIL'}
                      </span>
                    </td>
                    <td className="px-4 py-3">{row.cheatEvents > 0 ? <span className="font-medium text-orange-600">{row.cheatEvents}</span> : <span className="text-slate-300">0</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>

      {report.questionDifficulty.length > 0 && (
        <Card className="border-0 shadow-sm">
          <CardHeader><CardTitle className="text-base font-semibold">MCQ Question Difficulty</CardTitle></CardHeader>
          <CardContent>
            <div className="space-y-3">
              {report.questionDifficulty.map((question) => (
                <div key={question.questionId}>
                  <div className="mb-1 flex items-center justify-between">
                    <p className="flex-1 truncate pr-4 text-sm text-slate-700">{question.questionText}</p>
                    <span className={`text-sm font-semibold ${question.correctRate >= 70 ? 'text-green-600' : question.correctRate >= 40 ? 'text-orange-500' : 'text-red-500'}`}>{question.correctRate}% correct</span>
                  </div>
                  <div className="h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className={`h-2 rounded-full ${question.correctRate >= 70 ? 'bg-green-500' : question.correctRate >= 40 ? 'bg-orange-400' : 'bg-red-400'}`} style={{ width: `${question.correctRate}%` }} />
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}
