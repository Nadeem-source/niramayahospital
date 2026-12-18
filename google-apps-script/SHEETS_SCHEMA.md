# Google Sheets Database Schema (12 Sheets)

> **Compliance Notice:** Google Sheets is intended for prototyping, demonstrations, and small-scale scheduling workflows. It does **not** by itself provide production-grade HIPAA, DISHA, or regulated healthcare compliance. For live clinical deployments at scale, migrate `server/store.ts` to an encrypted, audited relational database (e.g., PostgreSQL / Cloud SQL).

Run `setupDatabase()` inside `google-apps-script/Code.gs` to automatically create and format all 12 sheets with frozen header rows and dropdown validations.

---

## 1. `Patients`
Primary key: `patientId` (`PAT-...`)

| Column | Type | Required | Notes / Validation |
|---|---|---|---|
| `patientId` | String | Yes | Unique ID |
| `fullName` | String | Yes | Max 120 chars |
| `age` | Number | Yes | 0–120 |
| `gender` | String | Yes | Male, Female, Other, Prefer not to say |
| `phone` | String | Yes | 7–15 digits |
| `email` | String | Yes | Lowercase email; unique among registered accounts (non-empty `passwordHash`) |
| `bloodGroup` | String | No | e.g., `B+`, `O+` |
| `address` | String | No | Max 250 chars |
| `emergencyContact` | String | No | Name and phone |
| `allergies` | String | No | Optional patient-reported allergies |
| `consentAccepted` | Boolean | Yes | Privacy and booking consent |
| `passwordHash` | String | No | Salted `scrypt` hash (`salt:hash`); blank for guest bookings; never returned via API |
| `createdAt` | ISO-8601 | Yes | Creation timestamp |
| `updatedAt` | ISO-8601 | Yes | Last update timestamp |

## 2. `Doctors`
Primary key: `doctorId` (`DOC-...`) · Foreign key: `departmentId` → `Departments.departmentId`

| Column | Type | Required | Notes |
|---|---|---|---|
| `doctorId` | String | Yes | Unique ID |
| `fullName` | String | Yes | Doctor display name |
| `email` | String | Yes | Unique portal login email (stripped on public endpoints) |
| `phone` | String | No | Internal extension/phone (stripped on public endpoints) |
| `departmentId` | String | Yes | References `Departments` |
| `departmentName` | String | Yes | Denormalized display label |
| `specialization` | String | Yes | Sub-specialty |
| `qualifications` | String | Yes | Degrees (e.g., `MBBS, MD, DM`) |
| `experienceYears` | Number | Yes | 0–70 |
| `consultationFee` | Number | Yes | INR |
| `languages` | String | No | Comma-separated |
| `availableDays` | String | Yes | Comma-separated weekdays |
| `timeSlots` | String | Yes | Comma-separated `HH:MM` 24-hour slots |
| `bio` | String | No | Short clinical biography |
| `photoUrl` | String | No | Verified male-only asset path or blank for monogram card |
| `isFeatured` | Boolean | Yes | Shows on homepage |
| `isActive` | Boolean | Yes | Controls public visibility |
| `passwordHash` | String | No | Salted `scrypt` hash; set by Admin to activate doctor portal login |
| `createdAt` | ISO-8601 | Yes | Creation timestamp |

## 3. `Departments`
Primary key: `departmentId` (`DEPT-...`)

| Column | Type | Required | Notes |
|---|---|---|---|
| `departmentId` | String | Yes | Unique ID |
| `name` | String | Yes | Department title |
| `slug` | String | Yes | Unique URL slug |
| `shortDescription` | String | Yes | Card summary |
| `description` | String | Yes | Full overview |
| `services` | String | No | Comma-separated service list |
| `floorLocation` | String | No | Campus wing/floor |
| `extension` | String | No | Desk phone extension |
| `headDoctorName` | String | No | Department head |
| `photoUrl` | String | No | Verified male-only asset path or blank |
| `iconName` | String | No | Lucide icon key |
| `isActive` | Boolean | Yes | Visibility flag |
| `createdAt` | ISO-8601 | Yes | Creation timestamp |

## 4. `Appointments`
Primary key: `appointmentId` (`NRM-YYYYMMDD-XXXX`) · Foreign keys: `patientId` → `Patients`, `doctorId` → `Doctors`, `departmentId` → `Departments`

Unique slot rule (enforced under lock): `(doctorId, appointmentDate, timeSlot)` where `status != 'Cancelled'`.

| Column | Type | Required | Notes / Validation |
|---|---|---|---|
| `appointmentId` | String | Yes | Unique confirmation code |
| `patientId` | String | Yes | References `Patients` |
| `patientName` | String | Yes | Snapshot at booking |
| `age` | Number | Yes | Snapshot at booking |
| `gender` | String | Yes | Snapshot at booking |
| `phone` | String | Yes | Contact phone |
| `email` | String | Yes | Contact email |
| `departmentId` | String | Yes | References `Departments` |
| `departmentName` | String | Yes | Department title |
| `doctorId` | String | Yes | References `Doctors` |
| `doctorName` | String | Yes | Doctor title |
| `appointmentDate` | String | Yes | `YYYY-MM-DD` |
| `timeSlot` | String | Yes | `HH:MM` (24-hour) |
| `reason` | String | Yes | Brief visit reason |
| `status` | String | Yes | Dropdown: `Pending`, `Confirmed`, `Completed`, `Cancelled` |
| `consultationNotes` | String | No | Entered by assigned doctor |
| `followUpDate` | String | No | `YYYY-MM-DD` |
| `createdAt` | ISO-8601 | Yes | Creation timestamp |
| `updatedAt` | ISO-8601 | Yes | Last update timestamp |

## 5. `Doctor_Availability`
Primary key: `availabilityId` (`AVL-...`) · Foreign key: `doctorId` → `Doctors`

Columns: `availabilityId`, `doctorId`, `dayOfWeek`, `startTime`, `endTime`, `slotDurationMinutes`, `slots`, `isAvailable`, `updatedAt`.

## 6. `Medical_Reports`
Primary key: `reportId` (`RPT-...`) · Foreign keys: `patientId`, `doctorId`, `appointmentId`

Columns: `reportId`, `patientId`, `patientName`, `doctorId`, `doctorName`, `appointmentId`, `title`, `category`, `reportDate`, `summary`, `fileUrl` (HTTPS only), `uploadedAt`.

## 7. `Prescriptions`
Primary key: `prescriptionId` (`RX-...`) · Foreign keys: `patientId`, `doctorId`, `appointmentId`

Columns: `prescriptionId`, `patientId`, `patientName`, `doctorId`, `doctorName`, `appointmentId`, `diagnosisSummary`, `medications`, `dosageInstructions`, `advice`, `followUpDate`, `prescribedDate`.

## 8. `Contact_Enquiries`
Primary key: `enquiryId` (`ENQ-...`)

Columns: `enquiryId`, `fullName`, `email`, `phone`, `subject`, `message`, `status` (`New` / `In Review` / `Resolved`), `aiCategory`, `aiUrgency` (`Low` / `Medium` / `High`), `aiSummary`, `aiSuggestedDepartment`, `adminNotes`, `createdAt`.

## 9. `Notifications`
Primary key: `notificationId` (`NTF-...`)

Columns: `notificationId`, `userId`, `userRole` (`patient` / `doctor` / `admin`), `title`, `message`, `isRead`, `createdAt`.

## 10. `Admin_Users`
Primary key: `adminId` (`ADM-...`)

Columns: `adminId`, `fullName`, `email`, `role` (`admin`), `passwordHash` (salted `scrypt`), `createdAt`.

## 11. `Hospital_Settings`
Primary key: `key`

Columns: `key`, `value`, `updatedAt` (key-value store for hospital branding, hero text, hours, phones, and map coordinates).

## 12. `Audit_Logs`
Primary key: `logId` (`LOG-...`)

Columns: `logId`, `timestamp`, `actorRole`, `actorEmail`, `action`, `entityType`, `entityId`, `details`.
