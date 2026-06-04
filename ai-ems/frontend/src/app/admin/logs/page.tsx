'use client';

import { useEffect, useState } from 'react';
import { Download, Filter, RefreshCw, Search, Trash2 } from 'lucide-react';
import { useSocket } from '@/hooks/useSocket';
import api from '@/lib/api';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Select } from '@/components/ui/select';
import { Table, Td, Th } from '@/components/ui/table';

interface LogEntry {
  type: string;
  title: string;
  message: string;
  timestamp: string;
  userId?: string;
  userName?: string;
  role?: string;
  examId?: string;
  examTitle?: string;
  teacherId?: string;
  teacherName?: string;
}

export default function AdminLogsPage() {
  const socket = useSocket();
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('all');
  const [daysFilter, setDaysFilter] = useState('7');

  useEffect(() => {
    const loadCachedLogs = () => {
      const savedLogs = localStorage.getItem('admin-logs');
      if (!savedLogs) return;
      try {
        setLogs(JSON.parse(savedLogs));
      } catch (error) {
        console.error('Failed to load logs from storage');
      }
    };

    const fetchLogs = async () => {
      try {
        const res = await api.get('/logs');
        if (res.data?.logs) {
          setLogs(res.data.logs);
          localStorage.setItem('admin-logs', JSON.stringify(res.data.logs.slice(0, 1000)));
        }
      } catch (error) {
        console.error('Failed to fetch logs from server', error);
      }
    };

    loadCachedLogs();
    fetchLogs();
  }, []);

  useEffect(() => {
    if (!socket) return;

    socket.emit('join-admin-room');

    const handleNotification = (notification: LogEntry) => {
      setLogs((current) => {
        const updated = [notification, ...current];
        try {
          localStorage.setItem('admin-logs', JSON.stringify(updated.slice(0, 1000)));
        } catch (error) {
          console.error('Failed to save logs to storage');
        }
        return updated;
      });
    };

    socket.on('admin-notification', handleNotification);

    return () => {
      socket.off('admin-notification', handleNotification);
    };
  }, [socket]);

  const filteredLogs = logs.filter((log) => {
    const matchesSearch =
      !search ||
      log.title.toLowerCase().includes(search.toLowerCase()) ||
      log.message.toLowerCase().includes(search.toLowerCase()) ||
      (log.userName && log.userName.toLowerCase().includes(search.toLowerCase()));

    const matchesType = typeFilter === 'all' || log.type === typeFilter;

    const daysCutoff = new Date();
    daysCutoff.setDate(daysCutoff.getDate() - Number(daysFilter));
    const matchesDate = new Date(log.timestamp) >= daysCutoff;

    return matchesSearch && matchesType && matchesDate;
  });

  const handleExport = () => {
    const csv = [
      ['Timestamp', 'Type', 'Title', 'Message', 'User', 'Role', 'Exam', 'Details'].join(','),
      ...filteredLogs.map((log) =>
        [
          new Date(log.timestamp).toLocaleString(),
          log.type,
          log.title,
          `"${log.message.replace(/"/g, '""')}"`,
          log.userName || '—',
          log.role || '—',
          log.examTitle || '—',
          JSON.stringify({
            userId: log.userId,
            teacherId: log.teacherId,
            examId: log.examId,
          }),
        ].join(',')
      ),
    ].join('\n');

    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `admin-logs-${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  const handleClearLogs = () => {
    if (window.confirm('Clear all logs? This cannot be undone.')) {
      setLogs([]);
      localStorage.removeItem('admin-logs');
    }
  };

  return (
    <div className="space-y-6">
      <section className="flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.18em] text-[var(--secondary)]">Administration</p>
          <h2 className="mt-1 text-3xl font-semibold text-[var(--foreground)]">Activity logs</h2>
          <p className="mt-2 text-sm text-slate-500">View all user logins, logouts, exam activity, and system events with full export capabilities.</p>
        </div>
        <Button onClick={handleExport} variant="outline">
          <Download className="h-4 w-4" />
          Export CSV
        </Button>
      </section>

      <section className="grid gap-4 md:grid-cols-3">
        {[
          { label: 'Total Logs', value: logs.length },
          { label: 'Logins', value: logs.filter((l) => l.type === 'user-login').length },
          { label: 'Exams Started', value: logs.filter((l) => l.type === 'exam-started').length },
        ].map((item) => (
          <Card key={item.label}>
            <CardContent className="pt-6">
              <p className="text-sm text-slate-500">{item.label}</p>
              <p className="mt-2 text-3xl font-semibold text-[var(--foreground)]">{item.value}</p>
            </CardContent>
          </Card>
        ))}
      </section>

      <Card>
        <CardHeader className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
          <div>
            <CardTitle>Event history</CardTitle>
            <CardDescription>Filter, search, and export system activity logs.</CardDescription>
          </div>

          <div className="flex flex-col gap-3 md:flex-row">
            <div className="relative min-w-[260px]">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
              <Input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search by user, title, or message..."
                className="pl-9"
              />
            </div>
            <Select
              value={typeFilter}
              onChange={(event) => setTypeFilter(event.target.value)}
              options={[
                { label: 'All events', value: 'all' },
                { label: 'User login', value: 'user-login' },
                { label: 'User logout', value: 'user-logout' },
                { label: 'Exam created', value: 'exam-created' },
                { label: 'Exam published', value: 'exam-published' },
                { label: 'Exam started', value: 'exam-started' },
                { label: 'Results published', value: 'results-published' },
              ]}
              className="min-w-[160px]"
            />
            <Select
              value={daysFilter}
              onChange={(event) => setDaysFilter(event.target.value)}
              options={[
                { label: 'Last 7 days', value: '7' },
                { label: 'Last 30 days', value: '30' },
                { label: 'All time', value: '3650' },
              ]}
              className="min-w-[140px]"
            />
          </div>
        </CardHeader>

        <CardContent className="overflow-x-auto">
          <Table>
            <thead>
              <tr>
                <Th>Timestamp</Th>
                <Th>Event Type</Th>
                <Th>User</Th>
                <Th>Details</Th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--border)]">
              {filteredLogs.length === 0 ? (
                <tr>
                  <Td colSpan={4} className="py-12 text-center text-slate-400">
                    No logs found.
                  </Td>
                </tr>
              ) : (
                filteredLogs.map((log, idx) => (
                  <tr key={idx} className="transition hover:bg-slate-50">
                    <Td className="whitespace-nowrap text-sm text-slate-500">
                      {new Date(log.timestamp).toLocaleString()}
                    </Td>
                    <Td>
                      <span className="inline-flex rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-medium text-slate-800">
                        {log.type.replace(/[-_]/g, ' ')}
                      </span>
                    </Td>
                    <Td>
                      <div>
                        <p className="font-medium text-[var(--foreground)]">{log.userName || '—'}</p>
                        <p className="text-xs text-slate-500">{log.role || '—'}</p>
                      </div>
                    </Td>
                    <Td className="text-sm text-slate-600">{log.message}</Td>
                  </tr>
                ))
              )}
            </tbody>
          </Table>
        </CardContent>
      </Card>

      <div className="flex justify-end">
        <Button variant="outline" className="text-red-600 hover:bg-red-50" onClick={handleClearLogs}>
          <Trash2 className="h-4 w-4" />
          Clear all logs
        </Button>
      </div>
    </div>
  );
}
