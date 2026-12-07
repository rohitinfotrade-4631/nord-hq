'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Trash2,
  Scale,
  CheckCircle2,
  Clock,
  IndianRupee,
  TrendingUp,
  TrendingDown,
  Save,
  Users,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDate, formatINR } from '@/lib/format';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import type {
  Client,
  Expense,
  PartnershipSplit,
  Profile,
  SplitCostItem,
} from '@/lib/types';

interface PartnerInput {
  id: string;
  name: string;
  percent: number;
}

export default function PartnershipSplitPage() {
  const [splits, setSplits] = useState<PartnershipSplit[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [saving, setSaving] = useState(false);

  // Calculator State
  const [selectedClientId, setSelectedClientId] = useState('');
  const [title, setTitle] = useState('Website Project');
  const [grossAmount, setGrossAmount] = useState<string>('15000');
  const [costs, setCosts] = useState<SplitCostItem[]>([
    { id: 'c1', label: 'Domain Purchase', amount: 1000 },
    { id: 'c2', label: 'Hosting', amount: 2000 },
  ]);
  const [partners, setPartners] = useState<PartnerInput[]>([
    { id: 'p1', name: 'Partner 1 (You)', percent: 50 },
    { id: 'p2', name: 'Partner 2', percent: 50 },
  ]);
  const [notes, setNotes] = useState('');

  const loadData = async () => {
    const supabase = createClient();
    const [spRes, cRes, eRes, mRes] = await Promise.all([
      supabase.from('partnership_splits').select('*').order('created_at', { ascending: false }),
      supabase.from('clients').select('*').order('business_name', { ascending: true }),
      supabase.from('expenses').select('*'),
      supabase.from('profiles').select('*'),
    ]);

    setSplits((spRes.data as PartnershipSplit[]) || []);
    setClients((cRes.data as Client[]) || []);
    setExpenses((eRes.data as Expense[]) || []);

    const members = (mRes.data as Profile[]) || [];
    if (members.length >= 2) {
      const equalPct = Math.round((100 / members.length) * 100) / 100;
      setPartners(
        members.map((m, idx) => ({
          id: m.id,
          name: m.full_name,
          percent:
            idx === members.length - 1
              ? Number((100 - equalPct * (members.length - 1)).toFixed(2))
              : equalPct,
        }))
      );
    } else if (members.length === 1) {
      setPartners([
        { id: members[0].id, name: members[0].full_name, percent: 50 },
        { id: 'p2', name: 'Partner 2', percent: 50 },
      ]);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleLoadClient = (clientId: string) => {
    setSelectedClientId(clientId);
    if (!clientId) return;
    const client = clients.find((c) => c.id === clientId);
    if (!client) return;

    setTitle(client.business_name);
    setGrossAmount(String(client.deal_amount || 0));
    const clientExp = expenses.filter((e) => e.client_id === clientId);
    if (clientExp.length > 0) {
      setCosts(
        clientExp.map((e) => ({
          id: e.id,
          label: e.title,
          amount: Number(e.amount || 0),
        }))
      );
    } else {
      setCosts([]);
    }
  };

  const calc = useMemo(() => {
    const gross = Math.max(0, Number(grossAmount || 0));
    const totalCosts = costs.reduce((s, c) => s + Math.max(0, Number(c.amount || 0)), 0);
    const netProfit = gross - totalCosts;
    const totalPercent = partners.reduce((s, p) => s + Number(p.percent || 0), 0);
    const shares = partners.map((p) => ({
      ...p,
      payout: Number(((netProfit * Number(p.percent || 0)) / 100).toFixed(2)),
    }));
    return { gross, totalCosts, netProfit, totalPercent, shares };
  }, [grossAmount, costs, partners]);

  const splitEqually = () => {
    if (partners.length === 0) return;
    const base = Math.floor((100 / partners.length) * 100) / 100;
    const rem = Number((100 - base * (partners.length - 1)).toFixed(2));
    setPartners(
      partners.map((p, idx) => ({
        ...p,
        percent: idx === partners.length - 1 ? rem : base,
      }))
    );
  };

  const handleSaveSplit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setSaving(true);
    const supabase = createClient();
    await supabase.from('partnership_splits').insert({
      client_id: selectedClientId || null,
      title: title.trim(),
      gross_amount: calc.gross,
      costs,
      total_costs: calc.totalCosts,
      net_profit: calc.netProfit,
      partners: calc.shares,
      settled: false,
      notes: notes.trim(),
    });
    setSaving(false);
    setNotes('');
    loadData();
  };

  const toggleSettled = async (sp: PartnershipSplit) => {
    const supabase = createClient();
    await supabase
      .from('partnership_splits')
      .update({ settled: !sp.settled })
      .eq('id', sp.id);
    loadData();
  };

  const deleteSplit = async (id: string) => {
    if (!confirm('Delete this saved partnership split?')) return;
    const supabase = createClient();
    await supabase.from('partnership_splits').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Partnership & Profit Split</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Calculate project revenue minus costs (domain, hosting, tools) and divide net profit transparently between partners.
        </p>
      </div>

      {/* Interactive Calculator */}
      <form
        onSubmit={handleSaveSplit}
        className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-6 space-y-6"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium mb-1">Load from Client (Optional)</label>
            <select
              value={selectedClientId}
              onChange={(e) => handleLoadClient(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm"
            >
              <option value="">Manual Calculation</option>
              {clients.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.business_name} ({formatINR(c.deal_amount)})
                </option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Project / Deal Name *</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g. Client Website Project"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm"
            />
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Total Project Amount (₹) *</label>
            <input
              type="number"
              required
              min="0"
              value={grossAmount}
              onChange={(e) => setGrossAmount(e.target.value)}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-sm font-semibold"
            />
          </div>
        </div>

        {/* Costs & Partners Grid */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          {/* Costs / Deductions */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400">
                Costs & Deductions
              </h2>
              <button
                type="button"
                onClick={() =>
                  setCosts([...costs, { id: crypto.randomUUID(), label: '', amount: 0 }])
                }
                className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-2.5 py-1 text-[11px] font-semibold"
              >
                <Plus className="h-3 w-3" /> Add Cost
              </button>
            </div>

            <div className="space-y-2">
              {costs.map((c) => (
                <div key={c.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={c.label}
                    onChange={(e) =>
                      setCosts(
                        costs.map((x) => (x.id === c.id ? { ...x, label: e.target.value } : x))
                      )
                    }
                    placeholder="Domain, Hosting, Ads..."
                    className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs"
                  />
                  <input
                    type="number"
                    min="0"
                    value={c.amount}
                    onChange={(e) =>
                      setCosts(
                        costs.map((x) =>
                          x.id === c.id ? { ...x, amount: Number(e.target.value) } : x
                        )
                      )
                    }
                    className="w-28 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs font-semibold text-rose-500"
                  />
                  <button
                    type="button"
                    onClick={() => setCosts(costs.filter((x) => x.id !== c.id))}
                    className="p-1.5 text-zinc-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))}
              {costs.length === 0 && (
                <p className="text-xs text-zinc-500 py-3 text-center">No deductions added.</p>
              )}
            </div>
          </div>

          {/* Partner Split % */}
          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/50 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-xs font-semibold uppercase tracking-wider text-zinc-400 flex items-center gap-1.5">
                <Users className="h-3.5 w-3.5 text-violet-400" />
                Partners Division ({calc.totalPercent}%)
              </h2>
              <div className="flex gap-1.5">
                <button
                  type="button"
                  onClick={splitEqually}
                  className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-700 px-2.5 py-1 text-[11px] font-medium"
                >
                  <Scale className="h-3 w-3" /> 50/50 Equal
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPartners([
                      ...partners,
                      { id: crypto.randomUUID(), name: `Partner ${partners.length + 1}`, percent: 0 },
                    ])
                  }
                  className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-2.5 py-1 text-[11px] font-semibold"
                >
                  <Plus className="h-3 w-3" /> Partner
                </button>
              </div>
            </div>

            <div className="space-y-2">
              {calc.shares.map((p) => (
                <div key={p.id} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={p.name}
                    onChange={(e) =>
                      setPartners(
                        partners.map((x) => (x.id === p.id ? { ...x, name: e.target.value } : x))
                      )
                    }
                    className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3 py-1.5 text-xs"
                  />
                  <div className="relative w-20">
                    <input
                      type="number"
                      min="0"
                      max="100"
                      step="0.5"
                      value={p.percent}
                      onChange={(e) =>
                        setPartners(
                          partners.map((x) =>
                            x.id === p.id ? { ...x, percent: Number(e.target.value) } : x
                          )
                        )
                      }
                      className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-2.5 py-1.5 text-xs font-semibold pr-6"
                    />
                    <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-zinc-400">
                      %
                    </span>
                  </div>
                  <span className="w-24 text-right text-xs font-bold text-emerald-500">
                    {formatINR(p.payout)}
                  </span>
                  {partners.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setPartners(partners.filter((x) => x.id !== p.id))}
                      className="p-1.5 text-zinc-400 hover:text-rose-500"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              ))}
            </div>
            {Math.abs(calc.totalPercent - 100) > 0.01 && (
              <p className="text-[11px] text-amber-400">
                Note: Partner percentages currently total {calc.totalPercent}% (recommended: 100%).
              </p>
            )}
          </div>
        </div>

        {/* Live Calculation Summary */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 pt-2">
          <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-4">
            <p className="text-xs text-zinc-500 flex items-center gap-1">
              <IndianRupee className="h-3.5 w-3.5" /> Gross Project Amount
            </p>
            <p className="text-xl font-bold mt-1">{formatINR(calc.gross)}</p>
          </div>
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 p-4">
            <p className="text-xs text-rose-400 flex items-center gap-1">
              <TrendingDown className="h-3.5 w-3.5" /> Total Costs Deducted
            </p>
            <p className="text-xl font-bold text-rose-400 mt-1">-{formatINR(calc.totalCosts)}</p>
          </div>
          <div className="rounded-xl border border-emerald-500/25 bg-emerald-500/10 p-4">
            <p className="text-xs text-emerald-400 flex items-center gap-1">
              <TrendingUp className="h-3.5 w-3.5" /> Net Profit to Divide
            </p>
            <p className="text-xl font-bold text-emerald-400 mt-1">{formatINR(calc.netProfit)}</p>
          </div>
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-zinc-200 dark:border-zinc-800">
          <input
            type="text"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Optional note (e.g. Domain bought on Namecheap, Hosting on Hostinger)..."
            className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2 text-xs"
          />
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-5 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/20"
          >
            <Save className="h-4 w-4" />
            {saving ? 'Saving...' : 'Save Partnership Split'}
          </button>
        </div>
      </form>

      {/* Saved Partnership Splits History */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden">
        <div className="px-5 py-4 border-b border-zinc-200 dark:border-zinc-800">
          <h2 className="text-sm font-semibold">Saved Profit Splits ({splits.length})</h2>
        </div>
        <div className="divide-y divide-zinc-100 dark:divide-zinc-800">
          {splits.map((sp) => (
            <div key={sp.id} className="p-5 space-y-3">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <div className="flex items-center gap-2.5">
                    <p className="text-sm font-bold">{sp.title}</p>
                    <button
                      type="button"
                      onClick={() => toggleSettled(sp)}
                      className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[10px] font-semibold ${
                        sp.settled
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-amber-500/15 text-amber-400'
                      }`}
                    >
                      {sp.settled ? (
                        <>
                          <CheckCircle2 className="h-3 w-3" /> Settled
                        </>
                      ) : (
                        <>
                          <Clock className="h-3 w-3" /> Pending Payout
                        </>
                      )}
                    </button>
                  </div>
                  <p className="text-xs text-zinc-500 mt-0.5">
                    Gross {formatINR(sp.gross_amount)} − Costs {formatINR(sp.total_costs)} ={' '}
                    <strong className="text-emerald-400">Net {formatINR(sp.net_profit)}</strong> •{' '}
                    {formatDate(sp.created_at)}
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <UserAvatarBadge name={sp.updated_by_name || sp.created_by_name} />
                  <button
                    type="button"
                    onClick={() => deleteSplit(sp.id)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                {(sp.partners || []).map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs"
                  >
                    <span className="font-medium">{p.name}</span>{' '}
                    <span className="text-zinc-400">({p.percent}%):</span>{' '}
                    <span className="font-bold text-indigo-400">{formatINR(p.payout)}</span>
                  </div>
                ))}
              </div>
              {sp.notes && <p className="text-xs text-zinc-500">{sp.notes}</p>}
            </div>
          ))}
          {splits.length === 0 && (
            <p className="px-5 py-10 text-center text-xs text-zinc-500">
              No partnership splits saved yet. Use the calculator above and click &ldquo;Save Partnership Split&rdquo;.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
