'use client';

import React from 'react';
import Link from 'next/link';
import { WifiOff } from 'lucide-react';
import { CodeCityLogo } from '@/components/brand/CodeCityLogo';

export default function OfflinePage() {
  return (
    <div className="flex min-h-screen flex-col items-center justify-center bg-[#060A08] px-6 text-center">
      <CodeCityLogo size="md" className="mb-8" />
      <div className="mb-4 flex h-12 w-12 items-center justify-center rounded-full border border-[#D4A853]/35 bg-[#151A13] text-[#D4A853]">
        <WifiOff className="h-5 w-5" />
      </div>
      <h1 className="font-display text-2xl font-semibold text-[#F3F7F4]">
        You&apos;re offline
      </h1>
      <p className="mt-2 max-w-md text-sm leading-relaxed text-[#8FA395]">
        The CodeCity application shell is available offline. You can explore previously
        saved public city snapshots and the built-in sample architecture. Live GitHub
        scanning resumes automatically when connectivity returns.
      </p>
      <div className="mt-6 flex flex-wrap justify-center gap-3">
        <Link
          href="/dashboard"
          className="rounded-md bg-[#1F9D68] px-4 py-2 text-xs font-medium text-[#060A08]"
        >
          Open Dashboard
        </Link>
        <Link
          href="/city/demo--living-arch"
          className="rounded-md border border-white/15 px-4 py-2 text-xs text-[#DCE9E0]"
        >
          Explore Sample City
        </Link>
      </div>
    </div>
  );
}
