'use client';

import React, { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { ArrowRight, CheckCircle2, Lock, Mail, User, ShieldCheck } from 'lucide-react';
import { NordLogo, NordWordmark } from '@/components/NordLogo';

interface InviteInfo {
  id: string;
  workspace_id: string;
  workspace_name: string;
  invited_email?: string | null;
  role: string;
  invited_by_name?: string | null;
}

interface CurrentUser {
  id: string;
  email: string;
  full_name: string;
}

export default function AcceptInvitePage() {
  const params = useParams<{ token: string }>();
  const router = useRouter();
  const token = params?.token;

  const [invite, setInvite] = useState<InviteInfo | null>(null);
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [mode, setMode] = useState<'signup' | 'login'>('signup');

  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState<string | null>(null);

  useEffect(() => {
    if (!token) return;
    fetch(`/api/invites/${token}`)
      .then(async (res) => {
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || 'Invalid invite');
        setInvite(json.invite);
        setCurrentUser(json.currentUser || null);
        if (json.invite?.invited_email) setEmail(json.invite.invited_email);
      })
      .catch((err) => setLoadError(err instanceof Error ? err.message : 'Invalid invite'));
  }, [token]);

  const handleAccept = async (acceptMode: 'current' | 'login' | 'signup') => {
    if (!token) return;
    setSubmitError(null);
    setSubmitting(true);
    try {
      const res = await fetch(`/api/invites/${token}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          mode: acceptMode,
          fullName: fullName.trim(),
          email: email.trim(),
          password,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Could not accept invite');
      router.push('/');
      router.refresh();
    } catch (err) {
      setSubmitError(err instanceof Error ? err.message : 'Failed to join');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-[#06070a] text-zinc-50 px-4 py-12 relative overflow-hidden">
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_right,rgba(255,255,255,0.035)_1px,transparent_1px),linear-gradient(to_bottom,rgba(255,255,255,0.035)_1px,transparent_1px)] bg-[size:48px_48px] [mask-image:radial-gradient(ellipse_75%_65%_at_50%_42%,#000_50%,transparent_100%)]"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-48 left-1/2 -translate-x-1/2 h-[420px] w-[760px] rounded-full bg-gradient-to-b from-indigo-500/20 via-violet-500/10 to-transparent blur-3xl"
      />

      <div className="relative w-full max-w-md space-y-6">
        <div className="flex flex-col items-center space-y-4">
          <div className="drop-shadow-[0_0_28px_rgba(139,92,246,0.45)]">
            <NordLogo size={64} />
          </div>
          <NordWordmark size="md" showSubtitle />
        </div>

        <div className="rounded-2xl border border-white/10 bg-zinc-900/75 backdrop-blur-2xl p-6 sm:p-8 shadow-2xl space-y-5">
          {loadError ? (
            <div className="text-center space-y-3 py-4">
              <p className="text-sm font-semibold text-rose-400">{loadError}</p>
              <button
                type="button"
                onClick={() => router.push('/login')}
                className="rounded-xl bg-zinc-800 px-4 py-2 text-xs font-medium text-white"
              >
                Go to Sign In
              </button>
            </div>
          ) : !invite ? (
            <p className="text-center text-xs text-zinc-400 py-8">Loading invitation...</p>
          ) : (
            <>
              <div className="rounded-xl border border-violet-500/25 bg-violet-500/10 p-4 space-y-1">
                <p className="text-xs text-violet-300 font-medium flex items-center gap-1.5">
                  <ShieldCheck className="h-4 w-4" />
                  Workspace Invitation
                </p>
                <p className="text-sm font-semibold text-white">
                  {invite.invited_by_name || 'Admin'} invited you to join{' '}
                  <span className="text-violet-300">{invite.workspace_name}</span>
                </p>
                <p className="text-[11px] text-zinc-400 uppercase tracking-wider">
                  Assigned Role: {invite.role}
                </p>
              </div>

              {submitError && (
                <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-xs text-red-300">
                  {submitError}
                </div>
              )}

              {currentUser ? (
                <div className="space-y-4">
                  <div className="rounded-xl bg-zinc-950 border border-zinc-800 p-3.5 text-xs">
                    <p className="text-zinc-400">Signed in as:</p>
                    <p className="font-semibold text-white mt-0.5">
                      {currentUser.full_name} ({currentUser.email})
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={submitting}
                    onClick={() => handleAccept('current')}
                    className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 py-2.5 text-sm font-semibold text-white"
                  >
                    <CheckCircle2 className="h-4 w-4" />
                    {submitting ? 'Joining...' : 'Accept & Open Shared Dashboard'}
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex rounded-xl bg-zinc-950 p-1 border border-zinc-800">
                    <button
                      type="button"
                      onClick={() => setMode('signup')}
                      className={`flex-1 rounded-lg py-2 text-xs font-medium ${
                        mode === 'signup' ? 'bg-zinc-800 text-white' : 'text-zinc-400'
                      }`}
                    >
                      Create Account & Join
                    </button>
                    <button
                      type="button"
                      onClick={() => setMode('login')}
                      className={`flex-1 rounded-lg py-2 text-xs font-medium ${
                        mode === 'login' ? 'bg-zinc-800 text-white' : 'text-zinc-400'
                      }`}
                    >
                      Already Registered? Sign In
                    </button>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      handleAccept(mode);
                    }}
                    className="space-y-3.5"
                  >
                    {mode === 'signup' && (
                      <div>
                        <label className="block text-xs font-medium text-zinc-300 mb-1">
                          Your Name
                        </label>
                        <div className="relative">
                          <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                          <input
                            type="text"
                            required
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            placeholder="Partner Name"
                            className="w-full rounded-xl border border-zinc-800 bg-zinc-950 pl-10 pr-4 py-2.5 text-sm text-white"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1">Email</label>
                      <div className="relative">
                        <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                        <input
                          type="email"
                          required
                          value={email}
                          onChange={(e) => setEmail(e.target.value)}
                          placeholder="partner@nordhq.com"
                          className="w-full rounded-xl border border-zinc-800 bg-zinc-950 pl-10 pr-4 py-2.5 text-sm text-white"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-xs font-medium text-zinc-300 mb-1">
                        Password
                      </label>
                      <div className="relative">
                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
                        <input
                          type="password"
                          required
                          minLength={6}
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="w-full rounded-xl border border-zinc-800 bg-zinc-950 pl-10 pr-4 py-2.5 text-sm text-white"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={submitting}
                      className="w-full flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 py-2.5 text-sm font-semibold text-white"
                    >
                      <span>
                        {submitting
                          ? 'Joining Workspace...'
                          : mode === 'signup'
                          ? 'Create Account & Join'
                          : 'Sign In & Join'}
                      </span>
                      <ArrowRight className="h-4 w-4" />
                    </button>
                  </form>
                </>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
}
