import { ArrowLeft, ShieldCheck } from 'lucide-react';
import { Link } from 'react-router';
import { usePortfolio } from '../features/portfolio/usePortfolio.js';
import { useSeo } from '../hooks/useSeo.js';

export default function PrivacyPolicyPage() {
  const { data } = usePortfolio();
  const owner = data?.profile?.name || data?.settings?.siteName || 'Portfolio Owner';
  const siteName = data?.settings?.siteName || 'My Portfolio';
  const email = data?.profile?.email;

  useSeo({
    title: `Privacy Policy · ${siteName}`,
    description: `Privacy Policy for ${siteName}, explaining how contact form submissions, resume downloads, and Google Drive integration data are handled.`,
  });

  return (
    <div className="wrap pt-32 pb-24">
      <div className="mx-auto max-w-3xl">
        <Link to="/" className="mb-6 inline-flex items-center gap-1.5 text-sm text-muted transition-colors hover:text-accent-text">
          <ArrowLeft className="size-4" /> Back to home
        </Link>

        <div className="mb-8 flex items-center gap-3">
          <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent/15 text-accent-text">
            <ShieldCheck className="size-5" />
          </span>
          <div>
            <h1 className="text-3xl font-bold tracking-tight sm:text-4xl">Privacy Policy</h1>
            <p className="mt-1 text-sm text-muted">
              {siteName} · Last updated: December 2026
            </p>
          </div>
        </div>

        <div className="card space-y-6 p-6 text-sm leading-relaxed text-muted sm:p-8">
          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-ink">1. Overview</h2>
            <p>
              This Privacy Policy describes how <strong className="text-ink">{owner}</strong> (&ldquo;{siteName}&rdquo;)
              collects, uses, and protects information when you visit{' '}
              <span className="text-ink">https://meghrajportfolio.vercel.app</span> or interact with its features.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-ink">2. Information We Collect</h2>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                <strong className="text-ink">Contact Form Submissions:</strong> When you send a message through the
                contact form, we collect your name, email address, optional phone number, subject, and message content so
                we can respond to your inquiry.
              </li>
              <li>
                <strong className="text-ink">Basic Usage &amp; Resume Download Metrics:</strong> When you view a project
                or download a resume, we record aggregate counts and basic browser/device headers (such as browser type
                and operating system) for portfolio analytics. We do not collect or read your personal browser profile
                or Google account identity.
              </li>
              <li>
                <strong className="text-ink">Theme Preference:</strong> Your light or dark theme selection is stored
                locally in your browser&apos;s <code className="rounded bg-surface-2 px-1.5 py-0.5 text-xs text-ink">localStorage</code>.
                No third-party advertising or tracking cookies are used.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-ink">3. Google Drive API &amp; OAuth Data Usage</h2>
            <p>
              The site administrator may optionally connect a Google account to store and serve portfolio media and
              resume PDFs via Google Drive.
            </p>
            <ul className="list-disc space-y-1.5 pl-5">
              <li>
                The application uses the restricted <code className="rounded bg-surface-2 px-1.5 py-0.5 text-xs text-ink">drive.file</code>{' '}
                scope, meaning it can only access files and folders that the app itself creates—never any other files in
                your Google Drive.
              </li>
              <li>
                Google user data is used solely to upload, store, and deliver portfolio assets and is never sold, rented,
                or shared with third parties.
              </li>
              <li>
                This application&apos;s use and transfer of information received from Google APIs adheres to the{' '}
                <a
                  href="https://developers.google.com/terms/api-services-user-data-policy"
                  target="_blank"
                  rel="noreferrer noopener"
                  className="text-accent-text underline underline-offset-3"
                >
                  Google API Services User Data Policy
                </a>
                , including the Limited Use requirements.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-ink">4. Data Retention &amp; Security</h2>
            <p>
              Contact messages and uploaded media are stored securely on our database and configured storage provider.
              OAuth credentials are encrypted at rest. You may request deletion of any message you submitted at any
              time.
            </p>
          </section>

          <section className="space-y-2">
            <h2 className="text-lg font-semibold text-ink">5. Contact</h2>
            <p>
              If you have any questions about this Privacy Policy or wish to request removal of your submitted data,
              please{' '}
              {email ? (
                <>
                  email{' '}
                  <a href={`mailto:${email}`} className="text-accent-text underline underline-offset-3">
                    {email}
                  </a>
                </>
              ) : (
                <>reach out via the <Link to="/#contact" className="text-accent-text underline underline-offset-3">contact form</Link></>
              )}
              .
            </p>
          </section>
        </div>
      </div>
    </div>
  );
}
