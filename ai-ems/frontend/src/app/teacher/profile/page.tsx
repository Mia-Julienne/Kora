'use client';

import { useSession } from 'next-auth/react';
import { Activity, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function TeacherProfilePage() {
  const { data: session } = useSession();

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full border border-slate-200 bg-white px-3 py-1.5 text-xs font-bold text-slate-500 shadow-sm">
          <Activity className="h-3.5 w-3.5 text-cyan-500" />
          Account
        </div>
        <h2 className="text-3xl font-black tracking-tight text-slate-950">Teacher profile</h2>
      </div>

      <Card className="max-w-3xl overflow-hidden border-slate-200 shadow-sm">
        <div className="h-1 bg-gradient-to-r from-blue-500 to-cyan-400" />
        <CardHeader>
          <CardTitle>Account details</CardTitle>
          <CardDescription>Current authenticated profile information.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-4">
            <UserRound className="mb-4 h-5 w-5 text-slate-500" />
            <p className="text-xs uppercase tracking-wide text-slate-500">Full name</p>
            <p className="mt-2 font-medium text-[var(--foreground)]">{session?.user?.name}</p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-4">
            <Mail className="mb-4 h-5 w-5 text-slate-500" />
            <p className="text-xs uppercase tracking-wide text-slate-500">Email</p>
            <p className="mt-2 font-medium text-[var(--foreground)]">{session?.user?.email}</p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-4">
            <ShieldCheck className="mb-4 h-5 w-5 text-slate-500" />
            <p className="text-xs uppercase tracking-wide text-slate-500">Role</p>
            <p className="mt-2 font-medium capitalize text-[var(--foreground)]">{session?.user?.role}</p>
          </div>
          <div className="rounded-xl border border-slate-100 bg-slate-50 px-4 py-4">
            <Activity className="mb-4 h-5 w-5 text-slate-500" />
            <p className="text-xs uppercase tracking-wide text-slate-500">Platform</p>
            <p className="mt-2 font-medium text-[var(--foreground)]">Kora Academic Suite</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
