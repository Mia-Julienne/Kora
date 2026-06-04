'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams } from 'next/navigation';
import Link from 'next/link';
import Image from 'next/image';
import { ArrowLeft, Eye, Wifi, XCircle, Zap } from 'lucide-react';
import { io, Socket } from 'socket.io-client';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import api from '@/lib/api';

interface LiveStudent {
  submissionId: string;
  studentName: string;
  cheatEvents: Array<{ type: string; timestamp: string; thumbnail?: string }>;
  lastSeen: string;
  frozen: boolean;
  lastThumbnail?: string;
}

interface Alert {
  id: string;
  msg: string;
  type: string;
  timestamp: string;
}

export default function LiveMonitoringPage() {
  const { examId } = useParams<{ examId: string }>();
  const [examTitle, setExamTitle] = useState('');
  const [students, setStudents] = useState<Map<string, LiveStudent>>(new Map());
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [connected, setConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);

  const addAlert = useCallback((msg: string, type: string) => {
    setAlerts((prev) => [
      { id: `${Date.now()}-${Math.random()}`, msg, type, timestamp: new Date().toLocaleTimeString() },
      ...prev.slice(0, 29),
    ]);
  }, []);

  useEffect(() => {
    api.get(`/api/exams/${examId}`).then((res) => setExamTitle(res.data.exam.title)).catch(() => {});

    api.get(`/api/proctoring/live/${examId}`).then((res) => {
      const map = new Map<string, LiveStudent>();
      res.data.liveStudents?.forEach((student: any) => {
        const lastEvent = student.lastEvent;
        map.set(String(student.submissionId), {
          submissionId: String(student.submissionId),
          studentName: student.student?.name || 'Unknown',
          cheatEvents: lastEvent ? [{ type: lastEvent.type, timestamp: lastEvent.timestamp, thumbnail: lastEvent.thumbnail }] : [],
          lastSeen: student.startedAt,
          frozen: false,
          lastThumbnail: lastEvent?.thumbnail || undefined,
        });
      });
      setStudents(map);
    }).catch(() => {});

    const socket = io(process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000', {
      transports: ['websocket'],
    });

    socket.on('connect', () => {
      setConnected(true);
      socket.emit('join-teacher-room', { examId });
    });

    socket.on('disconnect', () => setConnected(false));

    socket.on('student-cheat-alert', (data) => {
      const label = data.freezeApplied ? '-> FROZEN' : '-> Warning';
      addAlert(`${data.studentName}: ${data.type.replace(/_/g, ' ')} ${label}`, data.type);

      setStudents((prev) => {
        const map = new Map(prev);
        const existing: LiveStudent = map.get(data.submissionId) || {
          submissionId: data.submissionId,
          studentName: data.studentName,
          cheatEvents: [],
          lastSeen: new Date().toISOString(),
          frozen: false,
        };

        const cheatEvents = [
          { type: data.type, timestamp: data.timestamp, thumbnail: data.thumbnail },
          ...existing.cheatEvents.slice(0, 9),
        ];

        map.set(data.submissionId, {
          ...existing,
          cheatEvents,
          frozen: data.freezeApplied,
          lastSeen: new Date().toISOString(),
          lastThumbnail: data.thumbnail || existing.lastThumbnail,
        });
        return map;
      });
    });

    socket.on('student-escalation', (data) => {
      addAlert(`ESCALATION: ${data.message}`, 'ESCALATION');
    });

    socket.on('student-active', (data) => {
      setStudents((prev) => {
        const map = new Map(prev);
        const existing = map.get(data.submissionId);
        if (existing) map.set(data.submissionId, { ...existing, lastSeen: data.lastSeen });
        return map;
      });
    });

    socketRef.current = socket;
    return () => {
      socket.disconnect();
    };
  }, [addAlert, examId]);

  const forceFreeze = (submissionId: string, studentName: string) => {
    socketRef.current?.emit('force-freeze', { submissionId, examId, freezeDurationMins: 15 });
    addAlert(`Manual freeze: ${studentName}`, 'FORCE_FREEZE');
  };

  const terminateExam = (submissionId: string, studentName: string) => {
    if (!confirm(`Terminate ${studentName}'s exam? This cannot be undone.`)) return;
    socketRef.current?.emit('terminate-exam', { submissionId });
    addAlert(`Exam terminated: ${studentName}`, 'TERMINATE');
  };

  const alertBg = (type: string) => {
    if (['ESCALATION', 'TERMINATE', 'FORCE_FREEZE'].includes(type)) return 'bg-red-900/80 text-red-100';
    if (type === 'TAB_SWITCH') return 'bg-orange-900/80 text-orange-100';
    if (['HEAD_TURN', 'FACE_ABSENT', 'CAMERA_BLUR', 'MULTIPLE_FACES'].includes(type)) return 'bg-yellow-900/80 text-yellow-100';
    return 'bg-slate-800 text-slate-200';
  };

  const studentsArray = Array.from(students.values());

  return (
    <div>
      <div className="mb-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <Link href="/teacher/exams">
            <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
          </Link>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Live Monitor</h1>
            <p className="text-sm text-slate-500">{examTitle}</p>
          </div>
        </div>
        <div className="flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5">
          <Wifi className={`h-3.5 w-3.5 ${connected ? 'text-green-500' : 'text-slate-400'}`} />
          <span className={`text-xs font-medium ${connected ? 'text-green-600' : 'text-slate-400'}`}>
            {connected ? 'Live' : 'Connecting...'}
          </span>
          {connected && <div className="h-1.5 w-1.5 animate-pulse rounded-full bg-green-500" />}
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2">
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">Active Students ({studentsArray.length})</h2>

          {studentsArray.length === 0 ? (
            <Card className="border-0 shadow-sm">
              <CardContent className="py-16 text-center">
                <Eye className="mx-auto mb-3 h-10 w-10 text-slate-200" />
                <p className="text-sm text-slate-400">No active students yet. Students appear here when they enter the exam.</p>
              </CardContent>
            </Card>
          ) : (
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              {studentsArray.map((student) => (
                <div
                  key={student.submissionId}
                  className={`overflow-hidden rounded-xl border-2 bg-white transition-colors ${
                    student.frozen
                      ? 'border-red-400'
                      : student.cheatEvents.length >= 3
                      ? 'border-orange-400'
                      : student.cheatEvents.length > 0
                      ? 'border-yellow-300'
                      : 'border-slate-200'
                  }`}
                >
                  <div className="relative flex h-24 items-center justify-center bg-slate-900">
                    {student.lastThumbnail ? (
                      <Image
                        src={student.lastThumbnail}
                        alt={student.studentName}
                        fill
                        unoptimized
                        sizes="(min-width: 640px) 50vw, 100vw"
                        className="object-cover"
                      />
                    ) : (
                      <div className="text-xs text-slate-600">No camera snapshot</div>
                    )}

                    {student.frozen && (
                      <div className="absolute inset-0 flex items-center justify-center bg-red-900/70">
                        <span className="text-xs font-bold tracking-widest text-white">FROZEN</span>
                      </div>
                    )}

                    {student.cheatEvents.length > 0 && (
                      <div className="absolute right-2 top-2 flex h-6 w-6 items-center justify-center rounded-full bg-red-500">
                        <span className="text-[10px] font-bold text-white">{student.cheatEvents.length}</span>
                      </div>
                    )}
                  </div>

                  <div className="p-3">
                    <p className="truncate text-sm font-semibold text-slate-900">{student.studentName}</p>
                    <p className="mb-2 text-xs text-slate-400">
                      {student.cheatEvents.length} event{student.cheatEvents.length !== 1 ? 's' : ''} | Last seen {new Date(student.lastSeen).toLocaleTimeString()}
                    </p>

                    {student.cheatEvents.slice(0, 2).map((event, index) => (
                      <div key={`${event.timestamp}-${index}`} className="mb-1 truncate rounded bg-orange-50 px-1.5 py-0.5 text-[10px] text-orange-600">
                        {event.type.replace(/_/g, ' ')}
                      </div>
                    ))}

                    <div className="mt-2 flex gap-1.5">
                      <Button size="sm" variant="outline" className="h-7 flex-1 border-orange-300 text-xs text-orange-700 hover:bg-orange-50" onClick={() => forceFreeze(student.submissionId, student.studentName)}>
                        <Zap className="mr-1 h-3 w-3" /> Freeze
                      </Button>
                      <Button size="sm" variant="outline" className="h-7 flex-1 border-red-300 text-xs text-red-700 hover:bg-red-50" onClick={() => terminateExam(student.submissionId, student.studentName)}>
                        <XCircle className="mr-1 h-3 w-3" /> End
                      </Button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div>
          <h2 className="mb-3 text-sm font-bold uppercase tracking-wider text-slate-500">Live Alert Feed</h2>
          <div className="h-[600px] space-y-1.5 overflow-y-auto rounded-xl bg-slate-900 p-3">
            {alerts.length === 0 ? (
              <p className="py-8 text-center text-xs text-slate-600">Monitoring active. Violations appear here instantly.</p>
            ) : (
              alerts.map((alert) => (
                <div key={alert.id} className={`rounded-lg px-3 py-2 text-xs font-medium ${alertBg(alert.type)}`}>
                  <span className="mr-2 text-[10px] opacity-50">{alert.timestamp}</span>
                  {alert.msg}
                </div>
              ))
            )}
          </div>
          <p className="mt-2 text-center text-[10px] text-slate-400">Last 30 events shown</p>
        </div>
      </div>
    </div>
  );
}
