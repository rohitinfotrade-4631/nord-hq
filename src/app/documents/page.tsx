'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { Upload, Search, FileText, Download, Trash2 } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatBytes, formatDate } from '@/lib/format';
import type { Client, DocumentRecord, Project } from '@/lib/types';

export default function DocumentsPage() {
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [search, setSearch] = useState('');
  const [selectedClient, setSelectedClient] = useState('');
  const [uploadClient, setUploadClient] = useState('');
  const [uploadProject, setUploadProject] = useState('');
  const [uploading, setUploading] = useState(false);

  const loadData = async () => {
    const supabase = createClient();
    const [dRes, cRes, pRes] = await Promise.all([
      supabase.from('documents').select('*').order('created_at', { ascending: false }),
      supabase.from('clients').select('*').order('business_name', { ascending: true }),
      supabase.from('projects').select('*').order('name', { ascending: true }),
    ]);
    setDocs((dRes.data as DocumentRecord[]) || []);
    setClients((cRes.data as Client[]) || []);
    setProjects((pRes.data as Project[]) || []);
  };

  useEffect(() => {
    loadData();
  }, []);

  const clientMap = useMemo(() => {
    const m = new Map<string, string>();
    clients.forEach((c) => m.set(c.id, c.business_name));
    return m;
  }, [clients]);

  const filtered = useMemo(() => {
    const q = search.toLowerCase().trim();
    return docs.filter((d) => {
      const okSearch = !q || d.name.toLowerCase().includes(q);
      const okClient = !selectedClient || d.client_id === selectedClient;
      return okSearch && okClient;
    });
  }, [docs, search, selectedClient]);

  const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    const supabase = createClient();
    const path = `vault/${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from('nbl-files').upload(path, file);
    if (!error) {
      const { data: signed } = await supabase.storage
        .from('nbl-files')
        .createSignedUrl(path, 60 * 60 * 24 * 365);
      await supabase.from('documents').insert({
        name: file.name,
        file_path: path,
        file_url: signed?.signedUrl || path,
        file_size: file.size,
        mime_type: file.type,
        client_id: uploadClient || null,
        project_id: uploadProject || null,
      });
      loadData();
    }
    setUploading(false);
    e.target.value = '';
  };

  const handleDelete = async (doc: DocumentRecord) => {
    if (!confirm(`Delete ${doc.name}?`)) return;
    const supabase = createClient();
    await supabase.storage.from('nbl-files').remove([doc.file_path]);
    await supabase.from('documents').delete().eq('id', doc.id);
    loadData();
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Documents Vault</h1>
        <p className="text-sm text-zinc-500 dark:text-zinc-400">
          Secure private file storage backed by Supabase Storage.
        </p>
      </div>

      {/* Upload Bar */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select
            value={uploadClient}
            onChange={(e) => setUploadClient(e.target.value)}
            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs"
          >
            <option value="">Link to Client (Optional)</option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.business_name}
              </option>
            ))}
          </select>
          <select
            value={uploadProject}
            onChange={(e) => setUploadProject(e.target.value)}
            className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-2 text-xs"
          >
            <option value="">Link to Project (Optional)</option>
            {projects.map((p) => (
              <option key={p.id} value={p.id}>
                {p.name}
              </option>
            ))}
          </select>
          <label className="flex items-center justify-center gap-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white cursor-pointer">
            <Upload className="h-4 w-4" />
            <span>{uploading ? 'Uploading...' : 'Upload Document'}</span>
            <input type="file" onChange={handleUpload} className="hidden" />
          </label>
        </div>
      </div>

      {/* Filter */}
      <div className="flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-400" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search files..."
            className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 pl-10 pr-4 py-2.5 text-sm"
          />
        </div>
        <select
          value={selectedClient}
          onChange={(e) => setSelectedClient(e.target.value)}
          className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 px-3.5 py-2.5 text-sm"
        >
          <option value="">All Clients</option>
          {clients.map((c) => (
            <option key={c.id} value={c.id}>
              {c.business_name}
            </option>
          ))}
        </select>
      </div>

      {/* Table */}
      <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-zinc-50 dark:bg-zinc-950/60 text-zinc-500">
            <tr>
              <th className="px-5 py-3.5">File Name</th>
              <th className="px-5 py-3.5">Client</th>
              <th className="px-5 py-3.5">Size</th>
              <th className="px-5 py-3.5">Uploaded</th>
              <th className="px-5 py-3.5 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
            {filtered.map((d) => (
              <tr key={d.id}>
                <td className="px-5 py-3.5 font-medium flex items-center gap-2">
                  <FileText className="h-4 w-4 text-indigo-500 shrink-0" />
                  <span className="truncate max-w-[260px]">{d.name}</span>
                </td>
                <td className="px-5 py-3.5">
                  {d.client_id ? clientMap.get(d.client_id) || '—' : 'General'}
                </td>
                <td className="px-5 py-3.5">{formatBytes(d.file_size)}</td>
                <td className="px-5 py-3.5">{formatDate(d.created_at)}</td>
                <td className="px-5 py-3.5 text-right space-x-2">
                  <a
                    href={d.file_url}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1 rounded-lg border border-zinc-200 dark:border-zinc-700 px-2.5 py-1 hover:bg-zinc-100 dark:hover:bg-zinc-800"
                  >
                    <Download className="h-3 w-3" />
                    Open
                  </a>
                  <button
                    type="button"
                    onClick={() => handleDelete(d)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="px-5 py-10 text-center text-zinc-500">
                  No documents uploaded yet.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
