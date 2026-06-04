'use client';

import Image from 'next/image';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { signOut } from 'next-auth/react';
import {
  Bell,
  BellRing,
  BarChart2,
  BookOpen,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  FileText,
  LayoutDashboard,
  Library,
  Menu,
  Search,
  Settings,
  ShieldCheck,
  UserCog,
  UserRound,
  Users,
} from 'lucide-react';
import { useMemo, useState } from 'react';
import { Button } from '@/components/ui/button';
import { primeAuthSession } from '@/lib/api';
import { cn } from '@/lib/utils';
import { useSocket } from '@/hooks/useSocket';
import type { NavGroup } from './dashboard-config';
import logo from '../../../images/KoraLogo.png';

const iconMap = {
  LayoutDashboard,
  Users,
  Library,
  ShieldCheck,
  FileText,
  UserCog,
  BookOpen,
  BellRing,
  Settings,
  BarChart2,
} as const;

interface DashboardShellProps {
  roleLabel: string;
  user: {
    id?: string | null;
    name?: string | null;
    email?: string | null;
    role?: string | null;
  };
  nav: NavGroup[];
  children: React.ReactNode;
}

function getInitials(name?: string | null) {
  if (!name) return 'KO';
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();
}

export default function DashboardShell({ roleLabel, user, nav, children }: DashboardShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const socket = useSocket();
  const [collapsed, setCollapsed] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [openGroups, setOpenGroups] = useState<Record<string, boolean>>(
    Object.fromEntries(nav.map((group) => [group.label, true]))
  );

  const activeGroup = useMemo(() => {
    return nav.find((group) => {
      if (group.href && pathname === group.href) return true;
      return group.links?.some((link) => pathname === link.href);
    });
  }, [nav, pathname]);

  const toggleGroup = (label: string) => {
    setOpenGroups((current) => ({ ...current, [label]: !current[label] }));
  };

  if (pathname.startsWith('/student/exam') || pathname.startsWith('/student/results')) {
    return <>{children}</>;
  }

  return (
    <div className="min-h-screen bg-transparent">
      <div className="flex min-h-screen">
        <aside
          className={cn(
            'sticky top-0 hidden h-screen shrink-0 border-r border-slate-200/70 bg-white/90 backdrop-blur-xl lg:flex lg:flex-col',
            collapsed ? 'w-20' : 'w-60'
          )}
        >
          <div className="flex h-16 items-center justify-between border-b border-slate-200/70 px-4">
            <div className="flex items-center gap-3 overflow-hidden">
              <div className="relative flex h-12 w-12 shrink-0 items-center justify-center overflow-hidden rounded-xl">
                <Image src={logo} alt="Kora" fill sizes="52px" className="object-contain" priority />
              </div>
              {!collapsed && (
                <div>
                  <div className="text-sm font-bold tracking-tight text-slate-950">Kora</div>
                  <div className="text-[10px] font-semibold uppercase tracking-[0.22em] text-slate-400">{roleLabel}</div>
                </div>
              )}
            </div>
            <button
              type="button"
              onClick={() => setCollapsed((value) => !value)}
              className="rounded-lg border border-slate-200 p-2 text-slate-400 transition hover:border-slate-300 hover:bg-slate-50 hover:text-slate-700"
              aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
            >
              {collapsed ? <ChevronRight className="h-4 w-4" /> : <ChevronLeft className="h-4 w-4" />}
            </button>
          </div>

          <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-5">
            {nav.map((group) => {
              const isDirectActive = group.href === pathname;
              const hasActiveChild = group.links?.some((link) => link.href === pathname);
              const isOpen = collapsed ? false : openGroups[group.label];
              const Icon = iconMap[group.icon as keyof typeof iconMap] ?? LayoutDashboard;

              if (group.href && !group.links) {
                return (
                  <Link
                    key={group.label}
                    href={group.href}
                    className={cn(
                      'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition',
                      isDirectActive
                        ? 'bg-slate-950 text-white shadow-[0_12px_28px_rgba(15,23,42,0.18)]'
                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-950'
                    )}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    {!collapsed && <span>{group.label}</span>}
                  </Link>
                );
              }

              return (
                <div key={group.label} className="rounded-xl border border-transparent">
                  <button
                    type="button"
                    onClick={() => toggleGroup(group.label)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left text-sm font-semibold transition',
                      hasActiveChild
                        ? 'bg-slate-100 text-slate-950'
                        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-950'
                    )}
                  >
                    <Icon className="h-5 w-5 shrink-0" />
                    {!collapsed && (
                      <>
                        <span className="flex-1">{group.label}</span>
                        <ChevronDown className={cn('h-4 w-4 transition', isOpen ? 'rotate-180' : '')} />
                      </>
                    )}
                  </button>

                  {!collapsed && isOpen && group.links && (
                    <div className="mt-1.5 space-y-1 pl-9">
                      {group.links.map((link) => (
                        <Link
                          key={link.label}
                          href={link.href}
                          className={cn(
                            'block rounded-lg px-3 py-2 text-sm transition',
                            pathname === link.href
                              ? 'bg-white text-slate-950 shadow-sm'
                              : 'text-slate-500 hover:bg-slate-50 hover:text-slate-950'
                          )}
                        >
                          {link.label}
                        </Link>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </nav>

          <div className="border-t border-slate-200/70 px-3 py-4">
            <div className={cn('rounded-xl border border-slate-200 bg-slate-50/80 px-3 py-3', collapsed && 'px-2')}>
              <div className="flex items-center gap-3">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-slate-950 text-xs font-bold text-white">
                  {getInitials(user.name)}
                </div>
                {!collapsed && (
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold text-[var(--foreground)]">{user.name}</p>
                    <p className="truncate text-xs text-slate-500">{user.email}</p>
                  </div>
                )}
              </div>
            </div>
          </div>
        </aside>

        <div className="flex min-w-0 flex-1 flex-col">
          <header className="sticky top-0 z-40 border-b border-slate-200/70 bg-white/90 backdrop-blur-xl">
            <div className="flex h-16 items-center gap-3 px-4 sm:px-6 lg:px-8">
              <button
                type="button"
                aria-label="Toggle navigation"
                onClick={() => setCollapsed((value) => !value)}
                className="inline-flex h-11 w-11 items-center justify-center rounded-full bg-transparent text-slate-600 transition hover:bg-slate-100 lg:hidden"
              >
                <Menu className="h-5 w-5" />
              </button>

              <div className="flex min-w-0 flex-1 items-center gap-4">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-slate-400">{roleLabel}</p>
                  <h1 className="truncate text-lg font-bold tracking-tight text-slate-950">
                    {activeGroup?.label || 'Workspace'}
                  </h1>
                </div>

                <div className="hidden flex-1 items-center justify-center md:flex">
                  <button
                    type="button"
                    onClick={() => router.push(`/${user.role ?? 'teacher'}/search`)}
                    className="flex h-10 w-full max-w-lg items-center gap-3 rounded-full bg-slate-100 px-4 text-sm text-slate-500 transition hover:bg-slate-200 hover:text-slate-700"
                    aria-label="Open search"
                  >
                    <Search className="h-4 w-4" />
                    <span>Search workspace</span>
                  </button>
                </div>
              </div>

              <div className="flex items-center gap-2">
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Search"
                  onClick={() => router.push(`/${user.role ?? 'teacher'}/search`)}
                  className="text-slate-600 hover:bg-slate-100"
                >
                  <Search className="h-4 w-4" />
                </Button>
                <Button variant="ghost" size="icon" aria-label="Notifications" className="text-slate-600 hover:bg-slate-100">
                  <Bell className="h-4 w-4" />
                </Button>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setAccountOpen((value) => !value)}
                    className="flex h-12 items-center gap-3 rounded-full bg-transparent px-3 transition hover:bg-slate-100"
                  >
                    <div className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-950 text-xs font-bold text-white">
                      {getInitials(user.name)}
                    </div>
                    <div className="hidden text-left sm:block">
                      <p className="max-w-[140px] truncate text-sm font-semibold text-[var(--foreground)]">{user.name}</p>
                      <p className="max-w-[140px] truncate text-xs text-slate-500">{user.email}</p>
                    </div>
                    <ChevronDown className="h-4 w-4 text-slate-500" />
                  </button>

                  {accountOpen && (
                    <div className="absolute right-0 top-[calc(100%+0.5rem)] w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-panel">
                      <Link
                        href={user.role ? `/${user.role}/profile` : '/'}
                        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-50 hover:text-[var(--foreground)]"
                        onClick={() => setAccountOpen(false)}
                      >
                        <UserRound className="h-4 w-4" />
                        Account details
                      </Link>
                      <Link
                        href={user.role ? `/${user.role}/settings` : '/'}
                        className="flex items-center gap-3 rounded-lg px-3 py-2 text-sm text-slate-600 transition hover:bg-slate-50 hover:text-[var(--foreground)]"
                        onClick={() => setAccountOpen(false)}
                      >
                        <Settings className="h-4 w-4" />
                        Settings
                      </Link>
                      <button
                        type="button"
                        className="flex w-full items-center gap-3 rounded-lg px-3 py-2 text-sm text-red-600 transition hover:bg-red-50"
                        onClick={() => {
                          if (socket && user?.name && user?.role) {
                            socket.emit('user-logout', {
                              userId: user.id ?? null,
                              userName: user.name,
                              role: user.role,
                            });
                          }
                          primeAuthSession(null);
                          signOut({ callbackUrl: '/login' });
                        }}
                      >
                        <ChevronRight className="h-4 w-4" />
                        Logout
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </header>

          <main className="flex-1 px-4 py-6 sm:px-6 lg:px-8">{children}</main>
        </div>
      </div>
    </div>
  );
}
