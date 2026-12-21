/**
 * SVU x Apollo Healthcare Academy - enquiry webhook (Google Apps Script).
 *
 * Setup
 *  1. Open the Google Sheet that should receive enquiries -> Extensions -> Apps Script.
 *  2. Paste this file as Code.gs and save.
 *  3. Deploy -> New deployment -> type "Web app".
 *       Execute as: Me        Who has access: Anyone
 *  4. Copy the Web app URL (ends with /exec) into WEBHOOK_URL in assets/js/aha-form.js.
 *  5. After any change to this file: Deploy -> Manage deployments -> edit -> New version.
 *
 * The form sends a simple (no-preflight) form-encoded POST, so the fields arrive in e.parameter.
 */

var SHEET_NAME = 'Enquiries';
var TZ = 'Asia/Kolkata';

// Column order in the sheet. Keys match the field names sent by aha-form.js.
var COLUMNS = [
  ['Submitted At (IST)', null],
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
  ['Client Time (UTC)', 'submitted_at_client']
];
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
    if (sheet.getLastRow() === 0) {
      sheet.appendRow(COLUMNS.map(function (c) { return c[0]; }));
      sheet.setFrozenRows(1);
      sheet.getRange(1, 1, 1, COLUMNS.length).setFontWeight('bold');
    }

    var row = COLUMNS.map(function (c) {
      if (c[1] === null) { return Utilities.formatDate(new Date(), TZ, 'yyyy-MM-dd HH:mm:ss'); }
      var v = String(p[c[1]] === undefined ? '' : p[c[1]]).slice(0, 500);
      if (TEXT_KEYS[c[1]]) { return "'" + v; }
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

// Visiting the /exec URL in a browser should show a simple health message.
function doGet() { return reply_({ ok: true, service: 'SVU x AHA enquiry webhook' }); }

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
