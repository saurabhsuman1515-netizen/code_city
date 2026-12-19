'use client';

import React, { useCallback, useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import { AnimatePresence, motion } from 'framer-motion';
import { CodeCityLogo } from '@/components/brand/CodeCityLogo';
import { WebGLBoundary, useWebGLSupport } from '@/components/ui/WebGLBoundary';

const SESSION_KEY = 'codecity:intro-played:v1';

const LivingTreeScene = dynamic(
  () => import('./LivingTreeScene').then((m) => m.LivingTreeScene),
  { ssr: false }
);

function SvgTreeFallback() {
  return (
    <div className="relative flex h-full w-full items-center justify-center overflow-hidden bg-[#040706]">
      <div
        className="h-[440px] w-[440px] rounded-full opacity-40 blur-3xl"
        style={{
          background:
            'radial-gradient(circle, rgba(52,199,133,0.45) 0%, rgba(14,59,40,0.22) 48%, transparent 72%)',
        }}
      />
      <svg
        viewBox="0 0 360 360"
        className="absolute h-[300px] w-[300px] sm:h-[360px] sm:w-[360px]"
        fill="none"
        aria-hidden="true"
      >
        <path
          d="M180 296V168"
          stroke="#264034"
          strokeWidth="12"
          strokeLinecap="round"
        />
        <path
          d="M180 218L124 176M180 202L238 164M180 176L146 122M180 172L218 118M180 168V96"
          stroke="#2B4D3D"
          strokeWidth="6"
          strokeLinecap="round"
        />
        <circle cx="122" cy="164" r="32" fill="#1F9D68" fillOpacity="0.48" />
        <circle cx="242" cy="154" r="34" fill="#1F9D68" fillOpacity="0.44" />
        <circle cx="146" cy="112" r="30" fill="#34C785" fillOpacity="0.42" />
        <circle cx="216" cy="108" r="28" fill="#4BA6A8" fillOpacity="0.38" />
        <circle cx="180" cy="86" r="38" fill="#34C785" fillOpacity="0.52" />
        <circle cx="204" cy="96" r="6" fill="#D4A853" />
        <circle cx="142" cy="156" r="5" fill="#D4A853" />
      </svg>
    </div>
  );
}

interface IntroExperienceProps {
  forcePlay?: boolean;
  onComplete?: () => void;
}

export function IntroExperience({ forcePlay = false, onComplete }: IntroExperienceProps) {
  const [visible, setVisible] = useState(false);
  const [fadingOut, setFadingOut] = useState(false);
  const [showLogo, setShowLogo] = useState(false);
  const [simplified, setSimplified] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(false);
  const elapsedRef = useRef(0);
  const dialogRef = useRef<HTMLDivElement>(null);
  const webglSupported = useWebGLSupport();

  const finishIntro = useCallback(() => {
    try {
      window.sessionStorage.setItem(SESSION_KEY, '1');
    } catch {
      // ignore storage errors
    }
    setFadingOut(true);
    const duration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 650;
    window.setTimeout(() => {
      setVisible(false);
      onComplete?.();
    }, duration);
  }, [onComplete]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const prefersReduced = window.matchMedia(
      '(prefers-reduced-motion: reduce)'
    ).matches;
    setReducedMotion(prefersReduced);
    if (prefersReduced && !forcePlay) {
      return;
    }

    let alreadyPlayed = false;
    try {
      alreadyPlayed = window.sessionStorage.getItem(SESSION_KEY) === '1';
    } catch {
      alreadyPlayed = false;
    }

    if (alreadyPlayed && !forcePlay) {
      return;
    }

    setSimplified(window.innerWidth < 768);
    elapsedRef.current = 0;
    setFadingOut(false);
    setShowLogo(false);
    setVisible(true);

    if (prefersReduced) {
      setShowLogo(true);
      const doneTimer = window.setTimeout(() => finishIntro(), 1800);
      return () => window.clearTimeout(doneTimer);
    }

    // Guaranteed fallback timeline even if WebGL runs slowly or is unavailable
    const logoTimer = window.setTimeout(() => setShowLogo(true), 2850);
    const doneTimer = window.setTimeout(() => finishIntro(), 4350);

    return () => {
      window.clearTimeout(logoTimer);
      window.clearTimeout(doneTimer);
    };
  }, [forcePlay, finishIntro]);

  useEffect(() => {
    if (!visible) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') finishIntro();
      if (e.key === 'Tab' && dialogRef.current) {
        const focusable = dialogRef.current.querySelectorAll<HTMLElement>(
          'button:not([disabled]), a[href], input:not([disabled]), [tabindex]:not([tabindex="-1"])'
        );
        const first = focusable[0];
        const last = focusable[focusable.length - 1];
        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last?.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first?.focus();
        }
      }
    };
    dialogRef.current?.querySelector<HTMLElement>('button')?.focus();
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [visible, finishIntro]);

  const handlePhaseChange = useCallback(
    (phase: 'tree' | 'butterflies' | 'landing' | 'reveal' | 'done') => {
      if (phase === 'reveal') setShowLogo(true);
      if (phase === 'done') finishIntro();
    },
    [finishIntro]
  );

  return (
    <AnimatePresence>
      {visible && (
        <motion.div
          ref={dialogRef}
          role="dialog"
          aria-label="CodeCity ecosystem introduction"
          aria-modal="true"
          initial={{ opacity: 1 }}
          animate={{ opacity: fadingOut ? 0 : 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: reducedMotion ? 0 : 0.65, ease: [0.22, 1, 0.36, 1] }}
          className="fixed inset-0 z-[100] flex items-center justify-center overflow-hidden bg-[#040706]"
        >
          {/* 3D Living Tree & Butterfly Canvas */}
          <div className="absolute inset-0">
            {webglSupported === true && !reducedMotion ? (
              <WebGLBoundary fallback={<SvgTreeFallback />}>
                <LivingTreeScene
                  elapsedRef={elapsedRef}
                  simplified={simplified}
                  onPhaseChange={handlePhaseChange}
                />
              </WebGLBoundary>
            ) : (
              <SvgTreeFallback />
            )}
          </div>

          {/* Gentle emerald illumination bloom for smooth transition (no white flash) */}
          <motion.div
            aria-hidden="true"
            initial={{ opacity: 0 }}
            animate={{ opacity: fadingOut ? 0.55 : showLogo ? 0.22 : 0 }}
            transition={{ duration: 0.85, ease: 'easeOut' }}
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                'radial-gradient(circle at 50% 44%, rgba(52,199,133,0.34) 0%, rgba(14,59,40,0.22) 38%, rgba(6,10,8,0.88) 78%)',
            }}
          />

          {/* Centered brand reveal at 3–4 seconds */}
          <AnimatePresence>
            {showLogo && (
              <motion.div
                initial={{ opacity: 0, y: 12, scale: 0.97 }}
                animate={{ opacity: 1, y: 0, scale: 1 }}
                exit={{ opacity: 0, y: -8 }}
                transition={{ duration: reducedMotion ? 0 : 0.7, ease: [0.22, 1, 0.36, 1] }}
                className="relative z-10 flex flex-col items-center px-6 text-center"
              >
                <CodeCityLogo size="lg" />
                <p className="mt-3 text-sm tracking-[0.06em] text-[#CFE0D5]">
                  Every Codebase Has a Living Story.
                </p>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Subtle Skip Intro button */}
          <button
            type="button"
            onClick={finishIntro}
            className="absolute bottom-7 right-7 z-20 rounded-full border border-white/15 bg-[#0B110E]/75 px-4 py-1.5 text-xs font-medium tracking-wide text-[#CFE0D5] backdrop-blur-sm transition hover:border-[#34C785]/50 hover:text-white focus:outline-none focus:ring-2 focus:ring-[#34C785]/50"
          >
            Skip intro
          </button>

          {/* Quiet progress hairline */}
          <div className="absolute bottom-0 left-0 right-0 h-[2px] bg-white/5">
            <motion.div
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: reducedMotion ? 0 : 4.3, ease: 'linear' }}
              style={{ transformOrigin: 'left' }}
              className="h-full bg-[#34C785]/70"
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
