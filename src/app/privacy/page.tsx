import { LandingFooter } from '@/components/layout/LandingFooter';
import { LandingHeader } from '@/components/layout/LandingHeader';

export default function PrivacyPage() {
  return (
    <div className="min-h-screen bg-[#060A08] text-[#F3F7F4]">
      <LandingHeader />
      <main className="mx-auto max-w-3xl px-5 py-16 sm:px-8">
        <p className="text-xs font-medium uppercase tracking-[0.14em] text-[#34C785]">
          CodeCity privacy
        </p>
        <h1 className="mt-3 font-display text-3xl font-semibold">Privacy & repository data</h1>
        <p className="mt-4 text-sm leading-relaxed text-[#9BAE9F]">
          CodeCity analyzes GitHub repository structure and sampled source files to calculate
          architecture metrics. Raw source is processed transiently on the server and is not
          persisted by CodeCity.
        </p>

        <div className="mt-10 space-y-8 text-sm leading-relaxed text-[#9BAE9F]">
          <section>
            <h2 className="font-display text-lg font-medium text-[#F3F7F4]">Repository scans</h2>
            <p className="mt-2">
              A scan reads repository metadata, its file tree, a bounded sample of source files,
              and recent commit information from GitHub. Source contents are processed in server
              memory and are not written to a database, browser storage, or the service-worker
              cache. Public scan summaries can be saved in your browser&apos;s localStorage.
              Private scan results are held in the active browser session only and are excluded
              from localStorage and offline caching.
            </p>
          </section>
          <section>
            <h2 className="font-display text-lg font-medium text-[#F3F7F4]">Private repository access</h2>
            <p className="mt-2">
              GitHub OAuth requests <code className="text-[#CFE0D5]">read:user</code> at sign-in.
              The separate private-repository connection requests{' '}
              <code className="text-[#CFE0D5]">repo</code>, a broad GitHub permission. Supabase Auth manages the sign-in session and
              provider token using its configured browser storage/cookies; the token is not
              returned in the scan response. Private analysis responses are marked private and
              no-store.
            </p>
          </section>
          <section>
            <h2 className="font-display text-lg font-medium text-[#F3F7F4]">AI, billing, and waitlist</h2>
            <p className="mt-2">
              If a Gemini API key is configured, CodeCity sends a compact set of repository
              metadata, paths, and measured metrics to Gemini to answer your question. Raw source
              files are not sent. Existing paid subscriptions are processed by Stripe, which handles
              payment details. CodeCity stores the account&apos;s plan, subscription status, billing
              period end, and Stripe customer/subscription identifiers in Supabase; it does not
              store card numbers. If Supabase is configured, waitlist email addresses and the
              selected Pro or Team plan are stored in the `waitlist` table. New plan checkout is
              currently disabled.
            </p>
          </section>
          <section>
            <h2 className="font-display text-lg font-medium text-[#F3F7F4]">Contact</h2>
            <p className="mt-2">
              Questions or data requests? Use the{' '}
              <a
                href="https://github.com/saurabhsuman1515-netizen/code_city/issues"
                className="text-[#66DDA3] underline underline-offset-4"
                target="_blank"
                rel="noopener noreferrer"
              >
                CodeCity GitHub issues
              </a>
              .
            </p>
          </section>
        </div>
      </main>
      <LandingFooter />
    </div>
  );
}
