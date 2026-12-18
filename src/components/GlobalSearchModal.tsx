import { ArrowRight, Search, X } from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import { useHospital } from '../context/HospitalContext';
import { useUI } from '../context/UIContext';
import { useRouter } from '../hooks/useRouter';

export function GlobalSearchModal() {
  const { searchOpen, closeSearch } = useUI();
  const { catalog } = useHospital();
  const { navigate } = useRouter();
  const [query, setQuery] = useState('');

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && searchOpen) closeSearch();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [searchOpen, closeSearch]);

  useEffect(() => {
    if (!searchOpen) setQuery('');
  }, [searchOpen]);

  const results = useMemo(() => {
    if (!catalog) return { doctors: [], departments: [], services: [], articles: [] };
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        doctors: catalog.doctors.slice(0, 4),
        departments: catalog.departments.slice(0, 4),
        services: catalog.services.slice(0, 3),
        articles: [],
      };
    }
    return {
      doctors: catalog.doctors
        .filter(
          (d) =>
            d.fullName.toLowerCase().includes(q) ||
            d.departmentName.toLowerCase().includes(q) ||
            d.specialization.toLowerCase().includes(q),
        )
        .slice(0, 5),
      departments: catalog.departments
        .filter(
          (d) =>
            d.name.toLowerCase().includes(q) ||
            d.shortDescription.toLowerCase().includes(q) ||
            d.services.some((s) => s.toLowerCase().includes(q)),
        )
        .slice(0, 5),
      services: catalog.services
        .filter((s) => s.title.toLowerCase().includes(q) || s.description.toLowerCase().includes(q))
        .slice(0, 4),
      articles: catalog.articles
        .filter((a) => a.title.toLowerCase().includes(q) || a.excerpt.toLowerCase().includes(q))
        .slice(0, 3),
    };
  }, [catalog, query]);

  if (!searchOpen) return null;

  const total =
    results.doctors.length + results.departments.length + results.services.length + results.articles.length;

  const go = (path: string, params?: Record<string, string>) => {
    closeSearch();
    navigate(path, params);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-start justify-center bg-ink-900/45 px-4 pt-16 pb-8 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-label="Search doctors, departments, and services"
      onClick={closeSearch}
    >
      <div
        className="w-full max-w-2xl overflow-hidden rounded-2xl border border-line-200 bg-white shadow-xl"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-3 border-b border-line-200 px-4 py-3.5">
          <Search className="h-5 w-5 shrink-0 text-ink-500" aria-hidden="true" />
          <input
            type="text"
            autoFocus
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search doctors, departments, diagnostic services, or health topics…"
            className="w-full bg-transparent text-sm text-ink-900 placeholder:text-ink-500 focus:outline-none"
          />
          <button
            type="button"
            onClick={closeSearch}
            aria-label="Close search"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-ink-500 hover:bg-surface-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="max-h-[70vh] overflow-y-auto p-4 sm:p-5">
          {total === 0 ? (
            <p className="py-10 text-center text-sm text-ink-500">
              No results matched “{query}”. Try searching for Cardiology, MRI, Pediatrics, or a specialist name.
            </p>
          ) : (
            <div className="space-y-6">
              {results.doctors.length > 0 && (
                <div>
                  <p className="mb-2 px-2 text-xs font-medium text-ink-500">Doctors</p>
                  <ul className="divide-y divide-line-200/70">
                    {results.doctors.map((doc) => (
                      <li key={doc.doctorId}>
                        <button
                          type="button"
                          onClick={() => go('/book', { doctorId: doc.doctorId, departmentId: doc.departmentId })}
                          className="flex w-full items-center justify-between gap-4 rounded-lg px-2 py-2.5 text-left hover:bg-surface-50"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink-900">{doc.fullName}</p>
                            <p className="truncate text-xs text-ink-500">
                              {doc.departmentName} · {doc.specialization}
                            </p>
                          </div>
                          <span className="inline-flex items-center gap-1 text-xs font-medium text-clinical-700 whitespace-nowrap">
                            Book <ArrowRight className="h-3.5 w-3.5" />
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.departments.length > 0 && (
                <div>
                  <p className="mb-2 px-2 text-xs font-medium text-ink-500">Departments</p>
                  <ul className="divide-y divide-line-200/70">
                    {results.departments.map((dept) => (
                      <li key={dept.departmentId}>
                        <button
                          type="button"
                          onClick={() => go('/departments', { dept: dept.slug })}
                          className="flex w-full items-center justify-between gap-4 rounded-lg px-2 py-2.5 text-left hover:bg-surface-50"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink-900">{dept.name}</p>
                            <p className="truncate text-xs text-ink-500">{dept.shortDescription}</p>
                          </div>
                          <ArrowRight className="h-4 w-4 shrink-0 text-ink-500" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.services.length > 0 && (
                <div>
                  <p className="mb-2 px-2 text-xs font-medium text-ink-500">Services & Facilities</p>
                  <ul className="divide-y divide-line-200/70">
                    {results.services.map((srv) => (
                      <li key={srv.serviceId}>
                        <button
                          type="button"
                          onClick={() => go('/about')}
                          className="flex w-full items-center justify-between gap-4 rounded-lg px-2 py-2.5 text-left hover:bg-surface-50"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink-900">{srv.title}</p>
                            <p className="truncate text-xs text-ink-500">{srv.availability}</p>
                          </div>
                          <ArrowRight className="h-4 w-4 shrink-0 text-ink-500" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              {results.articles.length > 0 && (
                <div>
                  <p className="mb-2 px-2 text-xs font-medium text-ink-500">Health Articles</p>
                  <ul className="divide-y divide-line-200/70">
                    {results.articles.map((art) => (
                      <li key={art.articleId}>
                        <button
                          type="button"
                          onClick={() => go('/blog', { article: art.articleId })}
                          className="flex w-full items-center justify-between gap-4 rounded-lg px-2 py-2.5 text-left hover:bg-surface-50"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-medium text-ink-900">{art.title}</p>
                            <p className="truncate text-xs text-ink-500">
                              {art.authorName} · {art.readTime}
                            </p>
                          </div>
                          <ArrowRight className="h-4 w-4 shrink-0 text-ink-500" />
                        </button>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
