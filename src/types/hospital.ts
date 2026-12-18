export type UserRole = 'patient' | 'doctor' | 'admin';

export type AppointmentStatus = 'Pending' | 'Confirmed' | 'Completed' | 'Cancelled';

export type EnquiryStatus = 'New' | 'In Review' | 'Resolved';

export type UrgencyLevel = 'Low' | 'Medium' | 'High';

export interface Department {
  departmentId: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  services: string[];
  floorLocation: string;
  extension: string;
  headDoctorName: string;
  photoUrl: string;
  iconName: string;
  accentTone: 'blue' | 'sage' | 'slate';
  isActive: boolean;
  createdAt: string;
}

export interface Doctor {
  doctorId: string;
  fullName: string;
  email: string;
  phone: string;
  departmentId: string;
  departmentName: string;
  specialization: string;
  qualifications: string;
  experienceYears: number;
  consultationFee: number;
  languages: string[];
  availableDays: string[];
  timeSlots: string[];
  bio: string;
  photoUrl: string;
  isFeatured: boolean;
  isActive: boolean;
  hasPortalPassword?: boolean;
  createdAt: string;
}

export interface DoctorRecord extends Doctor {
  passwordHash: string;
}

export interface DoctorAvailability {
  availabilityId: string;
  doctorId: string;
  dayOfWeek: string;
  startTime: string;
  endTime: string;
  slotDurationMinutes: number;
  slots: string[];
  isAvailable: boolean;
  updatedAt: string;
}

export interface Patient {
  patientId: string;
  fullName: string;
  age: number;
  gender: string;
  phone: string;
  email: string;
  bloodGroup: string;
  address: string;
  emergencyContact: string;
  allergies: string;
  consentAccepted: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface PatientRecord extends Patient {
  passwordHash: string;
}

export interface Appointment {
  appointmentId: string;
  patientId: string;
  patientName: string;
  age: number;
  gender: string;
  phone: string;
  email: string;
  departmentId: string;
  departmentName: string;
  doctorId: string;
  doctorName: string;
  appointmentDate: string;
  timeSlot: string;
  reason: string;
  status: AppointmentStatus;
  consultationNotes: string;
  followUpDate: string;
  createdAt: string;
  updatedAt: string;
}

export interface MedicalReport {
  reportId: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  appointmentId: string;
  title: string;
  category: string;
  reportDate: string;
  summary: string;
  fileUrl: string;
  uploadedAt: string;
}

export interface Prescription {
  prescriptionId: string;
  patientId: string;
  patientName: string;
  doctorId: string;
  doctorName: string;
  appointmentId: string;
  diagnosisSummary: string;
  medications: string;
  dosageInstructions: string;
  advice: string;
  followUpDate: string;
  prescribedDate: string;
}

export interface ContactEnquiry {
  enquiryId: string;
  fullName: string;
  email: string;
  phone: string;
  subject: string;
  message: string;
  status: EnquiryStatus;
  aiCategory: string;
  aiUrgency: UrgencyLevel | '';
  aiSummary: string;
  aiSuggestedDepartment: string;
  adminNotes: string;
  createdAt: string;
}

export interface PatientFeedback {
  feedbackId: string;
  patientName: string;
  departmentName: string;
  rating: number;
  comment: string;
  aiSentiment: 'Positive' | 'Neutral' | 'Needs Attention' | '';
  isPublished: boolean;
  createdAt: string;
}

export interface NewsletterSubscriber {
  subscriberId: string;
  email: string;
  subscribedAt: string;
}

export interface NotificationItem {
  notificationId: string;
  userId: string;
  userRole: UserRole;
  title: string;
  message: string;
  isRead: boolean;
  createdAt: string;
}

export interface AdminUserRecord {
  adminId: string;
  fullName: string;
  email: string;
  role: 'admin';
  passwordHash: string;
  createdAt: string;
}

export interface HospitalService {
  serviceId: string;
  title: string;
  category: string;
  description: string;
  availability: string;
  isActive: boolean;
}

export interface BlogArticle {
  articleId: string;
  title: string;
  category: string;
  authorName: string;
  authorRole: string;
  publishedDate: string;
  readTime: string;
  excerpt: string;
  content: string[];
}

export interface HospitalSettings {
  hospitalName: string;
  legalName: string;
  tagline: string;
  heroHeadline: string;
  heroSubheadline: string;
  aboutSummary: string;
  mission: string;
  vision: string;
  emergencyPhone: string;
  helplinePhone: string;
  whatsappNumber: string;
  email: string;
  address: string;
  city: string;
  mapLat: number;
  mapLng: number;
  opdHours: string;
  emergencyHours: string;
  visitingHours: string;
  pharmacyHours: string;
  accreditationNote: string;
  establishedYear: string;
  updatedAt: string;
}

export interface AuditLog {
  logId: string;
  timestamp: string;
  actorRole: UserRole | 'public' | 'system';
  actorEmail: string;
  action: string;
  entityType: string;
  entityId: string;
  details: string;
}

export interface SessionUser {
  id: string;
  role: UserRole;
  fullName: string;
  email: string;
  patientId?: string;
  doctorId?: string;
  adminId?: string;
  departmentName?: string;
}

export interface PublicCatalog {
  settings: HospitalSettings;
  departments: Department[];
  doctors: Doctor[];
  services: HospitalService[];
  articles: BlogArticle[];
  testimonials: PatientFeedback[];
  dataSource: 'google_sheets' | 'local_demo';
}

export interface AdminStats {
  totalPatients: number;
  totalDoctors: number;
  totalDepartments: number;
  totalAppointments: number;
  todayAppointments: number;
  pendingAppointments: number;
  confirmedAppointments: number;
  completedAppointments: number;
  cancelledAppointments: number;
  openEnquiries: number;
  newsletterCount: number;
  feedbackCount: number;
  byDepartment: Array<{ departmentName: string; count: number }>;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  suggestedDepartment?: string;
  isEmergency?: boolean;
  emergencyNote?: string;
  offerBooking?: boolean;
  timestamp: string;
}
