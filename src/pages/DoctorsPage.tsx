import { Search } from 'lucide-react';
import { useMemo, useState } from 'react';
import { DoctorAvatar } from '../components/DoctorAvatar';
import { PageMeta } from '../components/PageMeta';
import { useHospital } from '../context/HospitalContext';
import { useRouter } from '../hooks/useRouter';
import { BTN_PRIMARY, INPUT_CLASS } from '../styles/theme';
import { formatCurrency, formatDaysCompact, formatTimeSlot } from '../utils/format';

export function DoctorsPage() {
  const { catalog, loading } = useHospital();
  const { route, navigate } = useRouter();
  const [search, setSearch] = useState('');
  const [departmentFilter, setDepartmentFilter] = useState(route.params.departmentId || 'all');

  const filteredDoctors = useMemo(() => {
    if (!catalog) return [];
    const q = search.trim().toLowerCase();
    return catalog.doctors.filter((doc) => {
      if (departmentFilter !== 'all' && doc.departmentId !== departmentFilter) return false;
      if (!q) return true;
      return (
        doc.fullName.toLowerCase().includes(q) ||
        doc.departmentName.toLowerCase().includes(q) ||
        doc.specialization.toLowerCase().includes(q) ||
        doc.qualifications.toLowerCase().includes(q)
      );
    });
  }, [catalog, search, departmentFilter]);

  return (
    <div className="bg-white py-12 lg:py-16">
      <PageMeta
        title="Doctors & Specialists"
        description="Browse Niramaya Hospital's qualified doctors by department, experience, consultation fee, and available time slots, and book appointments online."
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-clinical-700">Medical Directory</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">
            Our Doctors & Specialists
          </h1>
          <p className="mt-3 text-base text-ink-600">
            Search by name or filter by department to compare qualifications, consultation fees, and weekly OPD schedules.
          </p>
        </div>

        {/* Search & Department Filter */}
        <div className="mt-8 grid gap-4 border-t border-b border-line-200 py-5 sm:grid-cols-12">
          <div className="relative sm:col-span-7">
            <Search
              className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-500"
              aria-hidden="true"
            />
            <label htmlFor="doctor-search" className="sr-only">Search doctors</label>
            <input
              id="doctor-search"
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search by doctor name, specialization, or degree…"
              className={`${INPUT_CLASS} pl-10`}
            />
          </div>
          <div className="sm:col-span-5">
            <label htmlFor="department-select" className="sr-only">Filter by department</label>
            <select
              id="department-select"
              value={departmentFilter}
              onChange={(e) => setDepartmentFilter(e.target.value)}
              className={INPUT_CLASS}
            >
              <option value="all">All Departments ({catalog?.departments.length || 0})</option>
              {catalog?.departments.map((dept) => (
                <option key={dept.departmentId} value={dept.departmentId}>
                  {dept.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        <p className="mt-4 text-xs text-ink-500 tabular-nums">
          Showing {filteredDoctors.length} {filteredDoctors.length === 1 ? 'doctor' : 'doctors'}
        </p>

        {loading ? (
          <div className="mt-8 grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[1, 2, 3, 4, 5, 6].map((n) => (
              <div key={n} className="space-y-3">
                <div className="aspect-[3/4] animate-pulse rounded-xl bg-surface-100" />
                <div className="h-5 w-2/3 animate-pulse rounded bg-surface-100" />
                <div className="h-4 w-1/2 animate-pulse rounded bg-surface-100" />
              </div>
            ))}
          </div>
        ) : filteredDoctors.length === 0 ? (
          <div className="mt-10 rounded-xl border border-line-200 bg-surface-50 p-10 text-center">
            <p className="text-sm font-medium text-ink-900">No doctors matched your filter.</p>
            <p className="mt-1 text-sm text-ink-600">Try clearing the search query or selecting another department.</p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setDepartmentFilter('all');
              }}
              className="mt-4 text-sm font-medium text-clinical-700 hover:underline"
            >
              Reset filters
            </button>
          </div>
        ) : (
          <div className="mt-8 grid gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
            {filteredDoctors.map((doc) => (
              <article key={doc.doctorId} className="group flex flex-col">
                <DoctorAvatar
                  name={doc.fullName}
                  department={doc.departmentName}
                  photoUrl={doc.photoUrl}
                  className="rounded-xl border border-line-200"
                />
                <div className="mt-4 flex flex-1 flex-col">
                  <p className="text-xs text-ink-500">
                    {doc.departmentName} <span aria-hidden="true">·</span> {doc.experienceYears} yrs exp.
                  </p>
                  <h2 className="mt-1 font-display text-lg font-semibold text-ink-900">{doc.fullName}</h2>
                  <p className="text-sm font-medium text-clinical-700">{doc.specialization}</p>
                  <p className="mt-1 text-xs leading-relaxed text-ink-600">{doc.qualifications}</p>
                  <p className="mt-3 text-sm leading-relaxed text-ink-600">{doc.bio}</p>

                  <dl className="mt-4 space-y-2 border-t border-line-200 pt-3.5 text-xs">
                    <div className="flex justify-between gap-4">
                      <dt className="text-ink-500">Consultation Fee</dt>
                      <dd className="font-mono font-semibold text-ink-900 tabular-nums">
                        {formatCurrency(doc.consultationFee)}
                      </dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-ink-500">Available Days</dt>
                      <dd className="text-right text-ink-900">{formatDaysCompact(doc.availableDays)}</dd>
                    </div>
                    <div className="flex justify-between gap-4">
                      <dt className="text-ink-500">Typical Slots</dt>
                      <dd className="text-right text-ink-700 tabular-nums">
                        {doc.timeSlots.slice(0, 3).map(formatTimeSlot).join(', ')}
                        {doc.timeSlots.length > 3 ? ` +${doc.timeSlots.length - 3} more` : ''}
                      </dd>
                    </div>
                  </dl>

                  <button
                    type="button"
                    onClick={() => navigate('/book', { doctorId: doc.doctorId, departmentId: doc.departmentId })}
                    className={`${BTN_PRIMARY} mt-5 w-full`}
                  >
                    Book Appointment
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
