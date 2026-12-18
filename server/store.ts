import fs from 'node:fs';
import path from 'node:path';
import type {
  AdminStats,
  Appointment,
  AppointmentStatus,
  AuditLog,
  Doctor,
  DoctorRecord,
  Patient,
  PatientRecord,
  PublicCatalog,
  UserRole,
} from '../src/types/hospital.ts';
import { generateId } from './auth.ts';
import { forwardToGas, isGasConfigured } from './gasClient.ts';
import { createSeedDatabase, getTodayIso, type HospitalDatabase } from './seedData.ts';

const WORKSPACE_ROOT = path.resolve(process.cwd());
const DATA_DIR = path.resolve(WORKSPACE_ROOT, 'data');
const DB_FILE = path.resolve(DATA_DIR, 'hospital-db.json');

if (!DATA_DIR.startsWith(WORKSPACE_ROOT + path.sep) || !DB_FILE.startsWith(DATA_DIR + path.sep)) {
  throw new Error('Invalid database path configuration.');
}

let dbCache: HospitalDatabase | null = null;
let lockChain: Promise<unknown> = Promise.resolve();

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function loadDatabase(): HospitalDatabase {
  if (dbCache) return dbCache;
  ensureDataDir();
  if (fs.existsSync(DB_FILE)) {
    try {
      const raw = fs.readFileSync(DB_FILE, 'utf8');
      const parsed = JSON.parse(raw) as Partial<HospitalDatabase>;
      const seed = createSeedDatabase();
      dbCache = {
        patients: Array.isArray(parsed.patients) ? parsed.patients : seed.patients,
        doctors: Array.isArray(parsed.doctors) ? parsed.doctors : seed.doctors,
        departments: Array.isArray(parsed.departments) ? parsed.departments : seed.departments,
        appointments: Array.isArray(parsed.appointments) ? parsed.appointments : seed.appointments,
        doctorAvailability: Array.isArray(parsed.doctorAvailability) ? parsed.doctorAvailability : seed.doctorAvailability,
        medicalReports: Array.isArray(parsed.medicalReports) ? parsed.medicalReports : seed.medicalReports,
        prescriptions: Array.isArray(parsed.prescriptions) ? parsed.prescriptions : seed.prescriptions,
        contactEnquiries: Array.isArray(parsed.contactEnquiries) ? parsed.contactEnquiries : seed.contactEnquiries,
        notifications: Array.isArray(parsed.notifications) ? parsed.notifications : seed.notifications,
        adminUsers: Array.isArray(parsed.adminUsers) ? parsed.adminUsers : seed.adminUsers,
        hospitalSettings: parsed.hospitalSettings ? { ...seed.hospitalSettings, ...parsed.hospitalSettings } : seed.hospitalSettings,
        auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs : seed.auditLogs,
        services: Array.isArray(parsed.services) ? parsed.services : seed.services,
        articles: Array.isArray(parsed.articles) ? parsed.articles : seed.articles,
        feedback: Array.isArray(parsed.feedback) ? parsed.feedback : seed.feedback,
        newsletter: Array.isArray(parsed.newsletter) ? parsed.newsletter : seed.newsletter,
      };
      return dbCache;
    } catch {
      // Fall through to clean seed if corrupted
    }
  }
  const seeded = createSeedDatabase();
  dbCache = seeded;
  persistDatabase(seeded);
  return seeded;
}

function persistDatabase(db: HospitalDatabase): void {
  ensureDataDir();
  const tmpFile = path.resolve(DATA_DIR, `hospital-db.${process.pid}.tmp`);
  if (!tmpFile.startsWith(DATA_DIR + path.sep)) {
    throw new Error('Invalid temporary database path.');
  }
  fs.writeFileSync(tmpFile, JSON.stringify(db, null, 2), 'utf8');
  fs.renameSync(tmpFile, DB_FILE);
}

export function withStoreLock<T>(task: (db: HospitalDatabase) => T | Promise<T>): Promise<T> {
  const next = lockChain.then(async () => {
    const db = loadDatabase();
    return await task(db);
  });
  lockChain = next.catch(() => undefined);
  return next;
}

export function readDb(): HospitalDatabase {
  return loadDatabase();
}

export function saveDb(db: HospitalDatabase): void {
  dbCache = db;
  persistDatabase(db);
}

export function syncMutationToGas(action: string, payload: Record<string, unknown>): void {
  if (!isGasConfigured()) return;
  void forwardToGas(action, payload).catch((err) => {
    console.error(`[GAS sync warning] ${action}:`, err instanceof Error ? err.message : err);
  });
}

export function toPublicDoctor(doc: DoctorRecord, includeAdminMeta = false): Doctor {
  const { passwordHash, phone, email, ...rest } = doc;
  const result: Doctor = {
    ...rest,
    email: includeAdminMeta ? email : '',
    phone: includeAdminMeta ? phone : '',
  };
  if (includeAdminMeta) {
    result.hasPortalPassword = Boolean(passwordHash);
  }
  return result;
}

export function toSafePatient(patient: PatientRecord): Patient {
  const { passwordHash: _ignored, ...rest } = patient;
  return rest;
}

export function appendAuditLog(
  db: HospitalDatabase,
  entry: {
    actorRole: UserRole | 'public' | 'system';
    actorEmail: string;
    action: string;
    entityType: string;
    entityId: string;
    details: string;
  },
): AuditLog {
  const log: AuditLog = {
    logId: generateId('LOG'),
    timestamp: new Date().toISOString(),
    ...entry,
  };
  db.auditLogs.unshift(log);
  if (db.auditLogs.length > 500) {
    db.auditLogs.length = 500;
  }
  syncMutationToGas('appendAuditLog', log as unknown as Record<string, unknown>);
  return log;
}

export function pushNotification(
  db: HospitalDatabase,
  userId: string,
  userRole: UserRole,
  title: string,
  message: string,
): void {
  if (!userId) return;
  const item = {
    notificationId: generateId('NTF'),
    userId,
    userRole,
    title,
    message,
    isRead: false,
    createdAt: new Date().toISOString(),
  };
  db.notifications.unshift(item);
  syncMutationToGas('createNotification', item as unknown as Record<string, unknown>);
}

export function isSlotTaken(
  db: HospitalDatabase,
  doctorId: string,
  appointmentDate: string,
  timeSlot: string,
  excludeAppointmentId?: string,
): boolean {
  return db.appointments.some(
    (appt) =>
      appt.doctorId === doctorId &&
      appt.appointmentDate === appointmentDate &&
      appt.timeSlot === timeSlot &&
      appt.status !== 'Cancelled' &&
      appt.appointmentId !== excludeAppointmentId,
  );
}

export function getPublicCatalog(db: HospitalDatabase): PublicCatalog {
  return {
    settings: db.hospitalSettings,
    departments: db.departments.filter((d) => d.isActive),
    doctors: db.doctors.filter((d) => d.isActive).map((d) => toPublicDoctor(d, false)),
    services: db.services.filter((s) => s.isActive),
    articles: db.articles,
    testimonials: db.feedback.filter((f) => f.isPublished),
    dataSource: isGasConfigured() ? 'google_sheets' : 'local_demo',
  };
}

export function computeAdminStats(db: HospitalDatabase): AdminStats {
  const today = getTodayIso();
  const countsByStatus: Record<AppointmentStatus, number> = {
    Pending: 0,
    Confirmed: 0,
    Completed: 0,
    Cancelled: 0,
  };
  const deptMap: Record<string, number> = {};
  let todayAppointments = 0;

  for (const appt of db.appointments) {
    countsByStatus[appt.status] = (countsByStatus[appt.status] || 0) + 1;
    if (appt.appointmentDate === today && appt.status !== 'Cancelled') {
      todayAppointments += 1;
    }
    deptMap[appt.departmentName] = (deptMap[appt.departmentName] || 0) + 1;
  }

  const byDepartment = Object.entries(deptMap)
    .map(([departmentName, count]) => ({ departmentName, count }))
    .sort((a, b) => b.count - a.count);

  return {
    totalPatients: db.patients.length,
    totalDoctors: db.doctors.filter((d) => d.isActive).length,
    totalDepartments: db.departments.filter((d) => d.isActive).length,
    totalAppointments: db.appointments.length,
    todayAppointments,
    pendingAppointments: countsByStatus.Pending,
    confirmedAppointments: countsByStatus.Confirmed,
    completedAppointments: countsByStatus.Completed,
    cancelledAppointments: countsByStatus.Cancelled,
    openEnquiries: db.contactEnquiries.filter((e) => e.status !== 'Resolved').length,
    newsletterCount: db.newsletter.length,
    feedbackCount: db.feedback.length,
    byDepartment,
  };
}

export function sortAppointmentsDesc(items: Appointment[]): Appointment[] {
  return [...items].sort((a, b) => {
    const dateCmp = `${b.appointmentDate} ${b.timeSlot}`.localeCompare(`${a.appointmentDate} ${a.timeSlot}`);
    return dateCmp !== 0 ? dateCmp : b.createdAt.localeCompare(a.createdAt);
  });
}
