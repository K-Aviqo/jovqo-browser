const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DEFAULT_SEARCH_ENGINES = [
  {
    id: 'bing',
    name: 'Bing 必应',
    keyword: 'b',
    url: 'https://www.bing.com/search?q={q}',
    suggestUrl: 'https://api.bing.com/osjson.aspx?query={q}',
    icon: 'B'
  },
  {
    id: 'google',
    name: 'Google',
    keyword: 'g',
    url: 'https://www.google.com/search?q={q}',
    suggestUrl: 'https://suggestqueries.google.com/complete/search?client=firefox&q={q}',
    icon: 'G'
  },
  {
    id: 'baidu',
    name: '百度',
    keyword: 'bd',
    url: 'https://www.baidu.com/s?wd={q}',
    suggestUrl: '',
    icon: '度'
  },
  {
    id: 'duckduckgo',
    name: 'DuckDuckGo',
    keyword: 'ddg',
    url: 'https://duckduckgo.com/?q={q}',
    suggestUrl: 'https://duckduckgo.com/ac/?q={q}&type=list',
    icon: 'D'
  },
  {
    id: 'bilibili',
    name: '哔哩哔哩',
    keyword: 'bili',
    url: 'https://search.bilibili.com/all?keyword={q}',
    suggestUrl: '',
    icon: 'B站'
  },
  {
    id: 'zhihu',
    name: '知乎',
    keyword: 'zh',
    url: 'https://www.zhihu.com/search?type=content&q={q}',
    suggestUrl: '',
    icon: '知'
  },
  {
    id: 'wikipedia',
    name: 'Wikipedia',
    keyword: 'w',
    url: 'https://zh.wikipedia.org/wiki/Special:Search?search={q}',
    suggestUrl: '',
    icon: 'W'
  }
];

const DEFAULT_BOOKMARKS = [
  { id: 'bm-1', title: '百度', url: 'https://www.baidu.com', folder: '书签栏', icon: '', createdAt: Date.now() - 80000 },
  { id: 'bm-2', title: 'Bing 必应', url: 'https://www.bing.com', folder: '书签栏', icon: '', createdAt: Date.now() - 70000 },
  { id: 'bm-3', title: 'Wikipedia', url: 'https://www.wikipedia.org', folder: '书签栏', icon: '', createdAt: Date.now() - 60000 },
  { id: 'bm-4', title: '谷歌', url: 'https://www.google.com', folder: '书签栏', icon: '', createdAt: Date.now() - 50000 },
  { id: 'bm-5', title: 'Hacker News', url: 'https://news.ycombinator.com', folder: '资讯阅读', icon: '', createdAt: Date.now() - 40000 },
  { id: 'bm-6', title: '哔哩哔哩', url: 'https://www.bilibili.com', folder: '常用影音', icon: '', createdAt: Date.now() - 30000 }
];

const DEFAULT_WEB_PANELS = [
  { id: 'wp-1', title: '必应搜索', url: 'https://www.bing.com', icon: '🔍' },
  { id: 'wp-2', title: 'Wikipedia', url: 'https://zh.m.wikipedia.org', icon: '📚' },
  { id: 'wp-3', title: '百度', url: 'https://www.baidu.com', icon: '🐾' }
];

const DEFAULT_SHORTCUTS = {
  newTab: 'Ctrl+T',
  closeTab: 'Ctrl+W',
  reopenTab: 'Ctrl+Shift+T',
  focusOmnibox: 'Ctrl+L',
  reload: 'Ctrl+R',
  hardReload: 'Ctrl+Shift+R',
  findInPage: 'Ctrl+F',
  toggleBookmarksBar: 'Ctrl+Shift+B',
  bookmarkPage: 'Ctrl+D',
  openHistory: 'Ctrl+H',
  openDownloads: 'Ctrl+J',
  newIncognito: 'Ctrl+Shift+N',
  toggleVerticalTabs: 'Ctrl+Shift+V',
  toggleSplitView: 'Ctrl+Shift+E',
  toggleSidebar: 'Ctrl+Shift+P',
  toggleReaderMode: 'Alt+R',
  translatePage: 'Alt+T',
  screenshotMenu: 'Ctrl+Shift+S',
  toggleDevTools: 'F12',
  nextTab: 'Ctrl+Tab',
  prevTab: 'Ctrl+Shift+Tab',
  zoomIn: 'Ctrl+=',
  zoomOut: 'Ctrl+-',
  zoomReset: 'Ctrl+0',
  openSettings: 'Ctrl+,'
};

const DEFAULT_GESTURES = {
  L: 'back',
  R: 'forward',
  D: 'newTab',
  DR: 'closeTab',
  DL: 'reopenTab',
  UD: 'reload',
  U: 'scrollTop',
  DU: 'scrollBottom',
  RU: 'nextTab',
  LU: 'prevTab'
};

function createDefaultSettings() {
  return {
    language: 'zh-CN',           // zh-CN | en
    theme: 'nebula-violet',      // nebula-violet | pine-gold | obsidian-gold | frosted-pine | amber-forest | aurora-jade
    newtabWallpaper: 'nebula',   // none | nebula | aurora-violet | deep-space | twilight | custom
    customWallpaperFile: '',     // file name inside <profile>/wallpapers/
    glassBlur: 22,               // px
    glassOpacity: 0.72,          // 0.45 - 0.95
    accentColor: '#d4af37',      // custom gold override
    tabLayout: 'horizontal',     // horizontal | vertical
    verticalTabsCollapsed: false,
    showBookmarksBar: true,
    showSidebar: false,
    activeSidebarPanel: 'bookmarks',
    defaultSearchEngine: 'bing',
    searchSuggestEnabled: false,
    homepage: 'jovqo://newtab',
    restoreSessionOnStart: true,
    adblockEnabled: true,
    trackerProtection: true,
    httpsUpgrade: false,
    antiFingerprint: true,
    sendDNT: true,
    blockThirdPartyCookies: false,
    mouseGesturesEnabled: true,
    gestures: { ...DEFAULT_GESTURES },
    shortcuts: { ...DEFAULT_SHORTCUTS },
    translateEnabled: false,
    translateProvider: 'google', // google | mymemory | custom
    translateTargetLang: 'zh-CN',
    translateCustomUrl: '',
    translateCustomKey: '',
    translateCustomModel: 'gpt-4o-mini',
    readerTheme: 'pine',         // pine | paper | sepia | night
    readerFontSize: 18,
    readerLineHeight: 1.85,
    readerWidth: 740,
    readerFontFamily: 'serif',
    downloadDir: '',
    syncConfig: {
      enabled: false,
      mode: 'local-folder',      // local-folder | webdav
      localFolder: '',
      webdavUrl: '',
      webdavUser: '',
      webdavPass: '',
      syncPassphrase: '',
      syncBookmarks: true,
      syncHistory: true,
      syncPasswords: true,
      syncSettings: true,
      lastSyncAt: 0,
      lastSyncStatus: '未同步'
    },
    speedDials: [
      { id: 'sd-1', title: '百度', url: 'https://www.baidu.com', color: '#1a3b2e' },
      { id: 'sd-2', title: 'Bing 必应', url: 'https://www.bing.com', color: '#153830' },
      { id: 'sd-3', title: 'Wikipedia', url: 'https://www.wikipedia.org', color: '#213a2f' },
      { id: 'sd-4', title: '谷歌', url: 'https://www.google.com', color: '#1b3d35' },
      { id: 'sd-5', title: '哔哩哔哩', url: 'https://www.bilibili.com', color: '#1f362c' },
      { id: 'sd-6', title: '知乎', url: 'https://www.zhihu.com', color: '#18372e' }
    ]
  };
}

class Store {
  constructor(userDataPath) {
    this.rootDir = path.join(userDataPath, 'jovqo-data');
    this.profilesDir = path.join(this.rootDir, 'profiles');
    this.globalFile = path.join(this.rootDir, 'global.json');
    this._ensureDir(this.rootDir);
    this._ensureDir(this.profilesDir);

    this.global = this._readJson(this.globalFile, {
      activeProfileId: 'default',
      profiles: [
        {
          id: 'default',
          name: '主配置文件 (JOVQO)',
          avatar: '🌲',
          color: '#d4af37',
          createdAt: Date.now()
        }
      ]
    });
    if (!Array.isArray(this.global.profiles) || this.global.profiles.length === 0) {
      this.global.profiles = [{
        id: 'default',
        name: '主配置文件 (JOVQO)',
        avatar: '🌲',
        color: '#d4af37',
        createdAt: Date.now()
      }];
      this.global.activeProfileId = 'default';
    }
    this._writeJson(this.globalFile, this.global);
    this.profileCaches = new Map();
  }

  _ensureDir(dir) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }

  _readJson(filePath, fallback) {
    try {
      if (fs.existsSync(filePath)) {
        const raw = fs.readFileSync(filePath, 'utf8');
        return JSON.parse(raw);
      }
    } catch (err) {
      console.error('[Store] Failed to read JSON:', filePath, err.message);
    }
    return JSON.parse(JSON.stringify(fallback));
  }

  _writeJson(filePath, data) {
    try {
      this._ensureDir(path.dirname(filePath));
      const tmp = filePath + '.' + process.pid + '.' + Date.now() + '.tmp';
      fs.writeFileSync(tmp, JSON.stringify(data, null, 2), 'utf8');
      fs.renameSync(tmp, filePath);
    } catch (err) {
      console.error('[Store] Failed to write JSON:', filePath, err.message);
    }
  }

  // ---- Profiles (Multi-Account / Multi-Profile) ----
  getProfiles() {
    return this.global.profiles;
  }

  getActiveProfileId() {
    return this.global.activeProfileId || 'default';
  }

  getProfile(profileId) {
    return this.global.profiles.find(p => p.id === profileId) || this.global.profiles[0];
  }

  setActiveProfile(profileId) {
    if (this.global.profiles.some(p => p.id === profileId)) {
      this.global.activeProfileId = profileId;
      this._writeJson(this.globalFile, this.global);
      return true;
    }
    return false;
  }

  createProfile({ name, avatar = '✨', color = '#d4af37' }) {
    const id = 'profile_' + crypto.randomBytes(4).toString('hex');
    const profile = {
      id,
      name: (name || '新配置').trim().slice(0, 32),
      avatar,
      color,
      createdAt: Date.now()
    };
    this.global.profiles.push(profile);
    this._writeJson(this.globalFile, this.global);
    this.getProfileData(id); // initialize files
    return profile;
  }

  updateProfile(profileId, patch) {
    const p = this.global.profiles.find(x => x.id === profileId);
    if (!p) return null;
    if (patch.name) p.name = String(patch.name).trim().slice(0, 32);
    if (patch.avatar) p.avatar = patch.avatar;
    if (patch.color) p.color = patch.color;
    this._writeJson(this.globalFile, this.global);
    return p;
  }

  deleteProfile(profileId) {
    if (profileId === 'default' || this.global.profiles.length <= 1) return false;
    this.global.profiles = this.global.profiles.filter(p => p.id !== profileId);
    if (this.global.activeProfileId === profileId) {
      this.global.activeProfileId = this.global.profiles[0].id;
    }
    this._writeJson(this.globalFile, this.global);
    this.profileCaches.delete(profileId);
    const dir = this.getProfileDir(profileId);
    try {
      if (fs.existsSync(dir)) fs.rmSync(dir, { recursive: true, force: true });
    } catch (_) {}
    return true;
  }

  getProfileDir(profileId) {
    const safeId = String(profileId || 'default').replace(/[^a-zA-Z0-9_-]/g, '');
    const dir = path.join(this.profilesDir, safeId);
    this._ensureDir(dir);
    return dir;
  }

  getProfileData(profileId) {
    const id = profileId || 'default';
    if (this.profileCaches.has(id)) {
      return this.profileCaches.get(id);
    }
    const dir = this.getProfileDir(id);
    const defaultSettings = createDefaultSettings();
    const rawSettings = this._readJson(path.join(dir, 'settings.json'), defaultSettings);
    const settings = {
      ...defaultSettings,
      ...rawSettings,
      gestures: { ...DEFAULT_GESTURES, ...(rawSettings.gestures || {}) },
      shortcuts: { ...DEFAULT_SHORTCUTS, ...(rawSettings.shortcuts || {}) },
      syncConfig: { ...defaultSettings.syncConfig, ...(rawSettings.syncConfig || {}) }
    };

    const data = {
      settings,
      bookmarks: this._readJson(path.join(dir, 'bookmarks.json'), DEFAULT_BOOKMARKS),
      history: this._readJson(path.join(dir, 'history.json'), []),
      downloads: this._readJson(path.join(dir, 'downloads.json'), []),
      searchEngines: this._readJson(path.join(dir, 'search-engines.json'), DEFAULT_SEARCH_ENGINES),
      notes: this._readJson(path.join(dir, 'notes.json'), [
        {
          id: 'note-welcome',
          title: '欢迎使用 JOVQO',
          content: 'JOVQO Browser — 作者 JOVQO。\n\n快捷键速查：\n• Ctrl+Shift+V：切换垂直/水平标签\n• Ctrl+Shift+E：开启/关闭双屏分屏\n• Ctrl+Shift+S：区域/全页截图标注\n• Alt+R：一键纯净阅读模式\n• Alt+T：网页全文翻译\n• 右键按住拖动：鼠标手势',
          updatedAt: Date.now()
        }
      ]),
      readingList: this._readJson(path.join(dir, 'reading-list.json'), []),
      webPanels: this._readJson(path.join(dir, 'web-panels.json'), DEFAULT_WEB_PANELS),
      adblockCustom: this._readJson(path.join(dir, 'adblock-custom.json'), {
        allowlist: [],
        customRules: [],
        totalBlocked: 0
      }),
      sessionTabs: this._readJson(path.join(dir, 'session-tabs.json'), {
        tabs: [],
        groups: [],
        activeTabId: null
      }),
      extensionsMeta: this._readJson(path.join(dir, 'extensions.json'), {
        installed: []
      })
    };

    this.profileCaches.set(id, data);
    return data;
  }

  saveProfileKey(profileId, key) {
    const id = profileId || 'default';
    const data = this.getProfileData(id);
    const dir = this.getProfileDir(id);
    const fileMap = {
      settings: 'settings.json',
      bookmarks: 'bookmarks.json',
      history: 'history.json',
      downloads: 'downloads.json',
      searchEngines: 'search-engines.json',
      notes: 'notes.json',
      readingList: 'reading-list.json',
      webPanels: 'web-panels.json',
      adblockCustom: 'adblock-custom.json',
      sessionTabs: 'session-tabs.json',
      extensionsMeta: 'extensions.json'
    };
    const file = fileMap[key];
    if (!file) return;
    this._writeJson(path.join(dir, file), data[key]);
  }

  // ---- Bookmarks ----
  getBookmarks(profileId) {
    return this.getProfileData(profileId).bookmarks;
  }

  addBookmark(profileId, { title, url, folder = '书签栏', icon = '' }) {
    const data = this.getProfileData(profileId);
    const existing = data.bookmarks.find(b => b.url === url);
    if (existing) {
      existing.title = title || existing.title;
      existing.folder = folder || existing.folder;
      if (icon) existing.icon = icon;
      existing.updatedAt = Date.now();
      this.saveProfileKey(profileId, 'bookmarks');
      return existing;
    }
    const item = {
      id: 'bm_' + crypto.randomBytes(5).toString('hex'),
      title: title || url,
      url,
      folder,
      icon,
      createdAt: Date.now(),
      updatedAt: Date.now()
    };
    data.bookmarks.unshift(item);
    this.saveProfileKey(profileId, 'bookmarks');
    return item;
  }

  updateBookmark(profileId, id, patch) {
    const data = this.getProfileData(profileId);
    const bm = data.bookmarks.find(b => b.id === id);
    if (!bm) return null;
    if (patch.title !== undefined) bm.title = patch.title;
    if (patch.url !== undefined) bm.url = patch.url;
    if (patch.folder !== undefined) bm.folder = patch.folder;
    bm.updatedAt = Date.now();
    this.saveProfileKey(profileId, 'bookmarks');
    return bm;
  }

  removeBookmark(profileId, idOrUrl) {
    const data = this.getProfileData(profileId);
    const before = data.bookmarks.length;
    data.bookmarks = data.bookmarks.filter(b => b.id !== idOrUrl && b.url !== idOrUrl);
    if (data.bookmarks.length !== before) {
      this.saveProfileKey(profileId, 'bookmarks');
      return true;
    }
    return false;
  }

  exportBookmarksHtml(profileId) {
    const bms = this.getBookmarks(profileId);
    const folders = {};
    for (const bm of bms) {
      const f = bm.folder || '书签栏';
      if (!folders[f]) folders[f] = [];
      folders[f].push(bm);
    }
    const escapeHtml = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    let html = `<!DOCTYPE NETSCAPE-Bookmark-file-1>\n<!-- Exported by JOVQO (Author: JOVQO) -->\n<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">\n<TITLE>JOVQO Bookmarks</TITLE>\n<H1>Bookmarks</H1>\n<DL><p>\n`;
    for (const [folder, items] of Object.entries(folders)) {
      html += `  <DT><H3>${escapeHtml(folder)}</H3>\n  <DL><p>\n`;
      for (const item of items) {
        const ts = Math.floor((item.createdAt || Date.now()) / 1000);
        html += `    <DT><A HREF="${escapeHtml(item.url)}" ADD_DATE="${ts}">${escapeHtml(item.title)}</A>\n`;
      }
      html += `  </DL><p>\n`;
    }
    html += `</DL><p>\n`;
    return html;
  }

  importBookmarksHtml(profileId, html) {
    const regex = /<A\s+[^>]*HREF="([^"]+)"[^>]*>([^<]*)<\/A>/gi;
    let match;
    let count = 0;
    while ((match = regex.exec(html)) !== null) {
      const url = match[1].trim();
      const title = match[2].trim() || url;
      if (/^https?:\/\//i.test(url)) {
        this.addBookmark(profileId, { title, url, folder: '导入书签' });
        count++;
      }
    }
    return count;
  }

  // ---- History ----
  getHistory(profileId, query = '', limit = 300) {
    const list = this.getProfileData(profileId).history;
    const q = (query || '').trim().toLowerCase();
    const filtered = q
      ? list.filter(h => (h.title || '').toLowerCase().includes(q) || (h.url || '').toLowerCase().includes(q))
      : list;
    return filtered.slice(0, limit);
  }

  recordHistory(profileId, { url, title, favicon = '' }) {
    if (!url || url.startsWith('jovqo://') || url.startsWith('about:') || url.startsWith('devtools://')) return;
    const data = this.getProfileData(profileId);
    const now = Date.now();
    // Deduplicate recent identical visit within 2 minutes
    const existingIdx = data.history.findIndex(h => h.url === url && (now - h.visitedAt) < 120000);
    if (existingIdx !== -1) {
      const item = data.history.splice(existingIdx, 1)[0];
      item.title = title || item.title;
      item.favicon = favicon || item.favicon;
      item.visitedAt = now;
      item.visitCount = (item.visitCount || 1) + 1;
      data.history.unshift(item);
    } else {
      data.history.unshift({
        id: 'his_' + crypto.randomBytes(5).toString('hex'),
        url,
        title: title || url,
        favicon,
        visitedAt: now,
        visitCount: 1
      });
    }
    if (data.history.length > 5000) {
      data.history.length = 5000;
    }
    this.saveProfileKey(profileId, 'history');
  }

  deleteHistoryItem(profileId, id) {
    const data = this.getProfileData(profileId);
    data.history = data.history.filter(h => h.id !== id);
    this.saveProfileKey(profileId, 'history');
  }

  clearHistory(profileId, sinceTimestamp = 0) {
    const data = this.getProfileData(profileId);
    if (sinceTimestamp <= 0) {
      data.history = [];
    } else {
      data.history = data.history.filter(h => h.visitedAt < sinceTimestamp);
    }
    this.saveProfileKey(profileId, 'history');
  }

  // ---- Downloads ----
  getDownloads(profileId) {
    return this.getProfileData(profileId).downloads;
  }

  upsertDownload(profileId, record) {
    const data = this.getProfileData(profileId);
    const idx = data.downloads.findIndex(d => d.id === record.id);
    if (idx !== -1) {
      data.downloads[idx] = { ...data.downloads[idx], ...record };
    } else {
      data.downloads.unshift(record);
      if (data.downloads.length > 500) data.downloads.length = 500;
    }
    this.saveProfileKey(profileId, 'downloads');
  }

  clearDownloads(profileId) {
    const data = this.getProfileData(profileId);
    data.downloads = data.downloads.filter(d => d.state === 'progressing' || d.state === 'paused');
    this.saveProfileKey(profileId, 'downloads');
  }

  // ---- Settings ----
  getSettings(profileId) {
    return this.getProfileData(profileId).settings;
  }

  updateSettings(profileId, patch) {
    const data = this.getProfileData(profileId);
    const s = data.settings;
    for (const [k, v] of Object.entries(patch || {})) {
      if (k === 'gestures' && v && typeof v === 'object') {
        s.gestures = { ...s.gestures, ...v };
      } else if (k === 'shortcuts' && v && typeof v === 'object') {
        s.shortcuts = { ...s.shortcuts, ...v };
      } else if (k === 'syncConfig' && v && typeof v === 'object') {
        s.syncConfig = { ...s.syncConfig, ...v };
      } else {
        s[k] = v;
      }
    }
    this.saveProfileKey(profileId, 'settings');
    return s;
  }

  // ---- Search Engines ----
  getSearchEngines(profileId) {
    return this.getProfileData(profileId).searchEngines;
  }

  saveSearchEngine(profileId, engine) {
    const data = this.getProfileData(profileId);
    const id = engine.id || ('se_' + crypto.randomBytes(4).toString('hex'));
    const entry = {
      id,
      name: engine.name || '自定义引擎',
      keyword: (engine.keyword || '').toLowerCase().trim(),
      url: engine.url,
      suggestUrl: engine.suggestUrl || '',
      icon: (engine.icon || engine.name?.slice(0, 2) || 'S').slice(0, 2)
    };
    const idx = data.searchEngines.findIndex(e => e.id === id);
    if (idx !== -1) data.searchEngines[idx] = entry;
    else data.searchEngines.push(entry);
    this.saveProfileKey(profileId, 'searchEngines');
    return data.searchEngines;
  }

  deleteSearchEngine(profileId, id) {
    const data = this.getProfileData(profileId);
    if (data.searchEngines.length <= 1) return data.searchEngines;
    data.searchEngines = data.searchEngines.filter(e => e.id !== id);
    if (data.settings.defaultSearchEngine === id) {
      data.settings.defaultSearchEngine = data.searchEngines[0].id;
      this.saveProfileKey(profileId, 'settings');
    }
    this.saveProfileKey(profileId, 'searchEngines');
    return data.searchEngines;
  }

  // ---- Notes & Reading List & Web Panels ----
  getNotes(profileId) {
    return this.getProfileData(profileId).notes;
  }

  saveNote(profileId, note) {
    const data = this.getProfileData(profileId);
    const id = note.id || ('note_' + crypto.randomBytes(4).toString('hex'));
    const entry = {
      id,
      title: note.title || '未命名笔记',
      content: note.content || '',
      updatedAt: Date.now()
    };
    const idx = data.notes.findIndex(n => n.id === id);
    if (idx !== -1) data.notes[idx] = entry;
    else data.notes.unshift(entry);
    this.saveProfileKey(profileId, 'notes');
    return entry;
  }

  deleteNote(profileId, id) {
    const data = this.getProfileData(profileId);
    data.notes = data.notes.filter(n => n.id !== id);
    this.saveProfileKey(profileId, 'notes');
  }

  getReadingList(profileId) {
    return this.getProfileData(profileId).readingList;
  }

  addToReadingList(profileId, { title, url, excerpt = '' }) {
    const data = this.getProfileData(profileId);
    if (data.readingList.some(r => r.url === url)) return data.readingList;
    data.readingList.unshift({
      id: 'rl_' + crypto.randomBytes(4).toString('hex'),
      title: title || url,
      url,
      excerpt,
      read: false,
      addedAt: Date.now()
    });
    this.saveProfileKey(profileId, 'readingList');
    return data.readingList;
  }

  toggleReadingItem(profileId, id) {
    const data = this.getProfileData(profileId);
    const item = data.readingList.find(r => r.id === id);
    if (item) {
      item.read = !item.read;
      this.saveProfileKey(profileId, 'readingList');
    }
    return data.readingList;
  }

  removeReadingItem(profileId, id) {
    const data = this.getProfileData(profileId);
    data.readingList = data.readingList.filter(r => r.id !== id);
    this.saveProfileKey(profileId, 'readingList');
    return data.readingList;
  }

  getWebPanels(profileId) {
    return this.getProfileData(profileId).webPanels;
  }

  addWebPanel(profileId, { title, url, icon = '🌐' }) {
    const data = this.getProfileData(profileId);
    const entry = {
      id: 'wp_' + crypto.randomBytes(4).toString('hex'),
      title: title || url,
      url,
      icon
    };
    data.webPanels.push(entry);
    this.saveProfileKey(profileId, 'webPanels');
    return data.webPanels;
  }

  removeWebPanel(profileId, id) {
    const data = this.getProfileData(profileId);
    data.webPanels = data.webPanels.filter(w => w.id !== id);
    this.saveProfileKey(profileId, 'webPanels');
    return data.webPanels;
  }
}

module.exports = {
  Store,
  DEFAULT_SEARCH_ENGINES,
  DEFAULT_SHORTCUTS,
  DEFAULT_GESTURES
};
