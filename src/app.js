(() => {
  'use strict';
  // Preserve previously shared Dealer AX / OS anchors after the series page is reorganized.
  if (/^\/service\/lymo-series\/?$/.test(window.location.pathname) &&
      ['#dealer-ax', '#dealer-os'].includes(window.location.hash)) {
    window.location.replace('/service/dealer-intelligence/' + window.location.hash);
    return;
  }
  document.documentElement.classList.add('js');
  const menuButton = document.querySelector('.menu-toggle');
  const menu = document.getElementById('mobile-menu');
  const main = document.getElementById('main');
  const footer = document.querySelector('.site-footer');
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const videos = [...document.querySelectorAll('.concept-video')];
  const states = new Map(videos.map(video => [video, {
    visible: false, userPaused: false, userStarted: false,
    pending: false, blocked: false, failed: false
  }]));
  const saveData = Boolean(navigator.connection?.saveData);

  function canPlay(video) {
    const state = states.get(video);
    return state.visible && !state.userPaused && !state.failed && !state.blocked &&
      !document.hidden && !document.body.classList.contains('menu-open') &&
      !video.closest('[hidden]') && (!(reducedMotion.matches || saveData) || state.userStarted);
  }
  function updateControl(video) {
    const button = document.querySelector(`[data-film-toggle="${video.id}"]`);
    if (!button) return;
    const playing = !video.paused;
    button.setAttribute('aria-pressed', String(playing));
    button.setAttribute('aria-label', playing ? '映像を一時停止' : '映像を再生');
    button.querySelector('[data-film-label]').textContent = playing ? '一時停止' : '再生';
    button.querySelector('[data-film-icon]').textContent = playing ? 'Ⅱ' : '▶';
  }
  function syncVideos() {
    videos.forEach(video => {
      const state = states.get(video);
      if (!canPlay(video)) { video.pause(); updateControl(video); return; }
      if (!video.paused || state.pending) return;
      if (!video.getAttribute('src')) { video.src = video.dataset.src; video.load(); }
      state.pending = true;
      Promise.resolve(video.play()).then(() => {
        if (!canPlay(video)) video.pause();
      }).catch(error => {
        if (error.name === 'NotAllowedError') state.blocked = true;
        if (error.name === 'AbortError') requestAnimationFrame(syncVideos);
      }).finally(() => { state.pending = false; updateControl(video); });
    });
  }
  function refreshVisibility() {
    videos.forEach(video => {
      const rect = video.getBoundingClientRect();
      const visibleHeight = Math.min(rect.bottom, window.innerHeight) - Math.max(rect.top, 0);
      states.get(video).visible = rect.width > 0 && rect.height > 0 && visibleHeight > Math.min(rect.height * .2, 150);
    });
    syncVideos();
  }
  videos.forEach(video => {
    video.muted = true;
    video.addEventListener('playing', () => { if (!canPlay(video)) video.pause(); updateControl(video); });
    video.addEventListener('pause', () => updateControl(video));
    video.addEventListener('error', () => {
      states.get(video).failed = true;
      const error = video.closest('.film-frame').querySelector('.film-error');
      if (error) error.hidden = false;
      updateControl(video);
    });
    document.querySelector(`[data-film-toggle="${video.id}"]`)?.addEventListener('click', () => {
      const state = states.get(video);
      if (!video.paused) { state.userPaused = true; state.userStarted = false; }
      else { state.userPaused = false; state.userStarted = true; state.blocked = false; }
      refreshVisibility();
    });
    document.querySelector(`[data-film-retry="${video.id}"]`)?.addEventListener('click', () => {
      const state = states.get(video);
      state.failed = false; state.blocked = false; state.userPaused = false; state.userStarted = true;
      video.closest('.film-frame').querySelector('.film-error').hidden = true;
      video.pause();
      video.removeAttribute('src');
      refreshVisibility();
    });
  });
  if ('IntersectionObserver' in window) {
    const observer = new IntersectionObserver(entries => {
      entries.forEach(entry => { states.get(entry.target).visible = entry.isIntersecting && entry.intersectionRatio >= .2; });
      syncVideos();
    }, { threshold: [0, .2, .5] });
    videos.forEach(video => observer.observe(video));
  } else {
    window.addEventListener('scroll', refreshVisibility, { passive: true });
    window.addEventListener('resize', refreshVisibility, { passive: true });
    refreshVisibility();
  }
  document.addEventListener('visibilitychange', syncVideos);
  reducedMotion.addEventListener('change', () => {
    states.forEach(state => { state.userStarted = false; });
    syncVideos();
  });

  function setMenu(open, restoreFocus = false) {
    if (!menuButton || !menu) return;
    menuButton.setAttribute('aria-expanded', String(open));
    menuButton.setAttribute('aria-label', open ? 'メニューを閉じる' : 'メニューを開く');
    menu.classList.toggle('is-open', open);
    menu.inert = !open;
    main.inert = open;
    footer.inert = open;
    document.body.classList.toggle('menu-open', open);
    syncVideos();
    if (open) menu.querySelector('a')?.focus();
    else if (restoreFocus) menuButton.focus();
  }
  menuButton?.addEventListener('click', () => setMenu(menuButton.getAttribute('aria-expanded') !== 'true', true));
  menu?.querySelectorAll('a').forEach(link => link.addEventListener('click', () => setMenu(false)));
  document.addEventListener('keydown', event => {
    if (menuButton?.getAttribute('aria-expanded') !== 'true') return;
    if (event.key === 'Escape') { event.preventDefault(); setMenu(false, true); }
    if (event.key === 'Tab') {
      const items = [menuButton, ...menu.querySelectorAll('a[href]')];
      const index = items.indexOf(document.activeElement);
      if (event.shiftKey && index <= 0) { event.preventDefault(); items.at(-1).focus(); }
      else if (!event.shiftKey && (index === items.length - 1 || index === -1)) { event.preventDefault(); items[0].focus(); }
    }
  });
  window.matchMedia('(min-width: 821px)').addEventListener('change', event => { if (event.matches) setMenu(false); });

  const tabActions = new Map();
  document.querySelectorAll('[role="tablist"]').forEach(list => {
    const tabs = [...list.querySelectorAll('[role="tab"]')];
    const select = (tab, focus = false) => {
      tabs.forEach(item => {
        const active = item === tab;
        item.setAttribute('aria-selected', String(active));
        item.tabIndex = active ? 0 : -1;
        document.getElementById(item.getAttribute('aria-controls')).hidden = !active;
      });
      syncVideos();
      requestAnimationFrame(refreshVisibility);
      if (focus) {
        tab.focus();
        if (list.classList.contains('future-tabs')) {
          const left = tab.offsetLeft - list.offsetLeft;
          if (left < list.scrollLeft) list.scrollLeft = left;
          else if (left + tab.offsetWidth > list.scrollLeft + list.clientWidth) list.scrollLeft = left + tab.offsetWidth - list.clientWidth;
        }
      }
    };
    tabs.forEach((tab, index) => {
      tabActions.set(tab.id, () => select(tab));
      tab.addEventListener('click', () => select(tab));
      tab.addEventListener('keydown', event => {
        let next;
        if (['ArrowRight', 'ArrowDown'].includes(event.key)) next = (index + 1) % tabs.length;
        if (['ArrowLeft', 'ArrowUp'].includes(event.key)) next = (index - 1 + tabs.length) % tabs.length;
        if (event.key === 'Home') next = 0;
        if (event.key === 'End') next = tabs.length - 1;
        if (next !== undefined) { event.preventDefault(); select(tabs[next], true); }
      });
    });
  });
  document.querySelectorAll('[data-open-tab]').forEach(link => {
    link.addEventListener('click', () => tabActions.get(link.dataset.openTab)?.());
  });

  document.querySelectorAll('[data-ecosystem-map]').forEach(map => {
    const buttons = [...map.querySelectorAll('[data-map-spot]')];
    const panels = [...map.querySelectorAll('.map-popup')];
    const compact = window.matchMedia('(max-width: 600px)');
    const canHover = window.matchMedia('(any-hover: hover) and (any-pointer: fine)');
    const hovered = new Set();
    let active = null;
    let anchor = null;
    let pinned = false;
    let closeTimer;
    let positionFrame;
    let restoringFocus = false;

    function clearCloseTimer() {
      window.clearTimeout(closeTimer);
    }
    function activeButton(node) {
      return buttons.some(button => button === node && button.getAttribute('aria-controls') === active?.id);
    }
    function closeDetail(restoreFocus = false) {
      clearCloseTimer();
      const previousAnchor = anchor;
      panels.forEach(panel => { panel.hidden = true; });
      buttons.forEach(button => {
        button.setAttribute('aria-expanded', 'false');
        button.classList.remove('is-active');
      });
      map.classList.remove('has-active-spot');
      active = null;
      anchor = null;
      pinned = false;
      if (restoreFocus && previousAnchor) {
        restoringFocus = true;
        previousAnchor.focus({ preventScroll: true });
        restoringFocus = false;
      }
    }
    function positionDetail() {
      positionFrame = undefined;
      if (!active || !anchor) return;
      if (compact.matches) {
        active.style.removeProperty('left');
        active.style.removeProperty('top');
        return;
      }
      const rect = anchor.getBoundingClientRect();
      const width = document.documentElement.clientWidth;
      const height = window.innerHeight;
      const panelRect = active.getBoundingClientRect();
      const margin = 12;
      const left = Math.max(margin, Math.min(rect.left + rect.width / 2 - panelRect.width / 2, width - panelRect.width - margin));
      let top = rect.bottom + 10;
      if (top + panelRect.height > height - margin) top = rect.top - panelRect.height - 10;
      top = Math.max(margin, Math.min(top, height - panelRect.height - margin));
      active.style.left = `${Math.round(left)}px`;
      active.style.top = `${Math.round(top)}px`;
    }
    function queuePosition() {
      if (active && positionFrame === undefined) positionFrame = requestAnimationFrame(positionDetail);
    }
    function openDetail(button, pin = false) {
      const panel = panels.find(item => item.id === button.getAttribute('aria-controls'));
      if (!panel) return;
      clearCloseTimer();
      if (active !== panel) pinned = false;
      active = panel;
      anchor = button;
      pinned = pinned || pin;
      panels.forEach(item => { item.hidden = item !== panel; });
      buttons.forEach(item => {
        const expanded = item.getAttribute('aria-controls') === panel.id;
        item.setAttribute('aria-expanded', String(expanded));
        item.classList.toggle('is-active', expanded);
      });
      map.classList.add('has-active-spot');
      positionDetail();
    }
    function scheduleClose() {
      clearCloseTimer();
      closeTimer = window.setTimeout(() => {
        if (!active || pinned) return;
        if (active.contains(document.activeElement) || activeButton(document.activeElement)) return;
        if ([...hovered].some(node => node === active || activeButton(node))) return;
        closeDetail();
      }, 180);
    }
    buttons.forEach(button => {
      button.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'mouse' || !canHover.matches) return;
        hovered.add(button);
        if (!pinned || activeButton(button)) openDetail(button);
      });
      button.addEventListener('pointerleave', () => {
        hovered.delete(button);
        scheduleClose();
      });
      button.addEventListener('focus', () => {
        if (!restoringFocus) openDetail(button);
      });
      button.addEventListener('click', event => {
        if (activeButton(button) && pinned) {
          closeDetail();
          return;
        }
        openDetail(button, true);
        if (compact.matches && active) active.scrollIntoView({ behavior: 'auto', block: 'nearest' });
        if (event.detail === 0 && active) active.focus({ preventScroll: true });
      });
    });
    panels.forEach(panel => {
      panel.tabIndex = -1;
      panel.addEventListener('pointerenter', event => {
        if (event.pointerType !== 'mouse' || !canHover.matches) return;
        hovered.add(panel);
        clearCloseTimer();
      });
      panel.addEventListener('pointerleave', () => {
        hovered.delete(panel);
        scheduleClose();
      });
      const closeButton = panel.querySelector('[data-map-close]');
      closeButton?.addEventListener('click', () => closeDetail(true));
      panel.addEventListener('keydown', event => {
        if (event.key !== 'Tab' || !event.shiftKey) return;
        if (event.target === panel && anchor) {
          event.preventDefault();
          anchor.focus({ preventScroll: true });
        } else if (event.target === closeButton) {
          event.preventDefault();
          panel.focus({ preventScroll: true });
        }
      });
    });
    map.addEventListener('focusout', () => {
      requestAnimationFrame(() => {
        if (active && !active.contains(document.activeElement) && !activeButton(document.activeElement)) closeDetail();
      });
    });
    document.addEventListener('pointerdown', event => {
      if (active && !active.contains(event.target) && !buttons.some(button => button.contains(event.target))) closeDetail();
    });
    document.addEventListener('keydown', event => {
      if (event.key !== 'Escape' || !active) return;
      event.preventDefault();
      closeDetail(true);
    });
    window.addEventListener('scroll', queuePosition, { passive: true, capture: true });
    window.addEventListener('resize', queuePosition, { passive: true });
    compact.addEventListener('change', queuePosition);
    if ('ResizeObserver' in window) {
      const observer = new ResizeObserver(queuePosition);
      panels.forEach(panel => observer.observe(panel));
    }
  });

  const dealerAxPartners = document.querySelector('.dealer-ax-page .ax-partners');
  if (dealerAxPartners) {
    const toggle = dealerAxPartners.querySelector('.ax-logo-toggle');
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let paused = false;
    const syncLogoMotion = () => {
      dealerAxPartners.dataset.paused = String(paused);
      toggle.hidden = reducedMotion.matches;
      toggle.setAttribute('aria-pressed', String(paused));
      toggle.textContent = paused ? '再生' : '一時停止';
      toggle.setAttribute('aria-label', paused ? 'ロゴの自動スクロールを再開' : 'ロゴの自動スクロールを一時停止');
    };
    toggle.addEventListener('click', () => {
      paused = !paused;
      syncLogoMotion();
    });
    reducedMotion.addEventListener('change', syncLogoMotion);
    syncLogoMotion();
  }

  const dealerAxContact = document.querySelector('.dealer-ax-page #ax-contact');
  const dealerAxCta = document.querySelector('.dealer-ax-page .ax-mobile-cta');
  if (dealerAxContact && dealerAxCta && 'IntersectionObserver' in window) {
    const contactObserver = new IntersectionObserver(entries => {
      dealerAxCta.hidden = entries.some(entry => entry.isIntersecting);
    });
    contactObserver.observe(dealerAxContact);
  }

  const contactForm = document.getElementById('contact-form');
  function getContactToken(siteKey) {
    return new Promise((resolve, reject) => {
      const unavailable = '送信の確認ができませんでした。時間を置いて再度お試しいただくか、お電話でお問い合わせください。';
      let script;
      const fail = () => {
        clearTimeout(timer);
        script?.remove();
        reject(new Error(unavailable));
      };
      const timer = setTimeout(fail, 7000);
      function execute() {
        // api.js defines grecaptcha.ready first; execute only exists once ready() fires.
        if (typeof window.grecaptcha?.ready !== 'function') { fail(); return; }
        window.grecaptcha.ready(() => Promise.resolve()
          .then(() => window.grecaptcha.execute(siteKey, { action: 'contact' }))
          .then(token => {
            if (!token) { fail(); return; }
            clearTimeout(timer);
            resolve(token);
          }, fail));
      }
      if (window.grecaptcha?.execute) { execute(); return; }
      script = document.createElement('script');
      script.src = 'https://www.google.com/recaptcha/api.js?render=' + encodeURIComponent(siteKey);
      script.async = true;
      script.onload = execute;
      script.onerror = fail;
      document.head.appendChild(script);
    });
  }
  if (contactForm) {
    const carsServices = {
      discount_negotiation: 'ディスカウント交渉代行',
      market_valuation: '市場価値査定'
    };
    const carsServiceKey = new URLSearchParams(window.location.search).get('lymo_cars');
    const carsService = Object.hasOwn(carsServices, carsServiceKey) ? carsServices[carsServiceKey] : null;
    if (carsService) {
      const heading = contactForm.parentElement.querySelector('h2');
      const note = contactForm.parentElement.querySelector('.contact-note');
      if (heading) heading.textContent = 'Lymo Cars｜' + carsService;
      if (note) note.textContent = 'ご相談内容をお送りください。担当者より対応内容と料金をご案内します。お問い合わせは無料です。';
      const company = contactForm.elements.namedItem('company');
      if (company && !company.value) company.value = '個人';
      const message = contactForm.elements.namedItem('message');
      if (message) message.placeholder = carsServiceKey === 'discount_negotiation'
        ? '検討車種、販売店、希望納期、お見積もりの有無などをお知らせください。'
        : '査定したい車種・グレード、新車購入か保有車の売却か、知りたいことをお知らせください。';
    }
    const recruitRoles = {
      consultant: 'Dealer AXコンサルタント',
      pdm: 'Dealer AXプロダクトマネージャー',
      'mobility-bizdev': 'モビリティ事業開発マネージャー',
      general: '職種の相談'
    };
    const recruitKey = new URLSearchParams(window.location.search).get('recruit');
    const recruitRole = !carsService && Object.hasOwn(recruitRoles, recruitKey) ? recruitRoles[recruitKey] : null;
    if (recruitRole) {
      const heading = contactForm.parentElement.querySelector('h2');
      const note = contactForm.parentElement.querySelector('.contact-note');
      if (heading) heading.textContent = '採用のお問い合わせ｜' + recruitRole;
      if (note) note.textContent = 'ご経験、希望職種、対応可能な業務、稼働の目安などをお知らせください。';
      const company = contactForm.elements.namedItem('company');
      if (company) company.placeholder = '個人の方は「個人」とご記入ください';
      const message = contactForm.elements.namedItem('message');
      if (message) message.placeholder = recruitKey === 'mobility-bizdev'
        ? 'これまでの事業開発・プロジェクト推進経験、モビリティへの関心、希望する参画時期や稼働の目安をお知らせください。'
        : recruitKey === 'general'
          ? 'ご希望の職種、これまでのご経験、希望する参画時期や稼働の目安をお知らせください。'
          : 'これまでのご経験、AI活用・開発経験、希望する参画時期や稼働の目安をお知らせください。';
    }
    const status = contactForm.querySelector('[data-form-status]');
    const submit = contactForm.querySelector('button[type="submit"]');
    const container = contactForm.parentElement;
    const setStatus = (state, text) => {
      status.hidden = !text;
      status.textContent = text || '';
      status.classList.remove('error', 'success');
      if (state) status.classList.add(state);
    };
    const showSuccess = () => {
      contactForm.hidden = true;
      const heading = container.querySelector('h2');
      const notes = container.querySelectorAll('.contact-note');
      const eyebrow = container.querySelector('.eyebrow');
      [heading, ...notes, eyebrow].forEach(node => { if (node) node.hidden = true; });
      const panel = document.createElement('div');
      panel.className = 'contact-success';
      panel.setAttribute('role', 'status');
      panel.setAttribute('aria-live', 'polite');
      panel.innerHTML = '<span class="contact-success-mark" aria-hidden="true">✓</span><h2>お問い合わせを受け付けました。</h2><p>担当より数営業日以内に折り返しご連絡いたします。<br>今しばらくお待ちください。</p><a class="text-link" href="/">トップページへ戻る <span aria-hidden="true">↗</span></a>';
      container.appendChild(panel);
      panel.scrollIntoView({ behavior: 'smooth', block: 'center' });
      panel.focus?.();
    };
    contactForm.addEventListener('submit', async event => {
      event.preventDefault();
      if (!contactForm.reportValidity()) return;
      const data = Object.fromEntries(new FormData(contactForm).entries());
      if (contactForm.dataset.service === 'Dealer AX') {
        data.message = '[Dealer AX 導入相談]\n' + data.message;
      }
      if (carsService) {
        data.message = '[Lymo Cars / ' + carsService + ']\n' + data.message;
      }
      if (recruitRole) data.message = '[採用 / ' + recruitRole + ']\n' + data.message;
      submit.disabled = true;
      setStatus(null, '送信中です…');
      try {
        const siteKey = contactForm.dataset.recaptchaSiteKey;
        if (siteKey) data.recaptcha_token = await getContactToken(siteKey);
        const response = await fetch('/api/contact', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(data)
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(payload.error || '送信に失敗しました。時間を置いて再度お試しください。');
        // Count only accepted Cars inquiries; no form values enter Analytics.
        if (carsService && ['https://dxtrl.com', 'https://www.dxtrl.com'].includes(window.location.origin) &&
            typeof window.gtag === 'function' && /^G-[A-Z0-9]{10}$/.test(window.__dxtrlGA4Loaded || '')) {
          try {
            window.gtag('event', 'generate_lead', {
              send_to: window.__dxtrlGA4Loaded,
              content_group: 'Lymo Cars',
              service_type: carsServiceKey,
              lead_source: 'lymo_cars',
              page_location: window.location.origin + '/contact/',
              page_title: 'お問い合わせ | DXTRL'
            });
          } catch { /* Analytics must never interrupt an accepted inquiry. */ }
        }
        contactForm.reset();
        showSuccess();
      } catch (error) {
        setStatus('error', error.message || '送信に失敗しました。時間を置いて再度お試しください。');
        submit.disabled = false;
      }
    });
  }
})();
