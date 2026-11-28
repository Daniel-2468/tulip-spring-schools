/* Tulip Spring Schools | Portals Gateway (access.html)
   script3-nav.js: plain script, no Firebase needed, so the page always works.
   1) rememberPortalIntent(): records which portal card was clicked.
   2) Shows the last known academic session, and the footer year
      (the saved setting, or the current year when it is automatic).
   script3.js then keeps both live from the Firebase settings. */

function rememberPortalIntent(key) {
    try {
        var other = key === 'ts_portal_intent' ? 'ts_admin_intent' : 'ts_portal_intent';
        localStorage.setItem(key, String(Date.now()));
        localStorage.removeItem(other);
    } catch (e) { /* storage blocked: navigation still works */ }
}

(function () {
    var year = String(new Date().getFullYear());
    var yearSetting = '', session = '';
    try {
        yearSetting = localStorage.getItem('ts_copyright_year') || '';
        session = localStorage.getItem('ts_active_session') || '';
    } catch (e) { /* ignore */ }

    if (/^\d{4}$/.test(yearSetting)) year = yearSetting;
    document.querySelectorAll('[data-copyright-year]').forEach(function (el) { el.textContent = year; });

    if (/^\d{4}\/\d{4}$/.test(session)) {
        document.querySelectorAll('[data-active-session]').forEach(function (el) { el.textContent = session; });
    }
})();
