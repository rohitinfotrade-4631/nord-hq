'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Download,
  TrendingUp,
  TrendingDown,
  Wallet,
  Clock,
  Trash2,
  FileSpreadsheet,
  FileText,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  downloadCSV,
  formatDate,
  formatINR,
  generateFinancialReportPDF,
} from '@/lib/format';
import { StatCard } from '@/components/StatCard';
import { ModalDialog } from '@/components/ModalDialog';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import type {
  Client,
  Expense,
  ExpenseCategory,
  IncomeCategory,
  Payment,
  PaymentMethod,
} from '@/lib/types';

const INCOME_CATEGORIES: IncomeCategory[] = [
  'Client Payment',
  'Website Development',
  'Social Media Management',
  'Local SEO',
  'Reel Editing',
  'AI Automation',
  'Other Income',
];

const EXPENSE_CATEGORIES: ExpenseCategory[] = [
  'Hosting',
  'Domains',
  'Software Subscriptions',
  'Marketing',
  'Employee Payments',
  'Travel',
  'Other Expenses',
];

const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Bank Transfer', 'Cash', 'Other'];

export default function FinancePage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [period, setPeriod] = useState<'month' | 'year' | 'all' | 'custom'>('month');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [activeTab, setActiveTab] = useState<'income' | 'expenses' | 'client-rev'>('income');

  const [incOpen, setIncOpen] = useState(false);
  const [incForm, setIncForm] = useState({
    client_id: '',
    amount: '',
    payment_date: '',
    payment_method: 'UPI' as PaymentMethod,
    category: 'Website Development' as IncomeCategory,
    notes: '',
  });

  const [expOpen, setExpOpen] = useState(false);
  const [expForm, setExpForm] = useState({
    title: '',
    client_id: '',
    amount: '',
    expense_date: '',
    category: 'Software Subscriptions' as ExpenseCategory,
    notes: '',
  });

  const loadData = async () => {
    const supabase = createClient();
    const [pRes, eRes, cRes] = await Promise.all([
      supabase.from('payments').select('*').order('payment_date', { ascending: false }),
      supabase.from('expenses').select('*').order('expense_date', { ascending: false }),
      supabase.from('clients').select('*').order('business_name', { ascending: true }),
    ]);
    setPayments((pRes.data as Payment[]) || []);
    setExpenses((eRes.data as Expense[]) || []);
    setClients((cRes.data as Client[]) || []);
  };

  const [nowDate, setNowDate] = useState<Date | null>(null);

  useEffect(() => {
    const d = new Date();
    setNowDate(d);
    const iso = d.toISOString().slice(0, 10);
    setIncForm((prev) => ({ ...prev, payment_date: prev.payment_date || iso }));
    setExpForm((prev) => ({ ...prev, expense_date: prev.expense_date || iso }));
    loadData();
  }, []);

  const clientMap = useMemo(() => {
    const m = new Map<string, Client>();
    clients.forEach((c) => m.set(c.id, c));
    return m;
  }, [clients]);

  const inRange = (dateStr: string) => {
    if (!nowDate) return true;
    const ym = `${nowDate.getFullYear()}-${String(nowDate.getMonth() + 1).padStart(2, '0')}`;
    const yr = `${nowDate.getFullYear()}`;
    if (period === 'month') return dateStr.startsWith(ym);
    if (period === 'year') return dateStr.startsWith(yr);
    if (period === 'custom') {
      if (startDate && dateStr < startDate) return false;
      if (endDate && dateStr > endDate) return false;
      return true;
    }
    return true;
  };

  const filteredPayments = useMemo(
    () => payments.filter((p) => inRange(p.payment_date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [payments, period, startDate, endDate]
  );

  const filteredExpenses = useMemo(
    () => expenses.filter((e) => inRange(e.expense_date)),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [expenses, period, startDate, endDate]
  );

  const totals = useMemo(() => {
    const income = filteredPayments.reduce((s, p) => s + Number(p.amount), 0);
    const expense = filteredExpenses.reduce((s, e) => s + Number(e.amount), 0);
    const net = income - expense;

    const recMap = new Map<string, number>();
    payments.forEach((p) => {
      if (p.client_id) recMap.set(p.client_id, (recMap.get(p.client_id) || 0) + Number(p.amount));
    });
    const pending = clients.reduce((s, c) => {
      return s + Math.max(0, Number(c.deal_amount || 0) - (recMap.get(c.id) || 0));
    }, 0);

    return { income, expense, net, pending };
  }, [filteredPayments, filteredExpenses, payments, clients]);

  const clientRevenueRows = useMemo(() => {
    return clients
      .map((c) => {
        const rev = filteredPayments
          .filter((p) => p.client_id === c.id)
          .reduce((s, p) => s + Number(p.amount), 0);
        const exp = filteredExpenses
          .filter((e) => e.client_id === c.id)
          .reduce((s, e) => s + Number(e.amount), 0);
        return { client: c, rev, exp, profit: rev - exp };
      })
      .sort((a, b) => b.rev - a.rev);
  }, [clients, filteredPayments, filteredExpenses]);

  const handleAddIncome = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!incForm.amount) return;
    const supabase = createClient();
    await supabase.from('payments').insert({
      client_id: incForm.client_id || null,
      amount: Number(incForm.amount),
      payment_date: incForm.payment_date,
      payment_method: incForm.payment_method,
      category: incForm.category,
      notes: incForm.notes.trim(),
    });
    setIncOpen(false);
    setIncForm({ ...incForm, amount: '', notes: '' });
    loadData();
  };

  const handleAddExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!expForm.title.trim() || !expForm.amount) return;
    const supabase = createClient();
    await supabase.from('expenses').insert({
      title: expForm.title.trim(),
      client_id: expForm.client_id || null,
      amount: Number(expForm.amount),
      expense_date: expForm.expense_date,
      category: expForm.category,
      notes: expForm.notes.trim(),
    });
    setExpOpen(false);
    setExpForm({ ...expForm, title: '', amount: '', notes: '' });
    loadData();
  };

  const deletePayment = async (id: string) => {
    if (!confirm('Delete this income entry?')) return;
    const supabase = createClient();
    await supabase.from('payments').delete().eq('id', id);
    loadData();
  };

  const deleteExpense = async (id: string) => {
    if (!confirm('Delete this expense entry?')) return;
    const supabase = createClient();
    await supabase.from('expenses').delete().eq('id', id);
    loadData();
  };

  const periodLabel =
    period === 'month'
      ? 'This Month'
      : period === 'year'
      ? 'This Year'
      : period === 'custom'
      ? `${startDate || 'Start'} to ${endDate || 'Today'}`
      : 'All Time';

  const handleExportCSV = () => {
    const rows = [
      ...filteredPayments.map((p) => [
        'Income',
        p.payment_date,
        p.category,
        p.client_id ? clientMap.get(p.client_id)?.business_name || '' : 'Direct',
        p.payment_method,
        Number(p.amount),
        p.notes || '',
      ]),
      ...filteredExpenses.map((e) => [
        'Expense',
        e.expense_date,
        e.category,
        e.client_id ? clientMap.get(e.client_id)?.business_name || '' : 'General',
        e.title,
        -Number(e.amount),
        e.notes || '',
      ]),
    ];
    downloadCSV(
      `NBL-Finance-${periodLabel.replace(/\s+/g, '-')}.csv`,
      ['Type', 'Date', 'Category', 'Client', 'Method / Title', 'Amount (INR)', 'Notes'],
      rows
    );
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Finance & Money</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Track company income, operating expenses, net profit & export reports.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCSV}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800"
          >
            <FileSpreadsheet className="h-3.5 w-3.5 text-emerald-500" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() =>
              generateFinancialReportPDF({
                periodLabel,
                totalIncome: totals.income,
                totalExpenses: totals.expense,
                netProfit: totals.net,
                pendingPayments: totals.pending,
                payments: filteredPayments,
                expenses: filteredExpenses,
              })
            }
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800"
          >
            <Download className="h-3.5 w-3.5 text-indigo-500" />
            PDF Report
          </button>
          <button
            type="button"
            onClick={() => setExpOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2 text-xs font-semibold hover:bg-zinc-50 dark:hover:bg-zinc-800"
          >
            <Plus className="h-3.5 w-3.5 text-rose-500" />
            Add Expense
          </button>
          <button
            type="button"
            onClick={() => setIncOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Income
          </button>
        </div>
      </div>

      {/* Period Filter */}
      <div className="flex flex-wrap items-center gap-2">
        {(['month', 'year', 'all', 'custom'] as const).map((p) => (
          <button
            key={p}
            type="button"
            onClick={() => setPeriod(p)}
            className={`rounded-xl px-3.5 py-1.5 text-xs font-medium border transition-colors ${
              period === p
                ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-600 dark:text-zinc-400'
            }`}
          >
            {p === 'month'
              ? 'This Month'
              : p === 'year'
              ? 'This Year'
              : p === 'all'
              ? 'All Time'
              : 'Custom Range'}
          </button>
        ))}

        {period === 'custom' && (
          <div className="flex items-center gap-2 ml-2">
            <input
              type="date"
              value={startDate}
              onChange={(e) => setStartDate(e.target.value)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs"
            />
            <span className="text-xs text-zinc-500">to</span>
            <input
              type="date"
              value={endDate}
              onChange={(e) => setEndDate(e.target.value)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs"
            />
          </div>
        )}
      </div>

      {/* KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard
          title={`Income (${periodLabel})`}
          value={formatINR(totals.income)}
          subtitle={`${filteredPayments.length} transactions`}
          icon={Wallet}
          accent="emerald"
        />
        <StatCard
          title={`Expenses (${periodLabel})`}
          value={formatINR(totals.expense)}
          subtitle={`${filteredExpenses.length} entries`}
          icon={TrendingDown}
          accent="rose"
        />
        <StatCard
          title={`Net Profit (${periodLabel})`}
          value={formatINR(totals.net)}
          subtitle="Income minus expenses"
          icon={TrendingUp}
          accent={totals.net >= 0 ? 'indigo' : 'rose'}
        />
        <StatCard
          title="Pending Client Payments"
          value={formatINR(totals.pending)}
          subtitle="Across all active deals"
          icon={Clock}
          accent="amber"
        />
      </div>

      {/* Tabs */}
      <div className="flex gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
        {[
          { id: 'income', label: `Income (${filteredPayments.length})` },
          { id: 'expenses', label: `Expenses (${filteredExpenses.length})` },
          { id: 'client-rev', label: 'Client-Wise Revenue' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setActiveTab(t.id as typeof activeTab)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
              activeTab === t.id
                ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-900'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Tab Content */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden">
        {activeTab === 'income' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 dark:bg-zinc-950/60 text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Client</th>
                  <th className="px-5 py-3.5">Method</th>
                  <th className="px-5 py-3.5">Added By</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {filteredPayments.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3.5">{formatDate(p.payment_date)}</td>
                    <td className="px-5 py-3.5 font-medium">{p.category}</td>
                    <td className="px-5 py-3.5">
                      {p.client_id ? clientMap.get(p.client_id)?.business_name || '—' : 'Direct'}
                    </td>
                    <td className="px-5 py-3.5">{p.payment_method}</td>
                    <td className="px-5 py-3.5">
                      <UserAvatarBadge name={p.created_by_name} />
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-emerald-600 dark:text-emerald-400">
                      +{formatINR(p.amount)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => deletePayment(p.id)}
                        className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredPayments.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-zinc-500">
                      No income entries in this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'expenses' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 dark:bg-zinc-950/60 text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5">Date</th>
                  <th className="px-5 py-3.5">Title</th>
                  <th className="px-5 py-3.5">Category</th>
                  <th className="px-5 py-3.5">Client</th>
                  <th className="px-5 py-3.5">Amount</th>
                  <th className="px-5 py-3.5 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {filteredExpenses.map((e) => (
                  <tr key={e.id}>
                    <td className="px-5 py-3.5">{formatDate(e.expense_date)}</td>
                    <td className="px-5 py-3.5 font-medium">{e.title}</td>
                    <td className="px-5 py-3.5">{e.category}</td>
                    <td className="px-5 py-3.5">
                      {e.client_id ? clientMap.get(e.client_id)?.business_name || '—' : 'General'}
                    </td>
                    <td className="px-5 py-3.5 font-semibold text-rose-500">
                      -{formatINR(e.amount)}
                    </td>
                    <td className="px-5 py-3.5 text-right">
                      <button
                        type="button"
                        onClick={() => deleteExpense(e.id)}
                        className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
                {filteredExpenses.length === 0 && (
                  <tr>
                    <td colSpan={6} className="px-5 py-10 text-center text-zinc-500">
                      No expenses in this period.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'client-rev' && (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 dark:bg-zinc-950/60 text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5">Client</th>
                  <th className="px-5 py-3.5">Deal Value</th>
                  <th className="px-5 py-3.5">Received ({periodLabel})</th>
                  <th className="px-5 py-3.5">Expenses ({periodLabel})</th>
                  <th className="px-5 py-3.5">Net</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {clientRevenueRows.map((r) => (
                  <tr key={r.client.id}>
                    <td className="px-5 py-3.5 font-semibold">{r.client.business_name}</td>
                    <td className="px-5 py-3.5">{formatINR(r.client.deal_amount)}</td>
                    <td className="px-5 py-3.5 text-emerald-600 dark:text-emerald-400 font-semibold">
                      {formatINR(r.rev)}
                    </td>
                    <td className="px-5 py-3.5 text-rose-500">{formatINR(r.exp)}</td>
                    <td className="px-5 py-3.5 font-bold">{formatINR(r.profit)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Add Income Modal */}
      <ModalDialog open={incOpen} onClose={() => setIncOpen(false)} title="Record Income">
        <form onSubmit={handleAddIncome} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Client (Optional)</label>
            <select
              value={incForm.client_id}
              onChange={(e) => setIncForm({ ...incForm, client_id: e.target.value })}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
            >
              <option value="">Direct / Non-Client Income</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.business_name}
                </option>
              ))}
            </select>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Amount (₹) *</label>
              <input
                type="number"
                required
                min="1"
                value={incForm.amount}
                onChange={(e) => setIncForm({ ...incForm, amount: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Date</label>
              <input
                type="date"
                required
                value={incForm.payment_date}
                onChange={(e) => setIncForm({ ...incForm, payment_date: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={incForm.category}
                onChange={(e) =>
                  setIncForm({ ...incForm, category: e.target.value as IncomeCategory })
                }
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                {INCOME_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Method</label>
              <select
                value={incForm.payment_method}
                onChange={(e) =>
                  setIncForm({ ...incForm, payment_method: e.target.value as PaymentMethod })
                }
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                {PAYMENT_METHODS.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setIncOpen(false)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white"
            >
              Save Income
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Add Expense Modal */}
      <ModalDialog open={expOpen} onClose={() => setExpOpen(false)} title="Record Business Expense">
        <form onSubmit={handleAddExpense} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Expense Title *</label>
            <input
              type="text"
              required
              value={expForm.title}
              onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
              placeholder="e.g. Vercel Pro, Meta Ads, Domain Renewal"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Amount (₹) *</label>
              <input
                type="number"
                required
                min="1"
                value={expForm.amount}
                onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Date</label>
              <input
                type="date"
                required
                value={expForm.expense_date}
                onChange={(e) => setExpForm({ ...expForm, expense_date: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Category</label>
              <select
                value={expForm.category}
                onChange={(e) =>
                  setExpForm({ ...expForm, category: e.target.value as ExpenseCategory })
                }
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                {EXPENSE_CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Client (Optional)</label>
              <select
                value={expForm.client_id}
                onChange={(e) => setExpForm({ ...expForm, client_id: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                <option value="">General Business Expense</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.business_name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setExpOpen(false)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-rose-600 hover:bg-rose-500 px-5 py-2 text-xs font-semibold text-white"
            >
              Save Expense
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
