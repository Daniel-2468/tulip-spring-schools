        import { initializeApp } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js";
        import { 
            getAuth, 
            signInWithEmailAndPassword, 
            signOut, 
            onAuthStateChanged 
        } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js";
        import { 
            getFirestore, 
            collection, 
            doc, 
            getDoc, 
            setDoc, 
            updateDoc, 
            deleteDoc, 
            query, 
            orderBy, 
            onSnapshot,
            writeBatch,
            runTransaction,
            arrayUnion,
            serverTimestamp 
        } from "https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js";

        // Project Firebase Config
        const firebaseConfig = {
            apiKey: "AIzaSyAi_YiOBj0KJmguH0LY3aeazUNvaR7y_zY",
            authDomain: "tulip-spring.firebaseapp.com",
            projectId: "tulip-spring",
            storageBucket: "tulip-spring.firebasestorage.app",
            messagingSenderId: "593548439553",
            appId: "1:593548439553:web:8eefb9084511b482a5d000"
        };

        const PRIMARY_ADMIN_UID = "KexPccgC86WEQ9BVLEiFHvTwxR62";
        const app = initializeApp(firebaseConfig);
        const auth = getAuth(app);
        const db = getFirestore(app);

        // App Containers & Elements
        const mainApp = document.getElementById("mainApp");
        const authSection = document.getElementById("authSection");
        const loginModal = new bootstrap.Modal(document.getElementById("loginModal"));

        let currentEnquiries = [];
        let currentPayments = [];

        // Footer copyright year: follows the "Footer Copyright Year" setting (settings/global),
        // the same as index.html and portal.html. Empty/"auto" = the current year, so it
        // changes by itself every new year.
        const YEAR_CACHE_KEY = "ts_copyright_year";
        function applyCopyrightYear(value) {
            const year = /^\d{4}$/.test(value || "") ? value : String(new Date().getFullYear());
            document.querySelectorAll("[data-copyright-year]").forEach(el => { el.textContent = year; });
        }
        try { applyCopyrightYear(localStorage.getItem(YEAR_CACHE_KEY)); } catch (e) { applyCopyrightYear(""); }

        let unsubscribeYearSync = null;
        function startCopyrightYearSync() {
            if (unsubscribeYearSync) return;
            unsubscribeYearSync = onSnapshot(doc(db, "settings", "global"), (docSnap) => {
                if (!docSnap.exists()) return;
                const yearSetting = docSnap.data().copyrightYear || "auto";
                applyCopyrightYear(yearSetting);
                try { localStorage.setItem(YEAR_CACHE_KEY, yearSetting); } catch (e) { /* ignore */ }
            }, () => {
                unsubscribeYearSync = null; // try again after sign-in
                console.warn("Could not sync the copyright year (showing last known value).");
            });
        }
        startCopyrightYearSync();

        // Idle auto-logout (3 minutes of inactivity while admin is authenticated)
        const IDLE_TIMEOUT_MS = 180000;
        const IDLE_EVENTS = ["mousemove", "mousedown", "keydown", "touchstart", "scroll", "wheel"];
        let idleTimer = null;
        let idleLastReset = 0;
        let idleListenersAttached = false;
        let idleLogoutInProgress = false;

        function resetIdleTimer() {
            if (!auth.currentUser) return;
            const now = Date.now();
            if (now - idleLastReset < 1000) return; // throttle resets to reduce CPU overhead
            idleLastReset = now;
            if (idleTimer) clearTimeout(idleTimer);
            idleTimer = setTimeout(handleIdleTimeout, IDLE_TIMEOUT_MS);
        }

        async function handleIdleTimeout() {
            if (idleLogoutInProgress || !auth.currentUser) return;
            idleLogoutInProgress = true;
            stopIdleTimer();
            try { sessionStorage.setItem("admin_logout_reason", "idle"); } catch (_) {}
            try { await signOut(auth); } catch (error) {
                console.error("Idle auto-logout sign-out failed:", error);
            } finally {
                window.location.href = "admin.html";
            }
        }

        function startIdleTimer() {
            if (!auth.currentUser) return;
            if (!idleListenersAttached) {
                IDLE_EVENTS.forEach((evt) => document.addEventListener(evt, resetIdleTimer, { passive: true }));
                idleListenersAttached = true;
            }
            idleLastReset = 0;
            resetIdleTimer();
        }

        function stopIdleTimer() {
            if (idleTimer) {
                clearTimeout(idleTimer);
                idleTimer = null;
            }
            if (idleListenersAttached) {
                IDLE_EVENTS.forEach((evt) => document.removeEventListener(evt, resetIdleTimer, { passive: true }));
                idleListenersAttached = false;
            }
        }

        function showIdleLogoutNoticeIfNeeded() {
            let reason = null;
            try { reason = sessionStorage.getItem("admin_logout_reason"); } catch (_) {}
            if (reason !== "idle") return;
            try { sessionStorage.removeItem("admin_logout_reason"); } catch (_) {}
            const alertEl = document.getElementById("loginAlert");
            if (!alertEl) return;
            alertEl.textContent = "You were logged out due to 3 minutes of inactivity.";
            alertEl.classList.remove("d-none", "alert-danger", "alert-success");
            alertEl.classList.add("alert-warning");
        }

        // Auth State Listener
        onAuthStateChanged(auth, async (user) => {
            if (user && user.uid === PRIMARY_ADMIN_UID) {
                loginModal.hide();
                mainApp.style.display = "block";
                startCopyrightYearSync();
                startIdleTimer();
                
                // Matches Image 1 top right: email in gold + white sign out button
                authSection.innerHTML = `
                    <span class="admin-email-text">${escapeHtml(user.email)}</span>
                    <button class="btn btn-signout" id="btnSignOut">Sign out</button>
                `;
                document.getElementById("btnSignOut").addEventListener("click", () => signOut(auth));

                // Load Data & Settings
                initRealtimeData();
                loadGlobalSettings();
                initBills();
                initAdminExtras();
            } else {
                stopIdleTimer();
                if (user) await signOut(auth);
                mainApp.style.display = "none";
                authSection.innerHTML = "";
                loginModal.show();
                showIdleLogoutNoticeIfNeeded();
            }
        });

        // Admin Login
        // Admin login conveniences: remembered email (never the password) and a show/hide eye
        const ADMIN_EMAIL_KEY = "ts_admin_email";
        try { const saved = localStorage.getItem(ADMIN_EMAIL_KEY); if (saved) { document.getElementById("loginEmail").value = saved; document.getElementById("chkRememberAdmin").checked = true; } } catch (_) {}
        document.getElementById("btnTogglePass").addEventListener("click", () => {
            const input = document.getElementById("loginPassword"), icon = document.getElementById("iconTogglePass"), show = input.type === "password";
            input.type = show ? "text" : "password";
            icon.className = show ? "bi bi-eye-slash" : "bi bi-eye";
        });

        // Translate Firebase auth errors into safe, user-friendly copy.
        // Raw Firebase errors (error.message) are never written to the DOM.
        function getFriendlyAuthError(error) {
            const code = error && error.code;

            // Only show connection error if truly offline or network failed
            if (!navigator.onLine || code === "auth/network-request-failed") {
                return "Authentication failed. Please check your internet connection and try again.";
            }
            if (code === "auth/invalid-credential" || code === "auth/wrong-password" || code === "auth/user-not-found") {
                return "Incorrect admin email or password. Please verify your credentials.";
            }
            if (code === "auth/too-many-requests") {
                return "Access temporarily disabled due to many failed attempts. Please try again later.";
            }
            if (code === "auth/operation-not-allowed" || code === "auth/unauthorized-domain") {
                return "Domain or API key authorization issue. Check Firebase console settings.";
            }

            return "An error occurred during authentication. Please try again.";
        }

        document.getElementById("loginForm").addEventListener("submit", async (e) => {
            e.preventDefault();
            const email = document.getElementById("loginEmail").value.trim();
            const password = document.getElementById("loginPassword").value;
            const alertEl = document.getElementById("loginAlert");

            try {
                alertEl.classList.add("d-none");
                alertEl.classList.remove("alert-warning");
                alertEl.classList.add("alert-danger");
                const cred = await signInWithEmailAndPassword(auth, email, password);
                if (cred.user.uid !== PRIMARY_ADMIN_UID) {
                    await signOut(auth);
                    throw new Error("Unauthorized account. Only designated admin UID can enter.");
                }
                try { if (document.getElementById("chkRememberAdmin").checked) localStorage.setItem(ADMIN_EMAIL_KEY, email); else localStorage.removeItem(ADMIN_EMAIL_KEY); } catch (_) {}
            } catch (error) {
                console.error("Admin Auth Error Code:", error.code);
                console.error("Admin Auth Error Message:", error.message);

                let errorMsg = "An error occurred during authentication. Please try again.";

                // Only show connection error if truly offline or network failed:
                if (!navigator.onLine || error.code === 'auth/network-request-failed') {
                    errorMsg = "Authentication failed. Please check your internet connection and try again.";
                } else if (error.code === 'auth/invalid-credential' || error.code === 'auth/wrong-password' || error.code === 'auth/user-not-found') {
                    errorMsg = "Incorrect admin email or password. Please verify your credentials.";
                } else if (error.code === 'auth/too-many-requests') {
                    errorMsg = "Access temporarily disabled due to many failed attempts. Please try again later.";
                } else if (error.code === 'auth/operation-not-allowed' || error.code === 'auth/unauthorized-domain') {
                    errorMsg = "Domain or API key authorization issue. Check Firebase console settings.";
                } else if (error.message === "Unauthorized account. Only designated admin UID can enter.") {
                    errorMsg = "Unauthorized account. Only the designated admin can sign in.";
                }

                // Display errorMsg in the UI error box
                alertEl.textContent = errorMsg;
                alertEl.classList.remove("d-none");
            }
        });

        // Realtime Firestore Subscriptions
        function initRealtimeData() {
            // Enquiries
            const enquiriesQuery = query(collection(db, "enquiries"), orderBy("createdAt", "desc"));
            onSnapshot(enquiriesQuery, (snapshot) => {
                currentEnquiries = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                renderEnquiries();
            });

            // Payments
            const paymentsQuery = query(collection(db, "payments"), orderBy("createdAt", "desc"));
            onSnapshot(paymentsQuery, (snapshot) => {
                currentPayments = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() }));
                renderPayments();
            }, (err) => {
                console.error("Payments listener error:", err);
                document.getElementById("paymentsTableBody").innerHTML = `<tr><td colspan="8" class="text-center py-4 text-danger">Could not load payments: ${escapeHtml(err.code || err.message)}</td></tr>`;
            });
        }

        // Render Enquiries (Matches Image 2 exactly)
        function renderEnquiries() {
            const search = document.getElementById("searchEnquiries").value.toLowerCase();
            const classFilter = document.getElementById("filterClassEnquiries").value;
            const statusFilter = document.getElementById("filterStatusEnquiries").value;

            const filtered = currentEnquiries.filter(item => {
                const matchSearch = !search || 
                    (item.parentName && item.parentName.toLowerCase().includes(search)) ||
                    (item.phone && item.phone.toLowerCase().includes(search)) ||
                    (item.email && item.email.toLowerCase().includes(search));
                const matchClass = !classFilter || item.classInterest === classFilter;
                const matchStatus = !statusFilter || (item.status || 'pending') === statusFilter;
                return matchSearch && matchClass && matchStatus;
            });

            // Update Header Stats
            document.getElementById("statTotalEnquiries").textContent = currentEnquiries.length;
            document.getElementById("statPendingEnquiries").textContent = currentEnquiries.filter(e => !e.status || e.status === 'pending').length;
            document.getElementById("statClosedEnquiries").textContent = currentEnquiries.filter(e => e.status === 'contacted' || e.status === 'completed').length;

            const tbody = document.getElementById("enquiriesTableBody");
            if (filtered.length === 0) {
                tbody.innerHTML = `<tr><td colspan="6" class="text-center py-4 text-muted">No admission enquiries found.</td></tr>`;
                return;
            }

            tbody.innerHTML = filtered.map(item => {
                const dateStr = item.createdAt ? new Date(item.createdAt.toDate ? item.createdAt.toDate() : item.createdAt).toLocaleDateString() : 'N/A';
                const status = item.status || 'pending';
                const statusText = status === 'pending' ? 'NEW' : status.toUpperCase();
                const statusClass = status === 'pending' ? 'status-new' : (status === 'contacted' ? 'status-contacted' : 'status-completed');
                const cleanPhone = (item.phone || '').replace(/[^0-9]/g, '');

                return `
                    <tr>
                        <td class="text-muted small">${dateStr}</td>
                        <td class="fw-semibold text-dark">${escapeHtml(item.parentName || 'N/A')}</td>
                        <td><span class="class-pill">${escapeHtml(item.classInterest || 'General')}</span></td>
                        <td>
                            <div class="d-flex gap-1">
                                <a href="tel:${item.phone}" class="btn-phone-action" title="Call Parent"><i class="bi bi-telephone"></i></a>
                                <a href="https://wa.me/${cleanPhone}" target="_blank" class="btn-whatsapp-action" title="WhatsApp Chat"><i class="bi bi-whatsapp"></i></a>
                            </div>
                        </td>
                        <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                        <td class="text-end">
                            <button class="btn btn-view-action me-1 btn-view-enq" data-id="${item.id}">View Details</button>
                            <button class="btn btn-trash-action btn-del-enq" data-id="${item.id}" title="Delete Record"><i class="bi bi-trash"></i></button>
                        </td>
                    </tr>
                `;
            }).join("");

            document.querySelectorAll(".btn-view-enq").forEach(btn => {
                btn.addEventListener("click", () => openEnquiryModal(btn.dataset.id));
            });
            document.querySelectorAll(".btn-del-enq").forEach(btn => {
                btn.addEventListener("click", () => deleteEnquiry(btn.dataset.id));
            });
        }

        // Render Payments
        function renderPayments() {
            const search = document.getElementById("searchPayments").value.toLowerCase();
            const accountFilter = document.getElementById("filterAccountPayments").value;
            const statusFilter = document.getElementById("filterStatusPayments").value;

            const filtered = currentPayments.filter(item => {
                const matchSearch = !search || 
                    (item.childName && item.childName.toLowerCase().includes(search)) ||
                    (item.parentName && item.parentName.toLowerCase().includes(search)) ||
                    (item.parentEmail && item.parentEmail.toLowerCase().includes(search));
                const matchAccount = !accountFilter || item.accountType === accountFilter;
                const matchStatus = !statusFilter || (item.status || 'pending') === statusFilter;
                return matchSearch && matchAccount && matchStatus;
            });

            document.getElementById("statTotalPayments").textContent = currentPayments.length;
            document.getElementById("statPendingPayments").textContent = currentPayments.filter(p => (p.status || 'pending') === 'pending').length;
            document.getElementById("statApprovedPayments").textContent = currentPayments.filter(p => p.status === 'approved').length;

            const tbody = document.getElementById("paymentsTableBody");
            if (filtered.length === 0) {
                tbody.innerHTML = `<tr><td colspan="8" class="text-center py-4 text-muted">No payment verification submissions found.</td></tr>`;
                return;
            }

            tbody.innerHTML = filtered.map(item => {
                const dateStr = item.createdAt ? new Date(item.createdAt.toDate ? item.createdAt.toDate() : item.createdAt).toLocaleDateString() : 'N/A';
                const status = item.status || 'pending';
                const statusClass = status === 'pending' ? 'status-new' : (status === 'approved' ? 'status-completed' : 'status-rejected');

                return `
                    <tr>
                        <td class="text-muted small">${dateStr}</td>
                        <td class="fw-bold text-dark">${escapeHtml(item.childName || 'N/A')}</td>
                        <td>${escapeHtml(item.parentName || 'N/A')}</td>
                        <td><span class="class-pill">${escapeHtml(item.accountType || 'Primary')}</span></td>
                        <td>${escapeHtml(item.classInterest || 'N/A')}</td>
                        <td class="small">${item.chargeId ? 'Additional charge' : item.term ? escapeHtml(item.term) + '<br><span class="text-muted">' + escapeHtml(item.studentType || '') + '</span>' : '—'}</td>
                        <td><span class="status-badge ${statusClass}">${escapeHtml(status.toUpperCase())}</span></td>
                        <td class="text-end">
                            <button class="btn btn-view-action btn-review-pay" data-id="${item.id}">Review Proof</button>
                        </td>
                    </tr>
                `;
            }).join("");

            document.querySelectorAll(".btn-review-pay").forEach(btn => {
                btn.addEventListener("click", () => openPaymentModal(btn.dataset.id));
            });
        }

        // Enquiry Detail Modal
        function openEnquiryModal(id) {
            const item = currentEnquiries.find(e => e.id === id);
            if (!item) return;

            const modalBody = document.getElementById("enquiryModalBody");
            modalBody.innerHTML = `
                <div class="mb-2"><strong>Parent Name:</strong> ${escapeHtml(item.parentName || 'N/A')}</div>
                <div class="mb-2"><strong>Email Address:</strong> ${escapeHtml(item.email || 'N/A')}</div>
                <div class="mb-2"><strong>Phone Number:</strong> ${escapeHtml(item.phone || 'N/A')}</div>
                <div class="mb-2"><strong>Class Interest:</strong> ${escapeHtml(item.classInterest || 'N/A')}</div>
                <div class="mb-3">
                    <strong>Message:</strong>
                    <div class="p-2 bg-light rounded mt-1 border text-secondary">${escapeHtml(item.message || 'No additional message provided.')}</div>
                </div>
                <div class="mb-3">
                    <label class="form-label fw-bold small">Enquiry Status</label>
                    <select id="modalEnquiryStatus" class="form-select filter-select">
                        <option value="pending" ${item.status === 'pending' ? 'selected' : ''}>Pending (New)</option>
                        <option value="contacted" ${item.status === 'contacted' ? 'selected' : ''}>Contacted</option>
                        <option value="completed" ${item.status === 'completed' ? 'selected' : ''}>Completed</option>
                    </select>
                </div>
                <div class="mb-3">
                    <label class="form-label fw-bold small">Internal Admin Notes</label>
                    <textarea id="modalEnquiryNotes" class="form-control filter-input" rows="3" placeholder="Add follow-up notes...">${escapeHtml(item.notes || '')}</textarea>
                </div>
                <button class="btn btn-view-action w-100 py-2 fw-bold" id="btnSaveEnquiryModal">Save Enquiry Updates</button>
            `;

            const modal = new bootstrap.Modal(document.getElementById("enquiryModal"));
            modal.show();

            document.getElementById("btnSaveEnquiryModal").onclick = async () => {
                const newStatus = document.getElementById("modalEnquiryStatus").value;
                const newNotes = document.getElementById("modalEnquiryNotes").value;
                await updateDoc(doc(db, "enquiries", id), {
                    status: newStatus,
                    notes: newNotes,
                    updatedAt: serverTimestamp()
                });
                modal.hide();
            };
        }

        async function deleteEnquiry(id) {
            if (confirm("Are you sure you want to permanently delete this enquiry record?")) {
                await deleteDoc(doc(db, "enquiries", id));
            }
        }

        // Payment Review Modal
        let proofLoadToken = 0;
        const NO_IMG = "https://via.placeholder.com/200?text=";

        function safeImageData(u) {
            // only JPEG pictures made by the parent portal are ever shown
            return (typeof u === "string" && u.startsWith("data:image/jpeg;base64,")) ? u : "";
        }

        function openPaymentModal(id) {
            const item = currentPayments.find(p => p.id === id);
            if (!item) return;

            const naira = n => (typeof n === "number" && isFinite(n)) ? "₦" + n.toLocaleString() : "N/A";
            const dupCount = item.receiptHash
                ? currentPayments.filter(p => p.id !== item.id && p.receiptHash === item.receiptHash).length
                : 0;

            const balBlocks = balanceBlocks(item);
            const modalBody = document.getElementById("paymentModalBody");
            modalBody.innerHTML = `
                <div class="row g-3 mb-3">
                    <div class="col-md-6 text-center">
                        <div class="text-muted small fw-bold mb-1">Student Passport Photograph</div>
                        <img id="proofPassportImg" src="${NO_IMG}Loading..." class="proof-img w-100" alt="Student Passport">
                    </div>
                    <div class="col-md-6 text-center">
                        <div class="text-muted small fw-bold mb-1">Bank Payment Receipt Proof</div>
                        <img id="proofReceiptImg" src="${NO_IMG}Loading..." class="proof-img w-100" alt="Payment Receipt">
                        <button type="button" id="btnViewReceiptFull" class="btn btn-sm btn-outline-secondary w-100 mt-2 d-none"><i class="bi bi-box-arrow-up-right me-1"></i> View Full File</button>
                    </div>
                </div>
                <div class="row g-2 mb-3 bg-light p-3 rounded border">
                    <div class="col-12 col-md-6"><strong>Child Name:</strong> ${escapeHtml(item.childName || 'N/A')}</div>
                    <div class="col-12 col-md-6"><strong>Class Level:</strong> ${escapeHtml(item.classInterest || 'N/A')}</div>
                    <div class="col-12 col-md-6"><strong>Parent:</strong> ${escapeHtml(item.parentName || 'N/A')}</div>
                    <div class="col-12 col-md-6"><strong>Account:</strong> ${escapeHtml(item.accountType || 'Primary')}</div>
                    <div class="col-12 col-md-6"><strong>Amount Paid:</strong> ${naira(item.amountPaid)}</div>
                    <div class="col-12 col-md-6"><strong>Full Bill:</strong> ${naira(item.expectedAmount)}</div>
                    <div class="col-12 col-md-6"><strong>Payment Date:</strong> ${escapeHtml(item.paymentDate || 'N/A')}</div>
                    <div class="col-12 col-md-6"><strong>Session:</strong> ${escapeHtml(item.session || 'N/A')}</div>
                    <div class="col-12 col-md-6"><strong>Term:</strong> ${escapeHtml(item.term || 'N/A')}</div>
                    <div class="col-12 col-md-6"><strong>Student Type:</strong> ${escapeHtml(item.studentType || 'N/A')}</div>
                    ${item.term && Number(item.expectedAmount) > Number(item.amountPaid) ? `<div class="col-12"><span class="text-danger fw-bold">Short by ${naira(item.expectedAmount - item.amountPaid)} compared with the full fee.</span></div>` : ''}
                    <div class="col-12"><strong>Bank Ref / Depositor:</strong> ${escapeHtml(item.bankReference || 'N/A')}</div>
                    ${dupCount > 0 ? `<div class="col-12"><span class="text-danger fw-bold"><i class="bi bi-exclamation-triangle-fill me-1"></i>This exact receipt picture appears in ${dupCount} other submission(s). Check before approving.</span></div>` : ''}
                </div>
                <div class="mb-3">
                    <label class="form-label fw-bold small">Verification Status</label>
                    <select id="modalPaymentStatus" class="form-select filter-select">
                        <option value="pending" ${item.status === 'pending' ? 'selected' : ''}>Pending Verification</option>
                        <option value="approved" ${item.status === 'approved' ? 'selected' : ''}>Approved</option>
                        <option value="rejected" ${item.status === 'rejected' ? 'selected' : ''}>Rejected</option>
                    </select>
                </div>
                <div class="mb-3">
                    <label class="form-label fw-bold small">Note to Parent (shown in their ledger)</label>
                    <textarea id="modalPaymentNotes" class="form-control filter-input" rows="2" placeholder="e.g. Verified via bank statement on 24th Oct...">${escapeHtml(item.notes || '')}</textarea>
                </div>
                <button class="btn btn-view-action w-100 py-2 fw-bold" id="btnSavePaymentModal">Save Payment Decision</button>
                ${balBlocks.section}
                <hr class="my-4">
                <button class="btn btn-outline-danger w-100 fw-bold" id="btnDeletePayment"><i class="bi bi-trash me-1"></i> Delete This Payment Completely</button>
            `;

            const modal = new bootstrap.Modal(document.getElementById("paymentModal"));
            modal.show();
            wireBalance(item);
            document.getElementById("btnDeletePayment").onclick = () => deletePaymentCompletely(item, modal);

            // The two pictures live in a sub-record so the payments list stays light.
            const myToken = ++proofLoadToken;
            (async () => {
                try {
                    const [pSnap, rSnap] = await Promise.all([
                        getDoc(doc(db, "payments", id, "files", "passport")),
                        getDoc(doc(db, "payments", id, "files", "receipt"))
                    ]);
                    if (myToken !== proofLoadToken) return; // another payment was opened meanwhile
                    const pData = pSnap.exists() ? safeImageData(pSnap.data().data) : "";
                    const rData = rSnap.exists() ? safeImageData(rSnap.data().data) : "";
                    document.getElementById("proofPassportImg").src = pData || (NO_IMG + "No+Passport");
                    document.getElementById("proofReceiptImg").src = rData || (NO_IMG + "No+Receipt");
                    const fullBtn = document.getElementById("btnViewReceiptFull");
                    if (rData && fullBtn) {
                        fullBtn.classList.remove("d-none");
                        fullBtn.onclick = async () => {
                            const w = window.open("about:blank", "_blank");
                            const blob = await (await fetch(rData)).blob();
                            const url = URL.createObjectURL(blob);
                            if (w) w.location.href = url; else window.location.href = url;
                        };
                    }
                } catch (err) {
                    console.error("Could not load payment proofs:", err);
                    if (myToken !== proofLoadToken) return;
                    document.getElementById("proofPassportImg").src = NO_IMG + "Could+not+load";
                    document.getElementById("proofReceiptImg").src = NO_IMG + "Could+not+load";
                }
            })();

            document.getElementById("btnSavePaymentModal").onclick = async () => {
                const newStatus = document.getElementById("modalPaymentStatus").value;
                const newNotes = document.getElementById("modalPaymentNotes").value;
                if (newStatus === 'rejected' && !newNotes.trim()) {
                    alert("Please write a short reason for the parent before rejecting this payment.");
                    return;
                }
                const updatePayload = {
                    status: newStatus,
                    notes: newNotes,
                    updatedAt: serverTimestamp()
                };
                if (newStatus === 'approved') updatePayload.approvedAt = serverTimestamp();

                try {
                    await savePaymentAndSync(id, item, updatePayload, newStatus);
                    modal.hide();
                } catch (err) {
                    console.error("Could not save payment decision:", err);
                    alert("Could not save the decision: " + (err.code || err.message));
                }
            };
        }

        // Global System Settings: Load & Save
        async function loadGlobalSettings() {
            try {
                const docRef = doc(db, 'settings', 'global');
                const docSnap = await getDoc(docRef);
                const data = docSnap.exists() ? docSnap.data() : {};
                document.getElementById('settingActiveSession').value = data.activeSession || '2026/2027';
                document.getElementById('settingCopyrightYear').value = /^\d{4}$/.test(data.copyrightYear || "") ? data.copyrightYear : "";
            } catch (error) {
                console.error("Error reading global settings:", error);
            }
        }

        document.getElementById("formSessionSettings").addEventListener("submit", async (e) => {
            e.preventDefault();
            const sessionInput = document.getElementById("settingActiveSession");
            const sessionValue = sessionInput.value.trim();
            const saveBtn = document.getElementById("btnSaveSettings");
            const alertBox = document.getElementById("settingsAlert");
            const alertMsg = document.getElementById("settingsAlertMsg");

            // Format validation check (YYYY/YYYY e.g., 2026/2027)
            const sessionRegex = /^\d{4}\/\d{4}$/;
            if (!sessionRegex.test(sessionValue)) {
                alert("Please enter a valid session in YYYY/YYYY format (e.g. 2026/2027).");
                sessionInput.focus();
                return;
            }

            try {
                saveBtn.disabled = true;
                saveBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Saving...`;
                alertBox.classList.add("d-none");

                // Write to Firestore document settings/global
                const docRef = doc(db, "settings", "global");
                await setDoc(docRef, {
                    activeSession: sessionValue,
                    updatedAt: serverTimestamp()
                }, { merge: true });

                // Show success toast confirmation
                alertMsg.textContent = `Academic Session successfully updated to "${sessionValue}" across the platform.`;
                alertBox.classList.remove("d-none");
            } catch (err) {
                console.error("Error writing session settings:", err);
                alert("Failed to update session settings: " + err.message);
            } finally {
                saveBtn.disabled = false;
                saveBtn.innerHTML = `<i class="bi bi-save me-1"></i> Save Session Settings`;
            }
        });

        document.getElementById("formCopyrightSettings").addEventListener("submit", async (e) => {
            e.preventDefault();
            const input = document.getElementById("settingCopyrightYear");
            const value = input.value.trim();
            const saveBtn = document.getElementById("btnSaveCopyright");
            const alertBox = document.getElementById("copyrightAlert");
            const alertMsg = document.getElementById("copyrightAlertMsg");

            const maxYear = new Date().getFullYear() + 1;
            if (value !== "" && (!/^\d{4}$/.test(value) || Number(value) < 2000 || Number(value) > maxYear)) {
                alert(`Please enter a 4-digit year between 2000 and ${maxYear}, or leave it empty for automatic.`);
                input.focus();
                return;
            }

            try {
                saveBtn.disabled = true;
                saveBtn.innerHTML = `<span class="spinner-border spinner-border-sm me-2"></span>Saving...`;
                alertBox.classList.add("d-none");
                await setDoc(doc(db, "settings", "global"), {
                    copyrightYear: value === "" ? "auto" : value,
                    updatedAt: serverTimestamp()
                }, { merge: true });
                alertMsg.textContent = value === ""
                    ? "Copyright year is now automatic (it follows the current year)."
                    : `Footer copyright year set to ${value}.`;
                alertBox.classList.remove("d-none");
            } catch (err) {
                console.error("Error writing copyright year:", err);
                alert("Failed to update the copyright year: " + err.message);
            } finally {
                saveBtn.disabled = false;
                saveBtn.innerHTML = `<i class="bi bi-save me-1"></i> Save Copyright Year`;
            }
        });

        // Search & Filter Event Handlers
        document.getElementById("searchEnquiries").addEventListener("input", renderEnquiries);
        document.getElementById("filterClassEnquiries").addEventListener("change", renderEnquiries);
        document.getElementById("filterStatusEnquiries").addEventListener("change", renderEnquiries);

        document.getElementById("searchPayments").addEventListener("input", renderPayments);
        document.getElementById("filterAccountPayments").addEventListener("change", renderPayments);
        document.getElementById("filterStatusPayments").addEventListener("change", renderPayments);

        // =====================================================================
        // SESSION BILL MANAGEMENT  (collections: feeSchedules, feeAuditLogs)
        // =====================================================================
        const TERMS = { t1: "First Term", t2: "Second Term", t3: "Third Term" };
        const F1 = [["tuition","Tuition"],["maintenance","Maintenance"],["textbooks","Textbooks"],["notebooks","Notebooks"],["eduSupplies","Educational Supplies"],["event","School Event"],["uniform","Uniform (two sets)"],["peWear","P.E. Wears"]];
        const F23 = [["tuition","Tuition"],["maintenance","Maintenance"],["event","School Events"]];
        // f = default amounts in F1 order (the approved initial schedule)
        const CATS = {
            pg:    { key: "Playgroup",     name: "Playgroup (P/G)",                  f: [80000,15000,50000,40000,50000,10000,45000,50000] },
            nur:   { key: "Nursery 1 & 2", name: "Nursery 1 & Nursery 2 (NUR-K.G.)", f: [85000,15000,55000,50000,50000,10000,45000,50000] },
            pry13: { key: "Primary 1–3",   name: "Primary 1–3 (PRY 1–3)",            f: [95000,15000,70000,50000,50000,10000,45000,50000] },
            pry45: { key: "Primary 4–5",   name: "Primary 4–5 (PRY 4–5)",            f: [95000,15000,70000,50000,50000,10000,50000,50000] },
            jss:   { key: "JSS 1–3",       name: "JSS 1–3",                          f: [150000,15000,70000,50000,50000,10000,60000,60000] },
            sss:   { key: "SSS 1–3",       name: "SSS 1–3",                          f: [160000,15000,70000,50000,50000,10000,60000,60000] }
        };
        const naira = n => "₦" + Number(n || 0).toLocaleString();
        const termFields = t => t === "t1" ? F1 : F23;
        const schedId = (s, c, t) => `${s.replace("/", "-")}__${c}__${t}`;
        function defaultComps(c, t) {
            const o = {}; F1.forEach(([k], i) => o[k] = CATS[c].f[i]);
            return t === "t1" ? o : { tuition: o.tuition, maintenance: o.maintenance, event: o.event };
        }
        function calcTotals(c, t) {
            const sum = ks => ks.reduce((a, k) => a + c[k], 0);
            if (t === "t1") { const r = sum(["tuition","maintenance","textbooks","notebooks","eduSupplies","event"]); return { returningSubtotal1st: r, newTotal1st: r + c.uniform + c.peWear }; }
            return { term23Total: sum(["tuition","maintenance","event"]) };
        }
        function toast(msg, type = "success") {
            const d = document.createElement("div");
            d.className = `alert alert-${type} shadow position-fixed`; d.style.cssText = "top:76px;right:16px;z-index:2000;max-width:340px";
            d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 4000);
        }

        let feeDocs = {}, billsInit = false, billSessionTouched = false, currentBalances = {};
        const $ = id => document.getElementById(id);
        const billSel = () => { const s = $("billSession").value.trim(), c = $("billCat").value, t = $("billTerm").value; return { s, c, t, id: schedId(s, c, t) }; };

        function readComps(t) {
            const comps = {}; let ok = true;
            termFields(t).forEach(([k]) => {
                const el = document.querySelector(`.bill-in[data-k="${k}"]`);
                const v = el && el.value !== "" ? Number(el.value) : NaN;
                if (!Number.isFinite(v) || v < 0 || v > 100000000) ok = false; else comps[k] = v;
            });
            if (ok && !(comps.tuition > 0)) ok = false;
            return ok ? comps : null;
        }

        function renderBillEditor() {
            const { s, c, t, id } = billSel();
            const box = $("billFields");
            if (!/^\d{4}\/\d{4}$/.test(s)) { box.innerHTML = `<div class="col-12 text-muted">Enter a session like 2026/2027 to manage its fees.</div>`; $("billTotals").innerHTML = ""; return; }
            const src = feeDocs[id + "__draft"] || feeDocs[id];
            const comps = src ? src.components : defaultComps(c, t);
            $("billEditorTitle").textContent = `${CATS[c].name} · ${TERMS[t]} · ${s}`;
            box.innerHTML = termFields(t).map(([k, l]) => `<div class="col-12 col-md-3"><label class="form-label fw-bold small">${l} (₦)</label><input type="number" min="0" step="500" class="form-control filter-input bill-in" data-k="${k}" value="${comps[k]}"></div>`).join("");
            box.querySelectorAll("input").forEach(i => i.addEventListener("input", updateBillTotals));
            updateBillTotals(); updateBillStatus();
        }

        function totalsHtml(t, totals) {
            return t === "t1"
                ? `<div class="bill-total-line"><span>Returning Student Total</span><span>${naira(totals.returningSubtotal1st)}</span></div><div class="bill-total-line"><span>New Entry Total</span><span>${naira(totals.newTotal1st)}</span></div>`
                : `<div class="bill-total-line"><span>Total Bill</span><span>${naira(totals.term23Total)}</span></div>`;
        }
        function updateBillTotals() {
            const { t } = billSel(), comps = readComps(t);
            $("billTotals").innerHTML = comps ? totalsHtml(t, calcTotals(comps, t)) : `<span class="text-danger small fw-bold">Every amount must be filled in with a valid, non-negative number (tuition above zero).</span>`;
        }
        function updateBillStatus() {
            const { id } = billSel(), d = feeDocs[id + "__draft"], p = feeDocs[id], el = $("billStatus");
            if (d) { el.className = "bill-pill draft"; el.textContent = "DRAFT" + (p ? ` · LIVE v${p.version}` : ""); }
            else if (p) { el.className = "bill-pill published"; el.textContent = `PUBLISHED v${p.version}`; }
            else { el.className = "bill-pill none"; el.textContent = "NOT SAVED · approved defaults shown"; }
        }
        function renderBillStats() {
            const { s } = billSel();
            const mine = Object.values(feeDocs).filter(d => d.session === s);
            $("billStatPub").textContent = mine.filter(d => d.status === "published").length;
            $("billStatDraft").textContent = mine.filter(d => d.status === "draft").length;
            const last = Object.values(feeDocs).filter(d => d.status === "published" && d.publishedAt).sort((a, b) => b.publishedAt.toMillis() - a.publishedAt.toMillis())[0];
            $("billLastPub").textContent = last ? `Last published: ${last.publishedAt.toDate().toLocaleString()} by ${last.publishedByEmail || "admin"} (${last.session} · ${CATS[last.cat].name} · ${TERMS[last.term]})` : "No schedule has been published yet.";
            $("billOverview").innerHTML = Object.keys(CATS).map(c => `<tr><td class="fw-bold">${CATS[c].name}</td>${["t1","t2","t3"].map(t => {
                const id = schedId(s, c, t), p = feeDocs[id], d = feeDocs[id + "__draft"];
                return `<td>${p ? `<span class="bill-pill published">LIVE v${p.version}</span>` : `<span class="bill-pill none">—</span>`}${d ? ` <span class="bill-pill draft">DRAFT</span>` : ""}</td>`;
            }).join("")}</tr>`).join("");
        }

        async function auditLog(action, s, c, t, previous, next) {
            const u = auth.currentUser;
            await setDoc(doc(collection(db, "feeAuditLogs")), { action, session: s, category: CATS[c].key, term: TERMS[t], previous: previous || null, next, byUid: u.uid, byEmail: u.email, createdAt: serverTimestamp() });
        }

        async function saveDraft() {
            const { s, c, t, id } = billSel(), comps = readComps(t);
            if (!comps || !/^\d{4}\/\d{4}$/.test(s)) return toast("Please fix the session and amounts first.", "danger");
            const u = auth.currentUser, old = feeDocs[id + "__draft"];
            try {
                await setDoc(doc(db, "feeSchedules", id + "__draft"), {
                    session: s, cat: c, category: CATS[c].key, term: t, termLabel: TERMS[t], components: comps, totals: calcTotals(comps, t),
                    status: "draft", updatedAt: serverTimestamp(), updatedBy: u.uid, updatedByEmail: u.email, ...(old ? {} : { createdAt: serverTimestamp() })
                }, { merge: true });
                await auditLog("save_draft", s, c, t, old ? old.components : null, comps);
                toast("Draft saved. Parents cannot see it yet.");
            } catch (e) { toast("Could not save draft: " + (e.code || e.message), "danger"); }
        }

        async function publishSchedule(s, c, t, comps) {
            const id = schedId(s, c, t), u = auth.currentUser, ref = doc(db, "feeSchedules", id);
            const snap = await getDoc(ref), old = snap.exists() ? snap.data() : null, version = (old ? old.version : 0) + 1;
            const batch = writeBatch(db);
            if (old) batch.set(doc(db, "feeSchedules", id, "versions", String(old.version)), { ...old, archivedAt: serverTimestamp() });
            batch.set(ref, {
                session: s, cat: c, category: CATS[c].key, term: t, termLabel: TERMS[t], components: comps, totals: calcTotals(comps, t),
                status: "published", version, createdAt: old ? old.createdAt : serverTimestamp(), updatedAt: serverTimestamp(),
                publishedAt: serverTimestamp(), publishedBy: u.uid, publishedByEmail: u.email
            });
            batch.delete(doc(db, "feeSchedules", id + "__draft"));
            batch.set(doc(collection(db, "feeAuditLogs")), { action: "publish", version, session: s, category: CATS[c].key, term: TERMS[t], previous: old ? old.components : null, next: comps, byUid: u.uid, byEmail: u.email, createdAt: serverTimestamp() });
            await batch.commit();
        }

        function openBillReview() {
            const { s, c, t } = billSel(), comps = readComps(t);
            if (!comps || !/^\d{4}\/\d{4}$/.test(s)) return toast("Please fix the session and amounts first.", "danger");
            const pub = feeDocs[schedId(s, c, t)];
            $("billReviewBody").innerHTML = `<div class="mb-2"><strong>${escapeHtml(CATS[c].name)}</strong> · ${TERMS[t]} · ${escapeHtml(s)}</div>
                ${termFields(t).map(([k, l]) => `<div class="bill-total-line fw-normal"><span>${l}</span><span>${naira(comps[k])}</span></div>`).join("")}
                <hr>${totalsHtml(t, calcTotals(comps, t))}
                <div class="small text-muted mt-3">${pub ? `This replaces live version ${pub.version}. The old version is kept in the history.` : "This will be the first published version."} Parents see it as soon as you confirm.</div>`;
            const modal = bootstrap.Modal.getOrCreateInstance($("billReviewModal")); modal.show();
            $("btnBillConfirmPublish").onclick = async () => {
                const btn = $("btnBillConfirmPublish"); btn.disabled = true;
                try { await publishSchedule(s, c, t, comps); modal.hide(); toast("Fee schedule published."); renderBillEditor(); }
                catch (e) { toast("Publish failed: " + (e.code || e.message), "danger"); }
                finally { btn.disabled = false; }
            };
        }

        async function publishAllDefaults() {
            const { s } = billSel();
            if (!/^\d{4}\/\d{4}$/.test(s)) return toast("Enter a valid session first.", "danger");
            if (!confirm(`Publish the approved default fees for every class and term of ${s}? Schedules that are already published are skipped.`)) return;
            try {
                for (const c of Object.keys(CATS)) for (const t of ["t1", "t2", "t3"]) {
                    if (!feeDocs[schedId(s, c, t)]) await publishSchedule(s, c, t, defaultComps(c, t));
                }
                toast("Approved defaults published."); renderBillEditor();
            } catch (e) { toast("Stopped: " + (e.code || e.message), "danger"); }
        }

        function initBills() {
            if (billsInit) return; billsInit = true;
            $("billCat").innerHTML = Object.keys(CATS).map(c => `<option value="${c}">${CATS[c].name}</option>`).join("");
            $("billSession").addEventListener("input", () => { billSessionTouched = true; renderBillEditor(); renderBillStats(); });
            ["billCat", "billTerm"].forEach(i => $(i).addEventListener("change", renderBillEditor));
            $("btnBillDraft").onclick = saveDraft; $("btnBillReview").onclick = openBillReview; $("btnBillPublish").onclick = openBillReview; $("btnBillAll").onclick = publishAllDefaults;
            onSnapshot(doc(db, "settings", "global"), snap => {
                const s = (snap.exists() && snap.data().activeSession) || "";
                activeSessionName = s; renderLookup();
                $("billStatSession").textContent = s || "—";
                if (s && !billSessionTouched) { $("billSession").value = s; renderBillEditor(); renderBillStats(); }
            });
            onSnapshot(collection(db, "feeSchedules"), snap => {
                feeDocs = {}; snap.docs.forEach(d => feeDocs[d.id] = d.data());
                renderBillStats(); updateBillStatus();
                if (!document.querySelector(".bill-in")) renderBillEditor();
            }, err => console.error("feeSchedules listener:", err));
            onSnapshot(collection(db, "paymentBalanceNotifications"), snap => {
                currentBalances = {}; snap.docs.forEach(d => currentBalances[d.id] = d.data());
            }, err => console.error("balances listener:", err));
        }

        // =====================================================================
        // OUTSTANDING PAYMENT BALANCE  (collection: paymentBalanceNotifications)
        // The balance is CALCULATED, never typed:  Actual bill - approved payments
        // (same parent + child + session + term). Recounting each time means a
        // payment can never be deducted twice.
        // =====================================================================
        const slugify = s => String(s).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
        const TERM_SLUG = { "1st Term": "t1", "2nd Term": "t2", "3rd Term": "t3" };
        const round2 = n => Math.round(n * 100) / 100;
        const sessSlug = s => String(s || "").replace("/", "-");
        const balId = p => (p.userId && p.term && TERM_SLUG[p.term]) ? `${p.userId}__${slugify(p.childName)}__${sessSlug(p.session)}__${TERM_SLUG[p.term]}` : null;
        const legacyBalId = p => p.userId ? `${p.userId}__${slugify(p.childName)}__${sessSlug(p.session)}` : null;   // older notices had no term
        const BAL_LABEL = { pending: "PENDING", partial: "PARTIALLY PAID", paid: "PAID", cancelled: "CANCELLED" };
        const balActive = b => b && ["pending", "partial"].includes(b.status);

        // The school's real bill, worked out here from the PUBLISHED fee schedule (not from the parent's form).
        function computeBill(item) {
            const c = Object.keys(CATS).find(k => CATS[k].key === item.classInterest), t = TERM_SLUG[item.term];
            if (!c || !t || !item.session) return null;
            if (t === "t1" && !["New Entry", "Returning Student"].includes(item.studentType)) return null;
            const pub = feeDocs[schedId(item.session, c, t)];
            const ok = pub && pub.status === "published" && pub.components && termFields(t).every(([k]) => Number.isFinite(pub.components[k]) && pub.components[k] >= 0);
            const tot = calcTotals(ok ? pub.components : defaultComps(c, t), t);
            const amount = t === "t1" ? (item.studentType === "New Entry" ? tot.newTotal1st : tot.returningSubtotal1st) : tot.term23Total;
            return { amount, source: ok ? `published fees v${pub.version}` : "built-in fees" };
        }
        // Total of APPROVED payments for this child/term/session. Skips payment `excludeId`; adds it back if `thisStatus` is approved.
        function groupApproved(item, excludeId, thisStatus) {
            let sum = currentPayments.filter(p => p.id !== excludeId && !p.chargeId && p.status === "approved" && p.userId === item.userId && slugify(p.childName) === slugify(item.childName) && p.session === item.session && p.term === item.term)
                .reduce((a, p) => a + Number(p.amountPaid || 0), 0);
            if (thisStatus === "approved") sum += Number(item.amountPaid || 0);
            return round2(sum);
        }

        function balanceBlocks(item) {
            const head = `<hr class="my-4"><h6 class="fw-bold">Outstanding Payment Balance</h6>`;
            if (!item.userId) return { section: head + `<div class="small text-muted">This record has no parent account attached, so a balance cannot be sent.</div>` };
            if (item.chargeId) {
                const ch = chargesMap[item.chargeId];
                return { section: head.replace("Outstanding Payment Balance", "Additional Charge Payment") + (ch ? `<div class="p-3 border rounded small"><div class="fw-bold mb-1">${(ch.items || []).map(i => escapeHtml(i.name) + " × " + i.qty).join(", ")}</div>
                    <div class="bill-total-line fw-normal"><span>Total payable</span><span>${naira(ch.totalPayable)}</span></div><div class="bill-total-line fw-normal"><span>Verified payments</span><span>${naira(ch.paidAmount)}</span></div>
                    <div class="bill-total-line"><span>Remaining</span><span>${naira(ch.remainingAmount)}</span></div><div class="text-muted mt-1">Approving this payment updates the charge automatically.</div></div>` : `<div class="small text-muted">The linked charge could not be found.</div>`) };
            }
            const needsFix = !item.term || !["Returning Student", "New Entry", "Not applicable"].includes(item.studentType || "");
            const opt = (v, cur) => `<option ${cur === v ? "selected" : ""}>${v}</option>`;
            const fix = `<details class="mb-3" ${needsFix ? "open" : ""}><summary class="small fw-bold">Term and student type${needsFix ? " (please set these first)" : ""}</summary>
                <div class="row g-2 mt-1"><div class="col-12 col-md-5"><select id="fixTerm" class="form-select filter-select"><option value="">Term…</option>${["1st Term", "2nd Term", "3rd Term"].map(x => opt(x, item.term)).join("")}</select></div>
                <div class="col-12 col-md-5"><select id="fixType" class="form-select filter-select"><option value="">Type…</option>${["Returning Student", "New Entry", "Not applicable"].map(x => opt(x, item.studentType)).join("")}</select></div>
                <div class="col-12 col-md-2"><button class="btn btn-outline-secondary w-100" id="btnFixTerm">Save</button></div></div>
                <div class="small text-muted mt-1">Use this if the parent picked the wrong term or type. The change is recorded on the payment.</div></details>`;
            if (needsFix) return { section: head + fix };
            const bill = computeBill(item);
            if (!bill) return { section: head + fix + `<div class="small text-danger">The bill for this class and term could not be worked out.</div>` };
            const key = balId(item), b = currentBalances[key], legacy = currentBalances[legacyBalId(item)];
            const others = groupApproved(item, item.id, "x"), counted = item.status === "approved";
            const paid = round2(others + (counted ? Number(item.amountPaid) : 0)), remaining = Math.max(0, round2(bill.amount - paid));
            const ifApproved = Math.max(0, round2(bill.amount - others - Number(item.amountPaid)));
            const row = (l, v, cls = "") => `<div class="bill-total-line fw-normal ${cls}"><span>${l}</span><span>${v}</span></div>`;
            const summary = `<div class="p-3 border rounded mb-3 small">
                ${row("Actual bill (" + escapeHtml(item.term) + (item.term === "1st Term" ? ", " + escapeHtml(item.studentType) : "") + ")", naira(bill.amount))}
                <div class="text-muted mb-1">${escapeHtml(item.classInterest)} · ${escapeHtml(item.session)} · from ${bill.source}</div>
                ${Number(item.expectedAmount) && Number(item.expectedAmount) !== bill.amount && item.term ? `<div class="text-danger mb-1">The parent's form showed ${naira(item.expectedAmount)}. The figure above is the school's own.</div>` : ""}
                ${row("Approved payments counted", naira(paid))}
                ${row("Remaining balance", naira(remaining), "text-danger")}
                ${!counted ? `<div class="text-muted mt-1">This payment (${naira(item.amountPaid)}) is not approved yet, so it is not counted. If you approve it, the remaining balance becomes <strong>${naira(ifApproved)}</strong>.</div>` : ""}</div>`;
            const notice = b ? `<div class="p-2 border rounded mb-3 small"><span class="bill-pill ${b.status}">${BAL_LABEL[b.status]}</span> <span class="ms-1">Notice shows: bill ${naira(b.originalAmount)} · paid ${naira(b.paidAmount)} · remaining <strong>${naira(b.remainingAmount)}</strong></span></div>` : "";
            const legacyBox = balActive(legacy) ? `<div class="p-2 border border-danger rounded mb-3 small"><strong class="text-danger">An older notice (made before terms were recorded) is still showing to this parent:</strong> remaining ${naira(legacy.remainingAmount)}. <button class="btn btn-sm btn-outline-danger ms-2" id="btnBalLegacy">Cancel old notice</button></div>` : "";
            const section = `${head}${fix}${legacyBox}${summary}${notice}
                <label class="form-label fw-bold small">Message to Parent (optional)</label>
                <textarea id="balMsg" class="form-control filter-input mb-2" rows="2" maxlength="500" placeholder="e.g. Please complete your outstanding school fees.">${balActive(b) ? escapeHtml(b.message || "") : ""}</textarea>
                <details class="mb-3"><summary class="small fw-bold">Special case: a different bill (discount or scholarship)</summary>
                    <div class="row g-2 mt-1"><div class="col-12 col-md-5"><input type="number" min="0" step="0.01" id="balBill" class="form-control filter-input" placeholder="Bill amount (₦)"></div>
                    <div class="col-12 col-md-7"><input type="text" id="balReason" maxlength="120" class="form-control filter-input" placeholder="Reason (required)"></div></div></details>
                <div class="d-flex flex-wrap gap-2"><button class="btn btn-view-action fw-bold" id="btnSendBalance" ${remaining <= 0 ? "disabled" : ""}>Send Outstanding Balance</button>
                ${balActive(b) ? `<button class="btn btn-outline-success fw-bold" id="btnBalPaid">Mark Fully Paid</button><button class="btn btn-outline-danger fw-bold" id="btnBalCancel">Cancel Notice</button>` : ""}</div>
                <div class="small text-muted mt-2">Sending again refreshes the notice using today's published fee and the payments approved so far.</div>`;
            return { section, bill, paid };
        }

        function wireBalance(item) {
            if ($("btnFixTerm")) $("btnFixTerm").onclick = async () => {
                const term = $("fixTerm").value; let type = $("fixType").value;
                if (term && term !== "1st Term") type = "Not applicable";
                if (!term || !type || (term === "1st Term" && type === "Not applicable")) return toast("Choose the term and the student type.", "danger");
                const probe = { ...item, term, studentType: type }, nb = computeBill(probe);
                try {
                    await updateDoc(doc(db, "payments", item.id), { term, studentType: type, ...(nb ? { expectedAmount: nb.amount } : {}),
                        corrections: arrayUnion({ at: new Date().toISOString(), by: auth.currentUser.email, from: { term: item.term || null, studentType: item.studentType || null }, to: { term, studentType: type } }) });
                    toast("Saved. Reopen Review Proof to see the updated bill.");
                    const m = bootstrap.Modal.getInstance($("paymentModal")); if (m) m.hide();
                } catch (e) { toast("Could not save: " + (e.code || e.message), "danger"); }
            };
            if ($("btnBalLegacy")) $("btnBalLegacy").onclick = () => closeBalance(legacyBalId(item), "cancelled");
            if (!$("btnSendBalance")) return;
            const key = balId(item);
            $("btnSendBalance").onclick = () => {
                const calc = computeBill(item); if (!calc) return;
                let bill = calc.amount, override = null;
                const ob = $("balBill").value.trim();
                if (ob !== "") {
                    const v = round2(Number(ob)), why = $("balReason").value.trim();
                    if (!Number.isFinite(v) || v <= 0 || v > 100000000) return toast("Enter a valid bill amount above zero.", "danger");
                    if (why.length < 3) return toast("Please give a short reason for the different bill.", "danger");
                    bill = v; override = { amount: v, reason: why };
                }
                const paid = groupApproved(item, item.id, item.status), remaining = Math.max(0, round2(bill - paid)), message = $("balMsg").value.trim();
                if (remaining <= 0) return toast("Nothing is outstanding for this term.", "danger");
                $("balConfirmBody").innerHTML = `<div class="mb-1"><strong>Parent:</strong> ${escapeHtml(item.parentName || "N/A")}</div><div class="mb-1"><strong>Student:</strong> ${escapeHtml(item.childName || "N/A")}</div>
                    <div class="mb-1"><strong>Class / Term:</strong> ${escapeHtml(item.classInterest)} · ${escapeHtml(item.term)} · ${escapeHtml(item.session || "")}</div>
                    <div class="mb-1"><strong>Actual bill:</strong> ${naira(bill)}${override ? ` <span class="text-muted">(special: ${escapeHtml(override.reason)})</span>` : ""}</div>
                    <div class="mb-1"><strong>Approved payments:</strong> ${naira(paid)}</div>
                    <div class="mb-1"><strong>Outstanding amount:</strong> <span class="fw-bold fs-5">${naira(remaining)}</span></div>
                    ${item.status !== "approved" ? `<div class="mb-1 text-danger small">This payment (${naira(item.amountPaid)}) is not approved, so it is not counted.</div>` : ""}
                    <div><strong>Message:</strong> ${message ? escapeHtml(message) : '<span class="text-muted">None</span>'}</div>`;
                const m = bootstrap.Modal.getOrCreateInstance($("balanceConfirmModal")); m.show();
                $("btnBalConfirm").onclick = async () => {
                    const btn = $("btnBalConfirm"); if (btn.disabled) return; btn.disabled = true;   // blocks double clicks
                    try { await sendBalance(item, key, { bill, paid, remaining, message, override, source: calc.source }); m.hide(); toast("Outstanding balance sent to the parent."); }
                    catch (e) { toast("Could not send: " + (e.code || e.message), "danger"); }
                    finally { btn.disabled = false; }
                };
            };
            if ($("btnBalPaid")) $("btnBalPaid").onclick = () => closeBalance(key, "paid");
            if ($("btnBalCancel")) $("btnBalCancel").onclick = () => closeBalance(key, "cancelled");
        }

        async function sendBalance(item, key, r) {
            const ref = doc(db, "paymentBalanceNotifications", key), u = auth.currentUser;
            await runTransaction(db, async tx => {
                const snap = await tx.get(ref), old = snap.exists() ? snap.data() : null, now = serverTimestamp();
                const base = { userId: item.userId, parentName: item.parentName || "", parentEmail: item.parentEmail || "", childName: item.childName, classInterest: item.classInterest || "",
                    currency: "NGN", session: item.session || "", term: item.term, studentType: item.studentType || "", message: r.message,
                    originalAmount: r.bill, paidAmount: r.paid, remainingAmount: r.remaining, status: r.paid > 0 ? "partial" : "pending",
                    billSource: r.override ? "special: " + r.override.reason : r.source, sentByUid: u.uid, sentByEmail: u.email, updatedAt: now, lastSentAt: now };
                if (old) tx.update(ref, base); else tx.set(ref, { ...base, createdAt: now });
                tx.set(doc(collection(ref, "history")), { action: old ? "amount_corrected" : "sent", previousAmount: old ? old.remainingAmount : null, newAmount: r.remaining, billAmount: r.bill, approvedTotal: r.paid,
                    previousStatus: old ? old.status : null, newStatus: base.status, message: r.message, byUid: u.uid, byEmail: u.email, at: now });
            });
        }

        async function closeBalance(id, status) {
            if (!id) return;
            if (!confirm(status === "paid" ? "Mark this balance as fully paid? The parent's PENDING warning will disappear." : "Cancel this outstanding balance notice? The parent will no longer see it.")) return;
            const ref = doc(db, "paymentBalanceNotifications", id), u = auth.currentUser;
            try {
                await runTransaction(db, async tx => {
                    const snap = await tx.get(ref); if (!snap.exists() || !balActive(snap.data())) return; const b = snap.data();
                    tx.update(ref, { status, remainingAmount: status === "paid" ? 0 : b.remainingAmount, paidAmount: status === "paid" ? b.originalAmount : b.paidAmount, updatedAt: serverTimestamp() });
                    tx.set(doc(collection(ref, "history")), { action: status === "paid" ? "marked_paid" : "cancelled", previousAmount: b.remainingAmount, newAmount: status === "paid" ? 0 : b.remainingAmount,
                        previousStatus: b.status, newStatus: status, byUid: u.uid, byEmail: u.email, at: serverTimestamp() });
                });
                toast(status === "paid" ? "Balance marked as fully paid." : "Notice cancelled.");
            } catch (e) { toast("Could not update: " + (e.code || e.message), "danger"); }
        }

        // Total of APPROVED payments linked to an additional charge (recounted, never subtracted).
        function chargePaid(cid, excludeId, thisStatus, thisAmount) {
            let sum = currentPayments.filter(p => p.chargeId === cid && p.id !== excludeId && p.status === "approved").reduce((a, p) => a + Number(p.amountPaid || 0), 0);
            if (thisStatus === "approved") sum += Number(thisAmount || 0);
            return round2(sum);
        }
        function syncCharge(tx, cRef, c, cid, excludeId, thisStatus, thisAmount, u, action) {
            if (c.status === "cancelled") return;
            const paid = chargePaid(cid, excludeId, thisStatus, thisAmount), rem = Math.max(0, round2(c.totalPayable - paid)), st = rem === 0 ? "completed" : (paid > 0 ? "payment_verified" : "awaiting_payment");
            tx.update(cRef, { paidAmount: paid, remainingAmount: rem, status: st, updatedAt: serverTimestamp() });
            if (c.enquiryId) { const eRef = doc(db, "itemEnquiries", c.enquiryId);
                tx.update(eRef, { status: st, updatedAt: serverTimestamp() });
                tx.set(doc(collection(eRef, "audit")), { action, paymentId: excludeId, newStatus: st, approvedTotal: paid, remaining: rem, byUid: u.uid, byEmail: u.email, at: serverTimestamp() }); }
        }

        // Permanently remove a payment, its photos, and recount any balance or charge that used it. A log line is kept.
        async function deletePaymentCompletely(item, modal) {
            const typed = prompt(`Permanently delete this payment?\n\nStudent: ${item.childName || "N/A"}\nAmount: ${naira(item.amountPaid)}\nStatus: ${item.status || "pending"}\n\n` +
                (item.status === "approved" ? "It is APPROVED, so the balance will be recalculated without it.\n\n" : "") +
                "The passport photo and receipt are erased too. This cannot be undone.\n\nType DELETE to confirm:");
            if (typed === null) return;
            if (typed.trim() !== "DELETE") return toast("Nothing was deleted (you did not type DELETE).", "danger");
            const u = auth.currentUser, key = item.chargeId ? null : balId(item), cid = item.chargeId || null;
            try {
                await runTransaction(db, async tx => {
                    const bRef = key ? doc(db, "paymentBalanceNotifications", key) : null, cRef = cid ? doc(db, "additionalCharges", cid) : null;
                    const bS = bRef ? await tx.get(bRef) : null, cS = cRef ? await tx.get(cRef) : null;
                    tx.set(doc(collection(db, "paymentDeletionLogs")), { paymentId: item.id, userId: item.userId || null, parentName: item.parentName || "", parentEmail: item.parentEmail || "",
                        childName: item.childName || "", classInterest: item.classInterest || "", session: item.session || "", term: item.term || "", studentType: item.studentType || "", chargeId: cid,
                        amountPaid: Number(item.amountPaid) || 0, status: item.status || "pending", bankReference: item.bankReference || "", deletedByUid: u.uid, deletedByEmail: u.email, deletedAt: serverTimestamp() });
                    tx.delete(doc(db, "payments", item.id, "files", "passport"));
                    tx.delete(doc(db, "payments", item.id, "files", "receipt"));
                    tx.delete(doc(db, "payments", item.id));
                    if (bS && bS.exists() && bS.data().status !== "cancelled") {
                        const b = bS.data(), paid = groupApproved(item, item.id, "deleted"), rem = Math.max(0, round2(b.originalAmount - paid)), st = rem === 0 ? "paid" : (paid > 0 ? "partial" : "pending");
                        tx.update(bRef, { paidAmount: paid, remainingAmount: rem, status: st, updatedAt: serverTimestamp() });
                        tx.set(doc(collection(bRef, "history")), { action: "payment_deleted", paymentId: item.id, previousAmount: b.remainingAmount, newAmount: rem, approvedTotal: paid, previousStatus: b.status, newStatus: st, byUid: u.uid, byEmail: u.email, at: serverTimestamp() });
                    }
                    if (cS && cS.exists()) syncCharge(tx, cRef, cS.data(), cid, item.id, "deleted", 0, u, "payment_deleted");
                });
                modal.hide(); toast("Payment deleted completely.");
            } catch (e) { toast("Could not delete: " + (e.code || e.message), "danger"); }
        }

        // Save the approve/reject decision AND recount the balance / charge in one step (recount, not subtract).
        async function savePaymentAndSync(id, item, payload, newStatus) {
            const pRef = doc(db, "payments", id), key = item.chargeId ? null : balId(item), cid = item.chargeId || null;
            if (!key && !cid) { await updateDoc(pRef, payload); return; }
            const u = auth.currentUser, bRef = key ? doc(db, "paymentBalanceNotifications", key) : null, cRef = cid ? doc(db, "additionalCharges", cid) : null;
            await runTransaction(db, async tx => {
                const bS = bRef ? await tx.get(bRef) : null, cS = cRef ? await tx.get(cRef) : null;
                tx.update(pRef, payload);
                if (bS && bS.exists() && bS.data().status !== "cancelled") {
                    const b = bS.data(), paid = groupApproved(item, id, newStatus), rem = Math.max(0, round2(b.originalAmount - paid)), st = rem === 0 ? "paid" : (paid > 0 ? "partial" : "pending");
                    if (!(paid === b.paidAmount && rem === b.remainingAmount)) {
                        tx.update(bRef, { paidAmount: paid, remainingAmount: rem, status: st, updatedAt: serverTimestamp() });
                        tx.set(doc(collection(bRef, "history")), { action: "payment_synced", paymentId: id, previousAmount: b.remainingAmount, newAmount: rem, approvedTotal: paid, previousStatus: b.status, newStatus: st, byUid: u.uid, byEmail: u.email, at: serverTimestamp() });
                    }
                }
                if (cS && cS.exists()) syncCharge(tx, cRef, cS.data(), cid, id, newStatus, item.amountPaid, u, "payment_" + newStatus);
            });
        }

        // =====================================================================
        // FEE & ITEM LOOKUP · ITEM & ACTIVITY MANAGEMENT · PARENT ENQUIRIES
        // Collections: catalogItems, catalogAuditLogs, itemEnquiries (+/audit),
        //              enquiryDrafts (admin-only), additionalCharges
        // School fees are NOT copied here: they are read from Session Bills (feeSchedules).
        // =====================================================================
        const ITEM_CATS = ["One Set of Uniform", "Extra Uniforms", "Sportswear", "Extracurricular Activities", "Transport/Bus Services", "Creche", "After-School Care", "Other Optional Charges"];
        const BILLING = { term: "Per term", month: "Per month", item: "Per item", session: "Per session", once: "One-off", unspecified: "Not specified" };
        const ENQ_STATUS = { pending_review: "Pending Review", under_review: "Under Review", approved: "Approved", rejected: "Rejected", awaiting_payment: "Awaiting Payment", payment_submitted: "Payment Submitted", payment_verified: "Payment Verified", completed: "Completed" };
        const ENQ_PILL = { pending_review: "pending", under_review: "partial", approved: "paid", rejected: "cancelled", awaiting_payment: "pending", payment_submitted: "partial", payment_verified: "paid", completed: "paid" };
        let catalog = {}, itemEnqs = [], chargesMap = {}, activeSessionName = "";
        const NOTE_BILL = "Billing frequency is not stated in the supplied price list. Confirm it, then set it.";
        // Old entries that were replaced by better ones. "Load school price list" removes them (a record is kept in the audit log).
        const RETIRED_SEED = { "set-gown": "Replaced by two separate items: One Gown/Short (₦15,000) and One Trouser/Skirt (₦25,000)." };
        // [id, name, category, price, priceMax, billing, flag-note, depends-on-location]   (prices exactly as supplied)
        const SEED = [
            ["set-shirt", "One Shirt/Blouse", "One Set of Uniform", 13000], ["set-college-shirt", "College Shirt", "One Set of Uniform", 16000],
            ["set-gown-short", "One Gown/Short", "One Set of Uniform", 15000], ["set-trouser-skirt", "One Trouser/Skirt", "One Set of Uniform", 25000],
            ["set-tie", "One Tie (Primary)", "One Set of Uniform", 5000], ["set-socks", "One Pair of Socks", "One Set of Uniform", 2000], ["set-blazer", "Blazer", "One Set of Uniform", 25000],
            ["sport-polo", "One Sports Polo", "Sportswear", 10000],
            ["sport-short", "One Sports Short", "Sportswear", 15000, null, "item", "Sportswear lists this at ₦15,000 but Extra Uniforms lists Sports Short at ₦10,000. Both are kept as supplied. Confirm which is correct."],
            ["extra-shirt", "Shirts/Blouses", "Extra Uniforms", 13000], ["extra-gown", "Gown/Short Trouser", "Extra Uniforms", 15000], ["extra-hat", "Hat", "Extra Uniforms", 7000],
            ["extra-swimsuit", "Swimsuit", "Extra Uniforms", 10000], ["extra-college-tie", "College Tie", "Extra Uniforms", 5000], ["extra-socks", "Socks", "Extra Uniforms", 2000],
            ["extra-cardigan", "Cardigan", "Extra Uniforms", 10000], ["extra-polo", "Sports Polo", "Extra Uniforms", 10000],
            ["extra-short", "Sports Short", "Extra Uniforms", 10000, null, "item", "Extra Uniforms lists ₦10,000 but Sportswear lists One Sports Short at ₦15,000. Both are kept as supplied. Confirm which is correct."],
            ["extra-pop-socks", "Pop Socks", "Extra Uniforms", 7000],
            ["club-science", "Science Club", "Extracurricular Activities", 15000, null, "unspecified", NOTE_BILL], ["club-taekwondo", "Taekwondo", "Extracurricular Activities", 20000, null, "unspecified", NOTE_BILL],
            ["club-chess", "Chess Club", "Extracurricular Activities", 10000, null, "unspecified", NOTE_BILL], ["club-ballet", "Ballet", "Extracurricular Activities", 15000, null, "unspecified", NOTE_BILL],
            ["club-art", "Art", "Extracurricular Activities", 10000, null, "unspecified", NOTE_BILL], ["club-coding", "Coding", "Extracurricular Activities", 15000, null, "unspecified", NOTE_BILL],
            ["club-readers", "Reader's Club", "Extracurricular Activities", 15000, null, "unspecified", NOTE_BILL],
            ...[["spelling", "Spelling Club"], ["maths", "Maths Club"], ["french", "French Club"], ["music", "Music Club"], ["cooking", "Cooking Club"], ["garment", "Garment Making Club"]].map(([k, n]) =>
                ["club-" + k, n, "Extracurricular Activities", 30000, null, "term", "Listed as one grouped entry at ₦30,000 per term. Confirm whether ₦30,000 applies to each club separately."]),
            ["club-soccer", "Soccer", "Extracurricular Activities", 25000, null, "term"],
            ["swim-activity", "Swimming Activity", "Extracurricular Activities", 25000, null, "unspecified", NOTE_BILL],
            ["bus", "School Bus", "Transport/Bus Services", 150000, 180000, "unspecified", "The fee depends on the student's location (₦150,000 – ₦180,000). Billing frequency is not stated. Confirm it.", true],
            ["creche", "Creche", "Creche", 30000, null, "month"], ["after-school", "After-School Care", "After-School Care", 30000, null, "month"]
        ];

        // ---------- Lookup index ----------
        const priceText = e => e.price == null ? "Price to be confirmed" : (e.priceMax ? `${naira(e.price)} – ${naira(e.priceMax)}` : naira(e.price));
        function feeEntries() {
            const out = [], s = activeSessionName;
            Object.keys(CATS).forEach(c => ["t1", "t2", "t3"].forEach(t => {
                const pub = s && feeDocs[schedId(s, c, t)], ok = pub && pub.status === "published" && pub.components;
                const comps = ok ? pub.components : defaultComps(c, t), tot = calcTotals(comps, t);
                const src = ok ? `Published fees v${pub.version} (${s})` : "Built-in approved fees (not yet published in Session Bills)";
                const base = { cat: "School Fees", billing: "Per term", cls: c, term: t, classes: [], terms: [], enabled: true };
                const lbl = Object.fromEntries(termFields(t)), brk = (keys) => keys.map(k => `${F1.find(x => x[0] === k)[1]} ${naira(comps[k])}`).join(" + ");
                termFields(t).forEach(([k, l]) => out.push({ ...base, name: `${CATS[c].name} · ${TERMS[t]} · ${l}`, price: comps[k], info: `Fee component. ${src}` }));
                if (t === "t1") {
                    const r = ["tuition", "maintenance", "textbooks", "notebooks", "eduSupplies", "event"];
                    out.push({ ...base, name: `${CATS[c].name} · 1st Term · Old Students' Fee (Returning Student total)`, price: tot.returningSubtotal1st, info: `${brk(r)}. ${src}` });
                    out.push({ ...base, name: `${CATS[c].name} · 1st Term · New Entry Total`, price: tot.newTotal1st, info: `Old Students' Fee ${naira(tot.returningSubtotal1st)} + Uniform (two sets) ${naira(comps.uniform)} + P.E. Wears ${naira(comps.peWear)}. ${src}` });
                } else out.push({ ...base, name: `${CATS[c].name} · ${TERMS[t]} · Total Bill`, price: tot.term23Total, info: `${brk(["tuition", "maintenance", "event"])}. ${src}` });
            }));
            return out;
        }
        function catalogEntries() {
            return Object.entries(catalog).map(([id, d]) => ({ id, name: d.name, cat: d.category, price: d.price == null ? null : d.price, priceMax: d.priceMax || null, billing: BILLING[d.billing] || "Not specified",
                classes: d.classes || [], terms: d.terms || [], enabled: d.enabled !== false, flag: !!d.needsConfirmation, loc: !!d.locationDependent, info: [d.description, d.note].filter(Boolean).join(" ") }));
        }
        function renderLookup() {
            if (!$("lkResults")) return;
            const q = $("lkQuery").value.trim().toLowerCase().split(/\s+/).filter(Boolean), cat = $("lkCat").value, cl = $("lkClass").value, tm = $("lkTerm").value;
            const all = feeEntries().concat(catalogEntries());
            const rows = all.filter(e => {
                if (cat && e.cat !== cat) return false;
                if (cl && (e.cls ? e.cls !== cl : (e.classes.length && !e.classes.includes(cl)))) return false;
                if (tm && (e.term ? e.term !== tm : (e.terms.length && !e.terms.includes(tm)))) return false;
                const hay = `${e.name} ${e.cat} ${e.info || ""} ${e.billing}`.toLowerCase();
                return q.every(w => hay.includes(w));
            });
            $("lkNames").innerHTML = [...new Set(all.map(e => e.name))].slice(0, 400).map(n => `<option value="${escapeHtml(n)}">`).join("");
            $("lkCount").textContent = `${rows.length} result${rows.length === 1 ? "" : "s"}${rows.length > 60 ? " (showing the first 60, type more to narrow down)" : ""}`;
            $("lkResults").innerHTML = rows.length ? rows.slice(0, 60).map(e => `<div class="col-md-6 col-xl-4"><div class="table-card p-3 h-100">
                <div class="d-flex justify-content-between gap-2"><strong>${escapeHtml(e.name)}</strong><span class="bill-pill none text-nowrap align-self-start">${escapeHtml(e.cat)}</span></div>
                <div class="fs-4 fw-bold my-1">${priceText(e)}</div>
                <div class="small text-muted">${escapeHtml(e.billing)}${e.loc ? " · Depends on location" : ""}</div>
                ${e.info ? `<div class="small mt-1">${escapeHtml(e.info)}</div>` : ""}
                <div class="mt-2">${e.enabled ? '<span class="bill-pill published">AVAILABLE</span>' : '<span class="bill-pill cancelled">NOT AVAILABLE</span>'} ${e.flag ? '<span class="bill-pill draft">NEEDS CONFIRMATION</span>' : ""}</div></div></div>`).join("")
                : `<div class="col-12 text-center text-muted py-4">Nothing matches that search.</div>`;
        }

        // ---------- Item & Activity Management ----------
        const catAudit = (action, id, previous, next) => setDoc(doc(collection(db, "catalogAuditLogs")), { action, itemId: id, previous: previous || null, next: next || null, byUid: auth.currentUser.uid, byEmail: auth.currentUser.email, createdAt: serverTimestamp() });
        function renderItems() {
            if (!$("itTable")) return;
            const q = $("itSearch").value.trim().toLowerCase(), cat = $("itFilterCat").value;
            const rows = Object.entries(catalog).filter(([, d]) => (!cat || d.category === cat) && (!q || `${d.name} ${d.category}`.toLowerCase().includes(q))).sort((a, b) => ITEM_CATS.indexOf(a[1].category) - ITEM_CATS.indexOf(b[1].category) || a[1].name.localeCompare(b[1].name));
            $("itTable").innerHTML = rows.length ? rows.map(([id, d]) => `<tr><td class="fw-bold">${escapeHtml(d.name)}${d.needsConfirmation ? ' <span class="bill-pill draft">CONFIRM</span>' : ""}</td><td>${escapeHtml(d.category)}</td>
                <td>${priceText({ price: d.price == null ? null : d.price, priceMax: d.priceMax })}</td><td>${BILLING[d.billing] || "Not specified"}</td>
                <td><span class="bill-pill ${d.enabled !== false ? "published" : "cancelled"}">${d.enabled !== false ? "ENABLED" : "DISABLED"}</span></td>
                <td class="text-end text-nowrap"><button class="btn btn-sm btn-outline-secondary" data-edit="${id}">Edit</button> <button class="btn btn-sm btn-outline-secondary" data-toggle="${id}">${d.enabled !== false ? "Disable" : "Enable"}</button> <button class="btn btn-sm btn-outline-danger" data-del="${id}" title="Remove this row completely"><i class="bi bi-trash"></i></button></td></tr>`).join("")
                : `<tr><td colspan="6" class="text-center py-4 text-muted">No items yet. Press "Load school price list" to add the supplied list.</td></tr>`;
        }
        function openItemModal(id) {
            const d = id ? catalog[id] : null;
            $("itModalTitle").textContent = d ? "Edit Item" : "Add Item"; $("itId").value = id || "";
            $("itName").value = d ? d.name : ""; $("itCat").value = d ? d.category : ITEM_CATS[0];
            $("itPrice").value = d && d.price != null ? d.price : ""; $("itPriceMax").value = d && d.priceMax ? d.priceMax : "";
            $("itBilling").value = d ? (d.billing || "unspecified") : "unspecified"; $("itNote").value = d ? (d.description || d.note || "") : "";
            $("itLoc").checked = !!(d && d.locationDependent); $("itConfirm").checked = d ? !!d.needsConfirmation : false; $("itEnabled").checked = d ? d.enabled !== false : true;
            document.querySelectorAll(".it-cls").forEach(c => c.checked = !!(d && (d.classes || []).includes(c.value)));
            document.querySelectorAll(".it-term").forEach(c => c.checked = !!(d && (d.terms || []).includes(c.value)));
            bootstrap.Modal.getOrCreateInstance($("itemModal")).show();
        }
        async function saveItem() {
            const name = $("itName").value.trim(), cat = $("itCat").value, billing = $("itBilling").value;
            const pr = $("itPrice").value.trim(), pm = $("itPriceMax").value.trim();
            const price = pr === "" ? null : round2(Number(pr)), priceMax = pm === "" ? null : round2(Number(pm));
            if (name.length < 2) return toast("Please enter the item name.", "danger");
            if (!ITEM_CATS.includes(cat) || !BILLING[billing]) return toast("Choose a category and billing frequency.", "danger");
            if ((price !== null && (!Number.isFinite(price) || price < 0 || price > 10000000)) || (priceMax !== null && (!Number.isFinite(priceMax) || price === null || priceMax < price || priceMax > 10000000))) return toast("Check the price (the highest price must not be below the price).", "danger");
            const id = $("itId").value || (slugify(name) + "-" + Math.random().toString(36).slice(2, 6)), old = catalog[id], now = serverTimestamp();
            const data = { name, category: cat, price, priceMax, billing, classes: [...document.querySelectorAll(".it-cls:checked")].map(c => c.value), terms: [...document.querySelectorAll(".it-term:checked")].map(c => c.value),
                description: $("itNote").value.trim(), note: old ? (old.note || "") : "", locationDependent: $("itLoc").checked, needsConfirmation: $("itConfirm").checked, enabled: $("itEnabled").checked, updatedAt: now, updatedBy: auth.currentUser.email, ...(old ? {} : { createdAt: now, source: "admin" }) };
            const btn = $("btnItemSave"); btn.disabled = true;
            try { await setDoc(doc(db, "catalogItems", id), data, { merge: true }); await catAudit(old ? "update" : "create", id, old ? { name: old.name, price: old.price, priceMax: old.priceMax || null, billing: old.billing, enabled: old.enabled !== false } : null, { name, price, priceMax, billing, enabled: data.enabled });
                bootstrap.Modal.getInstance($("itemModal")).hide(); toast("Item saved."); }
            catch (e) { toast("Could not save: " + (e.code || e.message), "danger"); } finally { btn.disabled = false; }
        }
        async function deleteItem(id) {
            const d = catalog[id]; if (!d) return;
            if (!confirm(`Remove "${d.name}" completely?\n\nIt disappears from the list, the lookup and the parent portal. Enquiries already sent keep their own copy of the item. A record of this removal is kept.`)) return;
            const u = auth.currentUser, batch = writeBatch(db);
            batch.set(doc(collection(db, "catalogAuditLogs")), { action: "delete", itemId: id, previous: { name: d.name, category: d.category, price: d.price == null ? null : d.price, priceMax: d.priceMax || null, billing: d.billing || null, enabled: d.enabled !== false }, next: null, byUid: u.uid, byEmail: u.email, createdAt: serverTimestamp() });
            batch.delete(doc(db, "catalogItems", id));
            try { await batch.commit(); toast("Item removed."); } catch (e) { toast("Could not remove: " + (e.code || e.message), "danger"); }
        }
        async function seedCatalog() {
            const fresh = SEED.filter(s => !catalog[s[0]]), retire = Object.keys(RETIRED_SEED).filter(id => catalog[id]);
            if (!fresh.length && !retire.length) return toast("The school price list is already up to date.");
            if (!confirm(`Add ${fresh.length} new item(s) from the school price list` + (retire.length ? ` and remove ${retire.length} outdated item(s) from the list` : "") + `? Other items are left untouched. Items marked CONFIRM need your decision.`)) return;
            const batch = writeBatch(db), now = serverTimestamp(), u = auth.currentUser;
            fresh.forEach(([id, name, category, price, priceMax, billing, flag, loc]) => batch.set(doc(db, "catalogItems", id), { name, category, price: price == null ? null : price, priceMax: priceMax || null,
                billing: billing || "item", classes: [], terms: [], description: "", note: flag || "", locationDependent: !!loc, needsConfirmation: !!flag, enabled: true, source: "school price list", createdAt: now, updatedAt: now, updatedBy: u.email }));
            retire.forEach(id => batch.delete(doc(db, "catalogItems", id)));
            batch.set(doc(collection(db, "catalogAuditLogs")), { action: "seed", itemId: null, previous: retire.length ? retire.map(id => ({ id, name: catalog[id].name, price: catalog[id].price == null ? null : catalog[id].price, why: RETIRED_SEED[id] })) : null, next: { count: fresh.length, removed: retire.length }, byUid: u.uid, byEmail: u.email, createdAt: now });
            try { await batch.commit(); toast(`${fresh.length} item(s) added` + (retire.length ? `, ${retire.length} outdated item(s) removed.` : ".")); } catch (e) { toast("Could not load: " + (e.code || e.message), "danger"); }
        }

        // ---------- Parent Enquiries (optional items) ----------
        const fmtDate = ts => ts && ts.toDate ? ts.toDate().toLocaleDateString() : "…";
        function renderItemEnqs() {
            if (!$("ieTable")) return;
            const q = $("ieSearch").value.trim().toLowerCase(), st = $("ieStatus").value, from = $("ieFrom").value;
            const rows = itemEnqs.filter(e => (!st || e.status === st) && (!from || (e.createdAt && e.createdAt.toDate && e.createdAt.toDate().toISOString().slice(0, 10) >= from)) &&
                (!q || `${e.parentName} ${e.parentEmail} ${e.childName} ${e.classInterest} ${(e.items || []).map(i => i.name).join(" ")}`.toLowerCase().includes(q)));
            $("ieTable").innerHTML = rows.length ? rows.map(e => `<tr><td>${fmtDate(e.createdAt)}</td><td>${escapeHtml(e.parentName || "")}<div class="small text-muted">${escapeHtml(e.parentEmail || "")}</div></td>
                <td class="fw-bold">${escapeHtml(e.childName)}</td><td>${escapeHtml(e.classInterest)}</td><td class="small">${(e.items || []).map(i => `${escapeHtml(i.name)} × ${i.qty}`).join("<br>")}</td>
                <td><span class="bill-pill ${ENQ_PILL[e.status] || "none"}">${(ENQ_STATUS[e.status] || e.status).toUpperCase()}</span></td><td class="text-end"><button class="btn btn-view-action btn-sm" data-enq="${e.id}">Review</button></td></tr>`).join("")
                : `<tr><td colspan="7" class="text-center py-4 text-muted">No enquiries found.</td></tr>`;
        }
        async function openEnq(id) {
            const e = itemEnqs.find(x => x.id === id); if (!e) return;
            let dr = null; try { const s = await getDoc(doc(db, "enquiryDrafts", id)); dr = s.exists() ? s.data() : null; } catch (_) {}
            const ch = chargesMap[id], prev = (ch && ch.items) || (dr && dr.items) || [];
            const rows = (e.items || []).map((it, i) => { const p = prev.find(x => x.itemId === it.itemId), v = p ? p.unitPrice : (it.unitPrice == null ? "" : it.unitPrice);
                return `<tr><td>${escapeHtml(it.name)}<div class="small text-muted">${escapeHtml(it.category)}</div></td><td>${it.qty}</td><td>${it.unitPrice == null ? "—" : naira(it.unitPrice)}</td>
                <td style="width:150px"><input type="number" min="0" step="0.01" class="form-control form-control-sm ce-price" data-i="${i}" value="${v}"></td><td class="ce-line text-end fw-bold" data-i="${i}"></td></tr>`; }).join("");
            const locked = ch && ch.paidAmount > 0;
            $("ienqBody").innerHTML = `<div class="row g-2 small mb-3"><div class="col-12 col-md-6"><strong>Parent:</strong> ${escapeHtml(e.parentName || "")}</div><div class="col-12 col-md-6"><strong>Email:</strong> ${escapeHtml(e.parentEmail || "")}</div>
                <div class="col-12 col-md-6"><strong>Student:</strong> ${escapeHtml(e.childName)}</div><div class="col-12 col-md-6"><strong>Class:</strong> ${escapeHtml(e.classInterest)}</div>
                <div class="col-12 col-md-6"><strong>Session / Term:</strong> ${escapeHtml(e.session || "")} · ${escapeHtml(e.term || "")}</div><div class="col-12 col-md-6"><strong>Status:</strong> <span class="bill-pill ${ENQ_PILL[e.status] || "none"}">${(ENQ_STATUS[e.status] || e.status).toUpperCase()}</span></div>
                ${e.notes ? `<div class="col-12"><strong>Parent's note:</strong> ${escapeHtml(e.notes)}</div>` : ""}</div>
                <div class="table-responsive"><table class="table table-sm align-middle"><thead><tr><th>Item</th><th>Qty</th><th>Listed price</th><th>Confirmed price (₦)</th><th class="text-end">Line total</th></tr></thead><tbody>${rows}</tbody></table></div>
                <div class="row g-2 mb-2"><div class="col-md-4"><label class="form-label fw-bold small">Additional charge / outstanding balance (₦)</label><input type="number" min="0" step="0.01" id="ceExtra" class="form-control filter-input" value="${(ch && ch.additionalBalance) || (dr && dr.additionalBalance) || 0}"></div>
                <div class="col-md-8"><label class="form-label fw-bold small">Reason (required if you changed a listed price)</label><input type="text" id="ceReason" maxlength="150" class="form-control filter-input" value="${escapeHtml((dr && dr.reason) || e.adjustmentReason || "")}"></div></div>
                <div class="p-3 bg-light rounded border mb-3" id="ceTotals"></div>
                <label class="form-label fw-bold small">Remarks / instructions to the parent</label><textarea id="ceRemarks" class="form-control filter-input mb-3" rows="2" maxlength="500">${escapeHtml((dr && dr.remarks) || e.adminRemarks || "")}</textarea>
                <div class="row g-2 align-items-end"><div class="col-md-5"><label class="form-label fw-bold small">Decision</label><select id="ceStatus" class="form-select filter-select">
                    <option value="under_review">Under Review (save only)</option><option value="awaiting_payment">Approved · Awaiting Payment</option><option value="rejected">Rejected</option></select></div>
                <div class="col-md-7 d-flex gap-2"><button class="btn btn-outline-secondary fw-bold flex-fill" id="btnEnqSave">Save Review</button><button class="btn btn-view-action fw-bold flex-fill" id="btnEnqSend">SEND TO PARENT</button></div></div>
                ${locked ? `<div class="small text-danger mt-2">Payments of ${naira(ch.paidAmount)} have already been verified for this charge. Re-sending keeps them.</div>` : ""}
                <div class="small text-muted mt-2">The parent sees nothing until you press SEND TO PARENT. A sent charge appears in the parent's ledger under Additional Fees &amp; Activity Charges.</div>`;
            if (e.status === "rejected") $("ceStatus").value = "rejected"; else if (["awaiting_payment", "approved"].includes(e.status)) $("ceStatus").value = "awaiting_payment";
            const calc = () => { let sum = 0; document.querySelectorAll(".ce-price").forEach(inp => { const q = e.items[inp.dataset.i].qty, v = Number(inp.value), line = Number.isFinite(v) && inp.value !== "" ? round2(v * q) : 0;
                    document.querySelector(`.ce-line[data-i="${inp.dataset.i}"]`).textContent = inp.value === "" ? "—" : naira(line); sum += line; });
                const extra = Math.max(0, Number($("ceExtra").value) || 0);
                $("ceTotals").innerHTML = `<div class="bill-total-line fw-normal"><span>Confirmed items</span><span>${naira(sum)}</span></div><div class="bill-total-line fw-normal"><span>Additional balance</span><span>${naira(extra)}</span></div><div class="bill-total-line"><span>Total payable</span><span>${naira(round2(sum + extra))}</span></div>`; };
            document.querySelectorAll(".ce-price").forEach(i => i.addEventListener("input", calc)); $("ceExtra").addEventListener("input", calc); calc();
            $("btnEnqSave").onclick = () => saveEnquiry(e, false); $("btnEnqSend").onclick = () => saveEnquiry(e, true);
            bootstrap.Modal.getOrCreateInstance($("ienqModal")).show();
        }
        function readEnqForm(e) {
            const items = [], extra = Math.max(0, round2(Number($("ceExtra").value) || 0)); let changed = false, ok = true;
            document.querySelectorAll(".ce-price").forEach(inp => { const it = e.items[inp.dataset.i], v = round2(Number(inp.value));
                if (inp.value === "" || !Number.isFinite(v) || v < 0 || v > 10000000) ok = false;
                if (it.unitPrice != null && v !== it.unitPrice) changed = true;
                items.push({ itemId: it.itemId, name: it.name, category: it.category, qty: it.qty, listedPrice: it.unitPrice, unitPrice: v, lineTotal: round2(v * it.qty) }); });
            const confirmed = round2(items.reduce((a, i) => a + i.lineTotal, 0));
            return { items, ok, changed, extra, confirmed, total: round2(confirmed + extra), remarks: $("ceRemarks").value.trim(), reason: $("ceReason").value.trim(), decision: $("ceStatus").value };
        }
        async function saveEnquiry(e, send) {
            const f = readEnqForm(e), u = auth.currentUser, now = serverTimestamp(), eRef = doc(db, "itemEnquiries", e.id);
            if (!send) {
                if (f.decision !== "under_review") return toast("To approve or reject, press SEND TO PARENT.", "danger");
                try { await setDoc(doc(db, "enquiryDrafts", e.id), { items: f.items, additionalBalance: f.extra, reason: f.reason, remarks: f.remarks, updatedBy: u.email, updatedAt: now });
                    if (e.status === "pending_review") await updateDoc(eRef, { status: "under_review", updatedAt: now });
                    toast("Review saved. The parent cannot see it yet."); bootstrap.Modal.getInstance($("ienqModal")).hide(); }
                catch (err) { toast("Could not save: " + (err.code || err.message), "danger"); } return;
            }
            const reject = f.decision === "rejected";
            if (f.decision === "under_review") return toast("Choose Approved or Rejected before sending.", "danger");
            if (reject && f.remarks.length < 3) return toast("Please add a remark explaining the rejection.", "danger");
            if (!reject) {
                if (!f.ok) return toast("Every item needs a confirmed price.", "danger");
                if (f.total <= 0) return toast("The total payable must be above zero.", "danger");
                if (f.changed && f.reason.length < 3) return toast("Please give a reason for the changed price.", "danger");
            }
            if (!confirm(reject ? `Send the rejection for ${e.childName} to the parent?` : `Send ${naira(f.total)} to the parent of ${e.childName}? It will appear in their ledger as payable.`)) return;
            const btn = $("btnEnqSend"); btn.disabled = true;
            try {
                await runTransaction(db, async tx => {
                    const cRef = doc(db, "additionalCharges", e.id), cS = await tx.get(cRef), old = cS.exists() ? cS.data() : null;
                    const upd = { status: reject ? "rejected" : "awaiting_payment", adminRemarks: f.remarks, adjustmentReason: f.reason, decidedByUid: u.uid, decidedByEmail: u.email, decidedAt: now, updatedAt: now };
                    if (!reject) { const paid = old ? (old.paidAmount || 0) : 0, rem = Math.max(0, round2(f.total - paid));
                        Object.assign(upd, { confirmedItems: f.items, confirmedAmount: f.confirmed, additionalBalance: f.extra, totalPayable: f.total, status: rem === 0 ? "completed" : (paid > 0 ? "payment_verified" : "awaiting_payment") });
                        tx.set(cRef, { userId: e.userId, enquiryId: e.id, parentName: e.parentName || "", parentEmail: e.parentEmail || "", childName: e.childName, classInterest: e.classInterest, session: e.session || "", term: e.term || "", currency: "NGN",
                            items: f.items, confirmedAmount: f.confirmed, additionalBalance: f.extra, totalPayable: f.total, paidAmount: paid, remainingAmount: rem, adminRemarks: f.remarks, status: upd.status,
                            approvedByUid: u.uid, approvedByEmail: u.email, approvedAt: old ? old.approvedAt : now, updatedAt: now, createdAt: old ? old.createdAt : now }); }
                    else if (old) tx.update(cRef, { status: "cancelled", updatedAt: now });
                    tx.update(eRef, upd);
                    tx.set(doc(collection(eRef, "audit")), { action: reject ? "rejected" : (old ? "resent" : "sent"), previousStatus: e.status, newStatus: upd.status, previousTotal: old ? old.totalPayable : null, newTotal: reject ? null : f.total, items: f.items, remarks: f.remarks, reason: f.reason, byUid: u.uid, byEmail: u.email, at: now });
                });
                toast(reject ? "Rejection sent to the parent." : "Sent to the parent."); bootstrap.Modal.getInstance($("ienqModal")).hide();
            } catch (err) { toast("Could not send: " + (err.code || err.message), "danger"); } finally { btn.disabled = false; }
        }

        function initAdminExtras() {
            $("lkCat").innerHTML = `<option value="">All categories</option><option>School Fees</option>` + ITEM_CATS.map(c => `<option>${c}</option>`).join("");
            $("lkClass").innerHTML = `<option value="">All classes</option>` + Object.keys(CATS).map(c => `<option value="${c}">${CATS[c].name}</option>`).join("");
            $("itFilterCat").innerHTML = `<option value="">All categories</option>` + ITEM_CATS.map(c => `<option>${c}</option>`).join("");
            $("itCat").innerHTML = ITEM_CATS.map(c => `<option>${c}</option>`).join("");
            $("itBilling").innerHTML = Object.entries(BILLING).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
            $("itClasses").innerHTML = Object.keys(CATS).map(c => `<label><input type="checkbox" class="it-cls me-1" value="${c}">${CATS[c].name}</label>`).join("");
            $("itTerms").innerHTML = Object.entries(TERMS).map(([k, v]) => `<label><input type="checkbox" class="it-term me-1" value="${k}">${v}</label>`).join("");
            $("ieStatus").innerHTML = `<option value="">All statuses</option>` + Object.entries(ENQ_STATUS).map(([k, v]) => `<option value="${k}">${v}</option>`).join("");
            ["lkQuery", "lkCat", "lkClass", "lkTerm"].forEach(i => $(i).addEventListener(i === "lkQuery" ? "input" : "change", renderLookup));
            ["itSearch", "itFilterCat"].forEach(i => $(i).addEventListener(i === "itSearch" ? "input" : "change", renderItems));
            ["ieSearch", "ieStatus", "ieFrom"].forEach(i => $(i).addEventListener(i === "ieSearch" ? "input" : "change", renderItemEnqs));
            $("btnItemAdd").onclick = () => openItemModal(null); $("btnItemSeed").onclick = seedCatalog; $("btnItemSave").onclick = saveItem;
            $("itTable").addEventListener("click", async ev => {
                const ed = ev.target.closest("[data-edit]"), tg = ev.target.closest("[data-toggle]"), dl = ev.target.closest("[data-del]");
                if (ed) openItemModal(ed.dataset.edit);
                if (dl) deleteItem(dl.dataset.del);
                if (tg) { const id = tg.dataset.toggle, d = catalog[id], en = d.enabled === false;
                    try { await updateDoc(doc(db, "catalogItems", id), { enabled: en, updatedAt: serverTimestamp(), updatedBy: auth.currentUser.email }); await catAudit(en ? "enable" : "disable", id, { enabled: !en }, { enabled: en }); }
                    catch (e) { toast("Could not update: " + (e.code || e.message), "danger"); } }
            });
            $("ieTable").addEventListener("click", ev => { const b = ev.target.closest("[data-enq]"); if (b) openEnq(b.dataset.enq); });
            onSnapshot(collection(db, "catalogItems"), snap => { catalog = {}; snap.docs.forEach(d => catalog[d.id] = d.data()); renderLookup(); renderItems(); }, err => console.error("catalogItems:", err));
            onSnapshot(query(collection(db, "itemEnquiries"), orderBy("createdAt", "desc")), snap => { itemEnqs = snap.docs.map(d => ({ id: d.id, ...d.data() })); renderItemEnqs(); }, err => { $("ieTable").innerHTML = `<tr><td colspan="7" class="text-center py-4 text-danger">Could not load: ${escapeHtml(err.code || err.message)}</td></tr>`; });
            onSnapshot(collection(db, "additionalCharges"), snap => { chargesMap = {}; snap.docs.forEach(d => chargesMap[d.id] = d.data()); }, err => console.error("additionalCharges:", err));
            renderLookup(); renderItems(); renderItemEnqs();
        }

        function escapeHtml(str) {
            return String(str).replace(/[&<>"']/g, match => ({
                '&': '&amp;',
                '<': '&lt;',
                '>': '&gt;',
                '"': '&quot;',
                "'": '&#39;'
            }[match]));
        }
