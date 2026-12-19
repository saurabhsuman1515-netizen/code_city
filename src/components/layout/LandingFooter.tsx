import React from 'react';
import Link from 'next/link';
import { CodeCityLogo } from '@/components/brand/CodeCityLogo';

export function LandingFooter() {
  return (
    <footer className="border-t border-white/[0.08] bg-[#060A08]">
      <div className="mx-auto grid max-w-7xl grid-cols-1 gap-10 px-5 py-14 sm:grid-cols-2 sm:px-8 lg:grid-cols-4">
        <div className="lg:col-span-2">
          <CodeCityLogo size="md" showTagline />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-[#7E9284]">
            A spatial architecture explorer that maps repositories, modules, churn,
            and technical debt into an interactive living city.
          </p>
        </div>

        <div>
          <h4 className="text-xs font-medium uppercase tracking-[0.12em] text-[#9BAE9F]">
            Platform
          </h4>
          <ul className="mt-4 space-y-2.5 text-sm text-[#7E9284]">
            <li><Link href="/dashboard" className="hover:text-[#F3F7F4]">Dashboard</Link></li>
            <li><Link href="/analyze" className="hover:text-[#F3F7F4]">Repository Analysis</Link></li>
            <li><Link href="/city/demo--living-arch" className="hover:text-[#F3F7F4]">Sample 3D City</Link></li>
            <li><Link href="/analytics/demo--living-arch" className="hover:text-[#F3F7F4]">Analytics</Link></li>
          </ul>
        </div>

        <div>
          <h4 className="text-xs font-medium uppercase tracking-[0.12em] text-[#9BAE9F]">
            About & Legal
          </h4>
          <ul className="mt-4 space-y-2.5 text-sm text-[#7E9284]">
            <li><Link href="/privacy" className="hover:text-[#F3F7F4]">Privacy</Link></li>
            <li><Link href="/terms" className="hover:text-[#F3F7F4]">Terms</Link></li>
            <li>
              <a
                href="https://github.com/saurabhsuman1515-netizen/code_city/issues"
                target="_blank"
                rel="noopener noreferrer"
                className="hover:text-[#F3F7F4]"
              >
                Contact
              </a>
            </li>
            <li><Link href="/settings" className="hover:text-[#F3F7F4]">Settings</Link></li>
          </ul>
        </div>
      </div>
      <div className="border-t border-white/[0.06] py-5">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-2 px-5 text-xs text-[#637569] sm:flex-row sm:items-center sm:px-8">
          <span>© {new Date().getFullYear()} CodeCity. Built for engineering clarity.</span>
          <span>Installable PWA · GitHub REST Integration · Deterministic 3D Engine</span>
        </div>
      </div>
    </footer>
  );
}
