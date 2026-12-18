import type { AppointmentStatus, EnquiryStatus, UrgencyLevel } from '../types/hospital';

export const APPOINTMENT_STATUS_TEXT_CLASS: Record<AppointmentStatus, string> = {
  Confirmed: 'text-sage-700 font-medium',
  Pending: 'text-amber-700 font-medium',
  Completed: 'text-clinical-700 font-medium',
  Cancelled: 'text-red-700 font-medium',
};

export const ENQUIRY_STATUS_TEXT_CLASS: Record<EnquiryStatus, string> = {
  New: 'text-clinical-700 font-medium',
  'In Review': 'text-amber-700 font-medium',
  Resolved: 'text-sage-700 font-medium',
};

export const URGENCY_TEXT_CLASS: Record<UrgencyLevel, string> = {
  Low: 'text-ink-500',
  Medium: 'text-amber-700 font-medium',
  High: 'text-red-700 font-semibold',
};

export const SENTIMENT_TEXT_CLASS: Record<string, string> = {
  Positive: 'text-sage-700 font-medium',
  Neutral: 'text-ink-600',
  'Needs Attention': 'text-red-700 font-medium',
};

export const INPUT_CLASS =
  'w-full rounded-lg border border-line-200 bg-white px-3.5 py-2.5 text-sm text-ink-900 placeholder:text-ink-500/80 transition-colors focus:border-clinical-600 focus:outline-none focus:ring-2 focus:ring-clinical-100 disabled:bg-surface-50 disabled:text-ink-500';

export const LABEL_CLASS = 'mb-1.5 block text-sm font-medium text-ink-700';

export const BTN_PRIMARY =
  'inline-flex items-center justify-center gap-2 rounded-lg bg-clinical-600 px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-clinical-700 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0';

export const BTN_SECONDARY =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-line-200 bg-white px-5 py-2.5 text-sm font-medium text-ink-900 transition-colors hover:bg-surface-50 hover:border-slate-300 disabled:cursor-not-allowed disabled:opacity-60 whitespace-nowrap shrink-0';

export const BTN_EMERGENCY =
  'inline-flex items-center justify-center gap-2 rounded-lg border border-red-200 bg-red-50 px-5 py-2.5 text-sm font-medium text-red-700 transition-colors hover:bg-red-100 whitespace-nowrap shrink-0';
