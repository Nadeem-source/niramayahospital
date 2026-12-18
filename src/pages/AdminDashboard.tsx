import {
  Activity,
  BriefcaseMedical,
  Building2,
  Calendar,
  Download,
  ExternalLink,
  LayoutDashboard,
  LogOut,
  Mail,
  MessageSquare,
  Pencil,
  Plus,
  RefreshCw,
  Search,
  Settings,
  ShieldCheck,
  Sparkles,
  Stethoscope,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useCallback, useEffect, useMemo, useState, type FormEvent } from 'react';
import { HOSPITAL_IMAGES } from '../assets/images';
import { PageMeta } from '../components/PageMeta';
import { useAuth } from '../context/AuthContext';
import { useHospital } from '../context/HospitalContext';
import { useRouter } from '../hooks/useRouter';
import { api, type AdminOverviewResponse } from '../services/api';
import {
  APPOINTMENT_STATUS_TEXT_CLASS,
  BTN_PRIMARY,
  BTN_SECONDARY,
  ENQUIRY_STATUS_TEXT_CLASS,
  INPUT_CLASS,
  LABEL_CLASS,
  SENTIMENT_TEXT_CLASS,
  URGENCY_TEXT_CLASS,
} from '../styles/theme';
import type {
  AppointmentStatus,
  Department,
  Doctor,
  EnquiryStatus,
  HospitalSettings,
} from '../types/hospital';
import { downloadCsv } from '../utils/csv';
import { formatCurrency, formatDate, formatDateTime, formatDaysCompact, formatTimeSlot } from '../utils/format';
import { ALL_WEEKDAYS, STANDARD_TIME_SLOTS } from '../utils/validation';

type AdminTab =
  | 'overview'
  | 'appointments'
  | 'doctors'
  | 'departments'
  | 'patients'
  | 'services'
  | 'enquiries'
  | 'feedback'
  | 'settings'
  | 'audit';

const VERIFIED_DOCTOR_PHOTOS = [
  { label: 'Architectural Monogram (Default)', value: '' },
  { label: 'Verified Portrait — Cardiology (Male)', value: HOSPITAL_IMAGES.doctorCardiology },
  { label: 'Verified Portrait — Neurology (Male)', value: HOSPITAL_IMAGES.doctorNeurology },
  { label: 'Verified Portrait — Orthopedics (Male)', value: HOSPITAL_IMAGES.doctorOrthopedics },
];

const TAB_TITLES: Record<AdminTab, string> = {
  overview: 'Overview',
  appointments: 'Appointments',
  doctors: 'Doctors',
  departments: 'Departments',
  patients: 'Patients',
  services: 'Hospital Services',
  enquiries: 'Contact Enquiries',
  feedback: 'Patient Feedback',
  settings: 'Website & Settings',
  audit: 'Audit Logs',
};

interface DoctorFormState {
  doctorId: string | null;
  fullName: string;
  email: string;
  phone: string;
  departmentId: string;
  specialization: string;
  qualifications: string;
  experienceYears: string;
  consultationFee: string;
  bio: string;
  photoUrl: string;
  availableDays: string[];
  timeSlots: string[];
  isFeatured: boolean;
  isActive: boolean;
  portalPassword: string;
}

interface DepartmentFormState {
  departmentId: string | null;
  name: string;
  shortDescription: string;
  description: string;
  servicesText: string;
  floorLocation: string;
  extension: string;
  headDoctorName: string;
  isActive: boolean;
}

function emptyDoctorForm(defaultDeptId: string): DoctorFormState {
  return {
    doctorId: null,
    fullName: '',
    email: '',
    phone: '+91 11 4100 ',
    departmentId: defaultDeptId,
    specialization: '',
    qualifications: 'MBBS, MD',
    experienceYears: '8',
    consultationFee: '800',
    bio: '',
    photoUrl: '',
    availableDays: ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday'],
    timeSlots: ['09:30', '10:00', '10:30', '11:00', '15:00', '15:30', '16:00'],
    isFeatured: false,
    isActive: true,
    portalPassword: '',
  };
}

function emptyDepartmentForm(): DepartmentFormState {
  return {
    departmentId: null,
    name: '',
    shortDescription: '',
    description: '',
    servicesText: '',
    floorLocation: '',
    extension: '',
    headDoctorName: '',
    isActive: true,
  };
}

export function AdminDashboard() {
  const { user, token, logout } = useAuth();
  const { refreshCatalog } = useHospital();
  const { navigate } = useRouter();

  const [tab, setTab] = useState<AdminTab>('overview');
  const [data, setData] = useState<AdminOverviewResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  // Filters
  const [apptSearch, setApptSearch] = useState('');
  const [apptStatusFilter, setApptStatusFilter] = useState<string>('All');
  const [patientSearch, setPatientSearch] = useState('');
  const [doctorSearch, setDoctorSearch] = useState('');

  // Doctor modal/form
  const [doctorForm, setDoctorForm] = useState<DoctorFormState | null>(null);
  const [savingDoctor, setSavingDoctor] = useState(false);

  // Department form
  const [deptForm, setDeptForm] = useState<DepartmentFormState | null>(null);
  const [savingDept, setSavingDept] = useState(false);

  // Service form
  const [srvTitle, setSrvTitle] = useState('');
  const [srvCategory, setSrvCategory] = useState('Diagnostics');
  const [srvAvailability, setSrvAvailability] = useState('Mon–Sat, 08:00 – 20:00');
  const [srvDescription, setSrvDescription] = useState('');
  const [savingService, setSavingService] = useState(false);

  // Enquiry notes draft map
  const [enquiryNotes, setEnquiryNotes] = useState<Record<string, string>>({});
  const [categorizingId, setCategorizingId] = useState<string | null>(null);

  // AI states
  const [reportLoading, setReportLoading] = useState(false);
  const [reportSummary, setReportSummary] = useState<{
    headline: string;
    overview: string;
    highlights: string[];
    recommendations: string[];
  } | null>(null);
  const [sentimentLoading, setSentimentLoading] = useState(false);
  const [sentimentAnalysis, setSentimentAnalysis] = useState<{
    overallSentiment: string;
    summary: string;
    strengths: string[];
    improvements: string[];
  } | null>(null);

  // Settings form
  const [settingsDraft, setSettingsDraft] = useState<Partial<HospitalSettings>>({});
  const [savingSettings, setSavingSettings] = useState(false);
  const [testingGas, setTestingGas] = useState(false);

  // Inline delete confirmation IDs (never use window.confirm/alert)
  const [confirmDeleteDoctorId, setConfirmDeleteDoctorId] = useState<string | null>(null);
  const [confirmDeleteDeptId, setConfirmDeleteDeptId] = useState<string | null>(null);

  const loadOverview = useCallback(async () => {
    if (!token) return;
    try {
      setError(null);
      const res = await api.getAdminOverview(token);
      setData(res);
      setSettingsDraft(res.settings);
      const notesMap: Record<string, string> = {};
      for (const e of res.enquiries) {
        notesMap[e.enquiryId] = e.adminNotes || '';
      }
      setEnquiryNotes(notesMap);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load admin dashboard.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!user || user.role !== 'admin' || !token) {
      navigate('/portal', { role: 'admin' });
      return;
    }
    void loadOverview();
  }, [user, token, navigate, loadOverview]);

  const clearBanners = () => {
    setError(null);
    setNotice(null);
  };

  // Filtered datasets
  const filteredAppointments = useMemo(() => {
    if (!data) return [];
    const q = apptSearch.trim().toLowerCase();
    return data.appointments.filter((a) => {
      if (apptStatusFilter !== 'All' && a.status !== apptStatusFilter) return false;
      if (!q) return true;
      return (
        a.appointmentId.toLowerCase().includes(q) ||
        a.patientName.toLowerCase().includes(q) ||
        a.doctorName.toLowerCase().includes(q) ||
        a.departmentName.toLowerCase().includes(q) ||
        a.phone.toLowerCase().includes(q)
      );
    });
  }, [data, apptSearch, apptStatusFilter]);

  const filteredPatients = useMemo(() => {
    if (!data) return [];
    const q = patientSearch.trim().toLowerCase();
    if (!q) return data.patients;
    return data.patients.filter(
      (p) =>
        p.patientId.toLowerCase().includes(q) ||
        p.fullName.toLowerCase().includes(q) ||
        p.email.toLowerCase().includes(q) ||
        p.phone.toLowerCase().includes(q),
    );
  }, [data, patientSearch]);

  const filteredDoctors = useMemo(() => {
    if (!data) return [];
    const q = doctorSearch.trim().toLowerCase();
    if (!q) return data.doctors;
    return data.doctors.filter(
      (d) =>
        d.fullName.toLowerCase().includes(q) ||
        d.departmentName.toLowerCase().includes(q) ||
        d.specialization.toLowerCase().includes(q) ||
        d.email.toLowerCase().includes(q),
    );
  }, [data, doctorSearch]);

  // CSV Exports
  const exportAppointmentsCsv = () => {
    if (!data) return;
    downloadCsv(
      'niramaya-appointments.csv',
      ['Appointment ID', 'Date', 'Time', 'Patient', 'Age', 'Gender', 'Phone', 'Email', 'Department', 'Doctor', 'Status', 'Reason'],
      data.appointments.map((a) => [
        a.appointmentId,
        a.appointmentDate,
        a.timeSlot,
        a.patientName,
        a.age,
        a.gender,
        a.phone,
        a.email,
        a.departmentName,
        a.doctorName,
        a.status,
        a.reason,
      ]),
    );
  };

  const exportPatientsCsv = () => {
    if (!data) return;
    downloadCsv(
      'niramaya-patients.csv',
      ['Patient ID', 'Full Name', 'Age', 'Gender', 'Phone', 'Email', 'Blood Group', 'Emergency Contact', 'Created At'],
      data.patients.map((p) => [
        p.patientId,
        p.fullName,
        p.age,
        p.gender,
        p.phone,
        p.email,
        p.bloodGroup,
        p.emergencyContact,
        p.createdAt,
      ]),
    );
  };

  const exportDoctorsCsv = () => {
    if (!data) return;
    downloadCsv(
      'niramaya-doctors.csv',
      ['Doctor ID', 'Full Name', 'Department', 'Specialization', 'Qualifications', 'Experience (Yrs)', 'Fee (INR)', 'Email', 'Phone', 'Available Days', 'Active'],
      data.doctors.map((d) => [
        d.doctorId,
        d.fullName,
        d.departmentName,
        d.specialization,
        d.qualifications,
        d.experienceYears,
        d.consultationFee,
        d.email,
        d.phone,
        d.availableDays.join('; '),
        d.isActive ? 'Yes' : 'No',
      ]),
    );
  };

  const exportEnquiriesCsv = () => {
    if (!data) return;
    downloadCsv(
      'niramaya-enquiries.csv',
      ['Enquiry ID', 'Date', 'Name', 'Email', 'Phone', 'Subject', 'Status', 'AI Category', 'AI Urgency', 'Suggested Dept', 'Message'],
      data.enquiries.map((e) => [
        e.enquiryId,
        e.createdAt,
        e.fullName,
        e.email,
        e.phone,
        e.subject,
        e.status,
        e.aiCategory,
        e.aiUrgency,
        e.aiSuggestedDepartment,
        e.message,
      ]),
    );
  };

  // Actions
  const handleStatusChange = async (appointmentId: string, status: AppointmentStatus) => {
    if (!token) return;
    clearBanners();
    try {
      await api.updateAdminAppointmentStatus(token, appointmentId, status);
      setNotice(`Appointment ${appointmentId} marked as ${status}.`);
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update appointment status.');
    }
  };

  const openEditDoctor = (doc: Doctor) => {
    clearBanners();
    setDoctorForm({
      doctorId: doc.doctorId,
      fullName: doc.fullName,
      email: doc.email,
      phone: doc.phone,
      departmentId: doc.departmentId,
      specialization: doc.specialization,
      qualifications: doc.qualifications,
      experienceYears: String(doc.experienceYears),
      consultationFee: String(doc.consultationFee),
      bio: doc.bio,
      photoUrl: doc.photoUrl || '',
      availableDays: [...doc.availableDays],
      timeSlots: [...doc.timeSlots],
      isFeatured: doc.isFeatured,
      isActive: doc.isActive,
      portalPassword: '',
    });
  };

  const handleSaveDoctor = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !doctorForm) return;
    clearBanners();
    setSavingDoctor(true);
    try {
      const payload: Record<string, unknown> = {
        fullName: doctorForm.fullName.trim(),
        email: doctorForm.email.trim(),
        phone: doctorForm.phone.trim(),
        departmentId: doctorForm.departmentId,
        specialization: doctorForm.specialization.trim(),
        qualifications: doctorForm.qualifications.trim(),
        experienceYears: Number(doctorForm.experienceYears) || 0,
        consultationFee: Number(doctorForm.consultationFee) || 0,
        bio: doctorForm.bio.trim(),
        photoUrl: doctorForm.photoUrl,
        availableDays: doctorForm.availableDays,
        timeSlots: doctorForm.timeSlots,
        isFeatured: doctorForm.isFeatured,
        isActive: doctorForm.isActive,
      };
      if (doctorForm.portalPassword.trim()) {
        payload.portalPassword = doctorForm.portalPassword;
      }

      if (doctorForm.doctorId) {
        await api.updateDoctor(token, doctorForm.doctorId, payload);
        setNotice(
          doctorForm.portalPassword.trim()
            ? `Updated ${doctorForm.fullName} and updated their portal password.`
            : `Updated ${doctorForm.fullName}.`,
        );
      } else {
        await api.createDoctor(token, payload);
        setNotice(`Added ${doctorForm.fullName} to the medical directory.`);
      }
      setDoctorForm(null);
      await Promise.all([loadOverview(), refreshCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save doctor record.');
    } finally {
      setSavingDoctor(false);
    }
  };

  const handleDeleteDoctor = async (doctorId: string) => {
    if (!token) return;
    clearBanners();
    try {
      await api.deleteDoctor(token, doctorId);
      setConfirmDeleteDoctorId(null);
      setNotice('Doctor removed from directory.');
      await Promise.all([loadOverview(), refreshCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove doctor.');
    }
  };

  const openEditDepartment = (dept: Department) => {
    clearBanners();
    setDeptForm({
      departmentId: dept.departmentId,
      name: dept.name,
      shortDescription: dept.shortDescription,
      description: dept.description,
      servicesText: dept.services.join(', '),
      floorLocation: dept.floorLocation,
      extension: dept.extension,
      headDoctorName: dept.headDoctorName,
      isActive: dept.isActive,
    });
  };

  const handleSaveDepartment = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !deptForm) return;
    clearBanners();
    setSavingDept(true);
    try {
      const payload = {
        name: deptForm.name.trim(),
        shortDescription: deptForm.shortDescription.trim(),
        description: deptForm.description.trim() || deptForm.shortDescription.trim(),
        services: deptForm.servicesText
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean),
        floorLocation: deptForm.floorLocation.trim(),
        extension: deptForm.extension.trim(),
        headDoctorName: deptForm.headDoctorName.trim(),
        isActive: deptForm.isActive,
      };
      if (deptForm.departmentId) {
        await api.updateDepartment(token, deptForm.departmentId, payload);
        setNotice(`Updated department: ${payload.name}.`);
      } else {
        await api.createDepartment(token, payload);
        setNotice(`Created department: ${payload.name}.`);
      }
      setDeptForm(null);
      await Promise.all([loadOverview(), refreshCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save department.');
    } finally {
      setSavingDept(false);
    }
  };

  const handleDeleteDepartment = async (departmentId: string) => {
    if (!token) return;
    clearBanners();
    try {
      await api.deleteDepartment(token, departmentId);
      setConfirmDeleteDeptId(null);
      setNotice('Department deleted.');
      await Promise.all([loadOverview(), refreshCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to delete department.');
      setConfirmDeleteDeptId(null);
    }
  };

  const handleCreateService = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    clearBanners();
    setSavingService(true);
    try {
      await api.createService(token, {
        title: srvTitle.trim(),
        category: srvCategory.trim(),
        availability: srvAvailability.trim(),
        description: srvDescription.trim(),
      });
      setSrvTitle('');
      setSrvDescription('');
      setNotice('Hospital service added.');
      await Promise.all([loadOverview(), refreshCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to add service.');
    } finally {
      setSavingService(false);
    }
  };

  const handleDeleteService = async (serviceId: string) => {
    if (!token) return;
    clearBanners();
    try {
      await api.deleteService(token, serviceId);
      setNotice('Hospital service removed.');
      await Promise.all([loadOverview(), refreshCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to remove service.');
    }
  };

  const handleUpdateEnquiry = async (enquiryId: string, status?: EnquiryStatus, saveNotes?: boolean) => {
    if (!token) return;
    clearBanners();
    try {
      await api.updateEnquiry(token, enquiryId, {
        ...(status ? { status } : {}),
        ...(saveNotes ? { adminNotes: enquiryNotes[enquiryId] || '' } : {}),
      });
      setNotice('Enquiry updated.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update enquiry.');
    }
  };

  const handleCategorizeEnquiry = async (enquiryId: string) => {
    if (!token) return;
    clearBanners();
    setCategorizingId(enquiryId);
    try {
      await api.aiCategorizeEnquiry(token, enquiryId);
      setNotice('AI categorized the enquiry (administrative triage only).');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to categorize enquiry.');
    } finally {
      setCategorizingId(null);
    }
  };

  const handleToggleFeedbackPublish = async (feedbackId: string, nextPublished: boolean) => {
    if (!token) return;
    clearBanners();
    try {
      await api.updateFeedback(token, feedbackId, { isPublished: nextPublished });
      setNotice(nextPublished ? 'Feedback published to the homepage.' : 'Feedback hidden from public pages.');
      await Promise.all([loadOverview(), refreshCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update feedback status.');
    }
  };

  const handleAnalyzeFeedback = async () => {
    if (!token) return;
    clearBanners();
    setSentimentLoading(true);
    try {
      const res = await api.aiAnalyzeFeedback(token);
      setSentimentAnalysis(res.analysis);
      setNotice('Feedback sentiment analysis completed.');
      await loadOverview();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to analyze feedback.');
    } finally {
      setSentimentLoading(false);
    }
  };

  const handleGenerateReport = async () => {
    if (!token) return;
    clearBanners();
    setReportLoading(true);
    try {
      const res = await api.aiReportSummary(token);
      setReportSummary(res.summary);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to generate AI operational summary.');
    } finally {
      setReportLoading(false);
    }
  };

  const handleSaveSettings = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    clearBanners();
    setSavingSettings(true);
    try {
      await api.updateSettings(token, {
        ...settingsDraft,
        mapLat: Number(settingsDraft.mapLat),
        mapLng: Number(settingsDraft.mapLng),
      });
      setNotice('Website content and hospital settings saved.');
      await Promise.all([loadOverview(), refreshCatalog()]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save settings.');
    } finally {
      setSavingSettings(false);
    }
  };

  const handleTestGas = async () => {
    if (!token) return;
    clearBanners();
    setTestingGas(true);
    try {
      const res = await api.testGasConnection(token);
      setNotice(`Google Sheets Apps Script responded cleanly: ${JSON.stringify(res.data || { ok: true })}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google Sheets sync test failed.');
    } finally {
      setTestingGas(false);
    }
  };

  const toggleDoctorList = (field: 'availableDays' | 'timeSlots', value: string) => {
    setDoctorForm((prev) => {
      if (!prev) return prev;
      const list = prev[field];
      const next = list.includes(value) ? list.filter((x) => x !== value) : [...list, value];
      return { ...prev, [field]: field === 'timeSlots' ? next.sort() : next };
    });
  };

  if (loading || !data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-sm text-ink-500">{error || 'Loading administrator workspace…'}</p>
      </div>
    );
  }

  const navItems: Array<{ id: AdminTab; label: string; icon: typeof LayoutDashboard; count?: number }> = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'appointments', label: 'Appointments', icon: Calendar, count: data.stats.totalAppointments },
    { id: 'doctors', label: 'Doctors', icon: Stethoscope, count: data.doctors.length },
    { id: 'departments', label: 'Departments', icon: Building2, count: data.departments.length },
    { id: 'patients', label: 'Patients', icon: Users, count: data.patients.length },
    { id: 'services', label: 'Services', icon: BriefcaseMedical, count: data.services.length },
    { id: 'enquiries', label: 'Enquiries', icon: Mail, count: data.stats.openEnquiries || undefined },
    { id: 'feedback', label: 'Feedback', icon: MessageSquare, count: data.feedback.length },
    { id: 'settings', label: 'Settings', icon: Settings },
    { id: 'audit', label: 'Audit Logs', icon: ShieldCheck },
  ];

  const maxDeptCount = Math.max(1, ...data.stats.byDepartment.map((d) => d.count));

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-surface-50">
      <PageMeta title="Admin Dashboard" description="Hospital administration, scheduling, doctors, departments, and operational analytics." />

      <div className="mx-auto grid max-w-7xl lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="border-b border-line-200 bg-white p-5 lg:col-span-3 lg:min-h-[calc(100vh-4rem)] lg:border-r lg:border-b-0">
          <div className="border-b border-line-200 pb-4">
            <p className="text-xs text-ink-500">Hospital Admin</p>
            <p className="mt-0.5 truncate font-display text-base font-bold text-ink-900">{user?.fullName || 'Administrator'}</p>
            <p className="truncate text-xs text-ink-500">{user?.email}</p>
          </div>

          <nav aria-label="Admin sections" className="mt-4 flex flex-wrap gap-1 lg:flex-col">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    clearBanners();
                    setDoctorForm(null);
                    setDeptForm(null);
                  }}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-sm font-medium transition-colors lg:w-full ${
                    active ? 'bg-clinical-50 text-clinical-700' : 'text-ink-600 hover:bg-surface-50 hover:text-ink-900'
                  }`}
                >
                  <span className="inline-flex min-w-0 items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="truncate whitespace-nowrap">{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span className="font-mono text-xs tabular-nums text-ink-500">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-6 space-y-2 border-t border-line-200 pt-4">
            <p className="text-xs text-ink-500">
              Data store:{' '}
              <span className="font-medium text-ink-700">
                {data.dataSource === 'google_sheets' ? 'Google Sheets' : 'Local Demo'}
              </span>
            </p>
            <button
              type="button"
              onClick={async () => {
                await logout();
                navigate('/');
              }}
              className="inline-flex items-center gap-2 text-sm font-medium text-ink-600 hover:text-red-700"
            >
              <LogOut className="h-4 w-4" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="p-5 sm:p-8 lg:col-span-9">
          <div className="flex flex-wrap items-end justify-between gap-4 border-b border-line-200 pb-5">
            <div>
              <p className="text-xs text-ink-500">Admin / {TAB_TITLES[tab]}</p>
              <h1 className="mt-1 font-display text-2xl font-bold text-ink-900">{TAB_TITLES[tab]}</h1>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {tab === 'doctors' && !doctorForm && (
                <button
                  type="button"
                  onClick={() => {
                    clearBanners();
                    setDoctorForm(emptyDoctorForm(data.departments[0]?.departmentId || ''));
                  }}
                  className={BTN_PRIMARY}
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Doctor</span>
                </button>
              )}
              {tab === 'departments' && !deptForm && (
                <button
                  type="button"
                  onClick={() => {
                    clearBanners();
                    setDeptForm(emptyDepartmentForm());
                  }}
                  className={BTN_PRIMARY}
                >
                  <Plus className="h-4 w-4" />
                  <span>Add Department</span>
                </button>
              )}
              {tab === 'appointments' && (
                <button type="button" onClick={exportAppointmentsCsv} className={BTN_SECONDARY}>
                  <Download className="h-4 w-4" />
                  <span>Export CSV</span>
                </button>
              )}
              {tab === 'patients' && (
                <button type="button" onClick={exportPatientsCsv} className={BTN_SECONDARY}>
                  <Download className="h-4 w-4" />
                  <span>Export CSV</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => void loadOverview()}
                aria-label="Refresh admin data"
                className={BTN_SECONDARY}
              >
                <RefreshCw className="h-4 w-4" />
                <span>Refresh</span>
              </button>
            </div>
          </div>

          {error && <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">{error}</div>}
          {notice && <div className="mt-5 rounded-lg border border-sage-200 bg-sage-50 p-3.5 text-sm text-sage-800">{notice}</div>}

          {/* OVERVIEW */}
          {tab === 'overview' && (
            <div className="mt-6 space-y-6">
              {/* Primary KPI Strip */}
              <div className="grid grid-cols-2 divide-y divide-line-200 rounded-xl border border-line-200 bg-white sm:grid-cols-4 sm:divide-x sm:divide-y-0">
                <div className="p-5">
                  <p className="text-xs text-ink-500">Total Patients</p>
                  <p className="mt-1.5 font-display text-3xl font-bold tabular-nums text-ink-900">{data.stats.totalPatients}</p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-ink-500">Active Doctors</p>
                  <p className="mt-1.5 font-display text-3xl font-bold tabular-nums text-ink-900">{data.stats.totalDoctors}</p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-ink-500">Total Appointments</p>
                  <p className="mt-1.5 font-display text-3xl font-bold tabular-nums text-ink-900">{data.stats.totalAppointments}</p>
                </div>
                <div className="p-5">
                  <p className="text-xs text-ink-500">Today’s Appointments</p>
                  <p className="mt-1.5 font-display text-3xl font-bold tabular-nums text-clinical-700">{data.stats.todayAppointments}</p>
                </div>
              </div>

              {/* Secondary KPI Strip */}
              <div className="grid grid-cols-2 divide-y divide-line-200 rounded-xl border border-line-200 bg-white sm:grid-cols-3 lg:grid-cols-6 lg:divide-x lg:divide-y-0">
                <div className="p-4">
                  <p className="text-xs text-ink-500">Pending</p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-amber-700">{data.stats.pendingAppointments}</p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-ink-500">Confirmed</p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-sage-700">{data.stats.confirmedAppointments}</p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-ink-500">Completed</p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-clinical-700">{data.stats.completedAppointments}</p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-ink-500">Cancelled</p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-red-700">{data.stats.cancelledAppointments}</p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-ink-500">Open Enquiries</p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink-900">{data.stats.openEnquiries}</p>
                </div>
                <div className="p-4">
                  <p className="text-xs text-ink-500">Newsletter</p>
                  <p className="mt-1 font-mono text-xl font-semibold tabular-nums text-ink-900">{data.stats.newsletterCount}</p>
                </div>
              </div>

              <div className="grid gap-6 xl:grid-cols-12">
                {/* Department Breakdown */}
                <section className="rounded-xl border border-line-200 bg-white p-5 xl:col-span-6">
                  <h2 className="font-display text-base font-semibold text-ink-900">Appointments by Department</h2>
                  <div className="mt-4 space-y-3">
                    {data.stats.byDepartment.length === 0 ? (
                      <p className="text-sm text-ink-500">No appointment records yet.</p>
                    ) : (
                      data.stats.byDepartment.map((row) => (
                        <div key={row.departmentName}>
                          <div className="flex items-center justify-between text-sm">
                            <span className="text-ink-700">{row.departmentName}</span>
                            <span className="font-mono text-xs tabular-nums text-ink-900">{row.count}</span>
                          </div>
                          <svg
                            viewBox="0 0 100 4"
                            preserveAspectRatio="none"
                            className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-surface-100"
                            aria-hidden="true"
                          >
                            <rect
                              x="0"
                              y="0"
                              height="4"
                              width={Math.max(8, Math.round((row.count / maxDeptCount) * 100))}
                              className="fill-clinical-600"
                            />
                          </svg>
                        </div>
                      ))
                    )}
                  </div>
                </section>

                {/* AI Operational Summary */}
                <section className="rounded-xl border border-line-200 bg-white p-5 xl:col-span-6">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div>
                      <h2 className="font-display text-base font-semibold text-ink-900">AI Operational Summary</h2>
                      <p className="mt-0.5 text-xs text-ink-500">
                        Generated strictly from aggregate metrics. Does not make clinical decisions.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleGenerateReport()}
                      disabled={reportLoading}
                      className={BTN_PRIMARY}
                    >
                      <Sparkles className="h-4 w-4" />
                      <span>{reportLoading ? 'Summarizing…' : 'Generate Summary'}</span>
                    </button>
                  </div>

                  {reportSummary ? (
                    <div className="mt-4 space-y-3 border-t border-line-200 pt-4 text-sm">
                      <p className="font-semibold text-ink-900">{reportSummary.headline}</p>
                      <p className="leading-relaxed text-ink-700">{reportSummary.overview}</p>
                      {reportSummary.highlights.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-ink-900">Key Highlights</p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-600">
                            {reportSummary.highlights.map((h) => (
                              <li key={h}>{h}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                      {reportSummary.recommendations.length > 0 && (
                        <div>
                          <p className="text-xs font-semibold text-ink-900">Operational Recommendations</p>
                          <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-600">
                            {reportSummary.recommendations.map((r) => (
                              <li key={r}>{r}</li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </div>
                  ) : (
                    <p className="mt-4 border-t border-line-200 pt-4 text-sm text-ink-500">
                      Click Generate Summary to review an executive briefing of current scheduling load, department demand, and pending enquiries.
                    </p>
                  )}
                </section>
              </div>

              {/* CSV Exports */}
              <section className="rounded-xl border border-line-200 bg-white p-5">
                <div className="flex flex-wrap items-center justify-between gap-4">
                  <div>
                    <h2 className="font-display text-base font-semibold text-ink-900">Export Reports (CSV)</h2>
                    <p className="mt-0.5 text-xs text-ink-500">
                      Exports are sanitized against spreadsheet formula injection and exclude password hashes.
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <button type="button" onClick={exportAppointmentsCsv} className={BTN_SECONDARY}>
                      <Download className="h-4 w-4" />
                      <span>Appointments</span>
                    </button>
                    <button type="button" onClick={exportPatientsCsv} className={BTN_SECONDARY}>
                      <Download className="h-4 w-4" />
                      <span>Patients</span>
                    </button>
                    <button type="button" onClick={exportDoctorsCsv} className={BTN_SECONDARY}>
                      <Download className="h-4 w-4" />
                      <span>Doctors</span>
                    </button>
                    <button type="button" onClick={exportEnquiriesCsv} className={BTN_SECONDARY}>
                      <Download className="h-4 w-4" />
                      <span>Enquiries</span>
                    </button>
                  </div>
                </div>
              </section>
            </div>
          )}

          {/* APPOINTMENTS */}
          {tab === 'appointments' && (
            <div className="mt-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="relative w-full sm:max-w-xs">
                  <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-500" />
                  <input
                    type="text"
                    value={apptSearch}
                    onChange={(e) => setApptSearch(e.target.value)}
                    placeholder="Search ID, patient, doctor…"
                    className={`${INPUT_CLASS} pl-9`}
                  />
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled'].map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setApptStatusFilter(s)}
                      className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                        apptStatusFilter === s ? 'bg-clinical-600 text-white' : 'border border-line-200 bg-white text-ink-700 hover:bg-surface-50'
                      }`}
                    >
                      {s}
                    </button>
                  ))}
                </div>
              </div>

              <div className="overflow-x-auto rounded-xl border border-line-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line-200 bg-surface-50 text-xs font-medium text-ink-600">
                    <tr>
                      <th className="px-4 py-3">Booking</th>
                      <th className="px-4 py-3">Patient</th>
                      <th className="px-4 py-3">Specialist</th>
                      <th className="px-4 py-3">Schedule</th>
                      <th className="px-4 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-200">
                    {filteredAppointments.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="px-4 py-10 text-center text-sm text-ink-500">
                          No appointments match your filter.
                        </td>
                      </tr>
                    ) : (
                      filteredAppointments.map((a) => (
                        <tr key={a.appointmentId} className="align-top">
                          <td className="px-4 py-3">
                            <p className="font-mono text-xs font-medium text-ink-900">{a.appointmentId}</p>
                            <p className="mt-0.5 line-clamp-2 max-w-[200px] text-xs text-ink-500">{a.reason}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-ink-900">{a.patientName}</p>
                            <p className="text-xs text-ink-500">{a.age} yrs · {a.gender} · {a.phone}</p>
                          </td>
                          <td className="px-4 py-3">
                            <p className="font-medium text-ink-900">{a.doctorName}</p>
                            <p className="text-xs text-ink-500">{a.departmentName}</p>
                          </td>
                          <td className="px-4 py-3 font-mono text-xs tabular-nums text-ink-700 whitespace-nowrap">
                            {formatDate(a.appointmentDate)}<br />{formatTimeSlot(a.timeSlot)}
                          </td>
                          <td className="px-4 py-3">
                            <label htmlFor={`status-${a.appointmentId}`} className="sr-only">Status</label>
                            <select
                              id={`status-${a.appointmentId}`}
                              value={a.status}
                              onChange={(e) => void handleStatusChange(a.appointmentId, e.target.value as AppointmentStatus)}
                              className={`rounded-lg border border-line-200 bg-white px-2.5 py-1.5 text-xs focus:border-clinical-600 focus:outline-none ${APPOINTMENT_STATUS_TEXT_CLASS[a.status]}`}
                            >
                              <option value="Pending">Pending</option>
                              <option value="Confirmed">Confirmed</option>
                              <option value="Completed">Completed</option>
                              <option value="Cancelled">Cancelled</option>
                            </select>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* DOCTORS */}
          {tab === 'doctors' && (
            <div className="mt-6 space-y-5">
              {doctorForm ? (
                <form onSubmit={handleSaveDoctor} className="space-y-5 rounded-xl border border-line-200 bg-white p-6">
                  <div className="flex items-center justify-between border-b border-line-200 pb-4">
                    <h2 className="font-display text-lg font-semibold text-ink-900">
                      {doctorForm.doctorId ? `Edit ${doctorForm.fullName}` : 'Add New Doctor'}
                    </h2>
                    <button
                      type="button"
                      onClick={() => setDoctorForm(null)}
                      aria-label="Close doctor form"
                      className="rounded-lg p-1.5 text-ink-500 hover:bg-surface-100"
                    >
                      <X className="h-5 w-5" />
                    </button>
                  </div>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="df-name" className={LABEL_CLASS}>Full Name</label>
                      <input id="df-name" required value={doctorForm.fullName} onChange={(e) => setDoctorForm({ ...doctorForm, fullName: e.target.value })} placeholder="Dr. Sameer Joshi" className={INPUT_CLASS} />
                    </div>
                    <div>
                      <label htmlFor="df-dept" className={LABEL_CLASS}>Department</label>
                      <select id="df-dept" required value={doctorForm.departmentId} onChange={(e) => setDoctorForm({ ...doctorForm, departmentId: e.target.value })} className={INPUT_CLASS}>
                        {data.departments.map((d) => (
                          <option key={d.departmentId} value={d.departmentId}>{d.name}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="df-email" className={LABEL_CLASS}>Portal Login Email</label>
                      <input id="df-email" type="email" required value={doctorForm.email} onChange={(e) => setDoctorForm({ ...doctorForm, email: e.target.value })} className={INPUT_CLASS} />
                    </div>
                    <div>
                      <label htmlFor="df-phone" className={LABEL_CLASS}>Direct Phone</label>
                      <input id="df-phone" value={doctorForm.phone} onChange={(e) => setDoctorForm({ ...doctorForm, phone: e.target.value })} className={INPUT_CLASS} />
                    </div>
                    <div>
                      <label htmlFor="df-spec" className={LABEL_CLASS}>Specialization</label>
                      <input id="df-spec" required value={doctorForm.specialization} onChange={(e) => setDoctorForm({ ...doctorForm, specialization: e.target.value })} className={INPUT_CLASS} />
                    </div>
                    <div>
                      <label htmlFor="df-qual" className={LABEL_CLASS}>Qualifications</label>
                      <input id="df-qual" required value={doctorForm.qualifications} onChange={(e) => setDoctorForm({ ...doctorForm, qualifications: e.target.value })} className={INPUT_CLASS} />
                    </div>
                    <div>
                      <label htmlFor="df-exp" className={LABEL_CLASS}>Experience (Years)</label>
                      <input id="df-exp" type="number" min={0} max={70} required value={doctorForm.experienceYears} onChange={(e) => setDoctorForm({ ...doctorForm, experienceYears: e.target.value })} className={INPUT_CLASS} />
                    </div>
                    <div>
                      <label htmlFor="df-fee" className={LABEL_CLASS}>Consultation Fee (INR)</label>
                      <input id="df-fee" type="number" min={0} max={50000} required value={doctorForm.consultationFee} onChange={(e) => setDoctorForm({ ...doctorForm, consultationFee: e.target.value })} className={INPUT_CLASS} />
                    </div>
                    <div>
                      <label htmlFor="df-photo" className={LABEL_CLASS}>Profile Portrait (Male-Only Verified)</label>
                      <select id="df-photo" value={doctorForm.photoUrl} onChange={(e) => setDoctorForm({ ...doctorForm, photoUrl: e.target.value })} className={INPUT_CLASS}>
                        {VERIFIED_DOCTOR_PHOTOS.map((opt) => (
                          <option key={opt.value || 'monogram'} value={opt.value}>{opt.label}</option>
                        ))}
                      </select>
                    </div>
                    <div>
                      <label htmlFor="df-pass" className={LABEL_CLASS}>
                        {doctorForm.doctorId ? 'Set / Reset Portal Password (optional)' : 'Initial Portal Password (optional)'}
                      </label>
                      <input
                        id="df-pass"
                        type="password"
                        minLength={8}
                        value={doctorForm.portalPassword}
                        onChange={(e) => setDoctorForm({ ...doctorForm, portalPassword: e.target.value })}
                        placeholder="Minimum 8 characters"
                        className={INPUT_CLASS}
                      />
                    </div>
                  </div>

                  <div>
                    <label htmlFor="df-bio" className={LABEL_CLASS}>Short Biography</label>
                    <textarea id="df-bio" rows={3} value={doctorForm.bio} onChange={(e) => setDoctorForm({ ...doctorForm, bio: e.target.value })} className={INPUT_CLASS} />
                  </div>

                  <div>
                    <p className={LABEL_CLASS}>Available Days</p>
                    <div className="flex flex-wrap gap-1.5">
                      {ALL_WEEKDAYS.map((day) => {
                        const active = doctorForm.availableDays.includes(day);
                        return (
                          <button
                            key={day}
                            type="button"
                            onClick={() => toggleDoctorList('availableDays', day)}
                            className={`rounded-lg border px-3 py-1.5 text-xs font-medium ${
                              active ? 'border-clinical-600 bg-clinical-600 text-white' : 'border-line-200 bg-white text-ink-700'
                            }`}
                          >
                            {day.slice(0, 3)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div>
                    <p className={LABEL_CLASS}>Time Slots</p>
                    <div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
                      {STANDARD_TIME_SLOTS.map((slot) => {
                        const active = doctorForm.timeSlots.includes(slot);
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => toggleDoctorList('timeSlots', slot)}
                            className={`rounded-lg border px-2 py-1.5 text-xs tabular-nums ${
                              active ? 'border-clinical-600 bg-clinical-600 text-white' : 'border-line-200 bg-white text-ink-700'
                            }`}
                          >
                            {formatTimeSlot(slot)}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  <div className="flex flex-wrap gap-6 text-sm">
                    <label className="inline-flex items-center gap-2 text-ink-700">
                      <input type="checkbox" checked={doctorForm.isFeatured} onChange={(e) => setDoctorForm({ ...doctorForm, isFeatured: e.target.checked })} className="h-4 w-4 rounded border-line-200 text-clinical-600" />
                      <span>Feature on homepage</span>
                    </label>
                    <label className="inline-flex items-center gap-2 text-ink-700">
                      <input type="checkbox" checked={doctorForm.isActive} onChange={(e) => setDoctorForm({ ...doctorForm, isActive: e.target.checked })} className="h-4 w-4 rounded border-line-200 text-clinical-600" />
                      <span>Active for online booking</span>
                    </label>
                  </div>

                  <div className="flex flex-wrap gap-2 border-t border-line-200 pt-4">
                    <button type="submit" disabled={savingDoctor} className={BTN_PRIMARY}>
                      {savingDoctor ? 'Saving…' : doctorForm.doctorId ? 'Save Changes' : 'Create Doctor'}
                    </button>
                    <button type="button" onClick={() => setDoctorForm(null)} className={BTN_SECONDARY}>Cancel</button>
                  </div>
                </form>
              ) : (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="relative w-full sm:max-w-xs">
                      <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-500" />
                      <input
                        type="text"
                        value={doctorSearch}
                        onChange={(e) => setDoctorSearch(e.target.value)}
                        placeholder="Search doctor or department…"
                        className={`${INPUT_CLASS} pl-9`}
                      />
                    </div>
                    <p className="text-xs text-ink-500">
                      Click Edit to activate or reset a doctor’s portal login password.
                    </p>
                  </div>

                  <div className="overflow-x-auto rounded-xl border border-line-200 bg-white">
                    <table className="w-full text-left text-sm">
                      <thead className="border-b border-line-200 bg-surface-50 text-xs font-medium text-ink-600">
                        <tr>
                          <th className="px-4 py-3">Doctor</th>
                          <th className="px-4 py-3">Department</th>
                          <th className="px-4 py-3">Schedule & Fee</th>
                          <th className="px-4 py-3">Portal Login</th>
                          <th className="px-4 py-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-line-200">
                        {filteredDoctors.map((doc) => (
                          <tr key={doc.doctorId} className="align-top">
                            <td className="px-4 py-3">
                              <p className="font-medium text-ink-900">{doc.fullName}</p>
                              <p className="text-xs text-ink-500">{doc.email}</p>
                              <p className="text-xs text-ink-500">{doc.qualifications}</p>
                            </td>
                            <td className="px-4 py-3">
                              <p className="text-ink-900">{doc.departmentName}</p>
                              <p className="text-xs text-ink-500">{doc.experienceYears} yrs exp.</p>
                            </td>
                            <td className="px-4 py-3 text-xs text-ink-600">
                              <p>{formatDaysCompact(doc.availableDays)}</p>
                              <p className="mt-0.5 font-mono tabular-nums text-ink-900">{formatCurrency(doc.consultationFee)}</p>
                            </td>
                            <td className="px-4 py-3 text-xs">
                              <span className={doc.hasPortalPassword ? 'font-medium text-sage-700' : 'text-ink-500'}>
                                {doc.hasPortalPassword ? 'Active' : 'Not set'}
                              </span>
                            </td>
                            <td className="px-4 py-3 text-right whitespace-nowrap">
                              {confirmDeleteDoctorId === doc.doctorId ? (
                                <div className="inline-flex items-center gap-2 text-xs">
                                  <button type="button" onClick={() => void handleDeleteDoctor(doc.doctorId)} className="font-semibold text-red-700 hover:underline">Confirm</button>
                                  <button type="button" onClick={() => setConfirmDeleteDoctorId(null)} className="text-ink-500 hover:underline">Cancel</button>
                                </div>
                              ) : (
                                <div className="inline-flex items-center gap-3">
                                  <button type="button" onClick={() => openEditDoctor(doc)} className="inline-flex items-center gap-1 text-xs font-medium text-clinical-700 hover:underline">
                                    <Pencil className="h-3.5 w-3.5" />
                                    <span>Edit</span>
                                  </button>
                                  <button type="button" onClick={() => setConfirmDeleteDoctorId(doc.doctorId)} aria-label={`Delete ${doc.fullName}`} className="text-ink-500 hover:text-red-700">
                                    <Trash2 className="h-4 w-4" />
                                  </button>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              )}
            </div>
          )}

          {/* DEPARTMENTS */}
          {tab === 'departments' && (
            <div className="mt-6 space-y-5">
              {deptForm ? (
                <form onSubmit={handleSaveDepartment} className="space-y-4 rounded-xl border border-line-200 bg-white p-6">
                  <div className="flex items-center justify-between border-b border-line-200 pb-3">
                    <h2 className="font-display text-lg font-semibold text-ink-900">
                      {deptForm.departmentId ? `Edit ${deptForm.name}` : 'Add Department'}
                    </h2>
                    <button type="button" onClick={() => setDeptForm(null)} aria-label="Close department form" className="rounded-lg p-1.5 text-ink-500 hover:bg-surface-100">
                      <X className="h-5 w-5" />
                    </button>
                  </div>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <label htmlFor="dp-name" className={LABEL_CLASS}>Department Name</label>
                      <input id="dp-name" required value={deptForm.name} onChange={(e) => setDeptForm({ ...deptForm, name: e.target.value })} className={INPUT_CLASS} />
                    </div>
                    <div>
                      <label htmlFor="dp-head" className={LABEL_CLASS}>Department Head</label>
                      <input id="dp-head" value={deptForm.headDoctorName} onChange={(e) => setDeptForm({ ...deptForm, headDoctorName: e.target.value })} className={INPUT_CLASS} />
                    </div>
                    <div>
                      <label htmlFor="dp-floor" className={LABEL_CLASS}>Floor / Wing Location</label>
                      <input id="dp-floor" value={deptForm.floorLocation} onChange={(e) => setDeptForm({ ...deptForm, floorLocation: e.target.value })} className={INPUT_CLASS} />
                    </div>
                    <div>
                      <label htmlFor="dp-ext" className={LABEL_CLASS}>Internal Extension</label>
                      <input id="dp-ext" value={deptForm.extension} onChange={(e) => setDeptForm({ ...deptForm, extension: e.target.value })} className={INPUT_CLASS} />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="dp-short" className={LABEL_CLASS}>Short Description</label>
                    <input id="dp-short" required value={deptForm.shortDescription} onChange={(e) => setDeptForm({ ...deptForm, shortDescription: e.target.value })} className={INPUT_CLASS} />
                  </div>
                  <div>
                    <label htmlFor="dp-desc" className={LABEL_CLASS}>Full Overview</label>
                    <textarea id="dp-desc" rows={3} value={deptForm.description} onChange={(e) => setDeptForm({ ...deptForm, description: e.target.value })} className={INPUT_CLASS} />
                  </div>
                  <div>
                    <label htmlFor="dp-srv" className={LABEL_CLASS}>Services (comma-separated)</label>
                    <input id="dp-srv" value={deptForm.servicesText} onChange={(e) => setDeptForm({ ...deptForm, servicesText: e.target.value })} placeholder="ECG, Echocardiography, Stress Test" className={INPUT_CLASS} />
                  </div>
                  <label className="inline-flex items-center gap-2 text-sm text-ink-700">
                    <input type="checkbox" checked={deptForm.isActive} onChange={(e) => setDeptForm({ ...deptForm, isActive: e.target.checked })} className="h-4 w-4 rounded border-line-200 text-clinical-600" />
                    <span>Visible on public website</span>
                  </label>
                  <div className="flex gap-2 border-t border-line-200 pt-4">
                    <button type="submit" disabled={savingDept} className={BTN_PRIMARY}>
                      {savingDept ? 'Saving…' : 'Save Department'}
                    </button>
                    <button type="button" onClick={() => setDeptForm(null)} className={BTN_SECONDARY}>Cancel</button>
                  </div>
                </form>
              ) : (
                <div className="divide-y divide-line-200 rounded-xl border border-line-200 bg-white">
                  {data.departments.map((dept) => {
                    const docCount = data.doctors.filter((d) => d.departmentId === dept.departmentId).length;
                    return (
                      <div key={dept.departmentId} className="flex flex-wrap items-start justify-between gap-4 p-4">
                        <div className="min-w-0 flex-1">
                          <p className="font-semibold text-ink-900">
                            {dept.name}{' '}
                            <span className="font-normal text-xs text-ink-500">· {docCount} {docCount === 1 ? 'doctor' : 'doctors'} · {dept.floorLocation}</span>
                          </p>
                          <p className="mt-0.5 text-sm text-ink-600">{dept.shortDescription}</p>
                          <p className="mt-1 text-xs text-ink-500">Head: {dept.headDoctorName} · Ext. {dept.extension}</p>
                        </div>
                        <div className="flex items-center gap-3 shrink-0">
                          {confirmDeleteDeptId === dept.departmentId ? (
                            <div className="inline-flex items-center gap-2 text-xs">
                              <button type="button" onClick={() => void handleDeleteDepartment(dept.departmentId)} className="font-semibold text-red-700 hover:underline">Confirm</button>
                              <button type="button" onClick={() => setConfirmDeleteDeptId(null)} className="text-ink-500 hover:underline">Cancel</button>
                            </div>
                          ) : (
                            <>
                              <button type="button" onClick={() => openEditDepartment(dept)} className="text-xs font-medium text-clinical-700 hover:underline">Edit</button>
                              <button type="button" onClick={() => setConfirmDeleteDeptId(dept.departmentId)} aria-label={`Delete ${dept.name}`} className="text-ink-500 hover:text-red-700">
                                <Trash2 className="h-4 w-4" />
                              </button>
                            </>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* PATIENTS */}
          {tab === 'patients' && (
            <div className="mt-6 space-y-4">
              <div className="relative w-full sm:max-w-xs">
                <Search className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-ink-500" />
                <input
                  type="text"
                  value={patientSearch}
                  onChange={(e) => setPatientSearch(e.target.value)}
                  placeholder="Search patient ID, name, phone…"
                  className={`${INPUT_CLASS} pl-9`}
                />
              </div>
              <div className="overflow-x-auto rounded-xl border border-line-200 bg-white">
                <table className="w-full text-left text-sm">
                  <thead className="border-b border-line-200 bg-surface-50 text-xs font-medium text-ink-600">
                    <tr>
                      <th className="px-4 py-3">Patient ID</th>
                      <th className="px-4 py-3">Name</th>
                      <th className="px-4 py-3">Age / Gender</th>
                      <th className="px-4 py-3">Contact</th>
                      <th className="px-4 py-3">Blood Group</th>
                      <th className="px-4 py-3">Registered</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line-200">
                    {filteredPatients.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="px-4 py-10 text-center text-sm text-ink-500">No matching patient records.</td>
                      </tr>
                    ) : (
                      filteredPatients.map((p) => (
                        <tr key={p.patientId}>
                          <td className="px-4 py-3 font-mono text-xs text-ink-700">{p.patientId}</td>
                          <td className="px-4 py-3 font-medium text-ink-900">{p.fullName}</td>
                          <td className="px-4 py-3 text-xs text-ink-600">{p.age} yrs · {p.gender}</td>
                          <td className="px-4 py-3 text-xs text-ink-600">
                            <p>{p.phone}</p>
                            <p className="text-ink-500">{p.email}</p>
                          </td>
                          <td className="px-4 py-3 text-xs text-ink-700">{p.bloodGroup || '—'}</td>
                          <td className="px-4 py-3 font-mono text-xs text-ink-500">{formatDate(p.createdAt)}</td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* SERVICES */}
          {tab === 'services' && (
            <div className="mt-6 grid items-start gap-6 lg:grid-cols-12">
              <form onSubmit={handleCreateService} className="space-y-4 rounded-xl border border-line-200 bg-white p-5 lg:col-span-5">
                <h2 className="font-display text-base font-semibold text-ink-900">Add Hospital Service</h2>
                <div>
                  <label htmlFor="sv-title" className={LABEL_CLASS}>Service Title</label>
                  <input id="sv-title" required value={srvTitle} onChange={(e) => setSrvTitle(e.target.value)} placeholder="e.g. Dialysis Unit" className={INPUT_CLASS} />
                </div>
                <div>
                  <label htmlFor="sv-cat" className={LABEL_CLASS}>Category</label>
                  <input id="sv-cat" value={srvCategory} onChange={(e) => setSrvCategory(e.target.value)} className={INPUT_CLASS} />
                </div>
                <div>
                  <label htmlFor="sv-avail" className={LABEL_CLASS}>Availability</label>
                  <input id="sv-avail" value={srvAvailability} onChange={(e) => setSrvAvailability(e.target.value)} className={INPUT_CLASS} />
                </div>
                <div>
                  <label htmlFor="sv-desc" className={LABEL_CLASS}>Description</label>
                  <textarea id="sv-desc" rows={3} required value={srvDescription} onChange={(e) => setSrvDescription(e.target.value)} className={INPUT_CLASS} />
                </div>
                <button type="submit" disabled={savingService} className={BTN_PRIMARY}>
                  {savingService ? 'Adding…' : 'Add Service'}
                </button>
              </form>

              <div className="divide-y divide-line-200 rounded-xl border border-line-200 bg-white lg:col-span-7">
                {data.services.map((s) => (
                  <div key={s.serviceId} className="flex items-start justify-between gap-4 p-4">
                    <div>
                      <p className="font-semibold text-ink-900">{s.title}</p>
                      <p className="text-xs text-ink-500">{s.category} · {s.availability}</p>
                      <p className="mt-1.5 text-sm text-ink-600">{s.description}</p>
                    </div>
                    <button type="button" onClick={() => void handleDeleteService(s.serviceId)} aria-label={`Delete ${s.title}`} className="text-ink-500 hover:text-red-700">
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* ENQUIRIES */}
          {tab === 'enquiries' && (
            <div className="mt-6 space-y-4">
              {data.enquiries.length === 0 ? (
                <div className="rounded-xl border border-line-200 bg-white p-10 text-center text-sm text-ink-500">
                  No contact enquiries received yet.
                </div>
              ) : (
                data.enquiries.map((e) => (
                  <article key={e.enquiryId} className="rounded-xl border border-line-200 bg-white p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-xs text-ink-500">{e.enquiryId} · {formatDateTime(e.createdAt)}</p>
                        <h2 className="mt-0.5 font-display text-base font-semibold text-ink-900">{e.subject}</h2>
                        <p className="text-xs text-ink-600">{e.fullName} · {e.email}{e.phone ? ` · ${e.phone}` : ''}</p>
                      </div>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void handleCategorizeEnquiry(e.enquiryId)}
                          disabled={categorizingId === e.enquiryId}
                          className="inline-flex items-center gap-1.5 rounded-lg border border-line-200 px-3 py-1.5 text-xs font-medium text-clinical-700 hover:bg-clinical-50 disabled:opacity-60"
                        >
                          <Sparkles className="h-3.5 w-3.5" />
                          <span>{categorizingId === e.enquiryId ? 'Analyzing…' : 'AI Categorize'}</span>
                        </button>
                        <label htmlFor={`enq-st-${e.enquiryId}`} className="sr-only">Enquiry Status</label>
                        <select
                          id={`enq-st-${e.enquiryId}`}
                          value={e.status}
                          onChange={(ev) => void handleUpdateEnquiry(e.enquiryId, ev.target.value as EnquiryStatus)}
                          className={`rounded-lg border border-line-200 bg-white px-2.5 py-1.5 text-xs ${ENQUIRY_STATUS_TEXT_CLASS[e.status]}`}
                        >
                          <option value="New">New</option>
                          <option value="In Review">In Review</option>
                          <option value="Resolved">Resolved</option>
                        </select>
                      </div>
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-ink-700">{e.message}</p>

                    {(e.aiCategory || e.aiSummary) && (
                      <div className="mt-3 rounded-lg bg-surface-50 p-3 text-xs text-ink-700">
                        <p>
                          <strong className="text-ink-900">AI Triage:</strong> {e.aiCategory || 'General'} · Urgency:{' '}
                          <span className={e.aiUrgency ? URGENCY_TEXT_CLASS[e.aiUrgency] : ''}>{e.aiUrgency || '—'}</span>
                          {e.aiSuggestedDepartment ? ` · Suggested: ${e.aiSuggestedDepartment}` : ''}
                        </p>
                        {e.aiSummary && <p className="mt-1 text-ink-600">{e.aiSummary}</p>}
                      </div>
                    )}

                    <div className="mt-4 flex flex-col gap-2 border-t border-line-200 pt-3 sm:flex-row">
                      <input
                        type="text"
                        value={enquiryNotes[e.enquiryId] || ''}
                        onChange={(ev) => setEnquiryNotes({ ...enquiryNotes, [e.enquiryId]: ev.target.value })}
                        placeholder="Add internal staff follow-up note…"
                        className={INPUT_CLASS}
                      />
                      <button type="button" onClick={() => void handleUpdateEnquiry(e.enquiryId, undefined, true)} className={BTN_SECONDARY}>
                        Save Note
                      </button>
                    </div>
                  </article>
                ))
              )}
            </div>
          )}

          {/* FEEDBACK */}
          {tab === 'feedback' && (
            <div className="mt-6 space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-line-200 bg-white p-5">
                <div>
                  <h2 className="font-display text-base font-semibold text-ink-900">Patient Experience Sentiment</h2>
                  <p className="text-xs text-ink-500">Summarize themes across submitted feedback and tag each entry.</p>
                </div>
                <button type="button" onClick={() => void handleAnalyzeFeedback()} disabled={sentimentLoading} className={BTN_PRIMARY}>
                  <Activity className="h-4 w-4" />
                  <span>{sentimentLoading ? 'Analyzing…' : 'AI Sentiment Analysis'}</span>
                </button>
              </div>

              {sentimentAnalysis && (
                <div className="space-y-3 rounded-xl border border-line-200 bg-white p-5 text-sm">
                  <p className="font-semibold text-ink-900">Overall Sentiment: {sentimentAnalysis.overallSentiment}</p>
                  <p className="text-ink-700">{sentimentAnalysis.summary}</p>
                  <div className="grid gap-4 sm:grid-cols-2">
                    <div>
                      <p className="text-xs font-semibold text-sage-800">Strengths</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-600">
                        {sentimentAnalysis.strengths.map((s) => <li key={s}>{s}</li>)}
                      </ul>
                    </div>
                    <div>
                      <p className="text-xs font-semibold text-ink-900">Opportunities</p>
                      <ul className="mt-1 list-disc space-y-1 pl-4 text-xs text-ink-600">
                        {sentimentAnalysis.improvements.map((i) => <li key={i}>{i}</li>)}
                      </ul>
                    </div>
                  </div>
                </div>
              )}

              <div className="divide-y divide-line-200 rounded-xl border border-line-200 bg-white">
                {data.feedback.map((f) => (
                  <div key={f.feedbackId} className="flex flex-wrap items-start justify-between gap-4 p-4">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-ink-900">
                        {f.patientName} <span className="font-normal text-xs text-ink-500">· {f.departmentName} · {f.rating}/5</span>
                      </p>
                      <p className="mt-1 text-sm text-ink-700">{f.comment}</p>
                      <p className="mt-1.5 text-xs text-ink-500">
                        Sentiment:{' '}
                        <span className={SENTIMENT_TEXT_CLASS[f.aiSentiment] || 'text-ink-500'}>
                          {f.aiSentiment || 'Not analyzed'}
                        </span>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => void handleToggleFeedbackPublish(f.feedbackId, !f.isPublished)}
                      className={BTN_SECONDARY}
                    >
                      {f.isPublished ? 'Unpublish' : 'Publish'}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* SETTINGS */}
          {tab === 'settings' && (
            <div className="mt-6 space-y-6">
              <div className="flex flex-wrap items-center justify-between gap-4 rounded-xl border border-line-200 bg-white p-5">
                <div>
                  <h2 className="font-display text-base font-semibold text-ink-900">Google Sheets Sync</h2>
                  <p className="mt-0.5 text-xs text-ink-600">
                    Active mode: <strong className="text-ink-900">{data.dataSource === 'google_sheets' ? 'Connected to Google Apps Script' : 'Local Persistent Demo Store'}</strong>.
                    Configure <code className="font-mono">GOOGLE_APPS_SCRIPT_URL</code> and <code className="font-mono">GAS_API_SECRET</code> in server secrets.
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" onClick={() => void handleTestGas()} disabled={testingGas} className={BTN_SECONDARY}>
                    {testingGas ? 'Testing…' : 'Test Google Sheets Sync'}
                  </button>
                  <button type="button" onClick={() => navigate('/setup-docs')} className={BTN_SECONDARY}>
                    <ExternalLink className="h-4 w-4" />
                    <span>Setup Docs</span>
                  </button>
                </div>
              </div>

              <form onSubmit={handleSaveSettings} className="space-y-5 rounded-xl border border-line-200 bg-white p-6">
                <h2 className="font-display text-base font-semibold text-ink-900">Website Content & Contact Information</h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  {([
                    ['hospitalName', 'Hospital Short Name'],
                    ['legalName', 'Legal Hospital Name'],
                    ['tagline', 'Tagline'],
                    ['accreditationNote', 'Accreditation Note'],
                    ['emergencyPhone', 'Emergency Phone'],
                    ['helplinePhone', 'Reception Helpline'],
                    ['whatsappNumber', 'WhatsApp Number (digits only)'],
                    ['email', 'Contact Email'],
                    ['address', 'Street Address'],
                    ['city', 'City & Postal Code'],
                    ['opdHours', 'OPD Hours'],
                    ['emergencyHours', 'Emergency Hours'],
                    ['visitingHours', 'Visiting Hours'],
                    ['pharmacyHours', 'Pharmacy Hours'],
                  ] as Array<[keyof HospitalSettings, string]>).map(([key, label]) => (
                    <div key={key}>
                      <label htmlFor={`set-${key}`} className={LABEL_CLASS}>{label}</label>
                      <input
                        id={`set-${key}`}
                        value={String(settingsDraft[key] ?? '')}
                        onChange={(e) => setSettingsDraft({ ...settingsDraft, [key]: e.target.value })}
                        className={INPUT_CLASS}
                      />
                    </div>
                  ))}
                  <div>
                    <label htmlFor="set-lat" className={LABEL_CLASS}>Map Latitude</label>
                    <input id="set-lat" type="number" step="0.0001" value={String(settingsDraft.mapLat ?? '')} onChange={(e) => setSettingsDraft({ ...settingsDraft, mapLat: Number(e.target.value) })} className={INPUT_CLASS} />
                  </div>
                  <div>
                    <label htmlFor="set-lng" className={LABEL_CLASS}>Map Longitude</label>
                    <input id="set-lng" type="number" step="0.0001" value={String(settingsDraft.mapLng ?? '')} onChange={(e) => setSettingsDraft({ ...settingsDraft, mapLng: Number(e.target.value) })} className={INPUT_CLASS} />
                  </div>
                </div>

                {([
                  ['heroHeadline', 'Homepage Hero Headline', 2],
                  ['heroSubheadline', 'Homepage Hero Subheadline', 2],
                  ['aboutSummary', 'About Hospital Summary', 3],
                  ['mission', 'Mission Statement', 2],
                  ['vision', 'Vision Statement', 2],
                ] as Array<[keyof HospitalSettings, string, number]>).map(([key, label, rows]) => (
                  <div key={key}>
                    <label htmlFor={`set-${key}`} className={LABEL_CLASS}>{label}</label>
                    <textarea
                      id={`set-${key}`}
                      rows={rows}
                      value={String(settingsDraft[key] ?? '')}
                      onChange={(e) => setSettingsDraft({ ...settingsDraft, [key]: e.target.value })}
                      className={INPUT_CLASS}
                    />
                  </div>
                ))}

                <button type="submit" disabled={savingSettings} className={BTN_PRIMARY}>
                  {savingSettings ? 'Saving…' : 'Save Website Settings'}
                </button>
              </form>
            </div>
          )}

          {/* AUDIT LOGS */}
          {tab === 'audit' && (
            <div className="mt-6 overflow-x-auto rounded-xl border border-line-200 bg-white">
              <table className="w-full text-left text-xs">
                <thead className="border-b border-line-200 bg-surface-50 font-medium text-ink-600">
                  <tr>
                    <th className="px-4 py-3">Timestamp</th>
                    <th className="px-4 py-3">Actor</th>
                    <th className="px-4 py-3">Action</th>
                    <th className="px-4 py-3">Entity</th>
                    <th className="px-4 py-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-line-200">
                  {data.auditLogs.map((log) => (
                    <tr key={log.logId} className="align-top">
                      <td className="px-4 py-2.5 font-mono text-ink-500 whitespace-nowrap">{formatDateTime(log.timestamp)}</td>
                      <td className="px-4 py-2.5 text-ink-700">
                        <span className="font-medium capitalize">{log.actorRole}</span> · {log.actorEmail}
                      </td>
                      <td className="px-4 py-2.5 font-mono text-ink-900 whitespace-nowrap">{log.action}</td>
                      <td className="px-4 py-2.5 font-mono text-ink-600 whitespace-nowrap">{log.entityType} ({log.entityId})</td>
                      <td className="px-4 py-2.5 text-ink-600">{log.details}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
