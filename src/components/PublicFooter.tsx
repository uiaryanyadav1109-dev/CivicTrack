import { useState } from 'react';
import { Link } from 'react-router-dom';
import { BrandLogo } from './BrandLogo';
import { Modal } from './UiPrimitives';

export function PublicFooter() {
  const [legalDoc, setLegalDoc] = useState<'privacy' | 'terms' | null>(null);

  return (
    <footer className="border-t border-[var(--ct-border)] bg-[var(--ct-surface)] text-[var(--ct-ink)] print:hidden">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-12">
          <div className="md:col-span-4">
            <Link to="/" className="inline-flex items-center">
              <BrandLogo variant="tagline" size="md" animated />
            </Link>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-[var(--ct-muted)]">
              Transparent civic issue reporting, ward-level GIS tracking, and verifiable municipal
              resolution across India.
            </p>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 md:col-span-8">
            <div>
              <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-[var(--ct-ink)]">
                Platform
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[var(--ct-muted)]">
                <li>
                  <Link to="/map" className="hover:text-[var(--ct-ink)]">
                    Explore Map
                  </Link>
                </li>
                <li>
                  <Link to="/nearby" className="hover:text-[var(--ct-ink)]">
                    Nearby Issues
                  </Link>
                </li>
                <li>
                  <Link to="/transparency" className="hover:text-[var(--ct-ink)]">
                    Transparency Portal
                  </Link>
                </li>
                <li>
                  <Link to="/analytics" className="hover:text-[var(--ct-ink)]">
                    Public Analytics
                  </Link>
                </li>
                <li>
                  <Link to="/report" className="hover:text-[var(--ct-ink)]">
                    Report an Issue
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-[var(--ct-ink)]">
                Workspaces
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[var(--ct-muted)]">
                <li>
                  <Link to="/dashboard" className="hover:text-[var(--ct-ink)]">
                    Citizen Dashboard
                  </Link>
                </li>
                <li>
                  <Link to="/my-reports" className="hover:text-[var(--ct-ink)]">
                    Track Complaints
                  </Link>
                </li>
                <li>
                  <Link to="/authority" className="hover:text-[var(--ct-ink)]">
                    Authority Operations
                  </Link>
                </li>
                <li>
                  <Link to="/admin" className="hover:text-[var(--ct-ink)]">
                    Admin Governance
                  </Link>
                </li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-xs font-semibold uppercase tracking-wider text-[var(--ct-ink)]">
                Support &amp; Legal
              </h3>
              <ul className="mt-3 space-y-2.5 text-sm text-[var(--ct-muted)]">
                <li>
                  <Link to="/help" className="hover:text-[var(--ct-ink)]">
                    Help &amp; FAQ
                  </Link>
                </li>
                <li>
                  <Link to="/login" className="hover:text-[var(--ct-ink)]">
                    Sign In
                  </Link>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalDoc('privacy')}
                    className="text-left hover:text-[var(--ct-ink)]"
                  >
                    Privacy Policy
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={() => setLegalDoc('terms')}
                    className="text-left hover:text-[var(--ct-ink)]"
                  >
                    Terms of Service
                  </button>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col items-start justify-between gap-3 border-t border-[var(--ct-border)] pt-6 text-xs text-[var(--ct-muted)] sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} CivicTrack India. Built for transparent civic accountability.</p>
          <p>DPDP-aligned private contact isolation · Open civic GIS</p>
        </div>
      </div>

      <Modal
        open={legalDoc !== null}
        onClose={() => setLegalDoc(null)}
        title={legalDoc === 'privacy' ? 'Privacy Policy & DPDP Safeguards' : 'Terms of Service'}
      >
        {legalDoc === 'privacy' ? (
          <div className="space-y-3 text-sm leading-relaxed text-[var(--ct-muted)]">
            <p>
              Personal contact details (email, +91 mobile number, and residential address) are
              stored strictly in isolated user-private records and are never exposed on public maps
              or transparency dashboards.
            </p>
            <p>
              Uploaded complaint images undergo server-side EXIF/XMP metadata scrubbing before
              public display.
            </p>
          </div>
        ) : (
          <div className="space-y-3 text-sm leading-relaxed text-[var(--ct-muted)]">
            <p>
              CivicTrack India is a civic issue reporting and workflow tracking platform. For
              life-threatening emergencies, always contact official emergency numbers (112, 100,
              101, 108) directly.
            </p>
            <p>
              Submitted reports should reflect genuine public infrastructure issues and avoid
              including private third-party personal information.
            </p>
          </div>
        )}
      </Modal>
    </footer>
  );
}
