'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  LayoutGrid,
  List,
  Trash2,
  Edit3,
  CheckCircle2,
  Circle,
  Upload,
  FileText,
  Download,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDate, formatINR } from '@/lib/format';
import { ModalDialog } from '@/components/ModalDialog';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import type { Client, DocumentRecord, Project, ProjectStatus, Subtask } from '@/lib/types';

const STATUSES: ProjectStatus[] = [
  'Not Started',
  'In Progress',
  'Under Review',
  'Completed',
  'On Hold',
];

export default function ProjectsPage() {
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [docs, setDocs] = useState<DocumentRecord[]>([]);
  const [view, setView] = useState<'kanban' | 'list'>('kanban');

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Project | null>(null);
  const [form, setForm] = useState({
    name: '',
    client_id: '',
    description: '',
    assigned_name: '',
    start_date: '',
    deadline: '',
    budget: '',
    status: 'Not Started' as ProjectStatus,
    progress: 0,
    subtasks: [] as Subtask[],
  });
  const [newSubtask, setNewSubtask] = useState('');
  const [activeProject, setActiveProject] = useState<Project | null>(null);
  const [uploading, setUploading] = useState(false);

  const loadData = async () => {
    const supabase = createClient();
    const [pRes, cRes, dRes] = await Promise.all([
      supabase.from('projects').select('*').order('created_at', { ascending: false }),
      supabase.from('clients').select('*').order('business_name', { ascending: true }),
      supabase.from('documents').select('*').not('project_id', 'is', null),
    ]);
    setProjects((pRes.data as Project[]) || []);
    setClients((cRes.data as Client[]) || []);
    setDocs((dRes.data as DocumentRecord[]) || []);
  };

  useEffect(() => {
    loadData();
  }, []);

  const clientMap = useMemo(() => {
    const m = new Map<string, string>();
    clients.forEach((c) => m.set(c.id, c.business_name));
    return m;
  }, [clients]);

  const openCreate = () => {
    setEditing(null);
    setForm({
      name: '',
      client_id: '',
      description: '',
      assigned_name: '',
      start_date: '',
      deadline: '',
      budget: '',
      status: 'Not Started',
      progress: 0,
      subtasks: [],
    });
    setFormOpen(true);
  };

  const openEdit = (p: Project) => {
    setEditing(p);
    setForm({
      name: p.name,
      client_id: p.client_id || '',
      description: p.description || '',
      assigned_name: p.assigned_name || '',
      start_date: p.start_date || '',
      deadline: p.deadline || '',
      budget: String(p.budget || 0),
      status: p.status,
      progress: p.progress || 0,
      subtasks: Array.isArray(p.subtasks) ? p.subtasks : [],
    });
    setFormOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) return;
    const supabase = createClient();

    const completedCount = form.subtasks.filter((s) => s.done).length;
    const computedProgress =
      form.subtasks.length > 0
        ? Math.round((completedCount / form.subtasks.length) * 100)
        : Number(form.progress || 0);

    const payload = {
      name: form.name.trim(),
      client_id: form.client_id || null,
      description: form.description.trim(),
      assigned_name: form.assigned_name.trim(),
      start_date: form.start_date || null,
      deadline: form.deadline || null,
      budget: Number(form.budget || 0),
      status: form.status,
      progress: computedProgress,
      subtasks: form.subtasks,
    };

    if (editing) {
      await supabase.from('projects').update(payload).eq('id', editing.id);
    } else {
      await supabase.from('projects').insert(payload);
    }
    setFormOpen(false);
    loadData();
  };

  const moveStatus = async (project: Project, status: ProjectStatus) => {
    const supabase = createClient();
    const progress = status === 'Completed' ? 100 : project.progress;
    await supabase.from('projects').update({ status, progress }).eq('id', project.id);
    loadData();
  };

  const deleteProject = async (id: string) => {
    if (!confirm('Delete this project?')) return;
    const supabase = createClient();
    await supabase.from('projects').delete().eq('id', id);
    if (activeProject?.id === id) setActiveProject(null);
    loadData();
  };

  const toggleSubtaskLive = async (project: Project, subId: string) => {
    const nextSubs = (project.subtasks || []).map((s) =>
      s.id === subId ? { ...s, done: !s.done } : s
    );
    const doneCount = nextSubs.filter((s) => s.done).length;
    const progress =
      nextSubs.length > 0 ? Math.round((doneCount / nextSubs.length) * 100) : project.progress;
    const supabase = createClient();
    await supabase
      .from('projects')
      .update({ subtasks: nextSubs, progress })
      .eq('id', project.id);
    setActiveProject({ ...project, subtasks: nextSubs, progress });
    loadData();
  };

  const uploadProjectFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeProject) return;
    setUploading(true);
    const supabase = createClient();
    const path = `projects/${activeProject.id}/${Date.now()}-${file.name}`;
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
        project_id: activeProject.id,
        client_id: activeProject.client_id || null,
      });
      loadData();
    }
    setUploading(false);
    e.target.value = '';
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Kanban & list tracking with subtasks, deadlines, budgets & files.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => setView('kanban')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                view === 'kanban'
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                  : 'text-zinc-500'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              Kanban
            </button>
            <button
              type="button"
              onClick={() => setView('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                view === 'list'
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                  : 'text-zinc-500'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              List
            </button>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            New Project
          </button>
        </div>
      </div>

      {view === 'kanban' ? (
        <div className="grid grid-cols-1 md:grid-cols-3 xl:grid-cols-5 gap-4 items-start">
          {STATUSES.map((status) => {
            const colProjects = projects.filter((p) => p.status === status);
            return (
              <div
                key={status}
                className="rounded-2xl border border-zinc-200 dark:border-zinc-800/80 bg-zinc-100/70 dark:bg-zinc-900/40 p-3 space-y-3 min-h-[260px]"
              >
                <div className="flex items-center justify-between px-1">
                  <span className="text-xs font-semibold">{status}</span>
                  <span className="rounded-full bg-zinc-200 dark:bg-zinc-800 px-2 py-0.5 text-[10px] font-bold">
                    {colProjects.length}
                  </span>
                </div>

                {colProjects.map((p) => (
                  <div
                    key={p.id}
                    className="rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-950 p-3.5 shadow-xs space-y-2.5"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => setActiveProject(p)}
                        className="text-left text-xs font-semibold hover:text-indigo-500 leading-snug"
                      >
                        {p.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="text-zinc-400 hover:text-zinc-900 dark:hover:text-white shrink-0"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    {p.client_id && (
                      <p className="text-[11px] text-indigo-600 dark:text-indigo-400 font-medium">
                        {clientMap.get(p.client_id) || 'Client'}
                      </p>
                    )}
                    <div className="w-full h-1.5 rounded-full bg-zinc-100 dark:bg-zinc-800 overflow-hidden">
                      <div
                        className="h-full bg-gradient-to-r from-indigo-500 to-violet-500"
                        style={{ width: `${p.progress}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-[10px] text-zinc-500">
                      <span>{p.progress}%</span>
                      <span>Due {formatDate(p.deadline)}</span>
                    </div>
                    <UserAvatarBadge name={p.updated_by_name || p.created_by_name} />
                    <select
                      value={p.status}
                      onChange={(e) => moveStatus(p, e.target.value as ProjectStatus)}
                      className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-2 py-1 text-[11px]"
                    >
                      {STATUSES.map((s) => (
                        <option key={s} value={s}>
                          Move: {s}
                        </option>
                      ))}
                    </select>
                  </div>
                ))}
              </div>
            );
          })}
        </div>
      ) : (
        <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-zinc-50 dark:bg-zinc-950/60 text-zinc-500">
                <tr>
                  <th className="px-5 py-3.5">Project</th>
                  <th className="px-5 py-3.5">Client</th>
                  <th className="px-5 py-3.5">Assignee</th>
                  <th className="px-5 py-3.5">Budget</th>
                  <th className="px-5 py-3.5">Progress</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5">Deadline</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-100 dark:divide-zinc-800">
                {projects.map((p) => (
                  <tr key={p.id}>
                    <td className="px-5 py-3.5 font-semibold">
                      <button
                        type="button"
                        onClick={() => setActiveProject(p)}
                        className="hover:text-indigo-500 text-left"
                      >
                        {p.name}
                      </button>
                    </td>
                    <td className="px-5 py-3.5">
                      {p.client_id ? clientMap.get(p.client_id) || '—' : 'Internal'}
                    </td>
                    <td className="px-5 py-3.5">{p.assigned_name || '—'}</td>
                    <td className="px-5 py-3.5">{formatINR(p.budget)}</td>
                    <td className="px-5 py-3.5">{p.progress}%</td>
                    <td className="px-5 py-3.5">{p.status}</td>
                    <td className="px-5 py-3.5">{formatDate(p.deadline)}</td>
                    <td className="px-5 py-3.5 text-right space-x-1">
                      <button
                        type="button"
                        onClick={() => openEdit(p)}
                        className="rounded-lg p-1.5 text-zinc-400 hover:text-zinc-900 dark:hover:text-white"
                      >
                        <Edit3 className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => deleteProject(p.id)}
                        className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-500"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      <ModalDialog
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editing ? 'Edit Project' : 'New Project'}
        maxWidth="xl"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Project Name *</label>
              <input
                type="text"
                required
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Client</label>
              <select
                value={form.client_id}
                onChange={(e) => setForm({ ...form, client_id: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                <option value="">Internal / No Client</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.business_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Assigned Member</label>
              <input
                type="text"
                value={form.assigned_name}
                onChange={(e) => setForm({ ...form, assigned_name: e.target.value })}
                placeholder="Rohit"
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Budget (₹)</label>
              <input
                type="number"
                min="0"
                value={form.budget}
                onChange={(e) => setForm({ ...form, budget: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Start Date</label>
              <input
                type="date"
                value={form.start_date}
                onChange={(e) => setForm({ ...form, start_date: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Deadline</label>
              <input
                type="date"
                value={form.deadline}
                onChange={(e) => setForm({ ...form, deadline: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Status</label>
              <select
                value={form.status}
                onChange={(e) => setForm({ ...form, status: e.target.value as ProjectStatus })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Manual Progress (%)</label>
              <input
                type="number"
                min="0"
                max="100"
                value={form.progress}
                onChange={(e) => setForm({ ...form, progress: Number(e.target.value) })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Description</label>
            <textarea
              rows={2}
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
            />
          </div>

          {/* Subtasks builder */}
          <div>
            <label className="block text-xs font-medium mb-1.5">Subtasks</label>
            <div className="flex gap-2 mb-2">
              <input
                type="text"
                value={newSubtask}
                onChange={(e) => setNewSubtask(e.target.value)}
                placeholder="Add a subtask..."
                className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-1.5 text-xs"
              />
              <button
                type="button"
                onClick={() => {
                  if (!newSubtask.trim()) return;
                  setForm({
                    ...form,
                    subtasks: [
                      ...form.subtasks,
                      { id: crypto.randomUUID(), title: newSubtask.trim(), done: false },
                    ],
                  });
                  setNewSubtask('');
                }}
                className="rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-3 py-1.5 text-xs font-medium"
              >
                Add
              </button>
            </div>
            <div className="space-y-1">
              {form.subtasks.map((s) => (
                <div key={s.id} className="flex items-center justify-between text-xs py-1">
                  <span>{s.title}</span>
                  <button
                    type="button"
                    onClick={() =>
                      setForm({
                        ...form,
                        subtasks: form.subtasks.filter((x) => x.id !== s.id),
                      })
                    }
                    className="text-rose-500 text-[11px]"
                  >
                    Remove
                  </button>
                </div>
              ))}
            </div>
          </div>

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
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white"
            >
              Save Project
            </button>
          </div>
        </form>
      </ModalDialog>

      {/* Project Detail Modal */}
      <ModalDialog
        open={Boolean(activeProject)}
        onClose={() => setActiveProject(null)}
        title={activeProject?.name || 'Project Details'}
        subtitle={
          activeProject
            ? `${activeProject.status} • ${activeProject.progress}% Complete`
            : undefined
        }
        maxWidth="xl"
      >
        {activeProject && (
          <div className="space-y-5 text-xs">
            <p className="text-zinc-600 dark:text-zinc-300">
              {activeProject.description || 'No description.'}
            </p>

            <div>
              <h3 className="font-semibold mb-2">Subtasks</h3>
              <div className="space-y-2">
                {(activeProject.subtasks || []).map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => toggleSubtaskLive(activeProject, s.id)}
                    className="w-full flex items-center gap-2.5 rounded-xl border border-zinc-200 dark:border-zinc-800 p-2.5 text-left hover:bg-zinc-50 dark:hover:bg-zinc-900"
                  >
                    {s.done ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-500 shrink-0" />
                    ) : (
                      <Circle className="h-4 w-4 text-zinc-400 shrink-0" />
                    )}
                    <span className={s.done ? 'line-through text-zinc-400' : ''}>{s.title}</span>
                  </button>
                ))}
                {(activeProject.subtasks || []).length === 0 && (
                  <p className="text-zinc-500">No subtasks added.</p>
                )}
              </div>
            </div>

            <div>
              <h3 className="font-semibold mb-2">Project Files</h3>
              <label className="flex items-center justify-center gap-2 rounded-xl border border-dashed border-zinc-300 dark:border-zinc-700 p-3 cursor-pointer hover:bg-zinc-50 dark:hover:bg-zinc-900 mb-3">
                <Upload className="h-4 w-4 text-indigo-500" />
                <span>{uploading ? 'Uploading...' : 'Upload File'}</span>
                <input type="file" onChange={uploadProjectFile} className="hidden" />
              </label>
              <div className="space-y-2">
                {docs
                  .filter((d) => d.project_id === activeProject.id)
                  .map((d) => (
                    <div
                      key={d.id}
                      className="flex items-center justify-between rounded-xl border border-zinc-200 dark:border-zinc-800 p-2.5"
                    >
                      <span className="flex items-center gap-2 truncate">
                        <FileText className="h-3.5 w-3.5 text-indigo-500" />
                        {d.name}
                      </span>
                      <a
                        href={d.file_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-indigo-500 hover:underline"
                      >
                        <Download className="h-3 w-3" /> Open
                      </a>
                    </div>
                  ))}
              </div>
            </div>
          </div>
        )}
      </ModalDialog>
    </div>
  );
}
