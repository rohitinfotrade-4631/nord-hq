'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Phone,
  Mail,
  MapPin,
  Globe,
  Edit3,
  Trash2,
  Eye,
  MessageCircle,
  Upload,
  FileText,
  Download,
  IndianRupee,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDate, formatDateTime, formatINR, formatBytes } from '@/lib/format';
import { ModalDialog } from '@/components/ModalDialog';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import type {
  Client,
  ClientCommunication,
  ClientStatus,
  CommunicationChannel,
  DocumentRecord,
  Expense,
  Payment,
  PaymentStatus,
} from '@/lib/types';

const SERVICE_OPTIONS = [
  'Website Development',
  'Social Media Management',
  'Local SEO',
  'Reel Editing',
  'AI Automation',
  'Branding',
  'Consulting',
];

const CLIENT_STATUSES: ClientStatus[] = [
  'Lead',
  'Contacted',
  'Interested',
  'Active',
  'Completed',
  'Inactive',
];

const PAYMENT_STATUSES: PaymentStatus[] = ['Unpaid', 'Partial', 'Paid', 'Overdue'];

const COMM_CHANNELS: CommunicationChannel[] = [
  'WhatsApp Call',
  'WhatsApp Chat',
  'Phone Call',
  'Meeting',
  'Email',
  'Other',
];

const EMPTY_FORM = {
  business_name: '',
  contact_name: '',
  phone: '',
  whatsapp: '',
  email: '',
  location: '',
  website: '',
  services: [] as string[],
  deal_amount: '',
  payment_status: 'Unpaid' as PaymentStatus,
  joining_date: '',
  deadline: '',
  status: 'Lead' as ClientStatus,
  notes: '',
};

export default function ClientsPage() {
  const [clients, setClients] = useState<Client[]>([]);
  const [payments, setPayments] = useState<Payment[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('ALL');
  const [paymentFilter, setPaymentFilter] = useState<string>('ALL');

  // Create / Edit modal
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  // Detail Profile modal
  const [selectedClient, setSelectedClient] = useState<Client | null>(null);
  const [detailTab, setDetailTab] = useState<'overview' | 'ledger' | 'comms' | 'docs'>('overview');
  const [comms, setComms] = useState<ClientCommunication[]>([]);
  const [clientDocs, setClientDocs] = useState<DocumentRecord[]>([]);
  const [commChannel, setCommChannel] = useState<CommunicationChannel>('WhatsApp Call');
  const [commSummary, setCommSummary] = useState('');
  const [privateNotes, setPrivateNotes] = useState('');
  const [uploading, setUploading] = useState(false);

  const loadData = async () => {
    setLoading(true);
    const supabase = createClient();
    const [cRes, pRes, eRes] = await Promise.all([
      supabase.from('clients').select('*').order('created_at', { ascending: false }),
      supabase.from('payments').select('*'),
      supabase.from('expenses').select('*'),
    ]);
    setClients((cRes.data as Client[]) || []);
    setPayments((pRes.data as Payment[]) || []);
    setExpenses((eRes.data as Expense[]) || []);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredClients = useMemo(() => {
    const q = search.toLowerCase().trim();
    return clients.filter((c) => {
      const matchesSearch =
        !q ||
        c.business_name.toLowerCase().includes(q) ||
        c.contact_name.toLowerCase().includes(q) ||
        (c.email || '').toLowerCase().includes(q) ||
        (c.location || '').toLowerCase().includes(q);
      const matchesStatus = statusFilter === 'ALL' || c.status === statusFilter;
      const matchesPayment = paymentFilter === 'ALL' || c.payment_status === paymentFilter;
      return matchesSearch && matchesStatus && matchesPayment;
    });
  }, [clients, search, statusFilter, paymentFilter]);

  const openCreate = () => {
    setEditingId(null);
    setForm(EMPTY_FORM);
    setFormError(null);
    setFormOpen(true);
  };

  const openEdit = (c: Client) => {
    setEditingId(c.id);
    setForm({
      business_name: c.business_name,
      contact_name: c.contact_name,
      phone: c.phone || '',
      whatsapp: c.whatsapp || '',
      email: c.email || '',
      location: c.location || '',
      website: c.website || '',
      services: c.services || [],
      deal_amount: String(c.deal_amount || 0),
      payment_status: c.payment_status,
      joining_date: c.joining_date || '',
      deadline: c.deadline || '',
      status: c.status,
      notes: c.notes || '',
    });
    setFormError(null);
    setFormOpen(true);
  };

  const handleSaveClient = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    if (!form.business_name.trim() || !form.contact_name.trim()) {
      setFormError('Business name and contact person are required.');
      return;
    }

    setSaving(true);
    const supabase = createClient();
    const payload = {
      business_name: form.business_name.trim(),
      contact_name: form.contact_name.trim(),
      phone: form.phone.trim() || null,
      whatsapp: form.whatsapp.trim() || null,
      email: form.email.trim() || null,
      location: form.location.trim() || null,
      website: form.website.trim() || null,
      services: form.services,
      deal_amount: Number(form.deal_amount || 0),
      payment_status: form.payment_status,
      joining_date: form.joining_date || null,
      deadline: form.deadline || null,
      status: form.status,
      notes: form.notes,
    };

    const { error } = editingId
      ? await supabase.from('clients').update(payload).eq('id', editingId)
      : await supabase.from('clients').insert(payload);

    setSaving(false);
    if (error) {
      setFormError(error.message);
      return;
    }
    setFormOpen(false);
    loadData();
  };

  const handleDeleteClient = async (id: string) => {
    if (!confirm('Delete this client? Associated payments & projects will remain unlinked.')) return;
    const supabase = createClient();
    await supabase.from('clients').delete().eq('id', id);
    if (selectedClient?.id === id) setSelectedClient(null);
    loadData();
  };

  const openProfile = async (c: Client) => {
    setSelectedClient(c);
    setPrivateNotes(c.notes || '');
    setDetailTab('overview');
    const supabase = createClient();
    const [cmRes, docRes] = await Promise.all([
      supabase
        .from('client_communications')
        .select('*')
        .eq('client_id', c.id)
        .order('occurred_at', { ascending: false }),
      supabase
        .from('documents')
        .select('*')
        .eq('client_id', c.id)
        .order('created_at', { ascending: false }),
    ]);
    setComms((cmRes.data as ClientCommunication[]) || []);
    setClientDocs((docRes.data as DocumentRecord[]) || []);
  };

  const savePrivateNotes = async () => {
    if (!selectedClient) return;
    const supabase = createClient();
    await supabase.from('clients').update({ notes: privateNotes }).eq('id', selectedClient.id);
    setSelectedClient({ ...selectedClient, notes: privateNotes });
    loadData();
  };

  const addCommunication = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedClient || !commSummary.trim()) return;
    const supabase = createClient();
    const { data } = await supabase
      .from('client_communications')
      .insert({
        client_id: selectedClient.id,
        channel: commChannel,
        summary: commSummary.trim(),
        occurred_at: new Date().toISOString(),
      })
      .select()
      .single();
    if (data) {
      setComms([data as ClientCommunication, ...comms]);
      setCommSummary('');
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedClient) return;
    setUploading(true);
    const supabase = createClient();
    const path = `clients/${selectedClient.id}/${Date.now()}-${file.name}`;
    const { error: upErr } = await supabase.storage.from('nbl-files').upload(path, file);
    if (!upErr) {
      const { data: signed } = await supabase.storage
        .from('nbl-files')
        .createSignedUrl(path, 60 * 60 * 24 * 365);
      const { data: docRow } = await supabase
        .from('documents')
        .insert({
          name: file.name,
          file_path: path,
          file_url: signed?.signedUrl || path,
          file_size: file.size,
          mime_type: file.type,
          client_id: selectedClient.id,
        })
        .select()
        .single();
      if (docRow) setClientDocs([docRow as DocumentRecord, ...clientDocs]);
    }
    setUploading(false);
    e.target.value = '';
  };

  const toggleService = (svc: string) => {
    setForm((prev) => ({
      ...prev,
      services: prev.services.includes(svc)
        ? prev.services.filter((s) => s !== svc)
        : [...prev.services, svc],
    }));
  };

  const selectedLedger = useMemo(() => {
    if (!selectedClient) return null;
    const cp = payments.filter((p) => p.client_id === selectedClient.id);
    const ce = expenses.filter((e) => e.client_id === selectedClient.id);
    const received = cp.reduce((s, p) => s + Number(p.amount), 0);
    const expTotal = ce.reduce((s, e) => s + Number(e.amount), 0);
    const deal = Number(selectedClient.deal_amount || 0);
    return {
      received,
      remaining: Math.max(0, deal - received),
      expTotal,
      profit: deal - expTotal,
      cp,
    };
  }, [selectedClient, payments, expenses]);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Clients CRM</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Manage client profiles, deals, documents, private notes & communication logs.
          </p>
        </div>
        <button
          type="button"
          onClick={openCreate}
          className="inline-flex items-center gap-2 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2.5 text-xs font-semibold text-white shadow-md shadow-indigo-500/20 hover:opacity-95 transition-opacity"
        >
          <Plus className="h-4 w-4" />
          Add New Client
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-col md:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by business, contact, email, or city..."
            className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-10 pr-4 py-2.5 text-sm focus:border-indigo-500 focus:outline-none"
          />
        </div>
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm"
        >
          <option value="ALL">All Statuses</option>
          {CLIENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm"
        >
          <option value="ALL">All Payment States</option>
          {PAYMENT_STATUSES.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </div>

      {/* Clients Table */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-white dark:bg-zinc-900/60 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950/50 text-xs font-semibold text-zinc-500 dark:text-zinc-400">
              <tr>
                <th className="px-5 py-3.5">Client / Business</th>
                <th className="px-5 py-3.5">Contact</th>
                <th className="px-5 py-3.5">Services</th>
                <th className="px-5 py-3.5">Deal</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Updated By</th>
                <th className="px-5 py-3.5">Deadline</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800/70">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-xs text-zinc-500">
                    Loading clients...
                  </td>
                </tr>
              ) : filteredClients.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-5 py-12 text-center text-xs text-zinc-500">
                    No clients match your filter. Click &ldquo;Add New Client&rdquo; to create one.
                  </td>
                </tr>
              ) : (
                filteredClients.map((c) => (
                  <tr
                    key={c.id}
                    className="hover:bg-zinc-50/80 dark:hover:bg-zinc-800/30 transition-colors"
                  >
                    <td className="px-5 py-4">
                      <p className="font-semibold text-zinc-950 dark:text-white">
                        {c.business_name}
                      </p>
                      <p className="text-xs text-zinc-500 dark:text-zinc-400">
                        {c.location || 'Remote'}
                      </p>
                    </td>
                    <td className="px-5 py-4">
                      <p className="text-xs font-medium">{c.contact_name}</p>
                      <p className="text-[11px] text-zinc-500">{c.phone || c.email || '—'}</p>
                    </td>
                    <td className="px-5 py-4">
                      <div className="flex flex-wrap gap-1 max-w-[220px]">
                        {(c.services || []).slice(0, 2).map((s) => (
                          <span
                            key={s}
                            className="rounded-md bg-indigo-500/10 px-2 py-0.5 text-[10px] font-medium text-indigo-600 dark:text-indigo-400"
                          >
                            {s}
                          </span>
                        ))}
                        {(c.services || []).length > 2 && (
                          <span className="text-[10px] text-zinc-500">
                            +{c.services.length - 2}
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="px-5 py-4">
                      <p className="font-semibold">{formatINR(c.deal_amount)}</p>
                      <span
                        className={`inline-block mt-0.5 text-[10px] font-semibold ${
                          c.payment_status === 'Paid'
                            ? 'text-emerald-600 dark:text-emerald-400'
                            : c.payment_status === 'Partial'
                            ? 'text-amber-600 dark:text-amber-400'
                            : 'text-rose-600 dark:text-rose-400'
                        }`}
                      >
                        {c.payment_status}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <span className="inline-flex rounded-full border border-zinc-200 dark:border-zinc-700 px-2.5 py-0.5 text-xs font-medium">
                        {c.status}
                      </span>
                    </td>
                    <td className="px-5 py-4">
                      <UserAvatarBadge name={c.updated_by_name || c.created_by_name} />
                    </td>
                    <td className="px-5 py-4 text-xs text-zinc-500">
                      {formatDate(c.deadline)}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <div className="inline-flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openProfile(c)}
                          className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-indigo-600 dark:hover:bg-zinc-800"
                          title="View Profile"
                        >
                          <Eye className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => openEdit(c)}
                          className="rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 hover:text-zinc-900 dark:hover:bg-zinc-800 dark:hover:text-white"
                          title="Edit"
                        >
                          <Edit3 className="h-4 w-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteClient(c.id)}
                          className="rounded-lg p-1.5 text-zinc-500 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950/30"
                          title="Delete"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Client Modal */}
      <ModalDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Client Profile' : 'Add New Client'}
        subtitle="NORDHQ CRM Record"
        maxWidth="2xl"
      >
        <form onSubmit={handleSaveClient} className="space-y-4">
          {formError && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-500">
              {formError}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Business Name *</label>
              <input
                type="text"
                required
                value={form.business_name}
                onChange={(e) => setForm({ ...form, business_name: e.target.value })}
                placeholder="ABC Dental Clinic"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Contact Person *</label>
              <input
                type="text"
                required
                value={form.contact_name}
                onChange={(e) => setForm({ ...form, contact_name: e.target.value })}
                placeholder="Dr. Aarav Sharma"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Phone Number</label>
              <input
                type="tel"
                value={form.phone}
                onChange={(e) => setForm({ ...form, phone: e.target.value })}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">WhatsApp Number</label>
              <input
                type="tel"
                value={form.whatsapp}
                onChange={(e) => setForm({ ...form, whatsapp: e.target.value })}
                placeholder="+91 98765 43210"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Email Address</label>
              <input
                type="email"
                value={form.email}
                onChange={(e) => setForm({ ...form, email: e.target.value })}
                placeholder="contact@client.com"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Business Location</label>
              <input
                type="text"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
                placeholder="Bengaluru, IN"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Website Link</label>
              <input
                type="url"
                value={form.website}
                onChange={(e) => setForm({ ...form, website: e.target.value })}
                placeholder="https://example.com"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Deal Amount (₹)</label>
              <input
                type="number"
                min="0"
                step="1"
                value={form.deal_amount}
                onChange={(e) => setForm({ ...form, deal_amount: e.target.value })}
                placeholder="25000"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Client Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ClientStatus })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                {CLIENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Payment Status</label>
              <select
                value={form.payment_status}
                onChange={(e) =>
                  setForm({ ...form, payment_status: e.target.value as PaymentStatus })
                }
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                {PAYMENT_STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Joining Date</label>
              <input
                type="date"
                value={form.joining_date}
                onChange={(e) => setForm({ ...form, joining_date: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Project Deadline</label>
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1.5">Services Purchased</label>
            <div className="flex flex-wrap gap-2">
              {SERVICE_OPTIONS.map((svc) => {
                const selected = form.services.includes(svc);
                return (
                  <button
                    key={svc}
                    type="button"
                    onClick={() => toggleService(svc)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium border transition-colors ${
                      selected
                        ? 'border-indigo-500 bg-indigo-500/15 text-indigo-600 dark:text-indigo-400'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-600 dark:text-zinc-400'
                    }`}
                  >
                    {svc}
                  </button>
                );
              })}
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Private Client Notes</label>
            <textarea
              rows={3}
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
              placeholder="Internal notes, preferences, credentials context..."
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
            />
          </div>

          {formError && (
            <div className="rounded-xl bg-red-500/10 border border-red-500/30 p-3 text-xs text-red-400">
              {formError}
            </div>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 px-5 py-2 text-xs font-semibold text-white disabled:opacity-50"
            >
              {saving ? 'Saving...' : editingId ? 'Save Changes' : 'Create Client'}
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Client Profile Detail Modal */}
      <ModalDialog
        open={Boolean(selectedClient)}
        onClose={() => setSelectedClient(null)}
        title={selectedClient?.business_name || 'Client Profile'}
        subtitle={
          selectedClient
            ? `${selectedClient.contact_name} • ${selectedClient.status}`
            : undefined
        }
        maxWidth="2xl"
      >
        {selectedClient && (
          <div className="space-y-5">
            {/* Tabs */}
            <div className="flex flex-wrap gap-1.5 border-b border-zinc-200 dark:border-zinc-800 pb-3">
              {[
                { id: 'overview', label: 'Profile & Notes' },
                { id: 'ledger', label: 'Financial Summary' },
                { id: 'comms', label: `Comm Log (${comms.length})` },
                { id: 'docs', label: `Documents (${clientDocs.length})` },
              ].map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setDetailTab(t.id as typeof detailTab)}
                  className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                    detailTab === t.id
                      ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                      : 'text-zinc-600 dark:text-zinc-400 hover:bg-zinc-100 dark:hover:bg-zinc-800'
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            {detailTab === 'overview' && (
              <div className="space-y-4">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
                    <Phone className="h-3.5 w-3.5 text-indigo-500" />
                    Phone: {selectedClient.phone || '—'}
                  </div>
                  <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
                    <MessageCircle className="h-3.5 w-3.5 text-emerald-500" />
                    WhatsApp: {selectedClient.whatsapp || '—'}
                  </div>
                  <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
                    <Mail className="h-3.5 w-3.5 text-indigo-500" />
                    Email: {selectedClient.email || '—'}
                  </div>
                  <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300">
                    <MapPin className="h-3.5 w-3.5 text-indigo-500" />
                    Location: {selectedClient.location || '—'}
                  </div>
                  <div className="flex items-center gap-2 text-zinc-600 dark:text-zinc-300 sm:col-span-2">
                    <Globe className="h-3.5 w-3.5 text-indigo-500" />
                    Website:{' '}
                    {selectedClient.website ? (
                      <a
                        href={selectedClient.website}
                        target="_blank"
                        rel="noreferrer"
                        className="text-indigo-500 hover:underline"
                      >
                        {selectedClient.website}
                      </a>
                    ) : (
                      '—'
                    )}
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold mb-1.5">Private Notes</label>
                  <textarea
                    rows={4}
                    value={privateNotes}
                    onChange={(e) => setPrivateNotes(e.target.value)}
                    className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 p-3 text-xs"
                  />
                  <button
                    type="button"
                    onClick={savePrivateNotes}
                    className="mt-2 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-3 py-1.5 text-xs font-semibold"
                  >
                    Save Notes
                  </button>
                </div>
              </div>
            )}

            {detailTab === 'ledger' && selectedLedger && (
              <div className="space-y-4">
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
                    <p className="text-[11px] text-zinc-500">Deal Value</p>
                    <p className="text-base font-bold mt-1">
                      {formatINR(selectedClient.deal_amount)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
                    <p className="text-[11px] text-zinc-500">Received</p>
                    <p className="text-base font-bold text-emerald-500 mt-1">
                      {formatINR(selectedLedger.received)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
                    <p className="text-[11px] text-zinc-500">Remaining</p>
                    <p className="text-base font-bold text-amber-500 mt-1">
                      {formatINR(selectedLedger.remaining)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3">
                    <p className="text-[11px] text-zinc-500">Net Profit</p>
                    <p className="text-base font-bold text-indigo-500 mt-1">
                      {formatINR(selectedLedger.profit)}
                    </p>
                  </div>
                </div>
                <p className="text-xs text-zinc-500 flex items-center gap-1.5">
                  <IndianRupee className="h-3.5 w-3.5" />
                  Client Expenses: {formatINR(selectedLedger.expTotal)} • Payments:{' '}
                  {selectedLedger.cp.length}. Manage full invoices in Client Ledgers.
                </p>
              </div>
            )}

            {detailTab === 'comms' && (
              <div className="space-y-4">
                <form onSubmit={addCommunication} className="space-y-2.5">
                  <div className="flex gap-2">
                    <select
                      value={commChannel}
                      onChange={(e) => setCommChannel(e.target.value as CommunicationChannel)}
                      className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-xs"
                    >
                      {COMM_CHANNELS.map((ch) => (
                        <option key={ch} value={ch}>
                          {ch}
                        </option>
                      ))}
                    </select>
                    <input
                      type="text"
                      required
                      value={commSummary}
                      onChange={(e) => setCommSummary(e.target.value)}
                      placeholder="Log WhatsApp call, meeting notes, or conversation..."
                      className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-xs"
                    />
                    <button
                      type="submit"
                      className="rounded-xl bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
                    >
                      Log
                    </button>
                  </div>
                  <p className="text-[11px] text-zinc-500">
                    Manual communication log (does not send external WhatsApp messages).
                  </p>
                </form>

                <div className="space-y-2 max-h-60 overflow-y-auto">
                  {comms.map((cm) => (
                    <div
                      key={cm.id}
                      className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 text-xs"
                    >
                      <div className="flex items-center justify-between text-[11px] text-zinc-500">
                        <span className="font-semibold text-indigo-500">{cm.channel}</span>
                        <span>{formatDateTime(cm.occurred_at)}</span>
                      </div>
                      <p className="mt-1 text-zinc-800 dark:text-zinc-200">{cm.summary}</p>
                    </div>
                  ))}
                  {comms.length === 0 && (
                    <p className="text-xs text-zinc-500 text-center py-4">
                      No communications logged yet.
                    </p>
                  )}
                </div>
              </div>
            )}

            {detailTab === 'docs' && (
              <div className="space-y-4">
                <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 p-4 text-xs font-medium cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900">
                  <Upload className="h-4 w-4 text-indigo-500" />
                  <span>{uploading ? 'Uploading to Supabase Storage...' : 'Upload Client Document'}</span>
                  <input type="file" onChange={handleFileUpload} className="hidden" />
                </label>

                <div className="space-y-2">
                  {clientDocs.map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 text-xs"
                    >
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText className="h-4 w-4 text-indigo-500 shrink-0" />
                        <div className="min-w-0">
                          <p className="font-medium truncate">{d.name}</p>
                          <p className="text-[10px] text-zinc-500">{formatBytes(d.file_size)}</p>
                        </div>
                      </div>
                      <a
                        href={d.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 rounded-lg bg-zinc-100 dark:bg-zinc-800 px-2.5 py-1 text-[11px] font-medium"
                      >
                        <Download className="h-3 w-3" />
                        Open
                      </a>
                    </div>
                  ))}
                  {clientDocs.length === 0 && (
                    <p className="text-xs text-zinc-500 text-center py-4">
                      No documents uploaded for this client.
                    </p>
                  )}
                </div>
              </div>
            )}
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
