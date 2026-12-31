(() => {
  'use strict';
  const root = document.querySelector('[data-home-crafted]');
  if (!root) return;
  const english = document.documentElement.lang === 'en';
  const ribbon = root.querySelector('[data-home-ticker]');
  const toggle = ribbon?.querySelector('[data-ticker-toggle]');
  if (ribbon && toggle) {
    toggle.hidden = false;
    ribbon.classList.add('is-ready');
    toggle.addEventListener('click', () => {
      const paused = ribbon.classList.toggle('is-paused');
      toggle.setAttribute('aria-pressed', String(paused));
      toggle.setAttribute('aria-label', paused
        ? english ? 'Resume the moving expertise ribbon' : 'تشغيل الشريط المتحرك'
        : english ? 'Pause the moving expertise ribbon' : 'إيقاف الشريط المتحرك');
    });
  }
  const opening = root.querySelector('[data-home-opening]');
  if ('IntersectionObserver' in window) {
    const motionObserver = new IntersectionObserver(entries => {
      entries.forEach(entry => entry.target.classList.toggle('is-offscreen', !entry.isIntersecting));
    }, { rootMargin: '80px 0px' });
    if (ribbon) motionObserver.observe(ribbon);
    if (opening) motionObserver.observe(opening);
  }
  const onVisibility = () => root.classList.toggle('home-document-hidden', document.hidden);
  document.addEventListener('visibilitychange', onVisibility);
  onVisibility();

  const nav = root.querySelector('[data-home-journey]');
  const targets = [...root.querySelectorAll('[data-home-section]')]
    .map(link => ({ link, section: document.getElementById(link.dataset.homeSection) }))
    .filter(item => item.section);
  let scheduled = false;
  let current = null;
  let threshold = 0;
  const updateLocation = () => {
    scheduled = false;
    let selected = null;
    let nearestTop = -Infinity;
    for (const item of targets) {
      const top = item.section.getBoundingClientRect().top;
      if (top <= threshold && top > nearestTop) { selected = item.link; nearestTop = top; }
    }
    if (selected === current) return;
    current?.removeAttribute('aria-current');
    current = selected;
    current?.setAttribute('aria-current', 'location');
  };
  const scheduleLocation = () => {
    if (!scheduled) { scheduled = true; requestAnimationFrame(updateLocation); }
  };
  if (nav) {
    const measureNav = () => {
      const height = nav.offsetHeight;
      threshold = (Number.parseFloat(getComputedStyle(nav).top) || 0) + height + 48;
      root.style.setProperty('--journey-size', `${height}px`);
      scheduleLocation();
    };
    window.addEventListener('scroll', scheduleLocation, { passive: true });
    window.addEventListener('resize', measureNav, { passive: true });
    window.addEventListener('pageshow', measureNav);
    if ('ResizeObserver' in window) new ResizeObserver(measureNav).observe(nav);
    measureNav();
  }

  // Full-resolution screenshots load only on request. Without a dialog the link opens the image.
  const viewer = root.querySelector('.work-viewer');
  if (typeof viewer?.showModal === 'function') {
    const body = viewer.querySelector('.work-viewer-body');
    const title = viewer.querySelector('#work-viewer-title');
    const zoom = viewer.querySelector('[data-zoom]');
    const setZoom = expanded => {
      body.classList.toggle('is-zoomed', expanded);
      zoom.setAttribute('aria-pressed', String(expanded));
      zoom.querySelector('span').textContent = expanded
        ? english ? 'Fit' : 'تصغير'
        : english ? 'Zoom' : 'تكبير';
    };
    root.querySelectorAll('[data-home-preview]').forEach(link => {
      link.setAttribute('aria-haspopup', 'dialog');
      link.addEventListener('click', event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey || event.button !== 0) return;
        event.preventDefault();
        title.textContent = link.closest('article').querySelector('h3').textContent;
        const image = new Image();
        image.alt = link.querySelector('img').alt;
        image.src = link.href;
        setZoom(false);
        body.replaceChildren(image);
        viewer.showModal();
      });
    });
    const toggleZoom = () => setZoom(!body.classList.contains('is-zoomed'));
    zoom.addEventListener('click', toggleZoom);
    body.addEventListener('click', event => { if (event.target.tagName === 'IMG') toggleZoom(); });
    viewer.querySelector('[data-close]').addEventListener('click', () => viewer.close());
    viewer.addEventListener('click', event => {
      const rect = viewer.getBoundingClientRect();
      if (event.target === viewer && (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom)) viewer.close();
    });
    viewer.addEventListener('close', () => body.replaceChildren());
  }

  // Each lens works with mouse, touch and a direction-aware keyboard.
  // Without JavaScript all server-rendered panels remain available.
  root.querySelectorAll('[data-home-tabs], [data-home-signature]').forEach(area => {
    const controls = area.querySelector('[data-home-tab-controls], [data-signature-tools]');
    const tabs = [...area.querySelectorAll('[data-home-tab], [data-signature-tab]')];
    const panels = [...area.querySelectorAll('[data-home-panel], [data-signature-panel]')];
    const position = area.querySelector('[data-signature-position]');
    const tabKey = tab => tab.dataset.homeTab || tab.dataset.signatureTab;
    const panelKey = panel => panel.dataset.homePanel || panel.dataset.signaturePanel;
    if (!controls || !tabs.length || tabs.length !== panels.length ||
      tabs.some(tab => !panels.some(panel => panel.id === tab.getAttribute('aria-controls') && panelKey(panel) === tabKey(tab)))) return;
    const isWork = area.classList.contains('home-work-explorer');
    const isMethod = area.hasAttribute('data-method');
    const shareable = isWork || isMethod;
    const select = (index, focus = false, userAction = false) => {
      tabs.forEach((tab, i) => {
        tab.setAttribute('aria-selected', String(i === index));
        tab.tabIndex = i === index ? 0 : -1;
      });
      panels.forEach(panel => { panel.hidden = panel.id !== tabs[index].getAttribute('aria-controls'); });
      if (position) position.textContent = `${String(index + 1).padStart(2, '0')} / ${String(tabs.length).padStart(2, '0')}`;
      if (focus) tabs[index].focus();
      if (shareable && userAction) {
        history.replaceState(history.state, '', '#' + tabs[index].getAttribute('aria-controls'));
      }
      scheduleLocation();
    };
    tabs.forEach((tab, index) => {
      tab.addEventListener('click', () => select(index, false, true));
      tab.addEventListener('keydown', event => {
        const rtl = document.documentElement.dir === 'rtl';
        let next;
        if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = tabs.length - 1;
        else if (event.key === 'ArrowRight') next = (index + (rtl ? -1 : 1) + tabs.length) % tabs.length;
        else if (event.key === 'ArrowLeft') next = (index + (rtl ? 1 : -1) + tabs.length) % tabs.length;
        else return;
        event.preventDefault();
        select(next, true, true);
      });
    });
    select(0);
    controls.hidden = false;
    area.classList.add('home-tabs-ready');
    if (isMethod) {
      panels.forEach(panel => { panel.tabIndex = 0; });
      area.querySelectorAll('[data-method-next]').forEach(button => {
        const next = tabs.findIndex(tab => tabKey(tab) === button.dataset.methodNext);
        if (next < 0) return;
        button.hidden = false;
        button.addEventListener('click', () => {
          select(next, false, true);
          tabs[next].focus({ preventScroll: true });
          controls.scrollIntoView({ block: 'start', behavior: 'instant' });
        });
      });
    }
    if (shareable) {
      const showLinkedPanel = () => {
        const id = location.hash.slice(1);
        const index = tabs.findIndex(tab => tab.id === id || tab.getAttribute('aria-controls') === id);
        if (index < 0) return;
        select(index);
        controls.scrollIntoView({ block: 'start', behavior: 'instant' });
      };
      window.addEventListener('hashchange', showLinkedPanel);
      window.addEventListener('load', showLinkedPanel, { once: true });
      showLinkedPanel();
    }
  });
})();
