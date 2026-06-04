'use client';

import { useSession } from 'next-auth/react';
import { Activity, Mail, ShieldCheck, UserRound } from 'lucide-react';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

interface AccountDetailsPageProps {
  roleLabel: string;
}

export default function AccountDetailsPage({ roleLabel }: AccountDetailsPageProps) {
  const { data: session } = useSession();

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500">
          <Activity className="h-3.5 w-3.5 text-slate-600" />
          Account
        </div>
        <h1 className="text-3xl font-black tracking-tight text-slate-950">{roleLabel} profile</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">Review your signed-in account details and role information.</p>
      </div>

      <Card className="max-w-3xl overflow-hidden">
        <div className="h-1 bg-gradient-to-r from-blue-500 to-cyan-400" />
        <CardHeader>
          <CardTitle>Account details</CardTitle>
          <CardDescription>Current authenticated profile information.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 px-4 py-4">
            <UserRound className="mb-4 h-5 w-5 text-slate-500" />
            <p className="text-xs uppercase tracking-wide text-slate-500">Full name</p>
            <p className="mt-2 font-medium text-[var(--foreground)]">{session?.user?.name || 'Unknown'}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-4 py-4">
            <Mail className="mb-4 h-5 w-5 text-slate-500" />
            <p className="text-xs uppercase tracking-wide text-slate-500">Email</p>
            <p className="mt-2 font-medium text-[var(--foreground)]">{session?.user?.email || 'Unknown'}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-4 py-4">
            <ShieldCheck className="mb-4 h-5 w-5 text-slate-500" />
            <p className="text-xs uppercase tracking-wide text-slate-500">Role</p>
            <p className="mt-2 font-medium capitalize text-[var(--foreground)]">{session?.user?.role || 'Unknown'}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-4 py-4">
            <Activity className="mb-4 h-5 w-5 text-slate-500" />
            <p className="text-xs uppercase tracking-wide text-slate-500">Platform</p>
            <p className="mt-2 font-medium text-[var(--foreground)]">Kora Academic Suite</p>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
