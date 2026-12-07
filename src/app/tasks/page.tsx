'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  CheckCircle2,
  Circle,
  AlertTriangle,
  Trash2,
  Bell,
  Calendar as CalendarIcon,
  ListTodo,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDate } from '@/lib/format';
import { ModalDialog } from '@/components/ModalDialog';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import type { Client, Project, Task, TaskPriority } from '@/lib/types';

const PRIORITIES: TaskPriority[] = ['Low', 'Medium', 'High', 'Urgent'];

export default function TasksPage() {
  const [tasks, setTasks] = useState<Task[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [view, setView] = useState<'list' | 'weekly'>('list');
  const [filter, setFilter] = useState<'all' | 'pending' | 'completed' | 'overdue'>('all');

  const [open, setOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    description: '',
    priority: 'Medium' as TaskPriority,
    due_date: '',
    reminder_at: '',
    client_id: '',
    project_id: '',
  });

  const loadData = async () => {
    const supabase = createClient();
    const [tRes, cRes, pRes] = await Promise.all([
      supabase.from('tasks').select('*').order('due_date', { ascending: true }),
      supabase.from('clients').select('*').order('business_name', { ascending: true }),
      supabase.from('projects').select('*').order('name', { ascending: true }),
    ]);
    setTasks((tRes.data as Task[]) || []);
    setClients((cRes.data as Client[]) || []);
    setProjects((pRes.data as Project[]) || []);
  };

  const [today, setToday] = useState<string>('');

  useEffect(() => {
    setToday(new Date().toISOString().slice(0, 10));
    loadData();
  }, []);

  const overdueTasks = useMemo(
    () => tasks.filter((t) => !t.completed && t.due_date && t.due_date < today),
    [tasks, today]
  );

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (filter === 'pending') return !t.completed;
      if (filter === 'completed') return t.completed;
      if (filter === 'overdue') return !t.completed && t.due_date && t.due_date < today;
      return true;
    });
  }, [tasks, filter, today]);

  const weeklyDays = useMemo(() => {
    const base = today ? new Date(today) : new Date(2026, 0, 1);
    const day = base.getDay();
    const monday = new Date(base);
    monday.setDate(base.getDate() - ((day + 6) % 7));
    return Array.from({ length: 7 }, (_, i) => {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      return {
        iso,
        label: d.toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' }),
        items: tasks.filter((t) => t.due_date === iso),
      };
    });
  }, [tasks, today]);

  const handleAddTask = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim()) return;
    const supabase = createClient();
    await supabase.from('tasks').insert({
      title: form.title.trim(),
      description: form.description.trim(),
      priority: form.priority,
      due_date: form.due_date || null,
      reminder_at: form.reminder_at ? new Date(form.reminder_at).toISOString() : null,
      client_id: form.client_id || null,
      project_id: form.project_id || null,
    });
    setOpen(false);
    setForm({
      title: '',
      description: '',
      priority: 'Medium',
      due_date: today,
      reminder_at: '',
      client_id: '',
      project_id: '',
    });
    loadData();
  };

  const toggleComplete = async (t: Task) => {
    const supabase = createClient();
    await supabase.from('tasks').update({ completed: !t.completed }).eq('id', t.id);
    loadData();
  };

  const deleteTask = async (id: string) => {
    const supabase = createClient();
    await supabase.from('tasks').delete().eq('id', id);
    loadData();
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Tasks & Reminders</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Daily execution, priorities, reminders & weekly schedule.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex rounded-xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 p-1">
            <button
              type="button"
              onClick={() => setView('list')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                view === 'list'
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                  : 'text-zinc-500'
              }`}
            >
              <ListTodo className="h-3.5 w-3.5" />
              List
            </button>
            <button
              type="button"
              onClick={() => setView('weekly')}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium ${
                view === 'weekly'
                  ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                  : 'text-zinc-500'
              }`}
            >
              <CalendarIcon className="h-3.5 w-3.5" />
              Weekly
            </button>
          </div>
          <button
            type="button"
            onClick={() => setOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
          >
            <Plus className="h-4 w-4" />
            Add Task
          </button>
        </div>
      </div>

      {overdueTasks.length > 0 && (
        <div className="flex items-center justify-between rounded-2xl border border-rose-500/30 bg-rose-500/10 px-4 py-3 text-xs text-rose-600 dark:text-rose-400">
          <span className="flex items-center gap-2 font-semibold">
            <AlertTriangle className="h-4 w-4" />
            {overdueTasks.length} overdue task{overdueTasks.length > 1 ? 's' : ''} require attention
          </span>
          <button
            type="button"
            onClick={() => setFilter('overdue')}
            className="underline font-medium"
          >
            Show Overdue
          </button>
        </div>
      )}

      {view === 'list' ? (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {(['all', 'pending', 'overdue', 'completed'] as const).map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setFilter(f)}
                className={`rounded-xl px-3.5 py-1.5 text-xs font-medium border ${
                  filter === f
                    ? 'border-zinc-950 bg-zinc-950 text-white dark:border-white dark:bg-white dark:text-zinc-950'
                    : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900 text-zinc-500'
                }`}
              >
                {f.charAt(0).toUpperCase() + f.slice(1)}
              </button>
            ))}
          </div>

          <div className="rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 divide-y divide-zinc-100 dark:divide-zinc-800">
            {filteredTasks.map((t) => {
              const isOverdue = !t.completed && t.due_date && t.due_date < today;
              return (
                <div key={t.id} className="flex items-center justify-between gap-4 px-5 py-3.5">
                  <div className="flex items-start gap-3 min-w-0">
                    <button
                      type="button"
                      onClick={() => toggleComplete(t)}
                      className="mt-0.5 text-zinc-400 hover:text-indigo-500 shrink-0"
                    >
                      {t.completed ? (
                        <CheckCircle2 className="h-5 w-5 text-emerald-500" />
                      ) : (
                        <Circle className="h-5 w-5" />
                      )}
                    </button>
                    <div className="min-w-0">
                      <p
                        className={`text-sm font-medium ${
                          t.completed ? 'line-through text-zinc-400' : ''
                        }`}
                      >
                        {t.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-1 text-[11px] text-zinc-500">
                        <span
                          className={`rounded-md px-2 py-0.5 font-semibold ${
                            t.priority === 'Urgent'
                              ? 'bg-rose-500/15 text-rose-500'
                              : t.priority === 'High'
                              ? 'bg-amber-500/15 text-amber-500'
                              : 'bg-zinc-100 dark:bg-zinc-800'
                          }`}
                        >
                          {t.priority}
                        </span>
                        {t.due_date && (
                          <span className={isOverdue ? 'text-rose-500 font-semibold' : ''}>
                            Due {formatDate(t.due_date)}
                          </span>
                        )}
                        {t.reminder_at && (
                          <span className="inline-flex items-center gap-1 text-indigo-500">
                            <Bell className="h-3 w-3" />
                            Reminder set
                          </span>
                        )}
                        <UserAvatarBadge name={t.updated_by_name || t.created_by_name} />
                      </div>
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => deleteTask(t.id)}
                    className="rounded-lg p-1.5 text-zinc-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              );
            })}
            {filteredTasks.length === 0 && (
              <p className="px-5 py-10 text-center text-xs text-zinc-500">No tasks found.</p>
            )}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-7 gap-3">
          {weeklyDays.map((day) => (
            <div
              key={day.iso}
              className={`rounded-2xl border p-3 space-y-2 min-h-[200px] ${
                day.iso === today
                  ? 'border-indigo-500 bg-indigo-500/5'
                  : 'border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60'
              }`}
            >
              <p className="text-xs font-semibold border-b border-zinc-100 dark:border-zinc-800 pb-2">
                {day.label}
              </p>
              {day.items.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => toggleComplete(t)}
                  className="w-full text-left rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-2 text-[11px] hover:border-indigo-500"
                >
                  <p className={t.completed ? 'line-through text-zinc-400' : 'font-medium'}>
                    {t.title}
                  </p>
                  <p className="text-[10px] text-zinc-500 mt-0.5">{t.priority}</p>
                </button>
              ))}
            </div>
          ))}
        </div>
      )}

      {/* Add Task Modal */}
      <ModalDialog open={open} onClose={() => setOpen(false)} title="Create Task">
        <form onSubmit={handleAddTask} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Task Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
            />
          </div>
          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Priority</label>
              <select
                value={form.priority}
                onChange={(e) => setForm({ ...form, priority: e.target.value as TaskPriority })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {p}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Due Date</label>
              <input
                type="date"
                value={form.due_date}
                onChange={(e) => setForm({ ...form, due_date: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Link Client</label>
              <select
                value={form.client_id}
                onChange={(e) => setForm({ ...form, client_id: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {clients.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.business_name}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Link Project</label>
              <select
                value={form.project_id}
                onChange={(e) => setForm({ ...form, project_id: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                <option value="">None</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div>
            <label className="block text-xs font-medium mb-1">Reminder (Optional)</label>
            <input
              type="datetime-local"
              value={form.reminder_at}
              onChange={(e) => setForm({ ...form, reminder_at: e.target.value })}
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white"
            >
              Save Task
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
