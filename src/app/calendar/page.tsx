'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  CalendarDays,
  Plus,
  Bell,
  BellRing,
  CheckCircle2,
  Circle,
  Trash2,
  Clock,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { ModalDialog } from '@/components/ModalDialog';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import type {
  CalendarEventKind,
  CalendarEventRecord,
  Client,
  Project,
  Task,
  TaskPriority,
} from '@/lib/types';

interface UnifiedEvent {
  id: string;
  date: string;
  time?: string | null;
  title: string;
  note?: string | null;
  kind: CalendarEventKind | 'Task' | 'Project' | 'Client';
  priority: TaskPriority;
  completed?: boolean;
  notifyOnDay?: boolean;
  author?: string | null;
  isCustom?: boolean;
}

const PRIORITIES: TaskPriority[] = ['Urgent', 'High', 'Medium', 'Low'];
const KINDS: CalendarEventKind[] = ['Reminder', 'Schedule', 'Note'];

const PRIORITY_STYLES: Record<
  TaskPriority,
  { chip: string; dot: string; border: string; badge: string }
> = {
  Urgent: {
    chip: 'bg-rose-500/20 text-rose-400 border border-rose-500/40',
    dot: 'bg-rose-500',
    border: 'border-l-4 border-l-rose-500',
    badge: 'bg-rose-500/15 text-rose-400',
  },
  High: {
    chip: 'bg-amber-500/20 text-amber-400 border border-amber-500/40',
    dot: 'bg-amber-500',
    border: 'border-l-4 border-l-amber-500',
    badge: 'bg-amber-500/15 text-amber-400',
  },
  Medium: {
    chip: 'bg-indigo-500/20 text-indigo-400 border border-indigo-500/40',
    dot: 'bg-indigo-500',
    border: 'border-l-4 border-l-indigo-500',
    badge: 'bg-indigo-500/15 text-indigo-400',
  },
  Low: {
    chip: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/40',
    dot: 'bg-emerald-500',
    border: 'border-l-4 border-l-emerald-500',
    badge: 'bg-emerald-500/15 text-emerald-400',
  },
};

export default function CalendarPage() {
  const [cursor, setCursor] = useState<Date>(() => new Date(2026, 0, 1));
  const [today, setToday] = useState<string>('');
  const [selectedDay, setSelectedDay] = useState<string>('');
  const [priorityFilter, setPriorityFilter] = useState<string>('ALL');

  const [calEvents, setCalEvents] = useState<CalendarEventRecord[]>([]);
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);

  // Modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState({
    title: '',
    note: '',
    kind: 'Reminder' as CalendarEventKind,
    priority: 'High' as TaskPriority,
    event_date: '',
    event_time: '',
    notify_on_day: true,
  });

  // Browser notification permission
  const [notifPerm, setNotifPerm] = useState<string>('default');

  const loadAll = async () => {
    const supabase = createClient();
    const [ce, t, p, c] = await Promise.all([
      supabase.from('calendar_events').select('*').order('event_date', { ascending: true }),
      supabase.from('tasks').select('*'),
      supabase.from('projects').select('*'),
      supabase.from('clients').select('*'),
    ]);
    setCalEvents((ce.data as CalendarEventRecord[]) || []);
    setTasks((t.data as Task[]) || []);
    setProjects((p.data as Project[]) || []);
    setClients((c.data as Client[]) || []);
  };

  useEffect(() => {
    const now = new Date();
    const iso = now.toISOString().slice(0, 10);
    setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
    setToday(iso);
    setSelectedDay(iso);
    setForm((prev) => ({ ...prev, event_date: iso }));
    if (typeof window !== 'undefined' && 'Notification' in window) {
      setNotifPerm(Notification.permission);
    }
    loadAll();
  }, []);

  const allEvents = useMemo(() => {
    const list: UnifiedEvent[] = [];
    calEvents.forEach((ev) => {
      list.push({
        id: ev.id,
        date: String(ev.event_date).slice(0, 10),
        time: ev.event_time,
        title: ev.title,
        note: ev.note,
        kind: ev.kind,
        priority: ev.priority,
        completed: ev.completed,
        notifyOnDay: ev.notify_on_day,
        author: ev.updated_by_name || ev.created_by_name,
        isCustom: true,
      });
    });
    tasks.forEach((t) => {
      if (t.due_date) {
        list.push({
          id: `task-${t.id}`,
          date: String(t.due_date).slice(0, 10),
          title: t.title,
          note: t.description,
          kind: 'Task',
          priority: t.priority,
          completed: t.completed,
          notifyOnDay: !t.completed,
          author: t.updated_by_name || t.created_by_name,
        });
      }
    });
    projects.forEach((p) => {
      if (p.deadline) {
        list.push({
          id: `proj-${p.id}`,
          date: String(p.deadline).slice(0, 10),
          title: `Project: ${p.name}`,
          kind: 'Project',
          priority: p.status === 'Completed' ? 'Low' : 'High',
          completed: p.status === 'Completed',
          notifyOnDay: p.status !== 'Completed',
          author: p.updated_by_name || p.created_by_name,
        });
      }
    });
    clients.forEach((c) => {
      if (c.deadline) {
        list.push({
          id: `cli-${c.id}`,
          date: String(c.deadline).slice(0, 10),
          title: `Client: ${c.business_name}`,
          kind: 'Client',
          priority: 'Medium',
          notifyOnDay: true,
          author: c.updated_by_name || c.created_by_name,
        });
      }
    });
    return list;
  }, [calEvents, tasks, projects, clients]);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, UnifiedEvent[]>();
    allEvents
      .filter((ev) => priorityFilter === 'ALL' || ev.priority === priorityFilter)
      .forEach((ev) => {
        if (!ev.date) return;
        map.set(ev.date, [...(map.get(ev.date) || []), ev]);
      });
    return map;
  }, [allEvents, priorityFilter]);

  const todayAlerts = useMemo(() => {
    if (!today) return [];
    return allEvents.filter((ev) => ev.date === today && !ev.completed && ev.notifyOnDay !== false);
  }, [allEvents, today]);

  // Fire browser notification on scheduled day if permitted
  useEffect(() => {
    if (!today || todayAlerts.length === 0) return;
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    if (Notification.permission !== 'granted') return;

    const key = `nordhq-notified-${today}`;
    if (sessionStorage.getItem(key)) return;
    sessionStorage.setItem(key, '1');

    new Notification(`NORDHQ • ${todayAlerts.length} Scheduled Today`, {
      body: todayAlerts
        .slice(0, 3)
        .map((a) => `[${a.priority}] ${a.title}`)
        .join('\n'),
    });
  }, [today, todayAlerts]);

  const requestDesktopAlerts = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted' && todayAlerts.length > 0) {
      new Notification(`NORDHQ • ${todayAlerts.length} Scheduled Today`, {
        body: todayAlerts
          .slice(0, 3)
          .map((a) => `[${a.priority}] ${a.title}`)
          .join('\n'),
      });
    }
  };

  const openAddForDay = (isoDate?: string) => {
    setForm({
      title: '',
      note: '',
      kind: 'Reminder',
      priority: 'High',
      event_date: isoDate || selectedDay || today,
      event_time: '',
      notify_on_day: true,
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.title.trim() || !form.event_date) return;
    const supabase = createClient();
    await supabase.from('calendar_events').insert({
      title: form.title.trim(),
      note: form.note.trim(),
      kind: form.kind,
      priority: form.priority,
      event_date: form.event_date,
      event_time: form.event_time.trim(),
      notify_on_day: form.notify_on_day,
      completed: false,
    });
    setModalOpen(false);
    setSelectedDay(form.event_date);
    loadAll();
  };

  const toggleEventDone = async (ev: UnifiedEvent) => {
    if (!ev.isCustom) return;
    const supabase = createClient();
    await supabase
      .from('calendar_events')
      .update({ completed: !ev.completed })
      .eq('id', ev.id);
    loadAll();
  };

  const deleteEvent = async (ev: UnifiedEvent) => {
    if (!ev.isCustom) return;
    const supabase = createClient();
    await supabase.from('calendar_events').delete().eq('id', ev.id);
    loadAll();
  };

  const year = cursor.getFullYear();
  const month = cursor.getMonth();
  const firstDayOffset = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();

  const cells = Array.from({ length: firstDayOffset + daysInMonth }, (_, idx) => {
    if (idx < firstDayOffset) return null;
    const day = idx - firstDayOffset + 1;
    const iso = `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
    return { day, iso };
  });

  const selectedEvents = eventsByDate.get(selectedDay) || [];

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Calendar & Reminders</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Schedule reminders, notes & deadlines with priority color-coding and day-of alerts.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {notifPerm !== 'granted' && (
            <button
              type="button"
              onClick={requestDesktopAlerts}
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-500/30 bg-amber-500/10 px-3.5 py-2 text-xs font-medium text-amber-400 hover:bg-amber-500/20"
            >
              <Bell className="h-3.5 w-3.5" />
              Enable Day Alerts
            </button>
          )}
          <button
            type="button"
            onClick={() => openAddForDay(selectedDay)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-gradient-to-r from-indigo-500 to-violet-600 px-4 py-2 text-xs font-semibold text-white shadow-md shadow-indigo-500/20"
          >
            <Plus className="h-4 w-4" />
            Add Reminder / Note
          </button>

          <div className="flex items-center gap-1 ml-1">
            <button
              type="button"
              onClick={() => setCursor(new Date(year, month - 1, 1))}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-2 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="min-w-[130px] text-center text-sm font-semibold">
              {cursor.toLocaleDateString('en-IN', { month: 'long', year: 'numeric' })}
            </span>
            <button
              type="button"
              onClick={() => setCursor(new Date(year, month + 1, 1))}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-2 hover:bg-zinc-100 dark:hover:bg-zinc-900"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>

      {/* Today's Schedule-Day Notification Banner */}
      {todayAlerts.length > 0 && (
        <div className="rounded-2xl border border-indigo-500/30 bg-indigo-500/10 px-4 py-3 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="flex items-start gap-3">
            <BellRing className="h-5 w-5 text-indigo-400 shrink-0 mt-0.5 animate-pulse" />
            <div className="text-xs">
              <p className="font-semibold text-indigo-300">
                Today&apos;s Scheduled Reminders ({todayAlerts.length})
              </p>
              <p className="text-zinc-300 mt-0.5">
                {todayAlerts
                  .slice(0, 3)
                  .map((a) => `${a.title}${a.time ? ` (${a.time})` : ''}`)
                  .join('  •  ')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setSelectedDay(today)}
            className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white shrink-0"
          >
            View Today
          </button>
        </div>
      )}

      {/* Priority Color Legend + Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <button
            type="button"
            onClick={() => setPriorityFilter('ALL')}
            className={`rounded-xl px-3 py-1.5 font-medium border ${
              priorityFilter === 'ALL'
                ? 'border-white bg-white text-zinc-950'
                : 'border-zinc-800 text-zinc-400'
            }`}
          >
            All Priorities
          </button>
          {PRIORITIES.map((pr) => (
            <button
              key={pr}
              type="button"
              onClick={() => setPriorityFilter(pr)}
              className={`inline-flex items-center gap-1.5 rounded-xl px-3 py-1.5 font-medium border transition-colors ${
                priorityFilter === pr
                  ? PRIORITY_STYLES[pr].chip
                  : 'border-zinc-200 dark:border-zinc-800 text-zinc-500 dark:text-zinc-400'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${PRIORITY_STYLES[pr].dot}`} />
              {pr}
            </button>
          ))}
        </div>
      </div>

      {/* Calendar Grid + Day Detail */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-4">
          <div className="grid grid-cols-7 gap-2 text-center text-[11px] font-semibold text-zinc-500 pb-2">
            {['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((d) => (
              <div key={d}>{d}</div>
            ))}
          </div>
          <div className="grid grid-cols-7 gap-2">
            {cells.map((cell, i) => {
              if (!cell) return <div key={`empty-${i}`} className="h-24" />;
              const evs = eventsByDate.get(cell.iso) || [];
              const isSelected = cell.iso === selectedDay;
              const isToday = cell.iso === today;
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDay(cell.iso)}
                  onDoubleClick={() => openAddForDay(cell.iso)}
                  className={`h-24 rounded-xl border p-2 text-left flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-500/10'
                      : isToday
                      ? 'border-violet-500/50 bg-violet-500/5'
                      : 'border-zinc-100 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <div className="flex items-center justify-between w-full">
                    <span className={`text-xs font-semibold ${isToday ? 'text-violet-400' : ''}`}>
                      {cell.day}
                    </span>
                    {evs.length > 0 && (
                      <span className="flex gap-0.5">
                        {evs.slice(0, 3).map((ev) => (
                          <span
                            key={ev.id}
                            className={`h-1.5 w-1.5 rounded-full ${PRIORITY_STYLES[ev.priority].dot}`}
                          />
                        ))}
                      </span>
                    )}
                  </div>
                  <div className="space-y-1 overflow-hidden w-full">
                    {evs.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className={`truncate rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          PRIORITY_STYLES[ev.priority].chip
                        } ${ev.completed ? 'opacity-50 line-through' : ''}`}
                      >
                        {ev.title}
                      </div>
                    ))}
                    {evs.length > 2 && (
                      <span className="text-[10px] text-zinc-400">+{evs.length - 2} more</span>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Selected Day Panel */}
        <div className="lg:col-span-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold flex items-center gap-2">
              <CalendarDays className="h-4 w-4 text-indigo-500" />
              {selectedDay || 'Select a date'}
            </h2>
            <button
              type="button"
              onClick={() => openAddForDay(selectedDay)}
              className="inline-flex items-center gap-1 rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-2.5 py-1 text-[11px] font-semibold"
            >
              <Plus className="h-3 w-3" /> Add
            </button>
          </div>

          <div className="space-y-2.5 max-h-[56vh] overflow-y-auto">
            {selectedEvents.map((ev) => (
              <div
                key={ev.id}
                className={`rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50/70 dark:bg-zinc-950/60 p-3 text-xs space-y-2 ${
                  PRIORITY_STYLES[ev.priority].border
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-2 min-w-0">
                    {ev.isCustom && (
                      <button
                        type="button"
                        onClick={() => toggleEventDone(ev)}
                        className="mt-0.5 text-zinc-400 hover:text-emerald-500 shrink-0"
                      >
                        {ev.completed ? (
                          <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <Circle className="h-4 w-4" />
                        )}
                      </button>
                    )}
                    <div className="min-w-0">
                      <p className={`font-semibold ${ev.completed ? 'line-through text-zinc-500' : ''}`}>
                        {ev.title}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 mt-1">
                        <span
                          className={`rounded px-1.5 py-0.5 text-[10px] font-semibold ${
                            PRIORITY_STYLES[ev.priority].badge
                          }`}
                        >
                          {ev.priority}
                        </span>
                        <span className="text-[10px] uppercase tracking-wider text-zinc-400">
                          {ev.kind}
                        </span>
                        {ev.time && (
                          <span className="inline-flex items-center gap-0.5 text-[10px] text-zinc-400">
                            <Clock className="h-2.5 w-2.5" /> {ev.time}
                          </span>
                        )}
                      </div>
                    </div>
                  </div>
                  {ev.isCustom && (
                    <button
                      type="button"
                      onClick={() => deleteEvent(ev)}
                      className="text-zinc-400 hover:text-rose-500 shrink-0"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>

                {ev.note && (
                  <p className="text-zinc-500 dark:text-zinc-400 leading-relaxed whitespace-pre-wrap">
                    {ev.note}
                  </p>
                )}

                {ev.author && <UserAvatarBadge name={ev.author} />}
              </div>
            ))}

            {selectedEvents.length === 0 && (
              <p className="text-xs text-zinc-500 py-8 text-center">
                No reminders or notes on this date. Click &ldquo;+ Add&rdquo; to schedule one.
              </p>
            )}
          </div>
        </div>
      </div>

      {/* Add Reminder / Schedule / Note Modal */}
      <ModalDialog
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Schedule Reminder / Note"
        subtitle="Color-coded by priority with schedule-day alerts"
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Title *</label>
            <input
              type="text"
              required
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
              placeholder="e.g. Follow up with ABC Dental Clinic"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
            />
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium mb-1">Type</label>
              <select
                value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value as CalendarEventKind })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              >
                {KINDS.map((k) => (
                  <option key={k} value={k}>
                    {k}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Priority Color</label>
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
              <label className="block text-xs font-medium mb-1">Scheduled Date *</label>
              <input
                type="date"
                required
                value={form.event_date}
                onChange={(e) => setForm({ ...form, event_date: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium mb-1">Time (Optional)</label>
              <input
                type="time"
                value={form.event_time}
                onChange={(e) => setForm({ ...form, event_time: e.target.value })}
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium mb-1">Schedule Note</label>
            <textarea
              rows={3}
              value={form.note}
              onChange={(e) => setForm({ ...form, note: e.target.value })}
              placeholder="Add meeting agenda, links, or reminder notes..."
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
            />
          </div>

          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={form.notify_on_day}
              onChange={(e) => setForm({ ...form, notify_on_day: e.target.checked })}
            />
            Notify me on the scheduled day
          </label>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 px-4 py-2 text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white"
            >
              Save to Calendar
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
