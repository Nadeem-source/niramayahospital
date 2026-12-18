import 'dotenv/config';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import type {
  AppointmentStatus,
  EnquiryStatus,
  SessionUser,
  UserRole,
} from './src/types/hospital.ts';
import {
  createSession,
  generateAppointmentId,
  generateId,
  getSession,
  hashPassword,
  revokeSession,
  timingSafeStringEqual,
  verifyPassword,
} from './server/auth.ts';
import { forwardToGas, isGasConfigured } from './server/gasClient.ts';
import {
  analyzeFeedbackWithAi,
  categorizeEnquiryWithAi,
  detectEmergencyKeywords,
  formatGeminiError,
  generateAdminReportSummary,
  runFaqAnswer,
  runHealthcareChat,
  type ChatTurn,
} from './server/gemini.ts';
import { getTodayIso } from './server/seedData.ts';
import {
  appendAuditLog,
  computeAdminStats,
  getPublicCatalog,
  isSlotTaken,
  pushNotification,
  readDb,
  saveDb,
  sortAppointmentsDesc,
  syncMutationToGas,
  toPublicDoctor,
  toSafePatient,
  withStoreLock,
} from './server/store.ts';
import {
  clampNumber,
  isValidDateString,
  isValidEmail,
  isValidPhone,
  isValidSafeHttpUrl,
  sanitizeEmail,
  sanitizeStringArray,
  sanitizeText,
  slugify,
} from './server/validation.ts';

interface AuthedRequest extends Request {
  user?: SessionUser;
  authToken?: string;
}

const VALID_APPOINTMENT_STATUSES: AppointmentStatus[] = ['Pending', 'Confirmed', 'Completed', 'Cancelled'];
const VALID_ENQUIRY_STATUSES: EnquiryStatus[] = ['New', 'In Review', 'Resolved'];

function extractBearer(req: Request): string | undefined {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return undefined;
  return header.slice(7).trim();
}

function attachOptionalUser(req: AuthedRequest, _res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  if (token) {
    const user = getSession(token);
    if (user) {
      req.user = user;
      req.authToken = token;
    }
  }
  next();
}

function requireAuth(req: AuthedRequest, res: Response, next: NextFunction): void {
  const token = extractBearer(req);
  const user = getSession(token);
  if (!user || !token) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  req.user = user;
  req.authToken = token;
  next();
}

function requireRole(...roles: UserRole[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction): void => {
    if (!req.user || !roles.includes(req.user.role)) {
      res.status(403).json({ error: 'You do not have permission to access this resource.' });
      return;
    }
    next();
  };
}

function getEnvAdminCredentials(): { email: string; password: string } | null {
  const password = (process.env.ADMIN_PASSWORD || '').trim();
  if (!password) return null;
  const email = sanitizeEmail(process.env.ADMIN_EMAIL || 'admin@niramayahospital.example');
  return { email, password };
}

async function createApp(): Promise<express.Express> {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '512kb' }));

  app.use((_req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'geolocation=(), microphone=(), camera=()');
    next();
  });

  // ---------------------------------------------------------------------------
  // PUBLIC CATALOG & AVAILABILITY
  // ---------------------------------------------------------------------------
  app.get('/api/public/catalog', (_req, res) => {
    const db = readDb();
    res.json(getPublicCatalog(db));
  });

  app.get('/api/public/slots', (req, res) => {
    const doctorId = sanitizeText(req.query.doctorId, 40);
    const date = sanitizeText(req.query.date, 20);
    if (!doctorId || !isValidDateString(date)) {
      res.status(400).json({ error: 'Valid doctorId and YYYY-MM-DD date are required.' });
      return;
    }
    const db = readDb();
    const doctor = db.doctors.find((d) => d.doctorId === doctorId && d.isActive);
    if (!doctor) {
      res.status(404).json({ error: 'Doctor not found.' });
      return;
    }

    const weekday = new Date(`${date}T00:00:00Z`).toLocaleDateString('en-US', {
      weekday: 'long',
      timeZone: 'UTC',
    });
    const isDayAvailable = doctor.availableDays.includes(weekday);
    const bookedSlots = db.appointments
      .filter((a) => a.doctorId === doctorId && a.appointmentDate === date && a.status !== 'Cancelled')
      .map((a) => a.timeSlot);

    res.json({
      doctorId,
      date,
      weekday,
      isDayAvailable,
      availableDays: doctor.availableDays,
      allSlots: isDayAvailable ? doctor.timeSlots : [],
      bookedSlots,
    });
  });

  // ---------------------------------------------------------------------------
  // PUBLIC APPOINTMENT BOOKING (locked against duplicate slot conflicts)
  // ---------------------------------------------------------------------------
  app.post('/api/public/appointments', attachOptionalUser, async (req: AuthedRequest, res) => {
    const patientName = sanitizeText(req.body?.patientName, 120);
    const age = Math.round(clampNumber(req.body?.age, 0, 120, -1));
    const gender = sanitizeText(req.body?.gender, 30);
    const phone = sanitizeText(req.body?.phone, 30);
    const email = sanitizeEmail(req.body?.email);
    const departmentId = sanitizeText(req.body?.departmentId, 40);
    const doctorId = sanitizeText(req.body?.doctorId, 40);
    const appointmentDate = sanitizeText(req.body?.appointmentDate, 20);
    const timeSlot = sanitizeText(req.body?.timeSlot, 20);
    const reason = sanitizeText(req.body?.reason, 600);
    const consentAccepted = Boolean(req.body?.consentAccepted);

    if (!patientName || patientName.length < 2) {
      res.status(400).json({ error: 'Please enter the patient full name.' });
      return;
    }
    if (age < 0 || age > 120) {
      res.status(400).json({ error: 'Please enter a valid age between 0 and 120.' });
      return;
    }
    if (!['Male', 'Female', 'Other', 'Prefer not to say'].includes(gender)) {
      res.status(400).json({ error: 'Please select a valid gender option.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid mobile number.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!isValidDateString(appointmentDate)) {
      res.status(400).json({ error: 'Please select a valid appointment date.' });
      return;
    }
    if (appointmentDate < getTodayIso()) {
      res.status(400).json({ error: 'Appointment date cannot be in the past.' });
      return;
    }
    if (!reason || reason.length < 4) {
      res.status(400).json({ error: 'Please briefly describe the reason for your appointment.' });
      return;
    }
    if (!consentAccepted) {
      res.status(400).json({ error: 'Please accept the privacy and appointment consent notice.' });
      return;
    }

    const result = await withStoreLock((db) => {
      const doctor = db.doctors.find((d) => d.doctorId === doctorId && d.isActive);
      if (!doctor) {
        return { status: 404, error: 'Selected doctor was not found.' };
      }
      const department = db.departments.find(
        (d) => d.departmentId === doctor.departmentId && d.isActive,
      );
      if (!department) {
        return { status: 404, error: 'Selected department was not found.' };
      }
      if (departmentId && departmentId !== doctor.departmentId) {
        return { status: 400, error: `${doctor.fullName} belongs to ${department.name}. Please choose a matching doctor.` };
      }
      const weekday = new Date(`${appointmentDate}T00:00:00Z`).toLocaleDateString('en-US', {
        weekday: 'long',
        timeZone: 'UTC',
      });
      if (!doctor.availableDays.includes(weekday)) {
        return { status: 400, error: `${doctor.fullName} is not available on ${weekday}s.` };
      }
      if (!doctor.timeSlots.includes(timeSlot)) {
        return { status: 400, error: 'Please choose an available time slot from the schedule.' };
      }
      if (isSlotTaken(db, doctor.doctorId, appointmentDate, timeSlot)) {
        return {
          status: 409,
          error: `The ${timeSlot} slot on ${appointmentDate} is already booked. Please choose another time.`,
        };
      }

      const now = new Date().toISOString();
      let patientId = '';
      if (req.user?.role === 'patient' && req.user.patientId) {
        patientId = req.user.patientId;
      } else {
        patientId = generateId('PAT');
        db.patients.unshift({
          patientId,
          fullName: patientName,
          age,
          gender,
          phone,
          email,
          bloodGroup: '',
          address: '',
          emergencyContact: '',
          allergies: '',
          consentAccepted: true,
          passwordHash: '',
          createdAt: now,
          updatedAt: now,
        });
      }

      const appointment = {
        appointmentId: generateAppointmentId(appointmentDate),
        patientId,
        patientName,
        age,
        gender,
        phone,
        email,
        departmentId: department.departmentId,
        departmentName: department.name,
        doctorId: doctor.doctorId,
        doctorName: doctor.fullName,
        appointmentDate,
        timeSlot,
        reason,
        status: 'Confirmed' as AppointmentStatus,
        consultationNotes: '',
        followUpDate: '',
        createdAt: now,
        updatedAt: now,
      };

      db.appointments.unshift(appointment);

      if (req.user?.role === 'patient' && req.user.patientId) {
        pushNotification(
          db,
          patientId,
          'patient',
          'Appointment Confirmed',
          `Booking ${appointment.appointmentId} with ${doctor.fullName} (${department.name}) is confirmed for ${appointmentDate} at ${timeSlot}.`,
        );
      }

      pushNotification(
        db,
        doctor.doctorId,
        'doctor',
        'New Appointment Scheduled',
        `${patientName} booked ${appointmentDate} at ${timeSlot} (${appointment.appointmentId}).`,
      );

      appendAuditLog(db, {
        actorRole: req.user?.role || 'public',
        actorEmail: req.user?.email || email,
        action: 'APPOINTMENT_BOOKED',
        entityType: 'Appointment',
        entityId: appointment.appointmentId,
        details: `${doctor.fullName} | ${appointmentDate} ${timeSlot} | ${department.name}`,
      });

      saveDb(db);
      syncMutationToGas('bookAppointment', appointment as unknown as Record<string, unknown>);
      return { status: 201, appointment, consultationFee: doctor.consultationFee };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({
      appointment: result.appointment,
      consultationFee: result.consultationFee,
    });
  });

  // ---------------------------------------------------------------------------
  // PUBLIC CONTACT, FEEDBACK, NEWSLETTER
  // ---------------------------------------------------------------------------
  app.post('/api/public/enquiries', async (req, res) => {
    const fullName = sanitizeText(req.body?.fullName, 120);
    const email = sanitizeEmail(req.body?.email);
    const phone = sanitizeText(req.body?.phone, 30);
    const subject = sanitizeText(req.body?.subject, 160);
    const message = sanitizeText(req.body?.message, 1500);

    if (!fullName || !isValidEmail(email) || !subject || message.length < 6) {
      res.status(400).json({ error: 'Please complete your name, valid email, subject, and message.' });
      return;
    }

    const enquiry = await withStoreLock((db) => {
      const item = {
        enquiryId: generateId('ENQ'),
        fullName,
        email,
        phone,
        subject,
        message,
        status: 'New' as EnquiryStatus,
        aiCategory: '',
        aiUrgency: '' as const,
        aiSummary: '',
        aiSuggestedDepartment: '',
        adminNotes: '',
        createdAt: new Date().toISOString(),
      };
      db.contactEnquiries.unshift(item);
      appendAuditLog(db, {
        actorRole: 'public',
        actorEmail: email,
        action: 'ENQUIRY_SUBMITTED',
        entityType: 'Contact_Enquiry',
        entityId: item.enquiryId,
        details: subject,
      });
      saveDb(db);
      syncMutationToGas('createEnquiry', item as unknown as Record<string, unknown>);
      return item;
    });

    res.status(201).json({ enquiryId: enquiry.enquiryId, message: 'Thank you. Our hospital desk has received your enquiry.' });
  });

  app.post('/api/public/feedback', async (req, res) => {
    const patientName = sanitizeText(req.body?.patientName, 100);
    const departmentName = sanitizeText(req.body?.departmentName, 80);
    const rating = Math.round(clampNumber(req.body?.rating, 1, 5, 5));
    const comment = sanitizeText(req.body?.comment, 800);

    if (!patientName || !departmentName || comment.length < 10) {
      res.status(400).json({ error: 'Please enter your name, department, and feedback message (at least 10 characters).' });
      return;
    }

    const item = await withStoreLock((db) => {
      const created = {
        feedbackId: generateId('FB'),
        patientName,
        departmentName,
        rating,
        comment,
        aiSentiment: '' as const,
        isPublished: false,
        createdAt: new Date().toISOString(),
      };
      db.feedback.unshift(created);
      saveDb(db);
      syncMutationToGas('createFeedback', created as unknown as Record<string, unknown>);
      return created;
    });

    res.status(201).json({ feedbackId: item.feedbackId, message: 'Thank you for sharing your experience with Niramaya Hospital.' });
  });

  app.post('/api/public/newsletter', async (req, res) => {
    const email = sanitizeEmail(req.body?.email);
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }

    const result = await withStoreLock((db) => {
      if (db.newsletter.some((n) => n.email === email)) {
        return { already: true };
      }
      const sub = {
        subscriberId: generateId('SUB'),
        email,
        subscribedAt: new Date().toISOString(),
      };
      db.newsletter.unshift(sub);
      saveDb(db);
      syncMutationToGas('subscribeNewsletter', sub as unknown as Record<string, unknown>);
      return { already: false };
    });

    res.status(201).json({
      message: result.already
        ? 'This email is already subscribed to our health updates.'
        : 'Subscribed. You will receive monthly preventive health tips from our doctors.',
    });
  });

  // ---------------------------------------------------------------------------
  // AUTHENTICATION (First-run Admin claim, Patient registration, Role login)
  // ---------------------------------------------------------------------------
  app.get('/api/auth/setup-status', (_req, res) => {
    const db = readDb();
    const envAdmin = getEnvAdminCredentials();
    const adminClaimRequired = !envAdmin && db.adminUsers.length === 0;
    const activatedDoctorCount = db.doctors.filter((d) => Boolean(d.passwordHash)).length;
    res.json({
      adminClaimRequired,
      adminConfiguredViaEnv: Boolean(envAdmin),
      activatedDoctorCount,
      dataSource: isGasConfigured() ? 'google_sheets' : 'local_demo',
    });
  });

  app.post('/api/auth/claim-admin', async (req, res) => {
    const fullName = sanitizeText(req.body?.fullName, 120) || 'Hospital Administrator';
    const email = sanitizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid administrator email address.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be between 8 and 128 characters.' });
      return;
    }

    const result = await withStoreLock((db) => {
      if (getEnvAdminCredentials() || db.adminUsers.length > 0) {
        return { status: 403, error: 'An administrator account is already configured.' };
      }
      const admin = {
        adminId: generateId('ADM'),
        fullName,
        email,
        role: 'admin' as const,
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      };
      db.adminUsers.push(admin);
      appendAuditLog(db, {
        actorRole: 'admin',
        actorEmail: email,
        action: 'ADMIN_INITIAL_CLAIM',
        entityType: 'Admin_User',
        entityId: admin.adminId,
        details: 'Initial administrator account configured via first-run setup.',
      });
      saveDb(db);
      syncMutationToGas('upsertAdmin', {
        adminId: admin.adminId,
        fullName: admin.fullName,
        email: admin.email,
        role: admin.role,
        passwordHash: admin.passwordHash,
        createdAt: admin.createdAt,
      });
      return { status: 201, admin };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const sessionUser: SessionUser = {
      id: result.admin.adminId,
      role: 'admin',
      fullName: result.admin.fullName,
      email: result.admin.email,
      adminId: result.admin.adminId,
    };
    const token = createSession(sessionUser);
    res.status(201).json({ token, user: sessionUser });
  });

  app.post('/api/auth/register', async (req, res) => {
    const fullName = sanitizeText(req.body?.fullName, 120);
    const email = sanitizeEmail(req.body?.email);
    const phone = sanitizeText(req.body?.phone, 30);
    const age = Math.round(clampNumber(req.body?.age, 0, 120, -1));
    const gender = sanitizeText(req.body?.gender, 30) || 'Male';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const consentAccepted = Boolean(req.body?.consentAccepted);

    if (!fullName || fullName.length < 2) {
      res.status(400).json({ error: 'Please enter your full name.' });
      return;
    }
    if (!isValidEmail(email)) {
      res.status(400).json({ error: 'Please enter a valid email address.' });
      return;
    }
    if (!isValidPhone(phone)) {
      res.status(400).json({ error: 'Please enter a valid mobile number.' });
      return;
    }
    if (age < 0 || age > 120) {
      res.status(400).json({ error: 'Please enter a valid age.' });
      return;
    }
    if (password.length < 8 || password.length > 128) {
      res.status(400).json({ error: 'Password must be at least 8 characters long.' });
      return;
    }
    if (!consentAccepted) {
      res.status(400).json({ error: 'You must accept the privacy policy and data consent to register.' });
      return;
    }

    const result = await withStoreLock((db) => {
      const existing = db.patients.find((p) => p.email === email && Boolean(p.passwordHash));
      if (existing) {
        return { status: 409, error: 'A patient account with this email already exists. Please sign in.' };
      }
      const now = new Date().toISOString();
      const patient = {
        patientId: generateId('PAT'),
        fullName,
        age,
        gender,
        phone,
        email,
        bloodGroup: sanitizeText(req.body?.bloodGroup, 10),
        address: sanitizeText(req.body?.address, 250),
        emergencyContact: sanitizeText(req.body?.emergencyContact, 120),
        allergies: sanitizeText(req.body?.allergies, 250),
        consentAccepted: true,
        passwordHash: hashPassword(password),
        createdAt: now,
        updatedAt: now,
      };
      db.patients.unshift(patient);
      pushNotification(
        db,
        patient.patientId,
        'patient',
        'Welcome to Niramaya Patient Portal',
        'Your account is active. You can book appointments, track upcoming visits, and view reports uploaded by your doctor.',
      );
      appendAuditLog(db, {
        actorRole: 'patient',
        actorEmail: email,
        action: 'PATIENT_REGISTERED',
        entityType: 'Patient',
        entityId: patient.patientId,
        details: 'New patient portal account created.',
      });
      saveDb(db);
      syncMutationToGas('registerPatient', {
        ...toSafePatient(patient),
        passwordHash: patient.passwordHash,
      });
      return { status: 201, patient };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    const sessionUser: SessionUser = {
      id: result.patient.patientId,
      role: 'patient',
      fullName: result.patient.fullName,
      email: result.patient.email,
      patientId: result.patient.patientId,
    };
    const token = createSession(sessionUser);
    res.status(201).json({ token, user: sessionUser, patient: toSafePatient(result.patient) });
  });

  app.post('/api/auth/login', async (req, res) => {
    const role = sanitizeText(req.body?.role, 20) as UserRole;
    const email = sanitizeEmail(req.body?.email);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!['patient', 'doctor', 'admin'].includes(role) || !isValidEmail(email) || !password) {
      res.status(400).json({ error: 'Please select a portal role and enter your email and password.' });
      return;
    }

    const db = readDb();

    if (role === 'admin') {
      const envAdmin = getEnvAdminCredentials();
      if (envAdmin) {
        if (timingSafeStringEqual(email, envAdmin.email) && timingSafeStringEqual(password, envAdmin.password)) {
          const user: SessionUser = {
            id: 'ADM-ENV',
            role: 'admin',
            fullName: 'Hospital Administrator',
            email: envAdmin.email,
            adminId: 'ADM-ENV',
          };
          const token = createSession(user);
          await withStoreLock((store) => {
            appendAuditLog(store, {
              actorRole: 'admin',
              actorEmail: email,
              action: 'LOGIN_SUCCESS',
              entityType: 'Admin_User',
              entityId: 'ADM-ENV',
              details: 'Administrator signed in.',
            });
            saveDb(store);
          });
          res.json({ token, user });
          return;
        }
        res.status(401).json({ error: 'Invalid administrator email or password.' });
        return;
      }

      const admin = db.adminUsers.find((a) => a.email === email);
      if (!admin || !verifyPassword(password, admin.passwordHash)) {
        res.status(401).json({ error: 'Invalid administrator email or password.' });
        return;
      }
      const user: SessionUser = {
        id: admin.adminId,
        role: 'admin',
        fullName: admin.fullName,
        email: admin.email,
        adminId: admin.adminId,
      };
      const token = createSession(user);
      await withStoreLock((store) => {
        appendAuditLog(store, {
          actorRole: 'admin',
          actorEmail: email,
          action: 'LOGIN_SUCCESS',
          entityType: 'Admin_User',
          entityId: admin.adminId,
          details: 'Administrator signed in.',
        });
        saveDb(store);
      });
      res.json({ token, user });
      return;
    }

    if (role === 'doctor') {
      const doctor = db.doctors.find((d) => d.email === email && d.isActive);
      if (!doctor) {
        res.status(401).json({ error: 'Invalid doctor email or password.' });
        return;
      }
      if (!doctor.passwordHash) {
        res.status(403).json({
          error: 'This doctor portal account is not activated yet. Ask your Hospital Administrator to set a password in the Admin Dashboard under Doctors.',
        });
        return;
      }
      if (!verifyPassword(password, doctor.passwordHash)) {
        res.status(401).json({ error: 'Invalid doctor email or password.' });
        return;
      }
      const user: SessionUser = {
        id: doctor.doctorId,
        role: 'doctor',
        fullName: doctor.fullName,
        email: doctor.email,
        doctorId: doctor.doctorId,
        departmentName: doctor.departmentName,
      };
      const token = createSession(user);
      await withStoreLock((store) => {
        appendAuditLog(store, {
          actorRole: 'doctor',
          actorEmail: email,
          action: 'LOGIN_SUCCESS',
          entityType: 'Doctor',
          entityId: doctor.doctorId,
          details: 'Doctor signed in.',
        });
        saveDb(store);
      });
      res.json({ token, user });
      return;
    }

    // Patient login
    const patient = db.patients.find((p) => p.email === email && Boolean(p.passwordHash));
    if (!patient || !verifyPassword(password, patient.passwordHash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }
    const user: SessionUser = {
      id: patient.patientId,
      role: 'patient',
      fullName: patient.fullName,
      email: patient.email,
      patientId: patient.patientId,
    };
    const token = createSession(user);
    res.json({ token, user });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthedRequest, res) => {
    res.json({ user: req.user });
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthedRequest, res) => {
    revokeSession(req.authToken);
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // PATIENT PORTAL (Strictly scoped to req.user.patientId)
  // ---------------------------------------------------------------------------
  app.get('/api/patient/dashboard', requireAuth, requireRole('patient'), (req: AuthedRequest, res) => {
    const patientId = req.user!.patientId!;
    const db = readDb();
    const patient = db.patients.find((p) => p.patientId === patientId);
    if (!patient) {
      res.status(404).json({ error: 'Patient profile not found.' });
      return;
    }
    const appointments = sortAppointmentsDesc(db.appointments.filter((a) => a.patientId === patientId));
    const reports = db.medicalReports.filter((r) => r.patientId === patientId);
    const prescriptions = db.prescriptions.filter((p) => p.patientId === patientId);
    const notifications = db.notifications.filter((n) => n.userId === patientId && n.userRole === 'patient');

    res.json({
      profile: toSafePatient(patient),
      appointments,
      reports,
      prescriptions,
      notifications,
    });
  });

  app.patch('/api/patient/profile', requireAuth, requireRole('patient'), async (req: AuthedRequest, res) => {
    const patientId = req.user!.patientId!;
    const result = await withStoreLock((db) => {
      const patient = db.patients.find((p) => p.patientId === patientId);
      if (!patient) return null;
      const fullName = sanitizeText(req.body?.fullName, 120);
      const phone = sanitizeText(req.body?.phone, 30);
      if (fullName.length >= 2) patient.fullName = fullName;
      if (phone && isValidPhone(phone)) patient.phone = phone;
      if (req.body?.age !== undefined) patient.age = Math.round(clampNumber(req.body.age, 0, 120, patient.age));
      const gender = sanitizeText(req.body?.gender, 30);
      if (['Male', 'Female', 'Other', 'Prefer not to say'].includes(gender)) patient.gender = gender;
      patient.bloodGroup = sanitizeText(req.body?.bloodGroup, 10);
      patient.address = sanitizeText(req.body?.address, 250);
      patient.emergencyContact = sanitizeText(req.body?.emergencyContact, 120);
      patient.allergies = sanitizeText(req.body?.allergies, 250);
      patient.updatedAt = new Date().toISOString();
      saveDb(db);
      return toSafePatient(patient);
    });
    if (!result) {
      res.status(404).json({ error: 'Patient profile not found.' });
      return;
    }
    res.json({ profile: result });
  });

  app.patch('/api/patient/appointments/:id/cancel', requireAuth, requireRole('patient'), async (req: AuthedRequest, res) => {
    const patientId = req.user!.patientId!;
    const appointmentId = sanitizeText(req.params.id, 60);
    const result = await withStoreLock((db) => {
      const appt = db.appointments.find((a) => a.appointmentId === appointmentId && a.patientId === patientId);
      if (!appt) return { status: 404, error: 'Appointment not found.' };
      if (appt.status === 'Completed' || appt.status === 'Cancelled') {
        return { status: 400, error: `Cannot cancel an appointment that is already ${appt.status.toLowerCase()}.` };
      }
      appt.status = 'Cancelled';
      appt.updatedAt = new Date().toISOString();
      pushNotification(
        db,
        patientId,
        'patient',
        'Appointment Cancelled',
        `Your appointment ${appt.appointmentId} on ${appt.appointmentDate} at ${appt.timeSlot} was cancelled.`,
      );
      pushNotification(
        db,
        appt.doctorId,
        'doctor',
        'Appointment Cancelled by Patient',
        `${appt.patientName} cancelled ${appt.appointmentDate} at ${appt.timeSlot}.`,
      );
      appendAuditLog(db, {
        actorRole: 'patient',
        actorEmail: req.user!.email,
        action: 'APPOINTMENT_CANCELLED',
        entityType: 'Appointment',
        entityId: appt.appointmentId,
        details: 'Cancelled by patient.',
      });
      saveDb(db);
      syncMutationToGas('updateAppointmentStatus', { appointmentId: appt.appointmentId, status: 'Cancelled' });
      return { status: 200, appointment: appt };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ appointment: result.appointment });
  });

  app.patch('/api/notifications/read-all', requireAuth, async (req: AuthedRequest, res) => {
    const userId = req.user!.id;
    const role = req.user!.role;
    await withStoreLock((db) => {
      for (const n of db.notifications) {
        if (n.userId === userId && n.userRole === role) {
          n.isRead = true;
        }
      }
      saveDb(db);
    });
    res.json({ ok: true });
  });

  // ---------------------------------------------------------------------------
  // DOCTOR PORTAL (Strictly scoped to req.user.doctorId)
  // ---------------------------------------------------------------------------
  app.get('/api/doctor/dashboard', requireAuth, requireRole('doctor'), (req: AuthedRequest, res) => {
    const doctorId = req.user!.doctorId!;
    const db = readDb();
    const doctor = db.doctors.find((d) => d.doctorId === doctorId);
    if (!doctor) {
      res.status(404).json({ error: 'Doctor profile not found.' });
      return;
    }
    const appointments = sortAppointmentsDesc(db.appointments.filter((a) => a.doctorId === doctorId));
    const reports = db.medicalReports.filter((r) => r.doctorId === doctorId);
    const prescriptions = db.prescriptions.filter((p) => p.doctorId === doctorId);
    const notifications = db.notifications.filter((n) => n.userId === doctorId && n.userRole === 'doctor');

    res.json({
      doctor: toPublicDoctor(doctor, true),
      appointments,
      reports,
      prescriptions,
      notifications,
    });
  });

  app.patch('/api/doctor/appointments/:id', requireAuth, requireRole('doctor'), async (req: AuthedRequest, res) => {
    const doctorId = req.user!.doctorId!;
    const appointmentId = sanitizeText(req.params.id, 60);
    const status = sanitizeText(req.body?.status, 30) as AppointmentStatus;
    const consultationNotes = req.body?.consultationNotes !== undefined ? sanitizeText(req.body.consultationNotes, 2000) : undefined;
    const followUpDate = req.body?.followUpDate !== undefined ? sanitizeText(req.body.followUpDate, 20) : undefined;

    if (status && !VALID_APPOINTMENT_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid appointment status.' });
      return;
    }
    if (followUpDate && !isValidDateString(followUpDate)) {
      res.status(400).json({ error: 'Follow-up date must be YYYY-MM-DD.' });
      return;
    }

    const result = await withStoreLock((db) => {
      const appt = db.appointments.find((a) => a.appointmentId === appointmentId && a.doctorId === doctorId);
      if (!appt) return { status: 404, error: 'Assigned appointment not found.' };
      if (status) appt.status = status;
      if (consultationNotes !== undefined) appt.consultationNotes = consultationNotes;
      if (followUpDate !== undefined) appt.followUpDate = followUpDate;
      appt.updatedAt = new Date().toISOString();

      pushNotification(
        db,
        appt.patientId,
        'patient',
        'Appointment Updated',
        `Dr. update for ${appt.appointmentId}: status is ${appt.status}.${appt.followUpDate ? ` Follow-up: ${appt.followUpDate}.` : ''}`,
      );
      appendAuditLog(db, {
        actorRole: 'doctor',
        actorEmail: req.user!.email,
        action: 'DOCTOR_UPDATED_APPOINTMENT',
        entityType: 'Appointment',
        entityId: appt.appointmentId,
        details: `Status=${appt.status}${appt.followUpDate ? `, FollowUp=${appt.followUpDate}` : ''}`,
      });
      saveDb(db);
      syncMutationToGas('updateAppointment', appt as unknown as Record<string, unknown>);
      return { status: 200, appointment: appt };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ appointment: result.appointment });
  });

  app.post('/api/doctor/reports', requireAuth, requireRole('doctor'), async (req: AuthedRequest, res) => {
    const doctorId = req.user!.doctorId!;
    const appointmentId = sanitizeText(req.body?.appointmentId, 60);
    const title = sanitizeText(req.body?.title, 160);
    const category = sanitizeText(req.body?.category, 80) || 'General';
    const reportDate = sanitizeText(req.body?.reportDate, 20) || getTodayIso();
    const summary = sanitizeText(req.body?.summary, 1500);
    const fileUrl = sanitizeText(req.body?.fileUrl, 400);

    if (!appointmentId || !title || !summary) {
      res.status(400).json({ error: 'Appointment, report title, and clinical summary are required.' });
      return;
    }
    if (!isValidDateString(reportDate)) {
      res.status(400).json({ error: 'Valid report date (YYYY-MM-DD) is required.' });
      return;
    }
    if (!isValidSafeHttpUrl(fileUrl)) {
      res.status(400).json({ error: 'Report link must be a valid https:// URL.' });
      return;
    }

    const result = await withStoreLock((db) => {
      const appt = db.appointments.find((a) => a.appointmentId === appointmentId && a.doctorId === doctorId);
      if (!appt) return { status: 404, error: 'Assigned appointment not found.' };
      const doctor = db.doctors.find((d) => d.doctorId === doctorId);
      const report = {
        reportId: generateId('RPT'),
        patientId: appt.patientId,
        patientName: appt.patientName,
        doctorId,
        doctorName: doctor?.fullName || req.user!.fullName,
        appointmentId: appt.appointmentId,
        title,
        category,
        reportDate,
        summary,
        fileUrl,
        uploadedAt: new Date().toISOString(),
      };
      db.medicalReports.unshift(report);
      pushNotification(
        db,
        appt.patientId,
        'patient',
        'New Medical Report Available',
        `${report.title} was added by ${report.doctorName}.`,
      );
      appendAuditLog(db, {
        actorRole: 'doctor',
        actorEmail: req.user!.email,
        action: 'MEDICAL_REPORT_UPLOADED',
        entityType: 'Medical_Report',
        entityId: report.reportId,
        details: `Patient=${appt.patientId} | Title=${title}`,
      });
      saveDb(db);
      syncMutationToGas('createMedicalReport', report as unknown as Record<string, unknown>);
      return { status: 201, report };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ report: result.report });
  });

  app.post('/api/doctor/prescriptions', requireAuth, requireRole('doctor'), async (req: AuthedRequest, res) => {
    const doctorId = req.user!.doctorId!;
    const appointmentId = sanitizeText(req.body?.appointmentId, 60);
    const diagnosisSummary = sanitizeText(req.body?.diagnosisSummary, 400);
    const medications = sanitizeText(req.body?.medications, 1500);
    const dosageInstructions = sanitizeText(req.body?.dosageInstructions, 1200);
    const advice = sanitizeText(req.body?.advice, 1000);
    const followUpDate = sanitizeText(req.body?.followUpDate, 20);

    if (!appointmentId || !diagnosisSummary || !medications || !dosageInstructions) {
      res.status(400).json({ error: 'Appointment, diagnosis summary, medications, and dosage instructions are required.' });
      return;
    }
    if (followUpDate && !isValidDateString(followUpDate)) {
      res.status(400).json({ error: 'Follow-up date must be YYYY-MM-DD.' });
      return;
    }

    const result = await withStoreLock((db) => {
      const appt = db.appointments.find((a) => a.appointmentId === appointmentId && a.doctorId === doctorId);
      if (!appt) return { status: 404, error: 'Assigned appointment not found.' };
      const doctor = db.doctors.find((d) => d.doctorId === doctorId);
      const rx = {
        prescriptionId: generateId('RX'),
        patientId: appt.patientId,
        patientName: appt.patientName,
        doctorId,
        doctorName: doctor?.fullName || req.user!.fullName,
        appointmentId: appt.appointmentId,
        diagnosisSummary,
        medications,
        dosageInstructions,
        advice,
        followUpDate,
        prescribedDate: getTodayIso(),
      };
      db.prescriptions.unshift(rx);
      if (followUpDate) appt.followUpDate = followUpDate;
      pushNotification(
        db,
        appt.patientId,
        'patient',
        'New Prescription Recorded',
        `${rx.doctorName} recorded a prescription for visit ${appt.appointmentId}.`,
      );
      appendAuditLog(db, {
        actorRole: 'doctor',
        actorEmail: req.user!.email,
        action: 'PRESCRIPTION_CREATED',
        entityType: 'Prescription',
        entityId: rx.prescriptionId,
        details: `Patient=${appt.patientId} | Appt=${appt.appointmentId}`,
      });
      saveDb(db);
      syncMutationToGas('createPrescription', rx as unknown as Record<string, unknown>);
      return { status: 201, prescription: rx };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ prescription: result.prescription });
  });

  app.patch('/api/doctor/availability', requireAuth, requireRole('doctor'), async (req: AuthedRequest, res) => {
    const doctorId = req.user!.doctorId!;
    const validDays = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    const availableDays = sanitizeStringArray(req.body?.availableDays, 7, 20).filter((d) => validDays.includes(d));
    const timeSlots = sanitizeStringArray(req.body?.timeSlots, 30, 10)
      .filter((s) => /^\d{2}:\d{2}$/.test(s))
      .sort();

    if (availableDays.length === 0 || timeSlots.length === 0) {
      res.status(400).json({ error: 'Select at least one available day and one valid HH:MM time slot.' });
      return;
    }

    const updated = await withStoreLock((db) => {
      const doctor = db.doctors.find((d) => d.doctorId === doctorId);
      if (!doctor) return null;
      doctor.availableDays = availableDays;
      doctor.timeSlots = timeSlots;
      const now = new Date().toISOString();
      db.doctorAvailability = db.doctorAvailability.filter((a) => a.doctorId !== doctorId);
      availableDays.forEach((day, idx) => {
        db.doctorAvailability.push({
          availabilityId: `AVL-${doctorId}-${idx + 1}`,
          doctorId,
          dayOfWeek: day,
          startTime: timeSlots[0],
          endTime: timeSlots[timeSlots.length - 1],
          slotDurationMinutes: 30,
          slots: timeSlots,
          isAvailable: true,
          updatedAt: now,
        });
      });
      appendAuditLog(db, {
        actorRole: 'doctor',
        actorEmail: req.user!.email,
        action: 'AVAILABILITY_UPDATED',
        entityType: 'Doctor_Availability',
        entityId: doctorId,
        details: `${availableDays.length} days, ${timeSlots.length} slots`,
      });
      saveDb(db);
      syncMutationToGas('updateDoctorAvailability', { doctorId, availableDays, timeSlots });
      return toPublicDoctor(doctor, true);
    });

    if (!updated) {
      res.status(404).json({ error: 'Doctor not found.' });
      return;
    }
    res.json({ doctor: updated });
  });

  // ---------------------------------------------------------------------------
  // ADMIN PORTAL (Strictly requireRole('admin'))
  // ---------------------------------------------------------------------------
  app.get('/api/admin/overview', requireAuth, requireRole('admin'), (_req, res) => {
    const db = readDb();
    res.json({
      stats: computeAdminStats(db),
      doctors: db.doctors.map((d) => toPublicDoctor(d, true)),
      departments: db.departments,
      appointments: sortAppointmentsDesc(db.appointments),
      patients: db.patients.map(toSafePatient),
      services: db.services,
      enquiries: db.contactEnquiries,
      feedback: db.feedback,
      newsletter: db.newsletter,
      settings: db.hospitalSettings,
      auditLogs: db.auditLogs.slice(0, 150),
      dataSource: isGasConfigured() ? 'google_sheets' : 'local_demo',
    });
  });

  // Admin: Doctors CRUD
  app.post('/api/admin/doctors', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
    const fullName = sanitizeText(req.body?.fullName, 120);
    const email = sanitizeEmail(req.body?.email);
    const phone = sanitizeText(req.body?.phone, 30);
    const departmentId = sanitizeText(req.body?.departmentId, 40);
    const specialization = sanitizeText(req.body?.specialization, 140);
    const qualifications = sanitizeText(req.body?.qualifications, 200);
    const experienceYears = Math.round(clampNumber(req.body?.experienceYears, 0, 70, 5));
    const consultationFee = Math.round(clampNumber(req.body?.consultationFee, 0, 50000, 800));
    const bio = sanitizeText(req.body?.bio, 800);
    const photoUrl = sanitizeText(req.body?.photoUrl, 300);
    const availableDays = sanitizeStringArray(req.body?.availableDays, 7, 20);
    const timeSlots = sanitizeStringArray(req.body?.timeSlots, 30, 10).filter((s) => /^\d{2}:\d{2}$/.test(s));
    const portalPassword = typeof req.body?.portalPassword === 'string' ? req.body.portalPassword : '';

    if (!fullName || !isValidEmail(email) || !departmentId || !specialization || !qualifications) {
      res.status(400).json({ error: 'Name, email, department, specialization, and qualifications are required.' });
      return;
    }
    if (!isValidSafeHttpUrl(photoUrl)) {
      res.status(400).json({ error: 'Photo URL must be an allowed hospital asset or https:// URL.' });
      return;
    }
    if (portalPassword && portalPassword.length < 8) {
      res.status(400).json({ error: 'Portal password must be at least 8 characters if provided.' });
      return;
    }

    const result = await withStoreLock((db) => {
      if (db.doctors.some((d) => d.email === email)) {
        return { status: 409, error: 'A doctor with this email already exists.' };
      }
      const dept = db.departments.find((d) => d.departmentId === departmentId);
      if (!dept) return { status: 404, error: 'Selected department not found.' };
      const now = new Date().toISOString();
      const doc = {
        doctorId: generateId('DOC'),
        fullName,
        email,
        phone,
        departmentId: dept.departmentId,
        departmentName: dept.name,
        specialization,
        qualifications,
        experienceYears,
        consultationFee,
        languages: sanitizeStringArray(req.body?.languages, 6, 30).length
          ? sanitizeStringArray(req.body?.languages, 6, 30)
          : ['English', 'Hindi'],
        availableDays: availableDays.length ? availableDays : ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
        timeSlots: timeSlots.length ? timeSlots : ['09:30', '10:00', '10:30', '11:00', '15:00', '15:30', '16:00'],
        bio,
        photoUrl,
        isFeatured: Boolean(req.body?.isFeatured),
        isActive: true,
        passwordHash: portalPassword ? hashPassword(portalPassword) : '',
        createdAt: now,
      };
      db.doctors.unshift(doc);
      appendAuditLog(db, {
        actorRole: 'admin',
        actorEmail: req.user!.email,
        action: 'DOCTOR_CREATED',
        entityType: 'Doctor',
        entityId: doc.doctorId,
        details: `${doc.fullName} (${dept.name})`,
      });
      saveDb(db);
      syncMutationToGas('upsertDoctor', toPublicDoctor(doc, true) as unknown as Record<string, unknown>);
      return { status: 201, doctor: toPublicDoctor(doc, true) };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ doctor: result.doctor });
  });

  app.patch('/api/admin/doctors/:id', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
    const doctorId = sanitizeText(req.params.id, 40);
    const portalPassword = typeof req.body?.portalPassword === 'string' ? req.body.portalPassword : '';
    if (portalPassword && portalPassword.length < 8) {
      res.status(400).json({ error: 'New password must be at least 8 characters.' });
      return;
    }

    const result = await withStoreLock((db) => {
      const doc = db.doctors.find((d) => d.doctorId === doctorId);
      if (!doc) return { status: 404, error: 'Doctor not found.' };

      if (req.body?.fullName) doc.fullName = sanitizeText(req.body.fullName, 120);
      if (req.body?.phone !== undefined) doc.phone = sanitizeText(req.body.phone, 30);
      if (req.body?.email) {
        const email = sanitizeEmail(req.body.email);
        if (!isValidEmail(email)) return { status: 400, error: 'Invalid email address.' };
        if (db.doctors.some((d) => d.email === email && d.doctorId !== doctorId)) {
          return { status: 409, error: 'Another doctor already uses that email.' };
        }
        doc.email = email;
      }
      if (req.body?.departmentId) {
        const dept = db.departments.find((d) => d.departmentId === sanitizeText(req.body.departmentId, 40));
        if (dept) {
          doc.departmentId = dept.departmentId;
          doc.departmentName = dept.name;
        }
      }
      if (req.body?.specialization) doc.specialization = sanitizeText(req.body.specialization, 140);
      if (req.body?.qualifications) doc.qualifications = sanitizeText(req.body.qualifications, 200);
      if (req.body?.experienceYears !== undefined) {
        doc.experienceYears = Math.round(clampNumber(req.body.experienceYears, 0, 70, doc.experienceYears));
      }
      if (req.body?.consultationFee !== undefined) {
        doc.consultationFee = Math.round(clampNumber(req.body.consultationFee, 0, 50000, doc.consultationFee));
      }
      if (req.body?.bio !== undefined) doc.bio = sanitizeText(req.body.bio, 800);
      if (req.body?.photoUrl !== undefined) {
        const nextPhoto = sanitizeText(req.body.photoUrl, 300);
        if (!isValidSafeHttpUrl(nextPhoto)) {
          return { status: 400, error: 'Photo URL must be an allowed hospital asset or https:// URL.' };
        }
        doc.photoUrl = nextPhoto;
      }
      if (req.body?.isActive !== undefined) doc.isActive = Boolean(req.body.isActive);
      if (req.body?.isFeatured !== undefined) doc.isFeatured = Boolean(req.body.isFeatured);
      if (req.body?.availableDays !== undefined) {
        const days = sanitizeStringArray(req.body.availableDays, 7, 20);
        if (days.length) doc.availableDays = days;
      }
      if (req.body?.timeSlots !== undefined) {
        const slots = sanitizeStringArray(req.body.timeSlots, 30, 10).filter((s) => /^\d{2}:\d{2}$/.test(s));
        if (slots.length) doc.timeSlots = slots;
      }
      if (portalPassword) {
        doc.passwordHash = hashPassword(portalPassword);
      }

      appendAuditLog(db, {
        actorRole: 'admin',
        actorEmail: req.user!.email,
        action: portalPassword ? 'DOCTOR_PASSWORD_SET' : 'DOCTOR_UPDATED',
        entityType: 'Doctor',
        entityId: doc.doctorId,
        details: doc.fullName,
      });
      saveDb(db);
      syncMutationToGas('upsertDoctor', toPublicDoctor(doc, true) as unknown as Record<string, unknown>);
      return { status: 200, doctor: toPublicDoctor(doc, true) };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ doctor: result.doctor });
  });

  app.delete('/api/admin/doctors/:id', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
    const doctorId = sanitizeText(req.params.id, 40);
    const removed = await withStoreLock((db) => {
      const idx = db.doctors.findIndex((d) => d.doctorId === doctorId);
      if (idx === -1) return null;
      const [doc] = db.doctors.splice(idx, 1);
      appendAuditLog(db, {
        actorRole: 'admin',
        actorEmail: req.user!.email,
        action: 'DOCTOR_DELETED',
        entityType: 'Doctor',
        entityId: doctorId,
        details: doc.fullName,
      });
      saveDb(db);
      syncMutationToGas('deleteDoctor', { doctorId });
      return doc;
    });
    if (!removed) {
      res.status(404).json({ error: 'Doctor not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Admin: Departments CRUD
  app.post('/api/admin/departments', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
    const name = sanitizeText(req.body?.name, 100);
    const shortDescription = sanitizeText(req.body?.shortDescription, 240);
    const description = sanitizeText(req.body?.description, 1200) || shortDescription;
    const services = sanitizeStringArray(req.body?.services, 12, 120);
    const floorLocation = sanitizeText(req.body?.floorLocation, 80);
    const extension = sanitizeText(req.body?.extension, 20);
    const headDoctorName = sanitizeText(req.body?.headDoctorName, 120);

    if (!name || !shortDescription) {
      res.status(400).json({ error: 'Department name and short description are required.' });
      return;
    }

    const result = await withStoreLock((db) => {
      const slug = slugify(name);
      if (db.departments.some((d) => d.slug === slug)) {
        return { status: 409, error: 'A department with this name already exists.' };
      }
      const dept = {
        departmentId: generateId('DEPT'),
        name,
        slug,
        shortDescription,
        description,
        services: services.length ? services : ['Outpatient Consultation', 'Diagnostic Evaluation'],
        floorLocation: floorLocation || 'Main Block',
        extension: extension || '100',
        headDoctorName: headDoctorName || 'To be assigned',
        photoUrl: '',
        iconName: 'Stethoscope',
        accentTone: 'blue' as const,
        isActive: true,
        createdAt: new Date().toISOString(),
      };
      db.departments.push(dept);
      appendAuditLog(db, {
        actorRole: 'admin',
        actorEmail: req.user!.email,
        action: 'DEPARTMENT_CREATED',
        entityType: 'Department',
        entityId: dept.departmentId,
        details: dept.name,
      });
      saveDb(db);
      syncMutationToGas('upsertDepartment', dept as unknown as Record<string, unknown>);
      return { status: 201, department: dept };
    });

    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ department: result.department });
  });

  app.patch('/api/admin/departments/:id', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
    const departmentId = sanitizeText(req.params.id, 40);
    const updated = await withStoreLock((db) => {
      const dept = db.departments.find((d) => d.departmentId === departmentId);
      if (!dept) return null;
      if (req.body?.name) {
        dept.name = sanitizeText(req.body.name, 100);
        dept.slug = slugify(dept.name);
      }
      if (req.body?.shortDescription) dept.shortDescription = sanitizeText(req.body.shortDescription, 240);
      if (req.body?.description) dept.description = sanitizeText(req.body.description, 1200);
      if (req.body?.services !== undefined) dept.services = sanitizeStringArray(req.body.services, 12, 120);
      if (req.body?.floorLocation !== undefined) dept.floorLocation = sanitizeText(req.body.floorLocation, 80);
      if (req.body?.extension !== undefined) dept.extension = sanitizeText(req.body.extension, 20);
      if (req.body?.headDoctorName !== undefined) dept.headDoctorName = sanitizeText(req.body.headDoctorName, 120);
      if (req.body?.isActive !== undefined) dept.isActive = Boolean(req.body.isActive);
      appendAuditLog(db, {
        actorRole: 'admin',
        actorEmail: req.user!.email,
        action: 'DEPARTMENT_UPDATED',
        entityType: 'Department',
        entityId: dept.departmentId,
        details: dept.name,
      });
      saveDb(db);
      syncMutationToGas('upsertDepartment', dept as unknown as Record<string, unknown>);
      return dept;
    });
    if (!updated) {
      res.status(404).json({ error: 'Department not found.' });
      return;
    }
    res.json({ department: updated });
  });

  app.delete('/api/admin/departments/:id', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
    const departmentId = sanitizeText(req.params.id, 40);
    const result = await withStoreLock((db) => {
      const hasDoctors = db.doctors.some((d) => d.departmentId === departmentId);
      if (hasDoctors) {
        return { status: 400, error: 'Reassign or remove doctors assigned to this department before deleting it.' };
      }
      const idx = db.departments.findIndex((d) => d.departmentId === departmentId);
      if (idx === -1) return { status: 404, error: 'Department not found.' };
      const [dept] = db.departments.splice(idx, 1);
      appendAuditLog(db, {
        actorRole: 'admin',
        actorEmail: req.user!.email,
        action: 'DEPARTMENT_DELETED',
        entityType: 'Department',
        entityId: departmentId,
        details: dept.name,
      });
      saveDb(db);
      return { status: 200 };
    });
    if ('error' in result) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true });
  });

  // Admin: Appointments status update
  app.patch('/api/admin/appointments/:id', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
    const appointmentId = sanitizeText(req.params.id, 60);
    const status = sanitizeText(req.body?.status, 30) as AppointmentStatus;
    if (!VALID_APPOINTMENT_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid appointment status.' });
      return;
    }
    const updated = await withStoreLock((db) => {
      const appt = db.appointments.find((a) => a.appointmentId === appointmentId);
      if (!appt) return null;
      appt.status = status;
      appt.updatedAt = new Date().toISOString();
      pushNotification(
        db,
        appt.patientId,
        'patient',
        'Appointment Status Updated',
        `Your appointment ${appt.appointmentId} is now ${status}.`,
      );
      appendAuditLog(db, {
        actorRole: 'admin',
        actorEmail: req.user!.email,
        action: 'APPOINTMENT_STATUS_UPDATED',
        entityType: 'Appointment',
        entityId: appt.appointmentId,
        details: `Set status to ${status}`,
      });
      saveDb(db);
      syncMutationToGas('updateAppointmentStatus', { appointmentId: appt.appointmentId, status });
      return appt;
    });
    if (!updated) {
      res.status(404).json({ error: 'Appointment not found.' });
      return;
    }
    res.json({ appointment: updated });
  });

  // Admin: Services CRUD
  app.post('/api/admin/services', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
    const title = sanitizeText(req.body?.title, 120);
    const category = sanitizeText(req.body?.category, 60) || 'General';
    const description = sanitizeText(req.body?.description, 500);
    const availability = sanitizeText(req.body?.availability, 80) || 'Mon–Sat';
    if (!title || !description) {
      res.status(400).json({ error: 'Service title and description are required.' });
      return;
    }
    const service = await withStoreLock((db) => {
      const created = {
        serviceId: generateId('SRV'),
        title,
        category,
        description,
        availability,
        isActive: true,
      };
      db.services.push(created);
      appendAuditLog(db, {
        actorRole: 'admin',
        actorEmail: req.user!.email,
        action: 'SERVICE_CREATED',
        entityType: 'Hospital_Service',
        entityId: created.serviceId,
        details: title,
      });
      saveDb(db);
      return created;
    });
    res.status(201).json({ service });
  });

  app.delete('/api/admin/services/:id', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
    const serviceId = sanitizeText(req.params.id, 40);
    const ok = await withStoreLock((db) => {
      const idx = db.services.findIndex((s) => s.serviceId === serviceId);
      if (idx === -1) return false;
      db.services.splice(idx, 1);
      saveDb(db);
      return true;
    });
    if (!ok) {
      res.status(404).json({ error: 'Service not found.' });
      return;
    }
    res.json({ ok: true });
  });

  // Admin: Enquiries & Feedback
  app.patch('/api/admin/enquiries/:id', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
    const enquiryId = sanitizeText(req.params.id, 40);
    const status = sanitizeText(req.body?.status, 30) as EnquiryStatus;
    const adminNotes = req.body?.adminNotes !== undefined ? sanitizeText(req.body.adminNotes, 600) : undefined;
    if (status && !VALID_ENQUIRY_STATUSES.includes(status)) {
      res.status(400).json({ error: 'Invalid enquiry status.' });
      return;
    }
    const updated = await withStoreLock((db) => {
      const item = db.contactEnquiries.find((e) => e.enquiryId === enquiryId);
      if (!item) return null;
      if (status) item.status = status;
      if (adminNotes !== undefined) item.adminNotes = adminNotes;
      saveDb(db);
      return item;
    });
    if (!updated) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    res.json({ enquiry: updated });
  });

  app.patch('/api/admin/feedback/:id', requireAuth, requireRole('admin'), async (req, res) => {
    const feedbackId = sanitizeText(req.params.id, 40);
    const updated = await withStoreLock((db) => {
      const item = db.feedback.find((f) => f.feedbackId === feedbackId);
      if (!item) return null;
      if (req.body?.isPublished !== undefined) item.isPublished = Boolean(req.body.isPublished);
      saveDb(db);
      return item;
    });
    if (!updated) {
      res.status(404).json({ error: 'Feedback entry not found.' });
      return;
    }
    res.json({ feedback: updated });
  });

  // Admin: Website Content & Hospital Settings
  app.patch('/api/admin/settings', requireAuth, requireRole('admin'), async (req: AuthedRequest, res) => {
    const updated = await withStoreLock((db) => {
      const s = db.hospitalSettings;
      const fields: Array<keyof typeof s> = [
        'hospitalName',
        'legalName',
        'tagline',
        'heroHeadline',
        'heroSubheadline',
        'aboutSummary',
        'mission',
        'vision',
        'emergencyPhone',
        'helplinePhone',
        'whatsappNumber',
        'email',
        'address',
        'city',
        'opdHours',
        'emergencyHours',
        'visitingHours',
        'pharmacyHours',
        'accreditationNote',
      ];
      for (const field of fields) {
        if (typeof req.body?.[field] === 'string') {
          const val = sanitizeText(req.body[field], 800);
          if (val) {
            (s as unknown as Record<string, unknown>)[field] = val;
          }
        }
      }
      if (req.body?.mapLat !== undefined) s.mapLat = clampNumber(req.body.mapLat, -90, 90, s.mapLat);
      if (req.body?.mapLng !== undefined) s.mapLng = clampNumber(req.body.mapLng, -180, 180, s.mapLng);
      s.updatedAt = new Date().toISOString();
      appendAuditLog(db, {
        actorRole: 'admin',
        actorEmail: req.user!.email,
        action: 'SETTINGS_UPDATED',
        entityType: 'Hospital_Settings',
        entityId: 'GLOBAL',
        details: 'Updated hospital website content and contact details.',
      });
      saveDb(db);
      syncMutationToGas('updateSettings', s as unknown as Record<string, unknown>);
      return s;
    });
    res.json({ settings: updated });
  });

  // Admin: Test optional Google Apps Script connection
  app.post('/api/admin/test-gas', requireAuth, requireRole('admin'), async (_req, res) => {
    if (!isGasConfigured()) {
      res.status(400).json({
        error: 'GOOGLE_APPS_SCRIPT_URL is not set on the server. Add it in Settings > Secrets after deploying google-apps-script/Code.gs.',
      });
      return;
    }
    const ping = await forwardToGas('ping', {});
    if (!ping.ok) {
      res.status(502).json({ error: ping.error });
      return;
    }
    res.json({ ok: true, data: ping.data });
  });

  // ---------------------------------------------------------------------------
  // AI ENDPOINTS (Gemini Interactions API — Server-Side Only)
  // ---------------------------------------------------------------------------
  app.post('/api/ai/chat', async (req, res) => {
    const message = sanitizeText(req.body?.message, 1500);
    const language = req.body?.language === 'hi' ? 'hi' : 'en';
    const rawHistory = Array.isArray(req.body?.history) ? req.body.history : [];
    const history: ChatTurn[] = rawHistory
      .filter((t: unknown): t is { role: 'user' | 'assistant'; text: string } => {
        if (!t || typeof t !== 'object') return false;
        const obj = t as Record<string, unknown>;
        return (obj.role === 'user' || obj.role === 'assistant') && typeof obj.text === 'string';
      })
      .map((t: { role: 'user' | 'assistant'; text: string }) => ({ role: t.role, text: sanitizeText(t.text, 1200) }));

    if (!message) {
      res.status(400).json({ error: 'Please enter a message.' });
      return;
    }

    const db = readDb();
    const isEmergencyKeyword = detectEmergencyKeywords(message);

    try {
      const reply = await runHealthcareChat({
        message,
        history,
        language,
        settings: db.hospitalSettings,
        departments: db.departments.filter((d) => d.isActive),
        doctors: db.doctors.filter((d) => d.isActive).map((d) => toPublicDoctor(d, false)),
      });
      res.json(reply);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({
        error: formatted.message,
        isEmergency: isEmergencyKeyword,
        emergencyPhone: db.hospitalSettings.emergencyPhone,
      });
    }
  });

  app.post('/api/ai/faq', async (req, res) => {
    const question = sanitizeText(req.body?.question, 600);
    if (!question) {
      res.status(400).json({ error: 'Please enter your question.' });
      return;
    }
    const db = readDb();
    try {
      const result = await runFaqAnswer({
        question,
        settings: db.hospitalSettings,
        departments: db.departments.filter((d) => d.isActive),
      });
      res.json(result);
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/admin/categorize-enquiry/:id', requireAuth, requireRole('admin'), async (req, res) => {
    const enquiryId = sanitizeText(req.params.id, 40);
    const db = readDb();
    const enquiry = db.contactEnquiries.find((e) => e.enquiryId === enquiryId);
    if (!enquiry) {
      res.status(404).json({ error: 'Enquiry not found.' });
      return;
    }
    try {
      const analysis = await categorizeEnquiryWithAi(
        enquiry,
        db.departments.map((d) => d.name),
      );
      const updated = await withStoreLock((store) => {
        const target = store.contactEnquiries.find((e) => e.enquiryId === enquiryId);
        if (!target) return null;
        target.aiCategory = sanitizeText(analysis.category, 60);
        target.aiUrgency = (['Low', 'Medium', 'High'].includes(analysis.urgency) ? analysis.urgency : 'Medium') as 'Low' | 'Medium' | 'High';
        target.aiSuggestedDepartment = sanitizeText(analysis.suggestedDepartment, 80);
        target.aiSummary = sanitizeText(analysis.summary, 300);
        saveDb(store);
        return target;
      });
      res.json({ enquiry: updated });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/admin/analyze-feedback', requireAuth, requireRole('admin'), async (_req, res) => {
    const db = readDb();
    if (db.feedback.length === 0) {
      res.status(400).json({ error: 'No patient feedback entries available to analyze.' });
      return;
    }
    try {
      const analysis = await analyzeFeedbackWithAi(db.feedback);
      await withStoreLock((store) => {
        for (const item of analysis.items || []) {
          const target = store.feedback.find((f) => f.feedbackId === item.feedbackId);
          if (target && ['Positive', 'Neutral', 'Needs Attention'].includes(item.sentiment)) {
            target.aiSentiment = item.sentiment;
          }
        }
        saveDb(store);
      });
      res.json({ analysis });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  app.post('/api/ai/admin/report-summary', requireAuth, requireRole('admin'), async (_req, res) => {
    const db = readDb();
    const stats = computeAdminStats(db);
    const enquiryCategories: Record<string, number> = {};
    for (const e of db.contactEnquiries) {
      const cat = e.aiCategory || 'Uncategorized';
      enquiryCategories[cat] = (enquiryCategories[cat] || 0) + 1;
    }
    try {
      const summary = await generateAdminReportSummary(stats, enquiryCategories);
      res.json({ summary });
    } catch (err) {
      const formatted = formatGeminiError(err);
      res.status(formatted.status).json({ error: formatted.message });
    }
  });

  // Unknown API route guard
  app.use('/api', (_req, res) => {
    res.status(404).json({ error: 'API endpoint not found.' });
  });

  // ---------------------------------------------------------------------------
  // VITE MIDDLEWARE (DEV) OR STATIC DIST (PROD)
  // ---------------------------------------------------------------------------
  const isProd = process.env.NODE_ENV === 'production';
  const distDir = path.resolve(process.cwd(), 'dist');

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else if (fs.existsSync(distDir)) {
    app.use(express.static(distDir, { index: false }));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  return app;
}

const PORT = Number(process.env.PORT || 3000);
createApp()
  .then((app) => {
    app.listen(PORT, '0.0.0.0', () => {
      console.log(`Niramaya Hospital server running on http://0.0.0.0:${PORT}`);
    });
  })
  .catch((err) => {
    console.error('Failed to start server:', err);
    process.exit(1);
  });
