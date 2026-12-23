/* ============================================================
   JOVQO Right Utility Sidebar — All 10 Interactive Panels
   Fully Bilingual (zh-CN / en) with Zero Residual Strings
   ============================================================ */

window.JovqoSidebar = (function () {
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const t = (k, v) => window.JovqoI18n.t(k, v);
  const lang = () => window.JovqoI18n.getLang();
  const fmtBytes = (b) => {
    const n = Number(b) || 0;
    if (n < 1024) return n + ' B';
    if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
    if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(2) + ' MB';
    return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
  };

  let isOpen = false;
  let activePanel = 'bookmarks';
  let activeWebPanelUrl = null;

  function init() {
    const iconMap = {
      bookmarks: 'bookmarks',
      history: 'history',
      downloads: 'download',
      passwords: 'key',
      extensions: 'puzzle',
      shield: 'shield',
      sync: 'sync',
      notes: 'note',
      reading: 'reader',
      webpanels: 'globe'
    };
    document.querySelectorAll('#sidebar-rail .rail-btn').forEach(btn => {
      const p = btn.dataset.panel;
      btn.innerHTML = window.JovqoIcons[iconMap[p]] || '';
      btn.onclick = () => togglePanel(p);
    });
    document.getElementById('btn-drawer-close').innerHTML = window.JovqoIcons.close;
    document.getElementById('btn-drawer-close').onclick = close;
  }

  function togglePanel(panel) {
    if (isOpen && activePanel === panel) {
      close();
      return;
    }
    open(panel);
  }

  function open(panel) {
    activePanel = panel || activePanel || 'bookmarks';
    isOpen = true;
    document.getElementById('sidebar-drawer').classList.remove('hidden');
    updateRailActive();
    render();
    window.JovqoApp?.scheduleBoundsSync();
  }

  function close() {
    isOpen = false;
    activeWebPanelUrl = null;
    window.jovqoAPI.webPanelClose();
    document.getElementById('sidebar-drawer').classList.add('hidden');
    updateRailActive();
    window.JovqoApp?.scheduleBoundsSync();
  }

  function updateRailActive() {
    document.querySelectorAll('#sidebar-rail .rail-btn').forEach(btn => {
      btn.classList.toggle('active', isOpen && btn.dataset.panel === activePanel);
    });
    document.getElementById('btn-sidebar-toggle')?.classList.toggle('active', isOpen);
  }

  function getWebPanelBounds() {
    if (!isOpen || activePanel !== 'webpanels' || !activeWebPanelUrl) return null;
    const slot = document.getElementById('web-panel-slot');
    if (!slot) return null;
    const r = slot.getBoundingClientRect();
    return { x: r.left, y: r.top, width: r.width, height: r.height };
  }

  async function render() {
    if (!isOpen) return;
    if (activePanel !== 'webpanels') {
      activeWebPanelUrl = null;
      window.jovqoAPI.webPanelClose();
    }
    document.getElementById('drawer-title').textContent = t('panel_' + activePanel);
    const body = document.getElementById('drawer-body');

    switch (activePanel) {
      case 'bookmarks': await renderBookmarks(body); break;
      case 'history': await renderHistory(body); break;
      case 'downloads': await renderDownloads(body); break;
      case 'passwords': await renderPasswords(body); break;
      case 'extensions': await renderExtensions(body); break;
      case 'shield': await renderShield(body); break;
      case 'sync': await renderSync(body); break;
      case 'notes': await renderNotes(body); break;
      case 'reading': await renderReading(body); break;
      case 'webpanels': await renderWebPanels(body); break;
    }
  }

  // ---- 1. Bookmarks Panel ----
  async function renderBookmarks(body, query = '') {
    const rawList = await window.jovqoAPI.bookmarksList();
    window.JovqoApp.bookmarks = rawList;
    window.JovqoApp.renderBookmarksBar();
    const list = rawList.map(b => window.JovqoI18n.localizeBookmark(b));
    const q = query.trim().toLowerCase();
    const filtered = q
      ? list.filter(b => (b.title || '').toLowerCase().includes(q) || (b.url || '').toLowerCase().includes(q) || (b.folder || '').toLowerCase().includes(q))
      : list;

    body.innerHTML = `
      <div style="display:flex;gap:6px;">
        <input class="glass-input" id="bm-search" style="flex:1;" placeholder="${esc(t('bmSearchPh'))}" value="${esc(query)}" />
        <button class="btn-gold" id="bm-add-cur">${esc(t('bmAddCur'))}</button>
      </div>
      <div style="display:flex;gap:6px;">
        <button class="btn-glass" style="flex:1;font-size:11.5px;" id="bm-import">${esc(t('bmImport'))}</button>
        <button class="btn-glass" style="flex:1;font-size:11.5px;" id="bm-export">${esc(t('bmExport'))}</button>
      </div>
      <div id="bm-list" style="display:flex;flex-direction:column;gap:5px;">
        ${filtered.length === 0 ? `<div style="color:var(--text-muted);font-size:12px;text-align:center;padding:24px;">${esc(t('bmEmpty'))}</div>` : ''}
        ${filtered.map(b => `
          <div class="list-row" data-open-url="${esc(b.url)}">
            <span class="bm-dot"></span>
            <div class="list-row-main">
              <div class="list-row-title">${esc(b.title)}</div>
              <div class="list-row-sub">[${esc(b.folder || t('bmFolderDefault'))}] ${esc(b.url)}</div>
            </div>
            <button class="mini-act-btn" data-del-bm="${esc(b.id)}">${esc(t('delete'))}</button>
          </div>
        `).join('')}
      </div>
    `;

    const sInput = body.querySelector('#bm-search');
    sInput.oninput = () => renderBookmarks(body, sInput.value);

    body.querySelector('#bm-add-cur').onclick = async () => {
      const tab = window.JovqoApp.getActiveTab();
      if (!tab || tab.isInternal) return window.JovqoApp.toast(t('bmInternalWarn'));
      await window.jovqoAPI.bookmarksAdd({ title: tab.title, url: tab.url, folder: t('bmFolderDefault') });
      window.JovqoApp.toast(t('bmAddedToast'));
      renderBookmarks(body, query);
    };
    body.querySelector('#bm-import').onclick = async () => { await window.jovqoAPI.bookmarksImportHtml(); renderBookmarks(body); };
    body.querySelector('#bm-export').onclick = () => window.jovqoAPI.bookmarksExportHtml();

    body.querySelectorAll('[data-open-url]').forEach(row => {
      row.onclick = (e) => {
        if (e.target.closest('[data-del-bm]')) return;
        window.jovqoAPI.tabNavigate(window.JovqoApp.state.activeTabId, row.dataset.openUrl);
      };
    });
    body.querySelectorAll('[data-del-bm]').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        await window.jovqoAPI.bookmarksRemove(btn.dataset.delBm);
        renderBookmarks(body, sInput.value);
      };
    });
  }

  // ---- 2. History Panel ----
  async function renderHistory(body, query = '') {
    const list = await window.jovqoAPI.historyList(query);
    const locale = lang() === 'en' ? 'en-US' : 'zh-CN';
    body.innerHTML = `
      <div style="display:flex;gap:6px;">
        <input class="glass-input" id="his-search" style="flex:1;" placeholder="${esc(t('hisSearchPh'))}" value="${esc(query)}" />
        <button class="btn-danger" id="his-clear" style="padding:6px 10px;font-size:11.5px;">${esc(t('hisClearBtn'))}</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:5px;">
        ${list.length === 0 ? `<div style="color:var(--text-muted);font-size:12px;text-align:center;padding:24px;">${esc(t('hisEmpty'))}</div>` : ''}
        ${list.map(h => `
          <div class="list-row" data-open-url="${esc(h.url)}">
            <div class="list-row-main">
              <div class="list-row-title">${esc(h.title || h.url)}</div>
              <div class="list-row-sub">${new Date(h.visitedAt).toLocaleString(locale)} · ${esc(h.url)}</div>
            </div>
            <button class="mini-act-btn" data-del-his="${esc(h.id)}">✕</button>
          </div>
        `).join('')}
      </div>
    `;
    const inp = body.querySelector('#his-search');
    inp.oninput = () => renderHistory(body, inp.value);
    body.querySelector('#his-clear').onclick = async () => {
      await window.jovqoAPI.historyClear('all');
      renderHistory(body, '');
    };
    body.querySelectorAll('[data-open-url]').forEach(row => {
      row.onclick = (e) => {
        if (e.target.closest('[data-del-his]')) return;
        window.jovqoAPI.tabCreate({ url: row.dataset.openUrl, active: true });
      };
    });
    body.querySelectorAll('[data-del-his]').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        await window.jovqoAPI.historyDelete(btn.dataset.delHis);
        renderHistory(body, inp.value);
      };
    });
  }

  // ---- 3. Downloads Panel ----
  async function renderDownloads(body) {
    const list = await window.jovqoAPI.downloadsList();
    body.innerHTML = `
      <div style="display:flex;justify-content:space-between;align-items:center;">
        <span style="font-size:12px;color:var(--text-secondary);">${esc(t('dlCountLabel', { n: list.length }))}</span>
        <button class="btn-glass" id="dl-clear" style="font-size:11.5px;padding:5px 10px;">${esc(t('dlClearBtn'))}</button>
      </div>
      ${list.length === 0 ? `<div style="color:var(--text-muted);font-size:12px;text-align:center;padding:30px;">${esc(t('dlEmpty'))}</div>` : ''}
      ${list.map(d => {
        const pct = d.totalBytes > 0 ? Math.min(100, Math.round((d.receivedBytes / d.totalBytes) * 100)) : (d.state === 'completed' ? 100 : 0);
        const statusText = d.state === 'completed' ? t('dlDone') : d.state === 'paused' ? t('dlPaused') : d.state === 'cancelled' ? t('dlCancelled') : d.state === 'progressing' ? `${pct}% · ${fmtBytes(d.speed)}/s` : d.state;
        return `
          <div class="drawer-card">
            <div style="display:flex;justify-content:space-between;gap:8px;">
              <div class="list-row-title" title="${esc(d.filename)}">${esc(d.filename)}</div>
              <span style="font-size:11px;color:var(--accent-bright);flex-shrink:0;">${esc(statusText)}</span>
            </div>
            <div class="progress-track"><div class="progress-fill" style="width:${pct}%"></div></div>
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:11px;color:var(--text-muted);">
              <span>${fmtBytes(d.receivedBytes)} / ${fmtBytes(d.totalBytes)}</span>
              <div style="display:flex;gap:5px;">
                ${d.state === 'progressing' ? `<button class="mini-act-btn" data-dl-act="pause" data-dl-id="${esc(d.id)}">${esc(t('dlPause'))}</button>` : ''}
                ${d.state === 'paused' ? `<button class="mini-act-btn" data-dl-act="resume" data-dl-id="${esc(d.id)}">${esc(t('dlResume'))}</button>` : ''}
                ${(d.state === 'progressing' || d.state === 'paused') ? `<button class="mini-act-btn" data-dl-act="cancel" data-dl-id="${esc(d.id)}">${esc(t('cancel'))}</button>` : ''}
                ${d.state === 'completed' ? `<button class="mini-act-btn" data-dl-act="open" data-dl-id="${esc(d.id)}">${esc(t('open'))}</button><button class="mini-act-btn" data-dl-act="folder" data-dl-id="${esc(d.id)}">${esc(t('folder'))}</button>` : ''}
              </div>
            </div>
          </div>
        `;
      }).join('')}
    `;
    body.querySelector('#dl-clear').onclick = async () => {
      await window.jovqoAPI.downloadsClear();
      renderDownloads(body);
    };
    body.querySelectorAll('[data-dl-act]').forEach(btn => {
      btn.onclick = async () => {
        await window.jovqoAPI.downloadsAction(btn.dataset.dlId, btn.dataset.dlAct);
        renderDownloads(body);
      };
    });
  }

  // ---- 4. Password Vault Panel ----
  async function renderPasswords(body, query = '') {
    const status = await window.jovqoAPI.vaultStatus();
    if (!status.unlocked) {
      body.innerHTML = `
        <div class="drawer-card" style="padding:18px;text-align:center;">
          <div style="font-size:32px;">🔐</div>
          <div style="font-weight:700;color:var(--accent-bright);">${esc(t('pwLockedTitle'))}</div>
          <div style="font-size:12px;color:var(--text-muted);">${esc(t('pwLockedDesc'))}</div>
          <input type="password" class="glass-input" id="vault-unlock-pw" placeholder="${esc(t('pwUnlockPh'))}" />
          <button class="btn-gold" id="vault-unlock-btn">${esc(t('pwUnlockBtn'))}</button>
        </div>
      `;
      body.querySelector('#vault-unlock-btn').onclick = async () => {
        const res = await window.jovqoAPI.vaultUnlock(body.querySelector('#vault-unlock-pw').value);
        if (!res.ok) return window.JovqoApp.toast(t('pwWrongMaster'), 'error');
        renderPasswords(body);
      };
      return;
    }

    const res = await window.jovqoAPI.vaultList(query);
    const items = res.items || [];
    body.innerHTML = `
      <div style="display:flex;gap:6px;">
        <input class="glass-input" id="pw-search" style="flex:1;" placeholder="${esc(t('pwSearchPh'))}" value="${esc(query)}" />
        <button class="btn-gold" id="pw-add">${esc(t('pwAddBtn'))}</button>
      </div>
      <div class="drawer-card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:12px;font-weight:700;color:var(--accent-bright);">${esc(t('pwGenTitle'))}</span>
          <button class="mini-act-btn" id="pw-gen-btn">${esc(t('pwGenBtn'))}</button>
        </div>
        <input class="glass-input" id="pw-gen-out" readonly placeholder="${esc(t('pwGenPh'))}" style="font-family:var(--font-mono);font-size:12px;" />
      </div>
      <div style="display:flex;gap:5px;flex-wrap:wrap;">
        <button class="mini-act-btn" id="pw-set-master">${esc(status.hasMasterPassword ? t('pwMasterEdit') : t('pwMasterSet'))}</button>
        ${status.hasMasterPassword ? `<button class="mini-act-btn" id="pw-lock">${esc(t('pwLockNow'))}</button>` : ''}
        <button class="mini-act-btn" id="pw-export">${esc(t('pwExport'))}</button>
        <button class="mini-act-btn" id="pw-import">${esc(t('pwImport'))}</button>
      </div>
      <div style="display:flex;flex-direction:column;gap:6px;">
        ${items.length === 0 ? `<div style="color:var(--text-muted);font-size:12px;text-align:center;padding:20px;">${esc(t('pwEmpty'))}</div>` : ''}
        ${items.map(it => `
          <div class="drawer-card">
            <div class="list-row-title">${esc(it.title || it.origin)}</div>
            <div class="list-row-sub">${esc(it.origin)}</div>
            <div style="font-size:12px;color:var(--accent-bright);">${esc(t('pwUserLabel'))}${esc(it.username)}</div>
            <div style="display:flex;gap:5px;">
              <button class="mini-act-btn" data-cp-u="${esc(it.username)}">${esc(t('pwCopyUser'))}</button>
              <button class="mini-act-btn" data-cp-p="${esc(it.password)}">${esc(t('pwCopyPass'))}</button>
              <button class="mini-act-btn" data-del-pw="${esc(it.id)}" style="margin-left:auto;color:#ff9c9c;">${esc(t('delete'))}</button>
            </div>
          </div>
        `).join('')}
      </div>
    `;

    body.querySelector('#pw-search').oninput = (e) => renderPasswords(body, e.target.value);
    body.querySelector('#pw-gen-btn').onclick = async () => {
      const generated = await window.jovqoAPI.vaultGenerate({ length: 18 });
      body.querySelector('#pw-gen-out').value = generated;
      navigator.clipboard?.writeText(generated).catch(() => {});
      window.JovqoApp.toast(t('pwGenToast'));
    };
    body.querySelector('#pw-add').onclick = () => {
      const tab = window.JovqoApp.getActiveTab();
      let defOrigin = 'https://';
      try { if (tab && !tab.isInternal) defOrigin = new URL(tab.url).origin; } catch (_) {}
      window.JovqoApp.openModal({
        title: t('pwAddModalTitle'),
        bodyHtml: `
          <input class="glass-input" id="m-pw-origin" placeholder="${esc(t('pwOriginPh'))}" value="${esc(defOrigin)}" />
          <input class="glass-input" id="m-pw-title" placeholder="${esc(t('pwTitlePh'))}" value="${esc(tab?.title || '')}" />
          <input class="glass-input" id="m-pw-user" placeholder="${esc(t('pwUserPh'))}" />
          <input class="glass-input" id="m-pw-pass" type="password" placeholder="${esc(t('pwPassPh'))}" />
        `,
        onConfirm: async () => {
          const origin = document.getElementById('m-pw-origin').value.trim();
          const title = document.getElementById('m-pw-title').value.trim();
          const username = document.getElementById('m-pw-user').value.trim();
          const password = document.getElementById('m-pw-pass').value;
          if (!origin || !username || !password) return false;
          await window.jovqoAPI.vaultSave({ origin, title, username, password });
          renderPasswords(body, query);
          return true;
        }
      });
    };
    body.querySelector('#pw-set-master').onclick = () => {
      window.JovqoApp.openModal({
        title: status.hasMasterPassword ? t('pwMasterModalEditTitle') : t('pwMasterModalSetTitle'),
        bodyHtml: `
          ${status.hasMasterPassword ? `<input class="glass-input" id="m-cur-mp" type="password" placeholder="${esc(t('pwCurMasterPh'))}" />` : ''}
          <input class="glass-input" id="m-new-mp" type="password" placeholder="${esc(t('pwNewMasterPh'))}" />
        `,
        onConfirm: async () => {
          const cur = document.getElementById('m-cur-mp')?.value || '';
          const next = document.getElementById('m-new-mp').value;
          const r = await window.jovqoAPI.vaultSetMaster(next, cur);
          if (!r.ok) { window.JovqoApp.toast(t('pwWrongMaster'), 'error'); return false; }
          window.JovqoApp.toast(t(next ? 'pwMasterSetToast' : 'pwMasterClearToast'));
          renderPasswords(body);
          return true;
        }
      });
    };
    body.querySelector('#pw-lock')?.addEventListener('click', async () => {
      await window.jovqoAPI.vaultLock();
      renderPasswords(body);
    });
    body.querySelector('#pw-export').onclick = () => window.jovqoAPI.vaultExport('jovqo-vault-key');
    body.querySelector('#pw-import').onclick = async () => { await window.jovqoAPI.vaultImport('jovqo-vault-key'); renderPasswords(body); };

    body.querySelectorAll('[data-cp-u]').forEach(b => {
      b.onclick = () => { navigator.clipboard?.writeText(b.dataset.cpU); window.JovqoApp.toast(t('pwCopiedUser')); };
    });
    body.querySelectorAll('[data-cp-p]').forEach(b => {
      b.onclick = () => { navigator.clipboard?.writeText(b.dataset.cpP); window.JovqoApp.toast(t('pwCopiedPass')); };
    });
    body.querySelectorAll('[data-del-pw]').forEach(b => {
      b.onclick = async () => { await window.jovqoAPI.vaultRemove(b.dataset.delPw); renderPasswords(body, query); };
    });
  }

  // ---- 5. Chrome Extensions Panel ----
  async function renderExtensions(body) {
    const list = await window.jovqoAPI.extensionsList();
    body.innerHTML = `
      <div style="display:flex;gap:6px;">
        <button class="btn-gold" style="flex:1;font-size:12px;" id="ext-load-dir">${esc(t('extLoadDir'))}</button>
        <button class="btn-glass" style="flex:1;font-size:12px;" id="ext-load-pkg">${esc(t('extLoadPkg'))}</button>
      </div>
      <div style="font-size:11.5px;color:var(--text-muted);line-height:1.5;">${esc(t('extHonestNote'))}</div>
      ${list.length === 0 ? `<div style="text-align:center;color:var(--text-muted);padding:24px;">${esc(t('extEmpty'))}</div>` : ''}
      ${list.map(ext => `
        <div class="drawer-card">
          <div style="display:flex;align-items:center;gap:9px;">
            ${ext.iconUrl ? `<img src="${esc(ext.iconUrl)}" style="width:28px;height:28px;border-radius:7px;" />` : '<div style="width:28px;height:28px;border-radius:7px;background:var(--accent-soft);display:flex;align-items:center;justify-content:center;">🧩</div>'}
            <div class="list-row-main">
              <div class="list-row-title">${esc(window.JovqoI18n.localizeExtensionName(ext))} <span style="font-size:10.5px;color:var(--text-muted);">v${esc(ext.version)} (MV${ext.manifestVersion})</span></div>
              <div class="list-row-sub">${esc(window.JovqoI18n.localizeExtensionDesc(ext))}</div>
            </div>
            <label class="switch">
              <input type="checkbox" data-ext-toggle="${esc(ext.uid)}" ${ext.enabled ? 'checked' : ''} />
              <span class="slider"></span>
            </label>
          </div>
          ${ext.lastError ? `<div style="font-size:11px;color:#ff9c9c;">${esc(t('extLoadErrorPrefix'))}${esc(ext.lastError)}</div>` : ''}
          <div style="display:flex;gap:5px;flex-wrap:wrap;">
            ${ext.popupUrl && ext.enabled ? `<button class="mini-act-btn" data-ext-popup="${esc(ext.uid)}">${esc(t('extOpenPopup'))}</button>` : ''}
            <button class="mini-act-btn" data-ext-reload="${esc(ext.uid)}">${esc(t('extReload'))}</button>
            <button class="mini-act-btn" data-ext-del="${esc(ext.uid)}" style="color:#ff9c9c;margin-left:auto;">${esc(t('remove'))}</button>
          </div>
        </div>
      `).join('')}
    `;
    body.querySelector('#ext-load-dir').onclick = async () => {
      const r = await window.jovqoAPI.extensionsInstallUnpacked();
      if (r?.error) window.JovqoApp.toast(r.error, 'error');
      renderExtensions(body);
    };
    body.querySelector('#ext-load-pkg').onclick = async () => {
      const r = await window.jovqoAPI.extensionsInstallPackage();
      if (r?.error) window.JovqoApp.toast(r.error, 'error');
      renderExtensions(body);
    };
    body.querySelectorAll('[data-ext-toggle]').forEach(chk => {
      chk.onchange = async () => { await window.jovqoAPI.extensionsToggle(chk.dataset.extToggle, chk.checked); renderExtensions(body); };
    });
    body.querySelectorAll('[data-ext-reload]').forEach(b => {
      b.onclick = async () => { await window.jovqoAPI.extensionsReload(b.dataset.extReload); renderExtensions(body); };
    });
    body.querySelectorAll('[data-ext-del]').forEach(b => {
      b.onclick = async () => { await window.jovqoAPI.extensionsRemove(b.dataset.extDel); renderExtensions(body); };
    });
    body.querySelectorAll('[data-ext-popup]').forEach(b => {
      b.onclick = () => window.jovqoAPI.extensionsOpenPopup(b.dataset.extPopup, b.getBoundingClientRect().toJSON());
    });
  }

  // ---- 6. AdBlock & Tracker Shield Panel ----
  async function renderShield(body) {
    const info = await window.jovqoAPI.shieldGetInfo(window.JovqoApp.state.activeTabId);
    const domains = Object.entries(info.tabStats?.domains || {}).sort((a, b) => b[1] - a[1]);

    body.innerHTML = `
      <div class="drawer-card" style="text-align:center;padding:16px;">
        <div style="font-size:12px;color:var(--text-secondary);">${esc(t('shPageBlockedLabel'))}</div>
        <div style="font-size:34px;font-weight:800;color:var(--accent-bright);">${info.tabStats?.count || 0}</div>
        <div style="font-size:11.5px;color:var(--text-muted);">${esc(t('shTotalStats', { t: info.totalBlocked, r: info.builtinRuleCount }))}</div>
        ${info.host ? `<button class="${info.siteAllowed ? 'btn-gold' : 'btn-glass'}" id="sh-site-toggle" style="margin-top:6px;">${esc(info.siteAllowed ? t('shResumeSite', { h: info.host }) : t('shPauseSite', { h: info.host }))}</button>` : ''}
      </div>

      <div class="drawer-card">
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:12.5px;font-weight:600;">${esc(t('shGlobalAd'))}</span>
          <label class="switch"><input type="checkbox" id="sh-global-ad" ${info.enabled ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        <div style="display:flex;justify-content:space-between;align-items:center;">
          <span style="font-size:12.5px;font-weight:600;">${esc(t('shGlobalTr'))}</span>
          <label class="switch"><input type="checkbox" id="sh-global-tr" ${info.trackerProtection ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
      </div>

      ${domains.length > 0 ? `
        <div class="drawer-card">
          <div style="font-size:12px;font-weight:700;color:var(--accent-bright);">${esc(t('shDomainsTitle'))}</div>
          ${domains.slice(0, 12).map(([h, c]) => `
            <div style="display:flex;justify-content:space-between;font-size:11.5px;">
              <span style="color:var(--text-secondary);overflow:hidden;text-overflow:ellipsis;">${esc(h)}</span>
              <span style="color:var(--accent-bright);font-weight:700;">×${c}</span>
            </div>
          `).join('')}
        </div>
      ` : ''}

      <div class="drawer-card">
        <div style="font-size:12px;font-weight:700;color:var(--accent-bright);">${esc(t('shCustomRulesTitle'))}</div>
        <textarea class="glass-input" id="sh-custom-rules" rows="5" style="resize:vertical;font-family:var(--font-mono);font-size:11.5px;" placeholder="||ads.example.com^&#10;@@||allow.example.com^&#10;/banner_ad/">${esc((info.customRules || []).join('\n'))}</textarea>
        <button class="btn-gold" id="sh-save-rules">${esc(t('shSaveRulesBtn'))}</button>
      </div>
    `;

    body.querySelector('#sh-site-toggle')?.addEventListener('click', async () => {
      await window.jovqoAPI.shieldToggleSite(info.host);
      renderShield(body);
    });
    body.querySelector('#sh-global-ad').onchange = async (e) => {
      await window.jovqoAPI.settingsUpdate({ adblockEnabled: e.target.checked });
      renderShield(body);
    };
    body.querySelector('#sh-global-tr').onchange = async (e) => {
      await window.jovqoAPI.settingsUpdate({ trackerProtection: e.target.checked });
      renderShield(body);
    };
    body.querySelector('#sh-save-rules').onclick = async () => {
      const lines = body.querySelector('#sh-custom-rules').value.split(/\r?\n/).map(x => x.trim()).filter(Boolean);
      await window.jovqoAPI.shieldSetCustomRules(lines);
      window.JovqoApp.toast(t('shSavedRulesToast', { n: lines.length }));
    };
  }

  // ---- 7. Sync Panel ----
  async function renderSync(body) {
    const s = window.JovqoApp.state.settings;
    const cfg = s.syncConfig || {};
    body.innerHTML = `
      <div class="drawer-card">
        <div style="font-size:13px;font-weight:700;color:var(--accent-bright);">${esc(t('syCurrentStatus'))}</div>
        <div style="font-size:12px;color:var(--text-secondary);">${esc(window.JovqoI18n.localizeSyncStatus(cfg.lastSyncStatus))}</div>
        <div style="font-size:11.5px;color:var(--text-muted);">${esc(t('syChannelMode', { m: cfg.mode || 'local-folder' }))}</div>
        <button class="btn-gold" id="sb-sync-now" style="margin-top:4px;">${esc(t('syRunNow'))}</button>
      </div>
      <div class="drawer-card">
        <div style="font-size:12.5px;font-weight:600;">${esc(t('sySnapshotTitle'))}</div>
        <input type="password" class="glass-input" id="sb-sync-pass" placeholder="${esc(t('sySnapshotPassPh'))}" value="${esc(cfg.syncPassphrase || '')}" />
        <div style="display:flex;gap:6px;">
          <button class="btn-glass" style="flex:1;" id="sb-sync-exp">${esc(t('sySnapshotExp'))}</button>
          <button class="btn-glass" style="flex:1;" id="sb-sync-imp">${esc(t('sySnapshotImp'))}</button>
        </div>
      </div>
      <button class="btn-glass" id="sb-sync-full">${esc(t('syOpenFull'))}</button>
    `;
    body.querySelector('#sb-sync-now').onclick = async () => {
      await window.jovqoAPI.syncRun();
      renderSync(body);
    };
    body.querySelector('#sb-sync-exp').onclick = () => window.jovqoAPI.syncExportFile(body.querySelector('#sb-sync-pass').value);
    body.querySelector('#sb-sync-imp').onclick = async () => {
      await window.jovqoAPI.syncImportFile(body.querySelector('#sb-sync-pass').value);
      renderSync(body);
    };
    body.querySelector('#sb-sync-full').onclick = () => {
      window.JovqoPages.setActiveSettingsSection('sync');
      window.jovqoAPI.tabNavigate(window.JovqoApp.state.activeTabId, 'jovqo://settings');
    };
  }

  // ---- 8. Scratchpad Notes Panel ----
  async function renderNotes(body) {
    const notes = await window.jovqoAPI.notesList();
    const locale = lang() === 'en' ? 'en-US' : 'zh-CN';
    const displayNote = (n) => {
      if (lang() === 'en' && n.id === 'note-welcome') {
        return {
          ...n,
          title: 'Welcome to JOVQO Browser',
          content: 'JOVQO Browser (Jupiter) — Author: JOVQO.\n\nShortcuts:\n• Ctrl+Shift+V: Toggle Vertical / Horizontal Tabs\n• Ctrl+Shift+E: Toggle Split View\n• Ctrl+Shift+S: Screenshot & Annotation Studio\n• Alt+R: Reader Mode\n• Alt+T: Translate Page (opt-in in Settings)\n• Hold Right-Click & Drag: Mouse Gestures'
        };
      }
      return n;
    };

    body.innerHTML = `
      <button class="btn-gold" id="note-new">${esc(t('noteNewBtn'))}</button>
      ${notes.map(rawN => {
        const n = displayNote(rawN);
        return `
        <div class="drawer-card">
          <input class="glass-input" data-note-title="${esc(n.id)}" value="${esc(n.title)}" style="font-weight:700;padding:5px 8px;" />
          <textarea class="glass-input" data-note-body="${esc(n.id)}" rows="4" style="resize:vertical;font-size:12px;">${esc(n.content)}</textarea>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span style="font-size:10.5px;color:var(--text-muted);">${new Date(n.updatedAt).toLocaleTimeString(locale)}</span>
            <div style="display:flex;gap:5px;">
              <button class="mini-act-btn" data-note-save="${esc(n.id)}">${esc(t('save'))}</button>
              <button class="mini-act-btn" data-note-del="${esc(n.id)}" style="color:#ff9c9c;">${esc(t('delete'))}</button>
            </div>
          </div>
        </div>
      `;
      }).join('')}
    `;
    body.querySelector('#note-new').onclick = async () => {
      await window.jovqoAPI.notesSave({ title: t('noteDefaultTitle'), content: '' });
      renderNotes(body);
    };
    body.querySelectorAll('[data-note-save]').forEach(btn => {
      btn.onclick = async () => {
        const id = btn.dataset.noteSave;
        const title = body.querySelector(`[data-note-title="${id}"]`).value;
        const content = body.querySelector(`[data-note-body="${id}"]`).value;
        await window.jovqoAPI.notesSave({ id, title, content });
        window.JovqoApp.toast(t('noteSavedToast'));
      };
    });
    body.querySelectorAll('[data-note-del]').forEach(btn => {
      btn.onclick = async () => {
        await window.jovqoAPI.notesDelete(btn.dataset.noteDel);
        renderNotes(body);
      };
    });
  }

  // ---- 9. Reading List Panel ----
  async function renderReading(body) {
    const items = await window.jovqoAPI.readingListGet();
    body.innerHTML = `
      <button class="btn-gold" id="rl-add-cur">${esc(t('rlAddCur'))}</button>
      ${items.length === 0 ? `<div style="color:var(--text-muted);font-size:12px;text-align:center;padding:24px;">${esc(t('rlEmpty'))}</div>` : ''}
      ${items.map(r => `
        <div class="drawer-card" style="${r.read ? 'opacity:0.6;' : ''}">
          <div class="list-row-title" style="cursor:pointer;${r.read ? 'text-decoration:line-through;' : ''}" data-rl-open="${esc(r.url)}">${esc(r.title)}</div>
          <div class="list-row-sub">${esc(r.url)}</div>
          <div style="display:flex;gap:6px;">
            <button class="mini-act-btn" data-rl-toggle="${esc(r.id)}">${esc(r.read ? t('rlMarkUnread') : t('rlMarkRead'))}</button>
            <button class="mini-act-btn" data-rl-del="${esc(r.id)}" style="color:#ff9c9c;margin-left:auto;">${esc(t('remove'))}</button>
          </div>
        </div>
      `).join('')}
    `;
    body.querySelector('#rl-add-cur').onclick = async () => {
      const tab = window.JovqoApp.getActiveTab();
      if (!tab || tab.isInternal) return window.JovqoApp.toast(t('rlOpenPageWarn'));
      await window.jovqoAPI.readingListAdd({ title: tab.title, url: tab.url });
      renderReading(body);
    };
    body.querySelectorAll('[data-rl-open]').forEach(el => {
      el.onclick = () => window.jovqoAPI.tabCreate({ url: el.dataset.rlOpen, active: true });
    });
    body.querySelectorAll('[data-rl-toggle]').forEach(el => {
      el.onclick = async () => { await window.jovqoAPI.readingListToggle(el.dataset.rlToggle); renderReading(body); };
    });
    body.querySelectorAll('[data-rl-del]').forEach(el => {
      el.onclick = async () => { await window.jovqoAPI.readingListRemove(el.dataset.rlDel); renderReading(body); };
    });
  }

  // ---- 10. Sidebar Web Panels ----
  async function renderWebPanels(body) {
    const panels = await window.jovqoAPI.webPanelsList();
    const locTitle = (p) => (lang() === 'en' && p.title === '必应搜索' ? 'Bing Search' : p.title);
    body.innerHTML = `
      <div style="display:flex;gap:5px;flex-wrap:wrap;">
        ${panels.map(p => `
          <button class="btn-glass" data-wp-open="${esc(p.url)}" style="${activeWebPanelUrl === p.url ? 'border-color:var(--accent-bright);color:var(--accent-bright);' : ''}padding:5px 10px;font-size:12px;">
            ${esc(p.icon)} ${esc(locTitle(p))}
          </button>
        `).join('')}
        <button class="btn-gold" id="wp-add" style="padding:5px 10px;font-size:12px;">${esc(t('wpAddBtn'))}</button>
      </div>
      <div class="web-panel-slot" id="web-panel-slot">
        ${activeWebPanelUrl ? '' : `<div style="height:100%;display:flex;align-items:center;justify-content:center;color:var(--text-muted);font-size:12.5px;padding:20px;text-align:center;">${esc(t('wpPlaceholder'))}</div>`}
      </div>
    `;
    body.querySelectorAll('[data-wp-open]').forEach(btn => {
      btn.onclick = () => {
        activeWebPanelUrl = btn.dataset.wpOpen;
        renderWebPanels(body);
        requestAnimationFrame(() => {
          const b = getWebPanelBounds();
          if (b) window.jovqoAPI.webPanelOpen(activeWebPanelUrl, b);
        });
      };
    });
    body.querySelector('#wp-add').onclick = () => {
      window.JovqoApp.openModal({
        title: t('wpAddModalTitle'),
        bodyHtml: `
          <input class="glass-input" id="m-wp-title" placeholder="${esc(t('wpTitlePh'))}" />
          <input class="glass-input" id="m-wp-url" placeholder="https://..." />
        `,
        onConfirm: async () => {
          const title = document.getElementById('m-wp-title').value.trim();
          let url = document.getElementById('m-wp-url').value.trim();
          if (!title || !url) return false;
          if (!/^https?:\/\//i.test(url)) url = 'https://' + url;
          await window.jovqoAPI.webPanelsAdd({ title, url, icon: '🌐' });
          renderWebPanels(body);
          return true;
        }
      });
    };

    if (activeWebPanelUrl) {
      requestAnimationFrame(() => {
        const b = getWebPanelBounds();
        if (b) window.jovqoAPI.webPanelOpen(activeWebPanelUrl, b);
      });
    }
  }

  function refreshIfPanel(panel) {
    if (isOpen && activePanel === panel) render();
  }

  function refreshIfOpen() {
    if (isOpen) render();
  }

  return { init, open, close, togglePanel, render, refreshIfPanel, refreshIfOpen, getWebPanelBounds, isOpen: () => isOpen };
})();
