# SVU x Apollo Healthcare Academy - Programme pages

Static website section for Shri Venkateshwara University: a programme listing (`index.html`) and 23 dedicated
programme pages, each with an enquiry form that writes to Google Sheets. No build step and no dependencies.

| Path | What it is |
| --- | --- |
| `index.html` | Programme listing: filter, search, compare table, enquiry form |
| `<programme>.html` | The 23 programme pages (curriculum, eligibility, fees, careers, FAQ, enquiry form) |
| `assets/css/aha.css` | Styles (SVU coral `#DD584C` / cream `#F8EBD5`, Nunito). Every class is prefixed `ah-` |
| `assets/js/aha.js` | Menu, listing filter/search, section highlight |
| `assets/js/aha-form.js` | Enquiry form validation and submit |
| `assets/js/aha-config.js` | **Site settings - set `WEBHOOK_URL` here** |
| `apps-script/Code.gs` | Google Apps Script that receives enquiries and appends rows to a sheet |

## Preview locally
Open `index.html` in a browser. (The logo and fonts load from svu.edu.in and Google Fonts.)

## Preview online with GitHub Pages
Repo -> Settings -> Pages -> Source: *Deploy from a branch* -> Branch: `main`, folder `/ (root)`.
The site appears at `https://<account>.github.io/<repo>/`. Pages on a private repo needs a paid GitHub plan;
on a free plan the repo must be public.

## Connect the enquiry form (before going live)
1. In the Google Sheet: Extensions -> Apps Script, paste `apps-script/Code.gs`, then Deploy -> New deployment ->
   Web app (Execute as: Me, Who has access: Anyone). Copy the `/exec` URL.
2. Put the URL in `assets/js/aha-config.js` as `WEBHOOK_URL`.
3. Submit a test enquiry; a row should appear on the `Enquiries` tab.

The URL is intentionally empty in this repository: anyone who has it can post rows to the sheet, so keep the real
value out of any public repo. Until it is set, the form shows "This form is not connected yet".

Fields sent: `student_name, mobile, email, whatsapp_same, whatsapp, state, level, course, nationality, consent,
programme_slug, page_url, referrer, utm_*, submitted_at_client`.

## Go live on svu.edu.in
Upload the whole folder to the web server (for example into a `/programmes/` directory) and keep the structure.
Links between pages are relative. The header and footer imitate svu.edu.in and can be swapped for the site's own
includes; the page content sits inside `<main id="main">`.

## Content notes
Programme text comes from the Word file "SVU Moradabad AHA programme page content". A few source passages are
inconsistent (for example the Master of Optometry duration, and some FAQ answers on the physiotherapy page that
mention dialysis). Review before launch.