/* ============================================================
   JOVQO Browser — Master Chrome UI Controller (Bilingual zh-CN / en)
   ============================================================ */

window.JovqoApp = (function () {
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const t = (k, v) => window.JovqoI18n.t(k, v);

  const app = {
    state: null,
    bookmarks: [],
    searchEngines: [],
    versions: {},
    splitRatio: 0.5,
    modalOpen: false,
    dragTabId: null,
    lastInternalSignature: '',
    lastSecondarySignature: '',
    lastLang: ''
  };

  let boundsRaf = null;

  function toast(message, type = 'info') {
    const stack = document.getElementById('toast-stack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast-item';
    if (type === 'error') el.style.borderColor = 'var(--danger)';
    el.textContent = message;
    stack.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s';
      setTimeout(() => el.remove(), 260);
    }, 3000);
  }

  function hasModalOpen() {
    return app.modalOpen || !document.getElementById('shot-studio').classList.contains('hidden');
  }

  function openModal({ title, bodyHtml, confirmText, showCancel = true, onConfirm }) {
    const backdrop = document.getElementById('modal-backdrop');
    app.modalOpen = true;
    window.jovqoAPI.setOverlayActive(true);
    backdrop.classList.remove('hidden');
    backdrop.innerHTML = `
      <div class="glass-modal" id="active-modal">
        <div class="glass-modal-hdr">
          <h3>${esc(title)}</h3>
          <button class="icon-btn" id="modal-x">${window.JovqoIcons.close}</button>
        </div>
        <div class="glass-modal-body">${bodyHtml}</div>
        <div class="glass-modal-foot">
          ${showCancel ? `<button class="btn-glass" id="modal-cancel">${esc(t('cancel'))}</button>` : ''}
          ${onConfirm ? `<button class="btn-gold" id="modal-ok">${esc(confirmText || t('confirm'))}</button>` : ''}
        </div>
      </div>
    `;
    const close = () => {
      backdrop.classList.add('hidden');
      backdrop.innerHTML = '';
      app.modalOpen = false;
      window.jovqoAPI.setOverlayActive(false);
    };
    backdrop.onclick = (e) => { if (e.target === backdrop) close(); };
    document.getElementById('modal-x').onclick = close;
    document.getElementById('modal-cancel')?.addEventListener('click', close);
    document.getElementById('modal-ok')?.addEventListener('click', async () => {
      const ok = await onConfirm();
      if (ok !== false) close();
    });
    return { close };
  }

  function getActiveTab() {
    return app.state?.tabs?.find(t => t.id === app.state.activeTabId) || null;
  }

  function getSecondaryTab() {
    if (!app.state?.split?.active) return null;
    return app.state.tabs.find(t => t.id === app.state.split.secondaryTabId) || null;
  }

  function applyTheme(settings) {
    if (!settings) return;
    const nextLang = settings.language === 'en' ? 'en' : 'zh-CN';
    if (app.lastLang !== nextLang) {
      app.lastLang = nextLang;
      window.JovqoI18n.setLang(nextLang);
      window.JovqoSidebar?.refreshIfOpen();
    }
    document.documentElement.setAttribute('data-theme', settings.theme || 'nebula-violet');
    document.documentElement.style.setProperty('--glass-blur', `${settings.glassBlur || 22}px`);
    document.documentElement.style.setProperty('--glass-opacity', String(settings.glassOpacity || 0.72));
    document.body.classList.toggle('incognito', !!app.state?.isIncognito);
  }

  function scheduleBoundsSync() {
    if (boundsRaf) cancelAnimationFrame(boundsRaf);
    boundsRaf = requestAnimationFrame(() => {
      boundsRaf = null;
      const pSlot = document.getElementById('pane-slot-primary');
      const sSlot = document.getElementById('pane-slot-secondary');
      if (!pSlot) return;
      const pr = pSlot.getBoundingClientRect();
      const bounds = {
        primary: { x: pr.left, y: pr.top, width: pr.width, height: pr.height },
        secondary: null,
        webPanel: window.JovqoSidebar.getWebPanelBounds()
      };
      if (app.state?.split?.active && sSlot && !document.getElementById('viewport-pane-secondary').classList.contains('hidden')) {
        const sr = sSlot.getBoundingClientRect();
        bounds.secondary = { x: sr.left, y: sr.top, width: sr.width, height: sr.height };
      }
      window.jovqoAPI.setViewportBounds(bounds);
    });
  }

  function renderTabs() {
    const state = app.state;
    if (!state) return;
    const isVertical = state.settings.tabLayout === 'vertical';
    const hStrip = document.getElementById('tab-strip');
    const vPane = document.getElementById('vertical-tabs-pane');
    const btnVTabs = document.getElementById('btn-vertical-tabs');

    btnVTabs.classList.toggle('active', isVertical);
    vPane.classList.toggle('hidden', !isVertical);
    vPane.classList.toggle('collapsed', !!state.settings.verticalTabsCollapsed);
    if (isVertical) {
      hStrip.innerHTML = `<span style="font-size:11.5px;color:var(--text-muted);padding-left:6px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${esc(getActiveTab()?.title || 'JOVQO Browser')}</span>`;
    }

    const groupsMap = new Map((state.groups || []).map(g => [g.id, g]));

    if (!isVertical) {
      let html = '';
      const renderedGroups = new Set();

      for (const tab of state.tabs) {
        const grp = tab.groupId ? groupsMap.get(tab.groupId) : null;
        if (grp && !renderedGroups.has(grp.id)) {
          renderedGroups.add(grp.id);
          const cnt = state.tabs.filter(x => x.groupId === grp.id).length;
          html += `
            <div class="tab-group-pill" data-group-toggle="${esc(grp.id)}" style="background:${esc(grp.color)};" title="${esc(t('grpToggleTip'))}">
              <span>${esc(grp.title)}</span>
              <span class="grp-count">${grp.collapsed ? `+${cnt}` : cnt}</span>
            </div>
          `;
        }
        if (grp && grp.collapsed && tab.id !== state.activeTabId) continue;

        const isActive = tab.id === state.activeTabId;
        const isSplitSec = state.split.active && tab.id === state.split.secondaryTabId;
        const badgeLetter = esc((tab.title || 'J').replace(/^https?:\/\//i, '').slice(0, 1).toUpperCase());
        html += `
          <div class="tab-item ${isActive ? 'active' : ''} ${tab.pinned ? 'pinned' : ''} ${isSplitSec ? 'split-secondary' : ''}"
               draggable="true" data-tab-id="${esc(tab.id)}" title="${esc(tab.title)}">
            ${tab.loading ? '<div class="tab-spinner"></div>' : (tab.favicon ? `<img class="tab-favicon" src="${esc(tab.favicon)}" onerror="this.style.display='none'" />` : `<span style="color:var(--accent-bright);font-size:11.5px;font-weight:700;">${tab.pinned ? badgeLetter : '🪐'}</span>`)}
            <span class="tab-title">${esc(tab.title || t('newTab'))}</span>
            ${(tab.audible || tab.muted) && !tab.pinned ? `<button class="tab-audio-btn" data-mute-tab="${esc(tab.id)}" title="${esc(tab.muted ? t('tabCtxUnmute') : t('tabCtxMute'))}">${tab.muted ? window.JovqoIcons.mute : window.JovqoIcons.volume}</button>` : ''}
            <button class="tab-close" data-close-tab="${esc(tab.id)}" title="${esc(t('tabCtxClose'))}">${window.JovqoIcons.close}</button>
            ${grp ? `<div class="tab-group-bar" style="background:${esc(grp.color)};"></div>` : ''}
          </div>
        `;
      }
      hStrip.innerHTML = html;
      wireTabElementEvents(hStrip);
    } else {
      const filterQ = (document.getElementById('vtabs-search')?.value || '').trim().toLowerCase();
      const pinned = state.tabs.filter(t => t.pinned);
      const normal = state.tabs.filter(t => !t.pinned && (!filterQ || (t.title || '').toLowerCase().includes(filterQ) || (t.url || '').toLowerCase().includes(filterQ)));

      const pinnedEl = document.getElementById('vtabs-pinned');
      pinnedEl.classList.toggle('hidden', pinned.length === 0);
      pinnedEl.innerHTML = pinned.map(tb => {
        const letter = esc((tb.title || 'J').replace(/^https?:\/\//i, '').slice(0, 2).toUpperCase());
        return `
        <div class="vtab-pinned-tile ${tb.id === state.activeTabId ? 'active' : ''}" data-tab-id="${esc(tb.id)}" title="${esc(tb.title)}">
          ${tb.favicon ? `<img class="tab-favicon" src="${esc(tb.favicon)}" />` : `<span style="color:var(--accent-bright);font-size:11.5px;font-weight:700;">${letter}</span>`}
        </div>
      `;
      }).join('');

      const listEl = document.getElementById('vtabs-list');
      let vhtml = '';
      const renderedGroups = new Set();
      for (const tab of normal) {
        const grp = tab.groupId ? groupsMap.get(tab.groupId) : null;
        if (grp && !renderedGroups.has(grp.id)) {
          renderedGroups.add(grp.id);
          vhtml += `
            <div class="tab-group-pill" data-group-toggle="${esc(grp.id)}" style="background:${esc(grp.color)};width:fit-content;margin-top:4px;">
              <span>${esc(grp.title)}</span>
              <span class="grp-count">${grp.collapsed ? '▸' : '▾'}</span>
            </div>
          `;
        }
        if (grp && grp.collapsed && tab.id !== state.activeTabId) continue;
        vhtml += `
          <div class="vtab-item ${tab.id === state.activeTabId ? 'active' : ''}" draggable="true" data-tab-id="${esc(tab.id)}" style="${grp ? `border-left:3px solid ${esc(grp.color)};` : ''}">
            ${tab.loading ? '<div class="tab-spinner"></div>' : (tab.favicon ? `<img class="tab-favicon" src="${esc(tab.favicon)}" onerror="this.style.display='none'" />` : '<span>🪐</span>')}
            <span class="vtab-title">${esc(tab.title || t('newTab'))}</span>
            <button class="tab-close vtab-close" data-close-tab="${esc(tab.id)}">${window.JovqoIcons.close}</button>
          </div>
        `;
      }
      listEl.innerHTML = vhtml;
      wireTabElementEvents(vPane);
    }
  }

  function wireTabElementEvents(container) {
    container.querySelectorAll('[data-tab-id]').forEach(el => {
      const tid = el.dataset.tabId;
      el.onclick = (e) => {
        if (e.target.closest('[data-close-tab]') || e.target.closest('[data-mute-tab]')) return;
        window.jovqoAPI.tabActivate(tid);
      };
      el.onauxclick = (e) => {
        if (e.button === 1) window.jovqoAPI.tabClose(tid);
      };
      el.oncontextmenu = (e) => {
        e.preventDefault();
        openTabContextMenu(e.clientX, e.clientY, tid);
      };
      el.ondragstart = () => {
        app.dragTabId = tid;
        el.classList.add('dragging');
      };
      el.ondragend = () => {
        app.dragTabId = null;
        el.classList.remove('dragging');
        container.querySelectorAll('.drag-over').forEach(x => x.classList.remove('drag-over'));
      };
      el.ondragover = (e) => {
        e.preventDefault();
        if (app.dragTabId && app.dragTabId !== tid) el.classList.add('drag-over');
      };
      el.ondragleave = () => el.classList.remove('drag-over');
      el.ondrop = (e) => {
        e.preventDefault();
        el.classList.remove('drag-over');
        if (!app.dragTabId || app.dragTabId === tid) return;
        const ids = app.state.tabs.map(tb => tb.id);
        const from = ids.indexOf(app.dragTabId);
        const to = ids.indexOf(tid);
        if (from !== -1 && to !== -1) {
          ids.splice(from, 1);
          ids.splice(to, 0, app.dragTabId);
          window.jovqoAPI.tabReorder(ids);
        }
      };
    });

    container.querySelectorAll('[data-close-tab]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        window.jovqoAPI.tabClose(btn.dataset.closeTab);
      };
    });

    container.querySelectorAll('[data-mute-tab]').forEach(btn => {
      btn.onclick = (e) => {
        e.stopPropagation();
        window.jovqoAPI.tabAction(btn.dataset.muteTab, 'mute');
      };
    });

    container.querySelectorAll('[data-group-toggle]').forEach(pill => {
      const gid = pill.dataset.groupToggle;
      pill.onclick = () => {
        const g = app.state.groups.find(x => x.id === gid);
        if (g) window.jovqoAPI.groupUpdate(gid, { collapsed: !g.collapsed });
      };
      pill.oncontextmenu = (e) => {
        e.preventDefault();
        openGroupEditModal(gid);
      };
    });
  }

  function openTabContextMenu(x, y, tabId) {
    const tab = app.state.tabs.find(tb => tb.id === tabId);
    if (!tab) return;
    const menu = document.getElementById('ctx-menu');
    window.jovqoAPI.setOverlayActive(true);
    menu.classList.remove('hidden');
    menu.style.left = Math.min(window.innerWidth - 220, x) + 'px';
    menu.style.top = Math.min(window.innerHeight - 320, y) + 'px';

    const groups = app.state.groups || [];
    menu.innerHTML = `
      <button class="ctx-item" data-act="pin">${esc(tab.pinned ? t('tabCtxUnpin') : t('tabCtxPin'))}</button>
      <button class="ctx-item" data-act="duplicate">${esc(t('tabCtxDup'))}</button>
      <button class="ctx-item" data-act="mute">${esc(tab.muted ? t('tabCtxUnmute') : t('tabCtxMute'))}</button>
      <button class="ctx-item" data-act="split">${esc(t('tabCtxSplit'))}</button>
      <div class="ctx-sep"></div>
      <button class="ctx-item" data-act="new-group">${esc(t('tabCtxNewGrp'))}</button>
      ${groups.map(g => `<button class="ctx-item" data-set-grp="${esc(g.id)}">${esc(t('tabCtxMoveGrp', { name: g.title }))}</button>`).join('')}
      ${tab.groupId ? `<button class="ctx-item" data-set-grp="">${esc(t('tabCtxLeaveGrp'))}</button>` : ''}
      <div class="ctx-sep"></div>
      <button class="ctx-item" data-act="closeOthers">${esc(t('tabCtxCloseOthers'))}</button>
      <button class="ctx-item" data-act="closeRight">${esc(t('tabCtxCloseRight'))}</button>
      <button class="ctx-item" data-act="close" style="color:#ff9c9c;">${esc(t('tabCtxClose'))}</button>
    `;

    const closeMenu = () => {
      menu.classList.add('hidden');
      menu.innerHTML = '';
      if (!hasModalOpen()) window.jovqoAPI.setOverlayActive(false);
    };

    menu.querySelectorAll('[data-act]').forEach(btn => {
      btn.onclick = () => {
        const a = btn.dataset.act;
        closeMenu();
        if (a === 'close') window.jovqoAPI.tabClose(tabId);
        else if (a === 'split') window.jovqoAPI.splitSetSecondary(tabId);
        else if (a === 'new-group') openGroupCreateModal([tabId]);
        else window.jovqoAPI.tabAction(tabId, a);
      };
    });
    menu.querySelectorAll('[data-set-grp]').forEach(btn => {
      btn.onclick = () => {
        const gid = btn.dataset.setGrp || null;
        closeMenu();
        window.jovqoAPI.tabSetGroup(tabId, gid);
      };
    });

    setTimeout(() => {
      const dismiss = (ev) => {
        if (!menu.contains(ev.target)) {
          closeMenu();
          window.removeEventListener('mousedown', dismiss, true);
        }
      };
      window.addEventListener('mousedown', dismiss, true);
    }, 10);
  }

  function openGroupCreateModal(tabIds = []) {
    const palette = ['#d4af37', '#4dd091', '#5ca9e6', '#e26d6d', '#c586e8', '#f29f4b'];
    openModal({
      title: t('grpCreateTitle'),
      bodyHtml: `
        <input class="glass-input" id="m-grp-title" placeholder="${esc(t('grpCreatePh'))}" value="${esc(t('grpDefaultName'))}" />
        <div style="display:flex;gap:8px;align-items:center;">
          <span style="font-size:12px;color:var(--text-secondary);">${esc(t('grpColorLabel'))}</span>
          ${palette.map((c, i) => `<button type="button" data-gc="${c}" style="width:26px;height:26px;border-radius:50%;background:${c};border:2px solid ${i === 0 ? '#fff' : 'transparent'};cursor:pointer;"></button>`).join('')}
          <input type="hidden" id="m-grp-color" value="${palette[0]}" />
        </div>
      `,
      onConfirm: async () => {
        const title = document.getElementById('m-grp-title').value.trim() || t('grpDefaultName');
        const color = document.getElementById('m-grp-color').value || '#d4af37';
        const ids = tabIds.length ? tabIds : [app.state.activeTabId];
        await window.jovqoAPI.groupCreate({ title, color, tabIds: ids });
        return true;
      }
    });
    document.querySelectorAll('[data-gc]').forEach(b => {
      b.onclick = () => {
        document.getElementById('m-grp-color').value = b.dataset.gc;
        document.querySelectorAll('[data-gc]').forEach(x => { x.style.borderColor = x === b ? '#fff' : 'transparent'; });
      };
    });
  }

  function openGroupEditModal(groupId) {
    const g = app.state.groups.find(x => x.id === groupId);
    if (!g) return;
    openModal({
      title: t('grpEditTitle'),
      bodyHtml: `
        <input class="glass-input" id="m-eg-title" value="${esc(g.title)}" />
        <div style="display:flex;gap:8px;align-items:center;">
          <label style="font-size:12px;">${esc(t('grpColorShort'))}</label>
          <input type="color" id="m-eg-color" value="${esc(g.color)}" />
          <button type="button" class="btn-danger" id="m-eg-del" style="margin-left:auto;">${esc(t('grpDissolve'))}</button>
        </div>
      `,
      onConfirm: async () => {
        await window.jovqoAPI.groupUpdate(groupId, {
          title: document.getElementById('m-eg-title').value.trim() || g.title,
          color: document.getElementById('m-eg-color').value
        });
        return true;
      }
    });
    document.getElementById('m-eg-del').onclick = async () => {
      await window.jovqoAPI.groupDelete(groupId);
      document.getElementById('modal-x').click();
    };
  }

  function renderToolbar() {
    const state = app.state;
    const tab = getActiveTab();
    if (!state || !tab) return;

    document.getElementById('btn-back').disabled = !tab.canGoBack;
    document.getElementById('btn-forward').disabled = !tab.canGoForward;
    document.getElementById('btn-reload').innerHTML = tab.loading ? window.JovqoIcons.close : window.JovqoIcons.reload;
    document.getElementById('btn-reopen-tab').disabled = !state.canReopenTab;

    const pill = document.getElementById('btn-profile-pill');
    pill.classList.toggle('incognito', !!state.isIncognito);
    document.getElementById('profile-avatar').textContent = state.isIncognito ? '🕶' : (state.profile?.avatar || '🪐');
    document.getElementById('profile-name').textContent = state.isIncognito
      ? t('incognitoBadge')
      : window.JovqoI18n.localizeProfileName(state.profile);

    const shBtn = document.getElementById('btn-shield');
    shBtn.classList.toggle('paused', !state.settings.adblockEnabled);
    document.getElementById('shield-count').textContent = String(tab.blockedCount || 0);

    window.JovqoOmnibox.syncUrl(tab.url);
    window.JovqoOmnibox.syncEngineBadge(app.searchEngines, state.settings.defaultSearchEngine);

    const zoomPill = document.getElementById('btn-zoom-pill');
    const zPct = Math.round((tab.zoomFactor || 1) * 100);
    zoomPill.classList.toggle('hidden', zPct === 100);
    zoomPill.textContent = `${zPct}%`;

    document.getElementById('btn-translate').classList.toggle('active', !!tab.translated);
    const isBookmarked = !tab.isInternal && app.bookmarks.some(b => b.url === tab.url);
    const starBtn = document.getElementById('btn-bookmark-star');
    starBtn.innerHTML = isBookmarked ? window.JovqoIcons.starFilled : window.JovqoIcons.star;
    starBtn.classList.toggle('active', isBookmarked);

    document.getElementById('btn-split-view').classList.toggle('active', !!state.split.active);

    const extStrip = document.getElementById('ext-strip');
    const enabledExts = (state.extensions || []).filter(e => e.enabled);
    extStrip.classList.toggle('hidden', enabledExts.length === 0);
    extStrip.innerHTML = enabledExts.map(ext => `
      <button class="ext-action-btn" data-ext-act="${esc(ext.uid)}" title="${esc(window.JovqoI18n.localizeExtensionName(ext))}">
        ${ext.iconUrl ? `<img src="${esc(ext.iconUrl)}" />` : '🧩'}
      </button>
    `).join('');
    extStrip.querySelectorAll('[data-ext-act]').forEach(btn => {
      btn.onclick = () => window.jovqoAPI.extensionsOpenPopup(btn.dataset.extAct, btn.getBoundingClientRect().toJSON());
    });
  }

  function renderBookmarksBar() {
    const bar = document.getElementById('bookmarks-bar');
    if (!app.state) return;
    const show = !!app.state.settings.showBookmarksBar;
    bar.classList.toggle('hidden', !show);
    if (!show) return;

    const topBms = app.bookmarks.slice(0, 14).map(b => window.JovqoI18n.localizeBookmark(b));
    bar.innerHTML = topBms.map(b => `
      <button class="bm-bar-item" data-bm-url="${esc(b.url)}" title="${esc(b.url)}">
        <span class="bm-dot"></span>
        <span>${esc(b.title)}</span>
      </button>
    `).join('') + `<button class="bm-bar-item" id="bm-bar-all" style="margin-left:auto;color:var(--accent-bright);">${esc(t('allBookmarks'))}</button>`;

    bar.querySelectorAll('[data-bm-url]').forEach(btn => {
      btn.onclick = () => window.jovqoAPI.tabNavigate(app.state.activeTabId, btn.dataset.bmUrl);
    });
    bar.querySelector('#bm-bar-all').onclick = () => window.JovqoSidebar.open('bookmarks');
  }

  function renderViewportAndSplit() {
    const state = app.state;
    const primaryTab = getActiveTab();
    const secondaryTab = getSecondaryTab();
    const splitOn = !!(state.split.active && secondaryTab);

    const container = document.getElementById('viewport-container');
    container.classList.toggle('split-vertical', state.split.orientation === 'vertical');

    const panePrimary = document.getElementById('viewport-pane-primary');
    const paneSecondary = document.getElementById('viewport-pane-secondary');
    const divider = document.getElementById('split-divider');
    const hdrPrimary = document.getElementById('split-hdr-primary');

    hdrPrimary.classList.toggle('hidden', !splitOn);
    divider.classList.toggle('hidden', !splitOn);
    paneSecondary.classList.toggle('hidden', !splitOn);

    if (splitOn) {
      panePrimary.style.flex = `${app.splitRatio} 1 0%`;
      paneSecondary.style.flex = `${1 - app.splitRatio} 1 0%`;
      const pUrl = document.getElementById('split-url-primary');
      if (document.activeElement !== pUrl) pUrl.value = primaryTab?.url || '';
      const sUrl = document.getElementById('split-url-secondary');
      if (document.activeElement !== sUrl) sUrl.value = secondaryTab?.url || '';

      const sel = document.getElementById('split-tab-select');
      sel.innerHTML = state.tabs
        .filter(tb => tb.id !== state.activeTabId)
        .map(tb => `<option value="${esc(tb.id)}" ${tb.id === secondaryTab.id ? 'selected' : ''}>${esc(tb.title || tb.url)}</option>`)
        .join('');
    } else {
      panePrimary.style.flex = '1 1 0%';
    }

    const pSlot = document.getElementById('pane-slot-primary');
    if (primaryTab && primaryTab.isInternal) {
      const sig = `${primaryTab.url}|${state.settings.language}|${state.settings.theme}|${state.settings.readerTheme}|${state.settings.readerFontSize}|${state.settings.readerFontFamily}|${state.settings.defaultSearchEngine}|${state.settings.searchSuggestEnabled}|${state.settings.translateEnabled}|${state.settings.syncConfig?.enabled}|${(state.settings.speedDials || []).length}|${state.profiles.length}|${state.bookmarksCount}|${state.settings.syncConfig?.lastSyncAt}`;
      if (app.lastInternalSignature !== sig || !pSlot.firstElementChild) {
        app.lastInternalSignature = sig;
        window.JovqoPages.renderInto(pSlot, primaryTab.url, {
          state,
          activeTabId: primaryTab.id,
          searchEngines: app.searchEngines,
          versions: app.versions
        });
      }
    } else {
      app.lastInternalSignature = '';
      pSlot.innerHTML = '';
    }

    const sSlot = document.getElementById('pane-slot-secondary');
    if (splitOn && secondaryTab && secondaryTab.isInternal) {
      const sSig = `${secondaryTab.url}|${state.settings.language}|${state.settings.theme}`;
      if (app.lastSecondarySignature !== sSig || !sSlot.firstElementChild) {
        app.lastSecondarySignature = sSig;
        window.JovqoPages.renderInto(sSlot, secondaryTab.url, {
          state,
          activeTabId: secondaryTab.id,
          searchEngines: app.searchEngines,
          versions: app.versions
        });
      }
    } else {
      app.lastSecondarySignature = '';
      sSlot.innerHTML = '';
    }

    scheduleBoundsSync();
  }

  function openProfileModal() {
    const profiles = app.state.profiles || [];
    const { close } = openModal({
      title: t('profModalTitle'),
      showCancel: false,
      bodyHtml: `
        <div style="font-size:12.5px;color:var(--text-secondary);">${esc(t('profModalDesc'))}</div>
        <div style="display:flex;flex-direction:column;gap:7px;">
          ${profiles.map(p => `
            <div class="list-row">
              <div class="profile-avatar" style="width:32px;height:32px;font-size:17px;">${esc(p.avatar)}</div>
              <div class="list-row-main">
                <div class="list-row-title">${esc(window.JovqoI18n.localizeProfileName(p))} ${p.id === app.state.profileId ? `<span class="omni-badge">${esc(t('profCurrentBadge'))}</span>` : ''}</div>
                <div class="list-row-sub">${esc(t('profIsolatedSub'))}</div>
              </div>
              <button class="btn-gold" style="padding:5px 11px;font-size:12px;" data-launch-pf="${esc(p.id)}">${esc(t('profOpenWinBtn'))}</button>
            </div>
          `).join('')}
        </div>
        <div style="display:flex;gap:8px;margin-top:4px;">
          <button class="btn-glass" style="flex:1;" id="m-open-incognito">${esc(t('profNewIncognitoBtn'))}</button>
          <button class="btn-glass" style="flex:1;" id="m-manage-pf">${esc(t('profManageBtn'))}</button>
        </div>
      `
    });
    document.querySelectorAll('[data-launch-pf]').forEach(btn => {
      btn.onclick = () => { window.jovqoAPI.profilesOpenWindow(btn.dataset.launchPf); close(); };
    });
    document.getElementById('m-open-incognito').onclick = () => { window.jovqoAPI.openIncognitoWindow(); close(); };
    document.getElementById('m-manage-pf').onclick = () => {
      close();
      window.JovqoPages.setActiveSettingsSection('profiles');
      window.jovqoAPI.tabNavigate(app.state.activeTabId, 'jovqo://settings');
    };
  }

  function openScreenshotPicker() {
    const { close } = openModal({
      title: t('shotModalTitle'),
      showCancel: true,
      bodyHtml: `
        <div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px;">
          <button class="drawer-card" id="shot-opt-region" style="align-items:center;cursor:pointer;padding:18px 10px;">
            <span style="font-size:26px;">✂️</span>
            <strong>${esc(t('shotOptRegion'))}</strong>
            <span style="font-size:11px;color:var(--text-muted);">${esc(t('shotOptRegionSub'))}</span>
          </button>
          <button class="drawer-card" id="shot-opt-visible" style="align-items:center;cursor:pointer;padding:18px 10px;">
            <span style="font-size:26px;">🖼️</span>
            <strong>${esc(t('shotOptVisible'))}</strong>
            <span style="font-size:11px;color:var(--text-muted);">${esc(t('shotOptVisibleSub'))}</span>
          </button>
          <button class="drawer-card" id="shot-opt-full" style="align-items:center;cursor:pointer;padding:18px 10px;">
            <span style="font-size:26px;">📜</span>
            <strong>${esc(t('shotOptFull'))}</strong>
            <span style="font-size:11px;color:var(--text-muted);">${esc(t('shotOptFullSub'))}</span>
          </button>
        </div>
      `
    });

    const runCapture = async (mode, startTool) => {
      close();
      await new Promise(r => setTimeout(r, 90));
      const res = await window.jovqoAPI.captureScreenshot(app.state.activeTabId, mode);
      if (res?.dataUrl) {
        window.JovqoScreenshot.open(res, { startTool });
      } else {
        toast(t('shotFailed'), 'error');
      }
    };
    document.getElementById('shot-opt-region').onclick = () => runCapture('visible', 'crop');
    document.getElementById('shot-opt-visible').onclick = () => runCapture('visible', 'pen');
    document.getElementById('shot-opt-full').onclick = () => runCapture('full', 'pen');
  }

  function showPasswordSaveBanner(payload) {
    const el = document.getElementById('pw-prompt-banner');
    el.classList.remove('hidden');
    el.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <strong style="color:var(--accent-bright);font-size:13.5px;">${esc(t('pwPromptTitle'))}</strong>
        <button class="mini-act-btn" id="pwp-no">✕</button>
      </div>
      <div style="font-size:12px;color:var(--text-secondary);">${esc(t('pwPromptSite'))}${esc(payload.origin)}<br/>${esc(t('pwPromptUser'))}<strong>${esc(payload.username)}</strong></div>
      <div style="display:flex;gap:8px;">
        <button class="btn-gold" style="flex:1;" id="pwp-yes">${esc(t('pwPromptSave'))}</button>
        <button class="btn-glass" id="pwp-ignore">${esc(t('pwPromptLater'))}</button>
      </div>
    `;
    const hide = () => { el.classList.add('hidden'); el.innerHTML = ''; };
    document.getElementById('pwp-no').onclick = hide;
    document.getElementById('pwp-ignore').onclick = hide;
    document.getElementById('pwp-yes').onclick = async () => {
      await window.jovqoAPI.vaultSave(payload);
      hide();
    };
  }

  function toggleFindBar(forceOpen) {
    const bar = document.getElementById('find-bar');
    const inp = document.getElementById('find-input');
    const willOpen = forceOpen !== undefined ? forceOpen : bar.classList.contains('hidden');
    bar.classList.toggle('hidden', !willOpen);
    scheduleBoundsSync();
    if (willOpen) {
      inp.focus();
      inp.select();
    } else {
      window.jovqoAPI.stopFindInPage(app.state.activeTabId);
      document.getElementById('find-count').textContent = '0 / 0';
    }
  }

  async function executeAction(action) {
    const tab = getActiveTab();
    switch (action) {
      case 'newTab': await window.jovqoAPI.tabCreate({ url: 'jovqo://newtab', active: true }); break;
      case 'closeTab': if (tab) await window.jovqoAPI.tabClose(tab.id); break;
      case 'reopenTab': await window.jovqoAPI.tabReopenClosed(); break;
      case 'focusOmnibox': window.JovqoOmnibox.focus(); break;
      case 'reload': if (tab) await window.jovqoAPI.tabAction(tab.id, tab.loading ? 'stop' : 'reload'); break;
      case 'hardReload': if (tab) await window.jovqoAPI.tabAction(tab.id, 'hardReload'); break;
      case 'findInPage': toggleFindBar(true); break;
      case 'bookmarkPage': {
        if (!tab || tab.isInternal) return toast(t('bmInternalWarn'));
        const exists = app.bookmarks.some(b => b.url === tab.url);
        if (exists) {
          await window.jovqoAPI.bookmarksRemove(tab.url);
          toast(t('bmRemovedToast'));
        } else {
          await window.jovqoAPI.bookmarksAdd({ title: tab.title, url: tab.url, folder: t('bmFolderDefault') });
          toast(t('bmAddedToast'));
        }
        app.bookmarks = await window.jovqoAPI.bookmarksList();
        renderToolbar();
        renderBookmarksBar();
        break;
      }
      case 'toggleBookmarksBar':
        await window.jovqoAPI.settingsUpdate({ showBookmarksBar: !app.state.settings.showBookmarksBar });
        break;
      case 'openHistory': window.JovqoSidebar.open('history'); break;
      case 'openDownloads': window.JovqoSidebar.open('downloads'); break;
      case 'newIncognito': await window.jovqoAPI.openIncognitoWindow(); break;
      case 'toggleVerticalTabs':
        await window.jovqoAPI.settingsUpdate({ tabLayout: app.state.settings.tabLayout === 'vertical' ? 'horizontal' : 'vertical' });
        break;
      case 'toggleSplitView': await window.jovqoAPI.splitToggle({}); break;
      case 'toggleSidebar':
        if (window.JovqoSidebar.isOpen()) window.JovqoSidebar.close();
        else window.JovqoSidebar.open();
        break;
      case 'toggleReaderMode': if (tab) await window.jovqoAPI.enterReaderMode(tab.id); break;
      case 'translatePage': if (tab) await window.jovqoAPI.translatePage(tab.id); break;
      case 'screenshotMenu': openScreenshotPicker(); break;
      case 'toggleDevTools': if (tab) await window.jovqoAPI.toggleDevTools(tab.id, 'detach'); break;
      case 'nextTab': {
        const i = app.state.tabs.findIndex(tb => tb.id === app.state.activeTabId);
        if (i !== -1 && app.state.tabs.length > 1) {
          await window.jovqoAPI.tabActivate(app.state.tabs[(i + 1) % app.state.tabs.length].id);
        }
        break;
      }
      case 'prevTab': {
        const i = app.state.tabs.findIndex(tb => tb.id === app.state.activeTabId);
        if (i !== -1 && app.state.tabs.length > 1) {
          await window.jovqoAPI.tabActivate(app.state.tabs[(i - 1 + app.state.tabs.length) % app.state.tabs.length].id);
        }
        break;
      }
      case 'zoomIn': if (tab) await window.jovqoAPI.tabAction(tab.id, 'zoom', (tab.zoomFactor || 1) + 0.1); break;
      case 'zoomOut': if (tab) await window.jovqoAPI.tabAction(tab.id, 'zoom', (tab.zoomFactor || 1) - 0.1); break;
      case 'zoomReset': if (tab) await window.jovqoAPI.tabAction(tab.id, 'zoom', 1); break;
      case 'openSettings': await window.jovqoAPI.tabNavigate(app.state.activeTabId, 'jovqo://settings'); break;
    }
  }

  function wireUI() {
    const I = window.JovqoIcons;
    document.getElementById('btn-new-tab').innerHTML = I.plus;
    document.getElementById('btn-reopen-tab').innerHTML = I.reopen;
    document.getElementById('btn-new-group').innerHTML = I.group;
    document.getElementById('win-min').innerHTML = I.minimize;
    document.getElementById('win-max').innerHTML = I.maximize;
    document.getElementById('win-close').innerHTML = I.close;
    document.getElementById('btn-back').innerHTML = I.back;
    document.getElementById('btn-forward').innerHTML = I.forward;
    document.getElementById('btn-reload').innerHTML = I.reload;
    document.getElementById('btn-home').innerHTML = I.home;
    document.getElementById('shield-icon').innerHTML = I.shield;
    document.getElementById('btn-translate').innerHTML = I.translate;
    document.getElementById('btn-reader').innerHTML = I.reader;
    document.getElementById('btn-bookmark-star').innerHTML = I.star;
    document.getElementById('btn-vertical-tabs').innerHTML = I.verticalTabs;
    document.getElementById('btn-split-view').innerHTML = I.split;
    document.getElementById('btn-screenshot').innerHTML = I.screenshot;
    document.getElementById('btn-downloads').innerHTML = I.download;
    document.getElementById('btn-devtools').innerHTML = I.devtools;
    document.getElementById('btn-incognito').innerHTML = I.incognito;
    document.getElementById('btn-sidebar-toggle').innerHTML = I.sidebar;
    document.getElementById('btn-settings').innerHTML = I.settings;
    document.getElementById('find-close').innerHTML = I.close;
    document.getElementById('btn-vtabs-collapse').innerHTML = I.chevronLeft;

    document.getElementById('win-min').onclick = () => window.jovqoAPI.windowControl('minimize');
    document.getElementById('win-max').onclick = () => window.jovqoAPI.windowControl('maximize');
    document.getElementById('win-close').onclick = () => window.jovqoAPI.windowControl('close');
    document.getElementById('brand-mark').onclick = () => window.jovqoAPI.tabNavigate(app.state.activeTabId, 'jovqo://about');

    document.getElementById('btn-new-tab').onclick = () => executeAction('newTab');
    document.getElementById('btn-vtabs-new').onclick = () => executeAction('newTab');
    document.getElementById('btn-reopen-tab').onclick = () => executeAction('reopenTab');
    document.getElementById('btn-new-group').onclick = () => openGroupCreateModal();
    document.getElementById('btn-profile-pill').onclick = openProfileModal;
    document.getElementById('btn-back').onclick = () => window.jovqoAPI.tabAction(app.state.activeTabId, 'back');
    document.getElementById('btn-forward').onclick = () => window.jovqoAPI.tabAction(app.state.activeTabId, 'forward');
    document.getElementById('btn-reload').onclick = () => executeAction('reload');
    document.getElementById('btn-home').onclick = () => window.jovqoAPI.tabNavigate(app.state.activeTabId, app.state.settings.homepage || 'jovqo://newtab');
    document.getElementById('btn-shield').onclick = () => window.JovqoSidebar.togglePanel('shield');
    document.getElementById('btn-zoom-pill').onclick = () => executeAction('zoomReset');
    document.getElementById('btn-translate').onclick = () => executeAction('translatePage');
    document.getElementById('btn-reader').onclick = () => executeAction('toggleReaderMode');
    document.getElementById('btn-bookmark-star').onclick = () => executeAction('bookmarkPage');
    document.getElementById('btn-vertical-tabs').onclick = () => executeAction('toggleVerticalTabs');
    document.getElementById('btn-split-view').onclick = () => executeAction('toggleSplitView');
    document.getElementById('btn-screenshot').onclick = () => executeAction('screenshotMenu');
    document.getElementById('btn-downloads').onclick = () => window.JovqoSidebar.togglePanel('downloads');
    document.getElementById('btn-devtools').onclick = () => executeAction('toggleDevTools');
    document.getElementById('btn-incognito').onclick = () => executeAction('newIncognito');
    document.getElementById('btn-sidebar-toggle').onclick = () => executeAction('toggleSidebar');
    document.getElementById('btn-settings').onclick = () => executeAction('openSettings');

    document.getElementById('vtabs-search').oninput = renderTabs;
    document.getElementById('btn-vtabs-collapse').onclick = () => {
      window.jovqoAPI.settingsUpdate({ verticalTabsCollapsed: !app.state.settings.verticalTabsCollapsed });
    };

    document.getElementById('btn-split-swap').onclick = () => window.jovqoAPI.splitSwap();
    document.getElementById('btn-split-orient').onclick = () => {
      const next = app.state.split.orientation === 'vertical' ? 'horizontal' : 'vertical';
      window.jovqoAPI.splitSetOrientation(next);
    };
    document.getElementById('btn-split-close').onclick = () => window.jovqoAPI.splitToggle({});
    document.getElementById('split-tab-select').onchange = (e) => window.jovqoAPI.splitSetSecondary(e.target.value);
    document.getElementById('split-url-primary').onkeydown = (e) => {
      if (e.key === 'Enter') window.jovqoAPI.tabNavigate(app.state.activeTabId, e.target.value.trim());
    };
    document.getElementById('split-url-secondary').onkeydown = (e) => {
      if (e.key === 'Enter') window.jovqoAPI.tabNavigate(app.state.split.secondaryTabId, e.target.value.trim());
    };

    const divider = document.getElementById('split-divider');
    divider.onmousedown = (e) => {
      e.preventDefault();
      divider.classList.add('dragging');
      const container = document.getElementById('viewport-container');
      const isVert = app.state.split.orientation === 'vertical';
      const onMove = (ev) => {
        const r = container.getBoundingClientRect();
        const ratio = isVert ? (ev.clientY - r.top) / r.height : (ev.clientX - r.left) / r.width;
        app.splitRatio = Math.max(0.2, Math.min(0.8, ratio));
        renderViewportAndSplit();
      };
      const onUp = () => {
        divider.classList.remove('dragging');
        window.removeEventListener('mousemove', onMove);
        window.removeEventListener('mouseup', onUp);
      };
      window.addEventListener('mousemove', onMove);
      window.addEventListener('mouseup', onUp);
    };

    const findInp = document.getElementById('find-input');
    findInp.oninput = () => {
      const q = findInp.value;
      if (q) window.jovqoAPI.findInPage(app.state.activeTabId, q, { forward: true, findNext: false });
      else window.jovqoAPI.stopFindInPage(app.state.activeTabId);
    };
    findInp.onkeydown = (e) => {
      if (e.key === 'Enter') window.jovqoAPI.findInPage(app.state.activeTabId, findInp.value, { forward: !e.shiftKey, findNext: true });
      else if (e.key === 'Escape') toggleFindBar(false);
    };
    document.getElementById('find-next').onclick = () => window.jovqoAPI.findInPage(app.state.activeTabId, findInp.value, { forward: true, findNext: true });
    document.getElementById('find-prev').onclick = () => window.jovqoAPI.findInPage(app.state.activeTabId, findInp.value, { forward: false, findNext: true });
    document.getElementById('find-close').onclick = () => toggleFindBar(false);

    window.addEventListener('keydown', (e) => {
      const ctrl = e.ctrlKey || e.metaKey;
      const shift = e.shiftKey;
      const alt = e.altKey;
      const k = e.key.toLowerCase();

      if (k === 'f12') { e.preventDefault(); return executeAction('toggleDevTools'); }
      if (k === 'f11') { e.preventDefault(); return window.jovqoAPI.windowControl('fullscreen'); }
      if (ctrl && !alt && !shift && k === 't') { e.preventDefault(); return executeAction('newTab'); }
      if (ctrl && !alt && !shift && k === 'w') { e.preventDefault(); return executeAction('closeTab'); }
      if (ctrl && !alt && shift && k === 't') { e.preventDefault(); return executeAction('reopenTab'); }
      if (ctrl && !alt && !shift && k === 'l') { e.preventDefault(); return executeAction('focusOmnibox'); }
      if (ctrl && !alt && !shift && k === 'r') { e.preventDefault(); return executeAction('reload'); }
      if (ctrl && !alt && shift && k === 'r') { e.preventDefault(); return executeAction('hardReload'); }
      if (ctrl && !alt && !shift && k === 'f') { e.preventDefault(); return executeAction('findInPage'); }
      if (ctrl && !alt && !shift && k === 'd') { e.preventDefault(); return executeAction('bookmarkPage'); }
      if (ctrl && !alt && shift && k === 'b') { e.preventDefault(); return executeAction('toggleBookmarksBar'); }
      if (ctrl && !alt && !shift && k === 'h') { e.preventDefault(); return executeAction('openHistory'); }
      if (ctrl && !alt && !shift && k === 'j') { e.preventDefault(); return executeAction('openDownloads'); }
      if (ctrl && !alt && shift && k === 'n') { e.preventDefault(); return executeAction('newIncognito'); }
      if (ctrl && !alt && shift && k === 'v') { e.preventDefault(); return executeAction('toggleVerticalTabs'); }
      if (ctrl && !alt && shift && k === 'e') { e.preventDefault(); return executeAction('toggleSplitView'); }
      if (ctrl && !alt && shift && k === 'p') { e.preventDefault(); return executeAction('toggleSidebar'); }
      if (ctrl && !alt && shift && k === 's') { e.preventDefault(); return executeAction('screenshotMenu'); }
      if (ctrl && !alt && !shift && k === ',') { e.preventDefault(); return executeAction('openSettings'); }
      if (ctrl && !alt && (k === '=' || k === '+')) { e.preventDefault(); return executeAction('zoomIn'); }
      if (ctrl && !alt && k === '-') { e.preventDefault(); return executeAction('zoomOut'); }
      if (ctrl && !alt && k === '0') { e.preventDefault(); return executeAction('zoomReset'); }
      if (alt && !ctrl && k === 'r') { e.preventDefault(); return executeAction('toggleReaderMode'); }
      if (alt && !ctrl && k === 't') { e.preventDefault(); return executeAction('translatePage'); }
      if (ctrl && !alt && !shift && k >= '1' && k <= '9') {
        const idx = Number(k) - 1;
        if (app.state?.tabs[idx]) {
          e.preventDefault();
          window.jovqoAPI.tabActivate(app.state.tabs[idx].id);
        }
      }
    });

    const ro = new ResizeObserver(scheduleBoundsSync);
    ro.observe(document.getElementById('viewport-container'));
    ro.observe(document.getElementById('workspace'));
    window.addEventListener('resize', scheduleBoundsSync);
  }

  function applyState(nextState) {
    app.state = nextState;
    applyTheme(nextState.settings);
    renderTabs();
    renderToolbar();
    renderBookmarksBar();
    renderViewportAndSplit();
  }

  async function boot() {
    wireUI();
    window.JovqoSidebar.init();
    window.JovqoOmnibox.init();

    const data = await window.jovqoAPI.getBootstrap();
    if (data) {
      app.bookmarks = data.bookmarks || [];
      app.searchEngines = data.searchEngines || [];
      app.versions = data.versions || {};
      applyState(data.state);
    }

    window.jovqoAPI.onStateUpdate(applyState);
    window.jovqoAPI.onToast(({ message, type }) => toast(message, type));
    window.jovqoAPI.onShortcutTrigger(({ action }) => executeAction(action));
    window.jovqoAPI.onPasswordPrompt(showPasswordSaveBanner);
    window.jovqoAPI.onFindResult(({ activeMatchOrdinal, matches }) => {
      document.getElementById('find-count').textContent = `${activeMatchOrdinal || 0} / ${matches || 0}`;
    });
    window.jovqoAPI.onDownloadUpdate(() => {
      window.JovqoSidebar.refreshIfPanel('downloads');
    });
    window.jovqoAPI.onReaderReady((article) => {
      window.JovqoPages.setReaderArticle(article);
      window.jovqoAPI.tabNavigate(app.state.activeTabId, 'jovqo://reader');
    });
  }

  document.addEventListener('DOMContentLoaded', boot);

  return Object.assign(app, {
    toast,
    openModal,
    hasModalOpen,
    getActiveTab,
    renderBookmarksBar,
    scheduleBoundsSync,
    executeAction
  });
})();
