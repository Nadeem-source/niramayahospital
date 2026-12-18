import { PageMeta } from '../components/PageMeta';
import { useHospital } from '../context/HospitalContext';

const SHEETS = [
  ['1. Patients', 'patientId, fullName, age, gender, phone, email, bloodGroup, address, emergencyContact, allergies, consentAccepted, passwordHash, createdAt, updatedAt'],
  ['2. Doctors', 'doctorId, fullName, email, phone, departmentId, departmentName, specialization, qualifications, experienceYears, consultationFee, languages, availableDays, timeSlots, bio, photoUrl, isFeatured, isActive, passwordHash, createdAt'],
  ['3. Departments', 'departmentId, name, slug, shortDescription, description, services, floorLocation, extension, headDoctorName, photoUrl, iconName, isActive, createdAt'],
  ['4. Appointments', 'appointmentId, patientId, patientName, age, gender, phone, email, departmentId, departmentName, doctorId, doctorName, appointmentDate, timeSlot, reason, status, consultationNotes, followUpDate, createdAt, updatedAt'],
  ['5. Doctor_Availability', 'availabilityId, doctorId, dayOfWeek, startTime, endTime, slotDurationMinutes, slots, isAvailable, updatedAt'],
  ['6. Medical_Reports', 'reportId, patientId, patientName, doctorId, doctorName, appointmentId, title, category, reportDate, summary, fileUrl, uploadedAt'],
  ['7. Prescriptions', 'prescriptionId, patientId, patientName, doctorId, doctorName, appointmentId, diagnosisSummary, medications, dosageInstructions, advice, followUpDate, prescribedDate'],
  ['8. Contact_Enquiries', 'enquiryId, fullName, email, phone, subject, message, status, aiCategory, aiUrgency, aiSummary, aiSuggestedDepartment, adminNotes, createdAt'],
  ['9. Notifications', 'notificationId, userId, userRole, title, message, isRead, createdAt'],
  ['10. Admin_Users', 'adminId, fullName, email, role, passwordHash, createdAt'],
  ['11. Hospital_Settings', 'key, value, updatedAt'],
  ['12. Audit_Logs', 'logId, timestamp, actorRole, actorEmail, action, entityType, entityId, details'],
];

const ENDPOINTS = [
  ['GET', '/api/public/catalog', 'Public', 'Returns settings, active departments, active doctors (no private fields), services, articles, and published testimonials.'],
  ['GET', '/api/public/slots?doctorId=&date=', 'Public', 'Returns open and booked time-slot strings for a doctor on a given date (no patient PII).'],
  ['POST', '/api/public/appointments', 'Public / Patient', 'Books an appointment inside a concurrency lock to prevent duplicate doctor+date+slot conflicts.'],
  ['POST', '/api/auth/claim-admin', 'First-Run Only', 'Creates the initial hashed administrator account when ADMIN_PASSWORD is unset and no admin exists.'],
  ['POST', '/api/auth/register', 'Public', 'Registers a new patient portal account with salted scrypt password hashing.'],
  ['POST', '/api/auth/login', 'Public', 'Authenticates patient, doctor, or admin and returns a server-verified Bearer token (kept in memory).'],
  ['GET', '/api/patient/dashboard', 'Patient', 'Returns strictly the authenticated patient’s profile, appointments, reports, prescriptions, and notifications.'],
  ['PATCH', '/api/patient/appointments/:id/cancel', 'Patient', 'Cancels an upcoming appointment owned by the signed-in patient.'],
  ['GET', '/api/doctor/dashboard', 'Doctor', 'Returns strictly appointments assigned to the signed-in doctor along with reports and prescriptions.'],
  ['PATCH', '/api/doctor/appointments/:id', 'Doctor', 'Updates status, consultation notes, and follow-up date for an assigned appointment.'],
  ['POST', '/api/doctor/reports', 'Doctor', 'Records an authorized medical report summary / HTTPS link for an assigned patient appointment.'],
  ['POST', '/api/doctor/prescriptions', 'Doctor', 'Records an authorized physician prescription for an assigned patient appointment.'],
  ['PATCH', '/api/doctor/availability', 'Doctor', 'Updates the doctor’s weekly working days and 30-minute consultation slots.'],
  ['GET', '/api/admin/overview', 'Admin', 'Returns live KPI statistics, doctors, departments, appointments, patients, enquiries, feedback, and audit logs.'],
  ['POST/PATCH/DELETE', '/api/admin/doctors', 'Admin', 'Full doctor CRUD including activating/resetting a doctor’s portal password.'],
  ['POST/PATCH/DELETE', '/api/admin/departments', 'Admin', 'Full department CRUD (blocks deletion while doctors remain assigned).'],
  ['POST', '/api/ai/chat', 'Public', 'Bilingual (EN/HI) Gemini healthcare guidance assistant with emergency keyword check and zero server retention.'],
  ['POST', '/api/ai/admin/report-summary', 'Admin', 'Generates an executive operational summary from anonymized aggregate hospital metrics.'],
];

export function SetupDocsPage() {
  const { catalog } = useHospital();

  return (
    <div className="bg-white py-12 lg:py-16">
      <PageMeta
        title="Google Sheets & API Setup Guide"
        description="Complete 12-sheet Google Sheets schema, Google Apps Script deployment guide, admin setup instructions, and REST API documentation."
      />
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <p className="text-sm font-medium text-clinical-700">Architecture & Documentation</p>
        <h1 className="mt-2 font-display text-3xl font-bold tracking-tight text-ink-900 sm:text-4xl">
          Google Sheets Backend & Setup Guide
        </h1>
        <p className="mt-3 max-w-3xl text-base text-ink-600">
          Current active data mode:{' '}
          <strong className="text-ink-900">
            {catalog?.dataSource === 'google_sheets' ? 'Connected to Google Sheets via Apps Script' : 'Built-in Persistent Demo Store (local server database)'}
          </strong>
          . Follow the steps below whenever you want to connect your own Google Spreadsheet.
        </p>

        <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950">
          <strong className="font-semibold">Important compliance note:</strong> Google Sheets is suitable for a prototype, clinic demo, or small-scale scheduling workflow. Google Sheets alone does not provide production-grade HIPAA or regulated healthcare compliance. Before storing live sensitive medical records at scale, migrate <code className="font-mono text-xs">server/store.ts</code> to a managed encrypted PostgreSQL / Cloud SQL database with strict audit and backup policies.
        </div>

        {/* Step-by-step setup */}
        <section className="mt-12 space-y-6">
          <h2 className="font-display text-2xl font-bold text-ink-900">1. Quick Setup Instructions</h2>
          <ol className="space-y-4 text-sm leading-relaxed text-ink-700 list-decimal pl-5">
            <li>
              <strong className="text-ink-900">Claim Administrator Access:</strong> Visit <code className="font-mono text-xs">/portal</code>, choose the <strong>Admin</strong> tab, and complete the one-time first-run administrator setup form. For production, set <code className="font-mono text-xs">ADMIN_EMAIL</code> and <code className="font-mono text-xs">ADMIN_PASSWORD</code> in server environment variables (Settings &gt; Secrets), which overrides any claimed password.
            </li>
            <li>
              <strong className="text-ink-900">Activate Doctor Logins:</strong> After signing in as Admin, open <strong>Doctors</strong>, click <strong>Edit / Set Password</strong> on any doctor (e.g., <code className="font-mono text-xs">tariq.rahman@niramayahospital.example</code>), and assign a secure 8+ character password. That doctor can then sign in on the Doctor tab.
            </li>
            <li>
              <strong className="text-ink-900">Create Your Google Sheet:</strong> Create a new Google Spreadsheet in Google Drive, open <strong>Extensions &gt; Apps Script</strong>, and paste the full code from <code className="font-mono text-xs">google-apps-script/Code.gs</code> in this repository.
            </li>
            <li>
              <strong className="text-ink-900">Initialize the 12 Sheets:</strong> In Apps Script, open <strong>Project Settings &gt; Script Properties</strong> and add <code className="font-mono text-xs">GAS_API_SECRET</code> (a long random string) and <code className="font-mono text-xs">SPREADSHEET_ID</code> (optional if bound to the sheet). Then run the <code className="font-mono text-xs">setupDatabase</code> function once to build all 12 sheets with headers and dropdown validations.
            </li>
            <li>
              <strong className="text-ink-900">Deploy Web App:</strong> Click <strong>Deploy &gt; New deployment &gt; Web app</strong>. Set <em>Execute as: Me</em> and <em>Who has access: Anyone</em> (your <code className="font-mono text-xs">GAS_API_SECRET</code> protects every call). Copy the Web App URL.
            </li>
            <li>
              <strong className="text-ink-900">Connect Server-Side:</strong> Add <code className="font-mono text-xs">GOOGLE_APPS_SCRIPT_URL</code> and <code className="font-mono text-xs">GAS_API_SECRET</code> in server environment secrets (never inside frontend <code className="font-mono text-xs">VITE_</code> variables). Use the <strong>Test Google Sheets Sync</strong> button inside the Admin Settings panel to confirm connectivity.
            </li>
          </ol>
        </section>

        {/* 12-sheet schema */}
        <section className="mt-14">
          <h2 className="font-display text-2xl font-bold text-ink-900">2. Google Sheets Database Schema (12 Sheets)</h2>
          <p className="mt-2 text-sm text-ink-600">
            Full column types, foreign keys, and validation rules are also saved in <code className="font-mono text-xs">google-apps-script/SHEETS_SCHEMA.md</code>.
          </p>
          <div className="mt-5 overflow-x-auto rounded-xl border border-line-200">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line-200 bg-surface-50 text-xs font-medium text-ink-600">
                <tr>
                  <th className="px-4 py-3 whitespace-nowrap">Sheet Name</th>
                  <th className="px-4 py-3">Columns (Ordered)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-200">
                {SHEETS.map(([sheet, cols]) => (
                  <tr key={sheet} className="align-top">
                    <td className="px-4 py-3 font-medium text-ink-900 whitespace-nowrap">{sheet}</td>
                    <td className="px-4 py-3 font-mono text-xs leading-relaxed text-ink-600">{cols}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        {/* REST API Reference */}
        <section className="mt-14">
          <h2 className="font-display text-2xl font-bold text-ink-900">3. Backend REST API Reference</h2>
          <p className="mt-2 text-sm text-ink-600">
            All browser calls target the Express server proxy (<code className="font-mono text-xs">/api/*</code>), keeping <code className="font-mono text-xs">GEMINI_API_KEY</code>, spreadsheet IDs, and <code className="font-mono text-xs">GAS_API_SECRET</code> strictly off the client.
          </p>
          <div className="mt-5 overflow-x-auto rounded-xl border border-line-200">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-line-200 bg-surface-50 text-xs font-medium text-ink-600">
                <tr>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Endpoint</th>
                  <th className="px-4 py-3">Access</th>
                  <th className="px-4 py-3">Purpose</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-line-200 text-xs">
                {ENDPOINTS.map(([method, endpoint, access, desc]) => (
                  <tr key={`${method}-${endpoint}`} className="align-top">
                    <td className="px-4 py-3 font-mono font-medium text-clinical-700 whitespace-nowrap">{method}</td>
                    <td className="px-4 py-3 font-mono text-ink-900 whitespace-nowrap">{endpoint}</td>
                    <td className="px-4 py-3 text-ink-600 whitespace-nowrap">{access}</td>
                    <td className="px-4 py-3 text-ink-600 leading-relaxed">{desc}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
