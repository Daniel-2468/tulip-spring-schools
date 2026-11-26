/* Extracted from admin.html — embedded application logic. */

tailwind.config = {
            corePlugins: { preflight: false },
            safelist: ['translate-x-0', 'opacity-100', 'overflow-hidden'],
            theme: { extend: {} }
        };

  (async function () {
    const { initializeApp } = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js");
    const { getAuth, signInWithEmailAndPassword, signOut, onAuthStateChanged } = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js");
    const { getFirestore, collection, doc, getDoc, setDoc, updateDoc, deleteDoc, query, orderBy, onSnapshot, writeBatch, runTransaction, arrayUnion, serverTimestamp } = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js");
        document.documentElement.classList.add("auth-checking");
        
        
        

        // Project Firebase Config
        const firebaseConfig = {
            apiKey: "AIzaSyAi_YiOBj0KJmguH0LY3aeazUNvaR7y_zY",
            authDomain: "tulip-spring.firebaseapp.com",
            projectId: "tulip-spring",
            storageBucket: "tulip-spring.firebasestorage.app",
            messagingSenderId: "593548439553",
            appId: "1:593548439553:web:8eefb9084511b482a5d000"
        };

        const PRIMARY_ADMIN_UID = "wrx6UOESGYfcp0oXsKywerliL4g2";
        const app = initializeApp(firebaseConfig);
        const auth = getAuth(app);
        const db = getFirestore(app);

        // ---------- Safe DOM rendering (static templates + text/attribute values only) ----------
        const SAFE_URL_PROTOCOLS = ["http:", "https:", "mailto:", "tel:"];
        function safeUrl(value) {
            const v = String(value == null ? "" : value).trim();
            if (!v) return "#";
            if (/^data:image\/(?:jpeg|png|gif);base64,[A-Za-z0-9+/=]+$/i.test(v)) return v;
            try {
                const parsed = new URL(v, window.location.href);
                if (SAFE_URL_PROTOCOLS.includes(parsed.protocol)) return v;
            } catch (_) { /* fall through */ }
            return "#";
        }
        function html(strings, ...values) {
            const tokens = values.map((_, i) => "\uE000" + i + "\uE001");
            const markup = strings.reduce((out, part, i) => out + part + (i < tokens.length ? tokens[i] : ""), "");
            const template = document.createElement("template");
            template.innerHTML = markup; // STATIC markup + opaque tokens only; never dynamic data
            const tokenRe = /\uE000(\d+)\uE001/g;
            const attrValue = v => (v instanceof Node ? (v.textContent || "") : String(v == null ? "" : v));
            template.content.querySelectorAll("*").forEach(node => {
                Array.from(node.attributes).forEach(attr => {
                    if (attr.value.indexOf("\uE000") === -1) return;
                    const replaced = attr.value.replace(tokenRe, (_, i) => attrValue(values[Number(i)]));
                    node.setAttribute(attr.name, /^(href|src|action|formaction|xlink:href|data|poster)$/i.test(attr.name) ? safeUrl(replaced) : replaced);
                });
            });
            const walker = document.createTreeWalker(template.content, NodeFilter.SHOW_TEXT);
            const textNodes = [];
            while (walker.nextNode()) textNodes.push(walker.currentNode);
            textNodes.forEach(node => {
                const value = node.nodeValue;
                if (value.indexOf("\uE000") === -1) return;
                const frag = document.createDocumentFragment();
                const pieces = value.split(tokenRe);
                for (let i = 0; i < pieces.length; i += 2) {
                    if (pieces[i]) frag.appendChild(document.createTextNode(pieces[i]));
                    if (i + 1 < pieces.length) {
                        const v = values[Number(pieces[i + 1])];
                        if (v instanceof Node) frag.appendChild(v);
                        else frag.appendChild(document.createTextNode(v == null ? "" : String(v)));
                    }
                }
                node.parentNode.replaceChild(frag, node);
            });
            return template.content;
        }
        function render(target, strings, ...values) { target.replaceChildren(html(strings, ...values)); }
        function friendlyWriteError(error) {
            const code = (error && error.code) || "";
            if (code === "permission-denied") return "You do not have permission to make this change. Please sign in again and retry.";
            if (code === "unavailable" || code === "deadline-exceeded" || code === "network-request-failed") return "The connection dropped. Please check your network and try again.";
            if (code === "resource-exhausted") return "The system is busy right now. Please try again in a moment.";
            if (code === "invalid-argument" || code === "failed-precondition") return "That change could not be accepted. Please review the details and try again.";
            return "That change could not be saved. Please try again.";
        }

        // Busy-state helpers: disable, show a spinner, and restore the original label in finally.
        function startBusy(btn, label) {
            if (!btn || btn.disabled) return false;
            btn.disabled = true;
            const original = document.createDocumentFragment();
            while (btn.firstChild) original.appendChild(btn.firstChild);
            btn._busyOriginal = original;
            const spinner = document.createElement("span");
            spinner.className = "spinner-border spinner-border-sm me-2";
            btn.replaceChildren(spinner, document.createTextNode(label));
            return true;
        }
        function endBusy(btn) {
            if (!btn) return;
            btn.disabled = false;
            if (btn._busyOriginal) btn.replaceChildren(btn._busyOriginal);
            delete btn._busyOriginal;
        }

        // App Containers & Elements
        const mainApp = document.getElementById("mainApp");
        const authSection = document.getElementById("authSection");
        const loginModal = new bootstrap.Modal(document.getElementById("loginModal"));

        let currentEnquiries = [];
        let currentPayments = [];

        // Auth State Listener
        let authRedirecting = false;
        onAuthStateChanged(auth, async (user) => {
            if (authRedirecting) return;
            if (user && user.uid === PRIMARY_ADMIN_UID) {
                document.documentElement.classList.remove("auth-checking");
                loginModal.hide();
                mainApp.style.display = "block";

                // Matches Image 1 top right: email in gold + white sign out button
                render(authSection, `
                    <span class="admin-email-text">${user.email}</span>
                    <button class="btn btn-signout" id="btnSignOut">Sign out</button>
                `);
                document.getElementById("btnSignOut").addEventListener("click", () => signOut(auth));

                // Load Data & Settings
                initRealtimeData();
                loadGlobalSettings();
                initBills();
                initAdminExtras();
            } else {
                if (user) {
                    authRedirecting = true;
                    await signOut(auth);
                    window.location.replace("access.html");
                    return;
                }
                mainApp.style.display = "none";
                authSection.replaceChildren();
                let hasIntent = false;
                try {
                    hasIntent = sessionStorage.getItem("ts_admin_intent") === "1";
                    if (hasIntent) sessionStorage.removeItem("ts_admin_intent");
                } catch (e) { /* storage blocked: treat as a direct visit */ }
                if (hasIntent) {
                    document.documentElement.classList.remove("auth-checking");
                    loginModal.show();
                } else {
                    window.location.replace("access.html");
                    return;
                }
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
        function getLoginErrorMessage(error) {
            const code = error && error.code;
            if (code === "auth/network-request-failed") {
                return "Authentication failed. Please check your connection and try again.";
            }
            if (
                code === "auth/invalid-credential" ||
                code === "auth/wrong-password" ||
                code === "auth/user-not-found"
            ) {
                return "Invalid email or password. Please try again.";
            }
            if (code === "auth/too-many-requests") {
                return "Too many failed attempts. Please try again later.";
            }
            return "Authentication failed. Please check your connection and try again.";
        }

        document.getElementById("loginForm").addEventListener("submit", async (e) => {
            e.preventDefault();
            const form = document.getElementById("loginForm");
            const btn = form.querySelector('[type="submit"]');
            if (btn.disabled) return;
            const email = document.getElementById("loginEmail").value.trim();
            const password = document.getElementById("loginPassword").value;
            const alertEl = document.getElementById("loginAlert");

            startBusy(btn, "Signing In...");
            try {
                alertEl.classList.add("d-none");
                const cred = await signInWithEmailAndPassword(auth, email, password);
                if (cred.user.uid !== PRIMARY_ADMIN_UID) {
                    await signOut(auth);
                    throw new Error("Unauthorized account.");
                }
                try { if (document.getElementById("chkRememberAdmin").checked) localStorage.setItem(ADMIN_EMAIL_KEY, email); else localStorage.removeItem(ADMIN_EMAIL_KEY); } catch (_) {}
            } catch (err) {
                alertEl.textContent = getLoginErrorMessage(err);
                alertEl.classList.remove("d-none");
            } finally {
                endBusy(btn);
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
                console.warn("Payments listener failed", err && err.code ? err.code : "");
                render(document.getElementById("paymentsTableBody"), `<tr><td colspan="8" class="text-center py-4 text-danger">Could not load payments. Please try again later.</td></tr>`);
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
                render(tbody, `<tr><td colspan="6" class="text-center py-4 text-muted">No admission enquiries found.</td></tr>`);
                return;
            }

            const rows = document.createDocumentFragment();
            filtered.forEach(item => {
                const dateStr = item.createdAt ? new Date(item.createdAt.toDate ? item.createdAt.toDate() : item.createdAt).toLocaleDateString() : 'N/A';
                const status = item.status || 'pending';
                const statusText = status === 'pending' ? 'NEW' : status.toUpperCase();
                const statusClass = status === 'pending' ? 'status-new' : (status === 'contacted' ? 'status-contacted' : 'status-completed');
                const cleanPhone = (item.phone || '').replace(/[^0-9]/g, '');

                rows.appendChild(html`
                    <tr>
                        <td class="text-muted small">${dateStr}</td>
                        <td class="fw-semibold text-dark">${item.parentName || 'N/A'}</td>
                        <td><span class="class-pill">${item.classInterest || 'General'}</span></td>
                        <td>
                            <div class="flex w-full flex-wrap gap-2 sm:flex-nowrap">
                                <a href="tel:${item.phone}" class="btn-phone-action w-full sm:w-auto" title="Call Parent"><i class="bi bi-telephone"></i></a>
                                <a href="https://wa.me/${cleanPhone}" target="_blank" rel="noopener noreferrer" class="btn-whatsapp-action w-full sm:w-auto" title="WhatsApp Chat"><i class="bi bi-whatsapp"></i></a>
                            </div>
                        </td>
                        <td><span class="status-badge ${statusClass}">${statusText}</span></td>
                        <td class="text-end">
                            <button class="btn btn-view-action me-1 btn-view-enq w-full sm:w-auto" data-id="${item.id}">View Details</button>
                            <button class="btn btn-trash-action btn-del-enq w-full sm:w-auto" data-id="${item.id}" title="Delete Record"><i class="bi bi-trash"></i></button>
                        </td>
                    </tr>
                `);
            });
            tbody.replaceChildren(rows);

            document.querySelectorAll(".btn-view-enq").forEach(btn => {
                btn.addEventListener("click", () => openEnquiryModal(btn.dataset.id));
            });
            document.querySelectorAll(".btn-del-enq").forEach(btn => {
                btn.addEventListener("click", () => deleteEnquiry(btn.dataset.id, btn));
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
                render(tbody, `<tr><td colspan="8" class="text-center py-4 text-muted">No payment verification submissions found.</td></tr>`);
                return;
            }

            const rows = document.createDocumentFragment();
            filtered.forEach(item => {
                const dateStr = item.createdAt ? new Date(item.createdAt.toDate ? item.createdAt.toDate() : item.createdAt).toLocaleDateString() : 'N/A';
                const status = item.status || 'pending';
                const statusClass = status === 'pending' ? 'status-new' : (status === 'approved' ? 'status-completed' : 'status-rejected');
                const termCell = item.chargeId ? 'Additional charge' : item.term
                    ? html`${item.term}<br><span class="text-muted">${item.studentType || ''}</span>`
                    : '—';

                rows.appendChild(html`
                    <tr>
                        <td class="text-muted small">${dateStr}</td>
                        <td class="fw-bold text-dark">${item.childName || 'N/A'}</td>
                        <td>${item.parentName || 'N/A'}</td>
                        <td><span class="class-pill">${item.accountType || 'Primary'}</span></td>
                        <td>${item.classInterest || 'N/A'}</td>
                        <td class="small">${termCell}</td>
                        <td><span class="status-badge ${statusClass}">${status.toUpperCase()}</span></td>
                        <td class="text-end">
                            <button class="btn btn-view-action btn-review-pay w-full sm:w-auto" data-id="${item.id}">Review Proof</button>
                        </td>
                    </tr>
                `);
            });
            tbody.replaceChildren(rows);

            document.querySelectorAll(".btn-review-pay").forEach(btn => {
                btn.addEventListener("click", () => openPaymentModal(btn.dataset.id));
            });
        }

        // Enquiry Detail Modal
        function openEnquiryModal(id) {
            const item = currentEnquiries.find(e => e.id === id);
            if (!item) return;

            const modalBody = document.getElementById("enquiryModalBody");
            render(modalBody, `
                <div class="mb-2"><strong>Parent Name:</strong> ${item.parentName || 'N/A'}</div>
                <div class="mb-2"><strong>Email Address:</strong> ${item.email || 'N/A'}</div>
                <div class="mb-2"><strong>Phone Number:</strong> ${item.phone || 'N/A'}</div>
                <div class="mb-2"><strong>Class Interest:</strong> ${item.classInterest || 'N/A'}</div>
                <div class="mb-3">
                    <strong>Message:</strong>
                    <div class="p-2 bg-light rounded mt-1 border text-secondary">${item.message || 'No additional message provided.'}</div>
                </div>
                <div class="mb-3">
                    <label class="form-label fw-bold small">Enquiry Status</label>
                    <select id="modalEnquiryStatus" class="form-select filter-select">
                        <option value="pending">Pending (New)</option>
                        <option value="contacted">Contacted</option>
                        <option value="completed">Completed</option>
                    </select>
                </div>
                <div class="mb-3">
                    <label class="form-label fw-bold small">Internal Admin Notes</label>
                    <textarea id="modalEnquiryNotes" class="form-control filter-input" rows="3" placeholder="Add follow-up notes...">${item.notes || ''}</textarea>
                </div>
                <button class="btn btn-view-action w-full w-100 py-2 fw-bold" id="btnSaveEnquiryModal">Save Enquiry Updates</button>
            `);
            document.getElementById("modalEnquiryStatus").value = item.status || 'pending';

            const modal = new bootstrap.Modal(document.getElementById("enquiryModal"));
            modal.show();

            document.getElementById("btnSaveEnquiryModal").onclick = async () => {
                const btn = document.getElementById("btnSaveEnquiryModal");
                if (btn.disabled) return;
                const newStatus = document.getElementById("modalEnquiryStatus").value;
                const newNotes = document.getElementById("modalEnquiryNotes").value;
                startBusy(btn, "Saving...");
                try {
                    await updateDoc(doc(db, "enquiries", id), {
                        status: newStatus,
                        notes: newNotes,
                        updatedAt: serverTimestamp()
                    });
                    modal.hide();
                } catch (err) {
                    console.warn("Could not save enquiry failed", err && err.code ? err.code : "");
                    toast(friendlyWriteError(err), "danger");
                } finally {
                    endBusy(btn);
                }
            };
        }

        async function deleteEnquiry(id, btn) {
            if (btn && btn.disabled) return;
            if (btn) startBusy(btn, "Deleting...");
            try {
                if (confirm("Are you sure you want to permanently delete this enquiry record?")) {
                    await deleteDoc(doc(db, "enquiries", id));
                }
            } catch (err) {
                console.warn("Could not delete enquiry failed", err && err.code ? err.code : "");
                toast(friendlyWriteError(err), "danger");
            } finally {
                endBusy(btn);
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
            render(modalBody, `
                <div class="mb-3 grid w-full grid-cols-1 gap-3 md:grid-cols-2">
                    <div class="min-w-0 text-center">
                        <div class="text-muted small fw-bold mb-1">Student Passport Photograph</div>
                        <img id="proofPassportImg" src="${NO_IMG}Loading..." class="proof-img w-100" alt="Student Passport">
                    </div>
                    <div class="min-w-0 text-center">
                        <div class="text-muted small fw-bold mb-1">Bank Payment Receipt Proof</div>
                        <img id="proofReceiptImg" src="${NO_IMG}Loading..." class="proof-img w-100" alt="Payment Receipt">
                        <button type="button" id="btnViewReceiptFull" class="btn btn-sm btn-outline-secondary w-100 mt-2 d-none"><i class="bi bi-box-arrow-up-right me-1"></i> View Full File</button>
                    </div>
                </div>
                <div class="detail-grid mb-3 grid w-full grid-cols-2 gap-2 rounded border bg-light p-3 sm:grid-cols-3 md:p-4 lg:grid-cols-5">
                    <div class="min-w-0"><strong>Child Name:</strong> ${item.childName || 'N/A'}</div>
                    <div class="min-w-0"><strong>Class Level:</strong> ${item.classInterest || 'N/A'}</div>
                    <div class="min-w-0"><strong>Parent:</strong> ${item.parentName || 'N/A'}</div>
                    <div class="min-w-0"><strong>Account:</strong> ${item.accountType || 'Primary'}</div>
                    <div class="min-w-0"><strong>Amount Paid:</strong> ${naira(item.amountPaid)}</div>
                    <div class="min-w-0"><strong>Full Bill:</strong> ${naira(item.expectedAmount)}</div>
                    <div class="min-w-0"><strong>Payment Date:</strong> ${item.paymentDate || 'N/A'}</div>
                    <div class="min-w-0"><strong>Session:</strong> ${item.session || 'N/A'}</div>
                    <div class="min-w-0"><strong>Term:</strong> ${item.term || 'N/A'}</div>
                    <div class="min-w-0"><strong>Student Type:</strong> ${item.studentType || 'N/A'}</div>
                    ${item.term && Number(item.expectedAmount) > Number(item.amountPaid) ? html`<div class="col-span-full"><span class="text-danger fw-bold">Short by ${naira(item.expectedAmount - item.amountPaid)} compared with the full fee.</span></div>` : ''}
                    <div class="col-span-full"><strong>Bank Ref / Depositor:</strong> ${item.bankReference || 'N/A'}</div>
                    ${dupCount > 0 ? html`<div class="col-span-full"><span class="text-danger fw-bold"><i class="bi bi-exclamation-triangle-fill me-1"></i>This exact receipt picture appears in ${dupCount} other submission(s). Check before approving.</span></div>` : ''}
                </div>
                <div class="mb-3">
                    <label class="form-label fw-bold small">Verification Status</label>
                    <select id="modalPaymentStatus" class="form-select filter-select">
                        <option value="pending">Pending Verification</option>
                        <option value="approved">Approved</option>
                        <option value="rejected">Rejected</option>
                    </select>
                </div>
                <div class="mb-3">
                    <label class="form-label fw-bold small">Note to Parent (shown in their ledger)</label>
                    <textarea id="modalPaymentNotes" class="form-control filter-input" rows="2" placeholder="e.g. Verified via bank statement on 24th Oct...">${item.notes || ''}</textarea>
                </div>
                <button class="btn btn-view-action w-full w-100 py-2 fw-bold" id="btnSavePaymentModal">Save Payment Decision</button>
                ${balBlocks.section}
                <hr class="my-4">
                <button class="btn btn-outline-danger w-full w-100 fw-bold" id="btnDeletePayment"><i class="bi bi-trash me-1"></i> Delete This Payment Completely</button>
            `);
            document.getElementById("modalPaymentStatus").value = item.status || 'pending';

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
                            if (fullBtn.disabled) return;
                            fullBtn.disabled = true;
                            try {
                                const blob = await (await fetch(rData)).blob();
                                const url = URL.createObjectURL(blob);
                                window.open(url, "_blank", "noopener,noreferrer");
                                setTimeout(() => URL.revokeObjectURL(url), 60000);
                            } catch (e) {
                                console.warn("Could not open full receipt failed", e && e.code ? e.code : "");
                            } finally {
                                fullBtn.disabled = false;
                            }
                        };
                    }
                } catch (err) {
                    console.warn("Could not load payment proofs failed", err && err.code ? err.code : "");
                    if (myToken !== proofLoadToken) return;
                    document.getElementById("proofPassportImg").src = NO_IMG + "Could+not+load";
                    document.getElementById("proofReceiptImg").src = NO_IMG + "Could+not+load";
                }
            })();

            document.getElementById("btnSavePaymentModal").onclick = async () => {
                const btn = document.getElementById("btnSavePaymentModal");
                if (btn.disabled) return;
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

                startBusy(btn, "Saving...");
                try {
                    await savePaymentAndSync(id, item, updatePayload, newStatus);
                    modal.hide();
                } catch (err) {
                    console.warn("Could not save payment decision failed", err && err.code ? err.code : "");
                    alert(friendlyWriteError(err));
                } finally {
                    endBusy(btn);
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
                console.warn("Error reading global settings failed", error && error.code ? error.code : "");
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

            if (saveBtn.disabled) return;
            startBusy(saveBtn, "Saving...");
            try {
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
                console.warn("Error writing session settings failed", err && err.code ? err.code : "");
                alert(friendlyWriteError(err));
            } finally {
                endBusy(saveBtn);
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

            if (saveBtn.disabled) return;
            startBusy(saveBtn, "Saving...");
            try {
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
                console.warn("Error writing copyright year failed", err && err.code ? err.code : "");
                alert(friendlyWriteError(err));
            } finally {
                endBusy(saveBtn);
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
            d.className = `alert alert-${type} shadow position-fixed`; d.style.cssText = "top:76px;right:16px;left:16px;z-index:2000;max-width:min(340px, calc(100vw - 32px))";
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
            if (!/^\d{4}\/\d{4}$/.test(s)) { render(box, `<div class="col-span-full text-muted">Enter a session like 2026/2027 to manage its fees.</div>`); $("billTotals").replaceChildren(); return; }
            const src = feeDocs[id + "__draft"] || feeDocs[id];
            const comps = src ? src.components : defaultComps(c, t);
            $("billEditorTitle").textContent = `${CATS[c].name} · ${TERMS[t]} · ${s}`;
            const fields = document.createDocumentFragment();
            termFields(t).forEach(([k, l]) => fields.appendChild(html`<div class="min-w-0"><label class="form-label fw-bold small">${l} (₦)</label><input type="number" min="0" step="500" class="form-control filter-input bill-in" data-k="${k}" value="${comps[k]}"></div>`));
            box.replaceChildren(fields);
            box.querySelectorAll("input").forEach(i => i.addEventListener("input", updateBillTotals));
            updateBillTotals(); updateBillStatus();
        }

        function totalsHtml(t, totals) {
            return t === "t1"
                ? html`<div class="bill-total-line"><span>Returning Student Total</span><span>${naira(totals.returningSubtotal1st)}</span></div><div class="bill-total-line"><span>New Entry Total</span><span>${naira(totals.newTotal1st)}</span></div>`
                : html`<div class="bill-total-line"><span>Total Bill</span><span>${naira(totals.term23Total)}</span></div>`;
        }
        function updateBillTotals() {
            const { t } = billSel(), comps = readComps(t);
            $("billTotals").replaceChildren(comps ? totalsHtml(t, calcTotals(comps, t)) : html`<span class="text-danger small fw-bold">Every amount must be filled in with a valid, non-negative number (tuition above zero).</span>`);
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
            const rows = document.createDocumentFragment();
            Object.keys(CATS).forEach(c => {
                const cells = document.createDocumentFragment();
                ["t1","t2","t3"].forEach(t => {
                    const id = schedId(s, c, t), p = feeDocs[id], d = feeDocs[id + "__draft"];
                    cells.appendChild(html`<td>${p ? html`<span class="bill-pill published">LIVE v${p.version}</span>` : html`<span class="bill-pill none">—</span>`}${d ? html` <span class="bill-pill draft">DRAFT</span>` : ""}</td>`);
                });
                rows.appendChild(html`<tr><td class="fw-bold">${CATS[c].name}</td>${cells}</tr>`);
            });
            $("billOverview").replaceChildren(rows);
        }

        async function auditLog(action, s, c, t, previous, next) {
            const u = auth.currentUser;
            await setDoc(doc(collection(db, "feeAuditLogs")), { action, session: s, category: CATS[c].key, term: TERMS[t], previous: previous || null, next, byUid: u.uid, byEmail: u.email, createdAt: serverTimestamp() });
        }

        async function saveDraft() {
            const { s, c, t, id } = billSel(), comps = readComps(t);
            if (!comps || !/^\d{4}\/\d{4}$/.test(s)) return toast("Please fix the session and amounts first.", "danger");
            const u = auth.currentUser, old = feeDocs[id + "__draft"], btn = $("btnBillDraft");
            if (btn.disabled) return;
            startBusy(btn, "Saving...");
            try {
                await setDoc(doc(db, "feeSchedules", id + "__draft"), {
                    session: s, cat: c, category: CATS[c].key, term: t, termLabel: TERMS[t], components: comps, totals: calcTotals(comps, t),
                    status: "draft", updatedAt: serverTimestamp(), updatedBy: u.uid, updatedByEmail: u.email, ...(old ? {} : { createdAt: serverTimestamp() })
                }, { merge: true });
                await auditLog("save_draft", s, c, t, old ? old.components : null, comps);
                toast("Draft saved. Parents cannot see it yet.");
            } catch (e) {
                console.warn("Could not save draft failed", e && e.code ? e.code : "");
                toast(friendlyWriteError(e), "danger");
            } finally { endBusy(btn); }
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
            const lines = document.createDocumentFragment();
            termFields(t).forEach(([k, l]) => lines.appendChild(html`<div class="bill-total-line fw-normal"><span>${l}</span><span>${naira(comps[k])}</span></div>`));
            $("billReviewBody").replaceChildren(html`<div class="mb-2"><strong>${CATS[c].name}</strong> · ${TERMS[t]} · ${s}</div>
                ${lines}
                <hr>${totalsHtml(t, calcTotals(comps, t))}
                <div class="small text-muted mt-3">${pub ? `This replaces live version ${pub.version}. The old version is kept in the history.` : "This will be the first published version."} Parents see it as soon as you confirm.</div>`);
            const modal = bootstrap.Modal.getOrCreateInstance($("billReviewModal")); modal.show();
            $("btnBillConfirmPublish").onclick = async () => {
                const btn = $("btnBillConfirmPublish");
                if (btn.disabled) return;
                startBusy(btn, "Publishing...");
                try { await publishSchedule(s, c, t, comps); modal.hide(); toast("Fee schedule published."); renderBillEditor(); }
                catch (e) { console.warn("Publish failed", e && e.code ? e.code : ""); toast(friendlyWriteError(e), "danger"); }
                finally { endBusy(btn); }
            };
        }

        async function publishAllDefaults() {
            const { s } = billSel();
            if (!/^\d{4}\/\d{4}$/.test(s)) return toast("Enter a valid session first.", "danger");
            if (!confirm(`Publish the approved default fees for every class and term of ${s}? Schedules that are already published are skipped.`)) return;
            const btn = $("btnBillAll");
            if (btn.disabled) return;
            startBusy(btn, "Publishing...");
            try {
                for (const c of Object.keys(CATS)) for (const t of ["t1", "t2", "t3"]) {
                    if (!feeDocs[schedId(s, c, t)]) await publishSchedule(s, c, t, defaultComps(c, t));
                }
                toast("Approved defaults published."); renderBillEditor();
            } catch (e) { console.warn("Publish all defaults failed", e && e.code ? e.code : ""); toast(friendlyWriteError(e), "danger"); }
            finally { endBusy(btn); }
        }

        function initBills() {
            if (billsInit) return; billsInit = true;
            const billCatOptions = document.createDocumentFragment();
            Object.keys(CATS).forEach(c => billCatOptions.appendChild(html`<option value="${c}">${CATS[c].name}</option>`));
            $("billCat").replaceChildren(billCatOptions);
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
            }, err => console.warn("feeSchedules listener failed", err && err.code ? err.code : ""));
            onSnapshot(collection(db, "paymentBalanceNotifications"), snap => {
                currentBalances = {}; snap.docs.forEach(d => currentBalances[d.id] = d.data());
            }, err => console.warn("balances listener failed", err && err.code ? err.code : ""));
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
            const head = title => html`<hr class="my-4"><h6 class="fw-bold">${title}</h6>`;
            if (!item.userId) return { section: html`${head("Outstanding Payment Balance")}<div class="small text-muted">This record has no parent account attached, so a balance cannot be sent.</div>` };
            if (item.chargeId) {
                const ch = chargesMap[item.chargeId];
                const itemLine = ((ch && ch.items) || []).map(i => `${i.name} × ${i.qty}`).join(", ");
                return { section: html`${head("Additional Charge Payment")}${ch ? html`<div class="p-3 border rounded small"><div class="fw-bold mb-1">${itemLine}</div>
                    <div class="bill-total-line fw-normal"><span>Total payable</span><span>${naira(ch.totalPayable)}</span></div><div class="bill-total-line fw-normal"><span>Verified payments</span><span>${naira(ch.paidAmount)}</span></div>
                    <div class="bill-total-line"><span>Remaining</span><span>${naira(ch.remainingAmount)}</span></div><div class="text-muted mt-1">Approving this payment updates the charge automatically.</div></div>` : html`<div class="small text-muted">The linked charge could not be found.</div>`}` };
            }
            const needsFix = !item.term || !["Returning Student", "New Entry", "Not applicable"].includes(item.studentType || "");
            const opt = (v, cur) => {
                const option = html`<option>${v}</option>`;
                if (cur === v) option.firstChild.selected = true;
                return option;
            };
            const termOptions = html`<option value="">Term…</option>`;
            ["1st Term", "2nd Term", "3rd Term"].forEach(x => termOptions.appendChild(opt(x, item.term)));
            const typeOptions = html`<option value="">Type…</option>`;
            ["Returning Student", "New Entry", "Not applicable"].forEach(x => typeOptions.appendChild(opt(x, item.studentType)));
            const fix = html`<details class="mb-3"><summary class="small fw-bold">Term and student type${needsFix ? " (please set these first)" : ""}</summary>
                <div class="mt-1 grid w-full grid-cols-1 gap-2 sm:grid-cols-12"><div class="sm:col-span-5"><select id="fixTerm" class="form-select filter-select">${termOptions}</select></div>
                <div class="sm:col-span-5"><select id="fixType" class="form-select filter-select">${typeOptions}</select></div>
                <div class="sm:col-span-2"><button class="btn btn-outline-secondary w-full w-100" id="btnFixTerm">Save</button></div></div>
                <div class="small text-muted mt-1">Use this if the parent picked the wrong term or type. The change is recorded on the payment.</div></details>`;
            if (needsFix) fix.querySelector("details").open = true;
            if (needsFix) return { section: html`${head("Outstanding Payment Balance")}${fix}` };
            const bill = computeBill(item);
            if (!bill) return { section: html`${head("Outstanding Payment Balance")}${fix}<div class="small text-danger">The bill for this class and term could not be worked out.</div>` };
            const key = balId(item), b = currentBalances[key], legacy = currentBalances[legacyBalId(item)];
            const others = groupApproved(item, item.id, "x"), counted = item.status === "approved";
            const paid = round2(others + (counted ? Number(item.amountPaid) : 0)), remaining = Math.max(0, round2(bill.amount - paid));
            const ifApproved = Math.max(0, round2(bill.amount - others - Number(item.amountPaid)));
            const row = (l, v, cls = "") => html`<div class="bill-total-line flex w-full items-center justify-between font-normal ${cls}"><span>${l}</span><span>${v}</span></div>`;
            const summary = html`<div class="p-3 border rounded mb-3 small">
                ${row("Actual bill (" + item.term + (item.term === "1st Term" ? ", " + item.studentType : "") + ")", naira(bill.amount))}
                <div class="text-muted mb-1">${item.classInterest} · ${item.session} · from ${bill.source}</div>
                ${Number(item.expectedAmount) && Number(item.expectedAmount) !== bill.amount && item.term ? html`<div class="text-danger mb-1">The parent's form showed ${naira(item.expectedAmount)}. The figure above is the school's own.</div>` : ""}
                ${row("Approved payments counted", naira(paid))}
                ${row("Remaining balance", naira(remaining), "text-danger")}
                ${!counted ? html`<div class="text-muted mt-1">This payment (${naira(item.amountPaid)}) is not approved yet, so it is not counted. If you approve it, the remaining balance becomes <strong>${naira(ifApproved)}</strong>.</div>` : ""}</div>`;
            const notice = b ? html`<div class="p-2 border rounded mb-3 small"><span class="bill-pill ${b.status}">${BAL_LABEL[b.status]}</span> <span class="ms-1">Notice shows: bill ${naira(b.originalAmount)} · paid ${naira(b.paidAmount)} · remaining <strong>${naira(b.remainingAmount)}</strong></span></div>` : "";
            const legacyBox = balActive(legacy) ? html`<div class="p-2 border border-danger rounded mb-3 small"><strong class="text-danger">An older notice (made before terms were recorded) is still showing to this parent:</strong> remaining ${naira(legacy.remainingAmount)}. <button class="btn btn-sm btn-outline-danger ms-2" id="btnBalLegacy">Cancel old notice</button></div>` : "";
            const section = html`${head("Outstanding Payment Balance")}${fix}${legacyBox}${summary}${notice}
                <label class="form-label fw-bold small">Message to Parent (optional)</label>
                <textarea id="balMsg" class="form-control filter-input mb-2" rows="2" maxlength="500" placeholder="e.g. Please complete your outstanding school fees.">${balActive(b) ? b.message || "" : ""}</textarea>
                <details class="mb-3"><summary class="small fw-bold">Special case: a different bill (discount or scholarship)</summary>
                    <div class="mt-1 grid w-full grid-cols-1 gap-2 sm:grid-cols-12"><div class="sm:col-span-5"><input type="number" min="0" step="0.01" id="balBill" class="form-control filter-input" placeholder="Bill amount (₦)"></div>
                    <div class="sm:col-span-7"><input type="text" id="balReason" maxlength="120" class="form-control filter-input" placeholder="Reason (required)"></div></div></details>
                <div class="flex w-full flex-col gap-2 sm:flex-row sm:flex-wrap"><button class="btn btn-view-action w-full fw-bold sm:w-auto" id="btnSendBalance">Send Outstanding Balance</button>
                ${balActive(b) ? html`<button class="btn btn-outline-success fw-bold" id="btnBalPaid">Mark Fully Paid</button><button class="btn btn-outline-danger fw-bold" id="btnBalCancel">Cancel Notice</button>` : ""}</div>
                <div class="small text-muted mt-2">Sending again refreshes the notice using today's published fee and the payments approved so far.</div>`;
            if (remaining <= 0) section.querySelector("#btnSendBalance").disabled = true;
            return { section, bill, paid };
        }

        function wireBalance(item) {
            if ($("btnFixTerm")) $("btnFixTerm").onclick = async () => {
                const btn = $("btnFixTerm");
                if (btn.disabled) return;
                const term = $("fixTerm").value; let type = $("fixType").value;
                if (term && term !== "1st Term") type = "Not applicable";
                if (!term || !type || (term === "1st Term" && type === "Not applicable")) return toast("Choose the term and the student type.", "danger");
                const probe = { ...item, term, studentType: type }, nb = computeBill(probe);
                startBusy(btn, "Saving...");
                try {
                    await updateDoc(doc(db, "payments", item.id), { term, studentType: type, ...(nb ? { expectedAmount: nb.amount } : {}),
                        corrections: arrayUnion({ at: new Date().toISOString(), by: auth.currentUser.email, from: { term: item.term || null, studentType: item.studentType || null }, to: { term, studentType: type } }) });
                    toast("Saved. Reopen Review Proof to see the updated bill.");
                    const m = bootstrap.Modal.getInstance($("paymentModal")); if (m) m.hide();
                } catch (e) { console.warn("Could not save term/type failed", e && e.code ? e.code : ""); toast(friendlyWriteError(e), "danger"); }
                finally { endBusy(btn); }
            };
            if ($("btnBalLegacy")) $("btnBalLegacy").onclick = () => closeBalance(legacyBalId(item), "cancelled", $("btnBalLegacy"));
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
                render($("balConfirmBody"), `<div class="mb-1"><strong>Parent:</strong> ${item.parentName || "N/A"}</div><div class="mb-1"><strong>Student:</strong> ${item.childName || "N/A"}</div>
                    <div class="mb-1"><strong>Class / Term:</strong> ${item.classInterest} · ${item.term} · ${item.session || ""}</div>
                    <div class="mb-1"><strong>Actual bill:</strong> ${naira(bill)}${override ? html` <span class="text-muted">(special: ${override.reason})</span>` : ""}</div>
                    <div class="mb-1"><strong>Approved payments:</strong> ${naira(paid)}</div>
                    <div class="mb-1"><strong>Outstanding amount:</strong> <span class="fw-bold fs-5">${naira(remaining)}</span></div>
                    ${item.status !== "approved" ? html`<div class="mb-1 text-danger small">This payment (${naira(item.amountPaid)}) is not approved, so it is not counted.</div>` : ""}
                    <div><strong>Message:</strong> ${message ? message : html`<span class="text-muted">None</span>`}</div>`);
                const m = bootstrap.Modal.getOrCreateInstance($("balanceConfirmModal")); m.show();
                $("btnBalConfirm").onclick = async () => {
                    const btn = $("btnBalConfirm");
                    if (!startBusy(btn, "Sending...")) return;   // blocks double clicks
                    try { await sendBalance(item, key, { bill, paid, remaining, message, override, source: calc.source }); m.hide(); toast("Outstanding balance sent to the parent."); }
                    catch (e) { console.warn("Could not send balance failed", e && e.code ? e.code : ""); toast(friendlyWriteError(e), "danger"); }
                    finally { endBusy(btn); }
                };
            };
            if ($("btnBalPaid")) $("btnBalPaid").onclick = () => closeBalance(key, "paid", $("btnBalPaid"));
            if ($("btnBalCancel")) $("btnBalCancel").onclick = () => closeBalance(key, "cancelled", $("btnBalCancel"));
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

        async function closeBalance(id, status, btn) {
            if (!id) return;
            if (!confirm(status === "paid" ? "Mark this balance as fully paid? The parent's PENDING warning will disappear." : "Cancel this outstanding balance notice? The parent will no longer see it.")) return;
            if (btn && btn.disabled) return;
            startBusy(btn, "Saving...");
            const ref = doc(db, "paymentBalanceNotifications", id), u = auth.currentUser;
            try {
                await runTransaction(db, async tx => {
                    const snap = await tx.get(ref); if (!snap.exists() || !balActive(snap.data())) return; const b = snap.data();
                    tx.update(ref, { status, remainingAmount: status === "paid" ? 0 : b.remainingAmount, paidAmount: status === "paid" ? b.originalAmount : b.paidAmount, updatedAt: serverTimestamp() });
                    tx.set(doc(collection(ref, "history")), { action: status === "paid" ? "marked_paid" : "cancelled", previousAmount: b.remainingAmount, newAmount: status === "paid" ? 0 : b.remainingAmount,
                        previousStatus: b.status, newStatus: status, byUid: u.uid, byEmail: u.email, at: serverTimestamp() });
                });
                toast(status === "paid" ? "Balance marked as fully paid." : "Notice cancelled.");
            } catch (e) { console.warn("Could not update balance failed", e && e.code ? e.code : ""); toast(friendlyWriteError(e), "danger"); }
            finally { endBusy(btn); }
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
            const btn = $("btnDeletePayment");
            if (btn && btn.disabled) return;
            const typed = prompt(`Permanently delete this payment?\n\nStudent: ${item.childName || "N/A"}\nAmount: ${naira(item.amountPaid)}\nStatus: ${item.status || "pending"}\n\n` +
                (item.status === "approved" ? "It is APPROVED, so the balance will be recalculated without it.\n\n" : "") +
                "The passport photo and receipt are erased too. This cannot be undone.\n\nType DELETE to confirm:");
            if (typed === null) return;
            if (typed.trim() !== "DELETE") return toast("Nothing was deleted (you did not type DELETE).", "danger");
            startBusy(btn, "Deleting...");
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
            } catch (e) { console.warn("Could not delete payment failed", e && e.code ? e.code : ""); toast(friendlyWriteError(e), "danger"); }
            finally { endBusy(btn); }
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
        const priceText = e => html`${e.price == null ? "Price to be confirmed" : (e.priceMax ? `${naira(e.price)} – ${naira(e.priceMax)}` : naira(e.price))}`;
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
            const names = document.createDocumentFragment();
            [...new Set(all.map(e => e.name))].slice(0, 400).forEach(n => names.appendChild(html`<option value="${n}">`));
            $("lkNames").replaceChildren(names);
            $("lkCount").textContent = `${rows.length} result${rows.length === 1 ? "" : "s"}${rows.length > 60 ? " (showing the first 60, type more to narrow down)" : ""}`;
            if (!rows.length) { render($("lkResults"), `<div class="col-span-full py-4 text-center text-muted">Nothing matches that search.</div>`); return; }
            const cards = document.createDocumentFragment();
            rows.slice(0, 60).forEach(e => cards.appendChild(html`<div class="min-w-0"><div class="table-card p-3 h-100">
                <div class="flex w-full items-start justify-between gap-2"><strong>${e.name}</strong><span class="bill-pill none text-nowrap">${e.cat}</span></div>
                <div class="fs-4 fw-bold my-1">${priceText(e)}</div>
                <div class="small text-muted">${e.billing}${e.loc ? " · Depends on location" : ""}</div>
                ${e.info ? html`<div class="small mt-1">${e.info}</div>` : ""}
                <div class="mt-2">${e.enabled ? html`<span class="bill-pill published">AVAILABLE</span>` : html`<span class="bill-pill cancelled">NOT AVAILABLE</span>`} ${e.flag ? html`<span class="bill-pill draft">NEEDS CONFIRMATION</span>` : ""}</div></div></div>`));
            $("lkResults").replaceChildren(cards);
        }

        // ---------- Item & Activity Management ----------
        const catAudit = (action, id, previous, next) => setDoc(doc(collection(db, "catalogAuditLogs")), { action, itemId: id, previous: previous || null, next: next || null, byUid: auth.currentUser.uid, byEmail: auth.currentUser.email, createdAt: serverTimestamp() });
        function renderItems() {
            if (!$("itTable")) return;
            const q = $("itSearch").value.trim().toLowerCase(), cat = $("itFilterCat").value;
            const rows = Object.entries(catalog).filter(([, d]) => (!cat || d.category === cat) && (!q || `${d.name} ${d.category}`.toLowerCase().includes(q))).sort((a, b) => ITEM_CATS.indexOf(a[1].category) - ITEM_CATS.indexOf(b[1].category) || a[1].name.localeCompare(b[1].name));
            if (!rows.length) { render($("itTable"), `<tr><td colspan="6" class="text-center py-4 text-muted">No items yet. Press "Load school price list" to add the supplied list.</td></tr>`); return; }
            const trs = document.createDocumentFragment();
            rows.forEach(([id, d]) => trs.appendChild(html`<tr><td class="fw-bold">${d.name}${d.needsConfirmation ? html` <span class="bill-pill draft">CONFIRM</span>` : ""}</td><td>${d.category}</td>
                <td>${priceText({ price: d.price == null ? null : d.price, priceMax: d.priceMax })}</td><td>${BILLING[d.billing] || "Not specified"}</td>
                <td><span class="bill-pill ${d.enabled !== false ? "published" : "cancelled"}">${d.enabled !== false ? "ENABLED" : "DISABLED"}</span></td>
                <td class="text-end text-nowrap"><button class="btn btn-sm btn-outline-secondary" data-edit="${id}">Edit</button> <button class="btn btn-sm btn-outline-secondary" data-toggle="${id}">${d.enabled !== false ? "Disable" : "Enable"}</button> <button class="btn btn-sm btn-outline-danger" data-del="${id}" title="Remove this row completely"><i class="bi bi-trash"></i></button></td></tr>`));
            $("itTable").replaceChildren(trs);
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
            const btn = $("btnItemSave");
            if (!startBusy(btn, "Saving...")) return;
            try { await setDoc(doc(db, "catalogItems", id), data, { merge: true }); await catAudit(old ? "update" : "create", id, old ? { name: old.name, price: old.price, priceMax: old.priceMax || null, billing: old.billing, enabled: old.enabled !== false } : null, { name, price, priceMax, billing, enabled: data.enabled });
                bootstrap.Modal.getInstance($("itemModal")).hide(); toast("Item saved."); }
            catch (e) { console.warn("Could not save item failed", e && e.code ? e.code : ""); toast(friendlyWriteError(e), "danger"); }
            finally { endBusy(btn); }
        }
        async function deleteItem(id, btn) {
            const d = catalog[id]; if (!d) return;
            if (!confirm(`Remove "${d.name}" completely?\n\nIt disappears from the list, the lookup and the parent portal. Enquiries already sent keep their own copy of the item. A record of this removal is kept.`)) return;
            if (btn && btn.disabled) return;
            startBusy(btn, "Deleting...");
            const u = auth.currentUser, batch = writeBatch(db);
            batch.set(doc(collection(db, "catalogAuditLogs")), { action: "delete", itemId: id, previous: { name: d.name, category: d.category, price: d.price == null ? null : d.price, priceMax: d.priceMax || null, billing: d.billing || null, enabled: d.enabled !== false }, next: null, byUid: u.uid, byEmail: u.email, createdAt: serverTimestamp() });
            batch.delete(doc(db, "catalogItems", id));
            try { await batch.commit(); toast("Item removed."); }
            catch (e) { console.warn("Could not remove item failed", e && e.code ? e.code : ""); toast(friendlyWriteError(e), "danger"); }
            finally { endBusy(btn); }
        }
        async function seedCatalog() {
            const fresh = SEED.filter(s => !catalog[s[0]]), retire = Object.keys(RETIRED_SEED).filter(id => catalog[id]);
            if (!fresh.length && !retire.length) return toast("The school price list is already up to date.");
            if (!confirm(`Add ${fresh.length} new item(s) from the school price list` + (retire.length ? ` and remove ${retire.length} outdated item(s) from the list` : "") + `? Other items are left untouched. Items marked CONFIRM need your decision.`)) return;
            const btn = $("btnItemSeed");
            if (!startBusy(btn, "Loading...")) return;
            const batch = writeBatch(db), now = serverTimestamp(), u = auth.currentUser;
            fresh.forEach(([id, name, category, price, priceMax, billing, flag, loc]) => batch.set(doc(db, "catalogItems", id), { name, category, price: price == null ? null : price, priceMax: priceMax || null,
                billing: billing || "item", classes: [], terms: [], description: "", note: flag || "", locationDependent: !!loc, needsConfirmation: !!flag, enabled: true, source: "school price list", createdAt: now, updatedAt: now, updatedBy: u.email }));
            retire.forEach(id => batch.delete(doc(db, "catalogItems", id)));
            batch.set(doc(collection(db, "catalogAuditLogs")), { action: "seed", itemId: null, previous: retire.length ? retire.map(id => ({ id, name: catalog[id].name, price: catalog[id].price == null ? null : catalog[id].price, why: RETIRED_SEED[id] })) : null, next: { count: fresh.length, removed: retire.length }, byUid: u.uid, byEmail: u.email, createdAt: now });
            try { await batch.commit(); toast(`${fresh.length} item(s) added` + (retire.length ? `, ${retire.length} outdated item(s) removed.` : ".")); }
            catch (e) { console.warn("Could not load school price list failed", e && e.code ? e.code : ""); toast(friendlyWriteError(e), "danger"); }
            finally { endBusy(btn); }
        }

        // ---------- Parent Enquiries (optional items) ----------
        const fmtDate = ts => ts && ts.toDate ? ts.toDate().toLocaleDateString() : "…";
        function renderItemEnqs() {
            if (!$("ieTable")) return;
            const q = $("ieSearch").value.trim().toLowerCase(), st = $("ieStatus").value, from = $("ieFrom").value;
            const rows = itemEnqs.filter(e => (!st || e.status === st) && (!from || (e.createdAt && e.createdAt.toDate && e.createdAt.toDate().toISOString().slice(0, 10) >= from)) &&
                (!q || `${e.parentName} ${e.parentEmail} ${e.childName} ${e.classInterest} ${(e.items || []).map(i => i.name).join(" ")}`.toLowerCase().includes(q)));
            if (!rows.length) { render($("ieTable"), `<tr><td colspan="7" class="text-center py-4 text-muted">No enquiries found.</td></tr>`); return; }
            const trs = document.createDocumentFragment();
            rows.forEach(e => {
                const itemsCell = document.createDocumentFragment();
                (e.items || []).forEach((i, idx) => {
                    if (idx) itemsCell.appendChild(html`<br>`);
                    itemsCell.appendChild(html`${i.name} × ${i.qty}`);
                });
                trs.appendChild(html`<tr><td>${fmtDate(e.createdAt)}</td><td>${e.parentName || ""}<div class="small text-muted">${e.parentEmail || ""}</div></td>
                <td class="fw-bold">${e.childName}</td><td>${e.classInterest}</td><td class="small">${itemsCell}</td>
                <td><span class="bill-pill ${ENQ_PILL[e.status] || "none"}">${(ENQ_STATUS[e.status] || e.status).toUpperCase()}</span></td><td class="text-end"><button class="btn btn-view-action btn-sm" data-enq="${e.id}">Review</button></td></tr>`);
            });
            $("ieTable").replaceChildren(trs);
        }
        async function openEnq(id) {
            const e = itemEnqs.find(x => x.id === id); if (!e) return;
            let dr = null; try { const s = await getDoc(doc(db, "enquiryDrafts", id)); dr = s.exists() ? s.data() : null; } catch (_) {}
            const ch = chargesMap[id], prev = (ch && ch.items) || (dr && dr.items) || [];
            const rows = document.createDocumentFragment();
            (e.items || []).forEach((it, i) => {
                const p = prev.find(x => x.itemId === it.itemId), v = p ? p.unitPrice : (it.unitPrice == null ? "" : it.unitPrice);
                rows.appendChild(html`<tr><td>${it.name}<div class="small text-muted">${it.category}</div></td><td>${it.qty}</td><td>${it.unitPrice == null ? "—" : naira(it.unitPrice)}</td>
                <td style="width:150px"><input type="number" min="0" step="0.01" class="form-control form-control-sm ce-price" data-i="${i}" value="${v}"></td><td class="ce-line text-end fw-bold" data-i="${i}"></td></tr>`);
            });
            const locked = ch && ch.paidAmount > 0;
            $("ienqBody").replaceChildren(html`<div class="detail-grid mb-3 grid w-full grid-cols-1 gap-2 text-sm sm:grid-cols-2"><div class="min-w-0"><strong>Parent:</strong> ${e.parentName || ""}</div><div class="min-w-0"><strong>Email:</strong> ${e.parentEmail || ""}</div>
                <div class="min-w-0"><strong>Student:</strong> ${e.childName}</div><div class="min-w-0"><strong>Class:</strong> ${e.classInterest}</div>
                <div class="min-w-0"><strong>Session / Term:</strong> ${e.session || ""} · ${e.term || ""}</div><div class="min-w-0"><strong>Status:</strong> <span class="bill-pill ${ENQ_PILL[e.status] || "none"}">${(ENQ_STATUS[e.status] || e.status).toUpperCase()}</span></div>
                ${e.notes ? html`<div class="col-span-full"><strong>Parent's note:</strong> ${e.notes}</div>` : ""}</div>
                <div class="table-responsive w-full overflow-x-auto"><table class="table table-sm align-middle"><thead><tr><th>Item</th><th>Qty</th><th>Listed price</th><th>Confirmed price (₦)</th><th class="text-end">Line total</th></tr></thead><tbody>${rows}</tbody></table></div>
                <div class="mb-2 grid w-full grid-cols-1 gap-2 md:grid-cols-12"><div class="min-w-0 md:col-span-4"><label class="form-label fw-bold small">Additional charge / outstanding balance (₦)</label><input type="number" min="0" step="0.01" id="ceExtra" class="form-control filter-input" value="${(ch && ch.additionalBalance) || (dr && dr.additionalBalance) || 0}"></div>
                <div class="min-w-0 md:col-span-8"><label class="form-label fw-bold small">Reason (required if you changed a listed price)</label><input type="text" id="ceReason" maxlength="150" class="form-control filter-input" value="${(dr && dr.reason) || e.adjustmentReason || ""}"></div></div>
                <div class="p-3 bg-light rounded border mb-3" id="ceTotals"></div>
                <label class="form-label fw-bold small">Remarks / instructions to the parent</label><textarea id="ceRemarks" class="form-control filter-input mb-3" rows="2" maxlength="500">${(dr && dr.remarks) || e.adminRemarks || ""}</textarea>
                <div class="flex w-full flex-col gap-2 md:flex-row md:items-end"><div class="w-full md:w-5/12"><label class="form-label fw-bold small">Decision</label><select id="ceStatus" class="form-select filter-select">
                    <option value="under_review">Under Review (save only)</option><option value="awaiting_payment">Approved · Awaiting Payment</option><option value="rejected">Rejected</option></select></div>
                <div class="flex w-full flex-col gap-2 md:w-7/12 md:flex-row"><button class="btn btn-outline-secondary w-full fw-bold md:w-auto md:flex-1" id="btnEnqSave">Save Review</button><button class="btn btn-view-action w-full fw-bold md:w-auto md:flex-1" id="btnEnqSend">SEND TO PARENT</button></div></div>
                ${locked ? html`<div class="small text-danger mt-2">Payments of ${naira(ch.paidAmount)} have already been verified for this charge. Re-sending keeps them.</div>` : ""}
                <div class="small text-muted mt-2">The parent sees nothing until you press SEND TO PARENT. A sent charge appears in the parent's ledger under Additional Fees &amp; Activity Charges.</div>`);
            if (e.status === "rejected") $("ceStatus").value = "rejected"; else if (["awaiting_payment", "approved"].includes(e.status)) $("ceStatus").value = "awaiting_payment";
            const calc = () => { let sum = 0; document.querySelectorAll(".ce-price").forEach(inp => { const q = e.items[inp.dataset.i].qty, v = Number(inp.value), line = Number.isFinite(v) && inp.value !== "" ? round2(v * q) : 0;
                    document.querySelector(`.ce-line[data-i="${inp.dataset.i}"]`).textContent = inp.value === "" ? "—" : naira(line); sum += line; });
                const extra = Math.max(0, Number($("ceExtra").value) || 0);
                $("ceTotals").replaceChildren(html`<div class="bill-total-line fw-normal"><span>Confirmed items</span><span>${naira(sum)}</span></div><div class="bill-total-line fw-normal"><span>Additional balance</span><span>${naira(extra)}</span></div><div class="bill-total-line"><span>Total payable</span><span>${naira(round2(sum + extra))}</span></div>`); };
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
            const btn = $(send ? "btnEnqSend" : "btnEnqSave"), other = $(send ? "btnEnqSave" : "btnEnqSend");
            if ((btn && btn.disabled) || (other && other.disabled)) return;
            if (!send) {
                if (f.decision !== "under_review") return toast("To approve or reject, press SEND TO PARENT.", "danger");
                startBusy(btn, "Saving..."); startBusy(other, "Saving...");
                try { await setDoc(doc(db, "enquiryDrafts", e.id), { items: f.items, additionalBalance: f.extra, reason: f.reason, remarks: f.remarks, updatedBy: u.email, updatedAt: now });
                    if (e.status === "pending_review") await updateDoc(eRef, { status: "under_review", updatedAt: now });
                    toast("Review saved. The parent cannot see it yet."); bootstrap.Modal.getInstance($("ienqModal")).hide(); }
                catch (err) { console.warn("Could not save enquiry review failed", err && err.code ? err.code : ""); toast(friendlyWriteError(err), "danger"); }
                finally { endBusy(btn); endBusy(other); }
                return;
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
            startBusy(btn, "Sending..."); startBusy(other, "Sending...");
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
            } catch (err) { console.warn("Could not send enquiry failed", err && err.code ? err.code : ""); toast(friendlyWriteError(err), "danger"); }
            finally { endBusy(btn); endBusy(other); }
        }

        function initAdminExtras() {
            const plainOpts = values => { const f = document.createDocumentFragment(); values.forEach(v => f.appendChild(html`<option>${v}</option>`)); return f; };
            const valueOpts = pairs => { const f = document.createDocumentFragment(); pairs.forEach(([k, v]) => f.appendChild(html`<option value="${k}">${v}</option>`)); return f; };
            $("lkCat").replaceChildren(html`<option value="">All categories</option><option>School Fees</option>${plainOpts(ITEM_CATS)}`);
            $("lkClass").replaceChildren(html`<option value="">All classes</option>${valueOpts(Object.keys(CATS).map(c => [c, CATS[c].name]))}`);
            $("itFilterCat").replaceChildren(html`<option value="">All categories</option>${plainOpts(ITEM_CATS)}`);
            $("itCat").replaceChildren(plainOpts(ITEM_CATS));
            $("itBilling").replaceChildren(valueOpts(Object.entries(BILLING)));
            const clsLabels = document.createDocumentFragment();
            Object.keys(CATS).forEach(c => clsLabels.appendChild(html`<label><input type="checkbox" class="it-cls me-1" value="${c}">${CATS[c].name}</label>`));
            $("itClasses").replaceChildren(clsLabels);
            const termLabels = document.createDocumentFragment();
            Object.entries(TERMS).forEach(([k, v]) => termLabels.appendChild(html`<label><input type="checkbox" class="it-term me-1" value="${k}">${v}</label>`));
            $("itTerms").replaceChildren(termLabels);
            $("ieStatus").replaceChildren(html`<option value="">All statuses</option>${valueOpts(Object.entries(ENQ_STATUS))}`);
            ["lkQuery", "lkCat", "lkClass", "lkTerm"].forEach(i => $(i).addEventListener(i === "lkQuery" ? "input" : "change", renderLookup));
            ["itSearch", "itFilterCat"].forEach(i => $(i).addEventListener(i === "itSearch" ? "input" : "change", renderItems));
            ["ieSearch", "ieStatus", "ieFrom"].forEach(i => $(i).addEventListener(i === "ieSearch" ? "input" : "change", renderItemEnqs));
            $("btnItemAdd").onclick = () => openItemModal(null); $("btnItemSeed").onclick = seedCatalog; $("btnItemSave").onclick = saveItem;
            $("itTable").addEventListener("click", async ev => {
                const ed = ev.target.closest("[data-edit]"), tg = ev.target.closest("[data-toggle]"), dl = ev.target.closest("[data-del]");
                if (ed) openItemModal(ed.dataset.edit);
                if (dl) deleteItem(dl.dataset.del, dl);
                if (tg) { const id = tg.dataset.toggle, d = catalog[id], en = d.enabled === false;
                    if (tg.disabled) return;
                    startBusy(tg, "Saving...");
                    try { await updateDoc(doc(db, "catalogItems", id), { enabled: en, updatedAt: serverTimestamp(), updatedBy: auth.currentUser.email }); await catAudit(en ? "enable" : "disable", id, { enabled: !en }, { enabled: en }); }
                    catch (e) { console.warn("Could not toggle item failed", e && e.code ? e.code : ""); toast(friendlyWriteError(e), "danger"); }
                    finally { endBusy(tg); } }
            });
            $("ieTable").addEventListener("click", ev => { const b = ev.target.closest("[data-enq]"); if (b) openEnq(b.dataset.enq); });
            onSnapshot(collection(db, "catalogItems"), snap => { catalog = {}; snap.docs.forEach(d => catalog[d.id] = d.data()); renderLookup(); renderItems(); }, err => console.warn("catalogItems listener failed", err && err.code ? err.code : ""));
            onSnapshot(query(collection(db, "itemEnquiries"), orderBy("createdAt", "desc")), snap => { itemEnqs = snap.docs.map(d => ({ id: d.id, ...d.data() })); renderItemEnqs(); }, err => { console.warn("itemEnquiries listener failed", err && err.code ? err.code : ""); render($("ieTable"), `<tr><td colspan="7" class="text-center py-4 text-danger">Could not load enquiries. Please try again later.</td></tr>`); });
            onSnapshot(collection(db, "additionalCharges"), snap => { chargesMap = {}; snap.docs.forEach(d => chargesMap[d.id] = d.data()); }, err => console.warn("additionalCharges listener failed", err && err.code ? err.code : ""));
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
  })();


(function () {
            document.querySelectorAll('#dashboardTabs [data-bs-toggle="tab"]').forEach(function (btn) {
                btn.addEventListener('shown.bs.tab', function () {
                    try { btn.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' }); } catch (e) {}
                });
            });
        })();

(function () {
            const nav = document.getElementById('adminNav');
            const toggle = document.getElementById('btnNavToggle');
            const closeBtn = document.getElementById('btnNavClose');
            const backdrop = document.getElementById('navBackdrop');
            if (!nav || !toggle || !backdrop) return;

            function setNavOpen(open) {
                nav.classList.toggle('-translate-x-full', !open);
                nav.classList.toggle('translate-x-0', open);
                backdrop.classList.toggle('opacity-0', !open);
                backdrop.classList.toggle('opacity-100', open);
                backdrop.classList.toggle('pointer-events-none', !open);
                toggle.setAttribute('aria-expanded', String(open));
                document.body.style.overflow = open ? 'hidden' : '';
            }

            toggle.addEventListener('click', () => setNavOpen(!nav.classList.contains('translate-x-0')));
            if (closeBtn) closeBtn.addEventListener('click', () => setNavOpen(false));
            backdrop.addEventListener('click', () => setNavOpen(false));
            document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setNavOpen(false); });
            document.querySelectorAll('#dashboardTabs [data-bs-toggle="tab"]').forEach((btn) => {
                btn.addEventListener('click', () => {
                    if (window.matchMedia('(max-width: 767px)').matches) setNavOpen(false);
                });
            });
            window.addEventListener('resize', () => {
                if (window.matchMedia('(min-width: 768px)').matches) setNavOpen(false);
            });
        })();
