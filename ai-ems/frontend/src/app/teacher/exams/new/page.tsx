'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Activity, ArrowLeft } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import api from '@/lib/api';
import { toIsoFromDatetimeLocal } from '@/lib/examTime';

export default function NewExamPage() {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({
    title: '',
    subject: '',
    startTime: '',
    durationMinutes: '60',
    totalMarks: '100',
    passMark: '50',
    freezeDurationMins: '15',
  });

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    setForm({ ...form, [event.target.name]: event.target.value });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError('');
    setLoading(true);

    try {
      const res = await api.post('/api/exams', {
        ...form,
        startTime: toIsoFromDatetimeLocal(form.startTime),
        startTimeLocal: form.startTime,
        durationMinutes: Number(form.durationMinutes),
        totalMarks: Number(form.totalMarks),
        passMark: Number(form.passMark),
        freezeDurationMins: Number(form.freezeDurationMins),
      });
      router.push(`/teacher/exams/${res.data.exam._id}`);
    } catch (err: any) {
      setError(err.response?.data?.error || 'Failed to create exam.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <section className="flex items-start gap-3">
        <Link href="/teacher/exams">
          <Button variant="ghost" size="icon">
            <ArrowLeft className="h-4 w-4" />
          </Button>
        </Link>
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-500 shadow-sm">
            <Activity className="h-3.5 w-3.5 text-cyan-500" />
            Draft setup
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950">Create New Exam</h1>
          <p className="mt-2 text-sm text-slate-500">Saved as draft. Add questions after creation.</p>
        </div>
      </section>

      <Card className="max-w-2xl overflow-hidden border-slate-200 shadow-sm">
        <div className="h-1 bg-gradient-to-r from-blue-500 to-cyan-400" />
        <CardHeader>
          <CardTitle className="text-base font-semibold">Exam Details</CardTitle>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="space-y-5">
            <div className="space-y-1.5">
              <Label>Exam Title *</Label>
              <Input name="title" value={form.title} onChange={handleChange} placeholder="Database Management Final Exam" required />
            </div>
            <div className="space-y-1.5">
              <Label>Subject / Course Code</Label>
              <Input name="subject" value={form.subject} onChange={handleChange} placeholder="CSC 412 or Database Systems" />
            </div>
            <div className="space-y-1.5">
              <Label>Start Date & Time *</Label>
              <Input name="startTime" type="datetime-local" value={form.startTime} onChange={handleChange} required />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Duration (minutes) *</Label>
                <Input name="durationMinutes" type="number" min="1" value={form.durationMinutes} onChange={handleChange} required />
              </div>
              <div className="space-y-1.5">
                <Label>Freeze Penalty (minutes)</Label>
                <Input name="freezeDurationMins" type="number" min="1" max="60" value={form.freezeDurationMins} onChange={handleChange} />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1.5">
                <Label>Total Marks *</Label>
                <Input name="totalMarks" type="number" min="1" value={form.totalMarks} onChange={handleChange} required />
              </div>
              <div className="space-y-1.5">
                <Label>Pass Mark *</Label>
                <Input name="passMark" type="number" min="0" value={form.passMark} onChange={handleChange} required />
              </div>
            </div>
            {error && <p className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-600">{error}</p>}
            <div className="flex gap-3 pt-2">
              <Button type="submit" disabled={loading} className="bg-slate-900 text-white hover:bg-slate-800">
                {loading ? 'Creating...' : 'Create Exam'}
              </Button>
              <Link href="/teacher/exams">
                <Button type="button" variant="outline">Cancel</Button>
              </Link>
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
