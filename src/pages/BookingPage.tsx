import { AlertCircle, ArrowRight, CheckCircle2, Clock } from 'lucide-react';
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { PageMeta } from '../components/PageMeta';
import { useAuth } from '../context/AuthContext';
import { useHospital } from '../context/HospitalContext';
import { useUI } from '../context/UIContext';
import { useRouter } from '../hooks/useRouter';
import { api, type SlotAvailabilityResponse } from '../services/api';
import { BTN_PRIMARY, BTN_SECONDARY, INPUT_CLASS, LABEL_CLASS } from '../styles/theme';
import type { Appointment } from '../types/hospital';
import { formatCurrency, formatDate, formatDaysCompact, formatTimeSlot, getTodayDateInput } from '../utils/format';
import { validateEmail, validatePhone } from '../utils/validation';

export function BookingPage() {
  const { catalog } = useHospital();
  const { user, token } = useAuth();
  const { route, navigate } = useRouter();
  const { openAssistant } = useUI();

  const [patientName, setPatientName] = useState(user?.role === 'patient' ? user.fullName : '');
  const [age, setAge] = useState('');
  const [gender, setGender] = useState('Male');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState(user?.role === 'patient' ? user.email : '');
  const [departmentId, setDepartmentId] = useState(route.params.departmentId || '');
  const [doctorId, setDoctorId] = useState(route.params.doctorId || '');
  const [appointmentDate, setAppointmentDate] = useState(() => getTodayDateInput());
  const [timeSlot, setTimeSlot] = useState('');
  const [reason, setReason] = useState('');
  const [consentAccepted, setConsentAccepted] = useState(false);

  const [slotsData, setSlotsData] = useState<SlotAvailabilityResponse | null>(null);
  const [loadingSlots, setLoadingSlots] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmation, setConfirmation] = useState<{ appointment: Appointment; consultationFee: number } | null>(null);

  // Pre-fill signed-in patient profile once
  useEffect(() => {
    if (user?.role === 'patient' && token) {
      api
        .getPatientDashboard(token)
        .then((res) => {
          setPatientName((prev) => prev || res.profile.fullName);
          setEmail((prev) => prev || res.profile.email);
          setPhone((prev) => prev || res.profile.phone);
          setAge((prev) => prev || String(res.profile.age));
          setGender(res.profile.gender || 'Male');
        })
        .catch(() => undefined);
    }
  }, [user, token]);

  // Sync department when doctorId is passed via URL
  useEffect(() => {
    if (!catalog) return;
    if (route.params.doctorId) {
      const doc = catalog.doctors.find((d) => d.doctorId === route.params.doctorId);
      if (doc) {
        setDepartmentId(doc.departmentId);
        setDoctorId(doc.doctorId);
        return;
      }
    }
    if (route.params.departmentId) {
      setDepartmentId(route.params.departmentId);
    }
  }, [catalog, route.params.doctorId, route.params.departmentId]);

  const availableDoctors = useMemo(() => {
    if (!catalog) return [];
    if (!departmentId) return catalog.doctors;
    return catalog.doctors.filter((d) => d.departmentId === departmentId);
  }, [catalog, departmentId]);

  const selectedDoctor = useMemo(() => {
    if (!catalog || !doctorId) return null;
    return catalog.doctors.find((d) => d.doctorId === doctorId) || null;
  }, [catalog, doctorId]);

  // Fetch live slot availability when doctor or date changes
  useEffect(() => {
    if (!doctorId || !appointmentDate) {
      setSlotsData(null);
      setTimeSlot('');
      return;
    }
    let cancelled = false;
    setLoadingSlots(true);
    setTimeSlot('');
    api
      .getSlots(doctorId, appointmentDate)
      .then((data) => {
        if (!cancelled) setSlotsData(data);
      })
      .catch(() => {
        if (!cancelled) setSlotsData(null);
      })
      .finally(() => {
        if (!cancelled) setLoadingSlots(false);
      });
    return () => {
      cancelled = true;
    };
  }, [doctorId, appointmentDate]);

  const handleDepartmentChange = (nextDeptId: string) => {
    setDepartmentId(nextDeptId);
    if (nextDeptId && doctorId) {
      const match = catalog?.doctors.find((d) => d.doctorId === doctorId && d.departmentId === nextDeptId);
      if (!match) setDoctorId('');
    }
  };

  const handleDoctorChange = (nextDoctorId: string) => {
    setDoctorId(nextDoctorId);
    const doc = catalog?.doctors.find((d) => d.doctorId === nextDoctorId);
    if (doc) setDepartmentId(doc.departmentId);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);

    if (patientName.trim().length < 2) return setError('Please enter the patient full name.');
    const ageNum = Number(age);
    if (!Number.isFinite(ageNum) || ageNum < 0 || ageNum > 120) return setError('Please enter a valid age.');
    if (!validatePhone(phone)) return setError('Please enter a valid mobile number.');
    if (!validateEmail(email)) return setError('Please enter a valid email address.');
    if (!departmentId) return setError('Please select a department.');
    if (!doctorId) return setError('Please select a doctor.');
    if (!appointmentDate) return setError('Please choose an appointment date.');
    if (!timeSlot) return setError('Please select an available time slot.');
    if (reason.trim().length < 4) return setError('Please briefly describe the reason for your visit.');
    if (!consentAccepted) return setError('Please confirm the privacy and consent checkbox.');

    setSubmitting(true);
    try {
      const res = await api.bookAppointment(
        {
          patientName: patientName.trim(),
          age: ageNum,
          gender,
          phone: phone.trim(),
          email: email.trim(),
          departmentId,
          doctorId,
          appointmentDate,
          timeSlot,
          reason: reason.trim(),
          consentAccepted,
        },
        token,
      );
      setConfirmation(res);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to complete booking.');
      // Refresh slots in case another patient booked the slot simultaneously
      if (doctorId && appointmentDate) {
        api.getSlots(doctorId, appointmentDate).then(setSlotsData).catch(() => undefined);
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleCancelBooked = async () => {
    if (!confirmation || !token || user?.role !== 'patient') return;
    try {
      const res = await api.cancelPatientAppointment(token, confirmation.appointment.appointmentId);
      setConfirmation({ ...confirmation, appointment: res.appointment });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to cancel appointment.');
    }
  };

  if (confirmation) {
    const { appointment, consultationFee } = confirmation;
    const isCancelled = appointment.status === 'Cancelled';

    return (
      <div className="bg-surface-50 py-14 lg:py-20">
        <PageMeta title="Appointment Confirmation" description="Your Niramaya Hospital appointment confirmation." />
        <div className="mx-auto max-w-2xl px-4 sm:px-6">
          <div className="rounded-2xl border border-line-200 bg-white p-6 sm:p-10">
            <div className={`inline-flex h-12 w-12 items-center justify-center rounded-xl ${isCancelled ? 'bg-red-50 text-red-700' : 'bg-sage-50 text-sage-700'}`}>
              <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold tracking-tight text-ink-900 sm:text-3xl">
              {isCancelled ? 'Appointment Cancelled' : 'Appointment Confirmed'}
            </h1>
            <p className="mt-2 text-sm text-ink-600">
              {isCancelled
                ? 'This time slot has been released back to the schedule.'
                : 'Please save your unique appointment ID and arrive 15 minutes before your scheduled slot with prior medical records.'}
            </p>

            <dl className="mt-6 divide-y divide-line-200 border-t border-b border-line-200 text-sm">
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-ink-500">Appointment ID</dt>
                <dd className="font-mono font-semibold text-clinical-700">{appointment.appointmentId}</dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-ink-500">Status</dt>
                <dd className={isCancelled ? 'font-medium text-red-700' : 'font-medium text-sage-700'}>
                  {appointment.status}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-ink-500">Patient</dt>
                <dd className="text-right text-ink-900">
                  {appointment.patientName} ({appointment.age} yrs, {appointment.gender})
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-ink-500">Department</dt>
                <dd className="text-ink-900">{appointment.departmentName}</dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-ink-500">Doctor</dt>
                <dd className="font-medium text-ink-900">{appointment.doctorName}</dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-ink-500">Date & Time</dt>
                <dd className="font-mono text-ink-900 tabular-nums">
                  {formatDate(appointment.appointmentDate)} · {formatTimeSlot(appointment.timeSlot)}
                </dd>
              </div>
              <div className="flex justify-between gap-4 py-3">
                <dt className="text-ink-500">Consultation Fee</dt>
                <dd className="font-mono font-medium text-ink-900 tabular-nums">
                  {formatCurrency(consultationFee)} (payable at reception)
                </dd>
              </div>
            </dl>

            {error && <p className="mt-4 text-sm text-red-700">{error}</p>}

            <div className="mt-7 flex flex-wrap gap-3">
              {user?.role === 'patient' ? (
                <>
                  <button type="button" onClick={() => navigate('/portal/patient')} className={BTN_PRIMARY}>
                    View in Patient Portal
                  </button>
                  {!isCancelled && (
                    <button
                      type="button"
                      onClick={() => void handleCancelBooked()}
                      className="rounded-lg border border-red-200 px-4 py-2.5 text-sm font-medium text-red-700 hover:bg-red-50"
                    >
                      Cancel Appointment
                    </button>
                  )}
                </>
              ) : (
                <button type="button" onClick={() => navigate('/portal', { role: 'patient', mode: 'register' })} className={BTN_PRIMARY}>
                  Create Patient Account
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setConfirmation(null);
                  setTimeSlot('');
                  setReason('');
                }}
                className={BTN_SECONDARY}
              >
                Book Another Visit
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-surface-50 py-12 lg:py-16">
      <PageMeta
        title="Book Appointment"
        description="Schedule an online outpatient consultation at Niramaya Hospital with live slot availability and instant confirmation."
      />

      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="max-w-2xl">
          <p className="text-sm font-medium text-clinical-700">Online Appointment Booking</p>
          <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">
            Schedule your consultation
          </h1>
          <p className="mt-3 text-base text-ink-600">
            Select a department, doctor, and verified open time slot. Already-booked slots are locked automatically to prevent double bookings.
          </p>
        </div>

        <div className="mt-10 grid items-start gap-8 lg:grid-cols-12">
          <form
            onSubmit={handleSubmit}
            className="space-y-8 rounded-2xl border border-line-200 bg-white p-6 sm:p-8 lg:col-span-8"
          >
            {error && (
              <div className="flex items-start gap-2.5 rounded-lg border border-red-200 bg-red-50 p-3.5 text-sm text-red-800">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <span>{error}</span>
              </div>
            )}

            {/* Step 1: Doctor & Schedule */}
            <div>
              <h2 className="font-display text-base font-semibold text-ink-900">01. Department, Doctor & Slot</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="book-dept" className={LABEL_CLASS}>Department</label>
                  <select
                    id="book-dept"
                    value={departmentId}
                    onChange={(e) => handleDepartmentChange(e.target.value)}
                    required
                    className={INPUT_CLASS}
                  >
                    <option value="">Select department</option>
                    {catalog?.departments.map((d) => (
                      <option key={d.departmentId} value={d.departmentId}>{d.name}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="book-doctor" className={LABEL_CLASS}>Doctor</label>
                  <select
                    id="book-doctor"
                    value={doctorId}
                    onChange={(e) => handleDoctorChange(e.target.value)}
                    required
                    className={INPUT_CLASS}
                  >
                    <option value="">Select doctor</option>
                    {availableDoctors.map((doc) => (
                      <option key={doc.doctorId} value={doc.doctorId}>
                        {doc.fullName} ({formatCurrency(doc.consultationFee)})
                      </option>
                    ))}
                  </select>
                </div>

                <div className="sm:col-span-2">
                  <label htmlFor="book-date" className={LABEL_CLASS}>Appointment Date</label>
                  <input
                    id="book-date"
                    type="date"
                    min={getTodayDateInput()}
                    value={appointmentDate}
                    onChange={(e) => setAppointmentDate(e.target.value)}
                    required
                    className={INPUT_CLASS}
                  />
                  {selectedDoctor && (
                    <p className="mt-1.5 text-xs text-ink-500">
                      {selectedDoctor.fullName} consults on: {formatDaysCompact(selectedDoctor.availableDays)}
                    </p>
                  )}
                </div>
              </div>

              {/* Slot Picker */}
              <div className="mt-5">
                <p className={LABEL_CLASS}>Available Time Slot</p>
                {!doctorId ? (
                  <p className="rounded-lg border border-dashed border-line-200 bg-surface-50 px-4 py-4 text-sm text-ink-500">
                    Choose a doctor above to inspect live available time slots.
                  </p>
                ) : loadingSlots ? (
                  <p className="text-sm text-ink-500">Checking live schedule…</p>
                ) : slotsData && !slotsData.isDayAvailable ? (
                  <p className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
                    {selectedDoctor?.fullName} is not scheduled on {slotsData.weekday}s. Please pick another date.
                  </p>
                ) : slotsData ? (
                  <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5">
                    {slotsData.allSlots.map((slot) => {
                      const isBooked = slotsData.bookedSlots.includes(slot);
                      const isSelected = timeSlot === slot;
                      return (
                        <button
                          key={slot}
                          type="button"
                          disabled={isBooked}
                          onClick={() => setTimeSlot(slot)}
                          className={`flex items-center justify-center gap-1 rounded-lg border px-2.5 py-2.5 text-xs font-medium tabular-nums transition-colors ${
                            isBooked
                              ? 'cursor-not-allowed border-line-200 bg-surface-100 text-ink-500 line-through opacity-60'
                              : isSelected
                                ? 'border-clinical-600 bg-clinical-600 text-white'
                                : 'border-line-200 bg-white text-ink-900 hover:border-clinical-600 hover:bg-clinical-50'
                          }`}
                        >
                          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{formatTimeSlot(slot)}</span>
                        </button>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-ink-500">Select a date to view slots.</p>
                )}
              </div>
            </div>

            {/* Step 2: Patient Details */}
            <div className="border-t border-line-200 pt-7">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="font-display text-base font-semibold text-ink-900">02. Patient Details</h2>
                {!user && (
                  <button
                    type="button"
                    onClick={() => navigate('/portal', { role: 'patient' })}
                    className="text-xs font-medium text-clinical-700 hover:underline"
                  >
                    Sign in to track booking in Patient Portal
                  </button>
                )}
              </div>

              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label htmlFor="book-name" className={LABEL_CLASS}>Patient Full Name</label>
                  <input
                    id="book-name"
                    type="text"
                    value={patientName}
                    onChange={(e) => setPatientName(e.target.value)}
                    placeholder="e.g. Rajesh Sharma"
                    required
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="book-age" className={LABEL_CLASS}>Age (years)</label>
                  <input
                    id="book-age"
                    type="number"
                    min={0}
                    max={120}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="38"
                    required
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="book-gender" className={LABEL_CLASS}>Gender</label>
                  <select
                    id="book-gender"
                    value={gender}
                    onChange={(e) => setGender(e.target.value)}
                    required
                    className={INPUT_CLASS}
                  >
                    <option value="Male">Male</option>
                    <option value="Female">Female</option>
                    <option value="Other">Other</option>
                    <option value="Prefer not to say">Prefer not to say</option>
                  </select>
                </div>
                <div>
                  <label htmlFor="book-phone" className={LABEL_CLASS}>Mobile Number</label>
                  <input
                    id="book-phone"
                    type="tel"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder="+91 98100 00000"
                    required
                    className={INPUT_CLASS}
                  />
                </div>
                <div>
                  <label htmlFor="book-email" className={LABEL_CLASS}>Email Address</label>
                  <input
                    id="book-email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@example.com"
                    required
                    className={INPUT_CLASS}
                  />
                </div>
                <div className="sm:col-span-2">
                  <label htmlFor="book-reason" className={LABEL_CLASS}>Reason for Appointment</label>
                  <textarea
                    id="book-reason"
                    rows={3}
                    value={reason}
                    onChange={(e) => setReason(e.target.value)}
                    placeholder="Briefly mention your main concern or whether this is a routine follow-up…"
                    required
                    maxLength={600}
                    className={INPUT_CLASS}
                  />
                </div>
              </div>

              <label className="mt-5 flex items-start gap-3 text-xs leading-relaxed text-ink-600">
                <input
                  type="checkbox"
                  checked={consentAccepted}
                  onChange={(e) => setConsentAccepted(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-line-200 text-clinical-600 focus:ring-clinical-600"
                />
                <span>
                  I consent to Niramaya Hospital storing these details to coordinate my appointment and confirm I have read the{' '}
                  <button
                    type="button"
                    onClick={() => navigate('/privacy')}
                    className="font-medium text-clinical-700 underline"
                  >
                    Privacy Policy
                  </button>
                  . For medical emergencies, I will call 112 instead of submitting this form.
                </span>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-line-200 pt-6">
              <p className="text-xs text-ink-500">No advance payment required online. Pay at reception.</p>
              <button type="submit" disabled={submitting} className={BTN_PRIMARY}>
                <span>{submitting ? 'Confirming Slot…' : 'Confirm Appointment'}</span>
                <ArrowRight className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>
          </form>

          {/* Booking Summary Sidebar */}
          <aside className="space-y-6 lg:col-span-4">
            <div className="rounded-2xl border border-line-200 bg-white p-6">
              <h2 className="font-display text-base font-semibold text-ink-900">Booking Summary</h2>
              {selectedDoctor ? (
                <dl className="mt-4 space-y-3 border-t border-line-200 pt-4 text-sm">
                  <div>
                    <dt className="text-xs text-ink-500">Doctor</dt>
                    <dd className="font-medium text-ink-900">{selectedDoctor.fullName}</dd>
                    <dd className="text-xs text-ink-600">{selectedDoctor.specialization}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Department</dt>
                    <dd className="text-ink-900">{selectedDoctor.departmentName}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Date</dt>
                    <dd className="text-ink-900">{formatDate(appointmentDate)}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-ink-500">Selected Slot</dt>
                    <dd className="font-mono text-ink-900 tabular-nums">
                      {timeSlot ? formatTimeSlot(timeSlot) : 'Not selected yet'}
                    </dd>
                  </div>
                  <div className="border-t border-line-200 pt-3">
                    <dt className="text-xs text-ink-500">Consultation Fee</dt>
                    <dd className="mt-0.5 font-display text-xl font-bold text-ink-900 tabular-nums">
                      {formatCurrency(selectedDoctor.consultationFee)}
                    </dd>
                  </div>
                </dl>
              ) : (
                <p className="mt-3 text-sm text-ink-600">
                  Select a department and specialist to review fee and schedule details here.
                </p>
              )}
            </div>

            <div className="rounded-2xl border border-line-200 bg-clinical-50/70 p-6">
              <h3 className="font-display text-sm font-semibold text-ink-900">Not sure which specialist?</h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-600">
                Our bilingual AI Health Assistant can suggest the right department based on general symptoms before you book.
              </p>
              <button
                type="button"
                onClick={() => openAssistant()}
                className="mt-4 text-sm font-medium text-clinical-700 hover:underline"
              >
                Ask Health Assistant
              </button>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}
