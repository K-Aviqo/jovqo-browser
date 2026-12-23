const { contextBridge, ipcRenderer } = require('electron');

function on(channel, cb) {
  const listener = (_event, data) => cb(data);
  ipcRenderer.on(channel, listener);
  return () => ipcRenderer.removeListener(channel, listener);
}

contextBridge.exposeInMainWorld('jovqoAPI', {
  // Window controls
  windowControl: (action) => ipcRenderer.invoke('window:control', action),
  getBootstrap: () => ipcRenderer.invoke('window:bootstrap'),
  setViewportBounds: (bounds) => ipcRenderer.send('window:set-viewport-bounds', bounds),
  setOverlayActive: (active) => ipcRenderer.send('window:set-overlay-active', active),

  // Tabs & Groups
  tabCreate: (opts) => ipcRenderer.invoke('tab:create', opts),
  tabClose: (tabId) => ipcRenderer.invoke('tab:close', tabId),
  tabActivate: (tabId) => ipcRenderer.invoke('tab:activate', tabId),
  tabNavigate: (tabId, input) => ipcRenderer.invoke('tab:navigate', { tabId, input }),
  tabAction: (tabId, action, payload) => ipcRenderer.invoke('tab:action', { tabId, action, payload }),
  tabReorder: (orderedIds) => ipcRenderer.invoke('tab:reorder', orderedIds),
  tabReopenClosed: () => ipcRenderer.invoke('tab:reopen-closed'),
  groupCreate: (opts) => ipcRenderer.invoke('group:create', opts),
  groupUpdate: (groupId, patch) => ipcRenderer.invoke('group:update', { groupId, patch }),
  groupDelete: (groupId) => ipcRenderer.invoke('group:delete', groupId),
  tabSetGroup: (tabId, groupId) => ipcRenderer.invoke('tab:set-group', { tabId, groupId }),

  // Split Screen
  splitToggle: (opts) => ipcRenderer.invoke('split:toggle', opts),
  splitSwap: () => ipcRenderer.invoke('split:swap'),
  splitSetSecondary: (tabId) => ipcRenderer.invoke('split:set-secondary', tabId),
  splitSetOrientation: (orientation) => ipcRenderer.invoke('split:set-orientation', orientation),

  // Find in Page
  findInPage: (tabId, text, opts) => ipcRenderer.invoke('tab:find', { tabId, text, opts }),
  stopFindInPage: (tabId) => ipcRenderer.invoke('tab:stop-find', tabId),

  // DevTools
  toggleDevTools: (tabId, mode) => ipcRenderer.invoke('tab:devtools', { tabId, mode }),

  // Translation & Reader Mode
  translatePage: (tabId, targetLang) => ipcRenderer.invoke('tab:translate-page', { tabId, targetLang }),
  translateText: (text, targetLang) => ipcRenderer.invoke('translate:text', { text, targetLang }),
  enterReaderMode: (tabId) => ipcRenderer.invoke('tab:enter-reader', tabId),

  // Screenshot
  captureScreenshot: (tabId, mode) => ipcRenderer.invoke('screenshot:capture', { tabId, mode }),
  saveScreenshot: (dataUrl, defaultName) => ipcRenderer.invoke('screenshot:save', { dataUrl, defaultName }),
  copyImageToClipboard: (dataUrl) => ipcRenderer.invoke('screenshot:copy', dataUrl),

  // Bookmarks
  bookmarksList: () => ipcRenderer.invoke('bookmarks:list'),
  bookmarksAdd: (bm) => ipcRenderer.invoke('bookmarks:add', bm),
  bookmarksUpdate: (id, patch) => ipcRenderer.invoke('bookmarks:update', { id, patch }),
  bookmarksRemove: (idOrUrl) => ipcRenderer.invoke('bookmarks:remove', idOrUrl),
  bookmarksExportHtml: () => ipcRenderer.invoke('bookmarks:export-html'),
  bookmarksImportHtml: () => ipcRenderer.invoke('bookmarks:import-html'),

  // History
  historyList: (query) => ipcRenderer.invoke('history:list', query),
  historyDelete: (id) => ipcRenderer.invoke('history:delete', id),
  historyClear: (range) => ipcRenderer.invoke('history:clear', range),

  // Downloads
  downloadsList: () => ipcRenderer.invoke('downloads:list'),
  downloadsAction: (id, action) => ipcRenderer.invoke('downloads:action', { id, action }),
  downloadsClear: () => ipcRenderer.invoke('downloads:clear'),

  // AdBlock & Tracker Shield
  shieldGetInfo: (tabId) => ipcRenderer.invoke('shield:info', tabId),
  shieldToggleSite: (host) => ipcRenderer.invoke('shield:toggle-site', host),
  shieldSetCustomRules: (rules) => ipcRenderer.invoke('shield:set-rules', rules),

  // Password Vault
  vaultStatus: () => ipcRenderer.invoke('vault:status'),
  vaultUnlock: (masterPassword) => ipcRenderer.invoke('vault:unlock', masterPassword),
  vaultLock: () => ipcRenderer.invoke('vault:lock'),
  vaultSetMaster: (newPassword, currentPassword) => ipcRenderer.invoke('vault:set-master', { newPassword, currentPassword }),
  vaultList: (query) => ipcRenderer.invoke('vault:list', query),
  vaultSave: (entry) => ipcRenderer.invoke('vault:save', entry),
  vaultRemove: (id) => ipcRenderer.invoke('vault:remove', id),
  vaultGenerate: (opts) => ipcRenderer.invoke('vault:generate', opts),
  vaultExport: (passphrase) => ipcRenderer.invoke('vault:export', passphrase),
  vaultImport: (passphrase) => ipcRenderer.invoke('vault:import', passphrase),

  // Chrome Extensions
  extensionsList: () => ipcRenderer.invoke('extensions:list'),
  extensionsInstallUnpacked: () => ipcRenderer.invoke('extensions:install-unpacked'),
  extensionsInstallPackage: () => ipcRenderer.invoke('extensions:install-package'),
  extensionsToggle: (uid, enabled) => ipcRenderer.invoke('extensions:toggle', { uid, enabled }),
  extensionsReload: (uid) => ipcRenderer.invoke('extensions:reload', uid),
  extensionsRemove: (uid) => ipcRenderer.invoke('extensions:remove', uid),
  extensionsOpenPopup: (uid, anchorRect) => ipcRenderer.invoke('extensions:open-popup', { uid, anchorRect }),

  // Settings & Search Engines & Notes & Reading List & Web Panels
  settingsGet: () => ipcRenderer.invoke('settings:get'),
  settingsUpdate: (patch) => ipcRenderer.invoke('settings:update', patch),
  wallpaperPick: () => ipcRenderer.invoke('wallpaper:pick'),
  wallpaperData: () => ipcRenderer.invoke('wallpaper:data'),
  searchEnginesList: () => ipcRenderer.invoke('search-engines:list'),
  searchEnginesSave: (engine) => ipcRenderer.invoke('search-engines:save', engine),
  searchEnginesDelete: (id) => ipcRenderer.invoke('search-engines:delete', id),
  searchSuggest: (query, engineId) => ipcRenderer.invoke('search:suggest', { query, engineId }),

  notesList: () => ipcRenderer.invoke('notes:list'),
  notesSave: (note) => ipcRenderer.invoke('notes:save', note),
  notesDelete: (id) => ipcRenderer.invoke('notes:delete', id),

  readingListGet: () => ipcRenderer.invoke('reading-list:get'),
  readingListAdd: (item) => ipcRenderer.invoke('reading-list:add', item),
  readingListToggle: (id) => ipcRenderer.invoke('reading-list:toggle', id),
  readingListRemove: (id) => ipcRenderer.invoke('reading-list:remove', id),

  webPanelsList: () => ipcRenderer.invoke('web-panels:list'),
  webPanelsAdd: (panel) => ipcRenderer.invoke('web-panels:add', panel),
  webPanelsRemove: (id) => ipcRenderer.invoke('web-panels:remove', id),
  webPanelOpen: (url, bounds) => ipcRenderer.send('web-panel:open', { url, bounds }),
  webPanelClose: () => ipcRenderer.send('web-panel:close'),

  // Sync
  syncRun: () => ipcRenderer.invoke('sync:run'),
  syncPickFolder: () => ipcRenderer.invoke('sync:pick-folder'),
  syncExportFile: (passphrase) => ipcRenderer.invoke('sync:export-file', passphrase),
  syncImportFile: (passphrase) => ipcRenderer.invoke('sync:import-file', passphrase),

  // Profiles & Incognito (Multi-Account / Multi-Window)
  profilesList: () => ipcRenderer.invoke('profiles:list'),
  profilesCreate: (opts) => ipcRenderer.invoke('profiles:create', opts),
  profilesUpdate: (id, patch) => ipcRenderer.invoke('profiles:update', { id, patch }),
  profilesDelete: (id) => ipcRenderer.invoke('profiles:delete', id),
  profilesOpenWindow: (profileId) => ipcRenderer.invoke('profiles:open-window', profileId),
  openIncognitoWindow: () => ipcRenderer.invoke('window:open-incognito'),
  clearBrowsingData: (opts) => ipcRenderer.invoke('privacy:clear-data', opts),

  // OTA update (check shows version+notes; apply needs explicit confirm;
  // progress events stream via onOtaProgress, otaCancel aborts the download)
  otaCheck: () => ipcRenderer.invoke('ota:check'),
  otaApply: (version) => ipcRenderer.invoke('ota:apply', { confirmed: true, version }),
  otaCancel: () => ipcRenderer.invoke('ota:cancel'),
  onOtaProgress: (cb) => on('ota:progress', cb),

  // Events from Main -> UI
  onStateUpdate: (cb) => on('browser:state', cb),
  onDownloadUpdate: (cb) => on('browser:download-update', cb),
  onFindResult: (cb) => on('browser:find-result', cb),
  onPasswordPrompt: (cb) => on('browser:password-prompt', cb),
  onReaderReady: (cb) => on('browser:reader-ready', cb),
  onToast: (cb) => on('browser:toast', cb),
  onShortcutTrigger: (cb) => on('browser:shortcut', cb),
  onTranslateResult: (cb) => on('browser:translate-result', cb)
});
