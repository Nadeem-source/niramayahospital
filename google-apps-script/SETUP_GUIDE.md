# Niramaya Hospital — Setup & Deployment Guide

## 1. Local / Built-In Demo Mode (Default)
Out of the box, the Express server (`server.ts`) uses a locked, atomic JSON store at `data/hospital-db.json` seeded with 12 departments, 12 doctors, sample appointments, reports, prescriptions, articles, and settings. No external spreadsheet is required to evaluate or demo the platform.

## 2. Administrator & Doctor Login Setup (No Hardcoded Passwords)
1. **First-Run Admin Setup:** Open `/portal`, select the **Admin** tab, and fill out the one-time administrator claim form (full name, email, and an 8+ character password). Once claimed, that form is permanently disabled.
2. **Environment-Based Admin (Recommended for Production):** Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in server environment secrets (**Settings > Secrets**). When set, they override any claimed admin record.
3. **Activate Doctor Accounts:** Sign in as Admin, open **Doctors**, click **Edit** on a doctor (for example `tariq.rahman@niramayahospital.example`), and enter a new **Portal Password** (8+ characters). The doctor can now sign in on `/portal` under the **Doctor** tab.
4. **Patient Accounts:** Patients self-register directly on `/portal` (or book as guests on `/book`).

## 3. Connect Google Sheets via Google Apps Script
1. Create a new Google Spreadsheet in Google Drive.
2. Open **Extensions > Apps Script**.
3. Replace the default code with the full contents of `google-apps-script/Code.gs` and save.
4. Go to **Project Settings > Script Properties** and add:
   - `GAS_API_SECRET`: A strong random secret (e.g., 32+ hex characters).
   - `SPREADSHEET_ID`: Optional if Apps Script was opened directly from the spreadsheet; required for standalone scripts.
5. In the Apps Script editor, select `setupDatabase` from the function dropdown and click **Run**. Grant spreadsheet permissions when prompted. All 12 sheets will be created with headers and dropdown rules.
6. Click **Deploy > New deployment > Web app**:
   - **Execute as:** Me
   - **Who has access:** Anyone *(every request must include `GAS_API_SECRET`)*
7. Copy the deployed `https://script.google.com/macros/s/.../exec` URL.
8. Add `GOOGLE_APPS_SCRIPT_URL` and `GAS_API_SECRET` to your server environment secrets (**never** put either inside `VITE_` variables or client code).
9. Sign in to the Admin Dashboard, open **Settings**, and click **Test Google Sheets Sync**.

## 4. Environment Variables (`.env.example`)
- `GEMINI_API_KEY` — Server-side Gemini API key for the bilingual AI Health Assistant and Admin AI tools.
- `VITE_GOOGLE_MAPS_API_KEY` — Browser-restricted Google Maps JavaScript API key (campus orientation map only).
- `GOOGLE_APPS_SCRIPT_URL` — Optional deployed Apps Script Web App URL (`script.google.com`).
- `GAS_API_SECRET` — Shared secret sent server-to-server to Apps Script.
- `ADMIN_EMAIL` / `ADMIN_PASSWORD` — Optional server-side administrator credentials.

## 5. Apps Script REST API Actions
All requests are sent server-to-server as `POST` JSON `{ "action": "...", "secret": "...", "payload": { ... } }`:

- `ping` — Verifies connectivity and returns sheet count.
- `getPublicCatalog` — Returns active departments and public-safe doctor profiles.
- `getSlots` — Returns booked time slots for `{ doctorId, date }`.
- `bookAppointment` — Locked (`LockService`) duplicate-safe appointment insert.
- `updateAppointmentStatus` / `updateAppointment` — Updates status, notes, and follow-up date.
- `registerPatient` — Locked patient registration (blocks duplicate registered emails).
- `upsertDoctor` / `deleteDoctor` / `updateDoctorAvailability` — Doctor management.
- `upsertDepartment` — Department management.
- `createMedicalReport` / `createPrescription` — Clinical records added by authorized doctors.
- `createEnquiry` / `createFeedback` / `subscribeNewsletter` / `createNotification` / `upsertAdmin` / `updateSettings` / `appendAuditLog`.
