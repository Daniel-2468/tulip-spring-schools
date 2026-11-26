/* Extracted from index.html — embedded application logic. */

document.addEventListener('DOMContentLoaded', function() {
      
      // ==========================================
      // 1. MOBILE MENU TOGGLE
      // ==========================================
      const hamburger = document.getElementById('hamburger');
      const navLinks  = document.getElementById('navLinks');

      if (hamburger && navLinks) {
        hamburger.addEventListener('click', function(e) {
          e.stopPropagation();
          const isOpen = !navLinks.classList.contains('open');
          hamburger.classList.toggle('open', isOpen);
          navLinks.classList.toggle('open', isOpen);
          hamburger.setAttribute('aria-expanded', String(isOpen));
        });

        navLinks.querySelectorAll('a').forEach(function(link) {
          link.addEventListener('click', function() {
            hamburger.classList.remove('open');
            navLinks.classList.remove('open');
            hamburger.setAttribute('aria-expanded', 'false');
          });
        });

        document.addEventListener('click', function(e) {
          if (!navLinks.contains(e.target) && !hamburger.contains(e.target)) {
            hamburger.classList.remove('open');
            navLinks.classList.remove('open');
            hamburger.setAttribute('aria-expanded', 'false');
          }
        });
      }

      // ==========================================
      // 2. NAVBAR SCROLL, BACK-TO-TOP, & SMART SOCIAL BAR
      // ==========================================
      const navbar         = document.getElementById('navbar');
      const backToTop      = document.getElementById('backToTop');
      const socialFloatBar = document.getElementById('socialFloatBar');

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

        // Smart Social Bar (Reading Zone only)
        if (socialFloatBar) {
          const windowHeight   = window.innerHeight;
          const documentHeight = document.body.scrollHeight;
          
          if (scrollY > 300 && (scrollY + windowHeight) < (documentHeight - 150)) {
            socialFloatBar.classList.add('visible');
          } else {
            socialFloatBar.classList.remove('visible');
          }
        }
      });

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
      const dots        = document.querySelectorAll('.dot');
      const prevBtn     = document.getElementById('prevBtn');
      const nextBtn     = document.getElementById('nextBtn');

      let currentIndex = 0;
      let slideTimer   = null;
      const SLIDE_DURATION = 6000;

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

        // Dots
        dots.forEach(function(dot, i) {
          dot.classList.remove('active');
          dot.setAttribute('aria-current', i === index ? 'true' : 'false');
        });
        if (dots[index]) {
          dots[index].classList.add('active');
        }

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
        function activateDot() {
          stopSlider();
          const targetIndex = parseInt(dot.getAttribute('data-index'), 10);
          if (!isNaN(targetIndex)) goToSlide(targetIndex);
          startSlider();
        }
        dot.addEventListener('click', activateDot);
        dot.addEventListener('keydown', function(e) {
          if (e.key === 'Enter' || e.key === ' ' || e.key === 'Spacebar') {
            e.preventDefault();
            activateDot();
          }
        });
      });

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
      function getRecaptchaToken(action) {
        return new Promise(function (resolve) {
          var settled = false;
          function finish(token) {
            if (settled) return;
            settled = true;
            resolve(token || '');
          }
          try {
            if (!window.grecaptcha || typeof window.grecaptcha.ready !== 'function' || typeof window.grecaptcha.execute !== 'function') {
              finish('');
              return;
            }
            var timeoutId = setTimeout(function () {
              console.warn('reCAPTCHA timed out; continuing without token.');
              finish('');
            }, 4000);
            window.grecaptcha.ready(function () {
              window.grecaptcha.execute('6LcU0zMuAAAAAJoxXyVZ5e5kNWQi3y99oARzkba8', { action: action })
                .then(function (token) {
                  clearTimeout(timeoutId);
                  finish(token);
                })
                .catch(function (err) {
                  clearTimeout(timeoutId);
                  console.warn('reCAPTCHA execute failed; continuing without token.', err);
                  finish('');
                });
            });
          } catch (err) {
            console.warn('reCAPTCHA unavailable; continuing without token.', err);
            finish('');
          }
        });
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

        // One submission at a time: disable immediately, re-enable only once the
        // asynchronous save has settled (success OR failure).
        let enquirySubmitting = false;
        function setEnquiryBusy(busy) {
          enquirySubmitting = busy;
          submitBtn.disabled = busy;
          submitBtn.replaceChildren();
          if (busy) {
            const spinner = document.createElement('span');
            spinner.className = 'spinner-border spinner-border-sm me-2';
            spinner.setAttribute('role', 'status');
            spinner.setAttribute('aria-hidden', 'true');
            submitBtn.appendChild(spinner);
            submitBtn.appendChild(document.createTextNode('Sending...'));
          } else {
            submitBtn.appendChild(document.createTextNode('Submit Admission Enquiry \u2192'));
          }
        }

        enquiryForm.addEventListener('submit', async function (e) {
          e.preventDefault();
          if (enquirySubmitting) return;
          setEnquiryBusy(true);
          statusBox.textContent = '';
          statusBox.className = 'form-status';

          try {
            // Bots fill the hidden field. Pretend success, send nothing.
            if (trapInput && trapInput.value) return;

            if (!validateAll()) return;

            const recaptchaToken = await getRecaptchaToken('submit_enquiry');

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

            const win = window.open(waUrl, '_blank');
            if (win) {
              // Break the opener link to prevent tab-nabbing while keeping the
              // popup handle so the form can be reset as before.
              try { win.opener = null; } catch (e) { /* cross-origin window */ }
              enquiryForm.reset();
            } else {
              // Popup blocked: keep what they typed and give a direct link
              setStatus('error', 'Your browser blocked WhatsApp from opening.', waUrl, 'Tap here to continue on WhatsApp');
            }

            // Save a copy in the school's database (never blocks or breaks WhatsApp).
            // Only a sanitized status code is logged; no payload or personal data.
            if (typeof window.saveEnquiry === 'function') {
              try {
                await window.saveEnquiry(enquiryData);
              } catch (err) {
                console.warn('Enquiry save failed', err && err.code ? err.code : '');
              }
            }
          } finally {
            setEnquiryBusy(false);
          }
        });
      }

    });

(function () {
      var y = document.getElementById('copyrightYear');
      if (!y) return;
      var saved = '';
      try { saved = localStorage.getItem('ts_copyright_year') || ''; } catch (e) {}
      y.textContent = /^\d{4}$/.test(saved) ? saved : new Date().getFullYear();
    })();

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
        console.warn('Tour video failed to load. Check that skl1.mp4 is uploaded in the video folder and is H.264 (MP4).');
      });
    });

  (async function () {
    const { initializeApp } = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-app.js");
    const { getFirestore, collection, addDoc, serverTimestamp } = await import("https://www.gstatic.com/firebasejs/11.10.0/firebase-firestore.js");
    
    

    const firebaseConfig = {
      apiKey: "AIzaSyAi_YiOBj0KJmguH0LY3aeazUNvaR7y_zY",
      authDomain: "tulip-spring.firebaseapp.com",
      projectId: "tulip-spring",
      storageBucket: "tulip-spring.firebasestorage.app",
      messagingSenderId: "593548439553",
      appId: "1:593548439553:web:8eefb9084511b482a5d000"
    };

    const db = getFirestore(initializeApp(firebaseConfig));

    window.saveEnquiry = function (d) {
      return addDoc(collection(db, "enquiries"), {
        parentName: d.parentName,
        phone: d.phone,
        email: d.email,
        classInterest: d.classInterest,
        message: d.message,
        status: "new",
        createdAt: serverTimestamp()
      });
    };
  })();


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

      // Non-blocking real-time reader for the active session
      onSnapshot(doc(db, "settings", "global"), (docSnap) => {
          if (docSnap.exists()) {
              // Footer year: admin-set 4-digit year, otherwise the current year
              const yearSetting = docSnap.data().copyrightYear || "auto";
              const footerYear = /^\d{4}$/.test(yearSetting) ? yearSetting : String(new Date().getFullYear());
              const yearEl = document.getElementById('copyrightYear');
              if (yearEl) yearEl.textContent = footerYear;
              try { localStorage.setItem('ts_copyright_year', yearSetting); } catch (e) { /* ignore */ }
          }
          if (docSnap.exists() && docSnap.data().activeSession) {
              const activeSession = docSnap.data().activeSession;
              document.querySelectorAll('[data-academic-session]').forEach(el => {
                  el.textContent = activeSession;
              });
          }
      }, (err) => {
          // Keep the fallback session; log only a sanitized status code.
          console.warn("Using default academic session fallback", err && err.code ? err.code : "");
      });
  })();


(function () {
      var hero = document.querySelector('.hero');
      var next = document.getElementById('nextBtn');
      var prev = document.getElementById('prevBtn');
      if (!hero || !next || !prev) return;
      var startX = 0, startY = 0, tracking = false;

      hero.addEventListener('touchstart', function (e) {
        if (e.touches.length !== 1) { tracking = false; return; }
        startX = e.touches[0].clientX;
        startY = e.touches[0].clientY;
        tracking = true;
      }, { passive: true });

      hero.addEventListener('touchend', function (e) {
        if (!tracking) return;
        tracking = false;
        var dx = e.changedTouches[0].clientX - startX;
        var dy = e.changedTouches[0].clientY - startY;
        // Only count clear, mostly-horizontal swipes so normal page scrolling is never hijacked
        if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) {
          (dx < 0 ? next : prev).click();
        }
      }, { passive: true });
    })();

(function () {
      var navLinks = document.getElementById('navLinks');
      var links = Array.prototype.slice.call(document.querySelectorAll('.nav-links a.nav-target'));
      if (!links.length) return;

      function setActive(link) {
        links.forEach(function (l) {
          var active = (l === link);
          l.classList.toggle('is-active', active);
          if (active) l.setAttribute('aria-current', 'page');
          else l.removeAttribute('aria-current');
        });
      }

      var defaultLink = links.filter(function (l) { return l.classList.contains('is-active'); })[0] || links[0];
      setActive(defaultLink);

      links.forEach(function (link) {
        // Selection on click/tap — hrefs and smooth scrolling are untouched
        link.addEventListener('click', function () { setActive(link); });

        // Hover override: only the opted-in links suppress the resting marker
        link.addEventListener('mouseenter', function () {
          if (navLinks) navLinks.classList.add('nav-hover-focus');
        });
        link.addEventListener('mouseleave', function (e) {
          var next = e.relatedTarget;
          if (next && next.closest && next.closest('a.nav-target')) return;
          if (navLinks) navLinks.classList.remove('nav-hover-focus');
        });
        link.addEventListener('focus', function () {
          try {
            if (link.matches(':focus-visible') && navLinks) navLinks.classList.add('nav-hover-focus');
          } catch (e) { /* older browser: hover CSS fallback still applies */ }
        });
        link.addEventListener('blur', function () {
          if (navLinks) navLinks.classList.remove('nav-hover-focus');
        });
      });

      if (navLinks) {
        navLinks.addEventListener('mouseleave', function () { navLinks.classList.remove('nav-hover-focus'); });
        navLinks.addEventListener('focusout', function (e) {
          if (!navLinks.contains(e.relatedTarget)) navLinks.classList.remove('nav-hover-focus');
        });
      }

      // Keep the marker in sync with the section in view
      var pairs = links.map(function (link) {
        var href = link.getAttribute('href') || '';
        if (href.charAt(0) !== '#' || href.length < 2) return null;
        var section = document.getElementById(href.substring(1));
        return section ? { link: link, section: section } : null;
      }).filter(Boolean);

      if (pairs.length && typeof Node !== 'undefined') {
        pairs.sort(function (a, b) {
          return (a.section.compareDocumentPosition(b.section) & Node.DOCUMENT_POSITION_FOLLOWING) ? -1 : 1;
        });

        var ticking = false;
        function syncFromScroll() {
          ticking = false;
          var trigger = 140; // just below the fixed navbar
          var current = null;
          for (var i = 0; i < pairs.length; i++) {
            if (pairs[i].section.getBoundingClientRect().top <= trigger) current = pairs[i].link;
          }
          setActive(current || defaultLink);
        }
        window.addEventListener('scroll', function () {
          if (!ticking) { ticking = true; window.requestAnimationFrame(syncFromScroll); }
        }, { passive: true });
        window.addEventListener('resize', syncFromScroll, { passive: true });
        syncFromScroll();
      }
    })();
