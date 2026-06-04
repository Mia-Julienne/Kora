import { getServerSession } from 'next-auth';
import { redirect } from 'next/navigation';
import DashboardShell from '@/components/shared/dashboard-shell';
import { navByRole } from '@/components/shared/dashboard-config';
import { authOptions } from '@/lib/auth';

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const session = await getServerSession(authOptions);

  if (!session) redirect('/login');
  if (session.user.role !== 'admin') redirect('/login');

  return (
    <DashboardShell roleLabel="Administration" user={session.user} nav={navByRole.admin}>
      {children}
    </DashboardShell>
  );
}
