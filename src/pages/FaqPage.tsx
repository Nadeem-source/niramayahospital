import { ChevronDown, Search } from 'lucide-react';
import { useState, type FormEvent } from 'react';
import { PageMeta } from '../components/PageMeta';
import { useRouter } from '../hooks/useRouter';
import { api } from '../services/api';
import { BTN_PRIMARY, INPUT_CLASS } from '../styles/theme';

const FAQ_ITEMS = [
  {
    q: 'How do I book an appointment online?',
    a: 'Click "Book Appointment" in the top bar, pick your preferred department and doctor, select a date, and choose an open time slot. Already-booked slots are blocked automatically. You will receive a unique NRM appointment ID immediately.',
  },
  {
    q: 'Do I need to pay online before my visit?',
    a: 'No advance online payment is required. Consultation fees are clearly displayed next to each doctor profile and paid directly at the hospital reception desk prior to your visit.',
  },
  {
    q: 'How can I cancel or check my upcoming appointments?',
    a: 'Sign in to the Patient Portal using the email and password you registered with. From there you can view upcoming and past appointments, cancel upcoming slots, read consultation summaries, and download report references.',
  },
  {
    q: 'What should I bring to my first outpatient appointment?',
    a: 'Please arrive 15 minutes early with a valid photo ID, your unique appointment ID, any previous test reports or imaging scans, and a list of current medications or allergies.',
  },
  {
    q: 'Are the Emergency Department and Pharmacy open 24 hours?',
    a: 'Yes. Both our Emergency & Trauma Wing (Gate 2) and In-House Pharmacy operate 24 hours a day, 7 days a week, including public holidays.',
  },
  {
    q: 'Can the AI Health Assistant diagnose my illness or prescribe medicines?',
    a: 'No. The AI Health Assistant provides general healthcare information, explains hospital services, and recommends which department to visit in English or Hindi. Only a licensed physician can diagnose conditions or prescribe medication.',
  },
  {
    q: 'Who can view my medical reports and prescriptions?',
    a: 'Access is strictly role-based. Patients can view only their own records, and doctors can view only appointments assigned to them.',
  },
];

export function FaqPage() {
  const { navigate } = useRouter();
  const [openIndex, setOpenIndex] = useState<number | null>(0);
  const [question, setQuestion] = useState('');
  const [asking, setAsking] = useState(false);
  const [aiAnswer, setAiAnswer] = useState<{ answer: string; suggestedDepartment: string } | null>(null);
  const [aiError, setAiError] = useState<string | null>(null);

  const handleAsk = async (e: FormEvent) => {
    e.preventDefault();
    if (!question.trim()) return;
    setAsking(true);
    setAiError(null);
    setAiAnswer(null);
    try {
      const res = await api.aiFaq(question.trim());
      setAiAnswer(res);
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Unable to answer your question right now.');
    } finally {
      setAsking(false);
    }
  };

  return (
    <div className="bg-white py-12 lg:py-16">
      <PageMeta
        title="Frequently Asked Questions"
        description="Find answers about booking appointments, visiting hours, diagnostic labs, patient portal access, and hospital services."
      />
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <p className="text-sm font-medium text-clinical-700">Help Centre</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">
          Frequently Asked Questions
        </h1>
        <p className="mt-3 text-base text-ink-600">
          Quick answers about appointments, visiting hours, diagnostics, and patient records.
        </p>

        {/* AI FAQ Assistant */}
        <form onSubmit={handleAsk} className="mt-8 rounded-2xl border border-line-200 bg-clinical-50/70 p-6">
          <h2 className="font-display text-base font-semibold text-ink-900">Ask our AI FAQ Assistant</h2>
          <p className="mt-1 text-xs text-ink-600">
            Ask a quick question about hospital timings, departments, or booking steps (general information only).
          </p>
          <div className="mt-4 flex flex-col gap-2.5 sm:flex-row">
            <div className="relative flex-1">
              <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-ink-500" />
              <label htmlFor="faq-ai-input" className="sr-only">Ask a question</label>
              <input
                id="faq-ai-input"
                type="text"
                value={question}
                onChange={(e) => setQuestion(e.target.value)}
                placeholder="e.g. What are inpatient visiting hours?"
                className={`${INPUT_CLASS} pl-10`}
              />
            </div>
            <button type="submit" disabled={asking || !question.trim()} className={BTN_PRIMARY}>
              {asking ? 'Checking…' : 'Get Answer'}
            </button>
          </div>
          {aiError && <p className="mt-3 text-xs text-red-700">{aiError}</p>}
          {aiAnswer && (
            <div className="mt-4 rounded-xl border border-line-200 bg-white p-4 text-sm text-ink-700">
              <p>{aiAnswer.answer}</p>
              {aiAnswer.suggestedDepartment && (
                <p className="mt-2 text-xs text-ink-500">
                  Related department: <strong className="text-ink-900">{aiAnswer.suggestedDepartment}</strong>
                </p>
              )}
            </div>
          )}
        </form>

        {/* Accordion */}
        <div className="mt-10 divide-y divide-line-200 border-t border-b border-line-200">
          {FAQ_ITEMS.map((item, idx) => {
            const isOpen = openIndex === idx;
            return (
              <div key={item.q}>
                <button
                  type="button"
                  onClick={() => setOpenIndex(isOpen ? null : idx)}
                  aria-expanded={isOpen}
                  className="flex w-full items-center justify-between gap-4 py-5 text-left"
                >
                  <span className="font-display text-base font-semibold text-ink-900">{item.q}</span>
                  <ChevronDown
                    className={`h-5 w-5 shrink-0 text-ink-500 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                    aria-hidden="true"
                  />
                </button>
                {isOpen && <p className="pb-5 pr-8 text-sm leading-relaxed text-ink-600">{item.a}</p>}
              </div>
            );
          })}
        </div>

        <div className="mt-10 flex flex-wrap items-center justify-between gap-4 text-sm">
          <p className="text-ink-600">Still need help? Reach our reception desk directly.</p>
          <button
            type="button"
            onClick={() => navigate('/contact')}
            className="font-medium text-clinical-700 hover:underline"
          >
            Contact Niramaya Hospital
          </button>
        </div>
      </div>
    </div>
  );
}
