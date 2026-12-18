import type {
  AdminStats,
  Appointment,
  AppointmentStatus,
  AuditLog,
  ContactEnquiry,
  Department,
  Doctor,
  EnquiryStatus,
  HospitalService,
  HospitalSettings,
  MedicalReport,
  NewsletterSubscriber,
  NotificationItem,
  Patient,
  PatientFeedback,
  Prescription,
  PublicCatalog,
  SessionUser,
  UserRole,
} from '../types/hospital';

export class ApiError extends Error {
  status: number;
  payload: Record<string, unknown>;

  constructor(message: string, status: number, payload: Record<string, unknown> = {}) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.payload = payload;
  }
}

async function request<T>(
  url: string,
  options: {
    method?: string;
    body?: unknown;
    token?: string | null;
  } = {},
): Promise<T> {
  const headers: Record<string, string> = {};
  if (options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  if (options.token) {
    headers.Authorization = `Bearer ${options.token}`;
  }

  const response = await fetch(url, {
    method: options.method || 'GET',
    headers,
    body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });

  if (response.status === 429) {
    const errPayload = (await response.json().catch(() => ({}))) as Record<string, unknown>;
    if ((errPayload.error as { status?: string } | undefined)?.status === 'RESOURCE_EXHAUSTED') {
      window.dispatchEvent(new CustomEvent('gmp-quota-exceeded'));
    }
    throw new ApiError(String(errPayload.error || 'Too many requests. Please wait a moment.'), 429, errPayload);
  }

  const data = (await response.json().catch(() => ({}))) as Record<string, unknown>;
  if (!response.ok) {
    throw new ApiError(String(data.error || `Request failed (${response.status}).`), response.status, data);
  }
  return data as T;
}

export interface SlotAvailabilityResponse {
  doctorId: string;
  date: string;
  weekday: string;
  isDayAvailable: boolean;
  availableDays: string[];
  allSlots: string[];
  bookedSlots: string[];
}

export interface SetupStatusResponse {
  adminClaimRequired: boolean;
  adminConfiguredViaEnv: boolean;
  activatedDoctorCount: number;
  dataSource: 'google_sheets' | 'local_demo';
}

export interface PatientDashboardResponse {
  profile: Patient;
  appointments: Appointment[];
  reports: MedicalReport[];
  prescriptions: Prescription[];
  notifications: NotificationItem[];
}

export interface DoctorDashboardResponse {
  doctor: Doctor;
  appointments: Appointment[];
  reports: MedicalReport[];
  prescriptions: Prescription[];
  notifications: NotificationItem[];
}

export interface AdminOverviewResponse {
  stats: AdminStats;
  doctors: Doctor[];
  departments: Department[];
  appointments: Appointment[];
  patients: Patient[];
  services: HospitalService[];
  enquiries: ContactEnquiry[];
  feedback: PatientFeedback[];
  newsletter: NewsletterSubscriber[];
  settings: HospitalSettings;
  auditLogs: AuditLog[];
  dataSource: 'google_sheets' | 'local_demo';
}

export const api = {
  getCatalog: () => request<PublicCatalog>('/api/public/catalog'),

  getSlots: (doctorId: string, date: string) =>
    request<SlotAvailabilityResponse>(
      `/api/public/slots?doctorId=${encodeURIComponent(doctorId)}&date=${encodeURIComponent(date)}`,
    ),

  bookAppointment: (
    payload: {
      patientName: string;
      age: number;
      gender: string;
      phone: string;
      email: string;
      departmentId: string;
      doctorId: string;
      appointmentDate: string;
      timeSlot: string;
      reason: string;
      consentAccepted: boolean;
    },
    token?: string | null,
  ) =>
    request<{ appointment: Appointment; consultationFee: number }>('/api/public/appointments', {
      method: 'POST',
      body: payload,
      token,
    }),

  submitEnquiry: (payload: {
    fullName: string;
    email: string;
    phone: string;
    subject: string;
    message: string;
  }) => request<{ enquiryId: string; message: string }>('/api/public/enquiries', { method: 'POST', body: payload }),

  submitFeedback: (payload: {
    patientName: string;
    departmentName: string;
    rating: number;
    comment: string;
  }) => request<{ feedbackId: string; message: string }>('/api/public/feedback', { method: 'POST', body: payload }),

  subscribeNewsletter: (email: string) =>
    request<{ message: string }>('/api/public/newsletter', { method: 'POST', body: { email } }),

  // Auth
  getSetupStatus: () => request<SetupStatusResponse>('/api/auth/setup-status'),

  claimAdmin: (payload: { fullName: string; email: string; password: string }) =>
    request<{ token: string; user: SessionUser }>('/api/auth/claim-admin', { method: 'POST', body: payload }),

  registerPatient: (payload: {
    fullName: string;
    email: string;
    phone: string;
    age: number;
    gender: string;
    password: string;
    bloodGroup?: string;
    consentAccepted: boolean;
  }) => request<{ token: string; user: SessionUser; patient: Patient }>('/api/auth/register', { method: 'POST', body: payload }),

  login: (payload: { role: UserRole; email: string; password: string }) =>
    request<{ token: string; user: SessionUser }>('/api/auth/login', { method: 'POST', body: payload }),

  logout: (token: string) => request<{ ok: boolean }>('/api/auth/logout', { method: 'POST', token }),

  markNotificationsRead: (token: string) =>
    request<{ ok: boolean }>('/api/notifications/read-all', { method: 'PATCH', token }),

  // Patient
  getPatientDashboard: (token: string) => request<PatientDashboardResponse>('/api/patient/dashboard', { token }),

  updatePatientProfile: (token: string, payload: Partial<Patient>) =>
    request<{ profile: Patient }>('/api/patient/profile', { method: 'PATCH', body: payload, token }),

  cancelPatientAppointment: (token: string, appointmentId: string) =>
    request<{ appointment: Appointment }>(`/api/patient/appointments/${encodeURIComponent(appointmentId)}/cancel`, {
      method: 'PATCH',
      token,
    }),

  // Doctor
  getDoctorDashboard: (token: string) => request<DoctorDashboardResponse>('/api/doctor/dashboard', { token }),

  updateDoctorAppointment: (
    token: string,
    appointmentId: string,
    payload: { status?: AppointmentStatus; consultationNotes?: string; followUpDate?: string },
  ) =>
    request<{ appointment: Appointment }>(`/api/doctor/appointments/${encodeURIComponent(appointmentId)}`, {
      method: 'PATCH',
      body: payload,
      token,
    }),

  createMedicalReport: (
    token: string,
    payload: {
      appointmentId: string;
      title: string;
      category: string;
      reportDate: string;
      summary: string;
      fileUrl: string;
    },
  ) => request<{ report: MedicalReport }>('/api/doctor/reports', { method: 'POST', body: payload, token }),

  createPrescription: (
    token: string,
    payload: {
      appointmentId: string;
      diagnosisSummary: string;
      medications: string;
      dosageInstructions: string;
      advice: string;
      followUpDate: string;
    },
  ) => request<{ prescription: Prescription }>('/api/doctor/prescriptions', { method: 'POST', body: payload, token }),

  updateDoctorAvailability: (token: string, payload: { availableDays: string[]; timeSlots: string[] }) =>
    request<{ doctor: Doctor }>('/api/doctor/availability', { method: 'PATCH', body: payload, token }),

  // Admin
  getAdminOverview: (token: string) => request<AdminOverviewResponse>('/api/admin/overview', { token }),

  createDoctor: (token: string, payload: Record<string, unknown>) =>
    request<{ doctor: Doctor }>('/api/admin/doctors', { method: 'POST', body: payload, token }),

  updateDoctor: (token: string, doctorId: string, payload: Record<string, unknown>) =>
    request<{ doctor: Doctor }>(`/api/admin/doctors/${encodeURIComponent(doctorId)}`, {
      method: 'PATCH',
      body: payload,
      token,
    }),

  deleteDoctor: (token: string, doctorId: string) =>
    request<{ ok: boolean }>(`/api/admin/doctors/${encodeURIComponent(doctorId)}`, { method: 'DELETE', token }),

  createDepartment: (token: string, payload: Record<string, unknown>) =>
    request<{ department: Department }>('/api/admin/departments', { method: 'POST', body: payload, token }),

  updateDepartment: (token: string, departmentId: string, payload: Record<string, unknown>) =>
    request<{ department: Department }>(`/api/admin/departments/${encodeURIComponent(departmentId)}`, {
      method: 'PATCH',
      body: payload,
      token,
    }),

  deleteDepartment: (token: string, departmentId: string) =>
    request<{ ok: boolean }>(`/api/admin/departments/${encodeURIComponent(departmentId)}`, { method: 'DELETE', token }),

  updateAdminAppointmentStatus: (token: string, appointmentId: string, status: AppointmentStatus) =>
    request<{ appointment: Appointment }>(`/api/admin/appointments/${encodeURIComponent(appointmentId)}`, {
      method: 'PATCH',
      body: { status },
      token,
    }),

  createService: (token: string, payload: { title: string; category: string; description: string; availability: string }) =>
    request<{ service: HospitalService }>('/api/admin/services', { method: 'POST', body: payload, token }),

  deleteService: (token: string, serviceId: string) =>
    request<{ ok: boolean }>(`/api/admin/services/${encodeURIComponent(serviceId)}`, { method: 'DELETE', token }),

  updateEnquiry: (token: string, enquiryId: string, payload: { status?: EnquiryStatus; adminNotes?: string }) =>
    request<{ enquiry: ContactEnquiry }>(`/api/admin/enquiries/${encodeURIComponent(enquiryId)}`, {
      method: 'PATCH',
      body: payload,
      token,
    }),

  updateFeedback: (token: string, feedbackId: string, payload: { isPublished: boolean }) =>
    request<{ feedback: PatientFeedback }>(`/api/admin/feedback/${encodeURIComponent(feedbackId)}`, {
      method: 'PATCH',
      body: payload,
      token,
    }),

  updateSettings: (token: string, payload: Partial<HospitalSettings>) =>
    request<{ settings: HospitalSettings }>('/api/admin/settings', { method: 'PATCH', body: payload, token }),

  testGasConnection: (token: string) => request<{ ok: boolean; data: unknown }>('/api/admin/test-gas', { method: 'POST', token }),

  // AI
  aiChat: (payload: {
    message: string;
    language: 'en' | 'hi';
    history: Array<{ role: 'user' | 'assistant'; text: string }>;
  }) =>
    request<{
      reply: string;
      suggestedDepartment: string;
      isEmergency: boolean;
      emergencyNote: string;
      offerBooking: boolean;
    }>('/api/ai/chat', { method: 'POST', body: payload }),

  aiFaq: (question: string) =>
    request<{ answer: string; suggestedDepartment: string }>('/api/ai/faq', { method: 'POST', body: { question } }),

  aiCategorizeEnquiry: (token: string, enquiryId: string) =>
    request<{ enquiry: ContactEnquiry }>(`/api/ai/admin/categorize-enquiry/${encodeURIComponent(enquiryId)}`, {
      method: 'POST',
      token,
    }),

  aiAnalyzeFeedback: (token: string) =>
    request<{
      analysis: {
        overallSentiment: string;
        summary: string;
        strengths: string[];
        improvements: string[];
      };
    }>('/api/ai/admin/analyze-feedback', { method: 'POST', token }),

  aiReportSummary: (token: string) =>
    request<{
      summary: {
        headline: string;
        overview: string;
        highlights: string[];
        recommendations: string[];
      };
    }>('/api/ai/admin/report-summary', { method: 'POST', token }),
};
