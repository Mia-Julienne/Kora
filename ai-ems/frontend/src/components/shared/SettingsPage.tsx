'use client';

import { useSession } from 'next-auth/react';
import { useState } from 'react';
import { Bell, Lock, SlidersHorizontal } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';

interface SettingsPageProps {
  roleLabel: string;
}

export default function SettingsPage({ roleLabel }: SettingsPageProps) {
  const { data: session } = useSession();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);
  const [autoSaveEnabled, setAutoSaveEnabled] = useState(false);
  const [securityAlertsEnabled, setSecurityAlertsEnabled] = useState(true);

  return (
    <div className="space-y-6">
      <div>
        <div className="mb-3 inline-flex items-center gap-2 rounded-full bg-slate-100 px-3 py-1.5 text-xs font-semibold text-slate-500">
          <SlidersHorizontal className="h-3.5 w-3.5 text-slate-600" />
          Settings
        </div>
        <h1 className="text-3xl font-black tracking-tight text-slate-950">{roleLabel} settings</h1>
        <p className="mt-2 max-w-2xl text-sm text-slate-500">Adjust your workspace preferences and notification behavior.</p>
      </div>

      <div className="grid gap-4 xl:grid-cols-2">
        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Notification preferences</CardTitle>
            <CardDescription>Choose which alerts you receive while using Kora.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Dashboard alerts</p>
                  <p className="mt-1 text-sm text-slate-500">Receive updates for new exams and grading activity.</p>
                </div>
                <Button
                  variant={notificationsEnabled ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setNotificationsEnabled((value) => !value)}
                >
                  {notificationsEnabled ? 'Enabled' : 'Disabled'}
                </Button>
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Auto-save drafts</p>
                  <p className="mt-1 text-sm text-slate-500">Save exam work automatically while editing.</p>
                </div>
                <Button
                  variant={autoSaveEnabled ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setAutoSaveEnabled((value) => !value)}
                >
                  {autoSaveEnabled ? 'On' : 'Off'}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        <Card className="overflow-hidden">
          <CardHeader>
            <CardTitle>Security settings</CardTitle>
            <CardDescription>Safe access and account protection options.</CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="rounded-xl bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Security alerts</p>
                  <p className="mt-1 text-sm text-slate-500">Get notified of unusual account events.</p>
                </div>
                <Button
                  variant={securityAlertsEnabled ? 'primary' : 'ghost'}
                  size="sm"
                  onClick={() => setSecurityAlertsEnabled((value) => !value)}
                >
                  {securityAlertsEnabled ? 'On' : 'Off'}
                </Button>
              </div>
            </div>
            <div className="rounded-xl bg-slate-50 p-4">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-sm font-semibold text-slate-900">Signed in as</p>
                  <p className="mt-1 text-sm text-slate-500">{session?.user?.email || 'Unknown user'}</p>
                </div>
                <div className="rounded-full bg-slate-200 px-3 py-1 text-xs font-semibold text-slate-700">
                  {session?.user?.role || 'n/a'}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      </div>

      <Card className="overflow-hidden">
        <CardHeader>
          <CardTitle>Account tools</CardTitle>
          <CardDescription>Quick links for your profile and privacy controls.</CardDescription>
        </CardHeader>
        <CardContent className="grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl bg-slate-50 p-4">
            <div className="flex items-center gap-3 text-slate-900">
              <Bell className="h-5 w-5" />
              <div>
                <p className="font-semibold">Notifications</p>
                <p className="text-sm text-slate-500">Keep alert preferences up to date.</p>
              </div>
            </div>
          </div>
          <div className="rounded-xl bg-slate-50 p-4">
            <div className="flex items-center gap-3 text-slate-900">
              <Lock className="h-5 w-5" />
              <div>
                <p className="font-semibold">Security</p>
                <p className="text-sm text-slate-500">Review your account protection settings.</p>
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
