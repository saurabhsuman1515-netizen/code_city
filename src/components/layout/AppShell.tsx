'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import {
  Activity,
  BarChart3,
  Bell,
  Building2,
  Compass,
  Download,
  FileText,
  GitBranch,
  LayoutDashboard,
  LogIn,
  Menu,
  Search,
  Settings,
  Sparkles,
  X,
} from 'lucide-react';
import { CodeCityLogo } from '@/components/brand/CodeCityLogo';
import { UserAvatar } from '@/components/auth/UserAvatar';
import { useAuth } from '@/components/auth/AuthProvider';
import { usePwa } from '@/components/pwa/PwaProvider';
import { DEMO_REPO_ID } from '@/lib/demo-data';
import { cn } from '@/lib/utils';

interface AppShellProps {
  children: React.ReactNode;
  activeRepoId?: string;
  pageTitle?: string;
  fullBleed?: boolean;
}

export function AppShell({
  children,
  activeRepoId = DEMO_REPO_ID,
  pageTitle,
  fullBleed = false,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, supabaseEnabled } = useAuth();
  const { canInstall, promptInstall, online } = usePwa();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [showNotif, setShowNotif] = useState(false);

  const navItems = [
    { label: 'Overview', href: '/dashboard', icon: LayoutDashboard, match: pathname === '/dashboard' },
    { label: 'My Code Cities', href: `/city/${activeRepoId}`, icon: Building2, match: pathname.startsWith('/city/') },
    { label: 'Repository Analysis', href: '/analyze', icon: Compass, match: pathname === '/analyze' },
    { label: 'Analytics', href: `/analytics/${activeRepoId}`, icon: BarChart3, match: pathname.startsWith('/analytics/') },
    { label: 'AI City Architect', href: `/assistant/${activeRepoId}`, icon: Sparkles, match: pathname.startsWith('/assistant/') },
    { label: 'Reports', href: `/reports/${activeRepoId}`, icon: FileText, match: pathname.startsWith('/reports/') },
    { label: 'Settings', href: '/settings', icon: Settings, match: pathname === '/settings' },
  ];

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    const q = searchQuery.trim();
    if (!q) return;
    router.push(`/analyze?repo=${encodeURIComponent(q)}`);
    setSearchQuery('');
  };

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between bg-[#080D0A]">
      <div>
        <div className="flex h-16 items-center justify-between border-b border-white/[0.07] px-5">
          <Link href="/" className="hover:opacity-90">
            <CodeCityLogo size="sm" />
          </Link>
          <button
            onClick={() => setDrawerOpen(false)}
            className="rounded p-1 text-[#9BAE9F] hover:text-white lg:hidden"
            aria-label="Close sidebar"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <nav className="mt-4 space-y-1 px-3" aria-label="Workspace navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <Link
                key={item.label}
                href={item.href}
                onClick={() => setDrawerOpen(false)}
                className={cn(
                  'flex items-center gap-3 rounded-md px-3 py-2 text-[13.5px] transition-colors',
                  item.match
                    ? 'bg-[#102018] font-medium text-[#F3F7F4] border border-[#1F9D68]/25'
                    : 'text-[#8FA395] hover:bg-white/[0.03] hover:text-[#F3F7F4] border border-transparent'
                )}
              >
                <Icon
                  className={cn(
                    'h-4 w-4 shrink-0',
                    item.match ? 'text-[#34C785]' : 'text-[#6B8072]'
                  )}
                />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="space-y-3 border-t border-white/[0.07] p-4">
        {canInstall && (
          <button
            type="button"
            onClick={promptInstall}
            className="flex w-full items-center justify-center gap-2 rounded-md border border-[#1F9D68]/35 bg-[#0E261B] px-3 py-2 text-xs font-medium text-[#AEE8CA] transition hover:bg-[#143726]"
          >
            <Download className="h-3.5 w-3.5" />
            Install CodeCity
          </button>
        )}

        <div className="flex items-center justify-between text-[11px] text-[#708577]">
          <span className="inline-flex items-center gap-1.5">
            <span
              className={cn(
                'h-1.5 w-1.5 rounded-full',
                online ? 'bg-[#34C785]' : 'bg-[#D4A853]'
              )}
            />
            {online ? 'Connected' : 'Offline shell'}
          </span>
          <span className="font-mono text-[10px] uppercase tracking-wider text-[#5A6F61]">
            v1.0
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex min-h-screen bg-[#060A08] text-[#F3F7F4]">
      {/* Desktop Left Sidebar */}
      <aside className="no-print hidden w-60 shrink-0 border-r border-white/[0.07] lg:block">
        <div className="sticky top-0 h-screen">{sidebarContent}</div>
      </aside>

      {/* Mobile Drawer */}
      {drawerOpen && (
        <div className="no-print fixed inset-0 z-50 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setDrawerOpen(false)}
          />
          <aside className="relative z-10 w-64 max-w-[82vw] border-r border-white/10">
            {sidebarContent}
          </aside>
        </div>
      )}

      {/* Main Column */}
      <div className="flex min-w-0 flex-1 flex-col">
        {/* Top Navigation */}
        <header className="no-print sticky top-0 z-30 flex h-16 shrink-0 items-center justify-between gap-4 border-b border-white/[0.07] bg-[#060A08]/90 px-4 backdrop-blur-md sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            <button
              type="button"
              onClick={() => setDrawerOpen(true)}
              className="rounded-md p-2 text-[#9BAE9F] hover:bg-white/5 hover:text-white lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>

            <form
              onSubmit={handleSearch}
              className="relative hidden w-64 items-center sm:flex md:w-80"
            >
              <Search className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-[#637569]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Analyze owner/repo or GitHub URL..."
                className="w-full rounded-md border border-white/[0.08] bg-[#0B110E] py-1.5 pl-9 pr-3 text-xs text-[#F3F7F4] placeholder-[#5F7366] transition focus:border-[#1F9D68]/60 focus:outline-none"
              />
            </form>

            {pageTitle && (
              <span className="truncate font-display text-sm font-medium text-[#CFE0D5] sm:hidden">
                {pageTitle}
              </span>
            )}
          </div>

          <div className="flex items-center gap-2.5 sm:gap-3.5">
            {/* GitHub connection status */}
            <Link
              href="/settings"
              className="hidden items-center gap-1.5 rounded-md border border-white/[0.08] bg-[#0B110E] px-2.5 py-1 text-[11.5px] text-[#9BAE9F] transition hover:border-white/15 hover:text-[#F3F7F4] md:inline-flex"
            >
              <GitBranch className="h-3.5 w-3.5 text-[#34C785]" />
              <span>
                {user?.provider === 'github'
                  ? 'GitHub OAuth'
                  : supabaseEnabled
                  ? 'Public API'
                  : 'Public GitHub'}
              </span>
            </Link>

            {/* Notifications */}
            <div className="relative">
              <button
                type="button"
                onClick={() => setShowNotif(!showNotif)}
                className="relative rounded-md p-2 text-[#8FA395] transition hover:bg-white/[0.04] hover:text-white"
                aria-label="Notifications"
              >
                <Bell className="h-4 w-4" />
                <span className="absolute right-2 top-2 h-1.5 w-1.5 rounded-full bg-[#34C785]" />
              </button>
              {showNotif && (
                <div className="absolute right-0 mt-2 w-72 rounded-lg border border-white/10 bg-[#0B110E] p-3.5 text-xs shadow-2xl">
                  <div className="mb-2 flex items-center justify-between text-[#F3F7F4]">
                    <span className="font-medium">Workspace Signals</span>
                    <Activity className="h-3.5 w-3.5 text-[#34C785]" />
                  </div>
                  <p className="leading-relaxed text-[#8FA395]">
                    CodeCity scans public repositories directly through GitHub REST API.
                    Connect optional keys in Settings to unlock higher quotas and Gemini AI synthesis.
                  </p>
                </div>
              )}
            </div>

            {/* User profile */}
            <Link
              href={user ? '/settings' : '/login'}
              aria-label={user ? `Account for ${user.name}` : 'Sign in'}
              className="flex items-center gap-2 rounded-md border border-white/[0.08] bg-[#0B110E] px-2.5 py-1.5 text-xs text-[#CFE0D5] transition hover:border-white/20"
            >
              {user ? (
                <>
                  <UserAvatar user={user} />
                  <span className="hidden sm:inline">{user.name}</span>
                </>
              ) : (
                <>
                  <LogIn className="h-4 w-4 sm:hidden" aria-hidden="true" />
                  <span className="hidden sm:inline">Sign in</span>
                </>
              )}
            </Link>
          </div>
        </header>

        {/* Page Body */}
        <main className={cn('min-w-0 flex-1', fullBleed ? 'flex flex-col' : 'px-4 py-6 sm:px-6 lg:px-8')}>
          {children}
        </main>
      </div>
    </div>
  );
}
