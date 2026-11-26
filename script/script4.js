/* Extracted from portal.html — embedded application logic. */

  (async function () {
    const { initializeApp } = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js");
    const { getAuth, signInWithEmailAndPassword, createUserWithEmailAndPassword, updateProfile, sendPasswordResetEmail, signOut, onAuthStateChanged, setPersistence, browserLocalPersistence, browserSessionPersistence } = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-auth.js");
    const { getFirestore, doc, setDoc, collection, query, where, orderBy, onSnapshot, writeBatch, serverTimestamp } = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js");
        
        
        
        document.documentElement.classList.add("auth-checking");
        // Firebase Configuration
        const firebaseConfig = {
            apiKey: "AIzaSyAi_YiOBj0KJmguH0LY3aeazUNvaR7y_zY",
            authDomain: "tulip-spring.firebaseapp.com",
            projectId: "tulip-spring",
            storageBucket: "tulip-spring.firebasestorage.app",
            messagingSenderId: "593548439553",
            appId: "1:593548439553:web:8eefb9084511b482a5d000"
        };
        const PRIMARY_ADMIN_UID = "wrx6UOESGYfcp0oXsKywerliL4g2";
        const BANK_ACCOUNTS = { Primary: "0824924043", College: "1818656683" };
        // Single neutral message for every authentication failure. Firebase codes,
        // raw messages and exception details are never exposed to the UI or console.
        const AUTH_FAILURE_MESSAGE = "Authentication failed. Please check your connection and try again.";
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
            if (code === "permission-denied") return "We could not save your change. Please sign out, sign in again and retry.";
            if (code === "unavailable" || code === "deadline-exceeded" || code === "network-request-failed") return "Your network dropped. Please try again on a better connection.";
            if (code === "resource-exhausted") return "The school system is busy right now. Please try again later.";
            if (code === "invalid-argument") return "Your files are too large to save. Please use smaller images.";
            return "Something went wrong and nothing was submitted. Please try again.";
        }
        function setBusyLabel(button, busy, label) {
            if (!button) return;
            button.disabled = busy;
            button.replaceChildren();
            if (busy) {
                const spinner = document.createElement("span");
                spinner.className = "spinner-border spinner-border-sm me-2";
                button.appendChild(spinner);
                button.appendChild(document.createTextNode(label));
            } else {
                button.textContent = label;
            }
        }
        function getRecaptchaToken(action) {
            return new Promise((resolve) => {
                let settled = false;
                const finish = (token) => {
                    if (settled) return;
                    settled = true;
                    resolve(token || "");
                };
                try {
                    if (!window.grecaptcha || typeof window.grecaptcha.ready !== "function" || typeof window.grecaptcha.execute !== "function") {
                        finish("");
                        return;
                    }
                    const timeoutId = setTimeout(() => {
                        console.warn("reCAPTCHA timed out; continuing without token.");
                        finish("");
                    }, 4000);
                    window.grecaptcha.ready(() => {
                        window.grecaptcha.execute("6LcU0zMuAAAAAJoxXyVZ5e5kNWQi3y99oARzkba8", { action })
                            .then((token) => {
                                clearTimeout(timeoutId);
                                finish(token);
                            })
                            .catch((err) => {
                                clearTimeout(timeoutId);
                                console.warn("reCAPTCHA execute failed; continuing without token.", err);
                                finish("");
                            });
                    });
                } catch (err) {
                    console.warn("reCAPTCHA unavailable; continuing without token.", err);
                    finish("");
                }
            });
        }
        function setButtonIcon(button, iconClass, label) {
            button.replaceChildren();
            const icon = document.createElement("i");
            icon.className = iconClass + " me-1";
            button.appendChild(icon);
            button.appendChild(document.createTextNode(label));
        }
        let unsubscribeBalances = null;
        let liveFees = {};
        // =========================================================================
        // MASTER FEE MATRIX & DATA ENGINE (CRECHE REMOVED)
        // =========================================================================
        const FEE_BREAKDOWN_MATRIX = {
            "Playgroup": {
                displayName: "Playgroup (P/G)",
                accountType: "Primary",
                tuition: 80000,
                maintenance: 15000,
                textbooks: 50000,
                notebooks: 40000,
                eduSupplies: 50000,
                event: 10000,
                returningSubtotal1st: 245000,
                uniform: 45000,
                peWear: 50000,
                newTotal1st: 340000,
                term23Total: 105000
            },
            "Nursery 1 & 2": {
                displayName: "Nursery 1 & Nursery 2 (NUR-K.G.)",
                accountType: "Primary",
                tuition: 85000,
                maintenance: 15000,
                textbooks: 55000,
                notebooks: 50000,
                eduSupplies: 50000,
                event: 10000,
                returningSubtotal1st: 265000,
                uniform: 45000,
                peWear: 50000,
                newTotal1st: 360000,
                term23Total: 110000
            },
            "Primary 1–3": {
                displayName: "Primary 1 – 3 (PRY 1–3)",
                accountType: "Primary",
                tuition: 95000,
                maintenance: 15000,
                textbooks: 70000,
                notebooks: 50000,
                eduSupplies: 50000,
                event: 10000,
                returningSubtotal1st: 290000,
                uniform: 45000,
                peWear: 50000,
                newTotal1st: 385000,
                term23Total: 120000
            },
            "Primary 4–5": {
                displayName: "Primary 4 – 5 (PRY 4–5)",
                accountType: "Primary",
                tuition: 95000,
                maintenance: 15000,
                textbooks: 70000,
                notebooks: 50000,
                eduSupplies: 50000,
                event: 10000,
                returningSubtotal1st: 290000,
                uniform: 50000,
                peWear: 50000,
                newTotal1st: 390000,
                term23Total: 120000
            },
            "JSS 1–3": {
                displayName: "Junior Secondary (JSS 1 – 3)",
                accountType: "College",
                tuition: 150000,
                maintenance: 15000,
                textbooks: 70000,
                notebooks: 50000,
                eduSupplies: 50000,
                event: 10000,
                returningSubtotal1st: 345000,
                uniform: 60000,
                peWear: 60000,
                newTotal1st: 465000,
                term23Total: 175000
            },
            "SSS 1–3": {
                displayName: "Senior Secondary (SSS 1 – 3)",
                accountType: "College",
                tuition: 160000,
                maintenance: 15000,
                textbooks: 70000,
                notebooks: 50000,
                eduSupplies: 50000,
                event: 10000,
                returningSubtotal1st: 355000,
                uniform: 60000,
                peWear: 60000,
                newTotal1st: 475000,
                term23Total: 185000
            }
        };
        // UI References
        const authNavContainer = document.getElementById("authNavContainer");
        const guestPromptCard = document.getElementById("guestPromptCard");
        const parentDashboardArea = document.getElementById("parentDashboardArea");
        const authModalEl = document.getElementById("authModal");
        const authModal = new bootstrap.Modal(authModalEl);
        const tabBtnLogin = document.getElementById("tabBtnLogin");
        const tabBtnRegister = document.getElementById("tabBtnRegister");
        const formSignIn = document.getElementById("formSignIn");
        const formRegister = document.getElementById("formRegister");
        const authAlert = document.getElementById("authAlert");
        const authSuccessAlert = document.getElementById("authSuccessAlert");
        const authTabsBar = document.getElementById("authTabsBar");
        const formForgot = document.getElementById("formForgot");
        const chkRememberMe = document.getElementById("chkRememberMe");
        // 3-Tier Controls
        const selectClassBreakdown = document.getElementById("selectClassBreakdown");
        const btnTriggerBreakdownModal = document.getElementById("btnTriggerBreakdownModal");
        const billBreakdownModalEl = document.getElementById("billBreakdownModal");
        const billBreakdownModal = new bootstrap.Modal(billBreakdownModalEl);
        const termRadios = document.querySelectorAll('input[name="termOption"]');
        const statusRadios = document.querySelectorAll('input[name="enrollStatus"]');
        const statusNewRadio = document.getElementById("statusNew");
        const statusReturningRadio = document.getElementById("statusReturning");
        const termStatusNotice = document.getElementById("termStatusNotice");
        // Bank Routing UI
        const cardPrimaryAccount = document.getElementById("cardPrimaryAccount");
        const cardCollegeAccount = document.getElementById("cardCollegeAccount");
        const badgePrimaryActive = document.getElementById("badgePrimaryActive");
        const badgeCollegeActive = document.getElementById("badgeCollegeActive");
        const bankRoutingStatus = document.getElementById("bankRoutingStatus");
        const btnCopyPrimary = document.getElementById("btnCopyPrimary");
        const btnCopyCollege = document.getElementById("btnCopyCollege");
        let unsubscribePayments = null;
        let currentCalculatedTotal = 0;
        // =========================================================================
        // 3-TIER DYNAMIC CONTROLS & SELECTION LOGIC
        // =========================================================================
        function getSelectedTerm() {
            const checked = document.querySelector('input[name="termOption"]:checked');
            return checked ? checked.value : "1st Term";
        }
        function getSelectedStatus() {
            const checked = document.querySelector('input[name="enrollStatus"]:checked');
            return checked ? checked.value : "Returning";
        }
        function handleTermChange() {
            const term = getSelectedTerm();
            if (term === "2nd Term" || term === "3rd Term") {
                statusReturningRadio.checked = true;
                statusNewRadio.disabled = true;
                render(termStatusNotice, `<i class="bi bi-info-circle me-1 text-primary"></i> <strong>${term}</strong> covers core operational fees (Tuition, Maintenance, and School Events).`);
            } else {
                statusNewRadio.disabled = false;
                render(termStatusNotice, `<i class="bi bi-info-circle me-1"></i> New Entry includes starter packs (Uniforms & P.E. wears).`);
            }
            evaluateBreakdownReadiness();
        }
        termRadios.forEach(radio => radio.addEventListener("change", handleTermChange));
        statusRadios.forEach(radio => radio.addEventListener("change", evaluateBreakdownReadiness));
        selectClassBreakdown.addEventListener("change", () => {
            const cls = selectClassBreakdown.value;
            if (cls && FEE_BREAKDOWN_MATRIX[cls]) {
                highlightBankAccount(FEE_BREAKDOWN_MATRIX[cls].accountType, cls);
            } else {
                highlightBankAccount(null, null);
            }
            evaluateBreakdownReadiness();
        });
        function evaluateBreakdownReadiness() {
            const cls = selectClassBreakdown.value;
            if (cls && FEE_BREAKDOWN_MATRIX[cls]) {
                btnTriggerBreakdownModal.disabled = false;
            } else {
                btnTriggerBreakdownModal.disabled = true;
            }
        }
        btnTriggerBreakdownModal.addEventListener("click", () => {
            const cls = selectClassBreakdown.value;
            if (cls) {
                renderAndOpenBreakdownModal(cls, getSelectedTerm(), getSelectedStatus());
            }
        });
        // =========================================================================
        // DYNAMIC FEE SCHEDULE BUILDER & MODAL RENDERER
        // =========================================================================
        function renderAndOpenBreakdownModal(classKey, termKey, statusKey) {
            const data = effectiveFees(classKey, termKey);
            if (!data) return;
            // Update Meta Grid
            document.getElementById("modalDocTerm").textContent = termKey;
            document.getElementById("modalDocClass").textContent = data.displayName;
            document.getElementById("modalDocStatus").textContent = (termKey === "1st Term") ? (statusKey === "New Entry" ? "New Entry (Fresh Student)" : "Returning Student") : "All Registered Students";
            document.getElementById("modalDocDate").textContent = new Date().toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
            document.getElementById("modalDocRef").textContent = `TSS-${activeSession.replace('/', '')}-${classKey.replace(/[^a-zA-Z0-9]/g, '').toUpperCase()}`;
            // Account Notice Banner
            const accountNoticeEl = document.getElementById("modalAccountNotice");
            const isPrimary = data.accountType === "Primary";
            const accNumber = BANK_ACCOUNTS[data.accountType];
            if (isPrimary) {
                accountNoticeEl.className = "bill-account-alert bg-primary-subtle text-primary-emphasis border border-primary-subtle";
                render(accountNoticeEl, `
                    <div class="d-flex align-items-center gap-2">
                        <i class="bi bi-info-circle-fill fs-5"></i>
                        <div>
                            <strong>Designated Bank Account:</strong> Payments for <em>${data.displayName}</em> must strictly be made into 
                            <strong>Access Bank - Tulip Spring School (Account No: ${accNumber})</strong>.
                        </div>
                    </div>
                `);
            } else {
                accountNoticeEl.className = "bill-account-alert bg-warning-subtle text-warning-emphasis border border-warning-subtle";
                render(accountNoticeEl, `
                    <div class="d-flex align-items-center gap-2">
                        <i class="bi bi-shield-lock-fill fs-5"></i>
                        <div>
                            <strong>Designated Bank Account:</strong> Payments for <em>${data.displayName}</em> must strictly be made into 
                            <strong>Access Bank - Tulip Spring School (College Account No: ${accNumber})</strong>.
                        </div>
                    </div>
                `);
            }
            // Generate Line Items
            const tbody = document.getElementById("modalBillItemsTbody");
            const billRows = [];
            let totalPayable = 0;
            if (termKey === "1st Term") {
                if (statusKey === "New Entry") {
                    // 1st Term New Entry
                    billRows.push(html`
                        <tr>
                            <td>1</td>
                            <td class="fw-semibold">Tuition Fee</td>
                            <td><span class="badge bg-light text-secondary border">Core Academic</span></td>
                            <td class="text-end fw-bold">₦${data.tuition.toLocaleString()}</td>
                        </tr>
                        <tr>
                            <td>2</td>
                            <td class="fw-semibold">Facility Maintenance Levy</td>
                            <td><span class="badge bg-light text-secondary border">School Levy</span></td>
                            <td class="text-end fw-bold">₦${data.maintenance.toLocaleString()}</td>
                        </tr>
                        <tr>
                            <td>3</td>
                            <td class="fw-semibold">Curriculum Textbooks Pack</td>
                            <td><span class="badge bg-light text-secondary border">Annual Materials</span></td>
                            <td class="text-end fw-bold">₦${data.textbooks.toLocaleString()}</td>
                        </tr>
                        <tr>
                            <td>4</td>
                            <td class="fw-semibold">Branded Exercise Notebooks</td>
                            <td><span class="badge bg-light text-secondary border">Annual Materials</span></td>
                            <td class="text-end fw-bold">₦${data.notebooks.toLocaleString()}</td>
                        </tr>
                        <tr>
                            <td>5</td>
                            <td class="fw-semibold">Educational Supplies & Learning Aids</td>
                            <td><span class="badge bg-light text-secondary border">Annual Materials</span></td>
                            <td class="text-end fw-bold">₦${data.eduSupplies.toLocaleString()}</td>
                        </tr>
                        <tr>
                            <td>6</td>
                            <td class="fw-semibold">School Events & Co-Curricular Activities</td>
                            <td><span class="badge bg-light text-secondary border">Term Levy</span></td>
                            <td class="text-end fw-bold">₦${data.event.toLocaleString()}</td>
                        </tr>
                        <tr class="subtotal-row">
                            <td colspan="3" class="text-end fw-bold">Returning Student Subtotal (1st Term Package):</td>
                            <td class="text-end fw-bold">₦${data.returningSubtotal1st.toLocaleString()}</td>
                        </tr>
                        <tr class="starter-item-row">
                            <td>7</td>
                            <td class="fw-semibold">School Uniforms (Two Full Sets)</td>
                            <td><span class="badge bg-info-subtle text-info-emphasis border">New Intake Starter Pack</span></td>
                            <td class="text-end fw-bold">₦${data.uniform.toLocaleString()}</td>
                        </tr>
                        <tr class="starter-item-row">
                            <td>8</td>
                            <td class="fw-semibold">P.E. Sportswear Set</td>
                            <td><span class="badge bg-info-subtle text-info-emphasis border">New Intake Starter Pack</span></td>
                            <td class="text-end fw-bold">₦${data.peWear.toLocaleString()}</td>
                        </tr>
                    `);
                    totalPayable = data.newTotal1st;
                    document.getElementById("modalTotalLabel").textContent = "NEW ENTRY GRAND TOTAL PAYABLE";
                    document.getElementById("modalTotalSubtext").textContent = "Includes all mandatory tuition, annual books, educational supplies, and new uniforms starter pack";
                } else {
                    // 1st Term Returning Student
                    billRows.push(html`
                        <tr>
                            <td>1</td>
                            <td class="fw-semibold">Tuition Fee</td>
                            <td><span class="badge bg-light text-secondary border">Core Academic</span></td>
                            <td class="text-end fw-bold">₦${data.tuition.toLocaleString()}</td>
                        </tr>
                        <tr>
                            <td>2</td>
                            <td class="fw-semibold">Facility Maintenance Levy</td>
                            <td><span class="badge bg-light text-secondary border">School Levy</span></td>
                            <td class="text-end fw-bold">₦${data.maintenance.toLocaleString()}</td>
                        </tr>
                        <tr>
                            <td>3</td>
                            <td class="fw-semibold">Curriculum Textbooks Pack</td>
                            <td><span class="badge bg-light text-secondary border">Annual Materials</span></td>
                            <td class="text-end fw-bold">₦${data.textbooks.toLocaleString()}</td>
                        </tr>
                        <tr>
                            <td>4</td>
                            <td class="fw-semibold">Branded Exercise Notebooks</td>
                            <td><span class="badge bg-light text-secondary border">Annual Materials</span></td>
                            <td class="text-end fw-bold">₦${data.notebooks.toLocaleString()}</td>
                        </tr>
                        <tr>
                            <td>5</td>
                            <td class="fw-semibold">Educational Supplies & Learning Aids</td>
                            <td><span class="badge bg-light text-secondary border">Annual Materials</span></td>
                            <td class="text-end fw-bold">₦${data.eduSupplies.toLocaleString()}</td>
                        </tr>
                        <tr>
                            <td>6</td>
                            <td class="fw-semibold">School Events & Co-Curricular Activities</td>
                            <td><span class="badge bg-light text-secondary border">Term Levy</span></td>
                            <td class="text-end fw-bold">₦${data.event.toLocaleString()}</td>
                        </tr>
                    `);
                    totalPayable = data.returningSubtotal1st;
                    document.getElementById("modalTotalLabel").textContent = "RETURNING STUDENT 1ST TERM TOTAL";
                    document.getElementById("modalTotalSubtext").textContent = "Uniforms excluded for returning students. Replacement uniforms may be requested at the bursary.";
                }
            } else {
                // 2nd Term or 3rd Term
                billRows.push(html`
                    <tr>
                        <td>1</td>
                        <td class="fw-semibold">Tuition Fee</td>
                        <td><span class="badge bg-light text-secondary border">Core Academic</span></td>
                        <td class="text-end fw-bold">₦${data.tuition.toLocaleString()}</td>
                    </tr>
                    <tr>
                        <td>2</td>
                        <td class="fw-semibold">Facility Maintenance Levy</td>
                        <td><span class="badge bg-light text-secondary border">School Levy</span></td>
                        <td class="text-end fw-bold">₦${data.maintenance.toLocaleString()}</td>
                    </tr>
                    <tr>
                        <td>3</td>
                        <td class="fw-semibold">School Events & Activities</td>
                        <td><span class="badge bg-light text-secondary border">Term Levy</span></td>
                        <td class="text-end fw-bold">₦${data.event.toLocaleString()}</td>
                    </tr>
                `);
                totalPayable = data.term23Total;
                document.getElementById("modalTotalLabel").textContent = `${termKey.toUpperCase()} TOTAL PAYABLE`;
                document.getElementById("modalTotalSubtext").textContent = `Standard operational tuition and term activities bill for ${termKey}`;
            }
            tbody.replaceChildren(...billRows);
            currentCalculatedTotal = totalPayable;
            document.getElementById("modalTotalAmount").textContent = `₦${totalPayable.toLocaleString()}`;
            billBreakdownModal.show();
        }
        // Print / Save Button
        document.getElementById("btnPrintBill").addEventListener("click", () => {
            window.print();
        });
        // One-Click "Proceed to Pay for this Class" Action
        document.getElementById("btnProceedToPaymentFromModal").addEventListener("click", () => {
            billBreakdownModal.hide();
            const cls = selectClassBreakdown.value;
            if (cls && FEE_BREAKDOWN_MATRIX[cls]) {
                // Populate Payment Form
                payClass.value = cls;
                payAmount.value = currentCalculatedTotal;
                payTerm.value = getSelectedTerm();
                payStudentType.value = getSelectedStatus() === "New Entry" ? "New Entry" : "Returning Student";
                updateTermUI(); updateFeeHint();
                highlightBankAccount(FEE_BREAKDOWN_MATRIX[cls].accountType, cls);
                updateRouteNotice();
                // Smooth scroll to form
                const formElem = document.getElementById("modulePaymentForm");
                if (formElem) {
                    formElem.scrollIntoView({ behavior: 'smooth' });
                    setTimeout(() => {
                        document.getElementById("payChildName").focus();
                    }, 400);
                }
            }
        });
        // =========================================================================
        // BANK ACCOUNT HIGHLIGHTING & COPY HANDLERS
        // =========================================================================
        function highlightBankAccount(accountType, className) {
            if (accountType === "Primary") {
                cardPrimaryAccount.classList.add("active-highlight");
                cardPrimaryAccount.classList.remove("dimmed");
                badgePrimaryActive.classList.remove("d-none");
                cardCollegeAccount.classList.remove("active-highlight");
                cardCollegeAccount.classList.add("dimmed");
                badgeCollegeActive.classList.add("d-none");
                bankRoutingStatus.className = "badge bg-primary text-white small";
                render(bankRoutingStatus, `<i class="bi bi-check-circle me-1"></i> Active for ${className} (Primary Account)`);
            } else if (accountType === "College") {
                cardCollegeAccount.classList.add("active-highlight");
                cardCollegeAccount.classList.remove("dimmed");
                badgeCollegeActive.classList.remove("d-none");
                cardPrimaryAccount.classList.remove("active-highlight");
                cardPrimaryAccount.classList.add("dimmed");
                badgePrimaryActive.classList.add("d-none");
                bankRoutingStatus.className = "badge bg-warning text-dark small";
                render(bankRoutingStatus, `<i class="bi bi-check-circle me-1"></i> Active for ${className} (College Account)`);
            } else {
                cardPrimaryAccount.classList.remove("active-highlight", "dimmed");
                cardCollegeAccount.classList.remove("active-highlight", "dimmed");
                badgePrimaryActive.classList.add("d-none");
                badgeCollegeActive.classList.add("d-none");
                bankRoutingStatus.className = "badge bg-light text-muted border small";
                bankRoutingStatus.textContent = "Select class above to highlight account";
            }
        }
        function setupAccountCopyButton(buttonEl) {
            buttonEl.addEventListener("click", async () => {
                const accountNum = buttonEl.getAttribute("data-account");
                try {
                    await navigator.clipboard.writeText(accountNum);
                    buttonEl.classList.add("copied");
                    render(buttonEl, `<i class="bi bi-check2 me-1"></i> Copied!`);
                    setTimeout(() => {
                        buttonEl.classList.remove("copied");
                        render(buttonEl, `<i class="bi bi-copy me-1"></i> Copy`);
                    }, 2500);
                } catch (err) {
                    const tempInput = document.createElement("input");
                    tempInput.value = accountNum;
                    document.body.appendChild(tempInput);
                    tempInput.select();
                    document.execCommand("copy");
                    document.body.removeChild(tempInput);
                    buttonEl.classList.add("copied");
                    render(buttonEl, `<i class="bi bi-check2 me-1"></i> Copied!`);
                    setTimeout(() => {
                        buttonEl.classList.remove("copied");
                        render(buttonEl, `<i class="bi bi-copy me-1"></i> Copy`);
                    }, 2500);
                }
            });
        }
        setupAccountCopyButton(btnCopyPrimary);
        setupAccountCopyButton(btnCopyCollege);
        // =========================================================================
        // LIVE ACADEMIC SESSION & COPYRIGHT SYNC
        // =========================================================================
        const SESSION_CACHE_KEY = "ts_active_session";
        const SESSION_PATTERN = /^\d{4}\/\d{4}$/;
        let activeSession = ((document.querySelector("[data-active-session]") || {}).textContent || "").trim();
        function applyActiveSession(value) {
            if (!SESSION_PATTERN.test(value || "")) return;
            activeSession = value;
            document.querySelectorAll("[data-active-session]").forEach(el => {
                el.textContent = value;
            });
        }
        try { applyActiveSession(localStorage.getItem(SESSION_CACHE_KEY)); } catch (e) { /* storage blocked */ }
        const YEAR_CACHE_KEY = "ts_copyright_year";
        function applyCopyrightYear(value) {
            const year = /^\d{4}$/.test(value || "") ? value : String(new Date().getFullYear());
            document.querySelectorAll("[data-copyright-year]").forEach(el => { el.textContent = year; });
        }
        try { applyCopyrightYear(localStorage.getItem(YEAR_CACHE_KEY)); } catch (e) { applyCopyrightYear(""); }
        onSnapshot(doc(db, "settings", "global"), (docSnap) => {
            if (!docSnap.exists()) return;
            const yearSetting = docSnap.data().copyrightYear || "auto";
            applyCopyrightYear(yearSetting);
            try { localStorage.setItem(YEAR_CACHE_KEY, yearSetting); } catch (e) { /* ignore */ }
            const value = docSnap.data().activeSession;
            if (SESSION_PATTERN.test(value || "")) {
                applyActiveSession(value);
                try { localStorage.setItem(SESSION_CACHE_KEY, value); } catch (e) { /* ignore */ }
            }
        }, (err) => {
            console.warn("Active session sync failed", err && err.code ? err.code : "");
        });
        // =========================================================================
        // AUTHENTICATION & SECURITY GUARD OBSERVER
        // =========================================================================
        onAuthStateChanged(auth, async (user) => {
            if (user) {
                if (user.uid === PRIMARY_ADMIN_UID) {
                    console.warn("Unauthorized role: admin on Parent Portal. Ejecting...");
                    parentDashboardArea.style.display = "none";
                    guestPromptCard.style.display = "none";
                    if (unsubscribePayments) { unsubscribePayments(); unsubscribePayments = null; }
                    try {
                        await signOut(auth);
                    } catch (e) {
                        console.warn("Sign-out during ejection failed.");
                    }
                    alert("Security Notice: Administrator accounts cannot access or submit data via the Parent Portal. You have been signed out. Redirecting to Admin Dashboard...");
                    window.location.replace("admin.html");
                    return;
                }
                // Regular Parent
                document.documentElement.classList.remove("auth-checking");
                authModal.hide();
                guestPromptCard.style.display = "none";
                parentDashboardArea.style.display = "block";
                const displayName = user.displayName || user.email.split("@")[0];
                document.getElementById("dashParentName").textContent = displayName;
                document.getElementById("dashParentEmail").textContent = user.email;
                render(authNavContainer, `
                    <span class="text-white small me-3 d-none d-sm-inline">
                        <i class="bi bi-person-circle me-1" style="color: var(--gold-light);"></i> ${displayName}
                    </span>
                    <button class="btn btn-portal-signout" id="btnParentSignOut">Sign Out</button>
                `);
                document.getElementById("btnParentSignOut").addEventListener("click", () => signOut(auth));
                listenToParentPayments(user.uid);
                listenToBalances(user.uid);
                listenOptional(user.uid);
            } else {
                let hasIntent = false;
                try {
                    hasIntent = sessionStorage.getItem("ts_portal_intent") === "1";
                    if (hasIntent) sessionStorage.removeItem("ts_portal_intent");
                } catch (e) { /* storage blocked: treat as a direct visit */ }
                if (hasIntent) {
                    document.documentElement.classList.remove("auth-checking");
                } else {
                    window.location.replace("access.html");
                    return;
                }
                parentDashboardArea.style.display = "none";
                guestPromptCard.style.display = "block";
                if (unsubscribeBalances) { unsubscribeBalances(); unsubscribeBalances = null; }
                stopOptional();
                restoreGuestPromptCardUI();
                render(authNavContainer, `
                    <button class="btn btn-portal-gold" id="btnHeaderSignIn">
                        <i class="bi bi-person me-1"></i> Sign In / Register
                    </button>
                `);
                document.getElementById("btnHeaderSignIn").addEventListener("click", () => {
                    clearAlerts();
                    resetAllEyeToggles();
                    authModal.show();
                });
                if (unsubscribePayments) {
                    unsubscribePayments();
                    unsubscribePayments = null;
                }
            }
        });
        function restoreGuestPromptCardUI() {
            render(guestPromptCard, `
                <div class="mx-auto mb-3" style="width: 60px; height: 60px; border-radius: 50%; background: #FEF3C7; display: flex; align-items: center; justify-content: center;">
                    <i class="bi bi-person-lock text-warning fs-3"></i>
                </div>
                <h4 class="fw-bold mb-2">Sign in to Access Your Personal Parent Dashboard</h4>
                <p class="text-muted small mx-auto mb-4" style="max-width: 500px;">
                    Create a personal account or sign in to track payment approvals in real time, view official session bills, and store your student verification history.
                </p>
                <div class="d-flex justify-content-center gap-2">
                    <button class="btn btn-portal-gold px-4" id="btnOpenAuthModalCard">
                        <i class="bi bi-box-arrow-in-right me-1"></i> Sign In / Create Account
                    </button>
                </div>
            `);
            document.getElementById("btnOpenAuthModalCard").addEventListener("click", () => {
                clearAlerts();
                resetAllEyeToggles();
                authModal.show();
            });
        }
        // Modal Tab Toggle
        tabBtnLogin.addEventListener("click", () => { switchToSignInTab(); clearAlerts(); });
        tabBtnRegister.addEventListener("click", () => { switchToRegisterTab(); clearAlerts(); });
        function switchToSignInTab() {
            tabBtnLogin.classList.add("active");
            tabBtnRegister.classList.remove("active");
            formSignIn.classList.remove("d-none");
            formRegister.classList.add("d-none");
            formForgot.classList.add("d-none");
            authTabsBar.classList.remove("d-none");
            resetAllEyeToggles();
        }
        function switchToRegisterTab() {
            tabBtnRegister.classList.add("active");
            tabBtnLogin.classList.remove("active");
            formRegister.classList.remove("d-none");
            formSignIn.classList.add("d-none");
            formForgot.classList.add("d-none");
            authTabsBar.classList.remove("d-none");
            resetAllEyeToggles();
        }
        document.getElementById("btnOpenAuthModal").addEventListener("click", () => {
            clearAlerts();
            resetAllEyeToggles();
            authModal.show();
        });
        function setupPasswordToggle(buttonId, inputId, iconId) {
            const btn = document.getElementById(buttonId);
            const input = document.getElementById(inputId);
            const icon = document.getElementById(iconId);
            btn.addEventListener("click", () => {
                if (input.type === "password") {
                    input.type = "text";
                    icon.classList.remove("bi-eye");
                    icon.classList.add("bi-eye-slash");
                } else {
                    input.type = "password";
                    icon.classList.remove("bi-eye-slash");
                    icon.classList.add("bi-eye");
                }
            });
        }
        setupPasswordToggle("btnToggleSignInPass", "signInPassword", "iconSignInPass");
        setupPasswordToggle("btnToggleRegPass", "regPassword", "iconRegPass");
        setupPasswordToggle("btnToggleRegConfirmPass", "regConfirmPassword", "iconRegConfirmPass");
        function resetAllEyeToggles() {
            ["signInPassword", "regPassword", "regConfirmPassword"].forEach(id => {
                const input = document.getElementById(id);
                if (input) input.type = "password";
            });
            ["iconSignInPass", "iconRegPass", "iconRegConfirmPass"].forEach(id => {
                const icon = document.getElementById(id);
                if (icon) {
                    icon.classList.remove("bi-eye-slash");
                    icon.classList.add("bi-eye");
                }
            });
        }
        // Sign In Form Submission
        let signInBusy = false;
        formSignIn.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (signInBusy) return;
            signInBusy = true;
            const email = document.getElementById("signInEmail").value.trim();
            const password = document.getElementById("signInPassword").value;
            const submitBtn = document.getElementById("btnSubmitSignIn");
            submitBtn.disabled = true;
            setBusyLabel(submitBtn, true, "Signing in...");
            try {
                clearAlerts();
                await setPersistence(auth, chkRememberMe.checked ? browserLocalPersistence : browserSessionPersistence);
                await signInWithEmailAndPassword(auth, email, password);
                rememberEmail(email, chkRememberMe.checked);
            } catch (err) {
                authAlert.textContent = AUTH_FAILURE_MESSAGE;
                authAlert.classList.remove("d-none");
            } finally {
                signInBusy = false;
                setBusyLabel(submitBtn, false, "Sign In to Portal");
            }
        });
        // Register Form Submission
        let registerBusy = false;
        formRegister.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (registerBusy) return;
            registerBusy = true;
            const fullName = document.getElementById("regFullName").value.trim();
            const phone = document.getElementById("regPhone").value.trim();
            const email = document.getElementById("regEmail").value.trim();
            const password = document.getElementById("regPassword").value;
            const confirmPassword = document.getElementById("regConfirmPassword").value;
            const submitBtn = document.getElementById("btnSubmitRegister");
            submitBtn.disabled = true;
            clearAlerts();
            if (password !== confirmPassword) {
                authAlert.textContent = "Passwords do not match. Please verify and re-type.";
                authAlert.classList.remove("d-none");
                document.getElementById("regConfirmPassword").focus();
                registerBusy = false;
                submitBtn.disabled = false;
                return;
            }
            if (password.length < 6) {
                authAlert.textContent = "Password must be at least 6 characters long.";
                authAlert.classList.remove("d-none");
                document.getElementById("regPassword").focus();
                registerBusy = false;
                submitBtn.disabled = false;
                return;
            }
            setBusyLabel(submitBtn, true, "Creating account...");
            try {
                const recaptchaToken = await getRecaptchaToken("parent_register");
                const cred = await createUserWithEmailAndPassword(auth, email, password);
                if (cred.user) {
                    await updateProfile(cred.user, { displayName: fullName });
                    try {
                        await setDoc(doc(db, "parents", cred.user.uid), {
                            fullName: fullName,
                            phone: phone,
                            email: email,
                            createdAt: serverTimestamp()
                        });
                    } catch (dbErr) {
                        console.warn("Parent document save failed", dbErr && dbErr.code ? dbErr.code : "");
                    }
                }
                await signOut(auth);
                formRegister.reset();
                switchToSignInTab();
                document.getElementById("signInEmail").value = email;
                document.getElementById("signInPassword").value = "";
                document.getElementById("signInPassword").focus();
                render(authSuccessAlert, `
                    <i class="bi bi-check-circle-fill me-1"></i> 
                    Registration successful! Please sign in with your password to access your dashboard.
                `);
                authSuccessAlert.classList.remove("d-none");
            } catch (err) {
                authAlert.textContent = AUTH_FAILURE_MESSAGE;
                authAlert.classList.remove("d-none");
            } finally {
                registerBusy = false;
                setBusyLabel(submitBtn, false, "Register Account");
            }
        });
        // Password Reset
        document.getElementById("linkForgotPassword").addEventListener("click", (e) => {
            e.preventDefault();
            clearAlerts();
            document.getElementById("forgotEmail").value = document.getElementById("signInEmail").value.trim();
            authTabsBar.classList.add("d-none");
            formSignIn.classList.add("d-none");
            formRegister.classList.add("d-none");
            formForgot.classList.remove("d-none");
            document.getElementById("forgotEmail").focus();
        });
        document.getElementById("btnBackToSignIn").addEventListener("click", () => {
            clearAlerts();
            switchToSignInTab();
        });
        let forgotCooldownTimer = null;
        let forgotBusy = false;
        formForgot.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (forgotBusy) return;
            forgotBusy = true;
            clearAlerts();
            const email = document.getElementById("forgotEmail").value.trim();
            const btn = document.getElementById("btnSubmitForgot");
            btn.disabled = true;
            if (!email || !/^\S+@\S+\.\S+$/.test(email)) {
                authAlert.textContent = "Please enter a valid email address.";
                authAlert.classList.remove("d-none");
                forgotBusy = false;
                btn.disabled = false;
                return;
            }
            setBusyLabel(btn, true, "Sending...");
            let sent = false;
            try {
                await sendPasswordResetEmail(auth, email);
                sent = true;
            } catch (err) {
                authAlert.textContent = AUTH_FAILURE_MESSAGE;
                authAlert.classList.remove("d-none");
            } finally {
                if (!sent) {
                    forgotBusy = false;
                    btn.disabled = false;
                    btn.textContent = "Send Reset Link";
                }
            }
            if (!sent) return;
            authSuccessAlert.textContent = `If an account exists for ${email}, a reset link is on its way. Check your inbox and spam folder.`;
            authSuccessAlert.classList.remove("d-none");
            let left = 60;
            btn.textContent = `Resend in ${left}s`;
            clearInterval(forgotCooldownTimer);
            forgotCooldownTimer = setInterval(() => {
                left -= 1;
                if (left <= 0) {
                    clearInterval(forgotCooldownTimer);
                    forgotBusy = false;
                    btn.disabled = false;
                    btn.textContent = "Send Reset Link";
                } else {
                    btn.textContent = `Resend in ${left}s`;
                }
            }, 1000);
        });
        // Listen to Parent Ledger
        function listenToParentPayments(uid) {
            if (unsubscribePayments) { unsubscribePayments(); unsubscribePayments = null; }
            const paymentsRef = collection(db, "payments");
            const q = query(paymentsRef, where("userId", "==", uid));
            unsubscribePayments = onSnapshot(q, (snapshot) => {
                latestPayments = snapshot.docs.map(d => ({ id: d.id, ...d.data() })); renderCharges();
                const tbody = document.getElementById("parentPaymentsTableBody");
                document.getElementById("parentRecordCount").textContent = `${snapshot.docs.length} Records`;
                if (snapshot.empty) {
                    render(tbody, `<tr><td colspan="9" class="text-center py-4 text-muted">You have not submitted any fee payments yet.</td></tr>`);
                    return;
                }
                const when = d => { const c = d.data().createdAt; return c ? (c.toMillis ? c.toMillis() : +new Date(c)) : Number.MAX_SAFE_INTEGER; };
                tbody.replaceChildren(...snapshot.docs.slice().sort((a, b) => when(b) - when(a)).map(doc => {
                    const data = doc.data();
                    const dateStr = data.createdAt ? new Date(data.createdAt.toDate ? data.createdAt.toDate() : data.createdAt).toLocaleDateString() : "N/A";
                    const status = data.status || "pending";
                    const badgeClass = status === "approved" ? "badge-approved" : (status === "rejected" ? "badge-rejected" : "badge-pending");
                    return html`
                        <tr>
                            <td class="small text-muted">${dateStr}</td>
                            <td class="fw-bold text-dark">${data.childName || "N/A"}</td>
                            <td><span class="badge bg-light text-dark border">${data.classInterest || "N/A"}</span></td>
                            <td><span class="badge bg-secondary">${data.accountType || "Primary"}</span></td>
                            <td class="small">${data.term || (data.chargeId ? "Additional charge" : "—")}</td>
                            <td class="small">${data.session || "—"}</td>
                            <td class="small">${data.studentType || "—"}</td>
                            <td><span class="status-badge ${badgeClass} text-uppercase">${status}</span></td>
                            <td class="small text-muted">${data.notes || "Under bursary review"}</td>
                        </tr>
                    `;
                }));
            }, (err) => {
                console.warn("Personal ledger read failed", err && err.code ? err.code : "");
                const tbody = document.getElementById("parentPaymentsTableBody");
                const needsIndex = err.code === "failed-precondition";
                render(tbody, `<tr><td colspan="9" class="text-center py-4 text-muted">${needsIndex ? "Your ledger is being prepared. Please try again shortly." : "We could not load your payment history right now. Please refresh the page."}</td></tr>`);
            });
        }
        // ---------------------------------------------------------------------
        // Published fee schedules from the school office (Firestore: feeSchedules).
        // If nothing is published (or anything looks wrong) the built-in fees above are used.
        // ---------------------------------------------------------------------
        const FEE_SLUG = { "Playgroup": "pg", "Nursery 1 & 2": "nur", "Primary 1–3": "pry13", "Primary 4–5": "pry45", "JSS 1–3": "jss", "SSS 1–3": "sss" };
        const FEE_TERM = { "1st Term": "t1", "2nd Term": "t2", "3rd Term": "t3" };
        onSnapshot(query(collection(db, "feeSchedules"), where("status", "==", "published")), (snap) => {
            liveFees = {};
            snap.docs.forEach(d => { liveFees[d.id] = d.data(); });
        }, (err) => console.warn("Fee schedule sync failed", err && err.code ? err.code : ""));
        function liveSchedule(classKey, t) {
            const slug = FEE_SLUG[classKey];
            if (!slug || !activeSession) return null;
            const d = liveFees[`${activeSession.replace("/", "-")}__${slug}__${t}`];
            if (!d || d.status !== "published" || !d.components) return null;
            const keys = t === "t1" ? ["tuition","maintenance","textbooks","notebooks","eduSupplies","event","uniform","peWear"] : ["tuition","maintenance","event"];
            for (const k of keys) { const v = d.components[k]; if (typeof v !== "number" || !isFinite(v) || v < 0) return null; }
            return d;
        }
        // Totals are always re-added from the components, never trusted from a stored total.
        function effectiveFees(classKey, termKey) {
            const base = FEE_BREAKDOWN_MATRIX[classKey];
            if (!base) return base;
            const t = FEE_TERM[termKey] || "t1", d = liveSchedule(classKey, t);
            if (!d) return base;
            const c = d.components, out = Object.assign({}, base);
            if (t === "t1") {
                Object.assign(out, { tuition: c.tuition, maintenance: c.maintenance, textbooks: c.textbooks, notebooks: c.notebooks, eduSupplies: c.eduSupplies, event: c.event, uniform: c.uniform, peWear: c.peWear });
                out.returningSubtotal1st = c.tuition + c.maintenance + c.textbooks + c.notebooks + c.eduSupplies + c.event;
                out.newTotal1st = out.returningSubtotal1st + c.uniform + c.peWear;
            } else {
                Object.assign(out, { tuition: c.tuition, maintenance: c.maintenance, event: c.event });
                out.term23Total = c.tuition + c.maintenance + c.event;
            }
            return out;
        }
        // A frozen copy of the fees in force when a payment is submitted (old payments never change later).
        function feeSnapshotFor(classKey) {
            const snap = { session: activeSession, category: classKey, schedules: {} };
            [["t1", "1st Term"], ["t2", "2nd Term"], ["t3", "3rd Term"]].forEach(([t, termKey]) => {
                const e = effectiveFees(classKey, termKey), d = liveSchedule(classKey, t);
                snap.schedules[t] = (t === "t1" ? { returningSubtotal1st: e.returningSubtotal1st, newTotal1st: e.newTotal1st } : { total: e.term23Total }); 
                snap.schedules[t].version = d ? d.version : null;   // null = built-in fees
            });
            return snap;
        }

        // Outstanding balance notices sent by the school (read-only for parents)
        function listenToBalances(uid) {
            if (unsubscribeBalances) { unsubscribeBalances(); unsubscribeBalances = null; }
            const area = document.getElementById("balanceNoticeArea");
            const naira = n => "₦" + Number(n || 0).toLocaleString();
            const when = ts => ts && ts.toDate ? ts.toDate().toLocaleString() : "N/A";
            unsubscribeBalances = onSnapshot(query(collection(db, "paymentBalanceNotifications"), where("userId", "==", uid)), (snap) => {
                const rows = snap.docs.map(d => d.data()).sort((a, b) => ((b.updatedAt && b.updatedAt.toMillis && b.updatedAt.toMillis()) || 0) - ((a.updatedAt && a.updatedAt.toMillis && a.updatedAt.toMillis()) || 0));
                area.replaceChildren(...rows.map(b => {
                    const active = (b.status === "pending" || b.status === "partial") && Number(b.remainingAmount) > 0;
                    if (active) {
                        return html`<div class="bal-card" role="status">
                            <div class="d-flex justify-content-between align-items-center flex-wrap gap-2 mb-2">
                                <span class="bal-pill"><span class="bal-dot"></span>${b.status === "partial" ? "PARTIALLY PAID" : "PENDING"}</span>
                                <span class="small text-muted">${b.childName || ""}${b.term ? " · " + b.term : ""}${b.session ? " · " + b.session : ""}</span>
                            </div>
                            <div class="small text-muted">Outstanding Balance</div>
                            <div class="bal-amount">${naira(b.remainingAmount)}</div>
                            <div class="small text-muted mt-1">Actual bill ${naira(b.originalAmount)} · Paid so far ${naira(b.paidAmount)}</div>
                            ${b.message ? html`<div class="mt-3"><div class="small fw-bold">Message from Administration:</div><div class="fst-italic">“${b.message}”</div></div>` : null}
                            <div class="small text-muted mt-3">Date Sent: ${when(b.lastSentAt || b.createdAt)}</div>
                        </div>`;
                    }
                    if (b.status === "paid") {
                        return html`<div class="bal-card settled small"><strong class="text-success">PAID</strong> · ${b.childName || ""} ${b.term ? "· " + b.term : ""} — your outstanding balance has been settled. Thank you.</div>`;
                    }
                    return null;
                }).filter(Boolean));
            }, (err) => { console.warn("Balance notices failed", err && err.code ? err.code : ""); area.replaceChildren(); });
        }
        // Remember Me
        const REMEMBER_EMAIL_KEY = "ts_remember_email";
        function rememberEmail(email, remember) {
            try {
                if (remember) localStorage.setItem(REMEMBER_EMAIL_KEY, email);
                else localStorage.removeItem(REMEMBER_EMAIL_KEY);
            } catch (e) { /* ignore */ }
        }
        (function restoreRememberedEmail() {
            try {
                const saved = localStorage.getItem(REMEMBER_EMAIL_KEY);
                if (saved) {
                    document.getElementById("signInEmail").value = saved;
                    chkRememberMe.checked = true;
                }
            } catch (e) { /* ignore */ }
        })();
        // =========================================================================
        // STEP 4: PAYMENT PROOF SUBMISSION HANDLERS
        // =========================================================================
        const RECEIPT_MAX_CHARS = 900000;
        const PASSPORT_MAX_CHARS = 200000;
        const formPayment = document.getElementById("formPaymentProof");
        const payChildName = document.getElementById("payChildName");
        const payClass = document.getElementById("payClass");
        const payRouteNotice = document.getElementById("payRouteNotice");
        const payAmount = document.getElementById("payAmount");
        const payDate = document.getElementById("payDate");
        const payReference = document.getElementById("payReference");
        const payPassport = document.getElementById("payPassport");
        const payReceipt = document.getElementById("payReceipt");
        const payPassportPreview = document.getElementById("payPassportPreview");
        const payAlert = document.getElementById("payAlert");
        const payProgressWrap = document.getElementById("payProgressWrap");
        const payProgressBar = document.getElementById("payProgressBar");
        const payProgressText = document.getElementById("payProgressText");
        const btnSubmitPayment = document.getElementById("btnSubmitPayment");
        let paySubmitting = false;
        function todayLocalISO() {
            const d = new Date();
            const off = d.getTimezoneOffset() * 60000;
            return new Date(d.getTime() - off).toISOString().slice(0, 10);
        }
        payDate.max = todayLocalISO();
        function updateRouteNotice() {
            const cls = payClass.value;
            const m = FEE_BREAKDOWN_MATRIX[cls];
            if (!m) { payRouteNotice.classList.add("d-none"); return; }
            const isPrimary = m.accountType === "Primary";
            payRouteNotice.className = "bill-account-alert border mb-2 " +
                (isPrimary ? "bg-primary-subtle text-primary-emphasis border-primary-subtle" : "bg-warning-subtle text-warning-emphasis border-warning-subtle");
            render(payRouteNotice, `
                <div class="small">
                    <strong>Pay into the ${isPrimary ? "Primary" : "College"} Account:</strong>
                    Access Bank - Tulip Spring School (<strong>${BANK_ACCOUNTS[m.accountType]}</strong>)
                </div>`);
        }
        payClass.addEventListener("change", () => {
            const m = FEE_BREAKDOWN_MATRIX[payClass.value];
            highlightBankAccount(m ? m.accountType : null, m ? payClass.value : null);
            updateRouteNotice();
        });
        // ---- Term / Student Type / fee check on the payment form ----
        const payFor = document.getElementById("payFor");
        const payTerm = document.getElementById("payTerm");
        const payStudentType = document.getElementById("payStudentType");
        const payTypeWrap = document.getElementById("payTypeWrap");
        const payFeeHint = document.getElementById("payFeeHint");
        // New Entry vs Returning only matters in 1st Term, so the box hides for 2nd and 3rd Term.
        function updateTermUI() {
            const hide = payTerm.value === "2nd Term" || payTerm.value === "3rd Term";
            payTypeWrap.classList.toggle("d-none", hide);
        }
        function expectedFee() {
            if (payFor.value !== "fees") return null;
            const cls = payClass.value, term = payTerm.value;
            if (!FEE_BREAKDOWN_MATRIX[cls] || !term) return null;
            const e = effectiveFees(cls, term);
            if (term === "1st Term") {
                if (!payStudentType.value) return null;
                return payStudentType.value === "New Entry" ? e.newTotal1st : e.returningSubtotal1st;
            }
            return e.term23Total;
        }
        function updateFeeHint() {
            if (payFor.value !== "fees") return;
            const fee = expectedFee();
            if (fee === null) { payFeeHint.className = "alert py-2 small mb-2 d-none"; return; }
            const first = payTerm.value === "1st Term", paid = Number(payAmount.value);
            const hintParts = [html`Fee for ${payTerm.value}${first ? " (" + payStudentType.value + ")" : ""}, session ${activeSession || ""}: <strong>₦${fee.toLocaleString()}</strong>`];
            let cls = "alert-light border";
            if (Number.isFinite(paid) && paid > 0) {
                if (paid < fee) { cls = "alert-warning"; hintParts.push(html`<br>You are paying <strong>₦${(fee - paid).toLocaleString()}</strong> less than the full fee. The school will record the balance.`); }
                else if (paid === fee) { cls = "alert-success"; hintParts.push(html`<br>This matches the full fee.`); }
                else { hintParts.push(html`<br>This is more than the listed fee. Please double-check the amount.`); }
            }
            payFeeHint.className = "alert py-2 small mb-2 " + cls;
            payFeeHint.replaceChildren(...hintParts);
        }
        payTerm.addEventListener("change", () => { updateTermUI(); updateFeeHint(); });
        payStudentType.addEventListener("change", updateFeeHint);
        payClass.addEventListener("change", updateFeeHint);
        payAmount.addEventListener("input", updateFeeHint);
        payPassport.addEventListener("change", () => {
            const f = payPassport.files[0];
            if (f && f.type.startsWith("image/")) {
                payPassportPreview.src = URL.createObjectURL(f);
                payPassportPreview.classList.remove("d-none");
            } else {
                payPassportPreview.classList.add("d-none");
            }
        });
        function showPayAlert(kind, msg) {
            payAlert.className = `alert alert-${kind} py-2 small`;
            payAlert.textContent = msg;
        }
        function clearPayAlert() { payAlert.className = "alert d-none py-2 small"; payAlert.textContent = ""; }
        function setPayProgress(pct, text) {
            payProgressWrap.classList.remove("d-none");
            payProgressBar.style.width = `${Math.max(0, Math.min(100, pct))}%`;
            payProgressText.textContent = text;
        }
        async function loadBitmap(file) {
            if ("createImageBitmap" in window) {
                try { return await createImageBitmap(file, { imageOrientation: "from-image" }); } catch (e) { /* fall through */ }
            }
            return await new Promise((resolve, reject) => {
                const url = URL.createObjectURL(file);
                const img = new Image();
                img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
                img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("decode")); };
                img.src = url;
            });
        }
        const RECEIPT_STEPS = [[1600, 0.8], [1400, 0.72], [1200, 0.65], [1000, 0.6], [800, 0.55], [640, 0.5]];
        const PASSPORT_STEPS = [[480, 0.8], [400, 0.7], [320, 0.6]];
        async function shrinkToDataUrl(file, steps, maxChars) {
            const bmp = await loadBitmap(file);
            try {
                for (const [maxDim, quality] of steps) {
                    const scale = Math.min(1, maxDim / Math.max(bmp.width, bmp.height));
                    const canvas = document.createElement("canvas");
                    canvas.width = Math.max(1, Math.round(bmp.width * scale));
                    canvas.height = Math.max(1, Math.round(bmp.height * scale));
                    const ctx = canvas.getContext("2d");
                    ctx.fillStyle = "#ffffff";
                    ctx.fillRect(0, 0, canvas.width, canvas.height);
                    ctx.drawImage(bmp, 0, 0, canvas.width, canvas.height);
                    const url = canvas.toDataURL("image/jpeg", quality);
                    if (url.length <= maxChars) return url;
                }
            } finally {
                if (bmp.close) bmp.close();
            }
            return null;
        }
        async function prepareImage(file, steps, maxChars, label) {
            if (!file.type.startsWith("image/")) throw new Error(`${label} must be a photo or screenshot (JPG or PNG).`);
            let data;
            try {
                data = await shrinkToDataUrl(file, steps, maxChars);
            } catch (e) {
                throw new Error(`We could not read the ${label.toLowerCase()}. Please choose a JPG or PNG image.`);
            }
            if (!data) throw new Error(`The ${label.toLowerCase()} is too large even after shrinking (limit 1 MB).`);
            return data;
        }
        async function sha256Hex(text) {
            try {
                const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
                return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, "0")).join("");
            } catch (e) { return null; }
        }
        function friendlyPayError(err) {
            const code = err && err.code ? err.code : "";
            // Locally generated validation errors are mapped to fixed, safe copy —
            // their original message is never shown or logged.
            const localMessage = String((err && err.message) || "");
            if (/JPG or PNG|must be a photo/i.test(localMessage)) return "Please choose a JPG or PNG image for the passport and receipt.";
            if (/too large/i.test(localMessage)) return "One of your images is too large even after shrinking. Please choose a smaller file.";
            if (code === "permission-denied") return "We could not save your submission. Please sign out, sign in again and retry.";
            if (code === "resource-exhausted") return "The school system is busy right now. Please try again later.";
            if (code === "invalid-argument") return "Your files are too large to save. Please use smaller images (limit 1 MB each).";
            if (code === "unavailable" || code === "deadline-exceeded") return "Your network dropped. Please try again on a better connection.";
            return "Something went wrong and nothing was submitted. Please try again.";
        }
        formPayment.addEventListener("submit", async (e) => {
            e.preventDefault();
            if (paySubmitting) return;
            paySubmitting = true;
            btnSubmitPayment.disabled = true;
            clearPayAlert();
            const resetPayButton = () => {
                paySubmitting = false;
                btnSubmitPayment.disabled = false;
                setButtonIcon(btnSubmitPayment, "bi bi-cloud-arrow-up", "Submit for Verification");
            };
            const failPay = (message) => { showPayAlert("danger", message); resetPayButton(); };
            const user = auth.currentUser;
            if (!user || user.uid === PRIMARY_ADMIN_UID) {
                failPay("Please sign in with your parent account to submit a payment.");
                return;
            }
            const childName = payChildName.value.trim().replace(/\s+/g, " ");
            const cls = payClass.value;
            const matrix = FEE_BREAKDOWN_MATRIX[cls];
            const amountPaid = Number(payAmount.value);
            const paymentDate = payDate.value;
            const bankReference = payReference.value.trim();
            const passportFile = payPassport.files[0];
            const receiptFile = payReceipt.files[0];
            const chargeId = payFor.value !== "fees" ? payFor.value : null;
            const term = chargeId ? null : payTerm.value;
            const studentType = chargeId ? null : (term === "1st Term" ? payStudentType.value : "Not applicable");
            if (childName.length < 3) return failPay("Please enter your child's full name.");
            if (!matrix) return failPay("Please select your child's class level.");
            if (!chargeId && !["1st Term", "2nd Term", "3rd Term"].includes(term)) return failPay("Please select the term you are paying for.");
            if (!chargeId && (!["Returning Student", "New Entry", "Not applicable"].includes(studentType) || (term === "1st Term" && !studentType))) return failPay("Please choose Returning Student or New Entry.");
            if (!Number.isFinite(amountPaid) || amountPaid <= 0 || amountPaid > 100000000) return failPay("Please enter the amount you paid.");
            if (!paymentDate || paymentDate > todayLocalISO()) return failPay("Please choose the date you made the payment (not a future date).");
            if (bankReference.length < 3) return failPay("Please enter the bank reference or the depositor's name.");
            if (!passportFile) return failPay("Please add your child's passport photograph.");
            if (!receiptFile) return failPay("Please add your payment receipt.");
            setBusyLabel(btnSubmitPayment, true, "Submitting...");
            try {
                setPayProgress(10, "Preparing passport photo...");
                const passportData = await prepareImage(payPassport.files[0], PASSPORT_STEPS, PASSPORT_MAX_CHARS, "Passport photo");
                setPayProgress(35, "Preparing receipt...");
                const receiptData = await prepareImage(receiptFile, RECEIPT_STEPS, RECEIPT_MAX_CHARS, "Receipt");
                const receiptHash = await sha256Hex(receiptData);
                setPayProgress(60, "Saving your submission...");
                const payRef = doc(collection(db, "payments"));
                const batch = writeBatch(db);
                batch.set(payRef, {
                    userId: user.uid,
                    parentName: user.displayName || user.email.split("@")[0],
                    parentEmail: user.email,
                    childName: childName,
                    classInterest: cls,
                    accountType: matrix.accountType,
                    expectedAmount: chargeId ? (chargeRemaining(chargeId) !== null ? chargeRemaining(chargeId) : amountPaid) : (expectedFee() !== null ? expectedFee() : amountPaid),
                    ...(chargeId ? { chargeId: chargeId } : { term: term, studentType: studentType, feeSnapshot: feeSnapshotFor(cls) }),
                    amountPaid: amountPaid,
                    paymentDate: paymentDate,
                    bankReference: bankReference,
                    session: activeSession,
                    receiptHash: receiptHash,
                    status: "pending",
                    createdAt: serverTimestamp()
                });
                batch.set(doc(db, "payments", payRef.id, "files", "passport"), { data: passportData, contentType: "image/jpeg" });
                batch.set(doc(db, "payments", payRef.id, "files", "receipt"), { data: receiptData, contentType: "image/jpeg" });
                const commitPromise = batch.commit();
                const slow = new Promise(resolve => setTimeout(() => resolve("slow"), 45000));
                if ((await Promise.race([commitPromise, slow])) === "slow") {
                    showPayAlert("warning", "Your network is slow. Please keep this page open. Your payment will appear in the ledger below once processed.");
                    setPayProgress(85, "Waiting for network...");
                }
                await commitPromise;
                setPayProgress(100, "Done!");
                formPayment.reset();
                payClass.value = "";
                updatePayForOptions(); onPayForChange();
                payPassportPreview.classList.add("d-none");
                updateRouteNotice();
                showPayAlert("success", "Submitted! The bursary will verify your payment. You can follow the status in the ledger below.");
                setTimeout(() => payProgressWrap.classList.add("d-none"), 2500);
            } catch (err) {
                console.warn("Payment submission failed", err && err.code ? err.code : "");
                payProgressWrap.classList.add("d-none");
                showPayAlert("danger", friendlyPayError(err));
            } finally {
                resetPayButton();
            }
        });
        // Helpers
        function clearAlerts() {
            authAlert.classList.add("d-none");
            authSuccessAlert.classList.add("d-none");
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
    

        // =====================================================================
        // Optional charges · enquiries · additional charges in the ledger · contact hours
        // =====================================================================
        const ITEM_CATS = ["One Set of Uniform", "Extra Uniforms", "Sportswear", "Extracurricular Activities", "Transport/Bus Services", "Creche", "After-School Care", "Other Optional Charges"];
        const BILL_LABEL = { term: "Per term", month: "Per month", item: "Per item", session: "Per session", once: "One-off" };
        const ENQ_LABEL = { pending_review: "Pending admin review", under_review: "Under review", approved: "Approved", rejected: "Rejected", awaiting_payment: "Awaiting payment", payment_submitted: "Payment submitted", payment_verified: "Payment verified", completed: "Completed" };
        let catalogItems = [], myEnquiries = [], chargesList = [], latestPayments = [], ocSelected = {}, ocBusy = false, optionalUnsubs = [], chargesLoaded = false;
        const fmtN = n => "₦" + Number(n || 0).toLocaleString();
        const hashStr = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = ((h << 5) + h + s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
        function portalToast(msg) {
            const d = document.createElement("div");
            d.className = "alert alert-primary shadow position-fixed"; d.style.cssText = "top:76px;right:16px;z-index:2000;max-width:340px";
            d.textContent = msg; document.body.appendChild(d); setTimeout(() => d.remove(), 6000);
        }
        function stopOptional() { optionalUnsubs.forEach(u => u()); optionalUnsubs = []; chargesLoaded = false; }
        function listenOptional(uid) {
            stopOptional();
            optionalUnsubs.push(onSnapshot(query(collection(db, "catalogItems"), where("enabled", "==", true)), (snap) => {
                catalogItems = snap.docs.map(d => ({ id: d.id, ...d.data() })); renderCatalog();
            }, (err) => { console.warn("Catalog load failed", err && err.code ? err.code : ""); render(document.getElementById("catalogArea"), `<div class="small text-muted">Optional charges are not available right now.</div>`); }));
            optionalUnsubs.push(onSnapshot(query(collection(db, "itemEnquiries"), where("userId", "==", uid)), (snap) => {
                myEnquiries = snap.docs.map(d => ({ id: d.id, ...d.data() })); renderMyEnquiries();
            }, (err) => console.warn("Enquiry sync failed", err && err.code ? err.code : "")));
            optionalUnsubs.push(onSnapshot(query(collection(db, "additionalCharges"), where("userId", "==", uid)), (snap) => {
                if (chargesLoaded) snap.docChanges().forEach(ch => { if (ch.type !== "removed" && !ch.doc.metadata.hasPendingWrites) portalToast(ch.type === "added" ? "The school has sent you a confirmed charge. See it in your ledger below." : "One of your additional charges was updated."); });
                chargesLoaded = true;
                chargesList = snap.docs.map(d => ({ id: d.id, ...d.data() })); renderCharges(); updatePayForOptions();
            }, (err) => console.warn("Charge sync failed", err && err.code ? err.code : "")));
        }
        function itemRow(i) {
            const price = typeof i.price === "number" ? (i.priceMax ? `${fmtN(i.price)} – ${fmtN(i.priceMax)}` : fmtN(i.price)) : null, tags = [];
            if (BILL_LABEL[i.billing]) tags.push(BILL_LABEL[i.billing]);
            if (i.locationDependent) tags.push("Dependent on location");
            if (i.needsConfirmation || price === null) tags.push("Subject to administrative confirmation");
            const sel = ocSelected[i.id];
            const row = html`<div class="oc-item d-flex align-items-center gap-2 py-2 border-bottom"><input class="form-check-input mt-0 oc-check" type="checkbox" data-id="${i.id}" id="oc_${i.id}">
                <label class="flex-fill" for="oc_${i.id}"><span class="fw-semibold">${i.name}</span><span class="d-block small text-muted">${tags.join(" · ")}</span></label>
                ${i.billing === "item" ? html`<input type="number" min="1" max="20" value="${sel || 1}" class="form-control form-control-sm oc-qty" style="width:68px" data-id="${i.id}" aria-label="Quantity">` : null}
                <span class="fw-bold text-nowrap">${price || "—"}</span></div>`;
            row.querySelector(".oc-check").checked = !!sel;
            return row;
        }
        function renderCatalog() {
            const area = document.getElementById("catalogArea");
            if (!catalogItems.length) { render(area, `<div class="small text-muted">No optional items are listed yet.</div>`); return; }
            area.replaceChildren(...ITEM_CATS.map(cat => {
                const items = catalogItems.filter(i => i.category === cat).sort((a, b) => a.name.localeCompare(b.name));
                if (!items.length) return null;
                const rowFrag = document.createDocumentFragment();
                items.forEach(i => rowFrag.appendChild(itemRow(i)));
                return html`<div class="oc-cat mb-3"><div class="fw-bold mb-1">${cat}</div>${rowFrag}</div>`;
            }).filter(Boolean));
            updateOcSummary();
        }
        function updateOcSummary() {
            const ids = Object.keys(ocSelected).filter(id => catalogItems.some(i => i.id === id)); let est = 0, tbc = 0;
            ids.forEach(id => { const it = catalogItems.find(i => i.id === id); if (typeof it.price === "number") est += it.price * ocSelected[id]; else tbc++; });
            const summary = document.getElementById("ocSummary");
            if (!ids.length) { summary.textContent = "No items selected."; return; }
            render(summary, `${ids.length} item${ids.length > 1 ? "s" : ""} selected. Estimated from listed prices: <strong>${fmtN(est)}</strong>${tbc ? " (+ " + tbc + " to be confirmed)" : ""}. The school confirms the final amount.`);
        }
        function showOcAlert(kind, msg) { const a = document.getElementById("ocAlert"); a.className = `alert alert-${kind} py-2 small`; a.textContent = msg; }
        function renderMyEnquiries() {
            const el = document.getElementById("myItemEnquiries");
            const rows = myEnquiries.slice().sort((a, b) => ((b.createdAt && b.createdAt.toMillis && b.createdAt.toMillis()) || Infinity) - ((a.createdAt && a.createdAt.toMillis && a.createdAt.toMillis()) || Infinity));
            const frag = document.createDocumentFragment();
            if (rows.length) frag.appendChild(html`<div class="fw-bold small mb-2">My enquiries</div>`);
            rows.forEach(e => {
                const pillClass = ["completed", "payment_verified"].includes(e.status) ? "done" : (["pending_review", "under_review", "awaiting_payment"].includes(e.status) ? "wait" : "");
                const itemText = (e.items || []).map(i => i.name + " × " + i.qty).join(", ");
                frag.appendChild(html`<div class="border rounded p-2 mb-2 small"><div class="d-flex justify-content-between gap-2"><span>${e.createdAt && e.createdAt.toDate ? e.createdAt.toDate().toLocaleDateString() : ""} · ${e.childName} · ${itemText}</span><span class="chg-pill ${pillClass}">${(ENQ_LABEL[e.status] || e.status).toUpperCase()}</span></div>
                ${e.adminRemarks ? html`<div class="text-muted mt-1">School: “${e.adminRemarks}”</div>` : null}</div>`);
            });
            el.replaceChildren(frag);
        }
        async function submitItemEnquiry(ev) {
            ev.preventDefault();
            if (ocBusy) return;
            const user = auth.currentUser;
            if (!user || user.uid === PRIMARY_ADMIN_UID) return;
            ocBusy = true;
            const btn = document.getElementById("btnItemEnquiry");
            btn.disabled = true;
            const failOc = (msg) => { showOcAlert("danger", msg); ocBusy = false; btn.disabled = false; };
            const child = document.getElementById("ocChild").value.trim().replace(/\s+/g, " "), cls = document.getElementById("ocClass").value, term = document.getElementById("ocTerm").value, notes = document.getElementById("ocNotes").value.trim();
            const items = Object.entries(ocSelected).map(([id, qty]) => { const it = catalogItems.find(x => x.id === id);
                return it ? { itemId: id, name: it.name, category: it.category, qty: Math.max(1, Math.min(20, Number(qty) || 1)), unitPrice: typeof it.price === "number" ? it.price : null, billing: it.billing || "unspecified" } : null; }).filter(Boolean);
            if (!items.length) return failOc("Please tick at least one item.");
            if (child.length < 3) return failOc("Please enter your child's full name.");
            if (!FEE_BREAKDOWN_MATRIX[cls]) return failOc("Please select your child's class.");
            if (!activeSession) return failOc("The school session is not set yet. Please try again shortly.");
            const est = items.reduce((a, i) => a + (i.unitPrice || 0) * i.qty, 0);
            const key = [child.toLowerCase(), cls, term, activeSession, new Date().toISOString().slice(0, 10), ...items.map(i => i.itemId + ":" + i.qty).sort()].join("|");
            const id = `${user.uid}_${hashStr(key)}`;
            if (myEnquiries.some(e => e.id === id)) {
                showOcAlert("warning", "You have already sent this same enquiry today. You can follow it under My enquiries.");
                ocBusy = false; btn.disabled = false; return;
            }
            setBusyLabel(btn, true, "Sending...");
            try {
                await setDoc(doc(db, "itemEnquiries", id), { userId: user.uid, parentName: user.displayName || user.email.split("@")[0], parentEmail: user.email, childName: child, classInterest: cls,
                    session: activeSession, term, items, estimatedTotal: est, notes, status: "pending_review", createdAt: serverTimestamp() });
                ocSelected = {}; document.getElementById("ocNotes").value = ""; renderCatalog();
                showOcAlert("success", "Enquiry received. Status: PENDING ADMIN REVIEW. The school will confirm the amount and send it to your ledger.");
            } catch (err) {
                console.warn("Item enquiry failed", err && err.code ? err.code : "");
                showOcAlert("danger", "Your enquiry could not be sent. Please try again, or contact the school if it keeps happening.");
            } finally { ocBusy = false; btn.disabled = false; btn.textContent = "Send Enquiry"; }
        }
        function chargeStatus(c) {
            if (c.status === "completed" || Number(c.remainingAmount) <= 0) return ["PAID IN FULL", "done"];
            if (latestPayments.some(p => p.chargeId === c.id && p.status === "pending")) return ["PAYMENT SUBMITTED", ""];
            if (c.status === "payment_verified") return ["PAYMENT VERIFIED · BALANCE REMAINS", ""];
            return ["AWAITING PAYMENT", "wait"];
        }
        function renderCharges() {
            const area = document.getElementById("chargesArea");
            const rows = chargesList.filter(c => c.status !== "cancelled").sort((a, b) => ((b.approvedAt && b.approvedAt.toMillis && b.approvedAt.toMillis()) || 0) - ((a.approvedAt && a.approvedAt.toMillis && a.approvedAt.toMillis()) || 0));
            if (!rows.length) { area.replaceChildren(); return; }
            const frag = html`<div class="fw-bold mb-2 mt-1"><i class="bi bi-receipt me-1"></i>ADDITIONAL FEES &amp; ACTIVITY CHARGES</div>`;
            rows.forEach(c => {
                const [lbl, cls] = chargeStatus(c);
                const itemFrag = document.createDocumentFragment();
                (c.items || []).forEach(i => itemFrag.appendChild(html`<div class="d-flex justify-content-between small"><span>${i.name} × ${i.qty}</span><span>${fmtN(i.lineTotal)}</span></div>`));
                frag.appendChild(html`<div class="chg-card"><div class="d-flex justify-content-between align-items-start flex-wrap gap-2 mb-2"><span class="chg-pill ${cls}">${lbl}</span><span class="small text-muted">${c.childName} · ${c.classInterest || ""} · ${c.term || ""} · ${c.session || ""}</span></div>
                    ${itemFrag}
                    <div class="d-flex justify-content-between small mt-1"><span>Confirmed amount</span><strong>${fmtN(c.confirmedAmount)}</strong></div>
                    ${Number(c.additionalBalance) > 0 ? html`<div class="d-flex justify-content-between small"><span>Additional balance</span><strong>${fmtN(c.additionalBalance)}</strong></div>` : null}
                    <div class="small text-muted mt-2">Total payable</div><div class="chg-amt">${fmtN(c.totalPayable)}</div>
                    <div class="small text-muted">Paid so far ${fmtN(c.paidAmount)} · Remaining <strong>${fmtN(c.remainingAmount)}</strong></div>
                    ${c.adminRemarks ? html`<div class="mt-2 small"><span class="fw-bold">Message from Administration:</span> <span class="fst-italic">“${c.adminRemarks}”</span></div>` : null}
                    <div class="small text-muted mt-2">Approved: ${c.approvedAt && c.approvedAt.toDate ? c.approvedAt.toDate().toLocaleString() : "N/A"}</div>
                    ${Number(c.remainingAmount) > 0 ? html`<button class="btn btn-sm btn-primary mt-2" data-pay="${c.id}">Pay this charge</button>` : null}</div>`);
            });
            area.replaceChildren(frag);
        }
        // "Paying for" choice on the existing payment form (reuses the same upload + verification workflow)
        function updatePayForOptions() {
            const cur = payFor.value;
            const options = html`<option value="fees">School fees (term bill)</option>`;
            chargesList.filter(c => ["awaiting_payment", "payment_verified"].includes(c.status) && Number(c.remainingAmount) > 0).forEach(c => {
                options.appendChild(html`<option value="${c.id}">Additional charge: ${(c.items || []).map(i => i.name).join(", ").slice(0, 60)} (${fmtN(c.remainingAmount)})</option>`);
            });
            payFor.replaceChildren(options);
            payFor.value = [...payFor.options].some(o => o.value === cur) ? cur : "fees";
        }
        function chargeRemaining(id) { const c = chargesList.find(x => x.id === id); return c ? Number(c.remainingAmount) : null; }
        function onPayForChange() {
            const ch = chargesList.find(c => c.id === payFor.value), row = document.getElementById("payTermRow");
            if (ch) {
                row.classList.add("d-none");
                payFeeHint.className = "alert py-2 small mb-2 alert-light border";
                render(payFeeHint, `Paying for: <strong>${(ch.items || []).map(i => i.name).join(", ")}</strong>. Remaining: <strong>${fmtN(ch.remainingAmount)}</strong>`);
                payChildName.value = ch.childName; if ([...payClass.options].some(o => o.value === ch.classInterest)) payClass.value = ch.classInterest;
                payAmount.value = ch.remainingAmount; updateRouteNotice();
            } else { row.classList.remove("d-none"); updateTermUI(); updateFeeHint(); }
        }
        payFor.addEventListener("change", onPayForChange);
        document.getElementById("chargesArea").addEventListener("click", ev => {
            const b = ev.target.closest("[data-pay]"); if (!b) return;
            payFor.value = b.dataset.pay; onPayForChange(); formPayment.scrollIntoView({ behavior: "smooth", block: "start" });
        });
        // Enquiry form wiring
        const ocClassSelect = document.getElementById("ocClass");
        if (payClass.options.length > 1) {
            ocClassSelect.replaceChildren(...Array.from(payClass.options).map(o => o.cloneNode(true)));
        } else {
            const ocOptions = html`<option value="" selected disabled>-- Select class --</option>`;
            Object.keys(FEE_BREAKDOWN_MATRIX).forEach(k => ocOptions.appendChild(html`<option value="${k}">${k}</option>`));
            ocClassSelect.replaceChildren(ocOptions);
        }
        document.getElementById("formItemEnquiry").addEventListener("submit", submitItemEnquiry);
        document.getElementById("catalogArea").addEventListener("change", ev => {
            const c = ev.target.closest(".oc-check"), q = ev.target.closest(".oc-qty");
            if (c) { if (c.checked) { const qi = document.querySelector(`.oc-qty[data-id="${c.dataset.id}"]`); ocSelected[c.dataset.id] = qi ? Math.max(1, Math.min(20, Number(qi.value) || 1)) : 1; } else delete ocSelected[c.dataset.id]; }
            if (q && ocSelected[q.dataset.id]) ocSelected[q.dataset.id] = Math.max(1, Math.min(20, Number(q.value) || 1));
            updateOcSummary();
        });
        // Contact buttons: open 7:00 AM - 5:00 PM Africa/Lagos time (not the parent's device clock)
        const CONTACTS = [["+234 708 296 1167", "2347082961167"], ["+234 803 959 3307", "2348039593307"], ["+234 702 686 2713", "2347026862713"]];
        function lagosOpen() { const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Lagos", hour: "numeric", hourCycle: "h23" }).format(new Date())); return h >= 7 && h < 17; }
        function renderContacts() {
            const open = lagosOpen();
            document.getElementById("contactMsg").textContent = open ? "Our enquiry lines are open now (7:00 AM – 5:00 PM WAT)." : "Enquiry contacts are available from 7:00 AM to 5:00 PM WAT (Africa/Lagos). Please come back during those hours.";
            const contactFrag = document.createDocumentFragment();
            CONTACTS.forEach(([n, w]) => contactFrag.appendChild(open
                ? html`<div class="d-flex flex-wrap align-items-center justify-content-between gap-2 py-1"><span class="fw-semibold">${n}</span><span class="d-flex gap-2"><a class="btn btn-sm btn-outline-success" href="tel:+${w}">Call</a><a class="btn btn-sm btn-success" href="https://wa.me/${w}" target="_blank" rel="noopener noreferrer">WhatsApp</a></span></div>`
                : html`<div class="d-flex flex-wrap align-items-center justify-content-between gap-2 py-1"><span class="fw-semibold">${n}</span><span class="d-flex gap-2"><button class="btn btn-sm btn-outline-secondary" disabled>Call</button><button class="btn btn-sm btn-secondary" disabled>WhatsApp</button></span></div>`));
            document.getElementById("contactList").replaceChildren(contactFrag);
        }
        renderContacts(); setInterval(renderContacts, 30000);
  })();
