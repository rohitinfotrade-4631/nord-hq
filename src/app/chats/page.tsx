'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Send,
  Plus,
  Search,
  Pin,
  Reply,
  Paperclip,
  Hash,
  User,
  X,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { formatDateTime } from '@/lib/format';
import { ModalDialog } from '@/components/ModalDialog';
import type { ChatChannel, ChatMessage } from '@/lib/types';

export default function ChatsPage() {
  const [channels, setChannels] = useState<ChatChannel[]>([]);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [activeChannelId, setActiveChannelId] = useState<string | null>(null);
  const [currentUser, setCurrentUser] = useState<{ id: string; name: string } | null>(null);

  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [replyTo, setReplyTo] = useState<ChatMessage | null>(null);
  const [newChanOpen, setNewChanOpen] = useState(false);
  const [chanName, setChanName] = useState('');
  const [chanIsGroup, setChanIsGroup] = useState(true);
  const [uploading, setUploading] = useState(false);

  const endRef = useRef<HTMLDivElement>(null);

  const loadInitial = async () => {
    const supabase = createClient();
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (user) {
      const { data: prof } = await supabase
        .from('profiles')
        .select('full_name')
        .eq('id', user.id)
        .single();
      setCurrentUser({
        id: user.id,
        name: prof?.full_name || user.email?.split('@')[0] || 'Team Member',
      });
    }

    const [chRes, msgRes] = await Promise.all([
      supabase.from('chat_channels').select('*').order('created_at', { ascending: true }),
      supabase.from('chat_messages').select('*').order('created_at', { ascending: true }),
    ]);

    const chList = (chRes.data as ChatChannel[]) || [];
    setChannels(chList);
    setMessages((msgRes.data as ChatMessage[]) || []);
    if (!activeChannelId && chList.length > 0) {
      setActiveChannelId(chList[0].id);
    }
  };

  useEffect(() => {
    loadInitial();
    const supabase = createClient();
    const sub = supabase
      .channel('nbl-chat-realtime')
      .on(
        'postgres_changes',
        { event: '*', schema: 'public', table: 'chat_messages' },
        (payload) => {
          if (payload.eventType === 'INSERT') {
            setMessages((prev) => [...prev, payload.new as ChatMessage]);
          } else if (payload.eventType === 'UPDATE') {
            setMessages((prev) =>
              prev.map((m) => (m.id === payload.new.id ? (payload.new as ChatMessage) : m))
            );
          }
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(sub);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, activeChannelId]);

  const activeChannel = useMemo(
    () => channels.find((c) => c.id === activeChannelId) || null,
    [channels, activeChannelId]
  );

  const channelMessages = useMemo(() => {
    const q = search.toLowerCase().trim();
    return messages.filter(
      (m) =>
        m.channel_id === activeChannelId &&
        (!q || m.content.toLowerCase().includes(q) || m.sender_name.toLowerCase().includes(q))
    );
  }, [messages, activeChannelId, search]);

  const pinnedMessages = useMemo(
    () => channelMessages.filter((m) => m.is_pinned),
    [channelMessages]
  );

  const unreadCount = (chanId: string) => {
    if (!currentUser) return 0;
    return messages.filter(
      (m) =>
        m.channel_id === chanId &&
        m.sender_id !== currentUser.id &&
        !(m.read_by || []).includes(currentUser.id)
    ).length;
  };

  const markChannelRead = async (chanId: string) => {
    setActiveChannelId(chanId);
    if (!currentUser) return;
    const supabase = createClient();
    const unread = messages.filter(
      (m) =>
        m.channel_id === chanId &&
        m.sender_id !== currentUser.id &&
        !(m.read_by || []).includes(currentUser.id)
    );
    for (const m of unread) {
      const nextRead = [...(m.read_by || []), currentUser.id];
      await supabase.from('chat_messages').update({ read_by: nextRead }).eq('id', m.id);
    }
  };

  const sendMessage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim() || !activeChannelId || !currentUser) return;
    const supabase = createClient();
    await supabase.from('chat_messages').insert({
      channel_id: activeChannelId,
      sender_id: currentUser.id,
      sender_name: currentUser.name,
      content: text.trim(),
      reply_to_id: replyTo?.id || null,
      read_by: [currentUser.id],
    });
    setText('');
    setReplyTo(null);
  };

  const handleFileShare = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !activeChannelId || !currentUser) return;
    setUploading(true);
    const supabase = createClient();
    const path = `chats/${activeChannelId}/${Date.now()}-${file.name}`;
    const { error } = await supabase.storage.from('nbl-files').upload(path, file);
    if (!error) {
      const { data: signed } = await supabase.storage
        .from('nbl-files')
        .createSignedUrl(path, 60 * 60 * 24 * 365);
      await supabase.from('chat_messages').insert({
        channel_id: activeChannelId,
        sender_id: currentUser.id,
        sender_name: currentUser.name,
        content: `Shared file: ${file.name}`,
        attachment_url: signed?.signedUrl || path,
        attachment_name: file.name,
        read_by: [currentUser.id],
      });
    }
    setUploading(false);
    e.target.value = '';
  };

  const togglePin = async (m: ChatMessage) => {
    const supabase = createClient();
    await supabase
      .from('chat_messages')
      .update({ is_pinned: !m.is_pinned })
      .eq('id', m.id);
  };

  const createChannel = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chanName.trim()) return;
    const supabase = createClient();
    const { data } = await supabase
      .from('chat_channels')
      .insert({ name: chanName.trim(), is_group: chanIsGroup })
      .select()
      .single();
    if (data) {
      const created = data as ChatChannel;
      setChannels([...channels, created]);
      setActiveChannelId(created.id);
    }
    setNewChanOpen(false);
    setChanName('');
  };

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight">Internal Chats</h1>
          <p className="text-sm text-zinc-500 dark:text-zinc-400">
            Private team conversations, group channels, pinned messages & file sharing.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setNewChanOpen(true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 hover:bg-indigo-500 px-4 py-2 text-xs font-semibold text-white"
        >
          <Plus className="h-4 w-4" />
          New Chat
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 h-[72vh]">
        {/* Channels Sidebar */}
        <div className="lg:col-span-4 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 p-3 space-y-2 overflow-y-auto">
          {channels.map((ch) => {
            const unread = unreadCount(ch.id);
            const active = ch.id === activeChannelId;
            return (
              <button
                key={ch.id}
                type="button"
                onClick={() => markChannelRead(ch.id)}
                className={`w-full flex items-center justify-between rounded-xl px-3.5 py-3 text-left transition-colors ${
                  active
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950'
                    : 'hover:bg-zinc-100 dark:hover:bg-zinc-800'
                }`}
              >
                <div className="flex items-center gap-2.5 min-w-0">
                  {ch.is_group ? (
                    <Hash className="h-4 w-4 shrink-0 text-indigo-400" />
                  ) : (
                    <User className="h-4 w-4 shrink-0 text-violet-400" />
                  )}
                  <span className="text-sm font-medium truncate">{ch.name}</span>
                </div>
                {unread > 0 && (
                  <span className="rounded-full bg-indigo-500 px-2 py-0.5 text-[10px] font-bold text-white">
                    {unread}
                  </span>
                )}
              </button>
            );
          })}
          {channels.length === 0 && (
            <p className="text-xs text-zinc-500 text-center py-8">
              Create a channel or DM to start chatting.
            </p>
          )}
        </div>

        {/* Message Thread */}
        <div className="lg:col-span-8 rounded-2xl border border-zinc-200 dark:border-zinc-800 bg-white dark:bg-zinc-900/60 flex flex-col overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between gap-3 border-b border-zinc-200 dark:border-zinc-800 px-5 py-3">
            <span className="text-sm font-semibold">
              {activeChannel ? `${activeChannel.is_group ? '#' : ''}${activeChannel.name}` : 'Select a chat'}
            </span>
            <div className="relative w-48">
              <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 h-3.5 w-3.5 text-zinc-400" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search messages..."
                className="w-full rounded-lg border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 pl-8 pr-2.5 py-1 text-xs"
              />
            </div>
          </div>

          {/* Pinned Banner */}
          {pinnedMessages.length > 0 && (
            <div className="border-b border-amber-500/20 bg-amber-500/10 px-5 py-2 text-xs text-amber-600 dark:text-amber-300 flex items-center gap-2">
              <Pin className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">
                Pinned: <strong>{pinnedMessages[pinnedMessages.length - 1].sender_name}:</strong>{' '}
                {pinnedMessages[pinnedMessages.length - 1].content}
              </span>
            </div>
          )}

          {/* Messages */}
          <div className="flex-1 overflow-y-auto p-5 space-y-3">
            {channelMessages.map((m) => {
              const isMe = m.sender_id === currentUser?.id;
              const parentMsg = m.reply_to_id
                ? messages.find((x) => x.id === m.reply_to_id)
                : null;
              return (
                <div
                  key={m.id}
                  className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
                >
                  <div
                    className={`max-w-[78%] rounded-2xl px-4 py-2.5 text-xs space-y-1 ${
                      isMe
                        ? 'bg-indigo-600 text-white'
                        : 'bg-zinc-100 dark:bg-zinc-800 text-zinc-900 dark:text-zinc-100'
                    }`}
                  >
                    <div className="flex items-center justify-between gap-4 text-[10px] opacity-75">
                      <span className="font-semibold">{m.sender_name}</span>
                      <span>{formatDateTime(m.created_at)}</span>
                    </div>
                    {parentMsg && (
                      <div className="rounded-lg bg-black/15 px-2 py-1 text-[10px] italic truncate">
                        Replying to {parentMsg.sender_name}: {parentMsg.content}
                      </div>
                    )}
                    <p className="leading-relaxed whitespace-pre-wrap">{m.content}</p>
                    {m.attachment_url && (
                      <a
                        href={m.attachment_url}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-block underline text-[11px] pt-1"
                      >
                        📎 {m.attachment_name || 'Attachment'}
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2 mt-1 px-1 text-[10px] text-zinc-400">
                    <button
                      type="button"
                      onClick={() => setReplyTo(m)}
                      className="hover:text-indigo-500 inline-flex items-center gap-0.5"
                    >
                      <Reply className="h-3 w-3" /> Reply
                    </button>
                    <button
                      type="button"
                      onClick={() => togglePin(m)}
                      className={`hover:text-amber-500 inline-flex items-center gap-0.5 ${
                        m.is_pinned ? 'text-amber-500' : ''
                      }`}
                    >
                      <Pin className="h-3 w-3" /> {m.is_pinned ? 'Unpin' : 'Pin'}
                    </button>
                  </div>
                </div>
              );
            })}
            <div ref={endRef} />
          </div>

          {/* Reply preview */}
          {replyTo && (
            <div className="flex items-center justify-between border-t border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-4 py-1.5 text-xs">
              <span className="truncate text-zinc-500">
                Replying to <strong>{replyTo.sender_name}</strong>: {replyTo.content}
              </span>
              <button type="button" onClick={() => setReplyTo(null)}>
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          )}

          {/* Input */}
          <form
            onSubmit={sendMessage}
            className="flex items-center gap-2 border-t border-zinc-200 dark:border-zinc-800 p-3"
          >
            <label className="rounded-xl p-2 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800 cursor-pointer">
              <Paperclip className="h-4 w-4" />
              <input
                type="file"
                onChange={handleFileShare}
                disabled={!activeChannelId || uploading}
                className="hidden"
              />
            </label>
            <input
              type="text"
              value={text}
              onChange={(e) => setText(e.target.value)}
              disabled={!activeChannelId}
              placeholder={
                uploading ? 'Uploading attachment...' : 'Write an internal message...'
              }
              className="flex-1 rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-950 px-3.5 py-2 text-sm focus:border-indigo-500 focus:outline-none"
            />
            <button
              type="submit"
              disabled={!activeChannelId || !text.trim()}
              className="rounded-xl bg-indigo-600 hover:bg-indigo-500 p-2.5 text-white disabled:opacity-40"
            >
              <Send className="h-4 w-4" />
            </button>
          </form>
        </div>
      </div>

      <ModalDialog open={newChanOpen} onClose={() => setNewChanOpen(false)} title="New Conversation">
        <form onSubmit={createChannel} className="space-y-4">
          <div>
            <label className="block text-xs font-medium mb-1">Channel / Person Name *</label>
            <input
              type="text"
              required
              value={chanName}
              onChange={(e) => setChanName(e.target.value)}
              placeholder="e.g. design-team or Aarav"
              className="w-full rounded-xl border border-zinc-200 dark:border-zinc-800 bg-zinc-50 dark:bg-zinc-900 px-3 py-2 text-sm"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium">
            <input
              type="checkbox"
              checked={chanIsGroup}
              onChange={(e) => setChanIsGroup(e.target.checked)}
            />
            Group Channel (uncheck for 1:1 Private DM)
          </label>
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setNewChanOpen(false)}
              className="rounded-xl border border-zinc-200 dark:border-zinc-800 px-4 py-2 text-xs"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-xl bg-indigo-600 px-5 py-2 text-xs font-semibold text-white"
            >
              Create
            </button>
          </div>
        </form>
      </ModalDialog>
    </div>
  );
}
