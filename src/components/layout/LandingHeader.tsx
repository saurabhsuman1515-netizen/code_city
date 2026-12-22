'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Menu, X } from 'lucide-react';
import { CodeCityLogo } from '@/components/brand/CodeCityLogo';
import { UserAvatar } from '@/components/auth/UserAvatar';
import { useAuth } from '@/components/auth/AuthProvider';

export function LandingHeader() {
  const [open, setOpen] = useState(false);
  const { user } = useAuth();

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.07] bg-[#060A08]/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-5 sm:px-8">
        <Link href="/" className="transition-opacity hover:opacity-90">
          <CodeCityLogo size="sm" />
        </Link>

        <nav className="hidden items-center gap-7 text-sm text-[#9BAE9F] md:flex">
          <a href="#how-it-works" className="transition-colors hover:text-[#F3F7F4]">
            How it works
          </a>
          <a href="#capabilities" className="transition-colors hover:text-[#F3F7F4]">
            Capabilities
          </a>
          <a href="#architect" className="transition-colors hover:text-[#F3F7F4]">
            AI Architect
          </a>
          <a href="#pricing" className="transition-colors hover:text-[#F3F7F4]">
            Pricing
          </a>
        </nav>

        <div className="hidden items-center gap-3 md:flex">
          <Link
            href={user ? '/dashboard' : '/login'}
            aria-label={user ? `Open ${user.name}'s workspace` : 'Sign in'}
            className="flex items-center gap-2 px-2.5 py-1.5 text-sm text-[#CFE0D5] transition-colors hover:text-white"
          >
            {user ? (
              <>
                <UserAvatar user={user} size="md" />
                <span className="max-w-28 truncate">{user.name}</span>
              </>
            ) : (
              'Sign in'
            )}
          </Link>
          <Link
            href="/analyze"
            className="rounded-md bg-[#1F9D68] px-4 py-2 text-sm font-medium text-[#060A08] transition-colors hover:bg-[#34C785]"
          >
            Explore Codebase
          </Link>
        </div>

        <div className="flex items-center gap-1 md:hidden">
          {user && (
            <Link href="/dashboard" aria-label={`Open ${user.name}'s workspace`} className="rounded-full focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#34C785]">
              <UserAvatar user={user} size="md" />
            </Link>
          )}
          <button
            type="button"
            onClick={() => setOpen(!open)}
            aria-expanded={open}
            aria-controls="landing-mobile-navigation"
            className="rounded-md p-2 text-[#9BAE9F] hover:text-white"
            aria-label="Toggle navigation menu"
          >
            {open ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      <div
        id="landing-mobile-navigation"
        hidden={!open}
        className="border-t border-white/[0.07] bg-[#0B110E] px-5 py-4 md:hidden"
      >
          <div className="flex flex-col gap-3 text-sm text-[#CFE0D5]">
            <a href="#how-it-works" onClick={() => setOpen(false)}>How it works</a>
            <a href="#capabilities" onClick={() => setOpen(false)}>Capabilities</a>
            <a href="#architect" onClick={() => setOpen(false)}>AI Architect</a>
            <a href="#pricing" onClick={() => setOpen(false)}>Pricing</a>
            <div className="mt-2 flex flex-col gap-2 border-t border-white/10 pt-3">
              <Link href={user ? '/dashboard' : '/login'} onClick={() => setOpen(false)} className="flex items-center gap-2 py-1.5">
                {user && <UserAvatar user={user} />}
                {user ? user.name : 'Sign in'}
              </Link>
              <Link
                href="/analyze"
                onClick={() => setOpen(false)}
                className="rounded-md bg-[#1F9D68] px-4 py-2 text-center font-medium text-[#060A08]"
              >
                Explore Your Codebase
              </Link>
            </div>
          </div>
      </div>
    </header>
  );
}
