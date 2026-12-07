'use client';

import React, { useEffect, useState } from 'react';
import { ShieldCheck, User, KeyRound, Sun, Moon, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useTheme } from '@/components/ThemeProvider';
import type { Profile, UserRole } from '@/lib/types';

export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const [me, setMe] = useState<Profile | null>(null);
  const [team, setTeam] = useState<Profile[]>([]);
  const [fullName, setFullName] = useState('');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  const loadSettings = async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    const { data: profiles } = await supabase
      .from('profiles')
      .select('*')
      .order('created_at', { ascending: true });

    const list = (profiles as Profile[]) || [];
    setTeam(list);
    if (user) {
      const mine = list.find((p) => p.id === user.id) || null;
      setMe(mine);
      if (mine) setFullName(mine.full_name);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const updateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!me) return;
    const supabase = createClient();
    await supabase.from('profiles').update({ full_name: fullName.trim() }).eq('id', me.id);
    setStatusMsg('Profile updated.');
    loadSettings();
  };

  const updateRole = async (userId: string, role: UserRole) => {
    const supabase = createClient();
    await supabase.from('profiles').update({ role }).eq('id', userId);
    setStatusMsg('Team member role updated.');
    loadSettings();
  };

  const sendPasswordReset = async () => {
    if (!me?.email) return;
    const supabase = createClient();
    await supabase.auth.resetPasswordForEmail(me.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    setStatusMsg(`Password reset email sent to ${me.email}.`);
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings & Access Control</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Manage your Nord Byte Labs profile, security, appearance & team RBAC roles.
        </p>
      </div>

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-600 dark:text-emerald-300">
          <CheckCircle2 className="h-4 w-4" />
          {statusMsg}
        </div>
      )}

      {/* Profile */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-6 space-y-4">
        <h2 className="text-sm font-semibold flex items-center gap-2">
          <User className="h-4 w-4 text-indigo-500" />
          Personal Profile
        </h2>
        <form onSubmit={updateProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Full Name</label>
            <input
              type="text"
              value={fullName}
              onChange={(e) => setFullName(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Email</label>
            <input
              type="email"
              disabled
              value={me?.email || ''}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-100 dark:bg-zinc-900 px-3 py-2 text-sm text-zinc-500"
            />
          </div>
          <div className="sm:col-span-2 flex flex-wrap gap-2">
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
            >
              Save Profile
            </button>
            <button
              type="button"
              onClick={sendPasswordReset}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 px-4 py-2 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Send Password Reset Email
            </button>
          </div>
        </form>
      </div>

      {/* Appearance */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-6 flex items-center justify-between">
        <div>
          <h2 className="text-sm font-semibold">Appearance</h2>
          <p className="text-xs text-zinc-500">Switch between dark and light workspace themes.</p>
        </div>
        <button
          type="button"
          onClick={toggleTheme}
          className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 px-4 py-2 text-xs font-semibold"
        >
          {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          {theme === 'dark' ? 'Switch to Light' : 'Switch to Dark'}
        </button>
      </div>

      {/* Team RBAC */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-6 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-indigo-500" />
              Team & Role-Based Access Control
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Admins can manage roles. Viewers have read-only access enforced by Supabase RLS.
            </p>
          </div>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {team.map((member) => (
            <div key={member.id} className="flex items-center justify-between py-3 text-xs">
              <div>
                <p className="font-semibold">{member.full_name}</p>
                <p className="text-zinc-500">{member.email}</p>
              </div>
              {me?.role === 'admin' && member.id !== me.id ? (
                <select
                  value={member.role}
                  onChange={(e) => updateRole(member.id, e.target.value as UserRole)}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-1.5 text-xs"
                >
                  <option value="admin">Admin</option>
                  <option value="member">Member</option>
                  <option value="viewer">Viewer (Read-only)</option>
                </select>
              ) : (
                <span className="rounded-lg bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1 uppercase font-semibold text-[10px]">
                  {member.role}
                </span>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
