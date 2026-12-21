/* SVU x AHA - enquiry form. Validates in the browser, then POSTs to a Google Apps Script web app
   which appends a row to a Google Sheet. See apps-script/Code.gs and README.md. */
(function () {
  'use strict';
  var WEBHOOK_URL = (window.AHA_CONFIG && window.AHA_CONFIG.WEBHOOK_URL) || '';

  var form = document.getElementById('ahaForm');
  if (!form) { return; }

  var $ = function (id) { return document.getElementById(id); };
  var f = {
    name: $('f-name'), mobile: $('f-mobile'), email: $('f-email'), same: $('f-same'), whatsapp: $('f-whatsapp'),
    state: $('f-state'), level: $('f-level'), course: $('f-course'),
    nationality: $('f-nationality'), message: $('f-message'), consent: $('f-consent'), slug: $('f-slug')
  };
  var status = $('formStatus'), submit = $('enqSubmit'), ok = $('enqOk');

  // ---- hidden tracking fields
  var qs = new URLSearchParams(window.location.search);
  ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach(function (k) {
    var el = $('f-' + k); if (el) { el.value = (qs.get(k) || '').slice(0, 150); }
  });
  $('f-url').value = window.location.href.split('#')[0];
  $('f-ref').value = (document.referrer || '').slice(0, 300);

  // ---- digits only for phone fields
  [f.mobile, f.whatsapp].forEach(function (el) {
    el.addEventListener('input', function () { el.value = el.value.replace(/\D/g, '').slice(0, 10); if (el === f.mobile) { syncWa(); } });
  });
  function syncWa() { if (f.same.checked) { f.whatsapp.value = f.mobile.value; } }
  f.same.addEventListener('change', function () {
    f.whatsapp.disabled = f.same.checked;
    if (f.same.checked) { syncWa(); clearError('whatsapp'); } else { f.whatsapp.value = ''; f.whatsapp.focus(); }
  });
  syncWa();

  // ---- course <-> level
  var courseOpts = Array.prototype.slice.call(f.course.options).filter(function (o) { return o.value; });
  function filterCourses() {
    var lv = f.level.value, cur = f.course.value;
    courseOpts.forEach(function (o) { o.hidden = !!lv && o.getAttribute('data-level') !== lv; o.disabled = o.hidden; });
    var sel = f.course.selectedOptions[0];
    if (cur && sel && sel.disabled) { f.course.value = ''; }
    syncSlug();
  }
  function syncSlug() { var o = f.course.selectedOptions[0]; f.slug.value = (o && o.getAttribute('data-slug')) || ''; }
  f.level.addEventListener('change', filterCourses);
  f.course.addEventListener('change', function () {
    var o = f.course.selectedOptions[0];
    if (o && o.getAttribute('data-level')) { f.level.value = o.getAttribute('data-level'); clearError('level'); }
    filterCourses();
  });
  filterCourses();

  // ---- validation (rules modelled on the Apollo form: letters-only name, 10-digit mobile, valid email, all required)
  var rules = {
    name: function (v) { if (!v.trim()) { return 'Please enter the student name.'; } if (!/^[A-Za-z][A-Za-z .'-]*$/.test(v.trim())) { return 'Kindly enter a valid name (letters and spaces only).'; } return ''; },
    mobile: function (v) { if (!v) { return 'Please enter the mobile number.'; } if (!/^[6-9]\d{9}$/.test(v)) { return 'Enter a valid 10-digit Indian mobile number.'; } return ''; },
    email: function (v) { if (!v.trim()) { return 'Please enter the email address.'; } if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim())) { return 'Invalid email address.'; } return ''; },
    whatsapp: function (v) { if (f.same.checked) { return ''; } if (!v) { return 'Please enter the WhatsApp number.'; } if (!/^[6-9]\d{9}$/.test(v)) { return 'Enter a valid 10-digit WhatsApp number.'; } return ''; },
    state: function (v) { return v ? '' : 'Please select a state.'; },
    level: function (v) { return v ? '' : 'Please select a programme level.'; },
    course: function (v) { return v ? '' : 'Please select a course.'; },
    nationality: function (v) { return v ? '' : 'Please select your nationality.'; }
  };
  function wrap(key) { return form.querySelector('[data-field="' + key + '"]'); }
  function setError(key, msg) {
    var w = wrap(key), m = $('msg-' + key); if (!w) { return; }
    w.classList.toggle('ah-invalid', !!msg); m.textContent = msg || '';
    var inp = f[key]; if (inp) { inp.setAttribute('aria-invalid', msg ? 'true' : 'false'); if (msg) { inp.setAttribute('aria-describedby', 'msg-' + key); } }
  }
  function clearError(key) { setError(key, ''); }
  function check(key) {
    var msg;
    if (key === 'consent') { msg = f.consent.checked ? '' : 'Please give your consent to be contacted.'; }
    else { msg = rules[key](f[key].value); }
    setError(key, msg); return !msg;
  }
  Object.keys(rules).concat(['consent']).forEach(function (k) {
    var el = f[k]; if (!el) { return; }
    el.addEventListener(el.tagName === 'SELECT' || el.type === 'checkbox' ? 'change' : 'blur', function () { check(k); });
    el.addEventListener('input', function () { if (wrap(k) && wrap(k).classList.contains('ah-invalid')) { check(k); } });
  });

  function showStatus(msg) { status.textContent = msg || ''; }

  // ---- submit
  form.addEventListener('submit', function (e) {
    e.preventDefault(); showStatus('');
    var first = null;
    Object.keys(rules).concat(['consent']).forEach(function (k) { if (!check(k) && !first) { first = f[k]; } });
    if (first) { first.focus(); return; }
    if (form.elements.website.value) { return; }                       // honeypot: silently drop bots
    var last = Number(sessionStorage.getItem('ahaLastSubmit') || 0);
    if (Date.now() - last < 30000) { showStatus('Your enquiry was just submitted. Please wait a moment before sending another.'); return; }
    if (!/^https:\/\/script\.google(usercontent)?\.com\//.test(WEBHOOK_URL)) {
      showStatus('This form is not connected yet. Please contact the admissions team directly on +91 87124 09851.');
      if (window.console) { console.error('AHA form: set WEBHOOK_URL in assets/js/aha-config.js'); }
      return;
    }

    var body = new URLSearchParams();
    ['name', 'mobile', 'email', 'whatsapp', 'state', 'level', 'course', 'nationality', 'message'].forEach(function (k) {
      var key = k === 'name' ? 'student_name' : k;
      body.append(key, (f[k] ? f[k].value : '').trim().slice(0, 500));
    });
    body.set('whatsapp', f.same.checked ? f.mobile.value : f.whatsapp.value);
    body.append('whatsapp_same', f.same.checked ? 'Yes' : 'No');
    body.append('consent', 'Yes');
    ['programme_slug', 'page_url', 'referrer', 'utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content'].forEach(function (k) {
      body.append(k, form.elements[k].value || '');
    });
    body.append('submitted_at_client', new Date().toISOString());

    submit.disabled = true; var label = submit.innerHTML; submit.textContent = 'Submitting...';
    var ctrl = ('AbortController' in window) ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) { ctrl.abort(); } }, 20000);

    // Apps Script web apps do not send CORS headers, so use a "simple" no-cors POST.
    // The response is opaque: a resolved promise means the request reached Google.
    fetch(WEBHOOK_URL, { method: 'POST', mode: 'no-cors', body: body, signal: ctrl ? ctrl.signal : undefined })
      .then(function () {
        clearTimeout(timer);
        sessionStorage.setItem('ahaLastSubmit', String(Date.now()));
        form.hidden = true; ok.hidden = false; ok.focus();
        if (window.dataLayer) { window.dataLayer.push({ event: 'aha_enquiry_submitted', programme: f.course.value }); }
      })
      .catch(function () {
        clearTimeout(timer);
        showStatus('We could not send your enquiry. Please check your connection and try again, or call +91 87124 09851.');
        submit.disabled = false; submit.innerHTML = label;
      });
  });
})();
