'use client';

import React, { useEffect, useMemo, useState } from 'react';
import {
  Plus,
  Search,
  Pin,
  Trash2,
  Folder,
  CheckSquare,
  Square,
  Link2,
  Paperclip,
  Bold,
  Heading2,
  List,
  Save,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDateTime } from '@/lib/format';
import { UserAvatarBadge } from '@/components/UserAvatarBadge';
import type { ChecklistItem, Note, NoteAttachment, NoteLink } from '@/lib/types';

const FOLDERS = [
  'All Notes',
  'Business Ideas',
  'Client Information',
  'Marketing Strategies',
  'Meeting Notes',
  'Personal Notes',
  'Future Plans',
];

export default function NotesPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [activeFolder, setActiveFolder] = useState('All Notes');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string | null>(null);

  // Editor state
  const [title, setTitle] = useState('');
  const [folder, setFolder] = useState('Business Ideas');
  const [content, setContent] = useState('');
  const [checklist, setChecklist] = useState<ChecklistItem[]>([]);
  const [links, setLinks] = useState<NoteLink[]>([]);
  const [attachments, setAttachments] = useState<NoteAttachment[]>([]);
  const [isPinned, setIsPinned] = useState(false);

  const [newCheckText, setNewCheckText] = useState('');
  const [newLinkLabel, setNewLinkLabel] = useState('');
  const [newLinkUrl, setNewLinkUrl] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);

  const loadNotes = async () => {
    const supabase = createClient();
    const { data } = await supabase
      .from('notes')
      .select('*')
      .order('is_pinned', { ascending: false })
      .order('updated_at', { ascending: false });
    const list = (data as Note[]) || [];
    setNotes(list);
    if (!selectedId && list.length > 0) {
      selectNote(list[0]);
    }
  };

  useEffect(() => {
    loadNotes();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const selectNote = (n: Note) => {
    setSelectedId(n.id);
    setTitle(n.title);
    setFolder(n.folder);
    setContent(n.content || '');
    setChecklist(Array.isArray(n.checklist) ? n.checklist : []);
    setLinks(Array.isArray(n.links) ? n.links : []);
    setAttachments(Array.isArray(n.attachments) ? n.attachments : []);
    setIsPinned(Boolean(n.is_pinned));
  };

  const filteredNotes = useMemo(() => {
    const q = search.toLowerCase().trim();
    return notes.filter((n) => {
      const folderOk = activeFolder === 'All Notes' || n.folder === activeFolder;
      const searchOk =
        !q ||
        n.title.toLowerCase().includes(q) ||
        (n.content || '').toLowerCase().includes(q);
      return folderOk && searchOk;
    });
  }, [notes, activeFolder, search]);

  const createNewNote = async () => {
    const supabase = createClient();
    const targetFolder = activeFolder === 'All Notes' ? 'Business Ideas' : activeFolder;
    const { data } = await supabase
      .from('notes')
      .insert({
        title: 'Untitled Note',
        folder: targetFolder,
        content: '',
        checklist: [],
        links: [],
        attachments: [],
        is_pinned: false,
      })
      .select()
      .single();
    if (data) {
      const created = data as Note;
      setNotes([created, ...notes]);
      selectNote(created);
    }
  };

  const saveCurrentNote = async () => {
    if (!selectedId) return;
    setSaving(true);
    const supabase = createClient();
    await supabase
      .from('notes')
      .update({
        title: title.trim() || 'Untitled Note',
        folder,
        content,
        checklist,
        links,
        attachments,
        is_pinned: isPinned,
      })
      .eq('id', selectedId);
    setSaving(false);
    loadNotes();
  };

  const deleteNote = async (id: string) => {
    if (!confirm('Delete this note?')) return;
    const supabase = createClient();
    await supabase.from('notes').delete().eq('id', id);
    const remaining = notes.filter((n) => n.id !== id);
    setNotes(remaining);
    if (selectedId === id) {
      if (remaining.length > 0) selectNote(remaining[0]);
      else setSelectedId(null);
    }
  };

  const handleAttachmentUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedId) return;
    setUploading(true);
    const supabase = createClient();
    const path = `notes/${selectedId}/${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from('nbl-files').upload(path, file);
    if (!error) {
      const { data: signed } = await supabase.storage
        .from('nbl-files')
        .createSignedUrl(path, 60 * 60 * 24 * 365);
      const nextAtts = [
        ...attachments,
        {
          id: crypto.randomUUID(),
          name: file.name,
          url: signed?.signedUrl || path,
          type: file.type,
        },
      ];
      setAttachments(nextAtts);
      await supabase.from('notes').update({ attachments: nextAtts }).eq('id', selectedId);
    }
    setUploading(false);
    e.target.value = '';
  };

  const insertSnippet = (snippet: string) => {
    setContent((prev) => (prev ? `${prev}\n${snippet}` : snippet));
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Private Notes</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Notion-style workspace for strategies, meeting notes, checklists & files.
          </p>
        </div>
        <button
          type="button"
          onClick={createNewNote}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          New Note
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 min-h-[72vh]">
        {/* Folders & Note List */}
        <div className="lg:col-span-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-4 space-y-4">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
            <input
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search notes..."
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 pl-9 pr-3 py-2 text-xs"
            />
          </div>

          <div className="flex flex-wrap gap-1.5">
            {FOLDERS.map((f) => (
              <button
                key={f}
                type="button"
                onClick={() => setActiveFolder(f)}
                className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-[11px] font-medium ${
                  activeFolder === f
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-600 dark:text-zinc-400'
                }`}
              >
                <Folder className="h-3 w-3" />
                {f}
              </button>
            ))}
          </div>

          <div className="space-y-1.5 max-h-[50vh] overflow-y-auto">
            {filteredNotes.map((n) => (
              <button
                key={n.id}
                type="button"
                onClick={() => selectNote(n)}
                className={`w-full text-left rounded-xl border p-3 transition-colors ${
                  selectedId === n.id
                    ? 'border-indigo-500 bg-indigo-500/5'
                    : 'border-zinc-100 dark:border-zinc-800 hover:bg-zinc-50 dark:hover:bg-zinc-900'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-semibold truncate">{n.title}</p>
                  {n.is_pinned && <Pin className="h-3 w-3 text-amber-500 shrink-0" />}
                </div>
                <p className="text-[10px] text-zinc-500 mt-1 mb-1.5">
                  {n.folder} • {formatDateTime(n.updated_at)}
                </p>
                <UserAvatarBadge name={n.updated_by_name || n.created_by_name} />
              </button>
            ))}
            {filteredNotes.length === 0 && (
              <p className="text-xs text-zinc-500 text-center py-8">No notes in this folder.</p>
            )}
          </div>
        </div>

        {/* Rich Editor */}
        <div className="lg:col-span-8 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-5 flex flex-col">
          {!selectedId ? (
            <div className="flex-1 flex items-center justify-center text-sm text-zinc-500">
              Select a note or click &ldquo;New Note&rdquo; to start writing.
            </div>
          ) : (
            <div className="space-y-4 flex-1 flex flex-col">
              {/* Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-200 dark:border-zinc-800 pb-3">
                <select
                  value={folder}
                  onChange={(e) => setFolder(e.target.value)}
                  className="rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-2.5 py-1.5 text-xs"
                >
                  {FOLDERS.filter((f) => f !== 'All Notes').map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </select>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setIsPinned(!isPinned)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-medium inline-flex items-center gap-1 ${
                      isPinned
                        ? 'border-amber-500/40 bg-amber-500/10 text-amber-500'
                        : 'border-zinc-200 dark:border-zinc-800 text-zinc-500'
                    }`}
                  >
                    <Pin className="h-3.5 w-3.5" />
                    {isPinned ? 'Pinned' : 'Pin'}
                  </button>
                  <button
                    type="button"
                    onClick={saveCurrentNote}
                    disabled={saving}
                    className="rounded-lg bg-indigo-600 hover:bg-indigo-500 px-3.5 py-1.5 text-xs font-semibold text-white inline-flex items-center gap-1.5"
                  >
                    <Save className="h-3.5 w-3.5" />
                    {saving ? 'Saving...' : 'Save'}
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteNote(selectedId)}
                    className="rounded-lg border border-zinc-200 dark:border-zinc-800 p-1.5 text-zinc-400 hover:text-rose-500"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>

              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Note Title..."
                className="text-xl font-bold bg-transparent focus:outline-none"
              />

              {/* Formatting Bar */}
              <div className="flex flex-wrap items-center gap-1.5 border-y border-zinc-100 dark:border-zinc-800 py-2">
                <button
                  type="button"
                  onClick={() => insertSnippet('## Section Heading')}
                  className="rounded-lg px-2 py-1 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1"
                >
                  <Heading2 className="h-3.5 w-3.5" /> Heading
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet('**Bold text**')}
                  className="rounded-lg px-2 py-1 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1"
                >
                  <Bold className="h-3.5 w-3.5" /> Bold
                </button>
                <button
                  type="button"
                  onClick={() => insertSnippet('- List item')}
                  className="rounded-lg px-2 py-1 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1"
                >
                  <List className="h-3.5 w-3.5" /> Bullet
                </button>
                <label className="rounded-lg px-2 py-1 text-xs hover:bg-zinc-100 dark:hover:bg-zinc-800 inline-flex items-center gap-1 cursor-pointer">
                  <Paperclip className="h-3.5 w-3.5 text-indigo-500" />
                  {uploading ? 'Uploading...' : 'Attach Image/File'}
                  <input type="file" onChange={handleAttachmentUpload} className="hidden" />
                </label>
              </div>

              <textarea
                rows={8}
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="Write your ideas, strategies, meeting notes..."
                className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 p-3.5 text-sm leading-relaxed focus:border-indigo-500 focus:outline-none"
              />

              {/* Checklist */}
              <div className="space-y-2">
                <p className="text-xs font-semibold">To-Do Checklist</p>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={newCheckText}
                    onChange={(e) => setNewCheckText(e.target.value)}
                    placeholder="Add checklist item..."
                    className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3 py-1.5 text-xs"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      if (!newCheckText.trim()) return;
                      setChecklist([
                        ...checklist,
                        { id: crypto.randomUUID(), text: newCheckText.trim(), done: false },
                      ]);
                      setNewCheckText('');
                    }}
                    className="rounded-xl bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-3 py-1.5 text-xs font-medium"
                  >
                    Add
                  </button>
                </div>
                <div className="space-y-1.5">
                  {checklist.map((item) => (
                    <div key={item.id} className="flex items-center justify-between text-xs">
                      <button
                        type="button"
                        onClick={() =>
                          setChecklist(
                            checklist.map((c) =>
                              c.id === item.id ? { ...c, done: !c.done } : c
                            )
                          )
                        }
                        className="flex items-center gap-2 text-left"
                      >
                        {item.done ? (
                          <CheckSquare className="h-4 w-4 text-emerald-500" />
                        ) : (
                          <Square className="h-4 w-4 text-zinc-400" />
                        )}
                        <span className={item.done ? 'line-through text-zinc-400' : ''}>
                          {item.text}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setChecklist(checklist.filter((c) => c.id !== item.id))}
                        className="text-zinc-400 hover:text-rose-500"
                      >
                        ×
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Links & Attachments */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-zinc-100 dark:border-zinc-800">
                <div className="space-y-2">
                  <p className="text-xs font-semibold flex items-center gap-1">
                    <Link2 className="h-3.5 w-3.5 text-indigo-500" /> Reference Links
                  </p>
                  <div className="flex gap-1.5">
                    <input
                      type="text"
                      value={newLinkLabel}
                      onChange={(e) => setNewLinkLabel(e.target.value)}
                      placeholder="Label"
                      className="w-24 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 text-xs"
                    />
                    <input
                      type="url"
                      value={newLinkUrl}
                      onChange={(e) => setNewLinkUrl(e.target.value)}
                      placeholder="https://..."
                      className="flex-1 rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-2 py-1 text-xs"
                    />
                    <button
                      type="button"
                      onClick={() => {
                        if (!newLinkUrl.trim()) return;
                        setLinks([
                          ...links,
                          {
                            id: crypto.randomUUID(),
                            label: newLinkLabel.trim() || 'Link',
                            url: newLinkUrl.trim(),
                          },
                        ]);
                        setNewLinkLabel('');
                        setNewLinkUrl('');
                      }}
                      className="rounded-lg bg-zinc-950 dark:bg-white text-white dark:text-zinc-950 px-2.5 py-1 text-xs"
                    >
                      +
                    </button>
                  </div>
                  {links.map((l) => (
                    <a
                      key={l.id}
                      href={l.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block text-xs text-indigo-500 hover:underline truncate"
                    >
                      {l.label} — {l.url}
                    </a>
                  ))}
                </div>

                <div className="space-y-2">
                  <p className="text-xs font-semibold">Attachments ({attachments.length})</p>
                  {attachments.map((a) => (
                    <a
                      key={a.id}
                      href={a.url}
                      target="_blank"
                      rel="noreferrer"
                      className="block rounded-lg border border-zinc-200 dark:border-zinc-800 px-2.5 py-1.5 text-xs text-indigo-500 hover:underline truncate"
                    >
                      {a.name}
                    </a>
                  ))}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
