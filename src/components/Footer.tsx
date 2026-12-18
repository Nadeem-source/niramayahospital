import { Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { useHospital } from '../context/HospitalContext';
import { useUI } from '../context/UIContext';
import { useRouter } from '../hooks/useRouter';
import { api } from '../services/api';
import { validateEmail } from '../utils/validation';
import { BrandMark } from './BrandLogo';

export function Footer() {
  const { catalog } = useHospital();
  const { navigate } = useRouter();
  const { openEmergency, openSearch } = useUI();
  const [email, setEmail] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  const settings = catalog?.settings;
  const whatsappHref = settings?.whatsappNumber
    ? `https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
        'Hello Niramaya Hospital, I would like information about booking an appointment.',
      )}`
    : '';

  const handleSubscribe = async (e: FormEvent) => {
    e.preventDefault();
    if (!validateEmail(email)) {
      setFeedback({ type: 'err', text: 'Please enter a valid email address.' });
      return;
    }
    setSubmitting(true);
    setFeedback(null);
    try {
      const res = await api.subscribeNewsletter(email.trim());
      setFeedback({ type: 'ok', text: res.message });
      setEmail('');
    } catch (err) {
      setFeedback({ type: 'err', text: err instanceof Error ? err.message : 'Unable to subscribe right now.' });
    } finally {
      setSubmitting(false);
    }
  };

  const linkClass = 'text-sm text-ink-600 transition-colors hover:text-clinical-700';

  return (
    <footer className="border-t border-line-200 bg-surface-50">
      <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                navigate('/');
              }}
              className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-ink-900"
            >
              <BrandMark className="h-7 w-7" />
              <span>{settings?.hospitalName || 'Niramaya Hospital'}</span>
            </a>
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-ink-600">
              {settings?.tagline || 'Compassionate, evidence-based care backed by modern diagnostics.'}
            </p>
            <p className="mt-4 text-xs text-ink-500">
              {settings?.accreditationNote || '250-Bed Multispecialty Facility'}
            </p>
            <div className="mt-5 flex flex-wrap items-center gap-4 text-sm">
              <button
                type="button"
                onClick={openEmergency}
                className="font-medium text-red-700 underline-offset-4 hover:underline"
              >
                24/7 Emergency: {settings?.emergencyPhone || '+91 11 4100 0102'}
              </button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={openSearch}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-ink-700 hover:text-clinical-700"
              >
                <Search className="h-4 w-4" aria-hidden="true" />
                <span>Search Hospital</span>
              </button>
              {whatsappHref && (
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-sm font-medium text-sage-700 hover:underline"
                >
                  WhatsApp Desk
                </a>
              )}
            </div>
          </div>

          <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-5">
            <div>
              <h3 className="font-display text-sm font-semibold text-ink-900">Clinical Care</h3>
              <ul className="mt-3 space-y-2.5">
                <li><a href="/departments" onClick={(e) => { e.preventDefault(); navigate('/departments'); }} className={linkClass}>Departments</a></li>
                <li><a href="/doctors" onClick={(e) => { e.preventDefault(); navigate('/doctors'); }} className={linkClass}>Find a Doctor</a></li>
                <li><a href="/book" onClick={(e) => { e.preventDefault(); navigate('/book'); }} className={linkClass}>Book Appointment</a></li>
                <li><a href="/blog" onClick={(e) => { e.preventDefault(); navigate('/blog'); }} className={linkClass}>Health Articles</a></li>
                <li><a href="/faq" onClick={(e) => { e.preventDefault(); navigate('/faq'); }} className={linkClass}>FAQs</a></li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-ink-900">Portals</h3>
              <ul className="mt-3 space-y-2.5">
                <li><a href="/portal?role=patient" onClick={(e) => { e.preventDefault(); navigate('/portal', { role: 'patient' }); }} className={linkClass}>Patient Portal</a></li>
                <li><a href="/portal?role=doctor" onClick={(e) => { e.preventDefault(); navigate('/portal', { role: 'doctor' }); }} className={linkClass}>Doctor Login</a></li>
                <li><a href="/portal?role=admin" onClick={(e) => { e.preventDefault(); navigate('/portal', { role: 'admin' }); }} className={linkClass}>Admin Dashboard</a></li>
                <li><a href="/setup-docs" onClick={(e) => { e.preventDefault(); navigate('/setup-docs'); }} className={linkClass}>Sheets & API Docs</a></li>
              </ul>
            </div>

            <div>
              <h3 className="font-display text-sm font-semibold text-ink-900">Hospital</h3>
              <ul className="mt-3 space-y-2.5">
                <li><a href="/about" onClick={(e) => { e.preventDefault(); navigate('/about'); }} className={linkClass}>About Us</a></li>
                <li><a href="/contact" onClick={(e) => { e.preventDefault(); navigate('/contact'); }} className={linkClass}>Contact & Hours</a></li>
                <li><a href="/privacy" onClick={(e) => { e.preventDefault(); navigate('/privacy'); }} className={linkClass}>Privacy Policy</a></li>
                <li><a href="/terms" onClick={(e) => { e.preventDefault(); navigate('/terms'); }} className={linkClass}>Terms & Conditions</a></li>
                <li><a href="/disclaimer" onClick={(e) => { e.preventDefault(); navigate('/disclaimer'); }} className={linkClass}>Medical Disclaimer</a></li>
              </ul>
            </div>
          </div>

          <div className="lg:col-span-3">
            <h3 className="font-display text-sm font-semibold text-ink-900">Health Newsletter</h3>
            <p className="mt-3 text-sm leading-relaxed text-ink-600">
              Monthly preventive care notes and seasonal wellness advice written by our physicians.
            </p>
            <form onSubmit={handleSubscribe} className="mt-4 flex flex-col gap-2">
              <label htmlFor="newsletter-email" className="sr-only">Email address</label>
              <input
                id="newsletter-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                required
                className="w-full rounded-lg border border-line-200 bg-white px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-500 focus:border-clinical-600 focus:outline-none"
              />
              <button
                type="submit"
                disabled={submitting}
                className="rounded-lg bg-ink-900 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-clinical-700 disabled:opacity-60"
              >
                {submitting ? 'Subscribing…' : 'Subscribe'}
              </button>
              {feedback && (
                <p className={`text-xs ${feedback.type === 'ok' ? 'text-sage-700' : 'text-red-700'}`}>
                  {feedback.text}
                </p>
              )}
            </form>
          </div>
        </div>

        <div className="mt-12 flex flex-col justify-between gap-4 border-t border-line-200 pt-6 text-xs text-ink-500 sm:flex-row sm:items-center">
          <p>© {new Date().getFullYear()} {settings?.legalName || 'Niramaya Multispecialty Hospital'}. All rights reserved.</p>
          <p>
            Information on this website does not replace medical advice. In emergencies, call 112 immediately.
          </p>
        </div>
      </div>
    </footer>
  );
}
