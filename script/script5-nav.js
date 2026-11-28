/* Mobile navigation toggle (kept separate so it works before/without the Firebase module) */
(function () {
    var nav = document.querySelector('.subnav-container');
    var toggle = document.getElementById('navMenuToggle');
    var tabs = document.getElementById('dashboardTabs');
    if (!nav || !toggle || !tabs) return;

    function setOpen(open) {
        nav.classList.toggle('nav-open', open);
        toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
    }
    toggle.addEventListener('click', function () {
        setOpen(!nav.classList.contains('nav-open'));
    });
    tabs.addEventListener('click', function (e) {
        if (e.target.closest('.portal-tab-btn')) setOpen(false);
    });
    document.addEventListener('keydown', function (e) {
        if (e.key === 'Escape' && nav.classList.contains('nav-open')) {
            setOpen(false);
            toggle.focus();
        }
    });
})();

/* Desktop tab bar: drag with the mouse, scroll with the wheel, smooth movement.
   Touch swiping on phones is handled by the browser and is not changed. */
(function () {
    var tabs = document.getElementById('dashboardTabs');
    if (!tabs) return;

    var isDown = false, moved = false, startX = 0, startLeft = 0;

    function canScroll() { return tabs.scrollWidth > tabs.clientWidth + 1; }
    function updateCursor() { tabs.style.cursor = canScroll() ? 'grab' : ''; }

    tabs.addEventListener('mousedown', function (e) {
        if (e.button !== 0 || !canScroll()) return;
        isDown = true;
        moved = false;
        startX = e.pageX;
        startLeft = tabs.scrollLeft;
    });

    window.addEventListener('mousemove', function (e) {
        if (!isDown) return;
        var dx = e.pageX - startX;
        if (!moved && Math.abs(dx) > 5) {
            moved = true;
            tabs.style.cursor = 'grabbing';
            tabs.style.userSelect = 'none';
        }
        if (moved) {
            tabs.scrollLeft = startLeft - dx;
            e.preventDefault();
        }
    });

    window.addEventListener('mouseup', function () {
        if (!isDown) return;
        isDown = false;
        tabs.style.userSelect = '';
        updateCursor();
    });

    // After a drag, do not "click" the tab the mouse was released on.
    tabs.addEventListener('click', function (e) {
        if (moved) {
            e.preventDefault();
            e.stopPropagation();
            moved = false;
        }
    }, true);

    // Mouse wheel over the tab bar moves it sideways, smoothly.
    tabs.addEventListener('wheel', function (e) {
        if (!canScroll() || Math.abs(e.deltaX) > Math.abs(e.deltaY)) return;
        e.preventDefault();
        tabs.scrollBy({ left: e.deltaY, behavior: 'smooth' });
    }, { passive: false });

    // When a tab is opened, glide it into view (e.g. System Settings).
    tabs.addEventListener('shown.bs.tab', function (e) {
        if (e.target && e.target.scrollIntoView) {
            e.target.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'nearest' });
        }
    });

    window.addEventListener('resize', updateCursor);
    updateCursor();
})();
