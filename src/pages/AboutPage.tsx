import { ArrowRight } from 'lucide-react';
import { HOSPITAL_IMAGES } from '../assets/images';
import { PageMeta } from '../components/PageMeta';
import { useHospital } from '../context/HospitalContext';
import { useRouter } from '../hooks/useRouter';
import { BTN_PRIMARY, BTN_SECONDARY } from '../styles/theme';

export function AboutPage() {
  const { catalog } = useHospital();
  const { navigate } = useRouter();
  const settings = catalog?.settings;

  return (
    <div className="bg-white py-12 lg:py-16">
      <PageMeta
        title="About Hospital & Facilities"
        description="Learn about Niramaya Multispecialty Hospital's mission, clinical safety standards, 250-bed inpatient care, and diagnostic facilities."
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-stretch gap-10 lg:grid-cols-12">
          <div className="flex flex-col justify-center lg:col-span-6">
            <p className="text-sm font-medium text-clinical-700">About {settings?.hospitalName || 'Niramaya Hospital'}</p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">
              Dependable multispecialty care grounded in human trust
            </h1>
            <p className="mt-4 text-base leading-relaxed text-ink-600">{settings?.aboutSummary}</p>
            <p className="mt-4 text-sm text-sage-700 font-medium">{settings?.accreditationNote}</p>
            <div className="mt-7 flex flex-wrap gap-3">
              <button type="button" onClick={() => navigate('/book')} className={BTN_PRIMARY}>
                <span>Book Appointment</span>
                <ArrowRight className="h-4 w-4" />
              </button>
              <button type="button" onClick={() => navigate('/doctors')} className={BTN_SECONDARY}>
                Meet Our Doctors
              </button>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-surface-100 lg:aspect-auto lg:h-full">
              <img
                src={HOSPITAL_IMAGES.hero}
                alt="Male physicians consulting in the Niramaya Hospital main atrium"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
            </div>
          </div>
        </div>

        {/* Mission & Vision */}
        <div className="mt-16 grid gap-10 border-t border-b border-line-200 py-12 md:grid-cols-2">
          <div>
            <p className="text-xs font-medium text-clinical-700">Our Mission</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-ink-900">Clear, ethical care for every visit</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-600">{settings?.mission}</p>
          </div>
          <div>
            <p className="text-xs font-medium text-sage-700">Our Vision</p>
            <h2 className="mt-2 font-display text-xl font-semibold text-ink-900">Accessible excellence across the region</h2>
            <p className="mt-3 text-sm leading-relaxed text-ink-600">{settings?.vision}</p>
          </div>
        </div>

        {/* Hospital Facilities */}
        <div className="mt-16">
          <div className="grid items-center gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <div className="aspect-[4/3] overflow-hidden rounded-2xl bg-surface-100">
                <img
                  src={HOSPITAL_IMAGES.diagnostics}
                  alt="Male doctor and male radiology technician inspecting a scan in our MRI suite"
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
              </div>
            </div>
            <div className="lg:col-span-7">
              <p className="text-sm font-medium text-clinical-700">Infrastructure & Facilities</p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
                Designed for faster answers and calmer recovery
              </h2>
              <div className="mt-6 divide-y divide-line-200 border-t border-b border-line-200">
                {catalog?.services.map((srv) => (
                  <div key={srv.serviceId} className="py-4">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-display text-sm font-semibold text-ink-900">{srv.title}</h3>
                      <span className="text-xs text-ink-500">{srv.availability}</span>
                    </div>
                    <p className="mt-1 text-sm text-ink-600">{srv.description}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Opening Hours */}
        <div className="mt-16 rounded-2xl border border-line-200 bg-surface-50 p-6 sm:p-8">
          <h2 className="font-display text-xl font-semibold text-ink-900">Hospital Hours & Timings</h2>
          <dl className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-4 text-sm">
            <div>
              <dt className="text-xs text-ink-500">Outpatient (OPD)</dt>
              <dd className="mt-1 font-medium text-ink-900">{settings?.opdHours}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Emergency & Trauma</dt>
              <dd className="mt-1 font-medium text-red-700">{settings?.emergencyHours}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Inpatient Visiting</dt>
              <dd className="mt-1 font-medium text-ink-900">{settings?.visitingHours}</dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Pharmacy & Lab</dt>
              <dd className="mt-1 font-medium text-ink-900">{settings?.pharmacyHours}</dd>
            </div>
          </dl>
        </div>
      </div>
    </div>
  );
}
