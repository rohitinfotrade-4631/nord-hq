'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { TrendingUp, Award, Layers, PieChart, Users, CheckCircle2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatINR } from '@/lib/format';
import { MonthlyChart, type MonthlyPoint } from '@/components/MonthlyChart';
import { StatCard } from '@/components/StatCard';
import type { Client, Expense, Payment, Project } from '@/lib/types';

export default function AnalyticsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [monthsRange, setMonthsRange] = useState<6 | 12>(6);
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    setNow(new Date());
    const supabase = createClient();
    Promise.all([
      supabase.from('clients').select('*'),
      supabase.from('payments').select('*'),
      supabase.from('expenses').select('*'),
      supabase.from('projects').select('*'),
    ]).then(([c, p, e, pr]) => {
      setClients((c.data as Client[]) || []);
      setPayments((p.data as Payment[]) || []);
      setExpenses((e.data as Expense[]) || []);
      setProjects((pr.data as Project[]) || []);
    });
  }, []);

  const monthlySeries: MonthlyPoint[] = useMemo(() => {
    if (!now) return [];
    const list: MonthlyPoint[] = [];
    for (let i = monthsRange - 1; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const ym = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
      const label = d.toLocaleDateString('en-IN', { month: 'short', year: '2-digit' });
      const income = payments
        .filter((p) => p.payment_date?.startsWith(ym))
        .reduce((s, p) => s + Number(p.amount), 0);
      const exp = expenses
        .filter((e) => e.expense_date?.startsWith(ym))
        .reduce((s, e) => s + Number(e.amount), 0);
      list.push({ label, income, expenses: exp });
    }
    return list;
  }, [payments, expenses, monthsRange, now]);

  const bestClients = useMemo(() => {
    const recMap = new Map<string, number>();
    payments.forEach((p) => {
      if (p.client_id) recMap.set(p.client_id, (recMap.get(p.client_id) || 0) + Number(p.amount));
    });
    return clients
      .map((c) => ({
        name: c.business_name,
        received: recMap.get(c.id) || 0,
        deal: Number(c.deal_amount || 0),
      }))
      .sort((a, b) => b.received - a.received)
      .slice(0, 5);
  }, [clients, payments]);

  const serviceRevenue = useMemo(() => {
    const map = new Map<string, number>();
    payments.forEach((p) => {
      map.set(p.category, (map.get(p.category) || 0) + Number(p.amount));
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [payments]);

  const expenseBreakdown = useMemo(() => {
    const map = new Map<string, number>();
    expenses.forEach((e) => {
      map.set(e.category, (map.get(e.category) || 0) + Number(e.amount));
    });
    return Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
  }, [expenses]);

  const totalReceived = payments.reduce((s, p) => s + Number(p.amount), 0);
  const totalExpenses = expenses.reduce((s, e) => s + Number(e.amount), 0);
  const completedProjects = projects.filter((p) => p.status === 'Completed').length;
  const projectRate =
    projects.length > 0 ? Math.round((completedProjects / projects.length) * 100) : 0;

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Business Analytics</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Revenue growth, service performance, client acquisition & project completion.
          </p>
        </div>

        <div className="flex rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1">
          {([6, 12] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setMonthsRange(r)}
              className={`rounded-lg px-3 py-1.5 text-xs font-medium ${
                monthsRange === r
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                  : 'text-zinc-500'
              }`}
            >
              Last {r} Months
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title="Total Realized Profit"
          value={formatINR(totalReceived - totalExpenses)}
          icon={TrendingUp}
          accent="emerald"
        />
        <StatCard
          title="Total Clients Acquired"
          value={String(clients.length)}
          subtitle={`${clients.filter((c) => c.status === 'Active').length} active`}
          icon={Users}
          accent="indigo"
        />
        <StatCard
          title="Project Completion Rate"
          value={`${projectRate}%`}
          subtitle={`${completedProjects} of ${projects.length} projects`}
          icon={CheckCircle2}
          accent="violet"
        />
        <StatCard
          title="Avg Deal Size"
          value={formatINR(
            clients.length > 0
              ? clients.reduce((s, c) => s + Number(c.deal_amount || 0), 0) / clients.length
              : 0
          )}
          icon={Award}
          accent="amber"
        />
      </div>

      {/* Growth Chart */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-6">
        <h2 className="text-base font-semibold mb-4">
          Revenue & Expense Growth ({monthsRange} Months)
        </h2>
        <MonthlyChart data={monthlySeries} height={240} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Best Clients */}
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 space-y-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-500" />
            Best-Performing Clients
          </h2>
          <div className="space-y-3">
            {bestClients.map((c, idx) => (
              <div key={c.name} className="flex items-center justify-between text-xs">
                <span className="truncate font-medium">
                  {idx + 1}. {c.name}
                </span>
                <span className="font-semibold text-emerald-500">{formatINR(c.received)}</span>
              </div>
            ))}
            {bestClients.length === 0 && (
              <p className="text-xs text-zinc-500">No client data yet.</p>
            )}
          </div>
        </div>

        {/* Service-Wise Revenue */}
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 space-y-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <Layers className="h-4 w-4 text-indigo-500" />
            Service-Wise Revenue
          </h2>
          <div className="space-y-3">
            {serviceRevenue.map(([cat, amt]) => {
              const pct = totalReceived > 0 ? Math.round((amt / totalReceived) * 100) : 0;
              return (
                <div key={cat} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span>{cat}</span>
                    <span className="font-semibold">{formatINR(amt)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div className="h-full bg-indigo-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            {serviceRevenue.length === 0 && (
              <p className="text-xs text-zinc-500">No revenue recorded yet.</p>
            )}
          </div>
        </div>

        {/* Expense Breakdown */}
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 space-y-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <PieChart className="h-4 w-4 text-rose-500" />
            Expense Breakdown
          </h2>
          <div className="space-y-3">
            {expenseBreakdown.map(([cat, amt]) => {
              const pct = totalExpenses > 0 ? Math.round((amt / totalExpenses) * 100) : 0;
              return (
                <div key={cat} className="space-y-1 text-xs">
                  <div className="flex justify-between">
                    <span>{cat}</span>
                    <span className="font-semibold text-rose-500">{formatINR(amt)}</span>
                  </div>
                  <div className="h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                    <div className="h-full bg-rose-500" style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
            {expenseBreakdown.length === 0 && (
              <p className="text-xs text-zinc-500">No expenses recorded yet.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
