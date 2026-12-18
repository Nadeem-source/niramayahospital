import { ArrowRight, Check } from 'lucide-react';
import { useEffect, useState } from 'react';
import { DepartmentIcon, DepartmentVisual } from '../components/DepartmentVisual';
import { PageMeta } from '../components/PageMeta';
import { useHospital } from '../context/HospitalContext';
import { useRouter } from '../hooks/useRouter';
import { BTN_PRIMARY, BTN_SECONDARY } from '../styles/theme';
import { formatCurrency, formatDaysCompact } from '../utils/format';

export function DepartmentsPage() {
  const { catalog, loading } = useHospital();
  const { route, navigate } = useRouter();
  const [selectedSlug, setSelectedSlug] = useState(route.params.dept || '');

  useEffect(() => {
    if (route.params.dept) {
      setSelectedSlug(route.params.dept);
    } else if (catalog?.departments.length && !selectedSlug) {
      setSelectedSlug(catalog.departments[0].slug);
    }
  }, [route.params.dept, catalog, selectedSlug]);

  if (loading || !catalog) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="h-10 w-64 animate-pulse rounded bg-surface-100" />
        <div className="mt-8 h-80 animate-pulse rounded-2xl bg-surface-100" />
      </div>
    );
  }

  const activeDepartment =
    catalog.departments.find((d) => d.slug === selectedSlug) || catalog.departments[0];
  const deptDoctors = activeDepartment
    ? catalog.doctors.filter((doc) => doc.departmentId === activeDepartment.departmentId)
    : [];

  return (
    <div className="bg-white py-12 lg:py-16">
      <PageMeta
        title="Hospital Departments"
        description="Explore all 12 clinical departments at Niramaya Hospital including Cardiology, Neurology, Orthopedics, Pediatrics, Emergency Medicine, Radiology, and Pathology."
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-clinical-700">Clinical Specialties</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">
            Hospital Departments
          </h1>
          <p className="mt-3 text-base text-ink-600">
            Twelve specialized departments staffed by experienced physicians and coordinated through a shared electronic record system.
          </p>
        </div>

        {/* Interactive Master-Detail Department Explorer */}
        {activeDepartment && (
          <div className="mt-10 grid items-start gap-8 border-t border-line-200 pt-8 lg:grid-cols-12">
            {/* Sidebar department selector */}
            <aside className="lg:col-span-4">
              <p className="mb-3 text-xs font-medium text-ink-500">
                Select a Department ({catalog.departments.length})
              </p>
              <div className="grid grid-cols-1 gap-1 sm:grid-cols-2 lg:grid-cols-1">
                {catalog.departments.map((dept) => {
                  const isActive = dept.departmentId === activeDepartment.departmentId;
                  return (
                    <button
                      key={dept.departmentId}
                      type="button"
                      onClick={() => setSelectedSlug(dept.slug)}
                      className={`flex items-center justify-between gap-3 rounded-lg px-3.5 py-2.5 text-left text-sm transition-colors ${
                        isActive
                          ? 'bg-clinical-600 font-medium text-white'
                          : 'text-ink-700 hover:bg-surface-50 hover:text-ink-900'
                      }`}
                    >
                      <span className="inline-flex min-w-0 items-center gap-2.5">
                        <DepartmentIcon
                          iconName={dept.iconName}
                          className={`h-4 w-4 shrink-0 ${isActive ? 'text-white' : 'text-clinical-700'}`}
                        />
                        <span className="truncate">{dept.name}</span>
                      </span>
                      <span className={`text-xs ${isActive ? 'text-clinical-100' : 'text-ink-500'}`}>
                        {dept.extension}
                      </span>
                    </button>
                  );
                })}
              </div>
            </aside>

            {/* Detail pane */}
            <section className="lg:col-span-8">
              <DepartmentVisual
                department={activeDepartment}
                className="rounded-2xl border border-line-200"
              />

              <div className="mt-6">
                <p className="text-xs text-ink-500">
                  {activeDepartment.floorLocation} <span aria-hidden="true">·</span> Ext. {activeDepartment.extension}{' '}
                  <span aria-hidden="true">·</span> Head: {activeDepartment.headDoctorName}
                </p>
                <h2 className="mt-1.5 font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
                  {activeDepartment.name}
                </h2>
                <p className="mt-3 text-base leading-relaxed text-ink-600">
                  {activeDepartment.description}
                </p>

                <div className="mt-8 border-t border-line-200 pt-6">
                  <h3 className="font-display text-base font-semibold text-ink-900">Key Services & Procedures</h3>
                  <ul className="mt-4 grid gap-3 sm:grid-cols-2">
                    {activeDepartment.services.map((srv) => (
                      <li key={srv} className="flex items-start gap-2.5 text-sm text-ink-700">
                        <Check className="mt-0.5 h-4 w-4 shrink-0 text-sage-700" aria-hidden="true" />
                        <span>{srv}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {deptDoctors.length > 0 && (
                  <div className="mt-8 border-t border-line-200 pt-6">
                    <h3 className="font-display text-base font-semibold text-ink-900">
                      Consultants in {activeDepartment.name}
                    </h3>
                    <div className="mt-4 divide-y divide-line-200">
                      {deptDoctors.map((doc) => (
                        <div
                          key={doc.doctorId}
                          className="flex flex-col justify-between gap-4 py-4 sm:flex-row sm:items-center"
                        >
                          <div>
                            <p className="text-sm font-semibold text-ink-900">{doc.fullName}</p>
                            <p className="text-xs text-ink-600">
                              {doc.qualifications} · {doc.experienceYears} yrs exp.
                            </p>
                            <p className="mt-1 text-xs text-ink-500 tabular-nums">
                              {formatDaysCompact(doc.availableDays)} · Fee {formatCurrency(doc.consultationFee)}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              navigate('/book', {
                                departmentId: activeDepartment.departmentId,
                                doctorId: doc.doctorId,
                              })
                            }
                            className={BTN_PRIMARY}
                          >
                            <span>Book Visit</span>
                            <ArrowRight className="h-4 w-4" aria-hidden="true" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                <div className="mt-8 flex flex-wrap gap-3">
                  <button
                    type="button"
                    onClick={() => navigate('/book', { departmentId: activeDepartment.departmentId })}
                    className={BTN_PRIMARY}
                  >
                    Schedule in {activeDepartment.name}
                  </button>
                  <button
                    type="button"
                    onClick={() => navigate('/doctors', { departmentId: activeDepartment.departmentId })}
                    className={BTN_SECONDARY}
                  >
                    View Department Doctors
                  </button>
                </div>
              </div>
            </section>
          </div>
        )}

        {/* Complete directory overview below for full SEO scanability */}
        <div className="mt-20 border-t border-line-200 pt-12">
          <h2 className="font-display text-2xl font-bold tracking-tight text-ink-900">
            All Departments at a Glance
          </h2>
          <div className="mt-8 grid gap-x-8 gap-y-8 sm:grid-cols-2 lg:grid-cols-3">
            {catalog.departments.map((dept) => (
              <div key={dept.departmentId} className="border-t border-line-200 pt-4">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-display text-base font-semibold text-ink-900">{dept.name}</h3>
                  <span className="text-xs text-ink-500">{dept.floorLocation}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">{dept.shortDescription}</p>
                <p className="mt-3 text-xs text-ink-500">Lead: {dept.headDoctorName}</p>
                <button
                  type="button"
                  onClick={() => {
                    setSelectedSlug(dept.slug);
                    window.scrollTo({ top: 0, behavior: 'smooth' });
                  }}
                  className="mt-2 text-xs font-medium text-clinical-700 hover:underline"
                >
                  Inspect services
                </button>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
