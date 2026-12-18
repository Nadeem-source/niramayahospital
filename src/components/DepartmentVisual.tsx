import {
  Activity,
  Baby,
  Bone,
  Brain,
  Ear,
  FlaskConical,
  HeartPulse,
  ScanLine,
  Siren,
  Smile,
  Sparkles,
  Stethoscope,
} from 'lucide-react';
import type { ComponentType } from 'react';
import { useState } from 'react';
import type { Department } from '../types/hospital';

const ICON_MAP: Record<string, ComponentType<{ className?: string }>> = {
  HeartPulse,
  Brain,
  Bone,
  Sparkles,
  Baby,
  Stethoscope,
  Smile,
  Activity,
  Ear,
  Siren,
  ScanLine,
  FlaskConical,
};

export function DepartmentIcon({ iconName, className = 'h-5 w-5' }: { iconName: string; className?: string }) {
  const Icon = ICON_MAP[iconName] || Stethoscope;
  return <Icon className={className} aria-hidden="true" />;
}

export function DepartmentVisual({ department, className = '' }: { department: Department; className?: string }) {
  const [failed, setFailed] = useState(false);

  if (department.photoUrl && !failed) {
    return (
      <div className={`relative aspect-[4/3] overflow-hidden bg-surface-100 ${className}`}>
        <img
          src={department.photoUrl}
          alt={`${department.name} department — ${department.headDoctorName}`}
          referrerPolicy="no-referrer"
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover object-top"
        />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-ink-900/70 to-transparent" />
        <p className="absolute right-4 bottom-3 left-4 truncate text-xs font-medium text-white">
          {department.headDoctorName} · {department.floorLocation}
        </p>
      </div>
    );
  }

  const bgTone =
    department.accentTone === 'sage'
      ? 'from-sage-50 via-white to-clinical-50'
      : department.accentTone === 'slate'
        ? 'from-surface-100 via-white to-sage-50'
        : 'from-clinical-50 via-white to-surface-100';

  return (
    <div
      className={`relative flex aspect-[4/3] flex-col justify-between overflow-hidden bg-gradient-to-br p-6 ${bgTone} ${className}`}
    >
      <svg
        viewBox="0 0 240 160"
        fill="none"
        className="pointer-events-none absolute right-0 bottom-0 h-40 w-56 text-clinical-600/10"
        aria-hidden="true"
      >
        <path d="M20 140H220M40 110H220M80 80H220" stroke="currentColor" strokeWidth="1.2" />
        <circle cx="176" cy="52" r="34" stroke="currentColor" strokeWidth="1.2" />
        <path d="M176 34V70M158 52H194" stroke="currentColor" strokeWidth="1.4" />
      </svg>

      <div className="relative z-10 flex h-11 w-11 items-center justify-center rounded-lg border border-line-200 bg-white text-clinical-700">
        <DepartmentIcon iconName={department.iconName} className="h-5 w-5" />
      </div>

      <div className="relative z-10">
        <p className="text-xs text-ink-500">Department Head</p>
        <p className="mt-0.5 text-sm font-semibold text-ink-900">{department.headDoctorName}</p>
        <p className="mt-1 text-xs text-ink-600">{department.floorLocation} · Ext. {department.extension}</p>
      </div>
    </div>
  );
}
