'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { useParams, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { ArrowUp, Loader2, Sparkles } from 'lucide-react';
import { AppShell } from '@/components/layout/AppShell';
import { loadCityAnalysis } from '@/lib/storage';
import type { AssistantMessage, CityAnalysis } from '@/lib/types';

const SUGGESTIONS = [
  'Which district needs the most attention?',
  'Which five files should I refactor first?',
  'Where should a new developer start?',
  'How do districts depend on each other?',
];

function AssistantContent() {
  const params = useParams<{ repositoryId: string }>();
  const searchParams = useSearchParams();
  const repositoryId = params?.repositoryId ?? 'demo--living-arch';

  const [analysis, setAnalysis] = useState<CityAnalysis | null>(null);
  const [messages, setMessages] = useState<AssistantMessage[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [contextLoading, setContextLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const autoAskedRef = useRef(false);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    setContextLoading(true);
    setLoadError('');
    void loadCityAnalysis(repositoryId)
      .then((found) => {
        if (!active) return;
        setAnalysis(found);
        setContextLoading(false);
        if (found) {
          setMessages([
            {
              id: 'welcome',
              role: 'assistant',
              content: `I am the AI City Architect for **${found.repository.fullName}** (${found.summary.totalFiles} files across ${found.districts.length} districts). Ask me about refactoring priorities, risky districts, module dependencies, or onboarding paths. Every answer is grounded strictly in measured analysis signals.`,
              timestamp: new Date().toISOString(),
              source: 'local-engine',
            },
          ]);
        }
      })
      .catch((error: unknown) => {
        if (active) {
          setLoadError(error instanceof Error ? error.message : 'Could not load repository context.');
          setContextLoading(false);
        }
      });
    return () => {
      active = false;
    };
  }, [repositoryId]);

  const sendQuestion = useCallback(
    async (question: string) => {
      if (!analysis || !question.trim() || loading) return;
      const userMsg: AssistantMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        content: question.trim(),
        timestamp: new Date().toISOString(),
      };
      setMessages((prev) => [...prev, userMsg]);
      setInput('');
      setLoading(true);

      try {
        const res = await fetch('/api/assistant', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ question: question.trim(), analysis }),
        });
        const data = await res.json();
        setMessages((prev) => [
          ...prev,
          {
            id: `a-${Date.now()}`,
            role: 'assistant',
            content:
              data.answer ||
              data.error ||
              'Unable to generate an insight right now.',
            timestamp: new Date().toISOString(),
            evidence: data.evidence ?? [],
            source: res.ok ? data.source ?? 'local-engine' : 'error',
          },
        ]);
      } catch {
        setMessages((prev) => [
          ...prev,
          {
            id: `e-${Date.now()}`,
            role: 'assistant',
            content:
              'Network error reaching the AI Architect endpoint. The 3D city and local analysis remain available.',
            timestamp: new Date().toISOString(),
          },
        ]);
      } finally {
        setLoading(false);
        setTimeout(() => endRef.current?.scrollIntoView({ behavior: 'smooth' }), 80);
      }
    },
    [analysis, loading]
  );

  useEffect(() => {
    const initialQ = searchParams.get('q');
    if (initialQ && analysis && !autoAskedRef.current) {
      autoAskedRef.current = true;
      sendQuestion(initialQ);
    }
  }, [searchParams, analysis, sendQuestion]);

  if (contextLoading) {
    return (
      <div className="py-16 text-center text-sm text-[#7E9284]" role="status">
        Loading repository context…
      </div>
    );
  }

  if (!analysis) {
    return (
      <div className="mx-auto max-w-md rounded-xl border border-white/10 bg-[#0B110E] p-8 text-center">
        <h1 className="font-display text-lg font-semibold">No repository context</h1>
        <p className="mt-2 text-xs text-[#8FA395]">
          {loadError || 'Analyze a repository first so the AI City Architect can ground its guidance in real metrics.'}
        </p>
        <Link
          href="/analyze"
          className="mt-5 inline-block rounded-md bg-[#1F9D68] px-4 py-2 text-xs font-medium text-[#060A08]"
        >
          Analyze Repository
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto flex h-[calc(100vh-8rem)] max-w-4xl flex-col">
      <div className="flex items-center justify-between border-b border-white/[0.08] pb-4">
        <div>
          <div className="flex items-center gap-2 text-xs text-[#34C785]">
            <Sparkles className="h-3.5 w-3.5" />
            <span className="font-mono uppercase tracking-wider">AI City Architect</span>
          </div>
          <h1 className="mt-1 font-display text-xl font-semibold text-[#F3F7F4]">
            {analysis.repository.fullName}
          </h1>
        </div>
        <Link
          href={`/city/${analysis.id}`}
          className="rounded-md border border-white/12 px-3 py-1.5 text-xs text-[#CFE0D5] hover:border-white/25"
        >
          Open 3D City
        </Link>
      </div>

      {/* Messages */}
      <div className="flex-1 space-y-5 overflow-y-auto py-5 pr-1">
        {messages.map((m) => (
          <div
            key={m.id}
            className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              className={`max-w-[85%] rounded-xl px-4 py-3 text-sm leading-relaxed ${
                m.role === 'user'
                  ? 'border border-[#1F9D68]/35 bg-[#0F241A] text-[#F3F7F4]'
                  : 'border border-white/[0.08] bg-[#0B110E] text-[#CBDAD0]'
              }`}
            >
              <div className="whitespace-pre-wrap">{m.content.replace(/\*\*/g, '')}</div>

              {m.evidence && m.evidence.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-1.5 border-t border-white/[0.07] pt-2.5">
                  {m.evidence.map((ev, i) => (
                    <span
                      key={i}
                      className="rounded border border-white/10 bg-white/[0.03] px-2 py-0.5 font-mono text-[10.5px] text-[#9BAE9F]"
                    >
                      {ev.path || ev.label}
                      {ev.metric ? ` · ${ev.metric}` : ''}
                    </span>
                  ))}
                </div>
              )}

              {m.role === 'assistant' && m.source && (
                <div className="mt-2 text-[10px] uppercase tracking-wider text-[#5E7365]">
                  {m.source === 'gemini'
                    ? 'Gemini API · Grounded in scan context'
                    : m.source === 'local-engine'
                      ? 'Local engine answered · Gemini unavailable or not configured'
                      : 'Assistant request failed'}
                </div>
              )}
            </div>
          </div>
        ))}
        {loading && (
          <div className="flex items-center gap-2 text-xs text-[#7E9284]">
            <Loader2 className="h-3.5 w-3.5 animate-spin text-[#34C785]" />
            Inspecting repository analysis…
          </div>
        )}
        <div ref={endRef} />
      </div>

      {/* Starter Prompts */}
      <div className="flex flex-wrap gap-2 pb-3">
        {SUGGESTIONS.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => sendQuestion(s)}
            className="rounded-full border border-white/10 bg-[#0B110E] px-3 py-1 text-[11px] text-[#9BAE9F] transition hover:border-[#1F9D68]/45 hover:text-[#F3F7F4]"
          >
            {s}
          </button>
        ))}
      </div>

      {/* Input */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendQuestion(input);
        }}
        className="flex items-center gap-2 rounded-xl border border-white/12 bg-[#0B110E] p-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask about architecture, refactoring priorities, or hotspots…"
          className="flex-1 bg-transparent px-2.5 py-1.5 text-sm text-[#F3F7F4] placeholder-[#5F7366] focus:outline-none"
        />
        <button
          type="submit"
          disabled={loading || !input.trim()}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#1F9D68] text-[#060A08] transition hover:bg-[#34C785] disabled:opacity-40"
          aria-label="Send question"
        >
          <ArrowUp className="h-4 w-4" />
        </button>
      </form>
    </div>
  );
}

export default function AssistantPage() {
  return (
    <AppShell pageTitle="AI City Architect">
      <Suspense fallback={<div className="py-16 text-center text-sm text-[#7E9284]">Loading Architect…</div>}>
        <AssistantContent />
      </Suspense>
    </AppShell>
  );
}
