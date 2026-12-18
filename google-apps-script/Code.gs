/**
 * ============================================================================
 * Niramaya Hospital — Google Apps Script Backend & Google Sheets Database
 * ============================================================================
 *
 * IMPORTANT SECURITY & COMPLIANCE DISCLOSURE:
 * Google Sheets + Google Apps Script is designed for prototypes, small clinic
 * demos, and lightweight scheduling workflows. Google Sheets ALONE does NOT
 * satisfy production-grade HIPAA, DISHA, GDPR-clinical, or regulated EHR
 * security requirements (such as row-level encryption, immutable audit WORM
 * storage, or BAA-covered transactional SQL). Before storing sensitive
 * real-world medical records at scale, migrate server/store.ts to an audited,
 * encrypted relational database (e.g., Cloud SQL for PostgreSQL).
 *
 * SETUP:
 * 1. Open your Google Spreadsheet -> Extensions -> Apps Script.
 * 2. Paste this entire file into Code.gs and save.
 * 3. Open Project Settings -> Script Properties and add:
 *    - GAS_API_SECRET : A long random secret shared with your Express server.
 *    - SPREADSHEET_ID : (Optional if bound to the spreadsheet) The Sheet ID.
 * 4. Run setupDatabase() once from the Apps Script editor and approve access.
 * 5. Deploy -> New deployment -> Web app:
 *    - Execute as: Me
 *    - Who has access: Anyone (every request is authenticated via GAS_API_SECRET)
 * 6. Save the deployed Web App URL in your server's GOOGLE_APPS_SCRIPT_URL secret
 *    and the same secret in GAS_API_SECRET. NEVER place either in frontend JS.
 * ============================================================================
 */

var SHEET_SCHEMAS = {
  Patients: [
    'patientId', 'fullName', 'age', 'gender', 'phone', 'email', 'bloodGroup',
    'address', 'emergencyContact', 'allergies', 'consentAccepted', 'passwordHash',
    'createdAt', 'updatedAt'
  ],
  Doctors: [
    'doctorId', 'fullName', 'email', 'phone', 'departmentId', 'departmentName',
    'specialization', 'qualifications', 'experienceYears', 'consultationFee',
    'languages', 'availableDays', 'timeSlots', 'bio', 'photoUrl', 'isFeatured',
    'isActive', 'passwordHash', 'createdAt'
  ],
  Departments: [
    'departmentId', 'name', 'slug', 'shortDescription', 'description', 'services',
    'floorLocation', 'extension', 'headDoctorName', 'photoUrl', 'iconName',
    'isActive', 'createdAt'
  ],
  Appointments: [
    'appointmentId', 'patientId', 'patientName', 'age', 'gender', 'phone', 'email',
    'departmentId', 'departmentName', 'doctorId', 'doctorName', 'appointmentDate',
    'timeSlot', 'reason', 'status', 'consultationNotes', 'followUpDate',
    'createdAt', 'updatedAt'
  ],
  Doctor_Availability: [
    'availabilityId', 'doctorId', 'dayOfWeek', 'startTime', 'endTime',
    'slotDurationMinutes', 'slots', 'isAvailable', 'updatedAt'
  ],
  Medical_Reports: [
    'reportId', 'patientId', 'patientName', 'doctorId', 'doctorName',
    'appointmentId', 'title', 'category', 'reportDate', 'summary', 'fileUrl',
    'uploadedAt'
  ],
  Prescriptions: [
    'prescriptionId', 'patientId', 'patientName', 'doctorId', 'doctorName',
    'appointmentId', 'diagnosisSummary', 'medications', 'dosageInstructions',
    'advice', 'followUpDate', 'prescribedDate'
  ],
  Contact_Enquiries: [
    'enquiryId', 'fullName', 'email', 'phone', 'subject', 'message', 'status',
    'aiCategory', 'aiUrgency', 'aiSummary', 'aiSuggestedDepartment', 'adminNotes',
    'createdAt'
  ],
  Notifications: [
    'notificationId', 'userId', 'userRole', 'title', 'message', 'isRead', 'createdAt'
  ],
  Admin_Users: [
    'adminId', 'fullName', 'email', 'role', 'passwordHash', 'createdAt'
  ],
  Hospital_Settings: [
    'key', 'value', 'updatedAt'
  ],
  Audit_Logs: [
    'logId', 'timestamp', 'actorRole', 'actorEmail', 'action', 'entityType',
    'entityId', 'details'
  ]
};

/**
 * Creates all 12 sheets with styled headers, frozen header rows, and basic
 * dropdown validation rules. Safe to re-run (preserves existing data).
 */
function setupDatabase() {
  var ss = getSpreadsheet_();
  var names = Object.keys(SHEET_SCHEMAS);

  for (var i = 0; i < names.length; i++) {
    var name = names[i];
    var headers = SHEET_SCHEMAS[name];
    var sheet = ss.getSheetByName(name);
    if (!sheet) {
      sheet = ss.insertSheet(name);
    }
    var firstRow = sheet.getRange(1, 1, 1, headers.length).getValues()[0];
    var hasHeaders = firstRow[0] && String(firstRow[0]).trim() !== '';
    if (!hasHeaders) {
      sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    }
    var headerRange = sheet.getRange(1, 1, 1, headers.length);
    headerRange
      .setFontWeight('bold')
      .setBackground('#0B63CE')
      .setFontColor('#FFFFFF')
      .setVerticalAlignment('middle');
    sheet.setFrozenRows(1);
    sheet.autoResizeColumns(1, headers.length);
  }

  // Dropdown data validations
  applyListValidation_(ss.getSheetByName('Appointments'), 15, ['Pending', 'Confirmed', 'Completed', 'Cancelled']);
  applyListValidation_(ss.getSheetByName('Contact_Enquiries'), 7, ['New', 'In Review', 'Resolved']);
  applyListValidation_(ss.getSheetByName('Contact_Enquiries'), 9, ['Low', 'Medium', 'High', '']);
  applyListValidation_(ss.getSheetByName('Notifications'), 3, ['patient', 'doctor', 'admin']);
  applyListValidation_(ss.getSheetByName('Admin_Users'), 4, ['admin']);

  appendRowObj_(ss.getSheetByName('Audit_Logs'), SHEET_SCHEMAS.Audit_Logs, {
    logId: 'LOG-INIT-' + new Date().getTime(),
    timestamp: new Date().toISOString(),
    actorRole: 'system',
    actorEmail: 'apps-script',
    action: 'SETUP_DATABASE',
    entityType: 'Spreadsheet',
    entityId: ss.getId(),
    details: 'Verified all 12 hospital database sheets and validations.'
  });

  Logger.log('Niramaya Hospital database initialized: ' + names.length + ' sheets ready.');
}

function applyListValidation_(sheet, colIndex, values) {
  if (!sheet) return;
  var rule = SpreadsheetApp.newDataValidation()
    .requireValueInList(values, true)
    .setAllowInvalid(false)
    .build();
  sheet.getRange(2, colIndex, 1000, 1).setDataValidation(rule);
}

/**
 * Health check GET handler. Requires ?secret=... matching GAS_API_SECRET
 * so spreadsheet metadata is never publicly readable.
 */
function doGet(e) {
  try {
    var params = (e && e.parameter) || {};
    if (!verifySecret_(params.secret || '')) {
      return jsonResponse_({ ok: false, error: 'Unauthorized.' });
    }
    var action = String(params.action || 'ping');
    if (action === 'ping') {
      return jsonResponse_({
        ok: true,
        data: {
          service: 'Niramaya Hospital Apps Script',
          timestamp: new Date().toISOString(),
          sheets: Object.keys(SHEET_SCHEMAS).length
        }
      });
    }
    if (action === 'getPublicCatalog') {
      return jsonResponse_({ ok: true, data: handleGetPublicCatalog_() });
    }
    if (action === 'getSlots') {
      return jsonResponse_({
        ok: true,
        data: handleGetSlots_(String(params.doctorId || ''), String(params.date || ''))
      });
    }
    return jsonResponse_({ ok: false, error: 'Unknown GET action: ' + action });
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

/**
 * Authenticated POST REST dispatcher used by the Express server proxy.
 * Body JSON: { action: string, secret: string, payload: object }
 */
function doPost(e) {
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var body = JSON.parse(raw);
    if (!verifySecret_(body.secret || '')) {
      return jsonResponse_({ ok: false, error: 'Unauthorized.' });
    }

    var action = String(body.action || '');
    var payload = body.payload || {};

    switch (action) {
      case 'ping':
        return jsonResponse_({
          ok: true,
          data: {
            service: 'Niramaya Hospital Apps Script',
            timestamp: new Date().toISOString(),
            sheets: Object.keys(SHEET_SCHEMAS).length
          }
        });
      case 'getPublicCatalog':
        return jsonResponse_({ ok: true, data: handleGetPublicCatalog_() });
      case 'getSlots':
        return jsonResponse_({ ok: true, data: handleGetSlots_(payload.doctorId, payload.date) });
      case 'bookAppointment':
        return jsonResponse_(handleBookAppointment_(payload));
      case 'updateAppointmentStatus':
        return jsonResponse_(handleUpdateAppointmentStatus_(payload));
      case 'updateAppointment':
        return jsonResponse_(handleUpsertById_('Appointments', 'appointmentId', payload));
      case 'registerPatient':
        return jsonResponse_(handleRegisterPatient_(payload));
      case 'upsertDoctor':
        return jsonResponse_(handleUpsertById_('Doctors', 'doctorId', payload));
      case 'deleteDoctor':
        return jsonResponse_(handleDeleteById_('Doctors', 'doctorId', payload.doctorId));
      case 'upsertDepartment':
        return jsonResponse_(handleUpsertById_('Departments', 'departmentId', payload));
      case 'updateDoctorAvailability':
        return jsonResponse_(handleUpdateDoctorAvailability_(payload));
      case 'createMedicalReport':
        return jsonResponse_(handleAppend_('Medical_Reports', payload));
      case 'createPrescription':
        return jsonResponse_(handleAppend_('Prescriptions', payload));
      case 'createEnquiry':
        return jsonResponse_(handleAppend_('Contact_Enquiries', payload));
      case 'createFeedback':
        return jsonResponse_(handleAppend_('Contact_Enquiries', {
          enquiryId: payload.feedbackId || ('FB-' + new Date().getTime()),
          fullName: payload.patientName || '',
          email: '',
          phone: '',
          subject: 'Patient Feedback (' + (payload.departmentName || 'General') + ', ' + (payload.rating || 5) + '/5)',
          message: payload.comment || '',
          status: 'New',
          aiCategory: 'Feedback',
          aiUrgency: 'Low',
          aiSummary: '',
          aiSuggestedDepartment: payload.departmentName || '',
          adminNotes: 'Submitted via patient feedback form',
          createdAt: payload.createdAt || new Date().toISOString()
        }));
      case 'subscribeNewsletter':
        return jsonResponse_(handleAppend_('Audit_Logs', {
          logId: payload.subscriberId || ('SUB-' + new Date().getTime()),
          timestamp: payload.subscribedAt || new Date().toISOString(),
          actorRole: 'public',
          actorEmail: String(payload.email || '').slice(0, 160),
          action: 'NEWSLETTER_SUBSCRIBED',
          entityType: 'Newsletter',
          entityId: payload.subscriberId || '',
          details: 'Newsletter subscription recorded.'
        }));
      case 'createNotification':
        return jsonResponse_(handleAppend_('Notifications', payload));
      case 'upsertAdmin':
        return jsonResponse_(handleUpsertById_('Admin_Users', 'adminId', payload));
      case 'updateSettings':
        return jsonResponse_(handleUpdateSettings_(payload));
      case 'appendAuditLog':
        return jsonResponse_(handleAppend_('Audit_Logs', payload));
      default:
        return jsonResponse_({ ok: false, error: 'Unsupported action: ' + action });
    }
  } catch (err) {
    return jsonResponse_({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

// ============================================================================
// LOCKED HANDLERS (Prevent duplicate bookings & race conditions)
// ============================================================================

function handleBookAppointment_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return { ok: false, error: 'Booking queue is busy. Please retry in a moment.' };
  }
  try {
    var doctorId = sanitizeCell_(payload.doctorId);
    var dateStr = sanitizeCell_(payload.appointmentDate);
    var timeSlot = sanitizeCell_(payload.timeSlot);
    if (!doctorId || !dateStr || !timeSlot) {
      return { ok: false, error: 'doctorId, appointmentDate, and timeSlot are required.' };
    }

    var sheet = getSheetOrThrow_('Appointments');
    var rows = readSheetObjects_(sheet, SHEET_SCHEMAS.Appointments);
    for (var i = 0; i < rows.length; i++) {
      var r = rows[i];
      if (
        String(r.doctorId) === doctorId &&
        String(r.appointmentDate) === dateStr &&
        String(r.timeSlot) === timeSlot &&
        String(r.status) !== 'Cancelled'
      ) {
        return { ok: false, error: 'Duplicate booking rejected: slot is already taken.' };
      }
    }

    var record = Object.assign({}, payload, {
      appointmentId: payload.appointmentId || ('NRM-' + dateStr.replace(/-/g, '') + '-' + Math.floor(1000 + Math.random() * 9000)),
      status: payload.status || 'Confirmed',
      createdAt: payload.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    appendRowObj_(sheet, SHEET_SCHEMAS.Appointments, record);
    return { ok: true, data: { appointmentId: record.appointmentId } };
  } finally {
    lock.releaseLock();
  }
}

function handleRegisterPatient_(payload) {
  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) {
    return { ok: false, error: 'Server is busy. Please retry.' };
  }
  try {
    var email = String(payload.email || '').trim().toLowerCase();
    if (!email) return { ok: false, error: 'Email is required.' };
    var sheet = getSheetOrThrow_('Patients');
    var rows = readSheetObjects_(sheet, SHEET_SCHEMAS.Patients);
    for (var i = 0; i < rows.length; i++) {
      if (String(rows[i].email).toLowerCase() === email && String(rows[i].passwordHash)) {
        return { ok: false, error: 'A registered patient account already exists for this email.' };
      }
    }
    var record = Object.assign({}, payload, {
      email: email,
      passwordHash: payload.passwordHash || '',
      createdAt: payload.createdAt || new Date().toISOString(),
      updatedAt: new Date().toISOString()
    });
    appendRowObj_(sheet, SHEET_SCHEMAS.Patients, record);
    return { ok: true, data: { patientId: record.patientId } };
  } finally {
    lock.releaseLock();
  }
}

function handleUpdateAppointmentStatus_(payload) {
  var id = sanitizeCell_(payload.appointmentId);
  var status = sanitizeCell_(payload.status);
  if (['Pending', 'Confirmed', 'Completed', 'Cancelled'].indexOf(status) === -1) {
    return { ok: false, error: 'Invalid status.' };
  }
  return handleUpsertById_('Appointments', 'appointmentId', {
    appointmentId: id,
    status: status,
    updatedAt: new Date().toISOString()
  });
}

function handleUpdateDoctorAvailability_(payload) {
  var doctorId = sanitizeCell_(payload.doctorId);
  var days = Array.isArray(payload.availableDays) ? payload.availableDays : [];
  var slots = Array.isArray(payload.timeSlots) ? payload.timeSlots : [];
  if (!doctorId) return { ok: false, error: 'doctorId is required.' };

  var lock = LockService.getScriptLock();
  if (!lock.tryLock(15000)) return { ok: false, error: 'Busy. Retry shortly.' };
  try {
    var sheet = getSheetOrThrow_('Doctor_Availability');
    var values = sheet.getDataRange().getValues();
    for (var r = values.length - 1; r >= 1; r--) {
      if (String(values[r][1]) === doctorId) {
        sheet.deleteRow(r + 1);
      }
    }
    var now = new Date().toISOString();
    for (var i = 0; i < days.length; i++) {
      appendRowObj_(sheet, SHEET_SCHEMAS.Doctor_Availability, {
        availabilityId: 'AVL-' + doctorId + '-' + (i + 1),
        doctorId: doctorId,
        dayOfWeek: days[i],
        startTime: slots[0] || '',
        endTime: slots[slots.length - 1] || '',
        slotDurationMinutes: 30,
        slots: slots.join(','),
        isAvailable: true,
        updatedAt: now
      });
    }
    handleUpsertById_('Doctors', 'doctorId', {
      doctorId: doctorId,
      availableDays: days,
      timeSlots: slots
    });
    return { ok: true, data: { doctorId: doctorId } };
  } finally {
    lock.releaseLock();
  }
}

function handleUpdateSettings_(payload) {
  var sheet = getSheetOrThrow_('Hospital_Settings');
  var keys = Object.keys(payload || {});
  var now = new Date().toISOString();
  for (var i = 0; i < keys.length; i++) {
    var k = keys[i];
    if (k === 'updatedAt') continue;
    handleUpsertById_('Hospital_Settings', 'key', {
      key: k,
      value: String(payload[k] === undefined || payload[k] === null ? '' : payload[k]),
      updatedAt: now
    });
  }
  return { ok: true, data: { updatedKeys: keys.length } };
}

function handleGetPublicCatalog_() {
  var doctors = readSheetObjects_(getSheetOrThrow_('Doctors'), SHEET_SCHEMAS.Doctors)
    .filter(function (d) { return String(d.isActive) !== 'false'; })
    .map(function (d) {
      d.passwordHash = '';
      d.email = '';
      d.phone = '';
      return d;
    });
  var departments = readSheetObjects_(getSheetOrThrow_('Departments'), SHEET_SCHEMAS.Departments)
    .filter(function (d) { return String(d.isActive) !== 'false'; });
  return { doctors: doctors, departments: departments };
}

function handleGetSlots_(doctorId, dateStr) {
  var appts = readSheetObjects_(getSheetOrThrow_('Appointments'), SHEET_SCHEMAS.Appointments);
  var booked = [];
  for (var i = 0; i < appts.length; i++) {
    var a = appts[i];
    if (String(a.doctorId) === String(doctorId) && String(a.appointmentDate) === String(dateStr) && String(a.status) !== 'Cancelled') {
      booked.push(String(a.timeSlot));
    }
  }
  return { doctorId: doctorId, date: dateStr, bookedSlots: booked };
}

// ============================================================================
// GENERIC CRUD & SECURITY HELPERS
// ============================================================================

function handleAppend_(sheetName, payload) {
  var sheet = getSheetOrThrow_(sheetName);
  appendRowObj_(sheet, SHEET_SCHEMAS[sheetName], payload || {});
  return { ok: true };
}

function handleUpsertById_(sheetName, idKey, payload) {
  var headers = SHEET_SCHEMAS[sheetName];
  var idCol = headers.indexOf(idKey);
  if (idCol === -1) return { ok: false, error: 'Invalid key column.' };
  var idVal = String((payload && payload[idKey]) || '');
  if (!idVal) return { ok: false, error: idKey + ' is required.' };

  var sheet = getSheetOrThrow_(sheetName);
  var data = sheet.getDataRange().getValues();
  for (var r = 1; r < data.length; r++) {
    if (String(data[r][idCol]) === idVal) {
      var updatedRow = [];
      for (var c = 0; c < headers.length; c++) {
        var colName = headers[c];
        if (Object.prototype.hasOwnProperty.call(payload, colName)) {
          updatedRow.push(serializeCell_(payload[colName]));
        } else {
          updatedRow.push(data[r][c]);
        }
      }
      sheet.getRange(r + 1, 1, 1, headers.length).setValues([updatedRow]);
      return { ok: true, data: { updated: idVal } };
    }
  }
  appendRowObj_(sheet, headers, payload);
  return { ok: true, data: { inserted: idVal } };
}

function handleDeleteById_(sheetName, idKey, idVal) {
  var headers = SHEET_SCHEMAS[sheetName];
  var idCol = headers.indexOf(idKey);
  var target = String(idVal || '');
  if (!target || idCol === -1) return { ok: false, error: 'Invalid delete target.' };
  var sheet = getSheetOrThrow_(sheetName);
  var data = sheet.getDataRange().getValues();
  for (var r = data.length - 1; r >= 1; r--) {
    if (String(data[r][idCol]) === target) {
      sheet.deleteRow(r + 1);
      return { ok: true };
    }
  }
  return { ok: false, error: 'Record not found.' };
}

function getSpreadsheet_() {
  var props = PropertiesService.getScriptProperties();
  var id = props.getProperty('SPREADSHEET_ID');
  if (id && id.trim()) {
    return SpreadsheetApp.openById(id.trim());
  }
  var active = SpreadsheetApp.getActiveSpreadsheet();
  if (!active) {
    throw new Error('No bound spreadsheet found. Set SPREADSHEET_ID in Script Properties.');
  }
  return active;
}

function getSheetOrThrow_(name) {
  var ss = getSpreadsheet_();
  var sheet = ss.getSheetByName(name);
  if (!sheet) {
    throw new Error('Missing sheet "' + name + '". Run setupDatabase() first.');
  }
  return sheet;
}

function readSheetObjects_(sheet, headers) {
  var lastRow = sheet.getLastRow();
  if (lastRow <= 1) return [];
  var values = sheet.getRange(2, 1, lastRow - 1, headers.length).getValues();
  var out = [];
  for (var r = 0; r < values.length; r++) {
    var obj = {};
    for (var c = 0; c < headers.length; c++) {
      obj[headers[c]] = values[r][c];
    }
    out.push(obj);
  }
  return out;
}

function appendRowObj_(sheet, headers, obj) {
  var row = [];
  for (var c = 0; c < headers.length; c++) {
    var val = obj[headers[c]];
    row.push(serializeCell_(val));
  }
  sheet.appendRow(row);
}

function serializeCell_(val) {
  if (val === undefined || val === null) return '';
  if (Array.isArray(val)) return sanitizeCell_(val.join(', '));
  if (typeof val === 'boolean' || typeof val === 'number') return val;
  return sanitizeCell_(String(val));
}

/**
 * Neutralizes leading formula-injection characters before writing to Sheets.
 */
function sanitizeCell_(str) {
  var s = String(str === undefined || str === null ? '' : str);
  if (/^[=+\-@\t\r]/.test(s)) {
    return "'" + s;
  }
  return s;
}

/**
 * Constant-time comparison against GAS_API_SECRET stored in Script Properties.
 */
function verifySecret_(provided) {
  var expected = PropertiesService.getScriptProperties().getProperty('GAS_API_SECRET');
  if (!expected || expected.length < 8) return false;
  var a = String(provided || '');
  var b = String(expected);
  if (a.length !== b.length) return false;
  var diff = 0;
  for (var i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

/**
 * Optional helper for hashing standalone Apps Script passwords using SHA-256
 * with a per-user random salt (note: the Express server uses salted scrypt).
 */
function hashPasswordSaltedSha256_(plain) {
  var salt = Utilities.getUuid().replace(/-/g, '');
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, salt + ':' + plain);
  var hex = digest.map(function (byte) {
    var v = byte < 0 ? byte + 256 : byte;
    return ('0' + v.toString(16)).slice(-2);
  }).join('');
  return 'sha256$' + salt + '$' + hex;
}

function jsonResponse_(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
