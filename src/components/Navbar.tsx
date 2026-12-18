import { Menu, X } from 'lucide-react';
import { useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useHospital } from '../context/HospitalContext';
import { useRouter } from '../hooks/useRouter';
import { BrandMark } from './BrandLogo';

const NAV_ITEMS = [
  { label: 'Doctors', path: '/doctors' },
  { label: 'Departments', path: '/departments' },
  { label: 'About', path: '/about' },
  { label: 'Contact', path: '/contact' },
];

export function Navbar() {
  const { route, navigate } = useRouter();
  const { catalog } = useHospital();
  const { user } = useAuth();
  const [mobileOpen, setMobileOpen] = useState(false);

  const hospitalName = catalog?.settings.hospitalName || 'Niramaya Hospital';
  const portalPath = user
    ? user.role === 'admin'
      ? '/portal/admin'
      : user.role === 'doctor'
        ? '/portal/doctor'
        : '/portal/patient'
    : '/portal';
  const portalLabel = user ? 'Dashboard' : 'Portals';

  const handleNav = (path: string) => {
    setMobileOpen(false);
    navigate(path);
  };

  return (
    <header className="sticky top-0 z-40 border-b border-line-200 bg-white/95 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
        {/* Zone 1: Single-line brand wordmark */}
        <a
          href="/"
          onClick={(e) => {
            e.preventDefault();
            handleNav('/');
          }}
          className="inline-flex items-center gap-2.5 font-display text-lg font-bold tracking-tight text-ink-900 whitespace-nowrap shrink-0"
        >
          <BrandMark className="h-7 w-7 shrink-0" />
          <span>{hospitalName}</span>
        </a>

        {/* Zone 2: Five concise single-line text links */}
        <nav aria-label="Primary navigation" className="hidden items-center gap-7 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = route.path === item.path;
            return (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.path);
                }}
                className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'border-clinical-600 text-clinical-700'
                    : 'border-transparent text-ink-600 hover:border-line-200 hover:text-ink-900'
                }`}
              >
                {item.label}
              </a>
            );
          })}
          <a
            href={portalPath}
            onClick={(e) => {
              e.preventDefault();
              handleNav(portalPath);
            }}
            className={`border-b-2 py-1 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
              route.path.startsWith('/portal')
                ? 'border-clinical-600 text-clinical-700'
                : 'border-transparent text-ink-600 hover:border-line-200 hover:text-ink-900'
            }`}
          >
            {portalLabel}
          </a>
        </nav>

        {/* Zone 3: Single primary CTA (plus mobile menu toggle on small screens) */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleNav('/book')}
            className="hidden rounded-lg bg-clinical-600 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-clinical-700 whitespace-nowrap shrink-0 md:inline-flex"
          >
            Book Appointment
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen((prev) => !prev)}
            aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileOpen}
            className="inline-flex h-11 w-11 items-center justify-center rounded-lg text-ink-700 hover:bg-surface-100 md:hidden"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-line-200 bg-white px-4 py-4 md:hidden">
          <nav aria-label="Mobile navigation" className="flex flex-col gap-1">
            {[...NAV_ITEMS, { label: portalLabel, path: portalPath }].map((item) => (
              <a
                key={item.path}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  handleNav(item.path);
                }}
                className={`rounded-lg px-3 py-3 text-base font-medium ${
                  route.path === item.path ? 'bg-clinical-50 text-clinical-700' : 'text-ink-700 hover:bg-surface-50'
                }`}
              >
                {item.label}
              </a>
            ))}
            <button
              type="button"
              onClick={() => handleNav('/book')}
              className="mt-3 w-full rounded-lg bg-clinical-600 px-4 py-3 text-sm font-medium text-white hover:bg-clinical-700"
            >
              Book Appointment
            </button>
          </nav>
        </div>
      )}
    </header>
  );
}
