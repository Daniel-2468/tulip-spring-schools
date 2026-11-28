/* ==========================================================
   Tulip Spring Schools | Home Page
   Script: script1.js  (blocks run in the same order as before)
   Needs the Firebase compat SDK scripts loaded first (see index.html head)
   ========================================================== */

/* ---- Firebase initialization (one app, one Firestore, one Auth shared by the whole page) ---- */
    (function () {
      'use strict';

      const firebaseConfig = {
        apiKey: "AIzaSyAi_YiOBj0KJmguH0LY3aeazUNvaR7y_zY",
        authDomain: "tulip-spring.firebaseapp.com",
        projectId: "tulip-spring",
        storageBucket: "tulip-spring.firebasestorage.app",
        messagingSenderId: "593548439553",
        appId: "1:593548439553:web:8eefb9084511b482a5d000"
      };

      const firebase = window.firebase;
      if (!firebase) {
        console.error('Firebase SDK could not be loaded.');
        return;
      }

      if (!firebase.apps.length) {
        firebase.initializeApp(firebaseConfig);
      }

      window.firebaseApp = firebase.app();
      window.db = firebase.firestore();
      window.auth = firebase.auth();
    })();

/* ---- Master script: mobile menu, hero, sliders and page interactions ---- */
    document.addEventListener('DOMContentLoaded', function() {
      
      // ==========================================
      // 1. MOBILE MENU TOGGLE
      // ==========================================
      const hamburger = document.getElementById('hamburger');
      const navLinks  = document.getElementById('navLinks');

      if (hamburger && navLinks) {
        hamburger.addEventListener('click', function(e) {
          e.stopPropagation();
          hamburger.classList.toggle('open');
          navLinks.classList.toggle('open');
        });

        navLinks.querySelectorAll('a').forEach(function(link) {
          link.addEventListener('click', function() {
            hamburger.classList.remove('open');
            navLinks.classList.remove('open');
          });
        });

        document.addEventListener('click', function(e) {
          if (!navLinks.contains(e.target) && !hamburger.contains(e.target)) {
            hamburger.classList.remove('open');
            navLinks.classList.remove('open');
          }
        });
      }

      // ==========================================
      // 1b. NAV ACTIVE STATE (persistent gold underline + hover gold text)
      //     Eligible: Home, About, Academics, Uniform, Campus Tour,
      //     Admissions, Contact. Discover, Fees&Portal and Apply Now are
      //     deliberately excluded by the .nav-link hook + hash-only filter.
      // ==========================================
      const navTargetLinks = Array.from(document.querySelectorAll('.nav-links .nav-link'))
        .filter(function(link) {
          const href = link.getAttribute('href') || '';
          return href.charAt(0) === '#' &&
                 !link.classList.contains('nav-excluded') &&
                 !link.classList.contains('nav-cta');
        });
      const navSectionIds = navTargetLinks
        .map(function(link) { return (link.getAttribute('href') || '').slice(1); })
        .filter(Boolean);
      const navSections = navSectionIds
        .map(function(id) { return document.getElementById(id); })
        .filter(Boolean);

      function setActiveNavById(id) {
        if (!id) return;
        navTargetLinks.forEach(function(link) {
          const href = (link.getAttribute('href') || '').replace('#', '');
          const isActive = href === id;
          link.classList.toggle('active', isActive);
          if (isActive) {
            link.setAttribute('aria-current', 'true');
          } else {
            link.removeAttribute('aria-current');
          }
        });
      }

      // Globally available for inline HTML handlers and other scripts.
      window.setActiveNavById = setActiveNavById;

      navTargetLinks.forEach(function(link) {
        link.addEventListener('click', function() {
          const id = (link.getAttribute('href') || '').replace('#', '');
          if (id) setActiveNavById(id);
        });
      });

      if (navSections.length && 'IntersectionObserver' in window) {
        const visibleSections = new Map();
        const navObserver = new IntersectionObserver(function(entries) {
          entries.forEach(function(entry) {
            if (entry.isIntersecting) {
              visibleSections.set(entry.target.id, entry.intersectionRatio);
            } else {
              visibleSections.delete(entry.target.id);
            }
          });

          let bestId = '';
          let bestRatio = -1;
          visibleSections.forEach(function(ratio, id) {
            if (ratio > bestRatio) {
              bestRatio = ratio;
              bestId = id;
            }
          });

          if (bestId) {
            setActiveNavById(bestId);
          } else {
            // Fallback: pick the section closest above viewport top
            let fallbackId = navSectionIds[0] || 'home';
            let minDistance = Infinity;
            navSections.forEach(function(section) {
              const rect = section.getBoundingClientRect();
              const distance = Math.abs(rect.top);
              if (rect.top <= 120 && distance < minDistance) {
                minDistance = distance;
                fallbackId = section.id;
              }
            });
            setActiveNavById(fallbackId);
          }
        }, {
          root: null,
          rootMargin: '-20% 0px -65% 0px',
          threshold: [0, 0.1, 0.25, 0.5, 0.75]
        });

        navSections.forEach(function(section) { navObserver.observe(section); });
      }

      // Ensure default active state on load
      setActiveNavById('home');

      // ==========================================
      // 2. NAVBAR SCROLL, BACK-TO-TOP, & SMART SOCIAL BAR
      // ==========================================
      const navbar         = document.getElementById('navbar');
      const backToTop      = document.getElementById('backToTop');
      const socialFloatBar = document.getElementById('socialFloatBar');

      /* Smart Social Bar: desktop / tablet reading-zone gate.
         Mobile CSS removes the bar entirely, so the early return skips all
         layout reads and class writes below 768px. Navbar and back-to-top
         scroll behaviour above remain active at every viewport width. */
      function updateSocialBarVisibility(scrollY) {
        if (!socialFloatBar) return;

        if (window.innerWidth < 768) {
          // Drop any stale desktop state so it cannot flash back on after a
          // resize from desktop to mobile.
          if (socialFloatBar.classList.contains('visible')) {
            socialFloatBar.classList.remove('visible');
          }
          return;
        }

        const windowHeight   = window.innerHeight;
        const documentHeight = document.body.scrollHeight;

        if (scrollY > 300 && (scrollY + windowHeight) < (documentHeight - 150)) {
          socialFloatBar.classList.add('visible');
        } else {
          socialFloatBar.classList.remove('visible');
        }
      }

      window.addEventListener('scroll', function() {
        const scrollY = window.scrollY;
        
        if (navbar) {
          if (scrollY > 40) navbar.classList.add('scrolled');
          else navbar.classList.remove('scrolled');
        }

        if (backToTop) {
          if (scrollY > 400) backToTop.classList.add('visible');
          else backToTop.classList.remove('visible');
        }

        // Smart Social Bar (desktop reading zone only)
        updateSocialBarVisibility(scrollY);
      });

      // Re-evaluate on resize / orientation change so crossing the 768px
      // breakpoint restores the correct visibility state without a scroll.
      window.addEventListener('resize', function() {
        updateSocialBarVisibility(window.scrollY);
      });

      // Restore correct state on load for deep links and restored scroll.
      updateSocialBarVisibility(window.scrollY);

      if (backToTop) {
        backToTop.addEventListener('click', function() {
          window.scrollTo({ top: 0, behavior: 'smooth' });
        });
      }

      // ==========================================
      // 3. HERO SLIDESHOW + ZOOM RESTART ON SCROLL BACK
      // ==========================================
      const heroSection = document.querySelector('.hero');
      const textSlides  = document.querySelectorAll('#textSlides .slide');
      const bgSlides    = document.querySelectorAll('#bgSlider .hero-slide');
      const dots        = document.querySelectorAll('#sliderDots .dot');
      const prevBtn     = document.getElementById('prevBtn');
      const nextBtn     = document.getElementById('nextBtn');

      let currentIndex = 0;
      let slideTimer   = null;
      const SLIDE_DURATION = 6000;

      /* Canonical desktop geometry for the pill indicators. The responsive
         < 768px sizing lives in css/css1.css so these inline values stay the
         single source of truth for the active/inactive states. */
      const DOT_ACTIVE_STYLE =
        'width: 24px; height: 8px; border-radius: 4px; background: #f59e0b; transition: all 0.3s ease; background-color: #f59e0b;';
      const DOT_INACTIVE_STYLE =
        'width: 8px; height: 8px; border-radius: 50%; background: rgba(255, 255, 255, 0.45); cursor: pointer; transition: all 0.3s ease; background-color: rgba(255, 255, 255, 0.45);';

      function syncDotIndicators(index) {
        dots.forEach(function(dot, i) {
          const isActive = (i === index);
          dot.classList.toggle('active', isActive);
          dot.style.cssText = isActive ? DOT_ACTIVE_STYLE : DOT_INACTIVE_STYLE;
          if (isActive) {
            dot.setAttribute('aria-current', 'true');
          } else {
            dot.removeAttribute('aria-current');
          }
        });
      }

      function goToSlide(index) {
        if (textSlides.length === 0 || bgSlides.length === 0) return;

        if (index >= textSlides.length) index = 0;
        if (index < 0) index = textSlides.length - 1;

        // Text slides
        textSlides.forEach(function(slide, i) {
          slide.classList.remove('active', 'exit');
          if (i === currentIndex && i !== index) {
            slide.classList.add('exit');
          }
        });

        // Background slides
        bgSlides.forEach(function(bg) {
          bg.classList.remove('active');
        });
        if (bgSlides[index]) {
          bgSlides[index].classList.add('active');
        }

        // Dots — class, inline geometry and ARIA stay in sync with the slide index
        syncDotIndicators(index);

        // Activate text after short delay
        setTimeout(function() {
          textSlides.forEach(function(s) { s.classList.remove('exit'); });
          if (textSlides[index]) textSlides[index].classList.add('active');
        }, 80);

        currentIndex = index;
      }

      function nextSlide() { goToSlide(currentIndex + 1); }
      function prevSlide() { goToSlide(currentIndex - 1); }

      function startSlider() {
        stopSlider();
        if (textSlides.length > 1) {
          slideTimer = setInterval(nextSlide, SLIDE_DURATION);
        }
      }

      function stopSlider() {
        if (slideTimer) {
          clearInterval(slideTimer);
          slideTimer = null;
        }
      }

      // Force restart of Ken Burns zoom animation
      function restartKenBurns() {
        if (!bgSlides[currentIndex]) return;
        
        const activeBg = bgSlides[currentIndex];
        // Remove active → force browser to forget the finished animation
        activeBg.classList.remove('active');
        
        // Tiny delay then re-add → animation starts fresh from 0
        setTimeout(function() {
          activeBg.classList.add('active');
        }, 30);
      }

      // Arrow & Dot controls
      if (nextBtn) {
        nextBtn.addEventListener('click', function() {
          stopSlider(); nextSlide(); startSlider();
        });
      }
      if (prevBtn) {
        prevBtn.addEventListener('click', function() {
          stopSlider(); prevSlide(); startSlider();
        });
      }
      dots.forEach(function(dot) {
        dot.addEventListener('click', function() {
          stopSlider();
          const targetIndex = parseInt(dot.getAttribute('data-index'), 10);
          if (!isNaN(targetIndex)) goToSlide(targetIndex);
          startSlider();
        });

        // Keyboard parity for the tappable pill indicators.
        dot.addEventListener('keydown', function(e) {
          if (e.key !== 'Enter' && e.key !== ' ') return;
          e.preventDefault();
          dot.click();
        });
      });

      // Apply the Slide 1 pill state immediately and keep the controls
      // reachable from HTML attributes / external scripts.
      syncDotIndicators(currentIndex);
      window.goToSlide = goToSlide;
      window.nextSlide = nextSlide;
      window.prevSlide = prevSlide;
      window.syncCarouselIndicators = syncDotIndicators;

      // SMART HERO OBSERVER
      if (heroSection && 'IntersectionObserver' in window) {
        const heroObserver = new IntersectionObserver(function(entries) {
          entries.forEach(function(entry) {
            if (entry.isIntersecting) {
              // Hero is back in view → reset to Slide 1 + restart zoom + resume autoplay
              goToSlide(0);
              restartKenBurns();   // ← This is the key fix for the zoom
              startSlider();
            } else {
              // Hero left the screen → pause and quietly reset to Slide 1
              stopSlider();
              goToSlide(0);
            }
          });
        }, {
          threshold: 0.15
        });

        heroObserver.observe(heroSection);
      } else {
        // Fallback
        startSlider();
      }

      // ==========================================
      // reCAPTCHA v3 HELPER (invisible / zero friction)
      // Resolves a token silently. If the library is blocked, offline or slow,
      // an empty token is returned so legitimate enquiries are never held up.
      // ==========================================
      const RECAPTCHA_SITE_KEY = '6LcU0zMuAAAAAJoxXyVZ5e5kNWQi3y99oARzkba8';

      function getRecaptchaToken(action) {
        return new Promise(function (resolve) {
          const recaptcha = window.grecaptcha;
          if (!recaptcha || typeof recaptcha.ready !== 'function' ||
              typeof recaptcha.execute !== 'function') {
            resolve('');
            return;
          }

          let finished = false;
          const timer = setTimeout(function () { finish(''); }, 8000);

          function finish(token) {
            if (finished) return;
            finished = true;
            clearTimeout(timer);
            resolve(token || '');
          }

          try {
            recaptcha.ready(function () {
              try {
                const result = recaptcha.execute(RECAPTCHA_SITE_KEY, { action: action });
                if (result && typeof result.then === 'function') {
                  result.then(finish).catch(function () { finish(''); });
                } else {
                  finish('');
                }
              } catch (err) {
                finish('');
              }
            });
          } catch (err) {
            finish('');
          }
        });
      }

      // ==========================================
      // 4. ADMISSIONS ENQUIRY FORM → WHATSAPP
      //    One handler: live input cleaning, validation, submit.
      // ==========================================
      const WHATSAPP_NUMBER = '2347026862713'; // school WhatsApp (same as floating button)
      const enquiryForm = document.getElementById('enquiryForm');

      /* helpers start */
      function cleanName(v) {
        // letters (incl. accented), spaces, dot, apostrophe, hyphen
        return v.replace(/[^\p{L}\s.'\u2019\-]/gu, '');
      }
      function cleanPhone(v) {
        const plus = v.startsWith('+');
        const digits = v.replace(/\D/g, '');
        return plus ? '+' + digits : digits;
      }
      // Returns normalized phone (e.g. +2348012345678) or '' if invalid
      function normalizePhone(v) {
        const p = cleanPhone(v);
        let m;
        if ((m = p.match(/^(?:\+?234)(\d{10})$/))) return '+234' + m[1];
        if ((m = p.match(/^0(\d{10})$/)))           return '+234' + m[1];
        if (/^\+\d{8,15}$/.test(p) && !/^\+234/.test(p)) return p; // other countries
        return '';
      }
      function isValidEmail(v) {
        return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v);
      }
      /* helpers end */

      if (enquiryForm) {
        const nameInput  = document.getElementById('parentName');
        const phoneInput = document.getElementById('phoneNumber');
        const emailInput = document.getElementById('parentEmail');
        const classInput = document.getElementById('classInterest');
        const msgInput   = document.getElementById('parentMsg');
        const trapInput  = document.getElementById('website');
        const submitBtn  = document.getElementById('enquirySubmit');
        const statusBox  = document.getElementById('formStatus');

        function setError(input, message) {
          const box = document.getElementById(input.id + 'Error');
          if (box) box.textContent = message || '';
          input.classList.toggle('is-invalid', !!message);
          if (message) input.setAttribute('aria-invalid', 'true');
          else input.removeAttribute('aria-invalid');
        }

        function setStatus(type, text, linkUrl, linkText) {
          statusBox.className = 'form-status ' + type;
          statusBox.textContent = text;
          if (linkUrl) {
            statusBox.appendChild(document.createTextNode(' '));
            const a = document.createElement('a');
            a.href = linkUrl;
            a.target = '_blank';
            a.rel = 'noopener noreferrer';
            a.textContent = linkText;
            statusBox.appendChild(a);
          }
        }

        // Live cleaning as the parent types
        nameInput.addEventListener('input', function () {
          this.value = cleanName(this.value);
          if (this.value.trim()) setError(this, '');
        });
        phoneInput.addEventListener('input', function () {
          this.value = cleanPhone(this.value);
          if (this.value) setError(this, '');
        });
        emailInput.addEventListener('input', function () { setError(this, ''); });
        classInput.addEventListener('change', function () { setError(this, ''); });

        function validateAll() {
          let firstBad = null;
          function fail(input, msg) { setError(input, msg); if (!firstBad) firstBad = input; }

          if (nameInput.value.trim().length < 2) fail(nameInput, 'Please enter the parent/guardian name.');
          else setError(nameInput, '');

          if (!normalizePhone(phoneInput.value)) fail(phoneInput, 'Enter a valid phone number, e.g. 08012345678 or +2348012345678.');
          else setError(phoneInput, '');

          const email = emailInput.value.trim();
          if (email && !isValidEmail(email)) fail(emailInput, 'Enter a valid email like name@email.com, or leave it empty.');
          else setError(emailInput, '');

          if (!classInput.value) fail(classInput, 'Please choose a class level.');
          else setError(classInput, '');

          if (firstBad) firstBad.focus();
          return !firstBad;
        }

        const submitLabelHtml = submitBtn.innerHTML;

        enquiryForm.addEventListener('submit', function (e) {
          e.preventDefault();
          if (submitBtn.disabled) return;
          statusBox.textContent = '';
          statusBox.className = 'form-status';

          // Bots fill the hidden field. Pretend success, send nothing.
          if (trapInput && trapInput.value) return;

          if (!validateAll()) return;

          const name  = nameInput.value.trim();
          const phone = normalizePhone(phoneInput.value);
          const email = emailInput.value.trim() || 'Not provided';
          const cls   = classInput.value;
          const msg   = msgInput.value.trim() || 'No additional message.';

          // Data saved to Firestore (empty string when a field was left blank)
          const enquiryData = {
            parentName: name,
            phone: phone,
            email: emailInput.value.trim(),
            classInterest: cls,
            message: msgInput.value.trim()
          };

          const messageText =
            '*TULIP SPRING SCHOOLS ENQUIRY*\n\n' +
            '*Parent Name:* ' + name + '\n' +
            '*Phone:* ' + phone + '\n' +
            '*Email:* ' + email + '\n' +
            '*Class of Interest:* ' + cls + '\n' +
            '*Message:* ' + msg;

          const waUrl = 'https://wa.me/' + WHATSAPP_NUMBER + '?text=' + encodeURIComponent(messageText);

          // Immediate loading state — set before any asynchronous verification.
          submitBtn.disabled = true;
          submitBtn.textContent = 'Submitting...';

          // Open WhatsApp inside the original click gesture so pop-up blockers
          // cannot interrupt the parent. No reCAPTCHA UI is ever displayed.
          let win = null;
          try { win = window.open(waUrl, '_blank'); } catch (err) { win = null; }
          if (win) {
            setStatus('success', 'Thank you! Please tap Send in WhatsApp to complete your enquiry.');
            enquiryForm.reset();
          } else {
            // Popup blocked: keep what they typed and give a direct link
            setStatus('error', 'Your browser blocked WhatsApp from opening.', waUrl, 'Tap here to continue on WhatsApp');
          }

          // Silent reCAPTCHA v3 check, then save the enquiry with its token.
          getRecaptchaToken('submit_enquiry')
            .then(function (token) {
              if (typeof window.saveEnquiry !== 'function') return;
              const verifiedEnquiryData = Object.assign({}, enquiryData, {
                recaptchaToken: token,
                recaptchaAction: 'submit_enquiry'
              });
              const savePromise = window.saveEnquiry(verifiedEnquiryData);
              if (savePromise && typeof savePromise.catch === 'function') {
                savePromise.catch(function (err) {
                  console.error('Enquiry could not be saved:', err);
                });
              }
            })
            .catch(function (err) {
              // Verification problems stay in the console, never in the parent's UI.
              console.warn('Enquiry verification was skipped:', err);
            })
            .then(function () {
              submitBtn.disabled = false;
              submitBtn.innerHTML = submitLabelHtml;
            });
        });
      }

    });

/* ---- Footer: copyright year updates itself ---- */
    (function () {
      var y = document.getElementById('copyrightYear');
      if (!y) return;
      var saved = '';
      try { saved = localStorage.getItem('ts_copyright_year') || ''; } catch (e) {}
      y.textContent = /^\d{4}$/.test(saved) ? saved : new Date().getFullYear();
    })();

/* ---- Virtual tour video: autoplay, sound toggle, fullscreen ---- */
    document.addEventListener('DOMContentLoaded', function () {
      var video  = document.getElementById('tourVideo');
      var muteBtn = document.getElementById('audioToggleBtn');
      var icon   = document.getElementById('audioIcon');
      var label  = document.getElementById('audioText');
      var fsBtn  = document.getElementById('fullscreenBtn');
      if (!video) return;

      video.muted = true;            // browsers only allow autoplay when muted
      var inView = false;            // is the tour section on screen?
      var autoplayBlocked = false;   // phone battery-saver etc.

      function inFullscreen() {
        return document.fullscreenElement === video ||
               document.webkitFullscreenElement === video ||
               video.webkitDisplayingFullscreen === true;   // iPhone native player
      }

      function tryPlay() {
        var p = video.play();
        if (p && typeof p.catch === 'function') {
          p.catch(function () {
            // Autoplay was blocked: show normal controls so the visitor can tap play
            autoplayBlocked = true;
            video.setAttribute('controls', '');
          });
        }
      }

      // On screen -> play. Scrolled away -> pause and go back to 0:00.
      function applyVisibility() {
        if (inFullscreen()) return;
        if (inView) {
          tryPlay();
        } else {
          video.pause();
          try { video.currentTime = 0; } catch (e) {}
        }
      }

      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (entries) {
          inView = entries[entries.length - 1].isIntersecting;
          applyVisibility();
        }, { threshold: 0.4 }).observe(video);
      } else {
        inView = true;
        applyVisibility();
      }

      /* ---------- Sound button (stays in sync with the native volume control) ---------- */
      function isMuted() { return video.muted || video.volume === 0; }

      function syncButton() {
        var muted = isMuted();
        icon.textContent  = muted ? '\uD83D\uDD07' : '\uD83D\uDD0A';
        label.textContent = muted ? 'Unmute' : 'Mute';
        muteBtn.setAttribute('aria-label', muted ? 'Unmute video' : 'Mute video');
      }

      muteBtn.addEventListener('click', function () {
        if (isMuted()) {
          video.muted = false;
          if (video.volume === 0) video.volume = 1;
        } else {
          video.muted = true;
        }
        if (video.paused) tryPlay();
      });
      video.addEventListener('volumechange', syncButton);
      syncButton();

      /* ---------- Fullscreen: native controls appear only while fullscreen ---------- */
      function enterFullscreen() {
        var req = video.requestFullscreen || video.webkitRequestFullscreen;
        if (req) {
          var r = req.call(video);
          if (r && typeof r.catch === 'function') r.catch(function () {});
        } else if (video.webkitEnterFullscreen) {
          video.webkitEnterFullscreen();   // iPhone: opens the native player
        }
      }

      var fsSupported = !!(video.requestFullscreen || video.webkitRequestFullscreen || video.webkitEnterFullscreen);
      if (!fsSupported) fsBtn.hidden = true;
      fsBtn.addEventListener('click', enterFullscreen);

      function onFullscreenChange() {
        if (inFullscreen()) {
          video.setAttribute('controls', '');
        } else {
          if (!autoplayBlocked) video.removeAttribute('controls');
          applyVisibility();   // resume if still on screen
        }
        syncButton();
      }
      document.addEventListener('fullscreenchange', onFullscreenChange);
      document.addEventListener('webkitfullscreenchange', onFullscreenChange);
      video.addEventListener('webkitbeginfullscreen', onFullscreenChange);
      video.addEventListener('webkitendfullscreen', onFullscreenChange);

      video.addEventListener('error', function () {
        console.error('Tour video failed to load. Check that video/skl1.mp4 is uploaded and is H.264 (MP4).');
      });
    });

/* ---- Firebase features: saveEnquiry() used by the enquiry form ---- */
    (function () {
      'use strict';

      // Public API used by the enquiry form after reCAPTCHA verification.
      window.saveEnquiry = function (d) {
        if (!window.db) {
          return Promise.reject(new Error('Firestore is not available.'));
        }

        return window.db.collection('enquiries').add({
          parentName: d.parentName,
          phone: d.phone,
          email: d.email,
          classInterest: d.classInterest,
          message: d.message,
          status: 'new',
          createdAt: window.firebase.firestore.FieldValue.serverTimestamp()
        });
      };
    })();

/* ---- Live academic session sync ---- */
    (function () {
      'use strict';

      function startSessionSync() {
        if (!window.db) {
          console.warn('Using default academic session fallback: Firestore is not available.');
          return;
        }

        // Non-blocking real-time reader for the active session
        window.db.collection('settings').doc('global').onSnapshot(function (docSnap) {
          const data = docSnap.exists ? docSnap.data() : null;

          if (data) {
            // Footer year: admin-set 4-digit year, otherwise the current year
            const yearSetting = data.copyrightYear || 'auto';
            const footerYear = /^\d{4}$/.test(yearSetting) ? yearSetting : String(new Date().getFullYear());
            const yearEl = document.getElementById('copyrightYear');
            if (yearEl) yearEl.textContent = footerYear;
            try { localStorage.setItem('ts_copyright_year', yearSetting); } catch (e) { /* ignore */ }
          }

          if (data && data.activeSession) {
            document.querySelectorAll('[data-academic-session]').forEach(function (el) {
              el.textContent = data.activeSession;
            });
          }
        }, function (err) {
          console.warn('Using default academic session fallback:', err);
        });
      }

      if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', startSessionSync, { once: true });
      } else {
        startSessionSync();
      }
    })();
