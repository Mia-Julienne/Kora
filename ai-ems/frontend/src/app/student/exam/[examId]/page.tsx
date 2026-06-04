'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useSession } from 'next-auth/react';
import { io, Socket } from 'socket.io-client';
import CameraGate from '@/components/exam/CameraGate';
import ProctoringCamera from '@/components/exam/ProctoringCamera';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import api from '@/lib/api';
import { getLocalWallTime } from '@/lib/examTime';
import { MCQAnswer, Question, StructuralAnswer } from '@/types';

type ExamPhase = 'camera-gate' | 'active' | 'submitted' | 'error';

export default function ExamSessionPage() {
  const { examId } = useParams<{ examId: string }>();
  const router = useRouter();
  const { data: session } = useSession();

  const [phase, setPhase] = useState<ExamPhase>('camera-gate');
  const [loadingSession, setLoadingSession] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submissionId, setSubmissionId] = useState('');
  const [examTitle, setExamTitle] = useState('');
  const [questions, setQuestions] = useState<Question[]>([]);
  const [timeLeft, setTimeLeft] = useState(0);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [freezeDurationSecs, setFreezeDurationSecs] = useState(15 * 60);
  const [mcqAnswers, setMcqAnswers] = useState<MCQAnswer[]>([]);
  const [structuralAnswers, setStructuralAnswers] = useState<StructuralAnswer[]>([]);
  const [lateSeconds, setLateSeconds] = useState(0);
  const [frozen, setFrozen] = useState(false);
  const [freezeSecsLeft, setFreezeSecsLeft] = useState(0);
  const [warningMsg, setWarningMsg] = useState('');
  const [terminated, setTerminated] = useState(false);
  const [cheatCount, setCheatCount] = useState(0);

  const submissionIdRef = useRef('');
  const cheatCountRef = useRef(0);
  const socketRef = useRef<Socket | null>(null);
  const autoSaveRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const heartbeatRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const freezeTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const inactivityRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastActivityRef = useRef(Date.now());
  const softWarnShownRef = useRef(false);
  const hardWarnShownRef = useRef(false);

  const triggerFreeze = useCallback((durationSecs: number) => {
    setFrozen(true);
    setFreezeSecsLeft(durationSecs);
    if (freezeTimerRef.current) clearInterval(freezeTimerRef.current);

    freezeTimerRef.current = setInterval(() => {
      setFreezeSecsLeft((prev) => {
        if (prev <= 1) {
          if (freezeTimerRef.current) clearInterval(freezeTimerRef.current);
          setFrozen(false);
          return 0;
        }
        return prev - 1;
      });
    }, 1000);
  }, []);

  const handleCheatEvent = useCallback(async (type: string, thumbnail?: string | null) => {
    if (!submissionIdRef.current || submitting || phase !== 'active') return;

    cheatCountRef.current += 1;
    const count = cheatCountRef.current;
    setCheatCount(count);

    const freezeTypes = ['TAB_SWITCH', 'HEAD_TURN', 'FACE_ABSENT', 'CAMERA_BLUR', 'MULTIPLE_FACES'];
    const freezeApplied = freezeTypes.includes(type) && count > 1;

    if (count === 1) {
      setWarningMsg(`${type.replace(/_/g, ' ')}: Warning issued. Next violation freezes your exam.`);
      setTimeout(() => setWarningMsg(''), 6000);
    } else if (freezeApplied) {
      triggerFreeze(freezeDurationSecs);
      setWarningMsg('');
    }

    if (socketRef.current?.connected) {
      socketRef.current.emit('cheat-event', {
        submissionId: submissionIdRef.current,
        examId,
        studentId: session?.user?.id,
        studentName: session?.user?.name,
        type,
        thumbnail: thumbnail || null,
        freezeApplied,
        skipPersistence: true,
        totalEvents: count,
      });
    }

    try {
      await api.post('/api/proctoring/event', {
        submissionId: submissionIdRef.current,
        examId,
        type,
        thumbnail: thumbnail || null,
      });
    } catch {}
  }, [examId, freezeDurationSecs, phase, session, submitting, triggerFreeze]);

  const startSession = useCallback(async () => {
    setLoadingSession(true);

    try {
      const res = await api.post('/api/submissions', { examId, clientWallTime: getLocalWallTime() });
      const {
        submission,
        questions: qs,
        serverStartTime,
        durationMinutes,
        timeLeftSeconds,
        lateSeconds: returnedLateSeconds,
        freezeDurationMins,
        examTitle: title,
      } = res.data;

      setSubmissionId(submission._id);
      submissionIdRef.current = submission._id;
      setQuestions(qs);
      setExamTitle(title || 'Examination');
      setFreezeDurationSecs((freezeDurationMins || 15) * 60);
      setLateSeconds(returnedLateSeconds || 0);

      const saved = localStorage.getItem(`exam_${submission._id}`);
      if (saved) {
        const parsed = JSON.parse(saved);
        setMcqAnswers(parsed.mcqAnswers || []);
        setStructuralAnswers(parsed.structuralAnswers || []);
      } else {
        setMcqAnswers(qs.filter((q: Question) => q.type === 'mcq').map((q: Question) => ({ questionId: q._id, selected: '' })));
        setStructuralAnswers(qs.filter((q: Question) => q.type === 'structural').map((q: Question) => ({ questionId: q._id, text: '' })));
      }

      const elapsed = (Date.now() - new Date(serverStartTime).getTime()) / 1000;
      setTimeLeft(timeLeftSeconds !== undefined ? timeLeftSeconds : Math.floor(Math.max(0, durationMinutes * 60 - elapsed)));

      try {
        await document.documentElement.requestFullscreen();
      } catch {}

      const socket = io(process.env.NEXT_PUBLIC_SOCKET_URL || 'http://localhost:5000', {
        transports: ['websocket'],
        reconnection: true,
      });

      socket.on('connect', () => {
        socket.emit('join-exam-session', { submissionId: submission._id, examId });
      });

      socket.on('freeze-triggered', ({ forced, freezeDurationMins: forcedMinutes }) => {
        triggerFreeze((forcedMinutes || 15) * 60);
        if (forced) {
          setWarningMsg('Exam frozen by proctor. Contact your supervisor.');
          setTimeout(() => setWarningMsg(''), 10000);
        }
      });

      socket.on('exam-terminated', ({ message }) => {
        setTerminated(true);
        setWarningMsg(message);
        setTimeout(async () => {
          if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
          router.push('/student');
        }, 5000);
      });

      socketRef.current = socket;
      heartbeatRef.current = setInterval(() => {
        socket.emit('student-heartbeat', {
          submissionId: submission._id,
          examId,
          studentName: session?.user?.name,
        });
      }, 30000);

      setPhase('active');
    } catch (err: any) {
      setError(err.response?.data?.error || 'Could not start exam session.');
      setPhase('error');
    } finally {
      setLoadingSession(false);
    }
  }, [examId, router, session?.user?.name, triggerFreeze]);

  const handleAutoSubmit = useCallback(async () => {
    if (submitting || !submissionIdRef.current) return;
    setSubmitting(true);

    try {
      localStorage.removeItem(`exam_${submissionIdRef.current}`);
      await api.put(`/api/submissions/${submissionIdRef.current}/submit`, {
        mcqAnswers,
        structuralAnswers,
      });
      setPhase('submitted');
      if (document.fullscreenElement) await document.exitFullscreen().catch(() => {});
      router.push(`/student/results/${examId}`);
    } catch {
      setSubmitting(false);
    }
  }, [examId, mcqAnswers, router, structuralAnswers, submitting]);

  useEffect(() => {
    if (phase !== 'active' || timeLeft <= 0) return;

    const timer = setInterval(() => {
      setTimeLeft((prev) => {
        if (prev <= 1) {
          clearInterval(timer);
          handleAutoSubmit();
          return 0;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(timer);
  }, [handleAutoSubmit, phase, timeLeft]);

  useEffect(() => {
    if (phase !== 'active' || !submissionId) return;

    autoSaveRef.current = setInterval(() => {
      const payload = { mcqAnswers, structuralAnswers };
      localStorage.setItem(`exam_${submissionId}`, JSON.stringify(payload));
      api.put(`/api/submissions/${submissionId}/save`, payload).catch(() => {});
    }, 30000);

    return () => {
      if (autoSaveRef.current) clearInterval(autoSaveRef.current);
    };
  }, [mcqAnswers, phase, structuralAnswers, submissionId]);

  useEffect(() => {
    if (phase !== 'active') return;

    const resetActivity = () => {
      lastActivityRef.current = Date.now();
      softWarnShownRef.current = false;
    };

    window.addEventListener('keydown', resetActivity);
    window.addEventListener('click', resetActivity);
    window.addEventListener('scroll', resetActivity);

    inactivityRef.current = setInterval(() => {
      const idleSecs = (Date.now() - lastActivityRef.current) / 1000;
      if (idleSecs >= 600 && !softWarnShownRef.current) {
        softWarnShownRef.current = true;
        setWarningMsg('Are you still there? Click anywhere to confirm.');
        setTimeout(() => setWarningMsg(''), 10000);
      }
      if (idleSecs >= 1800 && !hardWarnShownRef.current) {
        hardWarnShownRef.current = true;
        handleCheatEvent('EXTENDED_INACTIVITY');
      }
    }, 30000);

    return () => {
      window.removeEventListener('keydown', resetActivity);
      window.removeEventListener('click', resetActivity);
      window.removeEventListener('scroll', resetActivity);
      if (inactivityRef.current) clearInterval(inactivityRef.current);
    };
  }, [handleCheatEvent, phase]);

  useEffect(() => {
    if (phase !== 'active') return;

    const handleVisibility = () => {
      if (document.visibilityState === 'hidden') handleCheatEvent('TAB_SWITCH');
    };

    const handleFullscreenChange = () => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {});
        handleCheatEvent('TAB_SWITCH');
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      const blocked =
        (event.ctrlKey && ['c', 'v', 't', 'w', 'n', 'u', 's', 'a', 'p'].includes(event.key.toLowerCase())) ||
        (event.altKey && event.key === 'Tab') ||
        ['F12', 'PrintScreen', 'F11', 'F5'].includes(event.key);

      if (blocked) {
        event.preventDefault();
        event.stopPropagation();
        handleCheatEvent('TAB_SWITCH');
      }
    };

    const handleContextMenu = (event: MouseEvent) => event.preventDefault();
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = '';
    };

    document.addEventListener('visibilitychange', handleVisibility);
    document.addEventListener('fullscreenchange', handleFullscreenChange);
    document.addEventListener('keydown', handleKeyDown, true);
    document.addEventListener('contextmenu', handleContextMenu);
    window.addEventListener('beforeunload', handleBeforeUnload);

    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      document.removeEventListener('fullscreenchange', handleFullscreenChange);
      document.removeEventListener('keydown', handleKeyDown, true);
      document.removeEventListener('contextmenu', handleContextMenu);
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [handleCheatEvent, phase]);

  useEffect(() => {
    return () => {
      if (autoSaveRef.current) clearInterval(autoSaveRef.current);
      if (heartbeatRef.current) clearInterval(heartbeatRef.current);
      if (inactivityRef.current) clearInterval(inactivityRef.current);
      if (freezeTimerRef.current) clearInterval(freezeTimerRef.current);
      socketRef.current?.disconnect();
    };
  }, []);

  const handleManualSubmit = async () => {
    if (!confirm('Submit your exam? This action cannot be undone.')) return;
    await handleAutoSubmit();
  };

  const setMCQ = (questionId: string, selected: string) => {
    setMcqAnswers((prev) => prev.map((answer) => answer.questionId === questionId ? { ...answer, selected } : answer));
  };

  const setStructural = (questionId: string, text: string) => {
    setStructuralAnswers((prev) => prev.map((answer) => answer.questionId === questionId ? { ...answer, text } : answer));
  };

  const formatTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60).toString().padStart(2, '0');
    const remainder = (seconds % 60).toString().padStart(2, '0');
    return hours > 0 ? `${hours}:${minutes}:${remainder}` : `${minutes}:${remainder}`;
  };

  const answeredCount = () =>
    mcqAnswers.filter((answer) => answer.selected).length +
    structuralAnswers.filter((answer) => answer.text.trim()).length;

  if (phase === 'camera-gate') {
    if (loadingSession) {
      return (
        <div className="flex min-h-screen items-center justify-center bg-slate-900">
          <div className="text-center text-white">
            <div className="mx-auto mb-4 h-12 w-12 animate-spin rounded-full border-4 border-white border-t-transparent" />
            <p className="text-sm text-slate-300">Initialising secure exam session...</p>
            <p className="mt-1 text-xs text-slate-500">Loading AI proctoring models...</p>
          </div>
        </div>
      );
    }

    return (
      <CameraGate
        onPermissionGranted={startSession}
        onPermissionDenied={() => {
          setError('Camera access is required to take this exam.');
        }}
      />
    );
  }

  if (phase === 'error') {
    return (
      <div className="flex min-h-screen items-center justify-center bg-slate-50">
        <div className="max-w-sm text-center">
          <p className="mb-2 text-lg font-semibold text-red-600">Cannot Start Exam</p>
          <p className="mb-4 text-sm text-slate-500">{error}</p>
          <Button variant="outline" onClick={() => router.push('/student')}>Back to Dashboard</Button>
        </div>
      </div>
    );
  }

  if (terminated) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-red-950">
        <div className="max-w-md px-4 text-center text-white">
          <p className="mb-3 text-3xl font-bold">Exam Terminated</p>
          <p className="text-sm text-red-200">{warningMsg}</p>
          <p className="mt-4 text-xs text-slate-400">Redirecting to dashboard in 5 seconds...</p>
        </div>
      </div>
    );
  }

  const currentQuestion = questions[currentIndex];

  return (
    <div className="min-h-screen bg-slate-50" onCopy={(event) => event.preventDefault()} onPaste={(event) => event.preventDefault()} onCut={(event) => event.preventDefault()}>
      {frozen && (
        <div className="pointer-events-all fixed inset-0 z-[9999] flex select-none flex-col items-center justify-center bg-black">
          <div className="mb-5 font-mono text-9xl font-black tabular-nums text-red-500">{formatTime(freezeSecsLeft)}</div>
          <h1 className="mb-4 text-3xl font-bold tracking-widest text-red-400">EXAMINATION SUSPENDED</h1>
          <p className="max-w-sm text-center text-sm leading-relaxed text-slate-400">
            A violation has been detected and logged. Your exam is temporarily suspended. Your exam timer continues to run.
          </p>
          <div className="mt-8 rounded-xl border border-slate-700 px-6 py-3 text-xs text-slate-500">
            Incident #{cheatCount} logged to proctor dashboard
          </div>
        </div>
      )}

      {warningMsg && !frozen && (
        <div className="fixed left-1/2 top-4 z-50 max-w-md -translate-x-1/2 rounded-xl bg-red-600 px-6 py-3.5 text-center text-sm font-medium text-white shadow-2xl">
          {warningMsg}
        </div>
      )}

      <ProctoringCamera enabled={phase === 'active'} onCheatEvent={handleCheatEvent} cheatCount={cheatCount} />

      <div className="fixed left-0 right-0 top-0 z-30 border-b border-slate-200 bg-white shadow-sm">
        <div className="flex items-center justify-between px-6 py-3">
          <div>
            <p className="max-w-xs truncate text-sm font-bold text-slate-900">{examTitle}</p>
            <p className="text-xs text-slate-400">
              {session?.user?.name} | Q{currentIndex + 1}/{questions.length} | {answeredCount()}/{questions.length} answered
            </p>
          </div>
          <div className="text-center">
            <div className={`font-mono text-3xl font-black tabular-nums ${timeLeft < 300 ? 'animate-pulse text-red-600' : timeLeft < 600 ? 'text-orange-500' : 'text-slate-900'}`}>
              {formatTime(timeLeft)}
            </div>
            <p className="text-[10px] uppercase tracking-wide text-slate-400">remaining</p>
            {lateSeconds > 0 && (
              <p className="mt-1 text-[10px] text-red-600">You are {formatTime(lateSeconds)} late; exam length has been reduced accordingly.</p>
            )}
          </div>
          <Button onClick={handleManualSubmit} disabled={submitting} className="h-10 bg-green-600 px-6 font-semibold text-white hover:bg-green-700">
            {submitting ? 'Submitting...' : 'Submit Exam'}
          </Button>
        </div>
        <div className="h-0.5 bg-slate-100 overflow-hidden rounded-full">
          <progress
            value={answeredCount()}
            max={Math.max(questions.length, 1)}
            className="h-0.5 w-full appearance-none bg-transparent"
          />
        </div>
      </div>

      <div className="flex min-h-screen pt-16">
        <div className="fixed bottom-0 left-0 top-16 w-52 overflow-y-auto border-r border-slate-100 bg-white p-4">
          <p className="mb-3 text-[10px] font-bold uppercase tracking-widest text-slate-400">Questions</p>
          <div className="grid grid-cols-4 gap-1.5">
            {questions.map((question, index) => {
              const isAnswered = question.type === 'mcq'
                ? !!mcqAnswers.find((answer) => answer.questionId === question._id)?.selected
                : !!structuralAnswers.find((answer) => answer.questionId === question._id)?.text?.trim();

              return (
                <button
                  key={question._id}
                  onClick={() => setCurrentIndex(index)}
                  className={`h-10 w-10 rounded-lg text-sm font-bold transition-all ${index === currentIndex ? 'bg-slate-900 text-white ring-2 ring-slate-900 ring-offset-1' : isAnswered ? 'bg-green-100 text-green-800 hover:bg-green-200' : 'bg-slate-100 text-slate-500 hover:bg-slate-200'}`}
                >
                  {index + 1}
                </button>
              );
            })}
          </div>

          {cheatCount > 0 && (
            <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-2.5">
              <p className="text-xs font-semibold text-red-600">{cheatCount} violation{cheatCount !== 1 ? 's' : ''} logged</p>
              <p className="mt-0.5 text-[10px] text-red-400">Reported to proctor</p>
            </div>
          )}
        </div>

        <div className="ml-52 flex-1 overflow-y-auto p-8">
          {currentQuestion && (
            <div className="mx-auto max-w-2xl">
              <div className="mb-6 flex items-center gap-2">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Question {currentIndex + 1}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-bold ${currentQuestion.type === 'mcq' ? 'bg-blue-100 text-blue-700' : 'bg-purple-100 text-purple-700'}`}>
                  {currentQuestion.type === 'mcq' ? 'Multiple Choice' : 'Structural'}
                </span>
                <span className="ml-auto text-xs font-medium text-slate-400">{currentQuestion.marks} mark{currentQuestion.marks !== 1 ? 's' : ''}</span>
              </div>

              <p className="mb-8 text-xl font-semibold leading-relaxed text-slate-900">{currentQuestion.questionText}</p>

              {currentQuestion.type === 'mcq' && currentQuestion.options && (
                <div className="space-y-3">
                  {currentQuestion.options.map((option) => {
                    const selected = mcqAnswers.find((answer) => answer.questionId === currentQuestion._id)?.selected;
                    const isSelected = selected === option.label;

                    return (
                      <button
                        key={option.label}
                        onClick={() => setMCQ(currentQuestion._id, option.label)}
                        className={`w-full rounded-xl border-2 px-5 py-4 text-left font-medium transition-all ${isSelected ? 'border-slate-900 bg-slate-900 text-white' : 'border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:shadow-sm'}`}
                      >
                        <span className={`mr-3 inline-flex h-7 w-7 items-center justify-center rounded-full text-sm font-bold ${isSelected ? 'bg-white text-slate-900' : 'bg-slate-100 text-slate-600'}`}>
                          {option.label}
                        </span>
                        {option.text}
                      </button>
                    );
                  })}
                </div>
              )}

              {currentQuestion.type === 'structural' && (
                <div>
                  <Textarea
                    className="min-h-[260px] resize-y p-4 text-base leading-relaxed text-slate-800"
                    placeholder="Write your answer here..."
                    value={structuralAnswers.find((answer) => answer.questionId === currentQuestion._id)?.text || ''}
                    onChange={(event) => setStructural(currentQuestion._id, event.target.value)}
                    onPaste={(event) => event.preventDefault()}
                    onCopy={(event) => event.preventDefault()}
                  />
                  <p className="mt-1.5 text-right text-xs text-slate-400">
                    {structuralAnswers.find((answer) => answer.questionId === currentQuestion._id)?.text.length || 0} characters
                  </p>
                </div>
              )}

              <div className="mt-10 flex items-center justify-between border-t border-slate-100 pt-6">
                <Button variant="outline" onClick={() => setCurrentIndex((index) => Math.max(0, index - 1))} disabled={currentIndex === 0} className="px-8">
                  Previous
                </Button>
                <span className="text-sm font-medium text-slate-400">{currentIndex + 1} / {questions.length}</span>
                <Button variant="outline" onClick={() => setCurrentIndex((index) => Math.min(questions.length - 1, index + 1))} disabled={currentIndex === questions.length - 1} className="px-8">
                  Next
                </Button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
