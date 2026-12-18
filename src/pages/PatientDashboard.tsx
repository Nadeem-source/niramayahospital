import { Bell, Calendar, ExternalLink, FileText, LogOut, Pill, Plus, User } from 'lucide-react';
import { useCallback, useEffect, useState, type FormEvent } from 'react';
import { PageMeta } from '../components/PageMeta';
import { useAuth } from '../context/AuthContext';
import { useRouter } from '../hooks/useRouter';
import { api, type PatientDashboardResponse } from '../services/api';
import { APPOINTMENT_STATUS_TEXT_CLASS, BTN_PRIMARY, BTN_SECONDARY, INPUT_CLASS, LABEL_CLASS } from '../styles/theme';
import { formatDate, formatDateTime, formatTimeSlot, getTodayDateInput } from '../utils/format';
import { isSafeExternalUrl } from '../utils/validation';

type PatientTab = 'overview' | 'appointments' | 'reports' | 'prescriptions' | 'notifications' | 'profile';

export function PatientDashboard() {
  const { user, token, logout } = useAuth();
  const { navigate } = useRouter();
  const [tab, setTab] = useState<PatientTab>('overview');
  const [data, setData] = useState<PatientDashboardResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [apptFilter, setApptFilter] = useState<'upcoming' | 'all'>('upcoming');
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState<string | null>(null);

  const [profileForm, setProfileForm] = useState({
    fullName: '',
    age: '',
    gender: 'Male',
    phone: '',
    bloodGroup: '',
    address: '',
    emergencyContact: '',
    allergies: '',
  });

  const loadDashboard = useCallback(async () => {
    if (!token) return;
    try {
      setError(null);
      const res = await api.getPatientDashboard(token);
      setData(res);
      setProfileForm({
        fullName: res.profile.fullName,
        age: String(res.profile.age),
        gender: res.profile.gender,
        phone: res.profile.phone,
        bloodGroup: res.profile.bloodGroup,
        address: res.profile.address,
        emergencyContact: res.profile.emergencyContact,
        allergies: res.profile.allergies,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load your portal.');
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => {
    if (!user || user.role !== 'patient' || !token) {
      navigate('/portal', { role: 'patient' });
      return;
    }
    void loadDashboard();
  }, [user, token, navigate, loadDashboard]);

  const handleCancel = async (appointmentId: string) => {
    if (!token) return;
    try {
      await api.cancelPatientAppointment(token, appointmentId);
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel appointment.');
    }
  };

  const handleMarkAllRead = async () => {
    if (!token) return;
    await api.markNotificationsRead(token).catch(() => undefined);
    await loadDashboard();
  };

  const handleSaveProfile = async (e: FormEvent) => {
    e.preventDefault();
    if (!token) return;
    setSavingProfile(true);
    setProfileMsg(null);
    try {
      await api.updatePatientProfile(token, {
        fullName: profileForm.fullName,
        age: Number(profileForm.age),
        gender: profileForm.gender,
        phone: profileForm.phone,
        bloodGroup: profileForm.bloodGroup,
        address: profileForm.address,
        emergencyContact: profileForm.emergencyContact,
        allergies: profileForm.allergies,
      });
      setProfileMsg('Profile saved.');
      await loadDashboard();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to save profile.');
    } finally {
      setSavingProfile(false);
    }
  };

  if (loading || !data) {
    return (
      <div className="mx-auto max-w-6xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-sm text-ink-500">{error || 'Loading your patient portal…'}</p>
      </div>
    );
  }

  const today = getTodayDateInput();
  const upcoming = data.appointments.filter(
    (a) => a.appointmentDate >= today && a.status !== 'Cancelled' && a.status !== 'Completed',
  );
  const visibleAppointments = apptFilter === 'upcoming' ? upcoming : data.appointments;
  const unreadCount = data.notifications.filter((n) => !n.isRead).length;

  const navItems: Array<{ id: PatientTab; label: string; icon: typeof Calendar; count?: number }> = [
    { id: 'overview', label: 'Overview', icon: Calendar },
    { id: 'appointments', label: 'Appointments', icon: Calendar, count: data.appointments.length },
    { id: 'reports', label: 'Medical Reports', icon: FileText, count: data.reports.length },
    { id: 'prescriptions', label: 'Prescriptions', icon: Pill, count: data.prescriptions.length },
    { id: 'notifications', label: 'Notifications', icon: Bell, count: unreadCount || undefined },
    { id: 'profile', label: 'Profile', icon: User },
  ];

  return (
    <div className="min-h-[calc(100vh-4rem)] bg-surface-50">
      <PageMeta title="Patient Portal" description="Manage your appointments, medical reports, prescriptions, and profile." />

      <div className="mx-auto grid max-w-7xl lg:grid-cols-12">
        {/* Sidebar */}
        <aside className="border-b border-line-200 bg-white p-5 lg:col-span-3 lg:min-h-[calc(100vh-4rem)] lg:border-r lg:border-b-0">
          <div className="border-b border-line-200 pb-4">
            <p className="text-xs text-ink-500">Patient Portal</p>
            <p className="mt-0.5 truncate font-display text-base font-bold text-ink-900">{data.profile.fullName}</p>
            <p className="truncate font-mono text-xs text-ink-500">{data.profile.patientId}</p>
          </div>

          <nav className="mt-4 flex flex-wrap gap-1 lg:flex-col">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = tab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setTab(item.id)}
                  className={`flex items-center justify-between gap-2 rounded-lg px-3 py-2.5 text-sm font-medium transition-colors lg:w-full ${
                    active ? 'bg-clinical-50 text-clinical-700' : 'text-ink-600 hover:bg-surface-50 hover:text-ink-900'
                  }`}
                >
                  <span className="inline-flex items-center gap-2.5">
                    <Icon className="h-4 w-4 shrink-0" aria-hidden="true" />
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
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Sign Out</span>
            </button>
          </div>
        </aside>

        {/* Main Workspace */}
        <main className="p-5 sm:p-8 lg:col-span-9">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-line-200 pb-5">
            <div>
              <p className="text-xs text-ink-500">Patient Portal / <span className="capitalize">{tab}</span></p>
              <h1 className="mt-1 font-display text-2xl font-bold text-ink-900 capitalize">
                {tab === 'overview' ? `Welcome, ${data.profile.fullName.split(' ')[0]}` : tab.replace('-', ' ')}
              </h1>
            </div>
            <button type="button" onClick={() => navigate('/book')} className={BTN_PRIMARY}>
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Book Appointment</span>
            </button>
          </div>

          {error && (
            <div className="mt-5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">{error}</div>
          )}

          {tab === 'overview' && (
            <div className="mt-6 space-y-8">
              <dl className="grid grid-cols-2 divide-x divide-y divide-line-200 overflow-hidden rounded-xl border border-line-200 bg-white sm:grid-cols-4 sm:divide-y-0">
                <div className="p-4">
                  <dt className="text-xs text-ink-500">Upcoming Visits</dt>
                  <dd className="mt-1 font-display text-2xl font-bold text-ink-900 tabular-nums">{upcoming.length}</dd>
                </div>
                <div className="p-4">
                  <dt className="text-xs text-ink-500">Total Appointments</dt>
                  <dd className="mt-1 font-display text-2xl font-bold text-ink-900 tabular-nums">{data.appointments.length}</dd>
                </div>
                <div className="p-4">
                  <dt className="text-xs text-ink-500">Medical Reports</dt>
                  <dd className="mt-1 font-display text-2xl font-bold text-ink-900 tabular-nums">{data.reports.length}</dd>
                </div>
                <div className="p-4">
                  <dt className="text-xs text-ink-500">Prescriptions</dt>
                  <dd className="mt-1 font-display text-2xl font-bold text-ink-900 tabular-nums">{data.prescriptions.length}</dd>
                </div>
              </dl>

              <section className="rounded-xl border border-line-200 bg-white p-5">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-base font-semibold text-ink-900">Next Upcoming Appointments</h2>
                  <button type="button" onClick={() => setTab('appointments')} className="text-xs font-medium text-clinical-700 hover:underline">
                    View all
                  </button>
                </div>
                {upcoming.length === 0 ? (
                  <p className="mt-4 text-sm text-ink-600">
                    You have no upcoming appointments scheduled yet. Click “Book Appointment” to choose a specialist and time slot.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-line-200">
                    {upcoming.slice(0, 3).map((appt) => (
                      <div key={appt.appointmentId} className="flex flex-wrap items-center justify-between gap-4 py-3.5 text-sm">
                        <div>
                          <p className="font-medium text-ink-900">{appt.doctorName} · {appt.departmentName}</p>
                          <p className="font-mono text-xs text-ink-500 tabular-nums">
                            {appt.appointmentId} · {formatDate(appt.appointmentDate)} at {formatTimeSlot(appt.timeSlot)}
                          </p>
                        </div>
                        <div className="flex items-center gap-4 text-xs">
                          <span className={APPOINTMENT_STATUS_TEXT_CLASS[appt.status]}>{appt.status}</span>
                          <button
                            type="button"
                            onClick={() => void handleCancel(appt.appointmentId)}
                            className="font-medium text-red-700 hover:underline"
                          >
                            Cancel
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          )}

          {tab === 'appointments' && (
            <div className="mt-6 space-y-4">
              <div className="inline-flex rounded-lg border border-line-200 bg-white p-1">
                <button
                  type="button"
                  onClick={() => setApptFilter('upcoming')}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium ${apptFilter === 'upcoming' ? 'bg-clinical-600 text-white' : 'text-ink-600'}`}
                >
                  Upcoming ({upcoming.length})
                </button>
                <button
                  type="button"
                  onClick={() => setApptFilter('all')}
                  className={`rounded-md px-3.5 py-1.5 text-xs font-medium ${apptFilter === 'all' ? 'bg-clinical-600 text-white' : 'text-ink-600'}`}
                >
                  All History ({data.appointments.length})
                </button>
              </div>

              <div className="overflow-x-auto rounded-xl border border-line-200 bg-white">
                {visibleAppointments.length === 0 ? (
                  <p className="p-8 text-center text-sm text-ink-500">No appointments in this view.</p>
                ) : (
                  <table className="w-full text-left text-sm">
                    <thead className="border-b border-line-200 bg-surface-50 text-xs font-medium text-ink-600">
                      <tr>
                        <th className="px-4 py-3">ID & Date</th>
                        <th className="px-4 py-3">Doctor & Dept</th>
                        <th className="px-4 py-3">Reason / Notes</th>
                        <th className="px-4 py-3">Status</th>
                        <th className="px-4 py-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-line-200 text-xs">
                      {visibleAppointments.map((appt) => (
                        <tr key={appt.appointmentId} className="align-top">
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <p className="font-mono font-medium text-ink-900">{appt.appointmentId}</p>
                            <p className="font-mono text-ink-500 tabular-nums">
                              {formatDate(appt.appointmentDate)} · {formatTimeSlot(appt.timeSlot)}
                            </p>
                          </td>
                          <td className="px-4 py-3.5">
                            <p className="font-medium text-ink-900">{appt.doctorName}</p>
                            <p className="text-ink-500">{appt.departmentName}</p>
                          </td>
                          <td className="max-w-xs px-4 py-3.5 text-ink-600">
                            <p>{appt.reason}</p>
                            {appt.consultationNotes && (
                              <p className="mt-1.5 text-ink-800">
                                <strong className="font-medium">Doctor note:</strong> {appt.consultationNotes}
                              </p>
                            )}
                            {appt.followUpDate && (
                              <p className="mt-1 text-clinical-700">Follow-up: {formatDate(appt.followUpDate)}</p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 whitespace-nowrap">
                            <span className={APPOINTMENT_STATUS_TEXT_CLASS[appt.status]}>{appt.status}</span>
                          </td>
                          <td className="px-4 py-3.5 text-right whitespace-nowrap">
                            {(appt.status === 'Pending' || appt.status === 'Confirmed') ? (
                              <button
                                type="button"
                                onClick={() => void handleCancel(appt.appointmentId)}
                                className="font-medium text-red-700 hover:underline"
                              >
                                Cancel
                              </button>
                            ) : (
                              <span className="text-ink-500">—</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                )}
              </div>
            </div>
          )}

          {tab === 'reports' && (
            <div className="mt-6 rounded-xl border border-line-200 bg-white">
              {data.reports.length === 0 ? (
                <p className="p-8 text-center text-sm text-ink-500">
                  No medical reports have been uploaded yet. Reports recorded by your authorized doctor appear here automatically.
                </p>
              ) : (
                <div className="divide-y divide-line-200">
                  {data.reports.map((rpt) => (
                    <div key={rpt.reportId} className="p-5">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 className="font-display text-base font-semibold text-ink-900">{rpt.title}</h2>
                        <span className="font-mono text-xs text-ink-500 tabular-nums">
                          {rpt.reportId} · {formatDate(rpt.reportDate)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink-500">
                        {rpt.category} · Ordered by {rpt.doctorName} · Visit {rpt.appointmentId}
                      </p>
                      <p className="mt-3 text-sm leading-relaxed text-ink-700">{rpt.summary}</p>
                      {isSafeExternalUrl(rpt.fileUrl) && (
                        <a
                          href={rpt.fileUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="mt-3 inline-flex items-center gap-1.5 text-xs font-medium text-clinical-700 hover:underline"
                        >
                          <span>Open attached report document</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'prescriptions' && (
            <div className="mt-6 rounded-xl border border-line-200 bg-white">
              {data.prescriptions.length === 0 ? (
                <p className="p-8 text-center text-sm text-ink-500">
                  No prescriptions recorded yet. Only your licensed physician can add prescriptions here.
                </p>
              ) : (
                <div className="divide-y divide-line-200">
                  {data.prescriptions.map((rx) => (
                    <div key={rx.prescriptionId} className="p-5 text-sm">
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <h2 className="font-display text-base font-semibold text-ink-900">{rx.diagnosisSummary}</h2>
                        <span className="font-mono text-xs text-ink-500 tabular-nums">
                          {rx.prescriptionId} · {formatDate(rx.prescribedDate)}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-ink-500">Prescribed by {rx.doctorName} · Visit {rx.appointmentId}</p>
                      <dl className="mt-4 grid gap-3 sm:grid-cols-2">
                        <div>
                          <dt className="text-xs font-medium text-ink-500">Medications</dt>
                          <dd className="mt-1 whitespace-pre-line text-ink-900">{rx.medications}</dd>
                        </div>
                        <div>
                          <dt className="text-xs font-medium text-ink-500">Dosage Instructions</dt>
                          <dd className="mt-1 whitespace-pre-line text-ink-900">{rx.dosageInstructions}</dd>
                        </div>
                      </dl>
                      {rx.advice && <p className="mt-3 text-xs text-ink-600"><strong className="text-ink-900">Advice:</strong> {rx.advice}</p>}
                      {rx.followUpDate && <p className="mt-1 text-xs font-medium text-clinical-700">Follow-up: {formatDate(rx.followUpDate)}</p>}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {tab === 'notifications' && (
            <div className="mt-6 space-y-4">
              {unreadCount > 0 && (
                <button type="button" onClick={() => void handleMarkAllRead()} className={BTN_SECONDARY}>
                  Mark all as read ({unreadCount})
                </button>
              )}
              <div className="divide-y divide-line-200 rounded-xl border border-line-200 bg-white">
                {data.notifications.length === 0 ? (
                  <p className="p-8 text-center text-sm text-ink-500">No notifications yet.</p>
                ) : (
                  data.notifications.map((n) => (
                    <div key={n.notificationId} className={`p-4 ${n.isRead ? 'bg-white' : 'bg-clinical-50/40'}`}>
                      <div className="flex items-baseline justify-between gap-4">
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

          {tab === 'profile' && (
            <form onSubmit={handleSaveProfile} className="mt-6 max-w-2xl space-y-4 rounded-xl border border-line-200 bg-white p-6">
              {profileMsg && <p className="text-sm font-medium text-sage-700">{profileMsg}</p>}
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="prof-name" className={LABEL_CLASS}>Full Name</label>
                  <input id="prof-name" type="text" required value={profileForm.fullName} onChange={(e) => setProfileForm({ ...profileForm, fullName: e.target.value })} className={INPUT_CLASS} />
                </div>
                <div>
                  <label htmlFor="prof-phone" className={LABEL_CLASS}>Phone</label>
                  <input id="prof-phone" type="tel" required value={profileForm.phone} onChange={(e) => setProfileForm({ ...profileForm, phone: e.target.value })} className={INPUT_CLASS} />
                </div>
                <div>
                  <label htmlFor="prof-age" className={LABEL_CLASS}>Age</label>
                  <input id="prof-age" type="number" min={0} max={120} required value={profileForm.age} onChange={(e) => setProfileForm({ ...profileForm, age: e.target.value })} className={INPUT_CLASS} />
                </div>
                <div>
                  <label htmlFor="prof-gender" className={LABEL_CLASS}>Gender</label>
                  <select id="prof-gender" value={profileForm.gender} onChange={(e) => setProfileForm({ ...profileForm, gender: e.target.value })} className={INPUT_CLASS}>
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="prof-bg" className={LABEL_CLASS}>Blood Group</label>
                  <input id="prof-bg" type="text" value={profileForm.bloodGroup} onChange={(e) => setProfileForm({ ...profileForm, bloodGroup: e.target.value })} placeholder="e.g. O+" className={INPUT_CLASS} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="prof-addr" className={LABEL_CLASS}>Address</label>
                  <input id="prof-addr" type="text" value={profileForm.address} onChange={(e) => setProfileForm({ ...profileForm, address: e.target.value })} className={INPUT_CLASS} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="prof-emg" className={LABEL_CLASS}>Emergency Contact</label>
                  <input id="prof-emg" type="text" value={profileForm.emergencyContact} onChange={(e) => setProfileForm({ ...profileForm, emergencyContact: e.target.value })} placeholder="Name & phone number" className={INPUT_CLASS} />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="prof-allergy" className={LABEL_CLASS}>Known Allergies</label>
                  <input id="prof-allergy" type="text" value={profileForm.allergies} onChange={(e) => setProfileForm({ ...profileForm, allergies: e.target.value })} placeholder="None reported" className={INPUT_CLASS} />
                </div>
              </div>
              <button type="submit" disabled={savingProfile} className={BTN_PRIMARY}>
                {savingProfile ? 'Saving…' : 'Save Profile'}
              </button>
            </form>
          )}
        </main>
      </div>
    </div>
  );
}
