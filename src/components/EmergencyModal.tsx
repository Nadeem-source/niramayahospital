import { AlertTriangle, Phone, X } from 'lucide-react';
import { useEffect } from 'react';
import { useHospital } from '../context/HospitalContext';
import { useUI } from '../context/UIContext';

export function EmergencyModal() {
  const { emergencyOpen, closeEmergency } = useUI();
  const { catalog } = useHospital();

  useEffect(() => {
    if (!emergencyOpen) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeEmergency();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [emergencyOpen, closeEmergency]);

  if (!emergencyOpen) return null;

  const settings = catalog?.settings;
  const emergencyPhone = settings?.emergencyPhone || '+91 11 4100 0102';
  const helplinePhone = settings?.helplinePhone || '+91 11 4100 2000';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-ink-900/50 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="emergency-modal-title"
      onClick={closeEmergency}
    >
      <div
        className="w-full max-w-lg rounded-2xl border border-line-200 bg-white p-6 shadow-xl sm:p-7"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-red-50 text-red-700">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2 id="emergency-modal-title" className="font-display text-lg font-bold text-ink-900">
                24/7 Emergency & Trauma Desk
              </h2>
              <p className="text-sm text-ink-600">Immediate medical assistance</p>
            </div>
          </div>
          <button
            type="button"
            onClick={closeEmergency}
            aria-label="Close emergency contact dialog"
            className="inline-flex h-10 w-10 items-center justify-center rounded-lg text-ink-500 hover:bg-surface-100 hover:text-ink-900"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-4 text-sm leading-relaxed text-ink-700">
          If someone is experiencing chest pain, severe difficulty breathing, sudden weakness or slurred speech, heavy bleeding, seizures, or loss of consciousness, call emergency services right away or go directly to the nearest emergency department.
        </p>

        <div className="mt-5 divide-y divide-line-200 rounded-xl border border-line-200 bg-surface-50">
          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
            <div>
              <p className="text-xs text-ink-500">Hospital Emergency & Ambulance</p>
              <p className="font-mono text-base font-semibold text-red-700 tabular-nums">{emergencyPhone}</p>
            </div>
            <a
              href={`tel:${emergencyPhone.replace(/[^\d+]/g, '')}`}
              className="inline-flex items-center gap-2 rounded-lg bg-red-700 px-4 py-2 text-sm font-medium text-white hover:bg-red-800 whitespace-nowrap"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>Call Now</span>
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
            <div>
              <p className="text-xs text-ink-500">National Emergency Helpline</p>
              <p className="font-mono text-base font-semibold text-ink-900 tabular-nums">112 / 102</p>
            </div>
            <a
              href="tel:112"
              className="inline-flex items-center gap-2 rounded-lg border border-line-200 bg-white px-4 py-2 text-sm font-medium text-ink-900 hover:bg-surface-100 whitespace-nowrap"
            >
              <Phone className="h-4 w-4" aria-hidden="true" />
              <span>Dial 112</span>
            </a>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3.5">
            <div>
              <p className="text-xs text-ink-500">General Reception & Appointments</p>
              <p className="font-mono text-sm font-medium text-ink-900 tabular-nums">{helplinePhone}</p>
            </div>
            <a
              href={`tel:${helplinePhone.replace(/[^\d+]/g, '')}`}
              className="text-sm font-medium text-clinical-700 hover:underline whitespace-nowrap"
            >
              Call Reception
            </a>
          </div>
        </div>

        <p className="mt-4 text-xs leading-relaxed text-ink-500">
          Direct Trauma Entrance: Emergency Wing, Ground Floor, Gate 2 · {settings?.address || 'Main Campus'}. Do not rely on online chat or appointment forms during an emergency.
        </p>
      </div>
    </div>
  );
}
