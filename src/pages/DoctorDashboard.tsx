import { Bell, Calendar, Clock, FileText, LogOut, Pill } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { PageMeta } from '../components/PageMeta';
import { useAuth } from '../context/AuthContext';
import { useHospital } from '../context/HospitalContext';
import { useRouter } from '../hooks/useRouter';
import { api, type DoctorDashboardResponse } from '../services/api';
import { APPOINTMENT_STATUS_TEXT_CLASS, BTN_PRIMARY, BTN_SECONDARY, INPUT_CLASS, LABEL_CLASS } from '../styles/theme';
import type { Appointment, AppointmentStatus } from '../types/hospital';
import { formatDate, formatDateTime, formatTimeSlot, getTodayDateInput } from '../utils/format';
import { ALL_WEEKDAYS, STANDARD_TIME_SLOTS } from '../utils/validation';

type DoctorTab = 'appointments' | 'reports' | 'prescriptions' | 'availability' | 'notifications';

export function DoctorDashboard() {
  const { user, token, logout } = useAuth();
  const { refreshCatalog } = useHospital();
  const { navigate } = useRouter();
  const [tab, setTab] = useState<DoctorTab>('appointments');
  const [data, setData] = useState<DoctorDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('All');
  const [selectedAppt, setSelectedAppt] = useState<Appointment | null>(null);

  // Appointment edit state
  const [editStatus, setEditStatus] = useState<AppointmentStatus>('Confirmed');
  const [editNotes, setEditNotes] = useState('');
  const [editFollowUp, setEditFollowUp] = useState('');

  // Report form
  const [rptApptId, setRptApptId] = useState('');
  const [rptTitle, setRptTitle] = useState('');
  const [rptCategory, setRptCategory] = useState('Diagnostics');
  const [rptDate, setRptDate] = useState(() => getTodayDateInput());
  const [rptSummary, setRptSummary] = useState('');
  const [rptUrl, setRptUrl] = useState('');

  // Prescription form
  const [rxApptId, setRxApptId] = useState('');
  const [rxDiagnosis, setRxDiagnosis] = useState('');
  const [rxMeds, setRxMeds] = useState('');
  const [rxDosage, setRxDosage] = useState('');
  const [rxAdvice, setRxAdvice] = useState('');
  const [rxFollowUp, setRxFollowUp] = useState('');

  // Availability form
  const [availDays, setAvailDays] = useState<string[]>([]);
  const [availSlots, setAvailSlots] = useState<string[]>([]);

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    try {
      setError(null);
      const res = await api.getDoctorDashboard(token);
      setData(res);
      setAvailDays(res.doctor.availableDays);
      setAvailSlots(res.doctor.timeSlots);
      if (res.appointments.length > 0 && !selectedAppt) {
        const first = res.appointments[0];
        setSelectedAppt(first);
        setEditStatus(first.status);
        setEditNotes(first.consultationNotes);
        setEditFollowUp(first.followUpDate);
        setRptApptId((p) => p || first.appointmentId);
        setRxApptId((p) => p || first.appointmentId);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load doctor dashboard.');
    } finally {
      setLoading(false);
    }
  }, [token, selectedAppt]);

  useEffect(() => {
    if (!user || user.role !== 'doctor' || !token) {
      navigate('/portal', { role: 'doctor' });
      return;
    }
    void loadDashboard();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user, token, navigate]);

  const selectAppointment = (appt: Appointment) => {
    setSelectedAppt(appt);
    setEditStatus(appt.status);
    setEditNotes(appt.consultationNotes);
    setEditFollowUp(appt.followUpDate);
    setNotice(null);
    setError(null);
  };

  const handleSaveAppointment = async (e: FormEvent) => {
    e.preventDefault();
    if (!token || !selectedAppt) return;
    setError(null);
    setNotice(null);
    try {
      const res = await api.updateDoctorAppointment(token, selectedAppt.appointmentId, {
        status: editStatus,
        consultationNotes: editNotes,
        followUpDate: editFollowUp,
      });
      setSelectedAppt(res.appointment);
      setNotice('Consultation details saved and patient notified.');
      const fresh = await api.getDoctorDashboard(token);
      setData(fresh);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to update appointment.');
    }
  };

  const handleCreateReport = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setNotice(null);
    try {
      await api.createMedicalReport(token, {
        appointmentId: rptApptId,
        title: rptTitle,
        category: rptCategory,
        reportDate: rptDate,
        summary: rptSummary,
        fileUrl: rptUrl,
      });
      setRptTitle('');
      setRptSummary('');
      setRptUrl('');
      setNotice('Medical report recorded and shared with the patient.');
      const fresh = await api.getDoctorDashboard(token);
      setData(fresh);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to upload report.');
    }
  };

  const handleCreatePrescription = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setNotice(null);
    try {
      await api.createPrescription(token, {
        appointmentId: rxApptId,
        diagnosisSummary: rxDiagnosis,
        medications: rxMeds,
        dosageInstructions: rxDosage,
        advice: rxAdvice,
        followUpDate: rxFollowUp,
      });
      setRxDiagnosis('');
      setRxMeds('');
      setRxDosage('');
      setRxAdvice('');
      setRxFollowUp('');
      setNotice('Prescription saved to patient history.');
      const fresh = await api.getDoctorDashboard(token);
      setData(fresh);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to record prescription.');
    }
  };

  const handleSaveAvailability = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setError(null);
    setNotice(null);
    try {
      await api.updateDoctorAvailability(token, { availableDays: availDays, timeSlots: availSlots });
      setNotice('OPD schedule updated. Online booking slots now reflect your new availability.');
      await refreshCatalog();
      const fresh = await api.getDoctorDashboard(token);
      setData(fresh);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save availability.');
    }
  };

  const toggleItem = (list: string[], value: string, setter: (next: string[]) => void) => {
    setter(list.includes(value) ? list.filter((x) => x !== value) : [...list, value]);
  };

  if (loading || !data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-sm text-ink-500">{error || 'Loading doctor workspace…'}</p>
      </div>
    );
  }

  const visibleAppointments =
    statusFilter === 'All' ? data.appointments : data.appointments.filter((a) => a.status === statusFilter);
  const unreadCount = data.notifications.filter((n) => !n.isRead).length;

  const navItems: Array<{ id: DoctorTab; label: string; icon: typeof Calendar; count?: number }> = [
    { id: 'appointments', label: 'Appointments', icon: Calendar, count: data.appointments.length },
    { id: 'reports', label: 'Medical Reports', icon: FileText, count: data.reports.length },
    { id: 'prescriptions', label: 'Prescriptions', icon: Pill, count: data.prescriptions.length },
    { id: 'availability', label: 'Availability', icon: Clock },
    { id: 'notifications', label: 'Notifications', icon: Bell, count: unreadCount || undefined },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-surface-50">
      <PageMeta title="Doctor Dashboard" description="Manage assigned appointments, consultation notes, reports, and availability." />

      <div className="mx-auto grid max-w-7xl lg:grid-cols-12">
        <aside className="border-b border-line-200 bg-white p-5 lg:col-span-3 lg:min-h-[calc(100vh-4rem)] lg:border-r lg:border-b-0">
          <div className="border-b border-line-200 pb-4">
            <p className="text-xs text-ink-500">Doctor Dashboard</p>
            <p className="mt-0.5 truncate font-display text-base font-bold text-ink-900">{data.doctor.fullName}</p>
            <p className="truncate text-xs text-clinical-700">{data.doctor.departmentName}</p>
          </div>

          <nav className="mt-4 flex flex-wrap gap-1 lg:flex-col">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setTab(item.id);
                    setNotice(null);
                    setError(null);
                  }}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors lg:w-full ${
                    active ? 'bg-clinical-50 text-clinical-700' : 'text-ink-600 hover:bg-surface-50 hover:text-ink-900'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" />
                    <span className="whitespace-nowrap">{item.label}</span>
                  </span>
                  {item.count !== undefined && (
                    <span className="font-mono text-xs tabular-nums text-ink-500">{item.count}</span>
                  )}
                </button>
              );
            })}
          </nav>

          <div className="mt-6 border-t border-line-200 pt-4">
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

        <main className="p-5 sm:p-8 lg:col-span-9">
          <div className="border-b border-line-200 pb-5">
            <p className="text-xs text-ink-500">Doctor Portal / <span className="capitalize">{tab}</span></p>
            <h1 className="mt-1 font-display text-2xl font-bold text-ink-900 capitalize">{tab}</h1>
          </div>

          {error && <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">{error}</div>}
          {notice && <div className="mt-5 rounded-lg border border-sage-200 bg-sage-50 p-3.5 text-sm text-sage-800">{notice}</div>}

          {tab === 'appointments' && (
            <div className="mt-6 space-y-5">
              <div className="flex flex-wrap gap-1.5">
                {['All', 'Pending', 'Confirmed', 'Completed', 'Cancelled'].map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => setStatusFilter(s)}
                    className={`rounded-lg px-3 py-1.5 text-xs font-medium transition-colors ${
                      statusFilter === s ? 'bg-clinical-600 text-white' : 'border border-line-200 bg-white text-ink-700 hover:bg-surface-50'
                    }`}
                  >
                    {s}
                  </button>
                ))}
              </div>

              <div className="grid items-start gap-6 xl:grid-cols-12">
                <div className="divide-y divide-line-200 rounded-xl border border-line-200 bg-white xl:col-span-6">
                  {visibleAppointments.length === 0 ? (
                    <p className="p-8 text-center text-sm text-ink-500">No assigned appointments match this status.</p>
                  ) : (
                    visibleAppointments.map((appt) => {
                      const active = selectedAppt?.appointmentId === appt.appointmentId;
                      return (
                        <button
                          key={appt.appointmentId}
                          type="button"
                          onClick={() => selectAppointment(appt)}
                          className={`flex w-full items-start justify-between gap-4 p-4 text-left transition-colors ${
                            active ? 'bg-clinical-50/70' : 'hover:bg-surface-50'
                          }`}
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink-900">
                              {appt.patientName} ({appt.age}, {appt.gender})
                            </p>
                            <p className="mt-0.5 font-mono text-xs text-ink-500 tabular-nums">
                              {formatDate(appt.appointmentDate)} · {formatTimeSlot(appt.timeSlot)} · {appt.appointmentId}
                            </p>
                            <p className="mt-1.5 line-clamp-2 text-xs text-ink-600">{appt.reason}</p>
                          </div>
                          <span className={`text-xs whitespace-nowrap ${APPOINTMENT_STATUS_TEXT_CLASS[appt.status]}`}>
                            {appt.status}
                          </span>
                        </button>
                      );
                    })
                  )}
                </div>

                <div className="rounded-xl border border-line-200 bg-white p-5 xl:col-span-6">
                  {selectedAppt ? (
                    <form onSubmit={handleSaveAppointment} className="space-y-4">
                      <div className="border-b border-line-200 pb-3">
                        <p className="font-mono text-xs text-ink-500">{selectedAppt.appointmentId}</p>
                        <h2 className="mt-0.5 font-display text-lg font-semibold text-ink-900">
                          {selectedAppt.patientName}
                        </h2>
                        <p className="text-xs text-ink-600">
                          {selectedAppt.age} yrs · {selectedAppt.gender} · {selectedAppt.phone} · {selectedAppt.email}
                        </p>
                        <p className="mt-2 text-sm text-ink-700">
                          <strong className="font-medium text-ink-900">Reason:</strong> {selectedAppt.reason}
                        </p>
                      </div>

                      <div className="grid gap-4 sm:grid-cols-2">
                        <div>
                          <label htmlFor="doc-status" className={LABEL_CLASS}>Appointment Status</label>
                          <select
                            id="doc-status"
                            value={editStatus}
                            onChange={(e) => setEditStatus(e.target.value as AppointmentStatus)}
                            className={INPUT_CLASS}
                          >
                            <option value="Pending">Pending</option>
                            <option value="Confirmed">Confirmed</option>
                            <option value="Completed">Completed</option>
                            <option value="Cancelled">Cancelled</option>
                          </select>
                        </div>
                        <div>
                          <label htmlFor="doc-followup" className={LABEL_CLASS}>Follow-Up Date</label>
                          <input
                            id="doc-followup"
                            type="date"
                            value={editFollowUp}
                            onChange={(e) => setEditFollowUp(e.target.value)}
                            className={INPUT_CLASS}
                          />
                        </div>
                      </div>

                      <div>
                        <label htmlFor="doc-notes" className={LABEL_CLASS}>Consultation Notes</label>
                        <textarea
                          id="doc-notes"
                          rows={4}
                          value={editNotes}
                          onChange={(e) => setEditNotes(e.target.value)}
                          placeholder="Clinical findings, examination summary, and care instructions…"
                          className={INPUT_CLASS}
                        />
                      </div>

                      <button type="submit" className={BTN_PRIMARY}>
                        Save Consultation Update
                      </button>
                    </form>
                  ) : (
                    <p className="text-sm text-ink-500">Select an appointment on the left to review details and update notes.</p>
                  )}
                </div>
              </div>
            </div>
          )}

          {tab === 'reports' && (
            <div className="mt-6 grid items-start gap-6 lg:grid-cols-12">
              <form onSubmit={handleCreateReport} className="space-y-4 rounded-xl border border-line-200 bg-white p-5 lg:col-span-5">
                <h2 className="font-display text-base font-semibold text-ink-900">Upload Authorized Report</h2>
                <div>
                  <label htmlFor="rpt-appt" className={LABEL_CLASS}>Assigned Appointment</label>
                  <select id="rpt-appt" required value={rptApptId} onChange={(e) => setRptApptId(e.target.value)} className={INPUT_CLASS}>
                    <option value="">Select patient visit</option>
                    {data.appointments.map((a) => (
                      <option key={a.appointmentId} value={a.appointmentId}>
                        {a.patientName} — {formatDate(a.appointmentDate)} ({a.appointmentId})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="rpt-title" className={LABEL_CLASS}>Report Title</label>
                  <input id="rpt-title" type="text" required value={rptTitle} onChange={(e) => setRptTitle(e.target.value)} placeholder="e.g. 2D Echocardiography Summary" className={INPUT_CLASS} />
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="rpt-cat" className={LABEL_CLASS}>Category</label>
                    <input id="rpt-cat" type="text" value={rptCategory} onChange={(e) => setRptCategory(e.target.value)} className={INPUT_CLASS} />
                  </div>
                  <div>
                    <label htmlFor="rpt-date" className={LABEL_CLASS}>Report Date</label>
                    <input id="rpt-date" type="date" required value={rptDate} onChange={(e) => setRptDate(e.target.value)} className={INPUT_CLASS} />
                  </div>
                </div>
                <div>
                  <label htmlFor="rpt-summary" className={LABEL_CLASS}>Clinical Summary</label>
                  <textarea id="rpt-summary" rows={3} required value={rptSummary} onChange={(e) => setRptSummary(e.target.value)} className={INPUT_CLASS} />
                </div>
                <div>
                  <label htmlFor="rpt-url" className={LABEL_CLASS}>Secure HTTPS Document Link (optional)</label>
                  <input id="rpt-url" type="url" value={rptUrl} onChange={(e) => setRptUrl(e.target.value)} placeholder="https://…" className={INPUT_CLASS} />
                </div>
                <button type="submit" className={BTN_PRIMARY}>Save Medical Report</button>
              </form>

              <div className="divide-y divide-line-200 rounded-xl border border-line-200 bg-white lg:col-span-7">
                {data.reports.length === 0 ? (
                  <p className="p-8 text-center text-sm text-ink-500">No medical reports uploaded yet.</p>
                ) : (
                  data.reports.map((r) => (
                    <div key={r.reportId} className="p-4 text-sm">
                      <div className="flex justify-between gap-2">
                        <p className="font-semibold text-ink-900">{r.title}</p>
                        <span className="font-mono text-xs text-ink-500">{formatDate(r.reportDate)}</span>
                      </div>
                      <p className="text-xs text-ink-500">{r.patientName} · {r.category} · {r.appointmentId}</p>
                      <p className="mt-2 text-ink-700">{r.summary}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'prescriptions' && (
            <div className="mt-6 grid items-start gap-6 lg:grid-cols-12">
              <form onSubmit={handleCreatePrescription} className="space-y-4 rounded-xl border border-line-200 bg-white p-5 lg:col-span-5">
                <h2 className="font-display text-base font-semibold text-ink-900">Record Prescription</h2>
                <div>
                  <label htmlFor="rx-appt" className={LABEL_CLASS}>Assigned Appointment</label>
                  <select id="rx-appt" required value={rxApptId} onChange={(e) => setRxApptId(e.target.value)} className={INPUT_CLASS}>
                    <option value="">Select patient visit</option>
                    {data.appointments.map((a) => (
                      <option key={a.appointmentId} value={a.appointmentId}>
                        {a.patientName} — {formatDate(a.appointmentDate)} ({a.appointmentId})
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label htmlFor="rx-diag" className={LABEL_CLASS}>Diagnosis Summary</label>
                  <input id="rx-diag" type="text" required value={rxDiagnosis} onChange={(e) => setRxDiagnosis(e.target.value)} className={INPUT_CLASS} />
                </div>
                <div>
                  <label htmlFor="rx-meds" className={LABEL_CLASS}>Medications</label>
                  <textarea id="rx-meds" rows={3} required value={rxMeds} onChange={(e) => setRxMeds(e.target.value)} className={INPUT_CLASS} />
                </div>
                <div>
                  <label htmlFor="rx-dose" className={LABEL_CLASS}>Dosage Instructions</label>
                  <textarea id="rx-dose" rows={2} required value={rxDosage} onChange={(e) => setRxDosage(e.target.value)} className={INPUT_CLASS} />
                </div>
                <div>
                  <label htmlFor="rx-adv" className={LABEL_CLASS}>Advice (optional)</label>
                  <input id="rx-adv" type="text" value={rxAdvice} onChange={(e) => setRxAdvice(e.target.value)} className={INPUT_CLASS} />
                </div>
                <div>
                  <label htmlFor="rx-fu" className={LABEL_CLASS}>Follow-Up Date</label>
                  <input id="rx-fu" type="date" value={rxFollowUp} onChange={(e) => setRxFollowUp(e.target.value)} className={INPUT_CLASS} />
                </div>
                <button type="submit" className={BTN_PRIMARY}>Save Prescription</button>
              </form>

              <div className="divide-y divide-line-200 rounded-xl border border-line-200 bg-white lg:col-span-7">
                {data.prescriptions.length === 0 ? (
                  <p className="p-8 text-center text-sm text-ink-500">No prescriptions recorded yet.</p>
                ) : (
                  data.prescriptions.map((rx) => (
                    <div key={rx.prescriptionId} className="p-4 text-sm">
                      <div className="flex justify-between gap-2">
                        <p className="font-semibold text-ink-900">{rx.patientName} — {rx.diagnosisSummary}</p>
                        <span className="font-mono text-xs text-ink-500">{formatDate(rx.prescribedDate)}</span>
                      </div>
                      <p className="mt-1 whitespace-pre-line text-xs text-ink-700"><strong>Medications:</strong> {rx.medications}</p>
                      <p className="mt-1 whitespace-pre-line text-xs text-ink-600"><strong>Dosage:</strong> {rx.dosageInstructions}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}

          {tab === 'availability' && (
            <form onSubmit={handleSaveAvailability} className="mt-6 max-w-3xl space-y-6 rounded-xl border border-line-200 bg-white p-6">
              <div>
                <h2 className="font-display text-base font-semibold text-ink-900">Available Days</h2>
                <div className="mt-3 flex flex-wrap gap-2">
                  {ALL_WEEKDAYS.map((day) => {
                    const active = availDays.includes(day);
                    return (
                      <button
                        key={day}
                        type="button"
                        onClick={() => toggleItem(availDays, day, setAvailDays)}
                        className={`rounded-lg border px-3.5 py-2 text-xs font-medium transition-colors ${
                          active ? 'border-clinical-600 bg-clinical-600 text-white' : 'border-line-200 bg-white text-ink-700 hover:bg-surface-50'
                        }`}
                      >
                        {day}
                      </button>
                    );
                  })}
                </div>
              </div>

              <div>
                <h2 className="font-display text-base font-semibold text-ink-900">30-Minute Consultation Slots</h2>
                <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-6">
                  {STANDARD_TIME_SLOTS.map((slot) => {
                    const active = availSlots.includes(slot);
                    return (
                      <button
                        key={slot}
                        type="button"
                        onClick={() => toggleItem(availSlots, slot, setAvailSlots)}
                        className={`rounded-lg border px-2.5 py-2 text-xs font-medium tabular-nums transition-colors ${
                          active ? 'border-clinical-600 bg-clinical-600 text-white' : 'border-line-200 bg-white text-ink-700 hover:bg-surface-50'
                        }`}
                      >
                        {formatTimeSlot(slot)}
                      </button>
                    );
                  })}
                </div>
              </div>

              <button type="submit" className={BTN_PRIMARY}>Save OPD Availability</button>
            </form>
          )}

          {tab === 'notifications' && (
            <div className="mt-6 space-y-4">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={async () => {
                    if (!token) return;
                    await api.markNotificationsRead(token);
                    setData(await api.getDoctorDashboard(token));
                  }}
                  className={BTN_SECONDARY}
                >
                  Mark all as read
                </button>
              )}
              <div className="divide-y divide-line-200 rounded-xl border border-line-200 bg-white">
                {data.notifications.length === 0 ? (
                  <p className="p-8 text-center text-sm text-ink-500">No notifications yet.</p>
                ) : (
                  data.notifications.map((n) => (
                    <div key={n.notificationId} className={`p-4 ${n.isRead ? '' : 'bg-clinical-50/40'}`}>
                      <div className="flex justify-between gap-4">
                        <p className="text-sm font-semibold text-ink-900">{n.title}</p>
                        <span className="text-xs text-ink-500">{formatDateTime(n.createdAt)}</span>
                      </div>
                      <p className="mt-1 text-sm text-ink-600">{n.message}</p>
                    </div>
                  ))
                )}
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}
