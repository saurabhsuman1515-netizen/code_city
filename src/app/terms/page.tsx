import { LandingFooter } from '@/components/layout/LandingFooter';
import { LandingHeader } from '@/components/layout/LandingHeader';

export default function TermsPage() {
  return (
    <div className="min-h-screen bg-[#060A08] text-[#F3F7F4]">
      <LandingHeader />
      <main className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#34C785]">
          CodeCity terms
        </p>
        <h1 className="mt-3 font-display text-3xl font-semibold">Terms of use</h1>
        <div className="mt-8 space-y-7 text-sm leading-relaxed text-[#9BAE9F]">
          <section>
            <h2 className="font-display text-lg font-medium text-[#F3F7F4]">Use responsibly</h2>
            <p className="mt-2">
              Only analyze repositories you are authorized to access. You are responsible for
              complying with GitHub&apos;s terms, your organization&apos;s policies, and any
              applicable licenses or confidentiality obligations.
            </p>
          </section>
          <section>
            <h2 className="font-display text-lg font-medium text-[#F3F7F4]">Analysis limitations</h2>
            <p className="mt-2">
              CodeCity reports static, sampled signals. A risk score is not a finding that code
              is broken, and a low score is not a guarantee of security, quality, or reliability.
              Review the underlying evidence and use professional judgment before acting.
            </p>
          </section>
          <section>
            <h2 className="font-display text-lg font-medium text-[#F3F7F4]">Subscriptions</h2>
            <p className="mt-2">
              Pro and Team are currently marked Coming soon; no new paid checkout or paid-only
              functionality is available. If you have an existing Stripe subscription, you can
              manage or cancel it through Plan &amp; billing in Settings when the integration is
              configured. The service and integrations may change or be unavailable.
            </p>
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
