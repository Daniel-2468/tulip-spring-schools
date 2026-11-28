/* Tulip Spring Schools | Portals Gateway (access.html)
   script3.js: keeps the academic session and the footer copyright year live from
   Firebase (settings/global), the same settings used by the other pages.
   The cards and links work without this file, so a Firebase problem never blocks them. */

import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
import { getFirestore, doc, onSnapshot } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

const firebaseConfig = {
    apiKey: "AIzaSyAi_YiOBj0KJmguH0LY3aeazUNvaR7y_zY",
    authDomain: "tulip-spring.firebaseapp.com",
    projectId: "tulip-spring",
    storageBucket: "tulip-spring.firebasestorage.app",
    messagingSenderId: "593548439553",
    appId: "1:593548439553:web:8eefb9084511b482a5d000"
};

const SESSION_CACHE_KEY = "ts_active_session";
const YEAR_CACHE_KEY = "ts_copyright_year";
const SESSION_PATTERN = /^\d{4}\/\d{4}$/;

function applyActiveSession(value) {
    if (!SESSION_PATTERN.test(value || "")) return;
    document.querySelectorAll("[data-active-session]").forEach(el => { el.textContent = value; });
}

// "auto" (or empty) = the current year, so the footer changes by itself every new year.
function applyCopyrightYear(value) {
    const year = /^\d{4}$/.test(value || "") ? value : String(new Date().getFullYear());
    document.querySelectorAll("[data-copyright-year]").forEach(el => { el.textContent = year; });
}

try {
    const app = initializeApp(firebaseConfig);
    const db = getFirestore(app);

    onSnapshot(doc(db, "settings", "global"), (docSnap) => {
        if (!docSnap.exists()) return;
        const data = docSnap.data();

        const yearSetting = data.copyrightYear || "auto";
        applyCopyrightYear(yearSetting);
        try { localStorage.setItem(YEAR_CACHE_KEY, yearSetting); } catch (e) { /* ignore */ }

        if (SESSION_PATTERN.test(data.activeSession || "")) {
            applyActiveSession(data.activeSession);
            try { localStorage.setItem(SESSION_CACHE_KEY, data.activeSession); } catch (e) { /* ignore */ }
        }
    }, () => {
        console.warn("Could not sync session/year (showing last known values).");
    });
} catch (err) {
    console.warn("Firebase could not start on this page (showing last known values).", err);
}
