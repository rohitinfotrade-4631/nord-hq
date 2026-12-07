'use client';

import React, { useEffect, useState } from 'react';
import {
  ShieldCheck,
  User,
  KeyRound,
  Sun,
  Moon,
  CheckCircle2,
  UserPlus,
  Copy,
  Trash2,
  Building2,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useTheme } from '@/components/ThemeProvider';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import type { Profile, UserRole, WorkspaceInvite } from '@/lib/types';

interface WorkspaceRow {
  id: string;
  name: string;
  role: UserRole;
  is_active: boolean;
}

export default function SettingsPage() {
  const { theme, toggleTheme } = useTheme();
  const [me, setMe] = useState<Profile | null>(null);
  const [team, setTeam] = useState<Profile[]>([]);
  const [invites, setInvites] = useState<WorkspaceInvite[]>([]);
  const [workspaces, setWorkspaces] = useState<WorkspaceRow[]>([]);
  const [fullName, setFullName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');
  const [inviteRole, setInviteRole] = useState<UserRole>('member');
  const [statusMsg, setStatusMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [latestLink, setLatestLink] = useState<string | null>(null);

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
      const mine = list.find((p) => p.id === user.id) || (user as Profile);
      setMe(mine);
      if (mine) setFullName(mine.full_name);
    }

    const [invRes, wsRes] = await Promise.all([
      fetch('/api/invites').then((r) => (r.ok ? r.json() : { invites: [] })),
      fetch('/api/workspaces').then((r) => (r.ok ? r.json() : { workspaces: [] })),
    ]);
    setInvites(invRes.invites || []);
    setWorkspaces(wsRes.workspaces || []);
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

  const createInvite = async (e: React.FormEvent) => {
    e.preventDefault();
    setStatusMsg(null);
    setErrorMsg(null);
    const res = await fetch('/api/invites', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        email: inviteEmail.trim() || null,
        role: inviteRole,
      }),
    });
    const json = await res.json();
    if (res.ok && json.invite) {
      const link = `${window.location.origin}/invite/${json.invite.token}`;
      setLatestLink(link);
      await navigator.clipboard?.writeText(link).catch(() => {});
      setInviteEmail('');
      setStatusMsg('Invite link generated (valid for 5 days) and copied to clipboard.');
      loadSettings();
    } else {
      setErrorMsg(json.error || 'Could not create invite.');
    }
  };

  const shareInvite = async (link: string) => {
    const shareText = `Join my NORDHQ workspace (link valid for 5 days): ${link}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: 'NORDHQ Workspace Invite', text: shareText, url: link });
        return;
      } catch {
        // fallback to clipboard
      }
    }
    await navigator.clipboard?.writeText(shareText);
    setStatusMsg('Share message + link copied to clipboard.');
  };

  const copyInviteLink = async (token: string) => {
    const link = `${window.location.origin}/invite/${token}`;
    await navigator.clipboard?.writeText(link);
    setStatusMsg(`Copied invite link: ${link}`);
  };

  const revokeInvite = async (id: string) => {
    await fetch(`/api/invites?id=${id}`, { method: 'DELETE' });
    setStatusMsg('Invite revoked.');
    loadSettings();
  };

  const switchWorkspace = async (wsId: string) => {
    const res = await fetch('/api/workspaces', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspace_id: wsId }),
    });
    if (res.ok) {
      window.location.href = '/';
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Settings & Team Access</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Invite partners to your shared dashboard, switch workspaces & manage roles.
        </p>
      </div>

      {errorMsg && (
        <div className="rounded-xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-400">
          {errorMsg}
        </div>
      )}

      {statusMsg && (
        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs text-emerald-600 dark:text-emerald-300 break-all">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          {statusMsg}
        </div>
      )}

      {/* Workspace Switcher */}
      {workspaces.length > 0 && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-6 space-y-3">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Building2 className="h-4 w-4 text-violet-500" />
            Your Workspaces
          </h2>
          <div className="flex flex-wrap gap-2">
            {workspaces.map((ws) => (
              <button
                key={ws.id}
                type="button"
                onClick={() => !ws.is_active && switchWorkspace(ws.id)}
                className={`rounded-xl border px-3.5 py-2 text-xs font-medium transition-colors ${
                  ws.is_active
                    ? 'border-violet-500 bg-violet-500/15 text-violet-400'
                    : 'border-zinc-200 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-800'
                }`}
              >
                {ws.name} ({ws.role}){ws.is_active ? ' • Active' : ''}
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Partner Invitations */}
      {me?.role === 'admin' && (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-6 space-y-4">
          <div>
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <UserPlus className="h-4 w-4 text-indigo-500" />
              Invite Partner to This Dashboard
            </h2>
            <p className="text-xs text-zinc-500 mt-0.5">
              Share the generated link with your partner. Uninvited users only see their own private dashboard.
            </p>
          </div>

          <form onSubmit={createInvite} className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="email"
              value={inviteEmail}
              onChange={(e) => setInviteEmail(e.target.value)}
              placeholder="Partner email (optional — leave blank for any email)"
              className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs"
            />
            <select
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value as UserRole)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs"
            >
              <option value="member">Member (Full Access)</option>
              <option value="admin">Admin (Can Invite)</option>
              <option value="viewer">Viewer (Read-Only)</option>
            </select>
            <button
              type="submit"
              className="rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2 text-xs font-semibold text-white shrink-0"
            >
              Generate Invite Link
            </button>
          </form>

          {/* Bottom Shareable Link Box (5-day timeline) */}
          {(latestLink || invites.some((i) => !i.accepted_at)) && (
            <div className="rounded-xl border border-indigo-500/30 bg-indigo-500/5 p-3.5 space-y-2">
              <div className="flex items-center justify-between text-[11px]">
                <span className="font-semibold text-indigo-400">
                  Shareable Invite Link (Valid for 5 days)
                </span>
                <span className="text-zinc-400">
                  {(() => {
                    const activeInv = invites.find((i) => !i.accepted_at);
                    return activeInv
                      ? `Expires ${new Date(activeInv.expires_at).toLocaleDateString('en-IN', {
                          day: '2-digit',
                          month: 'short',
                          year: 'numeric',
                        })}`
                      : '5-day timeline';
                  })()}
                </span>
              </div>
              <div className="flex flex-col sm:flex-row gap-2">
                <input
                  type="text"
                  readOnly
                  value={
                    latestLink ||
                    `${typeof window !== 'undefined' ? window.location.origin : ''}/invite/${
                      invites.find((i) => !i.accepted_at)?.token || ''
                    }`
                  }
                  className="flex-1 rounded-lg border border-zinc-800 bg-zinc-950 px-3 py-1.5 text-xs font-mono text-zinc-200"
                />
                <div className="flex gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      const url =
                        latestLink ||
                        `${window.location.origin}/invite/${
                          invites.find((i) => !i.accepted_at)?.token || ''
                        }`;
                      navigator.clipboard?.writeText(url);
                      setStatusMsg('Invite link copied to clipboard.');
                    }}
                    className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-3 py-1.5 text-xs font-semibold"
                  >
                    <Copy className="h-3 w-3" />
                    Copy
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const url =
                        latestLink ||
                        `${window.location.origin}/invite/${
                          invites.find((i) => !i.accepted_at)?.token || ''
                        }`;
                      shareInvite(url);
                    }}
                    className="inline-flex items-center gap-1 rounded-lg border border-indigo-500/40 bg-indigo-500/15 text-indigo-300 px-3 py-1.5 text-xs font-semibold"
                  >
                    Share
                  </button>
                </div>
              </div>
            </div>
          )}

          {invites.length > 0 && (
            <div className="divide-y divide-zinc-100 dark:divide-zinc-800 pt-2">
              {invites.map((inv) => (
                <div
                  key={inv.id}
                  className="flex items-center justify-between gap-3 py-2.5 text-xs"
                >
                  <div className="min-w-0">
                    <p className="font-medium truncate">
                      {inv.invited_email || 'Open Invite Link'} •{' '}
                      <span className="uppercase text-[10px] text-indigo-400">{inv.role}</span>
                    </p>
                    <p className="text-[11px] text-zinc-500">
                      {inv.accepted_at ? 'Accepted' : 'Pending'}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5 shrink-0">
                    {!inv.accepted_at && (
                      <button
                        type="button"
                        onClick={() => copyInviteLink(inv.token)}
                        className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-700 px-2.5 py-1 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                      >
                        <Copy className="h-3 w-3" />
                        Copy Link
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => revokeInvite(inv.id)}
                      className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-500"
                      title="Revoke"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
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
              onClick={() => (window.location.href = '/reset-password')}
              className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 px-4 py-2 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800"
            >
              <KeyRound className="h-3.5 w-3.5" />
              Change Password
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
        <div>
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <ShieldCheck className="h-4 w-4 text-indigo-500" />
            Workspace Members ({team.length})
          </h2>
          <p className="text-xs text-zinc-500 mt-0.5">
            Everyone listed here shares this workspace and sees each other&apos;s avatar badge on records.
          </p>
        </div>

        <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {team.map((member) => (
            <div key={member.id} className="flex items-center justify-between py-3 text-xs">
              <div className="flex items-center gap-3">
                <UserAvatarBadge name={member.full_name} />
                <span className="text-zinc-500">{member.email}</span>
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
