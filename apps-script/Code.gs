/**
 * SVU x Apollo Healthcare Academy - enquiry webhook (Google Apps Script).
 *
 * Setup
 *  1. Open the Google Sheet that should receive enquiries -> Extensions -> Apps Script.
 *  2. Paste this file as Code.gs and save.
 *  3. Deploy -> New deployment -> type "Web app".
 *       Execute as: Me        Who has access: Anyone
 *  4. Copy the Web app URL (ends with /exec) into WEBHOOK_URL in assets/js/aha-config.js.
 *  5. After any change to this file: Deploy -> Manage deployments -> edit (pencil) -> Version: New version -> Deploy.
 *     The /exec URL stays the same.
 *
 * The form sends a simple (no-preflight) form-encoded POST, so the fields arrive in e.parameter.
 *
 * Columns are matched by the header text in row 1 of the "Enquiries" sheet, so the column order
 * does not matter. Columns this script does not know (old ones such as "Preferred City") are left blank,
 * and a form field whose header is missing is added at the end of the header row automatically.
 */

var SHEET_NAME = 'Enquiries';
var TZ = 'Asia/Kolkata';
var MAX_LEN = 500;

// Sheet header -> field name sent by aha-form.js
var FIELDS = [
  ['Student Name', 'student_name'],
  ['Mobile', 'mobile'],
  ['Email', 'email'],
  ['WhatsApp Same As Mobile', 'whatsapp_same'],
  ['WhatsApp', 'whatsapp'],
  ['State', 'state'],
  ['Programme Level', 'level'],
  ['Preferred Course', 'course'],
  ['Nationality', 'nationality'],
  ['Consent To Be Contacted', 'consent'],
  ['Programme Page', 'programme_slug'],
  ['Page URL', 'page_url'],
  ['Referrer', 'referrer'],
  ['UTM Source', 'utm_source'],
  ['UTM Medium', 'utm_medium'],
  ['UTM Campaign', 'utm_campaign'],
  ['UTM Term', 'utm_term'],
  ['UTM Content', 'utm_content'],
  ['Client Time (UTC)', 'submitted_at_client'],
  ['Message', 'message']
];

// Filled by the script itself, only when the sheet has a column with this header (lower case).
var AUTO = {
  'date (ist)': 'yyyy-MM-dd',
  'time (ist)': 'HH:mm:ss',
  'submitted at (ist)': 'yyyy-MM-dd HH:mm:ss'
};
var TEXT_KEYS = { mobile: 1, whatsapp: 1 };   // keep phone numbers as text

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var p = (e && e.parameter) || {};
    if (p.website) { return reply_({ ok: true }); }            // honeypot hit: pretend success, store nothing

    var err = validate_(p);
    if (err) { return reply_({ ok: false, error: err }); }

    lock.waitLock(15000);
    var ss = SpreadsheetApp.getActiveSpreadsheet();            // script created from the Sheet (Extensions -> Apps Script)
    var sheet = ss.getSheetByName(SHEET_NAME) || ss.insertSheet(SHEET_NAME);
    var headers = prepareHeaders_(sheet);
    var now = new Date();

    var row = headers.map(function (h) {
      var key = String(h).toLowerCase();
      if (AUTO[key]) { return Utilities.formatDate(now, TZ, AUTO[key]); }
      var field = fieldFor_(key);
      if (!field) { return ''; }
      var v = String(p[field] === undefined ? '' : p[field]).slice(0, MAX_LEN);
      if (TEXT_KEYS[field]) { return "'" + v; }
      return /^[=+\-@]/.test(v) ? "'" + v : v;                 // stop spreadsheet formula injection
    });
    sheet.appendRow(row);
    return reply_({ ok: true });
  } catch (ex) {
    return reply_({ ok: false, error: String(ex) });
  } finally {
    try { lock.releaseLock(); } catch (ignore) {}
  }
}

// Reads the header row; creates it on an empty sheet and adds any missing form-field columns at the end.
function prepareHeaders_(sheet) {
  var headers;
  if (sheet.getLastRow() > 0 && sheet.getLastColumn() > 0) {
    headers = sheet.getRange(1, 1, 1, sheet.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); });
  } else {
    headers = ['Date (IST)', 'Time (IST)'];
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]).setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  var have = headers.map(function (h) { return h.toLowerCase(); });
  FIELDS.forEach(function (f) {
    if (have.indexOf(f[0].toLowerCase()) === -1) {
      headers.push(f[0]);
      have.push(f[0].toLowerCase());
      sheet.getRange(1, headers.length).setValue(f[0]).setFontWeight('bold');
    }
  });
  return headers;
}

function fieldFor_(lowerHeader) {
  for (var i = 0; i < FIELDS.length; i++) {
    if (FIELDS[i][0].toLowerCase() === lowerHeader) { return FIELDS[i][1]; }
  }
  return '';
}

// Visiting the /exec URL in a browser should show a simple health message.
function doGet() {
  return reply_({ ok: true, service: 'SVU enquiry receiver', status: 'live', time: Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss') + ' IST' });
}

function validate_(p) {
  if (!/^[A-Za-z][A-Za-z .'-]{0,99}$/.test(p.student_name || '')) { return 'invalid name'; }
  if (!/^[6-9]\d{9}$/.test(p.mobile || '')) { return 'invalid mobile'; }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(p.email || '')) { return 'invalid email'; }
  if (!/^[6-9]\d{9}$/.test(p.whatsapp || '')) { return 'invalid whatsapp'; }
  if (!p.state || !p.level || !p.course || !p.nationality) { return 'missing field'; }
  if (p.consent !== 'Yes') { return 'consent required'; }
  return '';
}

function reply_(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
