'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { AlertCircle, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import api from '@/lib/api';
import { Exam } from '@/types';

export default function AdminExamsPage() {
  const router = useRouter();
  const [exams, setExams] = useState<Exam[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [deleting, setDeleting] = useState<string | null>(null);

  useEffect(() => {
    const loadExams = async () => {
      try {
        const response = await api.get('/api/exams');
        setExams(response.data.exams || []);
      } catch (err: any) {
        setError(err.response?.data?.error || 'Failed to load exams.');
      } finally {
        setLoading(false);
      }
    };
    loadExams();
  }, []);

  const handleDelete = async (examId: string) => {
    if (!confirm('Delete this exam permanently?')) return;
    setDeleting(examId);
    try {
      await api.delete(`/api/exams/${examId}`);
      setExams((current) => current.filter((exam) => exam._id !== examId));
    } catch (err: any) {
      alert(err.response?.data?.error || 'Could not delete exam.');
    } finally {
      setDeleting(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Exam Management</h1>
          <p className="text-sm text-slate-500">Create, review, and delete exams across the system.</p>
        </div>
        <div className="flex gap-2">
          <Link href="/teacher/exams/new">
            <Button className="bg-slate-900 text-white hover:bg-slate-800">
              <Plus className="h-4 w-4" />
              Create Exam
            </Button>
          </Link>
        </div>
      </div>

      {loading ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-12 text-center text-slate-400">Loading exams...</CardContent>
        </Card>
      ) : error ? (
        <Card className="border-0 shadow-sm border-red-100 bg-red-50">
          <CardContent className="flex items-start gap-3 text-sm text-red-700">
            <AlertCircle className="mt-0.5 h-4 w-4" />
            {error}
          </CardContent>
        </Card>
      ) : exams.length === 0 ? (
        <Card className="border-0 shadow-sm">
          <CardContent className="py-12 text-center text-slate-400">No exams available. Create a new exam to get started.</CardContent>
        </Card>
      ) : (
        <div className="grid gap-4">
          {exams.map((exam) => (
            <Card key={exam._id} className="border-0 shadow-sm">
              <CardContent className="flex items-center justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h2 className="text-lg font-semibold text-slate-900">{exam.title}</h2>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs font-medium text-slate-600">{exam.status}</span>
                  </div>
                  <p className="text-sm text-slate-500">
                    {exam.subject || 'No subject'} • {exam.durationMinutes} min • {exam.totalMarks} marks
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Link href={`/teacher/exams/${exam._id}`}>
                    <Button variant="outline" className="border-slate-200 text-slate-700 hover:bg-slate-50">
                      <Pencil className="h-4 w-4" />
                      Edit
                    </Button>
                  </Link>
                  <Button variant="ghost" className="text-red-500 hover:bg-red-50 hover:text-red-700" disabled={deleting === exam._id} onClick={() => handleDelete(exam._id)}>
                    <Trash2 className="h-4 w-4" />
                    {deleting === exam._id ? 'Deleting...' : 'Delete'}
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
