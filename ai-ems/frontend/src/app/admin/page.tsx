'use client';

import { useEffect, useState } from 'react';
import { Activity, ArrowUpRight, BookOpen, Database, ShieldAlert, UserCog, Users } from 'lucide-react';
import { useSocket } from '@/hooks/useSocket';
import api from '@/lib/api';
import type { AdminStats } from '@/types';

interface AdminNotification {
  type: string;
  title: string;
  message: string;
  timestamp: string;
}

const statMeta = [
  {
    key: 'totalTeachers',
    title: 'Teachers',
    icon: BookOpen,
    accent: 'from-blue-500 to-cyan-400',
    tint: 'text-blue-700',
  },
  {
    key: 'totalStudents',
    title: 'Students',
    icon: Users,
    accent: 'from-emerald-500 to-teal-400',
    tint: 'text-emerald-700',
  },
  {
    key: 'totalUsers',
    title: 'Accounts',
    icon: UserCog,
    accent: 'from-amber-500 to-orange-400',
    tint: 'text-amber-700',
  },
  {
    key: 'suspendedUsers',
    title: 'Suspended',
    icon: ShieldAlert,
    accent: 'from-rose-500 to-red-400',
    tint: 'text-rose-700',
  },
] as const;

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<AdminStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [notifications, setNotifications] = useState<AdminNotification[]>([]);
  const [activeExams, setActiveExams] = useState<{ id: string; title: string; activeCount: number; assignedCount: number; startTime: string; students?: { id: string | null; name: string; status: string; cheatEvents: number }[]; totalCheatEvents?: number }[]>([]);
  const socket = useSocket();

  useEffect(() => {
    if (!socket) return;

    socket.emit('join-admin-room');

    const handleNotification = (notification: AdminNotification) => {
      setNotifications((current) => [notification, ...current].slice(0, 20));
      // update activeExams live when exam-started arrives
      try {
        const payload: any = notification as any;
        if (payload.type === 'exam-started') {
          const metaCount = payload.metadata?.activeStudentCount ?? (payload.activeCount ?? null);
          setActiveExams((current) => {
            const found = current.find((e) => e.id === (payload.examId || payload.exam?.id));
            if (found) {
              return current.map((e) => e.id === found.id ? { ...e, activeCount: metaCount ?? e.activeCount } : e);
            }
            if (payload.examId) {
              return [{ id: payload.examId, title: payload.examTitle || payload.message || 'Exam', activeCount: metaCount ?? 1, assignedCount: payload.assignedCount ?? 0, startTime: payload.startTime || new Date().toISOString() }, ...current].slice(0, 10);
            }
            return current;
          });
        }
      } catch (err) {
        // ignore
      }
    };

    socket.on('admin-notification', handleNotification);

    return () => {
      socket.off('admin-notification', handleNotification);
    };
  }, [socket]);

  useEffect(() => {
    let mounted = true;

    const fetchStats = async (quiet = false) => {
      if (quiet) setRefreshing(true);

      try {
        const response = await api.get('/api/users/stats');
        if (mounted) {
          setStats(response.data.stats);
          setError('');
        }
      } catch (err: any) {
        console.error('Failed to fetch admin stats', err);
        if (mounted) {
          setError(err.response?.data?.error || 'Could not reach the database API. Make sure the backend is running on port 5000.');
        }
      } finally {
        if (mounted) {
          setLoading(false);
          setRefreshing(false);
        }
      }
    };

    fetchStats();
    const fetchActive = async () => {
      try {
        const res = await api.get('/api/reports/active-exams');
        setActiveExams(res.data.exams || []);
      } catch (err) {
        console.error('Failed to fetch active exams', err);
      }
    };

    fetchActive();
    const interval = window.setInterval(() => fetchStats(true), 15_000);

    return () => {
      mounted = false;
      window.clearInterval(interval);
    };
  }, []);

  const totalUsers = stats?.totalUsers ?? 0;
  const activeUsers = Math.max(totalUsers - (stats?.suspendedUsers ?? 0), 0);
  const activeRate = totalUsers ? Math.round((activeUsers / totalUsers) * 100) : 0;
  const totalActiveStudents = activeExams.reduce((sum, e) => sum + (e.activeCount || 0), 0);

  return (
    <div className="space-y-6">
      <section className="relative overflow-hidden rounded-[1.35rem] border border-slate-200 bg-slate-950 px-6 py-6 text-white shadow-[0_24px_70px_rgba(15,23,42,0.18)]">
        <div className="absolute inset-y-0 right-0 w-1/2 bg-[radial-gradient(circle_at_65%_30%,rgba(45,212,191,0.26),transparent_34%),radial-gradient(circle_at_80%_78%,rgba(200,162,79,0.2),transparent_30%)]" />
        <div className="relative flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div>
            <div className="mb-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.08] px-3 py-1.5 text-xs font-semibold text-slate-300">
              <Activity className={`h-3.5 w-3.5 text-emerald-300 ${refreshing ? 'animate-pulse' : ''}`} />
              {refreshing ? 'Syncing' : 'Admin Control'}
            </div>
            <h2 className="max-w-xl text-3xl font-black tracking-tight sm:text-4xl">
              Clean oversight for every exam operation.
            </h2>
          </div>

          <div className="grid min-w-[250px] grid-cols-2 gap-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.08] p-4 backdrop-blur">
              <p className="text-xs text-slate-400">Active</p>
              <p className="mt-1 text-3xl font-black">{loading ? '...' : activeRate}%</p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/[0.08] p-4 backdrop-blur">
              <p className="text-xs text-slate-400">Users</p>
              <p className="mt-1 text-3xl font-black">{loading ? '...' : totalUsers}</p>
            </div>
          </div>
        </div>
      </section>

      {error && (
        <div className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-700">
          {error}
        </div>
      )}

      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {statMeta.map((item) => {
          const Icon = item.icon;
          const value = stats ? stats[item.key] : '...';

          return (
            <div
              key={item.key}
              className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-[0_18px_45px_rgba(15,23,42,0.08)]"
            >
              <div className={`absolute inset-x-0 top-0 h-1 bg-gradient-to-r ${item.accent}`} />
              <div className="flex items-start justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-500">{item.title}</p>
                  <p className="mt-3 text-4xl font-black tracking-tight text-slate-950">{loading ? '...' : value}</p>
                </div>
                <div className={`flex h-11 w-11 items-center justify-center rounded-xl ${item.tint}`}>
                  <Icon className="h-5 w-5" />
                </div>
              </div>
            </div>
          );
        })}

        <div className="group relative overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-[0_18px_45px_rgba(15,23,42,0.08)]">
          <div className="absolute inset-x-0 top-0 h-1 bg-gradient-to-r from-emerald-500 to-teal-400" />
          <div className="flex items-start justify-between gap-4">
            <div>
              <p className="text-sm font-semibold text-slate-500">Active Students</p>
              <p className="mt-3 text-4xl font-black tracking-tight text-slate-950">{loading ? '...' : totalActiveStudents}</p>
            </div>
            <div className="flex h-11 w-11 items-center justify-center rounded-xl text-emerald-700 bg-emerald-50">
              <Users className="h-5 w-5" />
            </div>
          </div>
        </div>
      </section>

      <section className="grid gap-5 xl:grid-cols-[1.15fr_0.85fr]">
        <div className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-950">System Pulse</h3>
                <p className="text-sm text-slate-400">Live readiness snapshot</p>
              </div>
              <div className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Stable</div>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              {[
                { label: 'Database', value: 'Online', icon: Database },
                { label: 'Auth', value: 'Secured', icon: ShieldAlert },
                { label: 'Activity', value: 'Normal', icon: ArrowUpRight },
              ].map((item) => {
                const Icon = item.icon;
                return (
                  <div key={item.label} className="rounded-xl border border-slate-100 bg-slate-50 p-4">
                    <Icon className="h-5 w-5 text-slate-500" />
                    <p className="mt-4 text-xs font-semibold uppercase tracking-[0.16em] text-slate-400">{item.label}</p>
                    <p className="mt-1 text-sm font-bold text-slate-900">{item.value}</p>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-950">Live Notifications</h3>
                <p className="text-sm text-slate-400">Who logged in, who logged out, and exam activity.</p>
              </div>
              <div className="rounded-full bg-cyan-50 px-3 py-1 text-xs font-bold text-cyan-700">Live</div>
            </div>

            <div className="space-y-3">
                  {notifications.length === 0 ? (
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm text-slate-500">
                  Waiting for activity...
                </div>
              ) : (
                notifications.map((notification) => (
                  <div key={`${notification.type}-${notification.timestamp}`} className="rounded-2xl border border-slate-100 bg-slate-50 p-4">
                    <div className="flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-semibold text-slate-950">{notification.title}</p>
                        <p className="mt-2 text-sm text-slate-600">{notification.message}</p>
                      </div>
                      <p className="text-xs uppercase tracking-[0.12em] text-slate-400">{new Date(notification.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</p>
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm mt-4">
            <div className="mb-5 flex items-center justify-between">
              <div>
                <h3 className="text-base font-bold text-slate-950">Active Exams</h3>
                <p className="text-sm text-slate-400">Currently running exam sessions</p>
              </div>
              <div className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-bold text-emerald-700">Live</div>
            </div>

            <div className="space-y-3">
              {activeExams.length === 0 ? (
                <div className="rounded-2xl border border-slate-100 bg-slate-50 p-4 text-sm text-slate-500">No active exams</div>
              ) : (
                activeExams.map((exam) => (
                  <div key={exam.id} className="rounded-xl border border-slate-100 px-4 py-3">
                    <div className="flex items-start justify-between">
                      <div>
                        <p className="text-sm font-bold text-slate-900">{exam.title}</p>
                        <p className="text-xs text-slate-400">Assigned: {exam.assignedCount} • Running: {exam.activeCount}</p>
                        {exam.totalCheatEvents !== undefined && (
                          <p className="mt-1 text-xs text-red-600">Total cheat events: {exam.totalCheatEvents}</p>
                        )}
                      </div>
                      <div className="text-sm font-medium text-slate-500">{new Date(exam.startTime).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</div>
                    </div>

                    {exam.students && exam.students.length > 0 && (
                      <div className="mt-3 grid gap-2">
                        {exam.students.slice(0, 6).map((s) => (
                          <div key={s.id || s.name} className="flex items-center justify-between rounded-md bg-slate-50 px-3 py-2 text-sm">
                            <div>
                              <p className="font-medium text-slate-900">{s.name}</p>
                              <p className="text-xs text-slate-400">{s.status}</p>
                            </div>
                            <div className="text-xs text-red-500">{s.cheatEvents}</div>
                          </div>
                        ))}
                        {exam.students.length > 6 && (
                          <div className="text-xs text-slate-500">and {exam.students.length - 6} more...</div>
                        )}
                      </div>
                    )}

                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h3 className="text-base font-bold text-slate-950">Focus</h3>
              <p className="text-sm text-slate-400">Today</p>
            </div>
            <div className="h-2 w-2 rounded-full bg-cyan-400 shadow-[0_0_0_6px_rgba(34,211,238,0.12)]" />
          </div>

          <div className="space-y-3">
            {[
              ['User access', 'Review new accounts'],
              ['Reports', 'Monitor exam outcomes'],
              ['Integrity', 'Check proctoring flags'],
            ].map(([title, subtitle]) => (
              <div key={title} className="flex items-center justify-between rounded-xl border border-slate-100 px-4 py-3">
                <div>
                  <p className="text-sm font-bold text-slate-900">{title}</p>
                  <p className="text-xs text-slate-400">{subtitle}</p>
                </div>
                <ArrowUpRight className="h-4 w-4 text-slate-300" />
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}
