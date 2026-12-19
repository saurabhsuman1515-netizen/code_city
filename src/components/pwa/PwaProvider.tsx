'use client';

import React, { createContext, useContext, useEffect, useState } from 'react';
import { WifiOff, X } from 'lucide-react';

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
}

interface PwaContextValue {
  online: boolean;
  canInstall: boolean;
  isStandalone: boolean;
  isIos: boolean;
  promptInstall: () => Promise<void>;
  showIosGuide: boolean;
  setShowIosGuide: (open: boolean) => void;
}

const PwaContext = createContext<PwaContextValue>({
  online: true,
  canInstall: false,
  isStandalone: false,
  isIos: false,
  promptInstall: async () => {},
  showIosGuide: false,
  setShowIosGuide: () => {},
});

export function PwaProvider({ children }: { children: React.ReactNode }) {
  const [online, setOnline] = useState(true);
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isStandalone, setIsStandalone] = useState(false);
  const [isIos, setIsIos] = useState(false);
  const [showIosGuide, setShowIosGuide] = useState(false);
  const [updateReady, setUpdateReady] = useState<ServiceWorkerRegistration | null>(null);

  useEffect(() => {
    setOnline(navigator.onLine);
    const onOnline = () => setOnline(true);
    const onOffline = () => setOnline(false);
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);

    const standalone =
      window.matchMedia('(display-mode: standalone)').matches ||
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      Boolean((window.navigator as any).standalone);
    setIsStandalone(standalone);

    const ua = window.navigator.userAgent.toLowerCase();
    const iosDevice = /iphone|ipad|ipod/.test(ua) && !standalone;
    setIsIos(iosDevice);

    const handleInstallPrompt = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', handleInstallPrompt);

    const handleAppInstalled = () => {
      setDeferredPrompt(null);
      setIsStandalone(true);
    };
    window.addEventListener('appinstalled', handleAppInstalled);

    if ('serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker
        .register('/sw.js', { scope: '/' })
        .then((reg) => {
          reg.addEventListener('updatefound', () => {
            const worker = reg.installing;
            if (!worker) return;
            worker.addEventListener('statechange', () => {
              if (worker.state === 'installed' && navigator.serviceWorker.controller) {
                setUpdateReady(reg);
              }
            });
          });
        })
        .catch(() => {
          // Service worker registration optional during local dev
        });
    }

    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('beforeinstallprompt', handleInstallPrompt);
      window.removeEventListener('appinstalled', handleAppInstalled);
    };
  }, []);

  const promptInstall = async () => {
    if (deferredPrompt) {
      await deferredPrompt.prompt();
      await deferredPrompt.userChoice;
      setDeferredPrompt(null);
      return;
    }
    if (isIos) {
      setShowIosGuide(true);
    }
  };

  const applyUpdate = () => {
    updateReady?.waiting?.postMessage({ type: 'SKIP_WAITING' });
    window.location.reload();
  };

  return (
    <PwaContext.Provider
      value={{
        online,
        canInstall: Boolean(deferredPrompt) || (isIos && !isStandalone),
        isStandalone,
        isIos,
        promptInstall,
        showIosGuide,
        setShowIosGuide,
      }}
    >
      {!online && (
        <div
          role="status"
          className="no-print fixed bottom-4 left-1/2 z-50 flex -translate-x-1/2 items-center gap-2.5 rounded-full border border-[#D4A853]/40 bg-[#101914]/95 px-4 py-2 text-xs text-[#F3F7F4] shadow-lg backdrop-blur-md"
        >
          <WifiOff className="h-3.5 w-3.5 text-[#D4A853]" />
          <span>Offline mode — viewing cached shell & saved cities. Live GitHub scans paused.</span>
        </div>
      )}

      {updateReady && (
        <div className="no-print fixed bottom-4 right-4 z-50 flex items-center gap-3 rounded-lg border border-[#1F9D68]/40 bg-[#0B110E] px-4 py-2.5 text-xs text-[#F3F7F4] shadow-xl">
          <span>A newer version of CodeCity is ready.</span>
          <button
            onClick={applyUpdate}
            className="rounded bg-[#1F9D68] px-2.5 py-1 font-medium text-[#060A08] hover:bg-[#34C785]"
          >
            Refresh
          </button>
        </div>
      )}

      {showIosGuide && (
        <div className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-4 sm:items-center">
          <div className="w-full max-w-sm rounded-xl border border-white/10 bg-[#0B110E] p-5 text-sm text-[#F3F7F4]">
            <div className="mb-3 flex items-center justify-between">
              <h3 className="font-display text-base font-semibold">Install CodeCity on iOS</h3>
              <button
                onClick={() => setShowIosGuide(false)}
                className="rounded p-1 text-[#9BAE9F] hover:text-white"
                aria-label="Close installation instructions"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <ol className="space-y-2 text-[#9BAE9F]">
              <li>1. Tap the <strong className="text-[#F3F7F4]">Share</strong> button in Safari.</li>
              <li>2. Scroll down and select <strong className="text-[#F3F7F4]">Add to Home Screen</strong>.</li>
              <li>3. Confirm <strong className="text-[#F3F7F4]">Add</strong> to launch CodeCity in standalone mode.</li>
            </ol>
          </div>
        </div>
      )}

      {children}
    </PwaContext.Provider>
  );
}

export function usePwa() {
  return useContext(PwaContext);
}
