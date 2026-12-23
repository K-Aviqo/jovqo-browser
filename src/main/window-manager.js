const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const https = require('https');
const http = require('http');
const {
  app,
  BrowserWindow,
  WebContentsView,
  session,
  ipcMain,
  Menu,
  dialog,
  shell,
  clipboard,
  nativeImage
} = require('electron');
const { tm, internalTitle } = require('./i18n-main');
const ota = require('./ota');

const INTERNAL_PAGES = new Set([
  'jovqo://newtab',
  'jovqo://settings',
  'jovqo://bookmarks',
  'jovqo://history',
  'jovqo://downloads',
  'jovqo://passwords',
  'jovqo://extensions',
  'jovqo://sync',
  'jovqo://reader',
  'jovqo://about'
]);

function isInternalUrl(url) {
  if (!url) return true;
  return url.startsWith('jovqo://');
}

class WindowManager {
  constructor({ store, vault, adblock, extensions, translator, syncEngine, appRootDir }) {
    this.store = store;
    this.vault = vault;
    this.adblock = adblock;
    this.extensions = extensions;
    this.translator = translator;
    this.syncEngine = syncEngine;
    this.appRootDir = appRootDir;

    this.windows = new Map(); // windowId -> WindowContext
    this.wcToTab = new Map(); // webContents.id -> { ctx, tab }
    this.activeDownloads = new Map(); // downloadId -> { item, ctx, record }

    this.adblock.onStatsUpdate = (wcId, stats) => {
      const ref = this.wcToTab.get(wcId);
      if (ref) {
        ref.tab.blockedCount = stats.count;
        this._emitState(ref.ctx);
      }
    };

    this._registerIpcHandlers();
  }

  _getSessionFor(profileId, isIncognito) {
    if (isIncognito) {
      const partition = `jovqo_incognito_${crypto.randomBytes(6).toString('hex')}`;
      return session.fromPartition(partition, { cache: false });
    }
    return session.fromPartition(`persist:jovqo_${profileId}`);
  }

  _configureSession(ses, profileId, isIncognito) {
    // Set clean modern Chrome-compatible User-Agent (without Electron token so sites don't block login)
    const chromeVer = process.versions.chrome || '134.0.0.0';
    const ua = `Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/${chromeVer} Safari/537.36 JOVQO/1.0`;
    ses.setUserAgent(ua);

    // Attach AdBlock & Tracker Shield
    this.adblock.attachToSession(ses, profileId, (wcId) => {
      const ref = this.wcToTab.get(wcId);
      return ref?.tab?.url || '';
    });

    // Download Manager interception
    if (!ses._jovqoDownloadAttached) {
      ses._jovqoDownloadAttached = true;
      ses.on('will-download', (event, item, webContents) => {
        const ref = this.wcToTab.get(webContents.id);
        const ctx = ref?.ctx || Array.from(this.windows.values())[0];
        if (!ctx) return;

        const settings = this.store.getSettings(ctx.profileId);
        const defaultDir = settings.downloadDir && fs.existsSync(settings.downloadDir)
          ? settings.downloadDir
          : app.getPath('downloads');

        let filename = item.getFilename() || 'download';
        let savePath = path.join(defaultDir, filename);
        // Avoid overwriting existing files silently
        if (fs.existsSync(savePath)) {
          const ext = path.extname(filename);
          const base = path.basename(filename, ext);
          let n = 1;
          while (fs.existsSync(path.join(defaultDir, `${base} (${n})${ext}`))) n++;
          savePath = path.join(defaultDir, `${base} (${n})${ext}`);
          filename = path.basename(savePath);
        }
        item.setSavePath(savePath);

        const id = 'dl_' + crypto.randomBytes(5).toString('hex');
        const startedAt = Date.now();
        let lastBytes = 0;
        let lastTick = startedAt;

        const record = {
          id,
          filename,
          url: item.getURL(),
          savePath,
          mimeType: item.getMimeType(),
          totalBytes: item.getTotalBytes(),
          receivedBytes: 0,
          speed: 0,
          state: 'progressing',
          paused: false,
          startedAt,
          completedAt: 0
        };

        this.activeDownloads.set(id, { item, ctx, record });
        if (!ctx.isIncognito) this.store.upsertDownload(ctx.profileId, record);
        else ctx.incognitoDownloads.unshift(record);
        this._sendToWindow(ctx, 'browser:download-update', record);
        this._toast(ctx, `开始下载: ${filename}`);

        item.on('updated', (_ev, state) => {
          const now = Date.now();
          const dt = Math.max(0.1, (now - lastTick) / 1000);
          const curBytes = item.getReceivedBytes();
          record.receivedBytes = curBytes;
          record.totalBytes = item.getTotalBytes();
          record.paused = item.isPaused();
          record.state = record.paused ? 'paused' : (state === 'interrupted' ? 'interrupted' : 'progressing');
          record.speed = Math.max(0, Math.round((curBytes - lastBytes) / dt));
          lastBytes = curBytes;
          lastTick = now;
          if (!ctx.isIncognito) this.store.upsertDownload(ctx.profileId, record);
          this._sendToWindow(ctx, 'browser:download-update', record);
        });

        item.once('done', (_ev, state) => {
          record.receivedBytes = item.getReceivedBytes();
          record.totalBytes = item.getTotalBytes() || record.receivedBytes;
          record.state = state; // 'completed' | 'cancelled' | 'interrupted'
          record.paused = false;
          record.speed = 0;
          record.completedAt = Date.now();
          this.activeDownloads.delete(id);
          if (!ctx.isIncognito) this.store.upsertDownload(ctx.profileId, record);
          this._sendToWindow(ctx, 'browser:download-update', record);
          if (state === 'completed') {
            this._toast(ctx, `下载完成: ${filename}`);
          }
        });
      });
    }
  }

  async createBrowserWindow({ profileId, isIncognito = false, initialUrl = null } = {}) {
    const targetProfileId = profileId || this.store.getActiveProfileId();
    const ses = this._getSessionFor(targetProfileId, isIncognito);
    this._configureSession(ses, targetProfileId, isIncognito);

    // Load Chrome extensions for normal profiles
    if (!isIncognito) {
      await this.extensions.initSessionExtensions(ses, targetProfileId).catch((err) => {
        console.error('[WindowManager] Extension init warning:', err.message);
      });
    }

    const iconPath = path.join(this.appRootDir, 'assets', 'icon.png');
    const win = new BrowserWindow({
      width: 1400,
      height: 880,
      minWidth: 920,
      minHeight: 620,
      frame: false,
      backgroundColor: '#071913',
      icon: fs.existsSync(iconPath) ? iconPath : undefined,
      title: isIncognito ? 'JOVQO — 无痕隐私窗口' : 'JOVQO Browser',
      webPreferences: {
        preload: path.join(__dirname, 'preload-ui.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false
      }
    });

    const ctx = {
      id: win.id,
      win,
      profileId: targetProfileId,
      isIncognito,
      session: ses,
      tabs: [],
      groups: [],
      activeTabId: null,
      closedTabsStack: [],
      split: {
        active: false,
        orientation: 'horizontal',
        secondaryTabId: null
      },
      viewportBounds: {
        primary: { x: 0, y: 120, width: 1200, height: 700 },
        secondary: null
      },
      overlayActive: false,
      webPanelView: null,
      webPanelUrl: null,
      extPopupWindow: null,
      incognitoDownloads: [],
      readerArticle: null
    };

    this.windows.set(win.id, ctx);

    win.on('maximize', () => this._emitState(ctx));
    win.on('unmaximize', () => this._emitState(ctx));
    win.on('enter-full-screen', () => this._emitState(ctx));
    win.on('leave-full-screen', () => this._emitState(ctx));

    win.on('closed', () => {
      // Save session tabs for non-incognito windows
      if (!ctx.isIncognito) {
        this._saveSessionTabs(ctx);
      }
      for (const tab of ctx.tabs) {
        this._destroyTabView(ctx, tab);
      }
      if (ctx.webPanelView) {
        try { ctx.webPanelView.webContents.close(); } catch (_) {}
        ctx.webPanelView = null;
      }
      if (ctx.extPopupWindow && !ctx.extPopupWindow.isDestroyed()) {
        ctx.extPopupWindow.close();
      }
      this.windows.delete(win.id);
    });

    await win.loadFile(path.join(this.appRootDir, 'src', 'renderer', 'index.html'));

    // Restore session or open initial tab
    const settings = this.store.getSettings(targetProfileId);
    if (initialUrl) {
      this._createTab(ctx, { url: initialUrl, active: true });
    } else if (!isIncognito && settings.restoreSessionOnStart) {
      const saved = this.store.getProfileData(targetProfileId).sessionTabs;
      if (saved && Array.isArray(saved.tabs) && saved.tabs.length > 0) {
        ctx.groups = Array.isArray(saved.groups) ? saved.groups : [];
        let activeId = null;
        for (const st of saved.tabs.slice(0, 20)) {
          const t = this._createTab(ctx, {
            url: st.url || 'jovqo://newtab',
            title: st.title,
            pinned: !!st.pinned,
            groupId: st.groupId || null,
            active: false,
            lazy: true
          });
          if (st.id === saved.activeTabId) activeId = t.id;
        }
        this._activateTab(ctx, activeId || ctx.tabs[0].id);
      } else {
        this._createTab(ctx, { url: settings.homepage || 'jovqo://newtab', active: true });
      }
    } else {
      this._createTab(ctx, { url: 'jovqo://newtab', active: true });
    }

    this._emitState(ctx);
    return ctx;
  }

  _saveSessionTabs(ctx) {
    try {
      const data = this.store.getProfileData(ctx.profileId);
      data.sessionTabs = {
        activeTabId: ctx.activeTabId,
        groups: ctx.groups,
        tabs: ctx.tabs.map(t => ({
          id: t.id,
          url: t.url,
          title: t.title,
          pinned: t.pinned,
          groupId: t.groupId
        }))
      };
      this.store.saveProfileKey(ctx.profileId, 'sessionTabs');
    } catch (_) {}
  }

  _sendToWindow(ctx, channel, payload) {
    if (ctx && ctx.win && !ctx.win.isDestroyed()) {
      ctx.win.webContents.send(channel, payload);
    }
  }

  _toast(ctx, message, type = 'info') {
    this._sendToWindow(ctx, 'browser:toast', { message, type, ts: Date.now() });
  }

  _serializeState(ctx) {
    const profile = this.store.getProfile(ctx.profileId);
    const settings = this.store.getSettings(ctx.profileId);
    return {
      windowId: ctx.id,
      profileId: ctx.profileId,
      profile,
      profiles: this.store.getProfiles(),
      isIncognito: ctx.isIncognito,
      isMaximized: !ctx.win.isDestroyed() && ctx.win.isMaximized(),
      isFullScreen: !ctx.win.isDestroyed() && ctx.win.isFullScreen(),
      activeTabId: ctx.activeTabId,
      split: { ...ctx.split },
      groups: ctx.groups,
      tabs: ctx.tabs.map(t => ({
        id: t.id,
        url: t.url,
        title: t.title,
        favicon: t.favicon,
        loading: t.loading,
        canGoBack: t.canGoBack,
        canGoForward: t.canGoForward,
        pinned: t.pinned,
        muted: t.muted,
        audible: t.audible,
        groupId: t.groupId,
        zoomFactor: t.zoomFactor,
        isInternal: isInternalUrl(t.url),
        blockedCount: t.blockedCount || 0,
        translated: !!t.translated
      })),
      settings,
      extensions: ctx.isIncognito ? [] : this.extensions.list(ctx.session, ctx.profileId),
      bookmarksCount: this.store.getBookmarks(ctx.profileId).length,
      canReopenTab: ctx.closedTabsStack.length > 0
    };
  }

  _emitState(ctx) {
    if (!ctx || !ctx.win || ctx.win.isDestroyed()) return;
    this._sendToWindow(ctx, 'browser:state', this._serializeState(ctx));
  }

  _resolveInputToUrl(profileId, rawInput) {
    const input = String(rawInput || '').trim();
    if (!input) return 'jovqo://newtab';
    if (input.startsWith('jovqo://') || input.startsWith('chrome-extension://') || input.startsWith('file://') || input.startsWith('about:')) {
      return input;
    }

    const engines = this.store.getSearchEngines(profileId);
    const settings = this.store.getSettings(profileId);

    // Keyword search syntax: "@bd react" or "g react"
    const kwMatch = input.match(/^@?([a-zA-Z0-9]+)\s+(.+)$/);
    if (kwMatch) {
      const kw = kwMatch[1].toLowerCase();
      const query = kwMatch[2].trim();
      const matchedEngine = engines.find(e => e.keyword && e.keyword.toLowerCase() === kw);
      if (matchedEngine && (input.startsWith('@') || !input.includes('.'))) {
        return matchedEngine.url.replace('{q}', encodeURIComponent(query));
      }
    }

    // Explicit protocol
    if (/^https?:\/\//i.test(input)) {
      return input;
    }

    // Localhost / IP / Domain detection
    if (
      /^localhost(:\d+)?(\/.*)?$/i.test(input) ||
      /^\d{1,3}(\.\d{1,3}){3}(:\d+)?(\/.*)?$/.test(input) ||
      (/^[^\s]+\.[a-zA-Z]{2,}(:\d+)?(\/.*)?$/.test(input) && !input.includes(' '))
    ) {
      const proto = /^(localhost|\d{1,3}\.)/i.test(input) ? 'http://' : 'https://';
      return proto + input;
    }

    // Default Search Engine
    const def = engines.find(e => e.id === settings.defaultSearchEngine) || engines[0];
    return def.url.replace('{q}', encodeURIComponent(input));
  }

  _ensureTabView(ctx, tab) {
    if (tab.view || isInternalUrl(tab.url)) return tab.view;

    const view = new WebContentsView({
      webPreferences: {
        session: ctx.session,
        preload: path.join(__dirname, 'preload-tab.js'),
        contextIsolation: true,
        nodeIntegration: false,
        sandbox: false,
        plugins: true,
        spellcheck: true
      }
    });
    view.setBackgroundColor('#ffffff');
    tab.view = view;
    const wc = view.webContents;
    this.wcToTab.set(wc.id, { ctx, tab });

    // Intercept keyboard shortcuts even when web page has focus
    wc.on('before-input-event', (event, input) => {
      if (input.type !== 'keyDown') return;
      const ctrl = input.control || input.meta;
      const shift = input.shift;
      const alt = input.alt;
      const key = (input.key || '').toLowerCase();

      const trigger = (action) => {
        event.preventDefault();
        this._sendToWindow(ctx, 'browser:shortcut', { action, tabId: tab.id });
      };

      if (key === 'f12') return trigger('toggleDevTools');
      if (key === 'f5') return trigger(ctrl || shift ? 'hardReload' : 'reload');
      if (ctrl && !alt && !shift && key === 't') return trigger('newTab');
      if (ctrl && !alt && !shift && key === 'w') return trigger('closeTab');
      if (ctrl && !alt && shift && key === 't') return trigger('reopenTab');
      if (ctrl && !alt && !shift && key === 'l') return trigger('focusOmnibox');
      if (ctrl && !alt && !shift && key === 'r') return trigger('reload');
      if (ctrl && !alt && shift && key === 'r') return trigger('hardReload');
      if (ctrl && !alt && !shift && key === 'f') return trigger('findInPage');
      if (ctrl && !alt && !shift && key === 'd') return trigger('bookmarkPage');
      if (ctrl && !alt && !shift && key === 'h') return trigger('openHistory');
      if (ctrl && !alt && !shift && key === 'j') return trigger('openDownloads');
      if (ctrl && !alt && shift && key === 'n') return trigger('newIncognito');
      if (ctrl && !alt && shift && key === 'v') return trigger('toggleVerticalTabs');
      if (ctrl && !alt && shift && key === 'e') return trigger('toggleSplitView');
      if (ctrl && !alt && shift && key === 'p') return trigger('toggleSidebar');
      if (ctrl && !alt && shift && key === 's') return trigger('screenshotMenu');
      if (ctrl && !alt && shift && key === 'i') return trigger('toggleDevTools');
      if (ctrl && !alt && !shift && key === 'tab') return trigger('nextTab');
      if (ctrl && !alt && shift && key === 'tab') return trigger('prevTab');
      if (ctrl && !alt && (key === '=' || key === '+')) return trigger('zoomIn');
      if (ctrl && !alt && key === '-') return trigger('zoomOut');
      if (ctrl && !alt && key === '0') return trigger('zoomReset');
      if (alt && !ctrl && key === 'arrowleft') { event.preventDefault(); if (wc.navigationHistory.canGoBack()) wc.navigationHistory.goBack(); }
      if (alt && !ctrl && key === 'arrowright') { event.preventDefault(); if (wc.navigationHistory.canGoForward()) wc.navigationHistory.goForward(); }
      if (alt && !ctrl && key === 'r') return trigger('toggleReaderMode');
      if (alt && !ctrl && key === 't') return trigger('translatePage');
    });

    // Handle window.open / target="_blank" in a new tab instead of ugly unmanaged popup
    wc.setWindowOpenHandler(({ url, disposition }) => {
      if (url && /^https?:\/\//i.test(url)) {
        this._createTab(ctx, { url, active: disposition !== 'background-tab', groupId: tab.groupId });
      }
      return { action: 'deny' };
    });

    wc.on('did-start-loading', () => {
      tab.loading = true;
      this._emitState(ctx);
    });

    wc.on('did-stop-loading', () => {
      tab.loading = false;
      tab.canGoBack = wc.navigationHistory.canGoBack();
      tab.canGoForward = wc.navigationHistory.canGoForward();
      this._emitState(ctx);
    });

    wc.on('did-navigate', (_e, url) => {
      tab.url = url;
      tab.translated = false;
      tab.canGoBack = wc.navigationHistory.canGoBack();
      tab.canGoForward = wc.navigationHistory.canGoForward();
      this.adblock.resetTabStats(wc.id);
      tab.blockedCount = 0;
      if (!ctx.isIncognito) {
        this.store.recordHistory(ctx.profileId, { url, title: tab.title || url, favicon: tab.favicon });
      }
      this._emitState(ctx);
    });

    wc.on('did-navigate-in-page', (_e, url) => {
      tab.url = url;
      tab.canGoBack = wc.navigationHistory.canGoBack();
      tab.canGoForward = wc.navigationHistory.canGoForward();
      this._emitState(ctx);
    });

    wc.on('page-title-updated', (_e, title) => {
      tab.title = title || tab.url;
      if (!ctx.isIncognito && tab.url && !isInternalUrl(tab.url)) {
        this.store.recordHistory(ctx.profileId, { url: tab.url, title: tab.title, favicon: tab.favicon });
      }
      this._emitState(ctx);
    });

    wc.on('page-favicon-updated', (_e, favicons) => {
      if (favicons && favicons[0]) {
        tab.favicon = favicons[0];
        this._emitState(ctx);
      }
    });

    wc.on('media-started-playing', () => {
      tab.audible = true;
      this._emitState(ctx);
    });

    wc.on('media-paused', () => {
      tab.audible = false;
      this._emitState(ctx);
    });

    wc.on('found-in-page', (_e, result) => {
      this._sendToWindow(ctx, 'browser:find-result', {
        tabId: tab.id,
        activeMatchOrdinal: result.activeMatchOrdinal,
        matches: result.matches,
        finalUpdate: result.finalUpdate
      });
    });

    wc.on('did-fail-load', (_e, errorCode, errorDescription, validatedURL, isMainFrame) => {
      if (!isMainFrame || errorCode === -3) return; // ignore ERR_ABORTED
      tab.loading = false;
      const errHtml = `
        <!DOCTYPE html><html lang="zh-CN"><head><meta charset="utf-8"><title>无法访问此页面</title>
        <style>
          body { margin:0; min-height:100vh; display:flex; align-items:center; justify-content:center;
            background: radial-gradient(circle at 20% 20%, #103226, #071913 70%);
            color:#e8f5ef; font-family:-apple-system,BlinkMacSystemFont,"Segoe UI","PingFang SC",sans-serif; }
          .card { max-width:520px; padding:36px 40px; border-radius:24px;
            background:rgba(12,38,29,0.78); border:1px solid rgba(212,175,55,0.4);
            box-shadow:0 24px 60px rgba(0,0,0,0.45); backdrop-filter:blur(20px); }
          h1 { margin:0 0 12px; font-size:22px; color:#f3d37a; }
          p { margin:8px 0; color:#b3cfc2; font-size:14px; line-height:1.6; word-break:break-all; }
          code { background:rgba(212,175,55,0.14); color:#f3d37a; padding:2px 8px; border-radius:6px; font-size:12px; }
          button { margin-top:20px; padding:10px 22px; border-radius:10px; border:1px solid rgba(212,175,55,0.6);
            background:linear-gradient(135deg,#c9a227,#f3d37a); color:#071913; font-weight:700; cursor:pointer; }
        </style></head><body><div class="card">
          <h1>JOVQO Browser 无法连接该页面</h1>
          <p>目标地址：<code>${String(validatedURL || tab.url).replace(/</g, '&lt;')}</code></p>
          <p>错误原因：${String(errorDescription || '网络连接中断')} (代码 ${errorCode})</p>
          <button onclick="location.reload()">重新加载</button>
        </div></body></html>`;
      wc.loadURL('data:text/html;charset=utf-8,' + encodeURIComponent(errHtml)).catch(() => {});
      this._emitState(ctx);
    });

    // Rich Right-Click Context Menu (Bilingual zh-CN / en)
    wc.on('context-menu', (_e, params) => {
      const lang = this._lang(ctx);
      const L = (k, v) => tm(lang, k, v);
      const template = [];
      if (params.linkURL) {
        template.push(
          { label: L('ctxOpenNewTab'), click: () => this._createTab(ctx, { url: params.linkURL, active: true }) },
          { label: L('ctxOpenSplit'), click: () => this._openInSplit(ctx, params.linkURL) },
          { label: L('ctxCopyLink'), click: () => clipboard.writeText(params.linkURL) },
          { type: 'separator' }
        );
      }
      if (params.selectionText) {
        template.push(
          { label: L('ctxCopySel'), role: 'copy' },
          {
            label: L('ctxSearchSel', { q: params.selectionText.slice(0, 18) }),
            click: () => this._createTab(ctx, { url: this._resolveInputToUrl(ctx.profileId, params.selectionText), active: true })
          },
          {
            label: L('ctxTranslateSel'),
            click: () => {
              if (!this.store.getSettings(ctx.profileId).translateEnabled) {
                return this._toast(ctx, L('toastTranslateDisabled'), 'warn');
              }
              wc.send('tab:cmd-translate-selection', { text: params.selectionText });
            }
          },
          { type: 'separator' }
        );
      }
      if (params.isEditable) {
        template.push(
          { label: L('ctxCut'), role: 'cut' },
          { label: L('ctxCopy'), role: 'copy' },
          { label: L('ctxPaste'), role: 'paste' },
          { label: L('ctxSelectAll'), role: 'selectAll' },
          { type: 'separator' }
        );
      }
      if (params.mediaType === 'image' && params.srcURL) {
        template.push(
          { label: L('ctxCopyImg'), click: () => clipboard.writeText(params.srcURL) },
          { label: L('ctxSaveImg'), click: () => wc.downloadURL(params.srcURL) },
          { type: 'separator' }
        );
      }

      template.push(
        { label: L('ctxBack'), enabled: wc.navigationHistory.canGoBack(), click: () => wc.navigationHistory.goBack() },
        { label: L('ctxForward'), enabled: wc.navigationHistory.canGoForward(), click: () => wc.navigationHistory.goForward() },
        { label: L('ctxReload'), click: () => wc.reload() },
        { type: 'separator' },
        {
          label: L('ctxTranslatePage'),
          click: () => {
            if (!this.store.getSettings(ctx.profileId).translateEnabled) {
              return this._toast(ctx, L('toastTranslateDisabled'), 'warn');
            }
            wc.send('tab:cmd-translate-page', {});
          }
        },
        { label: L('ctxReaderMode'), click: () => wc.send('tab:cmd-extract-reader') },
        { label: L('ctxScreenshot'), click: () => this._sendToWindow(ctx, 'browser:shortcut', { action: 'screenshotMenu', tabId: tab.id }) },
        { type: 'separator' },
        {
          label: L('ctxInspect'),
          click: () => {
            if (!tab.devtoolsWin || tab.devtoolsWin.isDestroyed()) {
              this.toggleDevToolsForTab(ctx, tab.id);
            }
            setTimeout(() => {
              if (!wc.isDestroyed()) wc.inspectElement(params.x, params.y);
            }, 120);
          }
        }
      );

      Menu.buildFromTemplate(template).popup({ window: ctx.win });
    });

    ctx.win.contentView.addChildView(view);
    view.setVisible(false);
    return view;
  }

  toggleDevToolsForTab(ctx, tabId) {
    const tab = ctx.tabs.find(t => t.id === (tabId || ctx.activeTabId));
    const wc = tab?.view?.webContents || ctx.win.webContents;
    if (tab && tab.devtoolsWin && !tab.devtoolsWin.isDestroyed()) {
      tab.devtoolsWin.close();
      tab.devtoolsWin = null;
      return false;
    }
    if (wc.isDevToolsOpened()) {
      wc.closeDevTools();
      return false;
    }
    const devWin = new BrowserWindow({
      width: 960,
      height: 680,
      title: `JOVQO DevTools — ${tab?.title || 'Browser'}`,
      backgroundColor: '#0b1c16',
      autoHideMenuBar: true
    });
    wc.setDevToolsWebContents(devWin.webContents);
    wc.openDevTools({ mode: 'detach' });
    if (tab) {
      tab.devtoolsWin = devWin;
      devWin.on('closed', () => {
        tab.devtoolsWin = null;
      });
    }
    return true;
  }

  _destroyTabView(ctx, tab) {
    if (tab.devtoolsWin && !tab.devtoolsWin.isDestroyed()) {
      try { tab.devtoolsWin.close(); } catch (_) {}
      tab.devtoolsWin = null;
    }
    if (!tab.view) return;
    const wc = tab.view.webContents;
    this.wcToTab.delete(wc.id);
    this.adblock.deleteTabStats(wc.id);
    try {
      if (!ctx.win.isDestroyed()) {
        ctx.win.contentView.removeChildView(tab.view);
      }
    } catch (_) {}
    try {
      if (!wc.isDestroyed()) wc.close();
    } catch (_) {}
    tab.view = null;
  }

  _createTab(ctx, { url = 'jovqo://newtab', title, pinned = false, groupId = null, active = true, lazy = false } = {}) {
    const resolvedUrl = this._resolveInputToUrl(ctx.profileId, url);
    const id = 'tab_' + crypto.randomBytes(5).toString('hex');
    const defaultTitle = isInternalUrl(resolvedUrl) ? this._internalPageTitle(ctx, resolvedUrl) : (title || resolvedUrl);
    const tab = {
      id,
      url: resolvedUrl,
      title: defaultTitle,
      favicon: '',
      loading: false,
      canGoBack: false,
      canGoForward: false,
      pinned: !!pinned,
      muted: false,
      audible: false,
      groupId: groupId || null,
      zoomFactor: 1,
      view: null,
      blockedCount: 0,
      translated: false
    };

    // Pinned tabs stay grouped at the front
    if (tab.pinned) {
      let insertIdx = 0;
      while (insertIdx < ctx.tabs.length && ctx.tabs[insertIdx].pinned) insertIdx++;
      ctx.tabs.splice(insertIdx, 0, tab);
    } else {
      ctx.tabs.push(tab);
    }

    if (!isInternalUrl(resolvedUrl) && !lazy) {
      const view = this._ensureTabView(ctx, tab);
      view.webContents.loadURL(resolvedUrl).catch(() => {});
    }

    if (active) {
      this._activateTab(ctx, id);
    } else {
      this._layoutViews(ctx);
      this._emitState(ctx);
    }
    return tab;
  }

  _lang(ctx) {
    return this.store.getSettings(ctx?.profileId || 'default').language || 'zh-CN';
  }

  _internalPageTitle(ctx, url) {
    return internalTitle(this._lang(ctx), url);
  }

  _activateTab(ctx, tabId) {
    const tab = ctx.tabs.find(t => t.id === tabId);
    if (!tab) return;
    ctx.activeTabId = tab.id;
    // If lazy tab wasn't loaded yet, load it now
    if (!isInternalUrl(tab.url) && !tab.view) {
      const view = this._ensureTabView(ctx, tab);
      view.webContents.loadURL(tab.url).catch(() => {});
    }
    this._layoutViews(ctx);
    this._emitState(ctx);
  }

  _closeTab(ctx, tabId) {
    const idx = ctx.tabs.findIndex(t => t.id === tabId);
    if (idx === -1) return;
    const tab = ctx.tabs[idx];

    // Push to closed stack for Ctrl+Shift+T
    if (tab.url && tab.url !== 'jovqo://newtab') {
      ctx.closedTabsStack.unshift({
        url: tab.url,
        title: tab.title,
        pinned: tab.pinned,
        groupId: tab.groupId
      });
      if (ctx.closedTabsStack.length > 30) ctx.closedTabsStack.length = 30;
    }

    this._destroyTabView(ctx, tab);
    ctx.tabs.splice(idx, 1);

    if (ctx.split.secondaryTabId === tabId) {
      ctx.split.active = false;
      ctx.split.secondaryTabId = null;
    }

    if (ctx.tabs.length === 0) {
      this._createTab(ctx, { url: 'jovqo://newtab', active: true });
      return;
    }

    if (ctx.activeTabId === tabId) {
      const next = ctx.tabs[Math.min(idx, ctx.tabs.length - 1)];
      this._activateTab(ctx, next.id);
    } else {
      this._layoutViews(ctx);
      this._emitState(ctx);
    }
  }

  _navigateTab(ctx, tabId, rawInput) {
    const tab = ctx.tabs.find(t => t.id === tabId) || ctx.tabs.find(t => t.id === ctx.activeTabId);
    if (!tab) return;
    const url = this._resolveInputToUrl(ctx.profileId, rawInput);
    tab.url = url;
    tab.translated = false;

    if (isInternalUrl(url)) {
      tab.title = this._internalPageTitle(ctx, url);
      tab.loading = false;
      tab.favicon = '';
      this._destroyTabView(ctx, tab);
      this._layoutViews(ctx);
      this._emitState(ctx);
    } else {
      const view = this._ensureTabView(ctx, tab);
      this._layoutViews(ctx);
      view.webContents.loadURL(url).catch(() => {});
      this._emitState(ctx);
    }
  }

  _openInSplit(ctx, url) {
    const newTab = this._createTab(ctx, { url, active: false });
    ctx.split.active = true;
    ctx.split.secondaryTabId = newTab.id;
    this._layoutViews(ctx);
    this._emitState(ctx);
  }

  _layoutViews(ctx) {
    if (!ctx || !ctx.win || ctx.win.isDestroyed()) return;
    const primaryTab = ctx.tabs.find(t => t.id === ctx.activeTabId);
    const secondaryTab = ctx.split.active
      ? ctx.tabs.find(t => t.id === ctx.split.secondaryTabId && t.id !== ctx.activeTabId)
      : null;

    for (const tab of ctx.tabs) {
      if (!tab.view) continue;
      if (ctx.overlayActive) {
        tab.view.setVisible(false);
        continue;
      }
      if (tab === primaryTab && ctx.viewportBounds.primary && !isInternalUrl(tab.url)) {
        const b = ctx.viewportBounds.primary;
        if (b.width > 10 && b.height > 10) {
          tab.view.setBounds({
            x: Math.round(b.x),
            y: Math.round(b.y),
            width: Math.round(b.width),
            height: Math.round(b.height)
          });
          tab.view.setVisible(true);
        } else {
          tab.view.setVisible(false);
        }
      } else if (tab === secondaryTab && ctx.viewportBounds.secondary && !isInternalUrl(tab.url)) {
        const b = ctx.viewportBounds.secondary;
        if (b.width > 10 && b.height > 10) {
          tab.view.setBounds({
            x: Math.round(b.x),
            y: Math.round(b.y),
            width: Math.round(b.width),
            height: Math.round(b.height)
          });
          tab.view.setVisible(true);
        } else {
          tab.view.setVisible(false);
        }
      } else {
        tab.view.setVisible(false);
      }
    }

    if (ctx.webPanelView) {
      if (ctx.overlayActive || !ctx.viewportBounds.webPanel) {
        ctx.webPanelView.setVisible(false);
      } else {
        const b = ctx.viewportBounds.webPanel;
        if (b.width > 40 && b.height > 40) {
          ctx.webPanelView.setBounds({
            x: Math.round(b.x),
            y: Math.round(b.y),
            width: Math.round(b.width),
            height: Math.round(b.height)
          });
          ctx.webPanelView.setVisible(true);
        } else {
          ctx.webPanelView.setVisible(false);
        }
      }
    }
  }

  _ctxFromEvent(event) {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (win && this.windows.has(win.id)) return this.windows.get(win.id);
    const ref = this.wcToTab.get(event.sender.id);
    if (ref) return ref.ctx;
    return null;
  }

  async _captureScreenshot(ctx, tabId, mode = 'visible') {
    const tab = ctx.tabs.find(t => t.id === tabId) || ctx.tabs.find(t => t.id === ctx.activeTabId);
    if (!tab || !tab.view || tab.view.webContents.isDestroyed()) {
      // Capture main window itself if on an internal page
      const img = await ctx.win.webContents.capturePage();
      return { dataUrl: img.toDataURL(), width: img.getSize().width, height: img.getSize().height, mode: 'window' };
    }

    const wc = tab.view.webContents;
    if (mode === 'full') {
      try {
        wc.debugger.attach('1.3');
        const metrics = await wc.debugger.sendCommand('Page.getLayoutMetrics');
        const contentSize = metrics.cssContentSize || metrics.contentSize || { width: 1280, height: 2000 };
        const clipHeight = Math.min(contentSize.height, 14000);
        const res = await wc.debugger.sendCommand('Page.captureScreenshot', {
          format: 'png',
          captureBeyondViewport: true,
          clip: { x: 0, y: 0, width: contentSize.width, height: clipHeight, scale: 1 }
        });
        try { wc.debugger.detach(); } catch (_) {}
        return {
          dataUrl: 'data:image/png;base64,' + res.data,
          width: Math.round(contentSize.width),
          height: Math.round(clipHeight),
          mode: 'full'
        };
      } catch (err) {
        try { wc.debugger.detach(); } catch (_) {}
        // Fallback to visible capture
      }
    }

    const img = await wc.capturePage();
    return {
      dataUrl: img.toDataURL(),
      width: img.getSize().width,
      height: img.getSize().height,
      mode
    };
  }

  _fetchSuggestions(query, suggestUrl) {
    return new Promise((resolve) => {
      if (!suggestUrl || !query) return resolve([]);
      const urlStr = suggestUrl.replace('{q}', encodeURIComponent(query));
      try {
        const u = new URL(urlStr);
        const lib = u.protocol === 'https:' ? https : http;
        const req = lib.get(urlStr, { timeout: 2500, headers: { 'User-Agent': 'Mozilla/5.0' } }, (res) => {
          const chunks = [];
          res.on('data', c => chunks.push(c));
          res.on('end', () => {
            try {
              const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
              if (Array.isArray(parsed) && Array.isArray(parsed[1])) {
                return resolve(parsed[1].slice(0, 6));
              }
            } catch (_) {}
            resolve([]);
          });
        });
        req.on('error', () => resolve([]));
        req.on('timeout', () => { req.destroy(); resolve([]); });
      } catch (_) {
        resolve([]);
      }
    });
  }

  _registerIpcHandlers() {
    // ---- Window lifecycle & bounds ----
    ipcMain.handle('window:bootstrap', (e) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return null;
      return {
        state: this._serializeState(ctx),
        bookmarks: this.store.getBookmarks(ctx.profileId),
        downloads: ctx.isIncognito ? ctx.incognitoDownloads : this.store.getDownloads(ctx.profileId),
        searchEngines: this.store.getSearchEngines(ctx.profileId),
        notes: this.store.getNotes(ctx.profileId),
        readingList: this.store.getReadingList(ctx.profileId),
        webPanels: this.store.getWebPanels(ctx.profileId),
        vaultStatus: this.vault.getStatus(ctx.profileId),
        versions: {
          app: app.getVersion(),
          electron: process.versions.electron,
          chrome: process.versions.chrome,
          node: process.versions.node
        }
      };
    });

    ipcMain.handle('window:control', (e, action) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return;
      if (action === 'minimize') ctx.win.minimize();
      else if (action === 'maximize') ctx.win.isMaximized() ? ctx.win.unmaximize() : ctx.win.maximize();
      else if (action === 'fullscreen') ctx.win.setFullScreen(!ctx.win.isFullScreen());
      else if (action === 'close') ctx.win.close();
      this._emitState(ctx);
    });

    ipcMain.on('window:set-viewport-bounds', (e, bounds) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx || !bounds) return;
      ctx.viewportBounds = bounds;
      this._layoutViews(ctx);
    });

    ipcMain.on('window:set-overlay-active', (e, active) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return;
      ctx.overlayActive = !!active;
      this._layoutViews(ctx);
    });

    // ---- Tabs & Groups ----
    ipcMain.handle('tab:create', (e, opts) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return null;
      const tab = this._createTab(ctx, opts || {});
      return tab.id;
    });

    ipcMain.handle('tab:close', (e, tabId) => {
      const ctx = this._ctxFromEvent(e);
      if (ctx) this._closeTab(ctx, tabId);
    });

    ipcMain.handle('tab:activate', (e, tabId) => {
      const ctx = this._ctxFromEvent(e);
      if (ctx) this._activateTab(ctx, tabId);
    });

    ipcMain.handle('tab:navigate', (e, { tabId, input }) => {
      const ctx = this._ctxFromEvent(e);
      if (ctx) this._navigateTab(ctx, tabId, input);
    });

    ipcMain.handle('tab:action', (e, { tabId, action, payload }) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return;
      const tab = ctx.tabs.find(t => t.id === (tabId || ctx.activeTabId));
      if (!tab) return;
      const wc = tab.view?.webContents;

      switch (action) {
        case 'back': if (wc?.navigationHistory.canGoBack()) wc.navigationHistory.goBack(); break;
        case 'forward': if (wc?.navigationHistory.canGoForward()) wc.navigationHistory.goForward(); break;
        case 'reload': if (wc) wc.reload(); break;
        case 'hardReload': if (wc) wc.reloadIgnoringCache(); break;
        case 'stop': if (wc) wc.stop(); break;
        case 'pin':
          tab.pinned = !tab.pinned;
          ctx.tabs.sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
          this._emitState(ctx);
          break;
        case 'mute':
          tab.muted = !tab.muted;
          if (wc) wc.setAudioMuted(tab.muted);
          this._emitState(ctx);
          break;
        case 'duplicate':
          this._createTab(ctx, { url: tab.url, groupId: tab.groupId, active: true });
          break;
        case 'zoom': {
          const factor = Math.max(0.5, Math.min(2.5, Number(payload) || 1));
          tab.zoomFactor = factor;
          if (wc) wc.setZoomFactor(factor);
          this._emitState(ctx);
          break;
        }
        case 'closeOthers': {
          const keepId = tab.id;
          const toClose = ctx.tabs.filter(t => t.id !== keepId && !t.pinned).map(t => t.id);
          for (const cid of toClose) this._closeTab(ctx, cid);
          break;
        }
        case 'closeRight': {
          const idx = ctx.tabs.findIndex(t => t.id === tab.id);
          const toClose = ctx.tabs.slice(idx + 1).filter(t => !t.pinned).map(t => t.id);
          for (const cid of toClose) this._closeTab(ctx, cid);
          break;
        }
      }
    });

    ipcMain.handle('tab:reorder', (e, orderedIds) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx || !Array.isArray(orderedIds)) return;
      const map = new Map(ctx.tabs.map(t => [t.id, t]));
      const next = [];
      for (const id of orderedIds) {
        if (map.has(id)) {
          next.push(map.get(id));
          map.delete(id);
        }
      }
      for (const rem of map.values()) next.push(rem);
      ctx.tabs = next;
      this._emitState(ctx);
    });

    ipcMain.handle('tab:reopen-closed', (e) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx || ctx.closedTabsStack.length === 0) return null;
      const last = ctx.closedTabsStack.shift();
      return this._createTab(ctx, { ...last, active: true }).id;
    });

    ipcMain.handle('group:create', (e, { title = '新建分组', color = '#d4af37', tabIds = [] } = {}) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return null;
      const group = {
        id: 'grp_' + crypto.randomBytes(4).toString('hex'),
        title: String(title).slice(0, 24),
        color,
        collapsed: false
      };
      ctx.groups.push(group);
      for (const tid of tabIds) {
        const t = ctx.tabs.find(x => x.id === tid);
        if (t && !t.pinned) t.groupId = group.id;
      }
      this._emitState(ctx);
      return group;
    });

    ipcMain.handle('group:update', (e, { groupId, patch }) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return;
      const g = ctx.groups.find(x => x.id === groupId);
      if (!g) return;
      if (patch.title !== undefined) g.title = String(patch.title).slice(0, 24);
      if (patch.color !== undefined) g.color = patch.color;
      if (patch.collapsed !== undefined) g.collapsed = !!patch.collapsed;
      this._emitState(ctx);
    });

    ipcMain.handle('group:delete', (e, groupId) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return;
      ctx.groups = ctx.groups.filter(g => g.id !== groupId);
      for (const t of ctx.tabs) {
        if (t.groupId === groupId) t.groupId = null;
      }
      this._emitState(ctx);
    });

    ipcMain.handle('tab:set-group', (e, { tabId, groupId }) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return;
      const t = ctx.tabs.find(x => x.id === tabId);
      if (t && !t.pinned) {
        t.groupId = groupId || null;
        this._emitState(ctx);
      }
    });

    // ---- Split Screen ----
    ipcMain.handle('split:toggle', (e, opts = {}) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return;
      if (ctx.split.active && !opts.forceOpen) {
        ctx.split.active = false;
        ctx.split.secondaryTabId = null;
      } else {
        ctx.split.active = true;
        if (opts.orientation) ctx.split.orientation = opts.orientation;
        let sec = ctx.tabs.find(t => t.id === opts.secondaryTabId && t.id !== ctx.activeTabId);
        if (!sec) {
          sec = ctx.tabs.find(t => t.id !== ctx.activeTabId);
        }
        if (!sec) {
          sec = this._createTab(ctx, { url: opts.url || 'https://www.bing.com', active: false });
        } else if (!isInternalUrl(sec.url) && !sec.view) {
          const v = this._ensureTabView(ctx, sec);
          v.webContents.loadURL(sec.url).catch(() => {});
        }
        ctx.split.secondaryTabId = sec.id;
      }
      this._layoutViews(ctx);
      this._emitState(ctx);
    });

    ipcMain.handle('split:swap', (e) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx || !ctx.split.active || !ctx.split.secondaryTabId) return;
      const prevPrimary = ctx.activeTabId;
      ctx.activeTabId = ctx.split.secondaryTabId;
      ctx.split.secondaryTabId = prevPrimary;
      this._layoutViews(ctx);
      this._emitState(ctx);
    });

    ipcMain.handle('split:set-secondary', (e, tabId) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return;
      const t = ctx.tabs.find(x => x.id === tabId);
      if (!t || t.id === ctx.activeTabId) return;
      if (!isInternalUrl(t.url) && !t.view) {
        const v = this._ensureTabView(ctx, t);
        v.webContents.loadURL(t.url).catch(() => {});
      }
      ctx.split.active = true;
      ctx.split.secondaryTabId = t.id;
      this._layoutViews(ctx);
      this._emitState(ctx);
    });

    ipcMain.handle('split:set-orientation', (e, orientation) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return;
      ctx.split.orientation = orientation === 'vertical' ? 'vertical' : 'horizontal';
      this._emitState(ctx);
    });

    // ---- Find in Page ----
    ipcMain.handle('tab:find', (e, { tabId, text, opts }) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return;
      const tab = ctx.tabs.find(t => t.id === (tabId || ctx.activeTabId));
      if (!tab?.view || !text) return;
      tab.view.webContents.findInPage(text, opts || {});
    });

    ipcMain.handle('tab:stop-find', (e, tabId) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return;
      const tab = ctx.tabs.find(t => t.id === (tabId || ctx.activeTabId));
      if (tab?.view) tab.view.webContents.stopFindInPage('clearSelection');
    });

    // ---- DevTools ----
    ipcMain.handle('tab:devtools', (e, { tabId } = {}) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return false;
      return this.toggleDevToolsForTab(ctx, tabId || ctx.activeTabId);
    });

    // ---- Tab Preload IPC ----
    ipcMain.handle('tab:get-runtime-config', (e) => {
      const ref = this.wcToTab.get(e.sender.id);
      if (!ref) return null;
      const settings = this.store.getSettings(ref.ctx.profileId);
      return {
        gestures: {
          enabled: !!settings.mouseGesturesEnabled,
          map: settings.gestures
        },
        cosmeticCSS: settings.adblockEnabled ? this.adblock.getCosmeticCSS() : ''
      };
    });

    ipcMain.on('tab:gesture-action', (e, action) => {
      const ref = this.wcToTab.get(e.sender.id);
      if (!ref) return;
      const { ctx, tab } = ref;
      const wc = tab.view?.webContents;
      if (action === 'back') { if (wc?.navigationHistory.canGoBack()) wc.navigationHistory.goBack(); }
      else if (action === 'forward') { if (wc?.navigationHistory.canGoForward()) wc.navigationHistory.goForward(); }
      else if (action === 'reload') { if (wc) wc.reload(); }
      else if (action === 'newTab') this._createTab(ctx, { url: 'jovqo://newtab', active: true });
      else if (action === 'closeTab') this._closeTab(ctx, tab.id);
      else if (action === 'reopenTab') {
        if (ctx.closedTabsStack.length > 0) {
          this._createTab(ctx, { ...ctx.closedTabsStack.shift(), active: true });
        }
      } else if (action === 'nextTab' || action === 'prevTab') {
        const idx = ctx.tabs.findIndex(t => t.id === ctx.activeTabId);
        if (idx !== -1 && ctx.tabs.length > 1) {
          const delta = action === 'nextTab' ? 1 : -1;
          const next = ctx.tabs[(idx + delta + ctx.tabs.length) % ctx.tabs.length];
          this._activateTab(ctx, next.id);
        }
      }
    });

    ipcMain.handle('tab:vault-lookup', (e, urlStr) => {
      const ref = this.wcToTab.get(e.sender.id);
      if (!ref) return [];
      return this.vault.findForUrl(ref.ctx.profileId, urlStr);
    });

    ipcMain.on('tab:password-detected', (e, payload) => {
      const ref = this.wcToTab.get(e.sender.id);
      if (!ref || ref.ctx.isIncognito) return;
      this._sendToWindow(ref.ctx, 'browser:password-prompt', payload);
    });

    ipcMain.handle('tab:translate-batch', async (e, { texts, targetLang }) => {
      const ref = this.wcToTab.get(e.sender.id);
      const profileId = ref ? ref.ctx.profileId : this.store.getActiveProfileId();
      return this.translator.translateBatch(profileId, texts, targetLang);
    });

    ipcMain.handle('tab:translate-one', async (e, { text, targetLang }) => {
      const ref = this.wcToTab.get(e.sender.id);
      const profileId = ref ? ref.ctx.profileId : this.store.getActiveProfileId();
      return this.translator.translateOne(profileId, text, targetLang);
    });

    ipcMain.on('tab:translate-status', (e, res) => {
      const ref = this.wcToTab.get(e.sender.id);
      if (!ref) return;
      ref.tab.translated = !!res?.translated;
      this._emitState(ref.ctx);
      this._sendToWindow(ref.ctx, 'browser:translate-result', res);
      this._toast(ref.ctx, res?.translated ? `已翻译 ${res.count} 处文本（再次点击恢复原文）` : '已恢复网页原文');
    });

    ipcMain.handle('tab:translate-page', (e, { tabId, targetLang }) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return { disabled: true };
      const settings = this.store.getSettings(ctx.profileId);
      if (!settings.translateEnabled) {
        this._toast(ctx, '外部翻译服务默认已关闭，请前往「设置 → 网页翻译配置」手动开启', 'warn');
        return { disabled: true };
      }
      const tab = ctx.tabs.find(t => t.id === (tabId || ctx.activeTabId));
      if (!tab?.view) {
        this._toast(ctx, '请先打开一个网页再使用全文翻译', 'warn');
        return { disabled: false };
      }
      tab.view.webContents.send('tab:cmd-translate-page', { targetLang });
      return { disabled: false };
    });

    ipcMain.handle('translate:text', async (e, { text, targetLang }) => {
      const ctx = this._ctxFromEvent(e);
      return this.translator.translateOne(ctx ? ctx.profileId : 'default', text, targetLang);
    });

    ipcMain.handle('tab:enter-reader', (e, tabId) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return;
      const tab = ctx.tabs.find(t => t.id === (tabId || ctx.activeTabId));
      if (!tab?.view) {
        this._toast(ctx, '请在文章网页中使用阅读模式', 'warn');
        return;
      }
      tab.view.webContents.send('tab:cmd-extract-reader');
    });

    ipcMain.on('tab:reader-extracted', (e, article) => {
      const ref = this.wcToTab.get(e.sender.id);
      if (!ref) return;
      if (article?.error) {
        this._toast(ref.ctx, '阅读模式提取失败: ' + article.error, 'error');
        return;
      }
      ref.ctx.readerArticle = article;
      this._sendToWindow(ref.ctx, 'browser:reader-ready', article);
    });

    // ---- Screenshot ----
    ipcMain.handle('screenshot:capture', async (e, { tabId, mode }) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return null;
      return this._captureScreenshot(ctx, tabId, mode);
    });

    ipcMain.handle('screenshot:save', async (e, { dataUrl, defaultName }) => {
      const ctx = this._ctxFromEvent(e);
      const { canceled, filePath } = await dialog.showSaveDialog(ctx?.win, {
        title: '保存截图',
        defaultPath: path.join(app.getPath('pictures'), defaultName || `jovqo-shot-${Date.now()}.png`),
        filters: [{ name: 'PNG 图片', extensions: ['png'] }]
      });
      if (canceled || !filePath) return { saved: false };
      const b64 = String(dataUrl).replace(/^data:image\/\w+;base64,/, '');
      fs.writeFileSync(filePath, Buffer.from(b64, 'base64'));
      if (ctx) this._toast(ctx, '截图已保存: ' + path.basename(filePath));
      return { saved: true, filePath };
    });

    ipcMain.handle('screenshot:copy', (_e, dataUrl) => {
      const img = nativeImage.createFromDataURL(dataUrl);
      clipboard.writeImage(img);
      return true;
    });

    // ---- Bookmarks ----
    ipcMain.handle('bookmarks:list', (e) => {
      const ctx = this._ctxFromEvent(e);
      return this.store.getBookmarks(ctx.profileId);
    });
    ipcMain.handle('bookmarks:add', (e, bm) => {
      const ctx = this._ctxFromEvent(e);
      const item = this.store.addBookmark(ctx.profileId, bm);
      this._emitState(ctx);
      return item;
    });
    ipcMain.handle('bookmarks:update', (e, { id, patch }) => {
      const ctx = this._ctxFromEvent(e);
      return this.store.updateBookmark(ctx.profileId, id, patch);
    });
    ipcMain.handle('bookmarks:remove', (e, idOrUrl) => {
      const ctx = this._ctxFromEvent(e);
      const ok = this.store.removeBookmark(ctx.profileId, idOrUrl);
      this._emitState(ctx);
      return ok;
    });
    ipcMain.handle('bookmarks:export-html', async (e) => {
      const ctx = this._ctxFromEvent(e);
      const { canceled, filePath } = await dialog.showSaveDialog(ctx.win, {
        title: '导出书签 (HTML)',
        defaultPath: path.join(app.getPath('documents'), `jovqo-bookmarks-${Date.now()}.html`),
        filters: [{ name: 'HTML 书签文件', extensions: ['html'] }]
      });
      if (canceled || !filePath) return { ok: false };
      fs.writeFileSync(filePath, this.store.exportBookmarksHtml(ctx.profileId), 'utf8');
      this._toast(ctx, '书签导出成功');
      return { ok: true, filePath };
    });
    ipcMain.handle('bookmarks:import-html', async (e) => {
      const ctx = this._ctxFromEvent(e);
      const { canceled, filePaths } = await dialog.showOpenDialog(ctx.win, {
        title: '导入浏览器书签 (HTML)',
        filters: [{ name: 'HTML 书签文件', extensions: ['html', 'htm'] }],
        properties: ['openFile']
      });
      if (canceled || !filePaths?.[0]) return { ok: false, count: 0 };
      const html = fs.readFileSync(filePaths[0], 'utf8');
      const count = this.store.importBookmarksHtml(ctx.profileId, html);
      this._emitState(ctx);
      this._toast(ctx, `成功导入 ${count} 条书签`);
      return { ok: true, count };
    });

    // ---- History ----
    ipcMain.handle('history:list', (e, query) => {
      const ctx = this._ctxFromEvent(e);
      return this.store.getHistory(ctx.profileId, query);
    });
    ipcMain.handle('history:delete', (e, id) => {
      const ctx = this._ctxFromEvent(e);
      this.store.deleteHistoryItem(ctx.profileId, id);
      return true;
    });
    ipcMain.handle('history:clear', (e, range) => {
      const ctx = this._ctxFromEvent(e);
      const now = Date.now();
      let since = 0;
      if (range === 'hour') since = now - 3600 * 1000;
      else if (range === 'day') since = now - 86400 * 1000;
      else if (range === 'week') since = now - 7 * 86400 * 1000;
      this.store.clearHistory(ctx.profileId, since);
      this._toast(ctx, '历史记录已清除');
      return true;
    });

    // ---- Downloads ----
    ipcMain.handle('downloads:list', (e) => {
      const ctx = this._ctxFromEvent(e);
      return ctx.isIncognito ? ctx.incognitoDownloads : this.store.getDownloads(ctx.profileId);
    });
    ipcMain.handle('downloads:action', (e, { id, action }) => {
      const ctx = this._ctxFromEvent(e);
      const active = this.activeDownloads.get(id);
      if (active) {
        if (action === 'pause' && active.item.canResume !== undefined) active.item.pause();
        else if (action === 'resume' && active.item.canResume()) active.item.resume();
        else if (action === 'cancel') active.item.cancel();
        return true;
      }
      const list = ctx.isIncognito ? ctx.incognitoDownloads : this.store.getDownloads(ctx.profileId);
      const rec = list.find(d => d.id === id);
      if (!rec) return false;
      if (action === 'open' && rec.savePath && fs.existsSync(rec.savePath)) {
        shell.openPath(rec.savePath);
      } else if (action === 'folder' && rec.savePath) {
        shell.showItemInFolder(rec.savePath);
      }
      return true;
    });
    ipcMain.handle('downloads:clear', (e) => {
      const ctx = this._ctxFromEvent(e);
      if (ctx.isIncognito) {
        ctx.incognitoDownloads = ctx.incognitoDownloads.filter(d => d.state === 'progressing');
      } else {
        this.store.clearDownloads(ctx.profileId);
      }
      return true;
    });

    // ---- AdBlock Shield ----
    ipcMain.handle('shield:info', (e, tabId) => {
      const ctx = this._ctxFromEvent(e);
      const tab = ctx.tabs.find(t => t.id === (tabId || ctx.activeTabId));
      return this.adblock.getShieldInfo(ctx.profileId, tab?.view?.webContents?.id, tab?.url || '');
    });
    ipcMain.handle('shield:toggle-site', (e, host) => {
      const ctx = this._ctxFromEvent(e);
      const allowed = this.adblock.toggleSiteAllow(ctx.profileId, host);
      const tab = ctx.tabs.find(t => t.id === ctx.activeTabId);
      if (tab?.view) tab.view.webContents.reload();
      this._toast(ctx, allowed ? `已暂停对 ${host} 的广告拦截` : `已恢复对 ${host} 的广告拦截`);
      return allowed;
    });
    ipcMain.handle('shield:set-rules', (e, rules) => {
      const ctx = this._ctxFromEvent(e);
      return this.adblock.setCustomRules(ctx.profileId, rules);
    });

    // ---- Password Vault ----
    ipcMain.handle('vault:status', (e) => this.vault.getStatus(this._ctxFromEvent(e).profileId));
    ipcMain.handle('vault:unlock', (e, pw) => this.vault.unlock(this._ctxFromEvent(e).profileId, pw));
    ipcMain.handle('vault:lock', (e) => this.vault.lock(this._ctxFromEvent(e).profileId));
    ipcMain.handle('vault:set-master', (e, { newPassword, currentPassword }) =>
      this.vault.setMasterPassword(this._ctxFromEvent(e).profileId, newPassword, currentPassword));
    ipcMain.handle('vault:list', (e, query) => {
      try { return { ok: true, items: this.vault.list(this._ctxFromEvent(e).profileId, query) }; }
      catch (err) { return { ok: false, error: err.message, items: [] }; }
    });
    ipcMain.handle('vault:save', (e, entry) => {
      const ctx = this._ctxFromEvent(e);
      const saved = this.vault.save(ctx.profileId, entry);
      this._toast(ctx, `已加密保存账号: ${saved.username}`);
      return saved;
    });
    ipcMain.handle('vault:remove', (e, id) => this.vault.remove(this._ctxFromEvent(e).profileId, id));
    ipcMain.handle('vault:generate', (_e, opts) => this.vault.generatePassword(opts));
    ipcMain.handle('vault:export', async (e, passphrase) => {
      const ctx = this._ctxFromEvent(e);
      const { canceled, filePath } = await dialog.showSaveDialog(ctx.win, {
        title: '导出加密密码保险箱',
        defaultPath: path.join(app.getPath('documents'), `jovqo-vault-${Date.now()}.json`),
        filters: [{ name: 'JOVQO 加密保险箱', extensions: ['json'] }]
      });
      if (canceled || !filePath) return { ok: false };
      fs.writeFileSync(filePath, this.vault.exportEncrypted(ctx.profileId, passphrase), 'utf8');
      this._toast(ctx, '密码保险箱已加密导出');
      return { ok: true, filePath };
    });
    ipcMain.handle('vault:import', async (e, passphrase) => {
      const ctx = this._ctxFromEvent(e);
      const { canceled, filePaths } = await dialog.showOpenDialog(ctx.win, {
        title: '导入加密密码保险箱',
        filters: [{ name: 'JSON 文件', extensions: ['json'] }],
        properties: ['openFile']
      });
      if (canceled || !filePaths?.[0]) return { ok: false };
      try {
        const count = this.vault.importEncrypted(ctx.profileId, fs.readFileSync(filePaths[0], 'utf8'), passphrase);
        this._toast(ctx, `成功导入 ${count} 条加密密码`);
        return { ok: true, count };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    });

    // ---- Chrome Extensions ----
    ipcMain.handle('extensions:list', (e) => {
      const ctx = this._ctxFromEvent(e);
      return this.extensions.list(ctx.session, ctx.profileId);
    });
    ipcMain.handle('extensions:install-unpacked', async (e) => {
      const ctx = this._ctxFromEvent(e);
      const { canceled, filePaths } = await dialog.showOpenDialog(ctx.win, {
        title: '加载已解压的 Chrome 扩展目录',
        properties: ['openDirectory']
      });
      if (canceled || !filePaths?.[0]) return { ok: false };
      try {
        const list = await this.extensions.installUnpacked(ctx.session, ctx.profileId, filePaths[0]);
        this._emitState(ctx);
        this._toast(ctx, 'Chrome 扩展加载成功');
        return { ok: true, extensions: list };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    });
    ipcMain.handle('extensions:install-package', async (e) => {
      const ctx = this._ctxFromEvent(e);
      const { canceled, filePaths } = await dialog.showOpenDialog(ctx.win, {
        title: '安装 Chrome 扩展包 (.crx / .zip)',
        filters: [{ name: 'Chrome 扩展包', extensions: ['crx', 'zip'] }],
        properties: ['openFile']
      });
      if (canceled || !filePaths?.[0]) return { ok: false };
      try {
        const list = await this.extensions.installPackage(ctx.session, ctx.profileId, filePaths[0]);
        this._emitState(ctx);
        this._toast(ctx, 'Chrome 扩展包安装成功');
        return { ok: true, extensions: list };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    });
    ipcMain.handle('extensions:toggle', async (e, { uid, enabled }) => {
      const ctx = this._ctxFromEvent(e);
      const list = await this.extensions.toggleExtension(ctx.session, ctx.profileId, uid, enabled);
      this._emitState(ctx);
      return list;
    });
    ipcMain.handle('extensions:reload', async (e, uid) => {
      const ctx = this._ctxFromEvent(e);
      const list = await this.extensions.reloadExtension(ctx.session, ctx.profileId, uid);
      this._emitState(ctx);
      return list;
    });
    ipcMain.handle('extensions:remove', async (e, uid) => {
      const ctx = this._ctxFromEvent(e);
      const list = await this.extensions.removeExtension(ctx.session, ctx.profileId, uid);
      this._emitState(ctx);
      return list;
    });
    ipcMain.handle('extensions:open-popup', (e, { uid, anchorRect }) => {
      const ctx = this._ctxFromEvent(e);
      const list = this.extensions.list(ctx.session, ctx.profileId);
      const ext = list.find(x => x.uid === uid);
      if (!ext || !ext.popupUrl) {
        this._toast(ctx, '该扩展无弹出界面', 'info');
        return false;
      }
      if (ctx.extPopupWindow && !ctx.extPopupWindow.isDestroyed()) {
        ctx.extPopupWindow.close();
      }
      const winBounds = ctx.win.getBounds();
      const px = Math.round(winBounds.x + (anchorRect?.right || winBounds.width - 360) - 340);
      const py = Math.round(winBounds.y + (anchorRect?.bottom || 90) + 6);
      const popup = new BrowserWindow({
        width: 350,
        height: 440,
        x: Math.max(winBounds.x + 12, px),
        y: py,
        frame: false,
        resizable: false,
        parent: ctx.win,
        backgroundColor: '#0b221a',
        webPreferences: {
          session: ctx.session,
          contextIsolation: true,
          nodeIntegration: false
        }
      });
      popup.loadURL(ext.popupUrl).catch(() => {});
      popup.on('blur', () => {
        if (!popup.isDestroyed()) popup.close();
      });
      ctx.extPopupWindow = popup;
      return true;
    });

    // ---- Settings & Search Engines & Notes & Reading List & Web Panels ----
    ipcMain.handle('settings:get', (e) => this.store.getSettings(this._ctxFromEvent(e).profileId));
    ipcMain.handle('settings:update', (e, patch) => {
      const ctx = this._ctxFromEvent(e);
      const updated = this.store.updateSettings(ctx.profileId, patch);
      // Push live gesture config to open tabs
      for (const t of ctx.tabs) {
        if (t.view && !t.view.webContents.isDestroyed()) {
          t.view.webContents.send('tab:update-runtime-config', {
            gestures: { enabled: !!updated.mouseGesturesEnabled, map: updated.gestures }
          });
        }
      }
      // Sync settings & localized internal tab titles across all windows sharing the same profile
      for (const other of this.windows.values()) {
        if (other.profileId === ctx.profileId) {
          if (patch && patch.language) {
            for (const tb of other.tabs) {
              if (isInternalUrl(tb.url)) tb.title = this._internalPageTitle(other, tb.url);
            }
            if (!other.win.isDestroyed()) {
              other.win.setTitle(tm(updated.language, other.isIncognito ? 'winTitleIncognito' : 'winTitle'));
            }
          }
          this._emitState(other);
        }
      }
      return updated;
    });

    ipcMain.handle('search-engines:list', (e) => this.store.getSearchEngines(this._ctxFromEvent(e).profileId));
    ipcMain.handle('search-engines:save', (e, eng) => this.store.saveSearchEngine(this._ctxFromEvent(e).profileId, eng));
    ipcMain.handle('search-engines:delete', (e, id) => this.store.deleteSearchEngine(this._ctxFromEvent(e).profileId, id));
    ipcMain.handle('search:suggest', async (e, { query, engineId }) => {
      const ctx = this._ctxFromEvent(e);
      const settings = this.store.getSettings(ctx.profileId);
      if (!settings.searchSuggestEnabled) return [];
      const engines = this.store.getSearchEngines(ctx.profileId);
      const eng = engines.find(x => x.id === (engineId || settings.defaultSearchEngine)) || engines[0];
      return this._fetchSuggestions(query, eng?.suggestUrl);
    });

    ipcMain.handle('notes:list', (e) => this.store.getNotes(this._ctxFromEvent(e).profileId));
    ipcMain.handle('notes:save', (e, note) => this.store.saveNote(this._ctxFromEvent(e).profileId, note));
    ipcMain.handle('notes:delete', (e, id) => { this.store.deleteNote(this._ctxFromEvent(e).profileId, id); return true; });

    ipcMain.handle('reading-list:get', (e) => this.store.getReadingList(this._ctxFromEvent(e).profileId));
    ipcMain.handle('reading-list:add', (e, item) => this.store.addToReadingList(this._ctxFromEvent(e).profileId, item));
    ipcMain.handle('reading-list:toggle', (e, id) => this.store.toggleReadingItem(this._ctxFromEvent(e).profileId, id));
    ipcMain.handle('reading-list:remove', (e, id) => this.store.removeReadingItem(this._ctxFromEvent(e).profileId, id));

    ipcMain.handle('web-panels:list', (e) => this.store.getWebPanels(this._ctxFromEvent(e).profileId));
    ipcMain.handle('web-panels:add', (e, panel) => this.store.addWebPanel(this._ctxFromEvent(e).profileId, panel));
    ipcMain.handle('web-panels:remove', (e, id) => this.store.removeWebPanel(this._ctxFromEvent(e).profileId, id));

    ipcMain.on('web-panel:open', (e, { url, bounds }) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx || !url) return;
      if (!ctx.webPanelView) {
        ctx.webPanelView = new WebContentsView({
          webPreferences: {
            session: ctx.session,
            contextIsolation: true,
            nodeIntegration: false
          }
        });
        ctx.webPanelView.setBackgroundColor('#ffffff');
        ctx.win.contentView.addChildView(ctx.webPanelView);
      }
      if (ctx.webPanelUrl !== url) {
        ctx.webPanelUrl = url;
        ctx.webPanelView.webContents.loadURL(url).catch(() => {});
      }
      if (bounds) ctx.viewportBounds.webPanel = bounds;
      this._layoutViews(ctx);
    });

    ipcMain.on('web-panel:close', (e) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return;
      ctx.viewportBounds.webPanel = null;
      if (ctx.webPanelView) ctx.webPanelView.setVisible(false);
    });

    // ---- New Tab Custom Wallpaper (local photo) ----
    ipcMain.handle('wallpaper:pick', async (e) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return { ok: false };
      const lang = this.store.getSettings(ctx.profileId).language;
      const { canceled, filePaths } = await dialog.showOpenDialog(ctx.win, {
        title: lang === 'en' ? 'Choose a local photo as wallpaper' : '选择本地照片作为壁纸',
        filters: [{ name: lang === 'en' ? 'Images' : '图片', extensions: ['jpg', 'jpeg', 'png', 'webp', 'bmp', 'gif'] }],
        properties: ['openFile']
      });
      if (canceled || !filePaths?.[0]) return { ok: false, canceled: true };
      try {
        const src = filePaths[0];
        const ext = (path.extname(src) || '.jpg').toLowerCase();
        const dir = path.join(this.store.getProfileDir(ctx.profileId), 'wallpapers');
        fs.mkdirSync(dir, { recursive: true });
        for (const f of fs.readdirSync(dir)) {
          if (f.startsWith('custom.')) fs.unlinkSync(path.join(dir, f));
        }
        const name = 'custom' + ext;
        fs.copyFileSync(src, path.join(dir, name));
        this.store.updateSettings(ctx.profileId, { newtabWallpaper: 'custom', customWallpaperFile: name });
        for (const other of this.windows.values()) {
          if (other.profileId === ctx.profileId) this._emitState(other);
        }
        return { ok: true, name };
      } catch (err) {
        return { ok: false, error: err.message };
      }
    });
    ipcMain.handle('wallpaper:data', (e) => {
      const ctx = this._ctxFromEvent(e);
      if (!ctx) return null;
      const name = this.store.getSettings(ctx.profileId).customWallpaperFile;
      if (!name || /[\\/]/.test(name)) return null;
      const file = path.join(this.store.getProfileDir(ctx.profileId), 'wallpapers', name);
      if (!fs.existsSync(file)) return null;
      const mime = { '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.png': 'image/png', '.webp': 'image/webp', '.bmp': 'image/bmp', '.gif': 'image/gif' }[path.extname(name).toLowerCase()] || 'image/jpeg';
      return `data:${mime};base64,` + fs.readFileSync(file).toString('base64');
    });

    // ---- Sync ----
    ipcMain.handle('sync:run', async (e) => {
      const ctx = this._ctxFromEvent(e);
      const res = await this.syncEngine.syncNow(ctx.profileId);
      this._emitState(ctx);
      this._toast(ctx, res.ok ? '数据同步完成' : `同步失败: ${res.error}`, res.ok ? 'info' : 'error');
      return res;
    });
    ipcMain.handle('sync:pick-folder', async (e) => {
      const ctx = this._ctxFromEvent(e);
      const { canceled, filePaths } = await dialog.showOpenDialog(ctx.win, {
        title: '选择本地/云盘同步目录',
        properties: ['openDirectory', 'createDirectory']
      });
      return canceled ? null : filePaths[0];
    });
    ipcMain.handle('sync:export-file', async (e, passphrase) => {
      const ctx = this._ctxFromEvent(e);
      const { canceled, filePath } = await dialog.showSaveDialog(ctx.win, {
        title: '导出加密同步快照',
        defaultPath: path.join(app.getPath('documents'), `jovqo-sync-${Date.now()}.jovqo-sync`),
        filters: [{ name: 'JOVQO 同步包', extensions: ['jovqo-sync', 'json'] }]
      });
      if (canceled || !filePath) return { ok: false };
      return this.syncEngine.exportToFile(ctx.profileId, filePath, passphrase);
    });
    ipcMain.handle('sync:import-file', async (e, passphrase) => {
      const ctx = this._ctxFromEvent(e);
      const { canceled, filePaths } = await dialog.showOpenDialog(ctx.win, {
        title: '导入加密同步快照',
        filters: [{ name: 'JOVQO 同步包', extensions: ['jovqo-sync', 'json'] }],
        properties: ['openFile']
      });
      if (canceled || !filePaths?.[0]) return { ok: false };
      try {
        const res = this.syncEngine.importFromFile(ctx.profileId, filePaths[0], passphrase);
        this._emitState(ctx);
        this._toast(ctx, '同步包导入并合并完成');
        return res;
      } catch (err) {
        return { ok: false, error: err.message };
      }
    });

    // ---- Profiles & Multi-Account & Privacy ----
    ipcMain.handle('profiles:list', () => this.store.getProfiles());
    ipcMain.handle('profiles:create', (e, opts) => {
      const p = this.store.createProfile(opts);
      for (const c of this.windows.values()) this._emitState(c);
      return p;
    });
    ipcMain.handle('profiles:update', (e, { id, patch }) => {
      const p = this.store.updateProfile(id, patch);
      for (const c of this.windows.values()) this._emitState(c);
      return p;
    });
    ipcMain.handle('profiles:delete', (e, id) => {
      const ok = this.store.deleteProfile(id);
      for (const c of this.windows.values()) this._emitState(c);
      return ok;
    });
    ipcMain.handle('profiles:open-window', async (_e, profileId) => {
      this.store.setActiveProfile(profileId);
      const ctx = await this.createBrowserWindow({ profileId, isIncognito: false });
      return ctx.id;
    });
    ipcMain.handle('window:open-incognito', async (e) => {
      const ctx = this._ctxFromEvent(e);
      const inc = await this.createBrowserWindow({ profileId: ctx?.profileId || 'default', isIncognito: true });
      return inc.id;
    });
    ipcMain.handle('privacy:clear-data', async (e, opts = {}) => {
      const ctx = this._ctxFromEvent(e);
      const storages = [];
      if (opts.cookies) storages.push('cookies');
      if (opts.localStorage) storages.push('localstorage', 'indexdb', 'serviceworkers');
      if (opts.cache) await ctx.session.clearCache();
      if (storages.length > 0) await ctx.session.clearStorageData({ storages });
      if (opts.history && !ctx.isIncognito) this.store.clearHistory(ctx.profileId, 0);
      this._toast(ctx, '已清除选定的浏览隐私数据');
      return true;
    });

    // ---- OTA update (JOVQO standard: check -> show notes -> user confirms
    //      Mirror-first/direct-last, no proxy: ota.js runs in this main
    //      process over Node https with agent:false — NOT via Electron
    //      session/net (sessions serve browser tabs only, no setProxy
    //      anywhere), so system/Chromium proxy settings cannot break
    //      updates when the VPN/proxy is off. See ota.js header.
    //      -> SHA-256 verified download -> backup -> replace -> rollback,
    //      with live progress events and cancellation) ----
    // The renderer never supplies download URLs: ota:apply only applies the
    // exact version this main process last returned from ota:check.
    // Progress is pushed to the requesting window as 'ota:progress' events:
    // {stage, downloaded, total, percent, speed, eta, version, ...}.
    // The download runs in the main process, so it continues in the
    // background if the user leaves the About page.
    ipcMain.handle('ota:check', async (e) => {
      const send = (ev) => {
        try { if (!e.sender.isDestroyed()) e.sender.send('ota:progress', ev); } catch (_) { /* window gone */ }
      };
      const result = await ota.checkLatest(app.getVersion(), 'K-Aviqo/jovqo-browser', {
        // CI asset naming convention; check uses releases/latest redirect
        // + releases.atom mirrors, never the rate-limited REST API.
        assetNameTemplate: '{repoName}-windows-v{version}.zip',
        // Dummy/test overrides only; unset in production.
        githubBase: process.env.JOVQO_OTA_GITHUB_BASE || undefined,
        apiBase: process.env.JOVQO_OTA_API_BASE || undefined,
        onProgress: send
      });
      this._otaLastCheck = result.status === 'update' ? result : null;
      return result;
    });
    ipcMain.handle('ota:cancel', async () => {
      if (this._otaAbort) {
        this._otaAbort.abort();
        return { ok: true, cancelling: true };
      }
      return { ok: false, reason: 'not_running' };
    });
    ipcMain.handle('ota:apply', async (e, payload = {}) => {
      if (payload.confirmed !== true) {
        return { ok: false, refused: true, reason: 'not_confirmed',
          message: '未经用户确认，已拒绝更新。', messageEn: 'Update refused: user confirmation required.' };
      }
      if (this._otaAbort) {
        return { ok: false, refused: true, reason: 'busy',
          message: '已有更新正在进行。', messageEn: 'An update is already in progress.' };
      }
      const pending = this._otaLastCheck;
      if (!pending || !pending.update || pending.update.version !== payload.version) {
        return { ok: false, refused: true, reason: 'stale_check',
          message: '检查结果已过期，请重新检查更新。', messageEn: 'Check result expired; check again.' };
      }
      const send = (ev) => {
        try { if (!e.sender.isDestroyed()) e.sender.send('ota:progress', ev); } catch (_) { /* window gone */ }
      };
      const controller = new AbortController();
      this._otaAbort = controller;
      try {
        const destDir = path.join(app.getPath('userData'), 'ota-downloads');
        let downloaded;
        try {
          downloaded = await ota.downloadVerified(pending.update, destDir, {
            onProgress: send, signal: controller.signal
          });
        } catch (err) {
          if (ota.isAbortError(err)) {
            // Keep _otaLastCheck so the user can retry without re-checking.
            // Terminal progress event too: failure/cancel must never be
            // silent for any progress listener.
            send({ stage: 'cancelled', reason: 'cancelled', version: pending.update.version,
              message: '已取消下载，未做任何更改。',
              messageEn: 'Download cancelled; nothing was changed.' });
            return { ok: false, cancelled: true, reason: 'cancelled', version: pending.update.version,
              message: '已取消下载，未做任何更改。',
              messageEn: 'Download cancelled; nothing was changed.' };
          }
          send({ stage: 'failed', reason: 'download_failed', version: pending.update.version,
            message: '下载失败：' + err.message, messageEn: 'Download failed: ' + err.message });
          return { ok: false, reason: 'download_failed', error: err.message,
            message: '下载失败：' + err.message, messageEn: 'Download failed: ' + err.message };
        }
        if (!downloaded) {
          // Checksum missing/mismatched: file already deleted by ota module.
          send({ stage: 'failed', reason: 'checksum_failed', version: pending.update.version,
            message: 'SHA-256 校验失败，更新包已删除，未做任何更改。',
            messageEn: 'SHA-256 verification failed; package deleted, nothing changed.' });
          return { ok: false, reason: 'checksum_failed',
            message: 'SHA-256 校验失败，更新包已删除，未做任何更改。',
            messageEn: 'SHA-256 verification failed; package deleted, nothing changed.' };
        }
        this._otaLastCheck = null;
        // Installer asset: launch it and quit. Portable asset: replace exe via
        // the updater script (backup + rollback) after this process exits.
        // Either way backup/replace happen after exit, so report 'installing'
        // honestly; the relaunched app is the new version.
        if (/setup|installer/i.test(downloaded.assetName)) {
          send({
            stage: 'installing', downloaded: downloaded.size, total: downloaded.size,
            percent: 100, speed: null, eta: 0, version: downloaded.version,
            message: '校验通过，正在启动安装程序…',
            messageEn: 'Verified. Launching the installer…'
          });
          const { spawn } = require('child_process');
          spawn(downloaded.filePath, [], { detached: true, stdio: 'ignore' }).unref();
          setTimeout(() => app.quit(), 600);
          return { ok: true, mode: 'installer', version: downloaded.version };
        }
        const applied = await ota.applyUpdate({
          confirmed: true,
          currentPath: process.execPath,
          newPath: downloaded.filePath,
          backupPath: `${process.execPath}.bak`,
          pid: process.pid,
          onProgress: send,
          signal: controller.signal,
          version: downloaded.version
        });
        if (applied.ok) setTimeout(() => app.quit(), 600);
        return { ...applied, version: downloaded.version };
      } finally {
        if (this._otaAbort === controller) this._otaAbort = null;
      }
    });
  }
}

module.exports = { WindowManager };
