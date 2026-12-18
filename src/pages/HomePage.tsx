import { ArrowRight, MessageSquare, Phone, Search } from 'lucide-react';
import { useState } from 'react';
import { HOSPITAL_IMAGES } from '../assets/images';
import { DoctorAvatar } from '../components/DoctorAvatar';
import { HospitalMap } from '../components/HospitalMap';
import { PageMeta } from '../components/PageMeta';
import { useHospital } from '../context/HospitalContext';
import { useUI } from '../context/UIContext';
import { useRouter } from '../hooks/useRouter';
import { BTN_EMERGENCY, BTN_PRIMARY, BTN_SECONDARY } from '../styles/theme';
import { formatCurrency, formatDate, formatDaysCompact } from '../utils/format';

export function HomePage() {
  const { catalog, loading } = useHospital();
  const { navigate } = useRouter();
  const { openEmergency, openAssistant, openSearch } = useUI();
  const [heroImgError, setHeroImgError] = useState(false);
  const [facilityImgError, setFacilityImgError] = useState(false);

  if (loading || !catalog) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="grid gap-10 lg:grid-cols-12">
          <div className="space-y-5 lg:col-span-6">
            <div className="h-4 w-48 animate-pulse rounded bg-surface-100" />
            <div className="h-14 w-full animate-pulse rounded bg-surface-100" />
            <div className="h-20 w-5/6 animate-pulse rounded bg-surface-100" />
          </div>
          <div className="aspect-[16/10] animate-pulse rounded-2xl bg-surface-100 lg:col-span-6" />
        </div>
      </div>
    );
  }

  const { settings, departments, doctors, services, articles, testimonials } = catalog;
  const featuredDoctors = doctors.filter((d) => d.isFeatured).slice(0, 3);
  const whatsappHref = `https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
    'Hello Niramaya Hospital, I would like to enquire about an appointment.',
  )}`;

  return (
    <div>
      <PageMeta
        title="Advanced Healthcare for a Healthier Tomorrow"
        description={settings.heroSubheadline}
      />

      {/* Hero Section */}
      <section className="border-b border-line-200 bg-white">
        <div className="mx-auto max-w-6xl px-4 pt-10 pb-12 sm:px-6 lg:px-8 lg:pt-14 lg:pb-16">
          <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
            <div className="flex flex-col justify-center lg:col-span-6">
              <p className="text-sm font-medium text-sage-700">
                {settings.accreditationNote}
              </p>
              <h1 className="mt-4 font-display text-[clamp(2.25rem,4vw,3.4rem)] leading-[1.08] font-bold tracking-tight text-ink-900">
                {settings.heroHeadline}
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-ink-600">
                {settings.heroSubheadline}
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-3">
                <button
                  type="button"
                  onClick={() => navigate('/book')}
                  className={BTN_PRIMARY}
                >
                  <span>Book Appointment</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={openEmergency}
                  className={BTN_EMERGENCY}
                >
                  <Phone className="h-4 w-4" aria-hidden="true" />
                  <span>Emergency Contact</span>
                </button>
              </div>

              <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink-600">
                <button
                  type="button"
                  onClick={() => openAssistant()}
                  className="inline-flex items-center gap-1.5 font-medium text-clinical-700 underline-offset-4 hover:underline"
                >
                  <MessageSquare className="h-4 w-4" aria-hidden="true" />
                  <span>Ask AI Assistant (English / हिंदी)</span>
                </button>
                <span aria-hidden="true" className="text-line-200">|</span>
                <button
                  type="button"
                  onClick={openSearch}
                  className="inline-flex items-center gap-1.5 text-ink-600 hover:text-ink-900"
                >
                  <Search className="h-4 w-4" aria-hidden="true" />
                  <span>Search doctors & tests</span>
                </button>
              </div>
            </div>

            <div className="lg:col-span-6">
              {!heroImgError ? (
                <div className="aspect-[16/10] w-full overflow-hidden rounded-2xl bg-surface-100 lg:aspect-auto lg:h-full lg:min-h-[420px]">
                  <img
                    src={HOSPITAL_IMAGES.hero}
                    alt="Two male physicians walking through the sunlit atrium of Niramaya Hospital"
                    referrerPolicy="no-referrer"
                    onError={() => setHeroImgError(true)}
                    className="h-full w-full object-cover object-center"
                  />
                </div>
              ) : (
                <div className="flex h-full min-h-[360px] items-center justify-center rounded-2xl bg-gradient-to-br from-clinical-50 to-sage-50 p-8 text-center">
                  <div>
                    <p className="font-display text-xl font-bold text-ink-900">{settings.hospitalName}</p>
                    <p className="mt-2 text-sm text-ink-600">Modern multispecialty care since {settings.establishedYear}</p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Full-width 4-column key facts strip */}
          <dl className="mt-12 grid grid-cols-2 gap-x-8 gap-y-6 border-t border-line-200 pt-8 lg:grid-cols-4">
            <div>
              <dt className="text-xs text-ink-500">Clinical Specialties</dt>
              <dd className="mt-1 font-display text-2xl font-bold text-ink-900 tabular-nums">
                {departments.length} Departments
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Emergency & Trauma</dt>
              <dd className="mt-1 font-display text-2xl font-bold text-ink-900 tabular-nums">
                24 / 7 Open
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Inpatient Capacity</dt>
              <dd className="mt-1 font-display text-2xl font-bold text-ink-900 tabular-nums">
                250 Beds & ICU
              </dd>
            </div>
            <div>
              <dt className="text-xs text-ink-500">Established</dt>
              <dd className="mt-1 font-display text-2xl font-bold text-ink-900 tabular-nums">
                Since {settings.establishedYear}
              </dd>
            </div>
          </dl>
        </div>
      </section>

      {/* About Hospital & Facilities */}
      <section className="border-b border-line-200 bg-surface-50 py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-stretch gap-10 lg:grid-cols-12 lg:gap-14">
            <div className="lg:col-span-5">
              {!facilityImgError ? (
                <div className="aspect-[4/3] w-full overflow-hidden rounded-2xl bg-surface-100 lg:aspect-auto lg:h-full lg:min-h-[380px]">
                  <img
                    src={HOSPITAL_IMAGES.diagnostics}
                    alt="Male senior physician and male technician reviewing an MRI scan in Niramaya Hospital diagnostic suite"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                    onError={() => setFacilityImgError(true)}
                    className="h-full w-full object-cover object-center"
                  />
                </div>
              ) : (
                <div className="flex h-full min-h-[320px] items-center justify-center rounded-2xl bg-clinical-50 p-6 text-center text-sm text-ink-600">
                  In-House Diagnostic Imaging & Laboratory Wing
                </div>
              )}
            </div>

            <div className="flex flex-col justify-center lg:col-span-7">
              <p className="text-sm font-medium text-clinical-700">About Our Hospital & Facilities</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900">
                Coordinated medicine built around clarity and patient safety
              </h2>
              <p className="mt-4 max-w-2xl text-base leading-relaxed text-ink-600">
                {settings.aboutSummary}
              </p>

              <div className="mt-8 grid gap-x-8 gap-y-5 border-t border-line-200 pt-6 sm:grid-cols-2">
                <div>
                  <h3 className="font-display text-sm font-semibold text-ink-900">3-Tesla MRI & 128-Slice CT</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-600">
                    Low-dose diagnostic imaging with same-day structured radiologist interpretation.
                  </p>
                </div>
                <div>
                  <h3 className="font-display text-sm font-semibold text-ink-900">Automated Pathology Lab</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-600">
                    24-hour biochemistry, hematology, and microbiology reporting linked to your portal.
                  </p>
                </div>
                <div>
                  <h3 className="font-display text-sm font-semibold text-ink-900">Monitored ICU & CCU</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-600">
                    Dedicated intensivist oversight and continuous multi-parameter bedside monitoring.
                  </p>
                </div>
                <div>
                  <h3 className="font-display text-sm font-semibold text-ink-900">In-House 24-Hour Pharmacy</h3>
                  <p className="mt-1 text-sm leading-relaxed text-ink-600">
                    Temperature-controlled dispensing with verified prescription review around the clock.
                  </p>
                </div>
              </div>

              <div className="mt-8">
                <button type="button" onClick={() => navigate('/about')} className={BTN_SECONDARY}>
                  <span>Explore Hospital Facilities</span>
                  <ArrowRight className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Medical Services & Departments */}
      <section className="border-b border-line-200 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-clinical-700">Our Medical Services</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900">
                Complete care from routine checkups to critical response
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/departments')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-clinical-700 hover:underline whitespace-nowrap"
            >
              <span>View all {departments.length} departments</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-10 grid gap-x-10 border-t border-line-200 md:grid-cols-2">
            {services.slice(0, 6).map((service, index) => (
              <div
                key={service.serviceId}
                className="flex flex-col justify-between border-b border-line-200 py-6"
              >
                <div className="flex items-baseline justify-between gap-4">
                  <h3 className="font-display text-base font-semibold text-ink-900">
                    <span className="mr-2 font-mono text-sm font-normal text-clinical-700 tabular-nums">
                      {String(index + 1).padStart(2, '0')}.
                    </span>
                    {service.title}
                  </h3>
                  <span className="text-xs text-ink-500 whitespace-nowrap">{service.availability}</span>
                </div>
                <p className="mt-2 text-sm leading-relaxed text-ink-600">{service.description}</p>
              </div>
            ))}
          </div>

          {/* All 12 Departments index */}
          <div className="mt-14">
            <div className="flex items-center justify-between gap-4">
              <h3 className="font-display text-lg font-semibold text-ink-900">Specialist Departments</h3>
              <p className="hidden text-xs text-ink-500 sm:block">Select a department to view services and doctors</p>
            </div>
            <div className="mt-5 grid grid-cols-1 gap-x-6 gap-y-1 border-t border-line-200 sm:grid-cols-2 lg:grid-cols-4">
              {departments.map((dept) => (
                <button
                  key={dept.departmentId}
                  type="button"
                  onClick={() => navigate('/departments', { dept: dept.slug })}
                  className="group flex items-center justify-between gap-3 border-b border-line-200 py-3.5 text-left transition-colors hover:border-clinical-600"
                >
                  <div className="min-w-0">
                    <p className="truncate text-sm font-medium text-ink-900 group-hover:text-clinical-700">
                      {dept.name}
                    </p>
                    <p className="truncate text-xs text-ink-500">{dept.headDoctorName}</p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-ink-500 transition-transform group-hover:translate-x-0.5 group-hover:text-clinical-700" />
                </button>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Featured Doctors */}
      <section className="border-b border-line-200 bg-surface-50 py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-clinical-700">Featured Doctors</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900">
                Senior specialists leading your care
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/doctors')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-clinical-700 hover:underline whitespace-nowrap"
            >
              <span>Meet all {doctors.length} doctors</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {featuredDoctors.map((doc) => (
              <article key={doc.doctorId} className="group flex flex-col">
                <DoctorAvatar
                  name={doc.fullName}
                  department={doc.departmentName}
                  photoUrl={doc.photoUrl}
                  className="rounded-xl border border-line-200"
                />
                <div className="mt-4 flex flex-1 flex-col">
                  <p className="text-xs text-ink-500">
                    {doc.departmentName} <span aria-hidden="true">·</span> {doc.experienceYears} yrs experience
                  </p>
                  <h3 className="mt-1 font-display text-lg font-semibold text-ink-900">{doc.fullName}</h3>
                  <p className="mt-1 text-sm text-ink-600">{doc.qualifications}</p>
                  <div className="mt-3 flex items-center justify-between border-t border-line-200 pt-3 text-xs text-ink-600">
                    <span>{formatDaysCompact(doc.availableDays)}</span>
                    <span className="font-mono font-medium text-ink-900 tabular-nums">
                      {formatCurrency(doc.consultationFee)}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => navigate('/book', { doctorId: doc.doctorId, departmentId: doc.departmentId })}
                    className="mt-4 w-full rounded-lg border border-line-200 bg-white px-4 py-2.5 text-sm font-medium text-ink-900 transition-colors hover:border-clinical-600 hover:bg-clinical-50 hover:text-clinical-800"
                  >
                    Book Appointment
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* AI Health Assistant Introduction Band */}
      <section className="border-b border-line-200 bg-clinical-50/70 py-14">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-center gap-8 lg:grid-cols-12">
            <div className="lg:col-span-7">
              <p className="text-sm font-medium text-sage-700">AI Healthcare Assistant · English & हिंदी</p>
              <h2 className="mt-2 font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
                Unsure which department to book?
              </h2>
              <p className="mt-3 max-w-2xl text-sm leading-relaxed text-ink-600 sm:text-base">
                Describe general symptoms, ask about common illnesses or fasting test preparation, or check doctor hours in English or Hindi. Our assistant suggests the right specialty and flags potential warning signs—it never diagnoses or prescribes medicine.
              </p>
            </div>
            <div className="flex flex-col gap-2.5 lg:col-span-5 lg:items-end">
              <button
                type="button"
                onClick={() => openAssistant()}
                className={BTN_PRIMARY}
              >
                <MessageSquare className="h-4 w-4" aria-hidden="true" />
                <span>Start Conversation</span>
              </button>
              <button
                type="button"
                onClick={() => openAssistant('Which department should I consult for persistent joint stiffness?')}
                className="text-xs font-medium text-clinical-700 underline-offset-4 hover:underline"
              >
                Try: “Which department handles persistent joint stiffness?”
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Patient Testimonials */}
      <section className="border-b border-line-200 bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div className="max-w-2xl">
              <p className="text-sm font-medium text-clinical-700">Patient Stories</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900">
                Trusted by families across the city
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/contact', { tab: 'feedback' })}
              className="text-sm font-medium text-clinical-700 hover:underline whitespace-nowrap"
            >
              Share your feedback
            </button>
          </div>

          <div className="mt-10 grid gap-8 border-t border-line-200 pt-8 md:grid-cols-3 md:divide-x md:divide-line-200 md:gap-0">
            {testimonials.slice(0, 3).map((item, idx) => (
              <figure
                key={item.feedbackId}
                className={`flex flex-col justify-between ${idx > 0 ? 'md:pl-8' : ''} ${idx < 2 ? 'md:pr-8' : ''}`}
              >
                <blockquote className="text-sm leading-relaxed text-ink-700">
                  “{item.comment}”
                </blockquote>
                <figcaption className="mt-5">
                  <p className="text-sm font-semibold text-ink-900">{item.patientName}</p>
                  <p className="text-xs text-ink-500 tabular-nums">
                    {item.departmentName} Patient <span aria-hidden="true">·</span> {item.rating}.0 / 5.0
                  </p>
                </figcaption>
              </figure>
            ))}
          </div>
        </div>
      </section>

      {/* Health Tips & Medical Articles */}
      <section className="border-b border-line-200 bg-surface-50 py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
            <div>
              <p className="text-sm font-medium text-clinical-700">Health Tips & Articles</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900">
                Practical guidance from our clinicians
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/blog')}
              className="inline-flex items-center gap-1.5 text-sm font-medium text-clinical-700 hover:underline whitespace-nowrap"
            >
              <span>All health articles</span>
              <ArrowRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>

          <div className="mt-10 grid gap-8 md:grid-cols-3">
            {articles.slice(0, 3).map((article) => (
              <article
                key={article.articleId}
                className="flex flex-col justify-between border-t border-line-200 pt-5"
              >
                <div>
                  <p className="text-xs text-ink-500">
                    {article.category} <span aria-hidden="true">·</span> {formatDate(article.publishedDate)}{' '}
                    <span aria-hidden="true">·</span> {article.readTime}
                  </p>
                  <h3 className="mt-2 font-display text-lg leading-snug font-semibold text-ink-900">
                    <button
                      type="button"
                      onClick={() => navigate('/blog', { article: article.articleId })}
                      className="text-left hover:text-clinical-700"
                    >
                      {article.title}
                    </button>
                  </h3>
                  <p className="mt-2.5 text-sm leading-relaxed text-ink-600">{article.excerpt}</p>
                </div>
                <div className="mt-5 flex items-center justify-between text-xs">
                  <span className="font-medium text-ink-700">{article.authorName}</span>
                  <button
                    type="button"
                    onClick={() => navigate('/blog', { article: article.articleId })}
                    className="font-medium text-clinical-700 hover:underline"
                  >
                    Read article
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* Contact Information & Google Maps Location */}
      <section className="bg-white py-16 lg:py-20">
        <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
          <div className="grid items-start gap-10 lg:grid-cols-12">
            <div className="lg:col-span-5">
              <p className="text-sm font-medium text-clinical-700">Visit & Contact</p>
              <h2 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900">
                Reach Niramaya Hospital
              </h2>

              <dl className="mt-6 divide-y divide-line-200 border-t border-b border-line-200 text-sm">
                <div className="py-3.5">
                  <dt className="text-xs text-ink-500">Address</dt>
                  <dd className="mt-1 text-ink-900">{settings.address}</dd>
                  <dd className="text-ink-600">{settings.city}</dd>
                </div>
                <div className="grid grid-cols-2 gap-4 py-3.5">
                  <div>
                    <dt className="text-xs text-ink-500">24/7 Emergency</dt>
                    <dd className="mt-1 font-mono font-semibold text-red-700 tabular-nums">
                      {settings.emergencyPhone}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Appointment Desk</dt>
                    <dd className="mt-1 font-mono font-medium text-ink-900 tabular-nums">
                      {settings.helplinePhone}
                    </dd>
                  </div>
                </div>
                <div className="py-3.5">
                  <dt className="text-xs text-ink-500">OPD Hours</dt>
                  <dd className="mt-1 text-ink-900">{settings.opdHours}</dd>
                </div>
                <div className="py-3.5">
                  <dt className="text-xs text-ink-500">Visiting Hours</dt>
                  <dd className="mt-1 text-ink-900">{settings.visitingHours}</dd>
                </div>
                <div className="py-3.5">
                  <dt className="text-xs text-ink-500">Email</dt>
                  <dd className="mt-1 text-ink-900">{settings.email}</dd>
                </div>
              </dl>

              <div className="mt-6 flex flex-wrap gap-3">
                <button type="button" onClick={() => navigate('/contact')} className={BTN_PRIMARY}>
                  Send an Enquiry
                </button>
                <a
                  href={whatsappHref}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={BTN_SECONDARY}
                >
                  WhatsApp Desk
                </a>
              </div>
            </div>

            <div className="lg:col-span-7">
              <HospitalMap
                hospitalName={settings.hospitalName}
                address={settings.address}
                city={settings.city}
                lat={settings.mapLat}
                lng={settings.mapLng}
              />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
