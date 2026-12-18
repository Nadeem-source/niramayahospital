import { PageMeta } from '../components/PageMeta';
import { useHospital } from '../context/HospitalContext';

export function LegalPage({ type }: { type: 'privacy' | 'terms' | 'disclaimer' }) {
  const { catalog } = useHospital();
  const name = catalog?.settings.legalName || 'Niramaya Multispecialty Hospital';
  const email = catalog?.settings.email || 'care@niramayahospital.example';

  const titles = {
    privacy: 'Privacy Policy',
    terms: 'Terms and Conditions',
    disclaimer: 'Medical Disclaimer',
  };

  return (
    <div className="bg-white py-12 lg:py-16">
      <PageMeta title={titles[type]} description={`${titles[type]} for ${name}.`} />
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <p className="text-sm font-medium text-clinical-700">Legal & Compliance</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">
          {titles[type]}
        </h1>
        <p className="mt-2 text-xs text-ink-500">Last updated: December 2026</p>

        <div className="mt-8 space-y-6 border-t border-line-200 pt-8 text-sm leading-relaxed text-ink-700">
          {type === 'privacy' && (
            <>
              <section>
                <h2 className="font-display text-lg font-semibold text-ink-900">1. Information We Collect</h2>
                <p className="mt-2">
                  When you book an appointment, register for the Patient Portal, submit an enquiry, or subscribe to our newsletter on {name}, we collect only the details you provide—such as full name, age, gender, phone number, email address, appointment reason, and optional emergency contact or allergy notes.
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-semibold text-ink-900">2. Access Controls & Data Protection</h2>
                <p className="mt-2">
                  Account passwords are hashed using salted cryptographic functions (scrypt) and are never stored or returned in plain text. Access to medical reports, prescriptions, and appointment records is restricted by role: patients can view only their own records, and doctors can access only appointments assigned to them.
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-semibold text-ink-900">3. Prototype Storage Disclosure</h2>
                <p className="mt-2">
                  The optional Google Sheets and Google Apps Script backend is designed for small-scale or prototype deployments and should NOT be relied upon alone as a HIPAA-, DISHA-, or production-grade regulated electronic health record (EHR) store. Before storing sensitive real-world clinical records at scale, migrate to an audited, encrypted healthcare database with appropriate Business Associate Agreements (BAAs).
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-semibold text-ink-900">4. AI Assistant & Third-Party Services</h2>
                <p className="mt-2">
                  Messages sent to the AI Healthcare Assistant are processed through our server-side API with server retention disabled (stateless mode) so your chat turns are not stored on the AI provider side. Do not share government ID numbers or highly sensitive medical identifiers in the public chat box.
                </p>
                <p className="mt-2">
                  This website integrates Google Maps features solely to display the general hospital campus location for routine visitor orientation. No patient health records are sent to Google Maps. By using the embedded map, you are also bound by the{' '}
                  <a
                    href="https://policies.google.com/privacy?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-clinical-700 underline"
                  >
                    Google Privacy Policy
                  </a>{' '}
                  and{' '}
                  <a
                    href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-clinical-700 underline"
                  >
                    Google Maps/Google Earth Additional Terms of Service
                  </a>
                  .
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-semibold text-ink-900">5. Consent & Contact</h2>
                <p className="mt-2">
                  You may update your profile details inside the Patient Portal or request correction or removal of non-mandatory records by emailing {email}.
                </p>
              </section>
            </>
          )}

          {type === 'terms' && (
            <>
              <section>
                <h2 className="font-display text-lg font-semibold text-ink-900">1. Acceptance of Terms</h2>
                <p className="mt-2">
                  By accessing or using the {name} website, online booking system, or patient/staff portals, you agree to these Terms and Conditions.
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-semibold text-ink-900">2. Online Appointments</h2>
                <p className="mt-2">
                  Online bookings reserve an outpatient consultation slot with the selected specialist subject to unforeseen clinical emergencies. Consultation fees shown are indicative OPD fees payable at hospital reception. Please cancel via the Patient Portal or helpline if you cannot attend so other patients can use the slot.
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-semibold text-ink-900">3. Google Maps Platform Terms</h2>
                <p className="mt-2">
                  Our location section uses Google Maps Platform services solely for non-emergency campus orientation. Your use of Google Maps features on this site is subject to the{' '}
                  <a
                    href="https://maps.google.com/help/terms_maps/?utm_campaign=gmp_mcp_codeassist_v1_aistudio"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-clinical-700 underline"
                  >
                    Google Maps End User Additional Terms of Service
                  </a>
                  . Google Maps must not be used for emergency services dispatch, life-critical routing, or handling regulated medical records.
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-semibold text-ink-900">4. Account Security</h2>
                <p className="mt-2">
                  Keep your login password confidential. Unauthorized attempts to access another patient’s records or administrative endpoints are strictly prohibited and logged in our audit trail.
                </p>
              </section>
            </>
          )}

          {type === 'disclaimer' && (
            <>
              <section>
                <h2 className="font-display text-lg font-semibold text-ink-900">General Educational Information Only</h2>
                <p className="mt-2">
                  All content published on {name}—including health articles, department descriptions, FAQs, and responses generated by the AI Healthcare Assistant—is intended strictly for general informational and educational purposes.
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-semibold text-ink-900">No Diagnosis or Prescription</h2>
                <p className="mt-2">
                  The AI Healthcare Assistant does not diagnose diseases, interpret laboratory values definitively, prescribe medicines, or replace an in-person consultation with a licensed physician. Always consult a qualified doctor before starting, changing, or stopping any medication or treatment.
                </p>
              </section>
              <section>
                <h2 className="font-display text-lg font-semibold text-ink-900">Medical Emergencies</h2>
                <p className="mt-2">
                  If you believe you or someone near you is experiencing a medical emergency—such as chest pain, severe shortness of breath, sudden weakness, slurred speech, uncontrolled bleeding, or loss of consciousness—immediately call your local emergency number (112 / 102) or proceed directly to the nearest hospital emergency department.
                </p>
              </section>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
