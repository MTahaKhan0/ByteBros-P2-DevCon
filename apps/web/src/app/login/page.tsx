'use client';

import { useState, useCallback, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/features/auth/AuthProvider';
import { useWebAuthn } from '@/features/auth/useWebAuthn';
import {
  ShieldCheck,
  Fingerprint,
  KeyRound,
  Loader2,
  AlertCircle,
  CheckCircle2,
  Lock,
  Mail,
} from 'lucide-react';

type Step = 'idle' | 'authenticating' | 'success' | 'error';

export default function LoginPage() {
  const router = useRouter();
  const { setSession, isAuthenticated } = useAuth();
  const { isSupported, loginWithPasskey, isLoading: webauthnLoading } = useWebAuthn();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [step, setStep] = useState<Step>('idle');
  const [error, setError] = useState('');
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (isAuthenticated) router.replace('/dashboard');
  }, [isAuthenticated, router]);

  const handlePasskeyLogin = useCallback(async () => {
    if (!email) return;
    setStep('authenticating');
    setError('');
    try {
      const data = await loginWithPasskey(email);
      setSession(data);
      setStep('success');
      setTimeout(() => router.push('/dashboard'), 600);
    } catch (err: any) {
      setError(err.message || 'Passkey authentication failed');
      setStep('error');
    }
  }, [email, loginWithPasskey, setSession, router]);

  const handlePasswordLogin = useCallback(async () => {
    if (!email || !password) return;
    setStep('authenticating');
    setError('');
    try {
      const API = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:4000';
      const res = await fetch(`${API}/api/v1/auth/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      if (!res.ok) {
        const err = await res.json();
        throw new Error(err.message || 'Invalid credentials');
      }
      const data = await res.json();
      setSession(data);
      setStep('success');
      setTimeout(() => router.push('/dashboard'), 600);
    } catch (err: any) {
      setError(err.message || 'Login failed');
      setStep('error');
    }
  }, [email, password, setSession, router]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (showPassword) handlePasswordLogin();
    else handlePasskeyLogin();
  };

  const isWorking = step === 'authenticating' || webauthnLoading;

  return (
    <div className="flex min-h-screen">
      {/* ── Left panel: branding ────────────────────────────────────────── */}
      <div className="hidden lg:flex lg:w-1/2 items-center justify-center bg-gradient-to-br from-blue-700 via-blue-800 to-slate-900 p-12">
        <div className="max-w-md text-white">
          <div className="mb-8 flex h-16 w-16 items-center justify-center rounded-2xl bg-white/10 backdrop-blur-sm">
            <ShieldCheck className="h-8 w-8" />
          </div>
          <h2 className="text-3xl font-bold leading-tight">
            Zero-Trust Operating Room Scheduling
          </h2>
          <p className="mt-4 leading-relaxed text-blue-200">
            FIDO2 / WebAuthn compliant passwordless authentication protects your
            hospital&apos;s critical surgical data with phishing-resistant
            biometric security.
          </p>
          <div className="mt-10 grid grid-cols-2 gap-4 text-sm">
            {[
              { icon: Fingerprint, label: 'Biometric Auth' },
              { icon: KeyRound, label: 'Hardware Keys' },
              { icon: ShieldCheck, label: 'Phishing Resistant' },
              { icon: Lock, label: 'End-to-End Encrypted' },
            ].map(({ icon: Icon, label }) => (
              <div key={label} className="flex items-center gap-2 text-blue-100">
                <Icon className="h-4 w-4 text-blue-300" />
                {label}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Right panel: login form ─────────────────────────────────────── */}
      <div className="flex flex-1 items-center justify-center bg-slate-50 p-6">
        <div className="w-full max-w-md">
          <div className="mb-8 text-center">
            <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-xl bg-blue-600 shadow-lg shadow-blue-200">
              <ShieldCheck className="h-7 w-7 text-white" />
            </div>
            <h1 className="text-2xl font-bold text-slate-900">OR Scheduler</h1>
            <p className="mt-1 text-sm text-slate-500">
              {isSupported
                ? 'Sign in with your passkey or biometric'
                : 'Sign in with your credentials'}
            </p>
          </div>

          {step === 'success' && (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-center">
              <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500" />
              <p className="mt-3 font-semibold text-emerald-800">Authenticated successfully</p>
              <p className="mt-1 text-sm text-emerald-600">Redirecting to dashboard…</p>
            </div>
          )}

          {step === 'authenticating' && (
            <div className="flex flex-col items-center py-12">
              <div className="relative">
                <div className="h-16 w-16 rounded-full border-4 border-blue-100" />
                <Loader2 className="absolute inset-0 m-auto h-16 w-16 animate-spin text-blue-600" />
              </div>
              <p className="mt-6 font-medium text-slate-700">
                {showPassword ? 'Verifying credentials…' : 'Waiting for authenticator…'}
              </p>
              {!showPassword && (
                <p className="mt-2 text-xs text-slate-400">
                  Touch your security key or use biometric prompt
                </p>
              )}
            </div>
          )}

          {(step === 'idle' || step === 'error') && (
            <>
              {error && (
                <div className="mb-4 flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-3">
                  <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-500" />
                  <div className="text-sm text-red-700">
                    {error}
                    <button
                      onClick={() => { setStep('idle'); setError(''); }}
                      className="ml-2 font-medium underline hover:no-underline"
                    >
                      Try again
                    </button>
                  </div>
                </div>
              )}

              <form onSubmit={handleSubmit} className="space-y-4">
                <div>
                  <label className="mb-1.5 block text-sm font-medium text-slate-700">Email address</label>
                  <div className="relative">
                    <Mail className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                    <input
                      type="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="admin@general-hospital.dev"
                      required
                      autoFocus
                      className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-4 text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                    />
                  </div>
                </div>

                {showPassword && (
                  <div>
                    <label className="mb-1.5 block text-sm font-medium text-slate-700">Password</label>
                    <div className="relative">
                      <Lock className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                      <input
                        type="password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="••••••••"
                        required
                        className="w-full rounded-xl border border-slate-300 py-3 pl-10 pr-4 text-slate-900 placeholder-slate-400 transition focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
                      />
                    </div>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={!email || isWorking}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 py-3 font-semibold text-white shadow-md shadow-blue-200 transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {showPassword ? (
                    <><Lock className="h-4 w-4" /> Sign In with Password</>
                  ) : (
                    <><Fingerprint className="h-5 w-5" /> Sign In with Passkey</>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => { setShowPassword(!showPassword); setError(''); setStep('idle'); }}
                  className="w-full text-center text-sm text-slate-500 transition hover:text-blue-600"
                >
                  {showPassword ? '← Use passkey / biometric instead' : 'Use password instead'}
                </button>
              </form>

              <div className="mt-6 rounded-xl border border-slate-200 bg-white p-4">
                <p className="text-xs font-medium uppercase tracking-wider text-slate-400">Demo Credentials</p>
                <p className="mt-1 text-sm text-slate-600">
                  <span className="font-mono text-xs">admin@general-hospital.dev</span>{' / '}
                  <span className="font-mono text-xs">admin123</span>
                </p>
                <p className="mt-0.5 text-xs text-slate-400">Role: HOSPITAL_ADMIN</p>
              </div>
            </>
          )}

          <p className="mt-8 text-center text-xs text-slate-400">
            FIDO2 / WebAuthn Compliant · Zero-Trust Architecture
          </p>
        </div>
      </div>
    </div>
  );
}
