'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, CalendarDays } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import type { Client, Project, Task } from '@/lib/types';

interface CalendarEvent {
  id: string;
  date: string;
  title: string;
  kind: 'task' | 'project' | 'client';
}

export default function CalendarPage() {
  const [cursor, setCursor] = useState<Date>(() => new Date(2026, 0, 1));
  const [tasks, setTasks] = useState<Task[]>([]);
  const [projects, setProjects] = useState<Project[]>([]);
  const [clients, setClients] = useState<Client[]>([]);
  const [selectedDay, setSelectedDay] = useState<string>('');

  useEffect(() => {
    const now = new Date();
    setCursor(new Date(now.getFullYear(), now.getMonth(), 1));
    setSelectedDay(now.toISOString().slice(0, 10));
    const supabase = createClient();
    Promise.all([
      supabase.from('tasks').select('*'),
      supabase.from('projects').select('*'),
      supabase.from('clients').select('*'),
    ]).then(([t, p, c]) => {
      setTasks((t.data as Task[]) || []);
      setProjects((p.data as Project[]) || []);
      setClients((c.data as Client[]) || []);
    });
  }, []);

  const eventsByDate = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    const add = (ev: CalendarEvent) => {
      if (!ev.date) return;
      map.set(ev.date, [...(map.get(ev.date) || []), ev]);
    };
    tasks.forEach((t) => {
      if (t.due_date) add({ id: t.id, date: t.due_date, title: t.title, kind: 'task' });
    });
    projects.forEach((p) => {
      if (p.deadline)
        add({ id: p.id, date: p.deadline, title: `Project: ${p.name}`, kind: 'project' });
    });
    clients.forEach((c) => {
      if (c.deadline)
        add({ id: c.id, date: c.deadline, title: `Client: ${c.business_name}`, kind: 'client' });
    });
    return map;
  }, [tasks, projects, clients]);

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
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Calendar</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Unified schedule of client deadlines, project milestones & tasks.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setCursor(new Date(year, month - 1, 1))}
            className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-2 hover:bg-zinc-100 dark:hover:bg-zinc-900"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
          <span className="min-w-[140px] text-center text-sm font-semibold">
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

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-9 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-4">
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
              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() => setSelectedDay(cell.iso)}
                  className={`h-24 rounded-xl border p-2 text-left flex flex-col justify-between transition-colors ${
                    isSelected
                      ? 'border-indigo-500 bg-indigo-500/5'
                      : 'border-zinc-100 dark:border-zinc-800 hover:border-zinc-300 dark:hover:border-zinc-700'
                  }`}
                >
                  <span className="text-xs font-semibold">{cell.day}</span>
                  <div className="space-y-1 overflow-hidden">
                    {evs.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className={`truncate rounded px-1.5 py-0.5 text-[10px] font-medium ${
                          ev.kind === 'project'
                            ? 'bg-violet-500/15 text-violet-500'
                            : ev.kind === 'client'
                            ? 'bg-amber-500/15 text-amber-500'
                            : 'bg-indigo-500/15 text-indigo-500'
                        }`}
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

        <div className="lg:col-span-3 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 space-y-4">
          <h2 className="text-sm font-semibold flex items-center gap-2">
            <CalendarDays className="h-4 w-4 text-indigo-500" />
            {selectedDay}
          </h2>
          <div className="space-y-2">
            {selectedEvents.map((ev) => (
              <div
                key={ev.id}
                className="rounded-xl border border-zinc-200 dark:border-zinc-800 p-3 text-xs"
              >
                <span className="text-[10px] uppercase tracking-wider text-zinc-400">
                  {ev.kind}
                </span>
                <p className="font-medium mt-0.5">{ev.title}</p>
              </div>
            ))}
            {selectedEvents.length === 0 && (
              <p className="text-xs text-zinc-500 py-6 text-center">No events on this date.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
