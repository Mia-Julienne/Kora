import { addMinutes, isFuture } from 'date-fns';
import type { Exam } from '@/types';

export interface ExamWithServerLocalTime extends Exam {
  serverLocalStartTime?: string;
  startTimeLocal?: string | null;
}

function pad(value: number) {
  return String(value).padStart(2, '0');
}

export function toIsoFromDatetimeLocal(value: string) {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toISOString();
}

export function getLocalWallTime(date = new Date()) {
  return [
    date.getFullYear(),
    pad(date.getMonth() + 1),
    pad(date.getDate()),
  ].join('-') + `T${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

export function getExamDisplayStart(exam: ExamWithServerLocalTime) {
  const localStartTime = exam.startTimeLocal || exam.serverLocalStartTime;

  if (localStartTime) {
    const serverLocalStart = new Date(localStartTime);
    if (!Number.isNaN(serverLocalStart.getTime())) return serverLocalStart;
  }

  return new Date(exam.startTime);
}

export function getExamAvailability(exam: ExamWithServerLocalTime) {
  const now = new Date();
  const localStartTime = exam.startTimeLocal || exam.serverLocalStartTime;

  if (localStartTime) {
    const localStart = new Date(localStartTime);
    const localEnd = addMinutes(localStart, exam.durationMinutes);

    if (!Number.isNaN(localStart.getTime()) && now >= localStart && now <= localEnd) {
      return { label: 'Active Now', color: 'bg-green-100 text-green-700', canEnter: true };
    }

    if (!Number.isNaN(localStart.getTime()) && isFuture(localStart)) {
      return { label: 'Upcoming', color: 'bg-blue-100 text-blue-700', canEnter: false };
    }

    if (!Number.isNaN(localEnd.getTime()) && now > localEnd) {
      return { label: 'Ended', color: 'bg-slate-100 text-slate-500', canEnter: true };
    }
  }

  const start = new Date(exam.startTime);
  const end = addMinutes(start, exam.durationMinutes);

  if (now >= start && now <= end) {
    return { label: 'Active Now', color: 'bg-green-100 text-green-700', canEnter: true };
  }

  if (isFuture(start)) return { label: 'Upcoming', color: 'bg-blue-100 text-blue-700', canEnter: false };
  return { label: 'Ended', color: 'bg-slate-100 text-slate-500', canEnter: true };
}
