'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  LayoutDashboard,
  Users,
  Wallet,
  BookOpenCheck,
  FolderKanban,
  FileText,
  MessageSquare,
  CheckSquare,
  CalendarDays,
  BarChart3,
  Files,
  Settings,
  Sun,
  Moon,
  LogOut,
  Menu,
  X,
  ShieldCheck,
  Scale,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { useTheme } from './ThemeProvider';
import { NordLogo } from './NordLogo';
import type { Profile } from '@/lib/types';

const NAV_ITEMS = [
  { label: 'Overview', href: '/', icon: LayoutDashboard },
  { label: 'Clients', href: '/clients', icon: Users },
  { label: 'Finance & Money', href: '/finance', icon: Wallet },
  { label: 'Client Ledgers', href: '/ledgers', icon: BookOpenCheck },
  { label: 'Profit Split', href: '/partnership', icon: Scale },
  { label: 'Projects', href: '/projects', icon: FolderKanban },
  { label: 'Notes', href: '/notes', icon: FileText },
  { label: 'Chats', href: '/chats', icon: MessageSquare },
  { label: 'Tasks', href: '/tasks', icon: CheckSquare },
  { label: 'Calendar', href: '/calendar', icon: CalendarDays },
  { label: 'Analytics', href: '/analytics', icon: BarChart3 },
  { label: 'Documents', href: '/documents', icon: Files },
  { label: 'Settings', href: '/settings', icon: Settings },
];

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { theme, toggleTheme } = useTheme();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [todayRemindersCount, setTodayRemindersCount] = useState(0);

  const isAuthRoute =
    pathname.startsWith('/login') ||
    pathname.startsWith('/reset-password') ||
    pathname.startsWith('/invite');

  useEffect(() => {
    if (isAuthRoute) return;
    const supabase = createClient();
    const todayIso = new Date().toISOString().slice(0, 10);

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        supabase
          .from('profiles')
          .select('*')
          .eq('id', user.id)
          .single()
          .then(({ data }) => {
            if (data) setProfile(data as Profile);
          });
      }
    });

    Promise.all([
      supabase.from('calendar_events').select('*').eq('event_date', todayIso),
      supabase.from('tasks').select('*').eq('due_date', todayIso),
    ]).then(([ceRes, tRes]) => {
      const ceCount = ((ceRes.data as any[]) || []).filter(
        (x) => !x.completed && x.notify_on_day !== false
      ).length;
      const tCount = ((tRes.data as any[]) || []).filter((x) => !x.completed).length;
      setTodayRemindersCount(ceCount + tCount);
    });
  }, [isAuthRoute, pathname]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  if (isAuthRoute) {
    return <>{children}</>;
  }

  const handleSignOut = async () => {
    const supabase = createClient();
    await supabase.auth.signOut();
    router.push('/login');
    router.refresh();
  };

  const SidebarContent = (
    <div className="flex h-full flex-col justify-between bg-white dark:bg-zinc-950 border-r border-zinc-200 dark:border-zinc-800/80">
      <div>
        {/* Brand Header */}
        <div className="flex items-center justify-between px-5 py-5 border-b border-zinc-200/70 dark:border-zinc-800/70">
          <Link href="/" className="flex items-center gap-3 group">
            <NordLogo size={36} className="shrink-0 drop-shadow-[0_0_12px_rgba(139,92,246,0.35)]" />
            <div>
              <span className="block text-sm font-extrabold tracking-[0.14em] leading-none">
                <span className="text-zinc-950 dark:text-white">NORD</span>
                <span className="text-violet-500">HQ</span>
              </span>
              <span className="block mt-1 text-[10px] font-medium text-zinc-500 dark:text-zinc-400">
                Business OS
              </span>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            className="lg:hidden rounded-lg p-1.5 text-zinc-500 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Close navigation"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Navigation */}
        <nav className="px-3 py-4 space-y-0.5 overflow-y-auto max-h-[calc(100vh-175px)]" aria-label="Primary">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === '/' ? pathname === '/' : pathname.startsWith(item.href);

            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-all duration-150 ${
                  active
                    ? 'bg-zinc-950 text-white dark:bg-white dark:text-zinc-950 shadow-sm'
                    : 'text-zinc-600 hover:bg-zinc-100 hover:text-zinc-950 dark:text-zinc-400 dark:hover:bg-zinc-900 dark:hover:text-zinc-100'
                }`}
              >
                <Icon
                  className={`h-4 w-4 shrink-0 ${
                    active ? 'text-indigo-400 dark:text-indigo-600' : ''
                  }`}
                />
                <span className="truncate flex-1">{item.label}</span>
                {item.href === '/calendar' && todayRemindersCount > 0 && (
                  <span className="rounded-full bg-rose-500 px-1.5 py-0.5 text-[10px] font-bold text-white leading-none">
                    {todayRemindersCount}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>
      </div>

      {/* Footer Profile + Actions */}
      <div className="border-t border-zinc-200 dark:border-zinc-800/80 p-3 space-y-2">
        <div className="flex items-center gap-2.5 rounded-xl bg-zinc-50 dark:bg-zinc-900/70 px-3 py-2.5">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-600 dark:text-indigo-400 font-semibold text-xs">
            {profile?.full_name?.slice(0, 2).toUpperCase() || 'NB'}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-semibold text-zinc-900 dark:text-zinc-100">
              {profile?.full_name || 'Authorized User'}
            </p>
            <p className="flex items-center gap-1 text-[10px] uppercase tracking-wider text-zinc-500 dark:text-zinc-400">
              <ShieldCheck className="h-3 w-3 text-indigo-500" />
              {profile?.role || 'member'}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={toggleTheme}
            className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs font-medium text-zinc-700 dark:text-zinc-300 hover:bg-zinc-100 dark:hover:bg-zinc-900 transition-colors"
            aria-label="Toggle color theme"
          >
            {theme === 'dark' ? <Sun className="h-3.5 w-3.5" /> : <Moon className="h-3.5 w-3.5" />}
            <span>{theme === 'dark' ? 'Light' : 'Dark'}</span>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="flex items-center justify-center gap-1.5 rounded-xl border border-zinc-200 dark:border-zinc-800 px-3 py-2 text-xs font-medium text-zinc-600 dark:text-zinc-400 hover:bg-red-50 hover:text-red-600 hover:border-red-200 dark:hover:bg-red-950/30 dark:hover:text-red-400 dark:hover:border-red-900/50 transition-colors"
            title="Sign out"
          >
            <LogOut className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen flex bg-zinc-50 dark:bg-zinc-950 text-zinc-950 dark:text-zinc-50">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {SidebarContent}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/50 backdrop-blur-xs"
            onClick={() => setMobileOpen(false)}
          />
          <div className="relative z-10 w-68 max-w-[85vw] h-full">{SidebarContent}</div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Mobile Topbar */}
        <header className="lg:hidden sticky top-0 z-30 flex items-center justify-between border-b border-zinc-200 dark:border-zinc-800 bg-white/90 dark:bg-zinc-950/90 backdrop-blur-md px-4 py-3">
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className="rounded-lg p-2 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Open navigation"
          >
            <Menu className="h-5 w-5" />
          </button>
          <span className="flex items-center gap-2 text-xs font-extrabold tracking-[0.14em]">
            <NordLogo size={24} />
            <span>
              <span className="text-zinc-950 dark:text-white">NORD</span>
              <span className="text-violet-500">HQ</span>
            </span>
          </span>
          <button
            type="button"
            onClick={toggleTheme}
            className="rounded-lg p-2 text-zinc-700 dark:text-zinc-200 hover:bg-zinc-100 dark:hover:bg-zinc-800"
            aria-label="Toggle theme"
          >
            {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
          </button>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-[1600px] w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
