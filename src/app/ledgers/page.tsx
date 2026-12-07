'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Download,
  IndianRupee,
  Wallet,
  TrendingUp,
  AlertCircle,
  Receipt,
  Search,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDate, formatINR, generatePaymentReceiptPDF } from '@/lib/format';
import { ModalDialog } from '@/components/ModalDialog';
import type {
  Client,
  ClientLedgerSummary,
  Expense,
  ExpenseCategory,
  IncomeCategory,
  Payment,
  PaymentMethod,
} from '@/lib/types';

const PAYMENT_METHODS: PaymentMethod[] = ['UPI', 'Bank Transfer', 'Cash', 'Other'];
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

export default function ClientLedgersPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);

  // Payment modal
  const [payOpen, setPayOpen] = useState(false);
  const [payForm, setPayForm] = useState({
    amount: '',
    payment_date: '',
    payment_method: 'UPI' as PaymentMethod,
    category: 'Client Payment' as IncomeCategory,
    is_advance: false,
    invoice_number: '',
    notes: '',
  });

  // Client Expense modal
  const [expOpen, setExpOpen] = useState(false);
  const [expForm, setExpForm] = useState({
    title: '',
    amount: '',
    expense_date: '',
    category: 'Hosting' as ExpenseCategory,
    notes: '',
  });

  const loadData = async () => {
    setLoading(true);
    const supabase = createClient();
    const [cRes, pRes, eRes] = await Promise.all([
      supabase.from('clients').select('*').order('business_name', { ascending: true }),
      supabase.from('payments').select('*').order('payment_date', { ascending: false }),
      supabase.from('expenses').select('*').order('expense_date', { ascending: false }),
    ]);
    const cList = (cRes.data as Client[]) || [];
    setClients(cList);
    setPayments((pRes.data as Payment[]) || []);
    setExpenses((eRes.data as Expense[]) || []);
    if (!selectedId && cList.length > 0) {
      setSelectedId(cList[0].id);
    }
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ledgers: ClientLedgerSummary[] = useMemo(() => {
    return clients.map((client) => {
      const cp = payments.filter((p) => p.client_id === client.id);
      const ce = expenses.filter((e) => e.client_id === client.id);
      const totalDeal = Number(client.deal_amount || 0);
      const advancePaid = cp
        .filter((p) => p.is_advance)
        .reduce((s, p) => s + Number(p.amount), 0);
      const totalReceived = cp.reduce((s, p) => s + Number(p.amount), 0);
      const remainingBalance = Math.max(0, totalDeal - totalReceived);
      const clientExpenses = ce.reduce((s, e) => s + Number(e.amount), 0);
      const netProfit = totalDeal - clientExpenses;

      return {
        client,
        totalDeal,
        advancePaid,
        totalReceived,
        remainingBalance,
        clientExpenses,
        netProfit,
        payments: cp,
        expenses: ce,
      };
    });
  }, [clients, payments, expenses]);

  const filteredLedgers = useMemo(() => {
    const q = search.toLowerCase().trim();
    if (!q) return ledgers;
    return ledgers.filter(
      (l) =>
        l.client.business_name.toLowerCase().includes(q) ||
        l.client.contact_name.toLowerCase().includes(q)
    );
  }, [ledgers, search]);

  const activeLedger = useMemo(
    () => ledgers.find((l) => l.client.id === selectedId) || null,
    [ledgers, selectedId]
  );

  const handleRecordPayment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLedger || !payForm.amount) return;
    const supabase = createClient();
    const amount = Number(payForm.amount);
    const invNum =
      payForm.invoice_number.trim() ||
      `NBL-${new Date().getFullYear()}-${String(payments.length + 1).padStart(3, '0')}`;

    await supabase.from('payments').insert({
      client_id: activeLedger.client.id,
      amount,
      payment_date: payForm.payment_date,
      payment_method: payForm.payment_method,
      category: payForm.category,
      is_advance: payForm.is_advance,
      invoice_number: invNum,
      notes: payForm.notes.trim(),
    });

    // Auto-update client payment_status
    const newTotal = activeLedger.totalReceived + amount;
    const nextStatus =
      newTotal >= activeLedger.totalDeal
        ? 'Paid'
        : newTotal > 0
        ? 'Partial'
        : 'Unpaid';
    await supabase
      .from('clients')
      .update({ payment_status: nextStatus })
      .eq('id', activeLedger.client.id);

    setPayOpen(false);
    setPayForm({
      amount: '',
      payment_date: '',
      payment_method: 'UPI',
      category: 'Client Payment',
      is_advance: false,
      invoice_number: '',
      notes: '',
    });
    loadData();
  };

  const handleRecordExpense = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeLedger || !expForm.title.trim() || !expForm.amount) return;
    const supabase = createClient();
    await supabase.from('expenses').insert({
      client_id: activeLedger.client.id,
      title: expForm.title.trim(),
      amount: Number(expForm.amount),
      expense_date: expForm.expense_date,
      category: expForm.category,
      notes: expForm.notes.trim(),
    });
    setExpOpen(false);
    setExpForm({
      title: '',
      amount: '',
      expense_date: '',
      category: 'Hosting',
      notes: '',
    });
    loadData();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Client Ledgers</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Dedicated financial accounts per client: deal value, advances, milestones, expenses & PDF receipts.
        </p>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Left: Client Account List */}
        <div className="lg:col-span-4 space-y-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Find client ledger..."
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-10 pr-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
            />
          </div>

          <div className="space-y-2 max-h-[68vh] overflow-y-auto pr-1">
            {loading ? (
              <p className="text-xs text-zinc-500 py-8 text-center">Loading ledgers...</p>
            ) : filteredLedgers.length === 0 ? (
              <p className="text-xs text-zinc-500 py-8 text-center">No clients found.</p>
            ) : (
              filteredLedgers.map((l) => {
                const isSelected = l.client.id === selectedId;
                return (
                  <button
                    key={l.client.id}
                    type="button"
                    onClick={() => setSelectedId(l.client.id)}
                    className={`w-full text-left rounded-2xl border p-4 transition-all ${
                      isSelected
                        ? 'border-indigo-500 bg-indigo-500/5 dark:bg-indigo-500/10 shadow-xs'
                        : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 hover:border-zinc-300 dark:hover:border-zinc-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="font-semibold text-sm truncate">{l.client.business_name}</p>
                        <p className="text-xs text-zinc-500 truncate">{l.client.contact_name}</p>
                      </div>
                      <span
                        className={`shrink-0 rounded-lg px-2 py-0.5 text-[10px] font-semibold ${
                          l.remainingBalance === 0 && l.totalDeal > 0
                            ? 'bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                            : 'bg-amber-500/15 text-amber-600 dark:text-amber-400'
                        }`}
                      >
                        {l.remainingBalance === 0 && l.totalDeal > 0
                          ? 'Settled'
                          : `Due ${formatINR(l.remainingBalance)}`}
                      </span>
                    </div>
                    <div className="mt-3 flex items-center justify-between text-xs text-zinc-500">
                      <span>Deal: {formatINR(l.totalDeal)}</span>
                      <span className="font-medium text-emerald-600 dark:text-emerald-400">
                        Rec: {formatINR(l.totalReceived)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Active Client Ledger */}
        <div className="lg:col-span-8">
          {!activeLedger ? (
            <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-12 text-center text-sm text-zinc-500">
              Select a client to inspect their financial ledger.
            </div>
          ) : (
            <div className="space-y-6">
              {/* Ledger Header Card */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-6 space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-bold">{activeLedger.client.business_name}</h2>
                    <p className="text-xs text-zinc-500">
                      Account Holder: {activeLedger.client.contact_name} • Status:{' '}
                      {activeLedger.client.payment_status}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button
                      type="button"
                      onClick={() => setExpOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-700 px-3.5 py-2 text-xs font-medium hover:bg-zinc-50 dark:hover:bg-zinc-800"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Add Client Expense
                    </button>
                    <button
                      type="button"
                      onClick={() => setPayOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      Record Payment
                    </button>
                  </div>
                </div>

                {/* 5 Key Ledger Figures */}
                <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
                  <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 p-3.5 border border-zinc-200/70 dark:border-zinc-800">
                    <p className="text-[11px] text-zinc-500 flex items-center gap-1">
                      <IndianRupee className="h-3 w-3" /> Total Deal
                    </p>
                    <p className="mt-1 text-lg font-bold">{formatINR(activeLedger.totalDeal)}</p>
                  </div>
                  <div className="rounded-xl bg-zinc-50 dark:bg-zinc-950 p-3.5 border border-zinc-200/70 dark:border-zinc-800">
                    <p className="text-[11px] text-zinc-500">Advance Paid</p>
                    <p className="mt-1 text-lg font-bold">{formatINR(activeLedger.advancePaid)}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-500/5 p-3.5 border border-emerald-500/20">
                    <p className="text-[11px] text-emerald-600 dark:text-emerald-400 flex items-center gap-1">
                      <Wallet className="h-3 w-3" /> Received
                    </p>
                    <p className="mt-1 text-lg font-bold text-emerald-600 dark:text-emerald-400">
                      {formatINR(activeLedger.totalReceived)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-amber-500/5 p-3.5 border border-amber-500/20">
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 flex items-center gap-1">
                      <AlertCircle className="h-3 w-3" /> Remaining
                    </p>
                    <p className="mt-1 text-lg font-bold text-amber-600 dark:text-amber-400">
                      {formatINR(activeLedger.remainingBalance)}
                    </p>
                  </div>
                  <div className="rounded-xl bg-indigo-500/5 p-3.5 border border-indigo-500/20 col-span-2 sm:col-span-1">
                    <p className="text-[11px] text-indigo-600 dark:text-indigo-400 flex items-center gap-1">
                      <TrendingUp className="h-3 w-3" /> Net Profit
                    </p>
                    <p className="mt-1 text-lg font-bold text-indigo-600 dark:text-indigo-400">
                      {formatINR(activeLedger.netProfit)}
                    </p>
                  </div>
                </div>
              </div>

              {/* Payment History */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
                  <h3 className="text-sm font-semibold flex items-center gap-2">
                    <Receipt className="h-4 w-4 text-indigo-500" />
                    Payment History ({activeLedger.payments.length})
                  </h3>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-zinc-50 dark:bg-zinc-950/60 text-zinc-500">
                      <tr>
                        <th className="px-5 py-3">Date</th>
                        <th className="px-5 py-3">Invoice #</th>
                        <th className="px-5 py-3">Method</th>
                        <th className="px-5 py-3">Type</th>
                        <th className="px-5 py-3">Amount</th>
                        <th className="px-5 py-3 text-right">PDF Receipt</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                      {activeLedger.payments.map((p) => (
                        <tr key={p.id}>
                          <td className="px-5 py-3">{formatDate(p.payment_date)}</td>
                          <td className="px-5 py-3 font-mono">{p.invoice_number || '—'}</td>
                          <td className="px-5 py-3">{p.payment_method}</td>
                          <td className="px-5 py-3">
                            {p.is_advance ? (
                              <span className="rounded-md bg-indigo-500/10 text-indigo-500 px-2 py-0.5 font-medium">
                                Advance
                              </span>
                            ) : (
                              'Milestone'
                            )}
                          </td>
                          <td className="px-5 py-3 font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatINR(p.amount)}
                          </td>
                          <td className="px-5 py-3 text-right">
                            <button
                              type="button"
                              onClick={() =>
                                generatePaymentReceiptPDF({
                                  payment: p,
                                  client: activeLedger.client,
                                  totalReceived: activeLedger.totalReceived,
                                  remainingBalance: activeLedger.remainingBalance,
                                })
                              }
                              className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-700 px-2.5 py-1 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                            >
                              <Download className="h-3 w-3" />
                              PDF
                            </button>
                          </td>
                        </tr>
                      ))}
                      {activeLedger.payments.length === 0 && (
                        <tr>
                          <td colSpan={6} className="px-5 py-8 text-center text-zinc-500">
                            No payments recorded for this client yet.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              {/* Client Expenses */}
              <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden">
                <div className="flex items-center justify-between px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
                  <h3 className="text-sm font-semibold">
                    Associated Project Expenses ({formatINR(activeLedger.clientExpenses)})
                  </h3>
                </div>
                <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
                  {activeLedger.expenses.map((ex) => (
                    <div key={ex.id} className="flex items-center justify-between px-5 py-3 text-xs">
                      <div>
                        <p className="font-medium">{ex.title}</p>
                        <p className="text-[11px] text-zinc-500">
                          {ex.category} • {formatDate(ex.expense_date)}
                        </p>
                      </div>
                      <span className="font-semibold text-rose-500">
                        -{formatINR(ex.amount)}
                      </span>
                    </div>
                  ))}
                  {activeLedger.expenses.length === 0 && (
                    <p className="px-5 py-6 text-center text-xs text-zinc-500">
                      No expenses linked to this client.
                    </p>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Record Payment Modal */}
      <ModalDialog
        open={payOpen}
        onClose={() => setPayOpen(false)}
        title="Record Client Payment"
        subtitle={activeLedger?.client.business_name}
      >
        <form onSubmit={handleRecordPayment} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Amount (₹) *</label>
              <input
                type="number"
                required
                min="1"
                value={payForm.amount}
                onChange={(e) => setPayForm({ ...payForm, amount: e.target.value })}
                placeholder="10000"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Payment Date</label>
              <input
                type="date"
                required
                value={payForm.payment_date}
                onChange={(e) => setPayForm({ ...payForm, payment_date: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Payment Method</label>
              <select
                value={payForm.payment_method}
                onChange={(e) =>
                  setPayForm({ ...payForm, payment_method: e.target.value as PaymentMethod })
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
            <div>
              <label className="block text-xs font-medium mb-1">Income Category</label>
              <select
                value={payForm.category}
                onChange={(e) =>
                  setPayForm({ ...payForm, category: e.target.value as IncomeCategory })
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
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Invoice Number (optional)</label>
            <input
              type="text"
              value={payForm.invoice_number}
              onChange={(e) => setPayForm({ ...payForm, invoice_number: e.target.value })}
              placeholder="Auto-generated if blank"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={payForm.is_advance}
              onChange={(e) => setPayForm({ ...payForm, is_advance: e.target.checked })}
              className="rounded border-zinc-300"
            />
            Mark as Advance Payment
          </label>
          <div>
            <label className="block text-xs font-medium mb-1">Notes</label>
            <input
              type="text"
              value={payForm.notes}
              onChange={(e) => setPayForm({ ...payForm, notes: e.target.value })}
              placeholder="UPI ref or milestone description"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setPayOpen(false)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white"
            >
              Save Payment
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Record Client Expense Modal */}
      <ModalDialog
        open={expOpen}
        onClose={() => setExpOpen(false)}
        title="Add Client Expense"
        subtitle={activeLedger?.client.business_name}
      >
        <form onSubmit={handleRecordExpense} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Expense Title *</label>
            <input
              type="text"
              required
              value={expForm.title}
              onChange={(e) => setExpForm({ ...expForm, title: e.target.value })}
              placeholder="Cloud hosting / Domain / Freelancer"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Amount (₹) *</label>
              <input
                type="number"
                required
                min="1"
                value={expForm.amount}
                onChange={(e) => setExpForm({ ...expForm, amount: e.target.value })}
                placeholder="3000"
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
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white"
            >
              Save Expense
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
