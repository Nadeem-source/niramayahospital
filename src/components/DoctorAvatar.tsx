import { useState } from 'react';
import { getInitials } from '../utils/format';

interface DoctorAvatarProps {
  name: string;
  department: string;
  photoUrl?: string;
  aspect?: 'portrait' | 'square';
  className?: string;
}

const TONE_MAP = [
  'from-clinical-50 via-white to-sage-50 text-clinical-800',
  'from-surface-100 via-clinical-50 to-white text-ink-900',
  'from-sage-50 via-white to-clinical-50 text-sage-800',
  'from-slate-100 via-white to-clinical-50 text-ink-900',
];

function toneForName(name: string): string {
  let sum = 0;
  for (let i = 0; i < name.length; i += 1) {
    sum += name.charCodeAt(i);
  }
  return TONE_MAP[sum % TONE_MAP.length];
}

export function DoctorAvatar({
  name,
  department,
  photoUrl,
  aspect = 'portrait',
  className = '',
}: DoctorAvatarProps) {
  const [failed, setFailed] = useState(false);
  const ratioClass = aspect === 'square' ? 'aspect-square' : 'aspect-[3/4]';
  const showPhoto = Boolean(photoUrl) && !failed;

  if (showPhoto) {
    return (
      <div className={`relative overflow-hidden bg-surface-100 ${ratioClass} ${className}`}>
        <img
          src={photoUrl}
          alt={`${name}, ${department} specialist at Niramaya Hospital`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover object-top transition-transform duration-300 ease-out group-hover:scale-[1.02]"
        />
      </div>
    );
  }

  const initials = getInitials(name);
  const tone = toneForName(name);

  return (
    <div
      className={`relative flex flex-col justify-between overflow-hidden bg-gradient-to-br p-6 ${tone} ${ratioClass} ${className}`}
      role="img"
      aria-label={`${name}, ${department} specialist`}
    >
      <svg
        viewBox="0 0 180 180"
        fill="none"
        className="pointer-events-none absolute -right-8 -bottom-8 h-48 w-48 opacity-20"
        aria-hidden="true"
      >
        <circle cx="90" cy="90" r="80" stroke="currentColor" strokeWidth="1" />
        <circle cx="90" cy="90" r="54" stroke="currentColor" strokeWidth="1" />
        <path d="M90 38V142M38 90H142" stroke="currentColor" strokeWidth="1" />
      </svg>

      <div className="relative z-10 flex items-center justify-between text-xs text-ink-500">
        <span className="truncate">{department}</span>
        <span className="font-mono text-[11px] text-ink-500">MD</span>
      </div>

      <div className="relative z-10 my-auto flex flex-col items-start">
        <div className="flex h-16 w-16 items-center justify-center rounded-xl border border-line-200 bg-white/90 font-display text-2xl font-bold tracking-tight text-ink-900">
          {initials}
        </div>
      </div>

      <div className="relative z-10 border-t border-line-200/80 pt-3">
        <p className="truncate text-xs font-medium text-ink-700">{name}</p>
        <p className="truncate text-[11px] text-ink-500">Consultant Physician</p>
      </div>
    </div>
  );
}
