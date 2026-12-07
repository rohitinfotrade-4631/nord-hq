'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  Users,
  FolderKanban,
  IndianRupee,
  Wallet,
  Clock,
  TrendingDown,
  TrendingUp,
  ArrowUpRight,
  CalendarClock,
  FileText,
  MessageSquare,
  RefreshCw,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDate, formatDateTime, formatINR } from '@/lib/format';
import { StatCard } from '@/components/StatCard';
import { MonthlyChart, type MonthlyPoint } from '@/components/MonthlyChart';
import type { Client, Expense, Note, Payment, Project, ChatMessage } from '@/lib/types';

export default function OverviewPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [notes, setNotes] = useState<Note[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(true);
  const [now, setNow] = useState<Date | null>(null);

  const loadDashboard = async () => {
    setLoading(true);
    const supabase = createClient();
    const [cRes, prRes, pyRes, exRes, nRes, mRes] = await Promise.all([
      supabase.from('clients').select('*').order('created_at', { ascending: false }),
      supabase.from('projects').select('*').order('deadline', { ascending: true }),
      supabase.from('payments').select('*').order('payment_date', { ascending: false }),
      supabase.from('expenses').select('*').order('expense_date', { ascending: false }),
      supabase.from('notes').select('*').order('updated_at', { ascending: false }).limit(4),
      supabase.from('chat_messages').select('*').order('created_at', { ascending: false }).limit(4),
    ]);

    setClients((cRes.data as Client[]) || []);
    setProjects((prRes.data as Project[]) || []);
    setPayments((pyRes.data as Payment[]) || []);
    setExpenses((exRes.data as Expense[]) || []);
    setNotes((nRes.data as Note[]) || []);
    setMessages((mRes.data as ChatMessage[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    setNow(new Date());
    loadDashboard();
  }, []);

  const stats = useMemo(() => {
    const activeClients = clients.filter((c) => c.status === 'Active').length;
    const totalRevenue = clients.reduce((acc, c) => acc + Number(c.deal_amount || 0), 0);
    const totalReceived = payments.reduce((acc, p) => acc + Number(p.amount || 0), 0);
    const totalExpenses = expenses.reduce((acc, e) => acc + Number(e.amount || 0), 0);
    const netProfit = totalReceived - totalExpenses;

    // Pending payments calculated client-by-client
    const receivedByClient = new Map<string, number>();
    payments.forEach((p) => {
      if (p.client_id) {
        receivedByClient.set(
          p.client_id,
          (receivedByClient.get(p.client_id) || 0) + Number(p.amount || 0)
        );
      }
    });

    const pendingPayments = clients.reduce((acc, c) => {
      const rec = receivedByClient.get(c.id) || 0;
      const rem = Math.max(0, Number(c.deal_amount || 0) - rec);
      return acc + rem;
    }, 0);

    return {
      activeClients,
      totalProjects: projects.length,
      totalRevenue,
      totalReceived,
      pendingPayments,
      totalExpenses,
      netProfit,
    };
  }, [clients, projects, payments, expenses]);

  const monthlyData: MonthlyPoint[] = useMemo(() => {
    if (!now) return [];
    const months: MonthlyPoint[] = [];
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });

      const income = payments
        .filter((p) => p.payment_date?.startsWith(ym))
        .reduce((s, p) => s + Number(p.amount || 0), 0);
      const exp = expenses
        .filter((e) => e.expense_date?.startsWith(ym))
        .reduce((s, e) => s + Number(e.amount || 0), 0);

      months.push({ label, income, expenses: exp });
    }
    return months;
  }, [payments, expenses, now]);

  const upcomingDeadlines = useMemo(() => {
    const today = now ? now.toISOString().slice(0, 10) : '';
    return projects
      .filter((p) => p.deadline && p.status !== 'Completed')
      .sort((a, b) => (a.deadline! > b.deadline! ? 1 : -1))
      .slice(0, 5)
      .map((p) => ({
        ...p,
        isOverdue: Boolean(today && p.deadline! < today),
      }));
  }, [projects, now]);

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Executive Overview</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Real-time pulse of Nord Byte Labs operations, revenue, and deliverables.
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800 transition-colors"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            href="/clients"
            className="inline-flex items-center gap-1.5 rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-4 py-2 text-xs font-semibold hover:opacity-90 transition-opacity"
          >
            Manage Clients
            <ArrowUpRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Active Clients"
          value={String(stats.activeClients)}
          subtitle={`${clients.length} total in CRM`}
          icon={Users}
          accent="indigo"
        />
        <StatCard
          title="Total Projects"
          value={String(stats.totalProjects)}
          subtitle={`${projects.filter((p) => p.status === 'In Progress').length} in progress`}
          icon={FolderKanban}
          accent="violet"
        />
        <StatCard
          title="Total Contracted Revenue"
          value={formatINR(stats.totalRevenue)}
          subtitle="Sum of all client deals"
          icon={IndianRupee}
          accent="indigo"
        />
        <StatCard
          title="Total Money Received"
          value={formatINR(stats.totalReceived)}
          subtitle={`${payments.length} recorded payments`}
          icon={Wallet}
          accent="emerald"
        />
        <StatCard
          title="Pending Payments"
          value={formatINR(stats.pendingPayments)}
          subtitle="Outstanding client balances"
          icon={Clock}
          accent="amber"
        />
        <StatCard
          title="Total Business Expenses"
          value={formatINR(stats.totalExpenses)}
          subtitle={`${expenses.length} expense entries`}
          icon={TrendingDown}
          accent="rose"
        />
        <StatCard
          title="Net Profit (Realized)"
          value={formatINR(stats.netProfit)}
          subtitle="Money received minus expenses"
          icon={TrendingUp}
          accent={stats.netProfit >= 0 ? 'emerald' : 'rose'}
        />
        <StatCard
          title="Collection Rate"
          value={
            stats.totalRevenue > 0
              ? `${Math.round((stats.totalReceived / stats.totalRevenue) * 100)}%`
              : '0%'
          }
          subtitle="Received vs contracted"
          icon={ArrowUpRight}
          accent="zinc"
        />
      </div>

      {/* Chart + Deadlines */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 p-6">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-semibold">Monthly Revenue vs Expenses</h2>
              <p className="text-xs text-zinc-500 dark:text-zinc-400">
                Last 6 months cashflow performance
              </p>
            </div>
            <Link
              href="/finance"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Full Finance →
            </Link>
          </div>
          <MonthlyChart data={monthlyData} />
        </div>

        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 p-6 flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <CalendarClock className="h-4 w-4 text-indigo-500" />
              Upcoming Deadlines
            </h2>
            <Link
              href="/projects"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Projects →
            </Link>
          </div>
          <div className="space-y-3 flex-1">
            {upcomingDeadlines.length === 0 ? (
              <p className="text-xs text-zinc-500 py-8 text-center">No upcoming deadlines.</p>
            ) : (
              upcomingDeadlines.map((p) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between gap-3 rounded-xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50 px-3.5 py-2.5"
                >
                  <div className="min-w-0">
                    <p className="text-xs font-semibold truncate">{p.name}</p>
                    <p className="text-[11px] text-zinc-500 dark:text-zinc-400">{p.status}</p>
                  </div>
                  <span
                    className={`shrink-0 rounded-lg px-2 py-1 text-[11px] font-medium ${
                      p.isOverdue
                        ? 'bg-rose-500/15 text-rose-600 dark:text-rose-400'
                        : 'bg-indigo-500/10 text-indigo-600 dark:text-indigo-400'
                    }`}
                  >
                    {formatDate(p.deadline)}
                  </span>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* Recent Clients + Notes + Messages */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Recent Client Activities */}
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold">Recent Clients</h2>
            <Link
              href="/clients"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              View All →
            </Link>
          </div>
          <div className="space-y-3">
            {clients.slice(0, 5).map((c) => (
              <div
                key={c.id}
                className="flex items-center justify-between gap-3 border-b border-zinc-100 dark:border-zinc-800/70 pb-2.5 last:border-0 last:pb-0"
              >
                <div className="min-w-0">
                  <p className="text-sm font-medium truncate">{c.business_name}</p>
                  <p className="text-xs text-zinc-500 dark:text-zinc-400 truncate">
                    {c.contact_name} • {c.status}
                  </p>
                </div>
                <span className="text-xs font-semibold text-zinc-900 dark:text-zinc-100 shrink-0">
                  {formatINR(c.deal_amount)}
                </span>
              </div>
            ))}
            {clients.length === 0 && (
              <p className="text-xs text-zinc-500 py-6 text-center">No clients added yet.</p>
            )}
          </div>
        </div>

        {/* Recent Notes */}
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <FileText className="h-4 w-4 text-violet-500" />
              Recent Notes
            </h2>
            <Link
              href="/notes"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Open Notes →
            </Link>
          </div>
          <div className="space-y-3">
            {notes.map((n) => (
              <div
                key={n.id}
                className="rounded-xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold truncate">{n.title}</p>
                  <span className="text-[10px] text-zinc-500 shrink-0">{n.folder}</span>
                </div>
                <p className="mt-1 text-xs text-zinc-500 dark:text-zinc-400 line-clamp-2">
                  {n.content || 'Checklist / attachments'}
                </p>
              </div>
            ))}
            {notes.length === 0 && (
              <p className="text-xs text-zinc-500 py-6 text-center">No notes yet.</p>
            )}
          </div>
        </div>

        {/* Recent Messages */}
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 p-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold flex items-center gap-2">
              <MessageSquare className="h-4 w-4 text-indigo-500" />
              Recent Messages
            </h2>
            <Link
              href="/chats"
              className="text-xs font-medium text-indigo-600 dark:text-indigo-400 hover:underline"
            >
              Open Chats →
            </Link>
          </div>
          <div className="space-y-3">
            {messages.map((m) => (
              <div
                key={m.id}
                className="rounded-xl border border-zinc-100 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50 p-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold">{m.sender_name}</p>
                  <span className="text-[10px] text-zinc-500">{formatDateTime(m.created_at)}</span>
                </div>
                <p className="mt-1 text-xs text-zinc-600 dark:text-zinc-300 line-clamp-2">
                  {m.content}
                </p>
              </div>
            ))}
            {messages.length === 0 && (
              <p className="text-xs text-zinc-500 py-6 text-center">No internal messages yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
