/* Extracted from discover.html — embedded application logic. */

document.addEventListener('DOMContentLoaded', function() {

      // ==========================================
      // 1. MOBILE MENU
      // ==========================================
      const hamburger = document.querySelector('.hamburger');
      const navLinks  = document.querySelector('.nav-links');

      if (hamburger && navLinks) {
        const closeMenu = function () {
          navLinks.classList.remove('open');
          hamburger.classList.remove('open');
          hamburger.setAttribute('aria-expanded', 'false');
        };
        hamburger.setAttribute('aria-expanded', 'false');

        hamburger.addEventListener('click', function (e) {
          e.stopPropagation();
          const isOpen = navLinks.classList.toggle('open');
          hamburger.classList.toggle('open', isOpen);
          hamburger.setAttribute('aria-expanded', String(isOpen));
        });

        navLinks.querySelectorAll('a').forEach(function (link) {
          link.addEventListener('click', closeMenu);
        });

        document.addEventListener('click', function (e) {
          if (!navLinks.contains(e.target) && !hamburger.contains(e.target)) closeMenu();
        });

        window.addEventListener('resize', function () {
          if (window.innerWidth > 900) closeMenu();
        });
      }

      // ==========================================
      // 2. 3D COVERFLOW + SMART RESET + LIGHTBOX
      // ==========================================
      const track        = document.getElementById('coverflowTrack');
      const allItems     = Array.from(document.querySelectorAll('.cover-item'));
      const filterBtns   = document.querySelectorAll('.filter-btn');
      const prevBtn      = document.getElementById('coverPrev');
      const nextBtn      = document.getElementById('coverNext');
      const gallerySection = document.getElementById('gallerySection');

      // Lightbox
      const lightbox      = document.getElementById('lightbox');
      const lightboxImg   = document.getElementById('lightboxImg');
      const lightboxClose = document.getElementById('lightboxClose');
      const lightboxPrev  = document.getElementById('lightboxPrev');
      const lightboxNext  = document.getElementById('lightboxNext');

      let currentIndex = 0;
      let filteredItems = [...allItems];
      let lightboxIndex = 0;

      // ===== Core Coverflow Positioning =====
      function updateCoverflow() {
        filteredItems.forEach((item, i) => {
          item.removeAttribute('data-pos');
          
          const diff = i - currentIndex;

          if (diff === 0) {
            item.setAttribute('data-pos', '0');
          } else if (diff === -1 || diff === 1 || diff === -2 || diff === 2) {
            item.setAttribute('data-pos', diff.toString());
          } else {
            item.setAttribute('data-pos', 'hide');
          }
        });
      }

      function goTo(index) {
        if (filteredItems.length === 0) return;
        currentIndex = (index + filteredItems.length) % filteredItems.length;
        updateCoverflow();
      }

      // ===== Filter Tabs =====
      filterBtns.forEach(btn => {
        btn.addEventListener('click', () => {
          filterBtns.forEach(b => b.classList.remove('active'));
          btn.classList.add('active');

          const filter = btn.getAttribute('data-filter');

          allItems.forEach(item => item.style.display = 'none');

          filteredItems = allItems.filter(item => {
            const match = filter === 'all' || item.getAttribute('data-category') === filter;
            if (match) item.style.display = 'block';
            return match;
          });

          currentIndex = 0; // Always start at first image of the filter
          updateCoverflow();
        });
      });

      // ===== Arrow Navigation =====
      if (prevBtn) prevBtn.addEventListener('click', () => goTo(currentIndex - 1));
      if (nextBtn) nextBtn.addEventListener('click', () => goTo(currentIndex + 1));

      // ===== Click Behavior =====
      allItems.forEach(item => {
        item.addEventListener('click', () => {
          const idx = filteredItems.indexOf(item);
          if (idx === -1) return;

          if (idx === currentIndex) {
            // Center image clicked → open lightbox
            openLightbox(idx);
          } else {
            // Side image clicked → bring to center
            goTo(idx);
          }
        });
      });

      // ===== LIGHTBOX =====
      // Only image URLs are ever assigned to the lightbox source. This keeps a
      // manipulated data attribute or query string from becoming a script URL.
      function safeImageUrl(value) {
        const v = String(value || "");
        if (/^(?:https?:\/\/|\/|\.\/|\.\.\/|images\/|[\w.-]+\.(?:png|jpe?g|gif|webp))/i.test(v)) return v;
        return "";
      }
      function lightboxSource(item) {
        const thumb = item && item.querySelector('img');
        return safeImageUrl(item && item.getAttribute('data-full')) || safeImageUrl(thumb && thumb.src) || "";
      }
      function openLightbox(index) {
        lightboxIndex = index;
        const item = filteredItems[lightboxIndex];
        const fullSrc = lightboxSource(item);
        if (fullSrc) lightboxImg.src = fullSrc;
        lightbox.classList.add('open');
        document.body.style.overflow = 'hidden';
      }

      function closeLightbox() {
        lightbox.classList.remove('open');
        document.body.style.overflow = '';
      }

      function lightboxNav(dir) {
        lightboxIndex = (lightboxIndex + dir + filteredItems.length) % filteredItems.length;
        const item = filteredItems[lightboxIndex];
        const src = lightboxSource(item);
        if (src) lightboxImg.src = src;
        goTo(lightboxIndex); // keep coverflow in sync
      }

      if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
      if (lightboxPrev)  lightboxPrev.addEventListener('click', () => lightboxNav(-1));
      if (lightboxNext)  lightboxNext.addEventListener('click', () => lightboxNav(1));

      lightbox.addEventListener('click', e => {
        if (e.target === lightbox) closeLightbox();
      });

      document.addEventListener('keydown', e => {
        if (!lightbox.classList.contains('open')) return;
        if (e.key === 'Escape') closeLightbox();
        if (e.key === 'ArrowLeft') lightboxNav(-1);
        if (e.key === 'ArrowRight') lightboxNav(1);
      });

      // ===== SMART RESET WHEN SCROLLED OUT OF VIEW =====
      if (gallerySection && 'IntersectionObserver' in window) {
        const galleryObserver = new IntersectionObserver((entries) => {
          entries.forEach(entry => {
            if (!entry.isIntersecting) {
              // Gallery left the screen → Reset to default
              // 1. Activate "All Photos" tab
              filterBtns.forEach(b => b.classList.remove('active'));
              const allBtn = document.querySelector('.filter-btn[data-filter="all"]');
              if (allBtn) allBtn.classList.add('active');

              // 2. Show all items again
              allItems.forEach(item => item.style.display = 'block');
              filteredItems = [...allItems];

              // 3. Go back to first image (the flagship default)
              currentIndex = 0;
              updateCoverflow();
            }
          });
        }, { threshold: 0.15 });

        galleryObserver.observe(gallerySection);
      }

      // Initialize
      updateCoverflow();


      // ==========================================
      // 3. SPORTS VIDEO CONTROLLER
      // ==========================================
      const sportsVideo     = document.getElementById('sportsVideo');
      const sportsAudioBtn  = document.getElementById('sportsAudioBtn');
      const sportsAudioIcon = document.getElementById('sportsAudioIcon');
      const sportsAudioText = document.getElementById('sportsAudioText');

      if (sportsVideo) {
        sportsVideo.muted = true;

        function updateAudioBtn() {
          if (sportsVideo.muted) {
            if (sportsAudioIcon) sportsAudioIcon.textContent = '🔇';
            if (sportsAudioText) sportsAudioText.textContent = 'Unmute';
          } else {
            if (sportsAudioIcon) sportsAudioIcon.textContent = '🔊';
            if (sportsAudioText) sportsAudioText.textContent = 'Mute';
          }
        }

        if (sportsAudioBtn) {
          sportsAudioBtn.addEventListener('click', e => {
            e.preventDefault();
            sportsVideo.muted = !sportsVideo.muted;
            updateAudioBtn();
          });
        }

        sportsVideo.addEventListener('volumechange', updateAudioBtn);

        if ('IntersectionObserver' in window) {
          const vidObserver = new IntersectionObserver(entries => {
            entries.forEach(entry => {
              if (entry.isIntersecting) {
                sportsVideo.currentTime = 0;
                sportsVideo.play().catch(() => {});
              } else {
                sportsVideo.pause();
                sportsVideo.currentTime = 0;
              }
            });
          }, { threshold: 0.25 });

          vidObserver.observe(sportsVideo);
        }
      }

    });


        // ==========================================
    // MINI-HERO CAMPUS SLIDESHOW
    // (Autoplay + Dots + Swipe + Scroll Reset)
    // ==========================================
    const miniHero   = document.getElementById('miniHero');
    const miniSlides = document.querySelectorAll('#miniSlider .mini-slide');
    const miniDots   = document.querySelectorAll('#miniDots .mini-dot');

    let miniIndex = 0;
    let miniTimer = null;
    const MINI_DURATION = 5000;

    function goToMiniSlide(index) {
      if (miniSlides.length === 0) return;

      if (index >= miniSlides.length) index = 0;
      if (index < 0) index = miniSlides.length - 1;

      miniSlides.forEach(s => s.classList.remove('active'));
      miniDots.forEach(d => d.classList.remove('active'));

      miniSlides[index].classList.add('active');
      if (miniDots[index]) miniDots[index].classList.add('active');

      miniIndex = index;
    }

    function nextMiniSlide() {
      goToMiniSlide(miniIndex + 1);
    }

    function startMiniSlider() {
      stopMiniSlider();
      if (miniSlides.length > 1) {
        miniTimer = setInterval(nextMiniSlide, MINI_DURATION);
      }
    }

    function stopMiniSlider() {
      if (miniTimer) {
        clearInterval(miniTimer);
        miniTimer = null;
      }
    }

    // Dot clicks
    miniDots.forEach(dot => {
      dot.addEventListener('click', () => {
        stopMiniSlider();
        const idx = parseInt(dot.getAttribute('data-index'), 10);
        goToMiniSlide(idx);
        startMiniSlider();
      });
    });

    // ===== MOBILE SWIPE SUPPORT =====
    let touchStartX = 0;
    let touchEndX = 0;

    if (miniHero) {
      miniHero.addEventListener('touchstart', (e) => {
        touchStartX = e.changedTouches[0].screenX;
      }, { passive: true });

      miniHero.addEventListener('touchend', (e) => {
        touchEndX = e.changedTouches[0].screenX;
        handleMiniSwipe();
      }, { passive: true });
    }

    function handleMiniSwipe() {
      const swipeDistance = touchEndX - touchStartX;
      const minSwipe = 50; // minimum pixels to count as a swipe

      if (Math.abs(swipeDistance) < minSwipe) return;

      stopMiniSlider();

      if (swipeDistance < 0) {
        // Swiped left → next slide
        nextMiniSlide();
      } else {
        // Swiped right → previous slide
        goToMiniSlide(miniIndex - 1);
      }

      startMiniSlider();
    }

    // ===== SMART SCROLL RESET =====
    if (miniHero && 'IntersectionObserver' in window) {
      const miniObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            // Banner is visible → resume from current (or restart)
            startMiniSlider();
          } else {
            // Banner left the screen → pause + quietly reset to first image
            stopMiniSlider();
            goToMiniSlide(0);
          }
        });
      }, { threshold: 0.2 });

      miniObserver.observe(miniHero);
    } else {
      // Fallback
      startMiniSlider();
    }

    // Filter Gallery Logic
    const filterButtons = document.querySelectorAll('.filter-btn');
    const galleryItems = document.querySelectorAll('.gallery-item');

    filterButtons.forEach(btn => {
        btn.addEventListener('click', () => {
            // 1. Remove "active" class from all buttons and add to the clicked one
            filterButtons.forEach(b => b.classList.remove('active'));
            btn.classList.add('active');

            const filterValue = btn.getAttribute('data-filter');

            // 2. Show/Hide items based on category
            galleryItems.forEach(item => {
                if (filterValue === 'all' || item.getAttribute('data-category') === filterValue) {
                    item.style.display = 'block'; // Show
                } else {
                    item.style.display = 'none';  // Hide
                }
            });

            // 3. Reset the 3D gallery to the first visible image after filtering
            updateGallery(); 
        });
    });

(function () {
      var y = document.getElementById('copyrightYear');
      if (!y) return;
      var saved = '';
      try { saved = localStorage.getItem('ts_copyright_year') || ''; } catch (e) {
console.error("DEBUG:", e);}
      y.textContent = /^\d{4}$/.test(saved) ? saved : new Date().getFullYear();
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

      onSnapshot(doc(db, "settings", "global"), (docSnap) => {
          if (docSnap.exists()) {
              // Footer year: admin-set 4-digit year, otherwise the current year
              const yearSetting = docSnap.data().copyrightYear || "auto";
              const footerYear = /^\d{4}$/.test(yearSetting) ? yearSetting : String(new Date().getFullYear());
              const yearEl = document.getElementById('copyrightYear');
              if (yearEl) yearEl.textContent = footerYear;
              try { localStorage.setItem('ts_copyright_year', yearSetting); } catch (e) {
console.error("DEBUG:", e); /* ignore */ }
          }
      }, (err) => {
          console.warn("Using automatic footer year", err && err.code ? err.code : "");
      });
  })();


(function () {
      function addSwipe(el, onLeft, onRight) {
        if (!el) return;
        var sx = 0, sy = 0, on = false;
        el.addEventListener('touchstart', function (e) {
          if (e.touches.length !== 1) { on = false; return; }
          sx = e.touches[0].clientX; sy = e.touches[0].clientY; on = true;
        }, { passive: true });
        el.addEventListener('touchend', function (e) {
          if (!on) return; on = false;
          var dx = e.changedTouches[0].clientX - sx;
          var dy = e.changedTouches[0].clientY - sy;
          // Only clear, mostly-horizontal swipes count, so normal scrolling is never hijacked
          if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.5) { (dx < 0 ? onLeft : onRight)(); }
        }, { passive: true });
      }
      function click(id) { return function () { var b = document.getElementById(id); if (b) b.click(); }; }
      addSwipe(document.getElementById('gallerySection'), click('coverNext'), click('coverPrev'));
      addSwipe(document.getElementById('lightbox'), click('lightboxNext'), click('lightboxPrev'));
    })();

(function () {
      var navLinks = document.querySelector('.nav-links');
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
          } catch (e) {
console.error("DEBUG:", e); /* older browser: hover CSS fallback still applies */ }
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
