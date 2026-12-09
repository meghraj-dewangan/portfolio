import { ArrowLeft, FileCheck2 } from 'lucide-react';
import { Link } from 'react-router';
import { usePortfolio } from '../features/portfolio/usePortfolio.js';
import { useSeo } from '../hooks/useSeo.js';

export default function TermsPage() {
  const { data } = usePortfolio();
  const owner = data?.profile?.name || data?.settings?.siteName || 'Portfolio Owner';
  const siteName = data?.settings?.siteName || 'My Portfolio';
  const email = data?.profile?.email;

  useSeo({
    title: `Terms of Service · ${siteName}`,
    description: `Terms of Service for ${siteName}.`,
  });

  return (
    <div className="wrap pt-32 pb-24">
      <div className="mx-auto max-w-3xl">
        <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-accent-text">
          <ArrowLeft className="size-4" /> Back to home
        </Link>

        <div className="mb-8 flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent-text">
            <FileCheck2 className="size-5" />
          </span>
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Terms of Service</h1>
            <p className="mt-1 text-sm text-muted">
              {siteName} · Last updated: December 2026
            </p>
          </div>
        </div>

        <div className="card space-y-6 p-6 text-sm leading-relaxed text-muted sm:p-8">
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-ink">1. Acceptance of Terms</h2>
            <p>
              By accessing and using <strong className="text-ink">{siteName}</strong> (
              <span className="text-ink">https://meghrajportfolio.vercel.app</span>), you agree to be bound by these
              Terms of Service.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-ink">2. Intellectual Property</h2>
            <p>
              All portfolio content—including project descriptions, case studies, graphics, and resumes—belongs to{' '}
              <strong className="text-ink">{owner}</strong> unless otherwise noted. You may view and download the
              published resume for recruitment or evaluation purposes, but you may not republish or misrepresent the
              work as your own.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-ink">3. Acceptable Use</h2>
            <p>
              You agree not to abuse the contact form, attempt unauthorized access to the admin APIs, or send automated
              spam/malicious payloads through this site.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-ink">4. Privacy</h2>
            <p>
              Your use of this site is also governed by our{' '}
              <Link to="/privacy-policy" className="text-accent-text underline underline-offset-3">
                Privacy Policy
              </Link>
              .
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-ink">5. Contact</h2>
            <p>
              Questions regarding these terms can be directed{' '}
              {email ? (
                <>
                  to{' '}
                  <a href={`mailto:${email}`} className="text-accent-text underline underline-offset-3">
                    {email}
                  </a>
                </>
              ) : (
                <>via the <Link to="/#contact" className="text-accent-text underline underline-offset-3">contact form</Link></>
              )}
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
