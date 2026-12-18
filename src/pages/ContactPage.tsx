import { CheckCircle2, Phone } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { HospitalMap } from '../components/HospitalMap';
import { PageMeta } from '../components/PageMeta';
import { useHospital } from '../context/HospitalContext';
import { useUI } from '../context/UIContext';
import { useRouter } from '../hooks/useRouter';
import { api } from '../services/api';
import { BTN_EMERGENCY, BTN_PRIMARY, INPUT_CLASS, LABEL_CLASS } from '../styles/theme';

export function ContactPage() {
  const { catalog } = useHospital();
  const { route } = useRouter();
  const { openEmergency } = useUI();
  const [activeTab, setActiveTab] = useState<'enquiry' | 'feedback'>(
    route.params.tab === 'feedback' ? 'feedback' : 'enquiry',
  );

  // Enquiry state
  const [fullName, setFullName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [subject, setSubject] = useState('');
  const [message, setMessage] = useState('');
  const [enquiryStatus, setEnquiryStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submittingEnquiry, setSubmittingEnquiry] = useState(false);

  // Feedback state
  const [fbName, setFbName] = useState('');
  const [fbDept, setFbDept] = useState('General Medicine');
  const [fbRating, setFbRating] = useState(5);
  const [fbComment, setFbComment] = useState('');
  const [fbStatus, setFbStatus] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);
  const [submittingFb, setSubmittingFb] = useState(false);

  const settings = catalog?.settings;
  const whatsappHref = settings
    ? `https://wa.me/${settings.whatsappNumber.replace(/[^\d]/g, '')}?text=${encodeURIComponent(
        'Hello Niramaya Hospital, I have a question.',
      )}`
    : '';

  const handleEnquirySubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingEnquiry(true);
    setEnquiryStatus(null);
    try {
      const res = await api.submitEnquiry({ fullName, email, phone, subject, message });
      setEnquiryStatus({ type: 'ok', text: `${res.message} Reference: ${res.enquiryId}.` });
      setFullName('');
      setEmail('');
      setPhone('');
      setSubject('');
      setMessage('');
    } catch (err) {
      setEnquiryStatus({ type: 'err', text: err instanceof Error ? err.message : 'Unable to send enquiry.' });
    } finally {
      setSubmittingEnquiry(false);
    }
  };

  const handleFeedbackSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setSubmittingFb(true);
    setFbStatus(null);
    try {
      const res = await api.submitFeedback({
        patientName: fbName,
        departmentName: fbDept,
        rating: fbRating,
        comment: fbComment,
      });
      setFbStatus({ type: 'ok', text: res.message });
      setFbName('');
      setFbComment('');
      setFbRating(5);
    } catch (err) {
      setFbStatus({ type: 'err', text: err instanceof Error ? err.message : 'Unable to submit feedback.' });
    } finally {
      setSubmittingFb(false);
    }
  };

  return (
    <div className="bg-white py-12 lg:py-16">
      <PageMeta
        title="Contact & Feedback"
        description="Contact Niramaya Hospital for appointment enquiries, opening hours, WhatsApp support, patient feedback, and campus directions."
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
          <div className="max-w-2xl">
            <p className="text-sm font-medium text-clinical-700">Contact & Support</p>
            <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">
              Get in touch with our care desk
            </h1>
          </div>
          <button type="button" onClick={openEmergency} className={BTN_EMERGENCY}>
            <Phone className="h-4 w-4" aria-hidden="true" />
            <span>Emergency: {settings?.emergencyPhone}</span>
          </button>
        </div>

        <div className="mt-10 grid items-start gap-10 lg:grid-cols-12">
          {/* Forms */}
          <div className="rounded-2xl border border-line-200 bg-surface-50 p-6 sm:p-8 lg:col-span-7">
            <div className="inline-flex rounded-lg bg-white p-1 border border-line-200">
              <button
                type="button"
                onClick={() => setActiveTab('enquiry')}
                className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
                  activeTab === 'enquiry' ? 'bg-clinical-600 text-white' : 'text-ink-600 hover:text-ink-900'
                }`}
              >
                General Enquiry
              </button>
              <button
                type="button"
                onClick={() => setActiveTab('feedback')}
                className={`rounded-md px-4 py-2 text-sm font-medium transition-colors ${
                  activeTab === 'feedback' ? 'bg-clinical-600 text-white' : 'text-ink-600 hover:text-ink-900'
                }`}
              >
                Patient Feedback
              </button>
            </div>

            {activeTab === 'enquiry' ? (
              <form onSubmit={handleEnquirySubmit} className="mt-6 space-y-4">
                {enquiryStatus && (
                  <div
                    className={`flex items-start gap-2 rounded-lg border p-3.5 text-sm ${
                      enquiryStatus.type === 'ok'
                        ? 'border-sage-200 bg-sage-50 text-sage-800'
                        : 'border-red-200 bg-red-50 text-red-800'
                    }`}
                  >
                    {enquiryStatus.type === 'ok' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
                    <span>{enquiryStatus.text}</span>
                  </div>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="enq-name" className={LABEL_CLASS}>Full Name</label>
                    <input id="enq-name" type="text" required value={fullName} onChange={(e) => setFullName(e.target.value)} className={INPUT_CLASS} />
                  </div>
                  <div>
                    <label htmlFor="enq-email" className={LABEL_CLASS}>Email</label>
                    <input id="enq-email" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className={INPUT_CLASS} />
                  </div>
                </div>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="enq-phone" className={LABEL_CLASS}>Phone (optional)</label>
                    <input id="enq-phone" type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className={INPUT_CLASS} />
                  </div>
                  <div>
                    <label htmlFor="enq-subject" className={LABEL_CLASS}>Subject</label>
                    <input id="enq-subject" type="text" required value={subject} onChange={(e) => setSubject(e.target.value)} placeholder="e.g. Health package, insurance" className={INPUT_CLASS} />
                  </div>
                </div>
                <div>
                  <label htmlFor="enq-msg" className={LABEL_CLASS}>Message</label>
                  <textarea id="enq-msg" rows={4} required value={message} onChange={(e) => setMessage(e.target.value)} className={INPUT_CLASS} />
                </div>
                <button type="submit" disabled={submittingEnquiry} className={BTN_PRIMARY}>
                  {submittingEnquiry ? 'Sending…' : 'Submit Enquiry'}
                </button>
              </form>
            ) : (
              <form onSubmit={handleFeedbackSubmit} className="mt-6 space-y-4">
                {fbStatus && (
                  <div
                    className={`flex items-start gap-2 rounded-lg border p-3.5 text-sm ${
                      fbStatus.type === 'ok'
                        ? 'border-sage-200 bg-sage-50 text-sage-800'
                        : 'border-red-200 bg-red-50 text-red-800'
                    }`}
                  >
                    {fbStatus.type === 'ok' && <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />}
                    <span>{fbStatus.text}</span>
                  </div>
                )}
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label htmlFor="fb-name" className={LABEL_CLASS}>Your Name</label>
                    <input id="fb-name" type="text" required value={fbName} onChange={(e) => setFbName(e.target.value)} className={INPUT_CLASS} />
                  </div>
                  <div>
                    <label htmlFor="fb-dept" className={LABEL_CLASS}>Department Visited</label>
                    <select id="fb-dept" value={fbDept} onChange={(e) => setFbDept(e.target.value)} className={INPUT_CLASS}>
                      {catalog?.departments.map((d) => (
                        <option key={d.departmentId} value={d.name}>{d.name}</option>
                      ))}
                    </select>
                  </div>
                </div>
                <div>
                  <label htmlFor="fb-rating" className={LABEL_CLASS}>Overall Experience Rating</label>
                  <select id="fb-rating" value={fbRating} onChange={(e) => setFbRating(Number(e.target.value))} className={INPUT_CLASS}>
                    <option value={5}>5 — Excellent</option>
                    <option value={4}>4 — Good</option>
                    <option value={3}>3 — Satisfactory</option>
                    <option value={2}>2 — Needs Improvement</option>
                    <option value={1}>1 — Poor</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="fb-comment" className={LABEL_CLASS}>Your Feedback</label>
                  <textarea id="fb-comment" rows={4} required minLength={10} value={fbComment} onChange={(e) => setFbComment(e.target.value)} placeholder="Share how your consultation and visit went…" className={INPUT_CLASS} />
                </div>
                <button type="submit" disabled={submittingFb} className={BTN_PRIMARY}>
                  {submittingFb ? 'Submitting…' : 'Submit Feedback'}
                </button>
              </form>
            )}
          </div>

          {/* Contact details & Map */}
          <div className="space-y-6 lg:col-span-5">
            <dl className="divide-y divide-line-200 border-t border-b border-line-200 text-sm">
              <div className="py-3.5">
                <dt className="text-xs text-ink-500">Address</dt>
                <dd className="mt-1 text-ink-900">{settings?.address}</dd>
                <dd className="text-ink-600">{settings?.city}</dd>
              </div>
              <div className="py-3.5">
                <dt className="text-xs text-ink-500">Phone Numbers</dt>
                <dd className="mt-1 font-mono text-red-700 tabular-nums">Emergency: {settings?.emergencyPhone}</dd>
                <dd className="font-mono text-ink-900 tabular-nums">Helpline: {settings?.helplinePhone}</dd>
              </div>
              <div className="py-3.5">
                <dt className="text-xs text-ink-500">Email & WhatsApp</dt>
                <dd className="mt-1 text-ink-900">{settings?.email}</dd>
                {whatsappHref && (
                  <dd className="mt-1">
                    <a href={whatsappHref} target="_blank" rel="noopener noreferrer" className="font-medium text-sage-700 hover:underline">
                      Message on WhatsApp
                    </a>
                  </dd>
                )}
              </div>
              <div className="py-3.5">
                <dt className="text-xs text-ink-500">Opening Hours</dt>
                <dd className="mt-1 text-ink-900">{settings?.opdHours}</dd>
                <dd className="text-ink-600">Emergency: {settings?.emergencyHours}</dd>
                <dd className="text-ink-600">Visiting: {settings?.visitingHours}</dd>
              </div>
            </dl>
          </div>
        </div>

        {settings && (
          <div className="mt-12">
            <HospitalMap
              hospitalName={settings.hospitalName}
              address={settings.address}
              city={settings.city}
              lat={settings.mapLat}
              lng={settings.mapLng}
            />
          </div>
        )}
      </div>
    </div>
  );
}
