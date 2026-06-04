'use client';

import Image from 'next/image';
import { useRouter } from 'next/navigation';
import { getSession, signIn } from 'next-auth/react';
import { useEffect, useState } from 'react';
import { ArrowRight, BadgeCheck, Eye, Lock, Mail, Radar, ShieldCheck, Sparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { primeAuthSession } from '@/lib/api';
import logo from '../../../../images/KoraLogo.png';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    router.prefetch('/admin');
    router.prefetch('/teacher');
    router.prefetch('/student');
  }, [router]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');

    const result = await signIn('credentials', {
      email: email.trim(),
      password,
      redirect: false,
    });

    if (result?.error) {
      setLoading(false);
      setError(result.error);
      return;
    }

    const session = await getSession();
    primeAuthSession(session);
    const role = session?.user?.role;

    if (role === 'admin') router.replace('/admin');
    else if (role === 'teacher') router.replace('/teacher');
    else if (role === 'student') router.replace('/student');
    else router.replace('/login');
  };

  return (
    <main className="relative min-h-screen overflow-hidden bg-[#07111f] text-white">
      <div className="login-grid absolute inset-0 opacity-45" />
      <div className="login-sweep absolute inset-x-0 top-0 h-1/2" />
      <div className="absolute left-0 top-0 h-full w-24 bg-gradient-to-r from-cyan-400/10 to-transparent" />
      <div className="absolute bottom-0 right-0 h-2/3 w-32 bg-gradient-to-l from-[#c8a24f]/20 to-transparent" />

      <div className="relative z-10 grid min-h-screen grid-cols-1 lg:grid-cols-[1.08fr_0.92fr]">
        <section className="relative flex min-h-[44vh] flex-col justify-between overflow-hidden px-6 py-8 sm:px-10 lg:min-h-screen lg:px-14 lg:py-12">
          <div className="flex items-center gap-3">
            <div className="relative h-14 w-14 overflow-hidden rounded-2xl border border-white/10 bg-white shadow-2xl shadow-cyan-500/10">
              <Image src={logo} alt="Kora" fill priority sizes="56px" className="object-cover object-center" />
            </div>
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.32em] text-cyan-200">Kora</p>
              <p className="text-sm text-slate-400">Academic Integrity Portal</p>
            </div>
          </div>

          <div className="max-w-3xl py-12 lg:py-0">
            <div className="mb-6 inline-flex items-center gap-2 border border-cyan-300/20 bg-cyan-300/10 px-3 py-1.5 text-xs font-semibold uppercase tracking-[0.22em] text-cyan-100">
              <Sparkles className="h-3.5 w-3.5" />
              Secure Examination Access
            </div>
            <h1 className="max-w-2xl text-5xl font-black leading-[0.95] tracking-normal text-white sm:text-6xl lg:text-7xl">
              Command center for serious exams.
            </h1>
            <p className="mt-6 max-w-xl text-base leading-7 text-slate-300 sm:text-lg">
              A sharp, role-aware portal for administrators, teachers, and students to enter the Kora examination workspace.
            </p>

            <div className="mt-8 grid max-w-2xl grid-cols-1 gap-3 sm:grid-cols-3">
              {[
                { icon: ShieldCheck, label: 'JWT Secured' },
                { icon: Radar, label: 'Live Proctoring' },
                { icon: BadgeCheck, label: 'AI Ready' },
              ].map((item) => (
                <div key={item.label} className="group border border-white/10 bg-white/[0.06] px-4 py-4 backdrop-blur transition duration-300 hover:-translate-y-1 hover:border-cyan-300/40 hover:bg-cyan-300/10">
                  <item.icon className="mb-3 h-5 w-5 text-cyan-200" />
                  <p className="text-sm font-semibold text-white">{item.label}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="hidden max-w-lg grid-cols-[auto_1fr] gap-4 border-l border-[#c8a24f]/60 pl-5 text-sm text-slate-400 lg:grid">
            <Eye className="mt-0.5 h-5 w-5 text-[#c8a24f]" />
            <p>
              Access is monitored and role restricted. Use only credentials issued by your academic administrator.
            </p>
          </div>
        </section>

        <section className="flex items-center justify-center px-5 py-8 sm:px-8 lg:px-14">
          <div className="login-card-enter relative w-full max-w-md">
            <div className="absolute -left-3 -top-3 h-20 w-20 border-l-2 border-t-2 border-cyan-300/70" />
            <div className="absolute -bottom-3 -right-3 h-20 w-20 border-b-2 border-r-2 border-[#c8a24f]/70" />

            <div className="relative border border-white/14 bg-white/[0.09] p-1 shadow-2xl shadow-black/40 backdrop-blur-xl">
              <div className="border border-white/10 bg-[#0b1628]/92 px-6 py-7 sm:px-8 sm:py-8">
                <div className="mb-7 flex items-start justify-between gap-4">
                  <div>
                    <p className="text-xs font-bold uppercase tracking-[0.3em] text-[#c8a24f]">Login</p>
                    <h2 className="mt-2 text-3xl font-black text-white">Enter Kora</h2>
                    <p className="mt-2 text-sm leading-6 text-slate-400">
                      Sign in to continue to your assigned workspace.
                    </p>
                  </div>
                  <div className="flex h-11 w-11 items-center justify-center border border-cyan-200/20 bg-cyan-200/10 text-cyan-100">
                    <Lock className="h-5 w-5" />
                  </div>
                </div>

                <form onSubmit={handleSubmit} className="space-y-5">
                  <div className="space-y-2">
                    <Label htmlFor="email" className="text-slate-300">Email address</Label>
                    <div className="relative">
                      <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <Input
                        id="email"
                        type="email"
                        placeholder="you@institution.cm"
                        value={email}
                        onChange={(event) => setEmail(event.target.value)}
                        autoComplete="email"
                        required
                        className="h-12 rounded-none border-white/10 bg-white/[0.06] pl-10 text-white placeholder:text-slate-500 focus:border-cyan-300 focus:ring-cyan-300/20"
                      />
                    </div>
                  </div>

                  <div className="space-y-2">
                    <Label htmlFor="password" className="text-slate-300">Password</Label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-500" />
                      <Input
                        id="password"
                        type="password"
                        placeholder="Enter your password"
                        value={password}
                        onChange={(event) => setPassword(event.target.value)}
                        autoComplete="current-password"
                        required
                        className="h-12 rounded-none border-white/10 bg-white/[0.06] pl-10 text-white placeholder:text-slate-500 focus:border-cyan-300 focus:ring-cyan-300/20"
                      />
                    </div>
                  </div>

                  {error && (
                    <div className="border border-red-400/30 bg-red-500/10 px-4 py-3 text-sm text-red-100">
                      {error}
                    </div>
                  )}

                  <Button
                    type="submit"
                    disabled={loading}
                    className="h-12 w-full rounded-none bg-cyan-300 font-black uppercase tracking-[0.18em] text-[#07111f] hover:bg-white"
                  >
                    {loading ? 'Authenticating...' : 'Access Portal'}
                    {!loading && <ArrowRight className="h-4 w-4" />}
                  </Button>
                </form>

                <div className="mt-6 grid grid-cols-3 gap-2 text-center text-[10px] font-bold uppercase tracking-[0.16em] text-slate-500">
                  <span className="border border-white/10 py-2">Admin</span>
                  <span className="border border-white/10 py-2">Teacher</span>
                  <span className="border border-white/10 py-2">Student</span>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
