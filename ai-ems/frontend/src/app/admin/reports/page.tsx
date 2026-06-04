'use client';

import { useEffect, useState } from 'react';
import { Activity, BarChart2, FileText, ShieldAlert, TrendingUp, Users } from 'lucide-react';
import api from '@/lib/api';

interface InstitutionReport {
  totalExams: number;
  totalStudents: number;
  totalTeachers: number;
  totalSubmissions: number;
  totalCheatEvents: number;
  averageScore: number;
}

export default function AdminReportsPage() {
  const [report, setReport] = useState<InstitutionReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  useEffect(() => {
    let mounted = true;

    const fetchReport = async (quiet = false) => {
      if (quiet) setRefreshing(true);

      try {
        const res = await api.get('/api/reports/institution');
        if (mounted) setReport(res.data.report);
      } catch {
      } finally {
        if (mounted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };

    fetchReport();
    const interval = window.setInterval(() => fetchReport(true), 20_000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, []);

  const stats = report ? [
    { label: 'Exams', value: report.totalExams, icon: FileText, color: 'text-blue-600', bg: 'bg-blue-50', line: 'from-blue-500 to-cyan-400' },
    { label: 'Students', value: report.totalStudents, icon: Users, color: 'text-emerald-600', bg: 'bg-emerald-50', line: 'from-emerald-500 to-teal-400' },
    { label: 'Teachers', value: report.totalTeachers, icon: Users, color: 'text-violet-600', bg: 'bg-violet-50', line: 'from-violet-500 to-fuchsia-400' },
    { label: 'Submissions', value: report.totalSubmissions, icon: BarChart2, color: 'text-slate-600', bg: 'bg-slate-100', line: 'from-slate-700 to-slate-400' },
    { label: 'Flags', value: report.totalCheatEvents, icon: ShieldAlert, color: 'text-rose-600', bg: 'bg-rose-50', line: 'from-rose-500 to-red-400' },
    { label: 'Average', value: `${report.averageScore} pts`, icon: TrendingUp, color: 'text-amber-600', bg: 'bg-amber-50', line: 'from-amber-500 to-orange-400' },
  ] : [];

  return (
    <div className="space-y-6">
      <div className="flex items-end justify-between gap-4">
        <div>
          <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-500 shadow-sm">
            <Activity className={`h-3.5 w-3.5 text-cyan-500 ${refreshing ? 'animate-pulse' : ''}`} />
            {refreshing ? 'Syncing' : 'Live analytics'}
          </div>
          <h1 className="text-3xl font-black tracking-tight text-slate-950">Institution Reports</h1>
        </div>
      </div>

      {loading ? (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, index) => (
            <div key={index} className="h-32 animate-pulse rounded-2xl border border-slate-200 bg-slate-100" />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {stats.map((stat) => (
            <div key={stat.label} className="relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
              <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${stat.line}`} />
              <div className="flex items-start justify-between">
                <div>
                  <p className="text-sm font-semibold text-slate-500">{stat.label}</p>
                  <p className="mt-3 text-4xl font-black tracking-tight text-slate-950">{stat.value}</p>
                </div>
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${stat.bg}`}>
                  <stat.icon className={`h-4 w-4 ${stat.color}`} />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
