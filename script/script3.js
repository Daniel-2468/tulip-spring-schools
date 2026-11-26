/* Extracted from access.html — embedded application logic. */

function rememberPortalIntent(key) {
            try { sessionStorage.setItem(key, "1"); } catch (e) { /* storage blocked; navigation still proceeds */ }
        }

  (async function () {
    const { initializeApp } = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js");
    const { getFirestore, doc, onSnapshot } = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js");
        
        

        const firebaseConfig = {
            apiKey: "AIzaSyAi_YiOBj0KJmguH0LY3aeazUNvaR7y_zY",
            authDomain: "tulip-spring.firebaseapp.com",
            projectId: "tulip-spring",
            storageBucket: "tulip-spring.firebasestorage.app",
            messagingSenderId: "593548439553",
            appId: "1:593548439553:web:8eefb9084511b482a5d000"
        };

        const app = initializeApp(firebaseConfig);
        const db = getFirestore(app);

        // Footer copyright year: admin-set 4-digit year, otherwise the current year
        function applyCopyrightYear(value) {
            const year = /^\d{4}$/.test(value || "") ? value : String(new Date().getFullYear());
            document.querySelectorAll("[data-copyright-year]").forEach(el => { el.textContent = year; });
        }
        try { applyCopyrightYear(localStorage.getItem("ts_copyright_year")); } catch (e) { applyCopyrightYear(""); }

        // Live Academic Session Sync
        onSnapshot(doc(db, "settings", "global"), (docSnap) => {
            if (docSnap.exists()) {
                const yearSetting = docSnap.data().copyrightYear || "auto";
                applyCopyrightYear(yearSetting);
                try { localStorage.setItem("ts_copyright_year", yearSetting); } catch (e) { /* ignore */ }
            }
            if (docSnap.exists() && docSnap.data().activeSession) {
                const activeSession = docSnap.data().activeSession;
                document.querySelectorAll("[data-active-session]").forEach(el => {
                    el.textContent = activeSession;
                });
            }
        }, (err) => {
            // Never expose the raw error object; the page keeps its safe defaults.
            console.warn("Session sync unavailable", err && err.code ? err.code : "");
        });
  })();


// Keep the inline onclick handlers working from module-free HTML.
window.rememberPortalIntent = rememberPortalIntent;
