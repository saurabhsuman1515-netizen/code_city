'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowRight,
  Building2,
  ChevronDown,
  GitBranch,
  Github,
  Layers,
  Lightbulb,
  Play,
  ScanLine,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import Image from 'next/image';
import { WaitlistForm } from '@/components/billing/SubscriptionControls';
import { LandingHeader } from '@/components/layout/LandingHeader';
import { LandingFooter } from '@/components/layout/LandingFooter';
import { WebGLBoundary, useWebGLSupport } from '@/components/ui/WebGLBoundary';
import { INTRO_PLAYED_SESSION_KEY, IntroStory } from '@/components/intro/IntroStory';
import { normalizeGitHubRepoInput } from '@/lib/utils';

const HeroEcosystemScene = dynamic(
  () => import('@/components/city/HeroEcosystemScene').then((m) => m.HeroEcosystemScene),
  { ssr: false }
);

const FAQS = [
  {
    q: 'Does CodeCity use real GitHub repository data?',
    a: 'Yes. Entering any public GitHub URL connects directly to the GitHub REST API, reads the directory tree, downloads sampled source files for static complexity metrics, inspects commit history for churn, and computes deterministic 3D coordinates.',
  },
  {
    q: 'What does a high risk score actually mean?',
    a: 'A risk score runs from 0 to 100 and combines five signals: complexity (30%), churn (25%), size (20%), bug-fix history (15%), and dependency coupling (10%). Higher scores mean a module is more likely to cause maintenance trouble; they do not mean the code is broken or definitely contains a bug. When important signals are unavailable, CodeCity reports “Insufficient Data” instead of presenting a fabricated score.',
  },
  {
    q: 'Are private repositories kept secure?',
    a: 'Public-repository sign-in requests only the GitHub `read:user` scope. Private repository access is separate: the optional “Connect private repositories” action requests the broad `repo` scope. Source files are fetched for analysis and never persisted. Derived private scan data can be saved to your Supabase account when signed in, but private data is excluded from guest localStorage and the offline/service-worker cache. Supabase Auth stores your sign-in session, which can include a GitHub provider token; if that token is lost, CodeCity asks you to reconnect.',
  },
  {
    q: 'What happens if the AI API is unavailable?',
    a: 'The deterministic local analysis engine takes over. It answers from the measured scan metrics already available in the city; the 3D view, risk scores, analytics, and reports continue to work without the AI API.',
  },
];

const SCORING_WEIGHTS = [
  { label: 'Complexity', pct: 30, color: '#34C785' },
  { label: 'Churn', pct: 25, color: '#4BA6A8' },
  { label: 'Size', pct: 20, color: '#7AA689' },
  { label: 'Bug-fix history', pct: 15, color: '#D4743B' },
  { label: 'Dependency coupling', pct: 10, color: '#D4A853' },
];

export default function LandingPage() {
  const router = useRouter();
  const [repoInput, setRepoInput] = useState('');
  const [repoInputError, setRepoInputError] = useState('');
  const [introRunId, setIntroRunId] = useState(0);
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [isMobile, setIsMobile] = useState(false);
  const [heroInteracting, setHeroInteracting] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(true);
  const webglSupported = useWebGLSupport();

  useEffect(() => {
    const mobileQuery = window.matchMedia('(max-width: 767px)');
    const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
    const updatePreferences = () => {
      setIsMobile(mobileQuery.matches);
      setReducedMotion(motionQuery.matches);
    };
    updatePreferences();
    try {
      if (!window.sessionStorage.getItem(INTRO_PLAYED_SESSION_KEY)) {
        window.sessionStorage.setItem(INTRO_PLAYED_SESSION_KEY, 'true');
        setIntroRunId(1);
      }
    } catch (error) {
      console.warn('Could not read the intro playback preference.', error);
    }
    mobileQuery.addEventListener('change', updatePreferences);
    motionQuery.addEventListener('change', updatePreferences);
    return () => {
      mobileQuery.removeEventListener('change', updatePreferences);
      motionQuery.removeEventListener('change', updatePreferences);
    };
  }, []);

  const handleQuickAnalyze = (e: React.FormEvent) => {
    e.preventDefault();
    const repositoryUrl = normalizeGitHubRepoInput(repoInput);
    if (!repositoryUrl) {
      setRepoInputError('Enter a GitHub repository URL, such as github.com/facebook/react.');
      return;
    }
    setRepoInputError('');
    router.push(`/analyze?repo=${encodeURIComponent(repositoryUrl)}`);
  };

  const handleReplayIntro = () => {
    try {
      window.sessionStorage.setItem(INTRO_PLAYED_SESSION_KEY, 'true');
    } catch (error) {
      console.warn('Could not save the intro playback preference.', error);
    }
    setIntroRunId((runId) => runId + 1);
  };

  return (
    <div className="min-h-screen bg-[#060A08] text-[#F3F7F4]">
      <LandingHeader />

      <main>
        {/* Hero — asymmetrical editorial layout with interactive 3D ecosystem */}
        <section className="relative overflow-hidden border-b border-white/[0.07] forest-grain">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute right-[-10%] top-[-18%] h-[560px] w-[560px] rounded-full opacity-30 blur-[110px]"
            style={{
              background:
                'radial-gradient(circle, rgba(31,157,104,0.38) 0%, rgba(14,59,40,0.12) 55%, transparent 72%)',
            }}
          />

          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-5 py-16 sm:px-8 lg:grid-cols-12 lg:gap-10 lg:py-24">
            <motion.div
              initial={false}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0, ease: [0.22, 1, 0.36, 1] }}
              className="lg:col-span-6"
            >
              <div className="inline-flex items-center gap-2 border-l-2 border-[#34C785] pl-3 text-xs tracking-[0.08em] text-[#9BAE9F] uppercase">
                Every Codebase Has a Living Story
              </div>

              <h1 className="mt-5 font-display text-4xl font-semibold leading-[1.06] tracking-[-0.02em] text-[#F3F7F4] sm:text-5xl lg:text-[58px]">
                See your codebase as a city.
              </h1>

              <p className="mt-6 max-w-lg text-[15.5px] leading-[1.68] text-[#9BAE9F]">
                Paste a GitHub link and find the risky files in seconds.
              </p>

              <div className="mt-8 hidden flex-wrap items-center gap-3.5 sm:flex">
                <Link
                  href="/analyze"
                  className="inline-flex items-center gap-2 rounded-md bg-[#1F9D68] px-5 py-3 text-sm font-medium text-[#060A08] transition hover:bg-[#34C785]"
                >
                  Explore Your Codebase
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href="#how-it-works"
                  className="inline-flex items-center gap-2 rounded-md border border-white/15 px-5 py-3 text-sm font-medium text-[#DCE9E0] transition hover:border-[#34C785]/45 hover:text-white"
                >
                  See How It Works
                </a>
              </div>

              {/* Direct GitHub repository input */}
              <form
                onSubmit={handleQuickAnalyze}
                className="mt-9 flex max-w-lg flex-col gap-2 sm:flex-row"
              >
                <div className="relative flex-1">
                  <GitBranch className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#637569]" />
                  <input
                    id="landing-repo-url"
                    type="text"
                    value={repoInput}
                    onChange={(e) => {
                      setRepoInput(e.target.value);
                      setRepoInputError('');
                    }}
                    placeholder="github.com/facebook/react"
                    aria-label="GitHub repository URL"
                    aria-invalid={Boolean(repoInputError)}
                    aria-describedby={repoInputError ? 'landing-repo-error' : undefined}
                    className="w-full rounded-md border border-white/12 bg-[#0B110E] py-2.5 pl-10 pr-3 font-mono text-xs text-[#F3F7F4] placeholder-[#5D7063] focus:border-[#1F9D68]/70 focus:outline-none"
                  />
                </div>
                <button
                  type="submit"
                  className="inline-flex items-center justify-center gap-2 rounded-md bg-[#1F9D68] px-4 py-2.5 text-xs font-medium text-[#060A08] transition hover:bg-[#34C785]"
                >
                  Analyze
                  <ArrowRight className="h-3.5 w-3.5" />
                </button>
                <Link
                  href="/city/demo--living-arch"
                  className="inline-flex items-center justify-center rounded-md border border-white/15 px-4 py-2.5 text-xs font-medium text-[#DCE9E0] transition hover:border-[#34C785]/45 hover:text-white"
                >
                  Try sample city
                </Link>
              </form>

              {repoInputError && (
                <p id="landing-repo-error" role="alert" className="mt-2 text-xs text-[#F0B5B5]">
                  {repoInputError}
                </p>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-[#6E8274]">
                <button
                  type="button"
                  onClick={handleReplayIntro}
                  className="inline-flex items-center gap-1.5 rounded-sm transition hover:text-[#CFE0D5] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#34C785]"
                >
                  <Play className="h-3 w-3 text-[#34C785]" />
                  Replay intro
                </button>
              </div>
            </motion.div>

            {/* Right visual: living 3D tree-to-city sculpture */}
            <div className="lg:col-span-6">
              <div
                className="relative h-[380px] w-full overflow-hidden rounded-xl border border-white/[0.08] bg-[#080D0A] sm:h-[460px]"
                role="group"
                aria-label="Interactive preview of a code city with emerald, terracotta, and cyan districts, dependency roads, and varied building heights"
              >
                <Image
                  src="/city-preview.svg"
                  alt=""
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 50vw"
                  className="object-cover"
                />
                <WebGLBoundary
                  fallback={
                    <p className="sr-only">
                      Interactive 3D preview is unavailable in this browser; the static city illustration is shown instead.
                    </p>
                  }
                >
                  {webglSupported === true && (
                    <HeroEcosystemScene
                      isMobile={isMobile}
                      mobileInteracting={heroInteracting}
                      reducedMotion={reducedMotion}
                    />
                  )}
                </WebGLBoundary>
                <IntroStory
                  key={introRunId}
                  runId={introRunId}
                  reducedMotion={reducedMotion}
                />
                {isMobile && webglSupported !== false && (
                  <div className="absolute right-4 top-4 z-10 flex flex-col items-end gap-1">
                    <button
                      type="button"
                      onClick={() => setHeroInteracting((active) => !active)}
                      aria-pressed={heroInteracting}
                      className="rounded-md border border-white/20 bg-[#080E0B]/95 px-3 py-2 text-xs font-medium text-[#DCE9E0] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#34C785]"
                    >
                      {heroInteracting ? 'Done' : 'Tap to orbit'}
                    </button>
                    <span className="rounded bg-[#080E0B]/90 px-2 py-1 text-[10px] text-[#CFE0D5]">
                      {heroInteracting ? 'Drag to rotate' : 'Swipe to scroll'}
                    </span>
                  </div>
                )}
                <div className="pointer-events-none absolute bottom-4 left-4 right-4 flex items-center justify-between text-[11px] text-[#7E9284]">
                  <span>Living ecosystem preview</span>
                  <span className="font-mono text-[#D4A853]">5 districts · {isMobile ? '17' : '31'} nodes</span>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Tree-to-City Mapping — clean editorial divider grid (no repetitive cards) */}
        <section id="how-it-works" className="border-b border-white/[0.07] py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#34C785]">
                From Living Tree to Architecture
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.015em] text-[#F3F7F4] sm:text-4xl">
                Every structural signal has a physical form.
              </h2>
              <p className="mt-3 text-[15px] leading-relaxed text-[#8FA395]">
                Just as branches organize a tree&apos;s canopy, directories shape a software city.
                Read your repository&apos;s health at a glance before opening a single file.
              </p>
            </div>

            <ol className="mt-10 grid grid-cols-1 gap-4 border-y border-white/[0.08] py-6 sm:grid-cols-3">
              {[
                { label: 'Paste URL', Icon: ScanLine },
                { label: 'City is generated', Icon: Building2 },
                { label: 'Get insights', Icon: Lightbulb },
              ].map(({ label, Icon }, index) => (
                <li key={label} className="flex items-center gap-3">
                  <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[#1F9D68]/35 bg-[#0D2117]">
                    <Icon className="h-4 w-4 text-[#34C785]" aria-hidden="true" />
                  </span>
                  <span>
                    <span className="block font-mono text-[10px] uppercase tracking-wider text-[#8FA395]">
                      Step 0{index + 1}
                    </span>
                    <span className="mt-0.5 block text-sm font-medium text-[#F3F7F4]">
                      {label}
                    </span>
                  </span>
                  {index < 2 && (
                    <ArrowRight className="ml-auto hidden h-4 w-4 text-[#4BA6A8] sm:block" aria-hidden="true" />
                  )}
                </li>
              ))}
            </ol>

            <div className="mt-12 grid grid-cols-1 gap-x-10 gap-y-8 border-t border-white/[0.08] pt-10 sm:grid-cols-2 lg:grid-cols-4">
              {[
                {
                  index: '01',
                  title: 'Districts & Folders',
                  body: 'Root directories and feature modules form distinct city quarters with independent health scores.',
                  accent: '#34C785',
                },
                {
                  index: '02',
                  title: 'Height & Density',
                  body: 'Building height reflects lines of code; footprint responds to branching complexity and coupling.',
                  accent: '#9BAE9F',
                },
                {
                  index: '03',
                  title: 'Health & Churn',
                  body: 'Emerald marks steady modules, terracotta and crimson surface potential debt, and brightness reveals active churn.',
                  accent: '#D4743B',
                },
                {
                  index: '04',
                  title: 'Dependency Roads',
                  body: 'Calm cyan arteries trace cross-district imports so tightly coupled hubs appear with golden crowns.',
                  accent: '#4BA6A8',
                },
              ].map((item) => (
                <div key={item.index} className="space-y-3">
                  <div className="flex items-center gap-3">
                    <span
                      className="font-mono text-xs tabular-nums"
                      style={{ color: item.accent }}
                    >
                      {item.index}
                    </span>
                    <span className="h-px flex-1 bg-white/[0.08]" />
                  </div>
                  <h3 className="font-display text-lg font-medium text-[#F3F7F4]">
                    {item.title}
                  </h3>
                  <p className="text-sm leading-relaxed text-[#84998A]">{item.body}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* Capabilities & Technical Debt Model */}
        <section id="capabilities" className="border-b border-white/[0.07] py-20 lg:py-24">
          <div className="mx-auto grid max-w-7xl grid-cols-1 gap-14 px-5 sm:px-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#D4A853]">
                Weighted Scoring Engine
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.015em] text-[#F3F7F4]">
                Transparent risk scoring, never guesswork.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#8FA395]">
                Every file&apos;s risk score is normalized across five observable signals.
                Adjust the weights directly in Settings to match your team&apos;s engineering priorities.
                When source data is unavailable, CodeCity explicitly reports Insufficient Data.
              </p>

              <div className="mt-8">
                <div
                  className="flex h-3 w-full overflow-hidden rounded-full bg-white/[0.06]"
                  role="img"
                  aria-label="Scoring weights: complexity 30 percent, churn 25 percent, size 20 percent, bug-fix history 15 percent, dependency coupling 10 percent"
                >
                  {SCORING_WEIGHTS.map((weight) => (
                    <span
                      key={weight.label}
                      title={`${weight.label}: ${weight.pct}%`}
                      style={{ width: `${weight.pct}%`, backgroundColor: weight.color }}
                    />
                  ))}
                </div>
                <ul className="mt-4 space-y-2.5">
                  {SCORING_WEIGHTS.map((weight) => (
                    <li key={weight.label} className="flex items-center justify-between text-xs">
                      <span className="inline-flex items-center gap-2 text-[#CFE0D5]">
                        <span className="h-2.5 w-2.5 rounded-sm" style={{ backgroundColor: weight.color }} />
                        {weight.label}
                      </span>
                      <span className="font-mono tabular-nums text-[#8FA395]">{weight.pct}%</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="grid grid-cols-1 gap-8 border-t border-white/[0.08] pt-8 sm:grid-cols-2 lg:col-span-7 lg:border-l lg:border-t-0 lg:pl-12 lg:pt-0">
              <div>
                <Layers className="h-5 w-5 text-[#34C785]" />
                <h3 className="mt-3 font-display text-lg font-medium text-[#F3F7F4]">
                  Deterministic City Layout
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#84998A]">
                  The same repository always generates the same architectural map, letting teams
                  share landmarks, compare snapshots, and build intuition over time.
                </p>
              </div>
              <div>
                <GitBranch className="h-5 w-5 text-[#4BA6A8]" />
                <h3 className="mt-3 font-display text-lg font-medium text-[#F3F7F4]">
                  Live GitHub Integration
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#84998A]">
                  Scans public repositories immediately with zero setup, and supports GitHub OAuth
                  when configured for private repositories and higher rate limits.
                </p>
              </div>
              <div>
                <Sparkles className="h-5 w-5 text-[#D4A853]" />
                <h3 className="mt-3 font-display text-lg font-medium text-[#F3F7F4]">
                  AI City Architect
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#84998A]">
                  Ask which district needs attention, which five files to refactor first, or where
                  a new engineer should start — grounded strictly in real analysis evidence.
                </p>
              </div>
              <div>
                <ShieldCheck className="h-5 w-5 text-[#34C785]" />
                <h3 className="mt-3 font-display text-lg font-medium text-[#F3F7F4]">
                  Installable Offline PWA
                </h3>
                <p className="mt-2 text-sm leading-relaxed text-[#84998A]">
                  Install CodeCity on desktop, Android, or iOS. Cached shells and public city
                  snapshots remain accessible offline without exposing private source data.
                </p>
              </div>
            </div>
          </div>
        </section>

        {/* AI Architect Spotlight */}
        <section id="architect" className="border-b border-white/[0.07] py-20 lg:py-24">
          <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-12 px-5 sm:px-8 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#34C785]">
                AI City Architect
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold tracking-[-0.015em] text-[#F3F7F4]">
                Architectural answers backed by evidence.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#8FA395]">
                Powered by Gemini with structured JSON grounding, plus a deterministic local
                engine when offline or unconfigured — CodeCity never invents files or pretends
                to execute your code.
              </p>
              <Link
                href="/assistant/demo--living-arch"
                className="mt-6 inline-flex items-center gap-2 text-sm font-medium text-[#34C785] transition hover:text-[#66DDA3]"
              >
                Try the Architect on the sample city
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="lg:col-span-7">
              <div className="rounded-xl border border-white/[0.09] bg-[#0B110E] p-6">
                <div className="border-b border-white/[0.07] pb-4 text-xs text-[#7E9284]">
                  Prompt · <span className="text-[#F3F7F4]">&ldquo;Which district needs the most attention first?&rdquo;</span>
                </div>
                <div className="mt-4 space-y-3 text-sm leading-relaxed text-[#C6D8CC]">
                  <p>
                    In <span className="font-mono text-[#F3F7F4]">codecity-sample/living-arch</span>, the{' '}
                    <span className="text-[#D4743B] font-medium">auth</span> district sits at{' '}
                    <span className="font-mono tabular-nums text-[#F3F7F4]">43/100</span> health — driven
                    primarily by high nesting and repeated bug-fix churn in{' '}
                    <span className="font-mono text-[#F3F7F4]">session-manager.ts</span>.
                  </p>
                  <div className="flex flex-wrap gap-2 pt-2 text-[11px] font-mono">
                    <span className="rounded border border-[#D4743B]/35 bg-[#D4743B]/10 px-2 py-1 text-[#E6A47E]">
                      src/auth/session-manager.ts · Risk 81
                    </span>
                    <span className="rounded border border-white/10 bg-white/[0.03] px-2 py-1 text-[#9BAE9F]">
                      4 bug-fix commits sampled
                    </span>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* Pricing */}
        <section id="pricing" className="border-b border-white/[0.07] py-20 lg:py-24">
          <div className="mx-auto max-w-7xl px-5 sm:px-8">
            <div className="max-w-xl">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#9BAE9F]">
                Plans on the roadmap
              </p>
              <h2 className="mt-3 font-display text-3xl font-semibold text-[#F3F7F4]">
                Start free. Paid plans are coming soon.
              </h2>
              <p className="mt-2 text-xs text-[#6E8274]">
                Public repository analysis is available today. No paid features or checkout are currently enabled.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-3">
              {[
                {
                  name: 'Free',
                  price: '$0',
                  note: 'Public repositories',
                  features: [
                    'Public GitHub repository scans',
                    'Interactive 3D city explorer',
                    'Weighted health & risk scoring',
                    'Offline PWA app shell',
                  ],
                  highlight: false,
                },
                {
                  name: 'Pro',
                  price: 'Coming soon',
                  note: 'Planned individual plan',
                  features: ['No paid-only features are currently enabled.'],
                  highlight: true,
                },
                {
                  name: 'Team',
                  price: 'Coming soon',
                  note: 'Planned team plan',
                  features: [
                    'Shared team workspaces are not available yet.',
                    'Cross-repository reports are not available yet.',
                  ],
                  highlight: false,
                },
              ].map((tier) => (
                <div
                  key={tier.name}
                  className={`flex flex-col justify-between rounded-xl border p-6 ${
                    tier.highlight
                      ? 'border-[#1F9D68]/45 bg-[#0D1712]'
                      : 'border-white/[0.08] bg-[#0B110E]'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between">
                      <h3 className="font-display text-lg font-medium text-[#F3F7F4]">
                        {tier.name}
                      </h3>
                      <span className={`font-display font-semibold text-[#F3F7F4] ${tier.price === 'Coming soon' ? 'text-sm' : 'text-2xl'}`}>
                        {tier.price}
                      </span>
                    </div>
                    <p className="mt-1 text-xs text-[#708577]">{tier.note}</p>
                    <ul className="mt-6 space-y-2.5 text-sm text-[#A5B8AB]">
                      {tier.features.map((f) => (
                        <li key={f} className="flex items-start gap-2.5">
                          <span className="mt-2 h-1 w-1 shrink-0 rounded-full bg-[#34C785]" />
                          <span>{f}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                  {tier.name === 'Free' ? (
                    <Link
                      href="/analyze"
                      className="mt-8 block rounded-md border border-white/15 px-4 py-2.5 text-center text-xs font-medium text-[#DCE9E0] transition hover:border-white/30"
                    >
                      Start Exploring
                    </Link>
                  ) : (
                    <WaitlistForm
                      plan={tier.name === 'Pro' ? 'pro' : 'team'}
                      featured={tier.highlight}
                    />
                  )}
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="border-b border-white/[0.07] py-16 lg:py-20" aria-labelledby="origin-title">
          <div className="mx-auto flex max-w-7xl flex-col gap-6 px-5 sm:px-8 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#D4A853]">
                Why I built this
              </p>
              <h2 id="origin-title" className="mt-3 font-display text-3xl font-semibold text-[#F3F7F4]">
                Architecture should be something a team can see.
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#9BAE9F]">
                CodeCity started as a way to make the shape and change history of a codebase
                easier to discuss together — turning folders, files, risk signals, and
                dependencies into a shared map rather than another wall of numbers.
              </p>
            </div>
            <a
              href="https://github.com/saurabhsuman1515-netizen/code_city"
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex w-fit items-center gap-2 rounded-md border border-white/15 px-4 py-2.5 text-sm text-[#DCE9E0] transition hover:border-[#34C785]/45 hover:text-white"
            >
              <Github className="h-4 w-4" aria-hidden="true" />
              View on GitHub
            </a>
          </div>
        </section>

        {/* FAQ */}
        <section className="py-20">
          <div className="mx-auto max-w-3xl px-5 sm:px-8">
            <h2 className="font-display text-2xl font-semibold text-[#F3F7F4]">
              Frequently asked questions
            </h2>
            <div className="mt-8 divide-y divide-white/[0.08] border-y border-white/[0.08]">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div key={item.q}>
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      id={`faq-question-${idx}`}
                      aria-expanded={isOpen}
                      aria-controls={`faq-answer-${idx}`}
                      className="flex w-full items-center justify-between gap-4 py-4 text-left text-sm font-medium text-[#E7F0EA] transition hover:text-white"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        aria-hidden="true"
                        className={`h-4 w-4 shrink-0 text-[#7E9284] transition-transform ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                      />
                    </button>
                    <div
                        id={`faq-answer-${idx}`}
                        role="region"
                        aria-labelledby={`faq-question-${idx}`}
                        hidden={!isOpen}
                        className="pb-4 text-sm leading-relaxed text-[#9BAE9F]"
                    >
                        <p>
                        {item.a}
                        </p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </section>
      </main>

      <LandingFooter />
    </div>
  );
}
