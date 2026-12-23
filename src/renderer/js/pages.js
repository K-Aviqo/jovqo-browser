/* ============================================================
   JOVQO Internal Pages Renderer (100% Bilingual zh-CN / en):
   - jovqo://newtab   (Luxury Theme Pine + Gold Start Page)
   - jovqo://reader   (Distraction-free Reader Mode + TTS)
   - jovqo://settings (9-Section Settings Center including Language,
                       Unified Privacy Policy, and Empirical Chrome
                       Extension Compatibility Matrix)
   ============================================================ */

window.JovqoPages = (function () {
  let clockTimer = null;
  let activeSettingsSection = 'appearance';
  let currentReaderArticle = null;
  let ttsSpeaking = false;

  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const t = (k, v) => window.JovqoI18n.t(k, v);
  const lang = () => window.JovqoI18n.getLang();

  function setReaderArticle(article) {
    currentReaderArticle = article;
  }

  function setActiveSettingsSection(sec) {
    if (sec) activeSettingsSection = sec;
  }

  function stopTimers() {
    if (clockTimer) {
      clearInterval(clockTimer);
      clockTimer = null;
    }
    if (ttsSpeaking && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      ttsSpeaking = false;
    }
  }

  function renderInto(container, url, appCtx) {
    stopTimers();
    if (!container) return;
    if (url === 'jovqo://reader' && currentReaderArticle) {
      renderReader(container, appCtx);
    } else if (url === 'jovqo://settings' || url.startsWith('jovqo://settings/') || url === 'jovqo://about' || url === 'jovqo://sync') {
      const sec = url === 'jovqo://about' ? 'about' : url === 'jovqo://sync' ? 'sync' : url.slice('jovqo://settings/'.length);
      if (['appearance','search','privacy','gestures','translate','extensions','profiles','sync','about'].includes(sec)) activeSettingsSection = sec;
      renderSettings(container, appCtx);
    } else {
      renderNewTab(container, appCtx);
    }
  }

  // ============================================================
  // 1. LUXURY NEW TAB PAGE
  // ============================================================
  function renderNewTab(container, appCtx) {
    const state = appCtx.state;
    const settings = state.settings;
    const engines = appCtx.searchEngines || [];
    const dials = settings.speedDials || [];

    const now = new Date();
    const timeStr = now.toTimeString().slice(0, 5);
    const dateLocale = lang() === 'en' ? 'en-US' : 'zh-CN';
    const dateStr = now.toLocaleDateString(dateLocale, { year: 'numeric', month: 'long', day: 'numeric', weekday: 'long' });

    const localizeDialTitle = (title) => {
      if (lang() !== 'en') return title;
      const map = { '百度': 'Baidu', '谷歌': 'Google', 'Bing 必应': 'Bing', '哔哩哔哩': 'Bilibili', '知乎': 'Zhihu' };
      return map[title] || title;
    };

    container.innerHTML = `
      <div class="internal-page newtab-page" data-wallpaper="${esc(settings.newtabWallpaper || 'nebula')}">
        <div class="newtab-wrap">
          <div class="newtab-hero">
            <img src="../../assets/icon.png" alt="JOVQO" style="width:54px;height:54px;border-radius:16px;box-shadow:0 10px 28px rgba(0,0,0,0.45);margin-bottom:6px;" />
            <div class="newtab-clock" id="nt-clock">${timeStr}</div>
            <div class="newtab-date">${esc(dateStr)}${state.isIncognito ? t('ntIncognitoSuffix') : ''}</div>
          </div>

          <form class="newtab-search-card" id="nt-search-form">
            <select id="nt-engine-select">
              ${engines.map(e => `<option value="${esc(e.id)}" ${e.id === settings.defaultSearchEngine ? 'selected' : ''}>${esc(window.JovqoI18n.localizeEngineName(e))}</option>`).join('')}
            </select>
            <input type="text" id="nt-search-input" placeholder="${esc(t('ntSearchPlaceholder'))}" autocomplete="off" />
            <button type="submit" class="btn-gold">${esc(t('ntSearchBtn'))}</button>
          </form>

          <div class="newtab-stats-strip">
            <div class="stat-chip">${t('ntShieldStat')} <strong>${settings.adblockEnabled ? t('ntShieldOn') : t('ntShieldOff')}</strong></div>
            <div class="stat-chip">${t('ntBookmarksStat')} <strong>${state.bookmarksCount || 0}</strong></div>
            <div class="stat-chip">${t('ntExtensionsStat')} <strong>${(state.extensions || []).filter(e => e.enabled).length}</strong></div>
            <div class="stat-chip">${t('ntProfileStat')} <strong>${esc(window.JovqoI18n.localizeProfileName(state.profile))}</strong></div>
          </div>

          <div class="speed-dial-grid" id="nt-dial-grid">
            ${dials.map(d => {
              const dt = localizeDialTitle(d.title);
              return `
              <div class="dial-card" data-url="${esc(d.url)}">
                <button class="dial-remove" data-del-dial="${esc(d.id)}" title="${esc(t('ntRemoveShortcutTip'))}">✕</button>
                <div class="dial-icon">${esc((dt || 'J').slice(0, 2).toUpperCase())}</div>
                <div class="dial-title">${esc(dt)}</div>
              </div>
            `;
            }).join('')}
            <div class="dial-card" id="nt-add-dial" style="border-style:dashed;opacity:0.82;">
              <div class="dial-icon" style="background:transparent;">＋</div>
              <div class="dial-title">${esc(t('ntAddShortcut'))}</div>
            </div>
          </div>

          <div class="newtab-footer">
            <span>${esc(t('ntFooterBrand'))}</span>
            <span>·</span>
            <span>${esc(t('ntFooterAuthor'))}</span>
            <span>·</span>
            <a href="#" id="nt-open-settings" style="color:var(--accent-bright);text-decoration:none;">${esc(t('ntFooterSettings'))}</a>
            <span>·</span>
            <a href="#" id="nt-quick-lang" style="color:var(--accent-bright);text-decoration:none;">${lang() === 'en' ? '简体中文' : 'English'}</a>
          </div>
        </div>
      </div>
    `;

    if ((settings.newtabWallpaper || 'nebula') === 'custom' && window.jovqoAPI.wallpaperData) {
      const pageEl = container.querySelector('.newtab-page');
      window.jovqoAPI.wallpaperData().then((url) => {
        if (url && pageEl && pageEl.isConnected) {
          pageEl.style.backgroundImage = `linear-gradient(rgba(5,6,26,0.42), rgba(5,6,26,0.58)), url("${url}")`;
        }
      }).catch(() => {});
    }

    clockTimer = setInterval(() => {
      const el = container.querySelector('#nt-clock');
      if (el) el.textContent = new Date().toTimeString().slice(0, 5);
    }, 10000);

    const form = container.querySelector('#nt-search-form');
    const input = container.querySelector('#nt-search-input');
    const sel = container.querySelector('#nt-engine-select');

    form.onsubmit = (e) => {
      e.preventDefault();
      const q = input.value.trim();
      if (!q) return;
      const eng = engines.find(x => x.id === sel.value);
      const isUrl = /^https?:\/\//i.test(q) || (/^[^\s]+\.[a-zA-Z]{2,}/.test(q) && !q.includes(' '));
      const dest = isUrl ? q : (eng ? eng.url.replace('{q}', encodeURIComponent(q)) : q);
      window.jovqoAPI.tabNavigate(appCtx.activeTabId, dest);
    };

    sel.onchange = () => {
      window.jovqoAPI.settingsUpdate({ defaultSearchEngine: sel.value });
    };

    container.querySelectorAll('.dial-card[data-url]').forEach(card => {
      card.onclick = (e) => {
        if (e.target.closest('.dial-remove')) return;
        window.jovqoAPI.tabNavigate(appCtx.activeTabId, card.dataset.url);
      };
    });

    container.querySelectorAll('[data-del-dial]').forEach(btn => {
      btn.onclick = async (e) => {
        e.stopPropagation();
        const next = dials.filter(d => d.id !== btn.dataset.delDial);
        await window.jovqoAPI.settingsUpdate({ speedDials: next });
      };
    });

    container.querySelector('#nt-add-dial').onclick = () => {
      window.JovqoApp.openModal({
        title: t('ntAddModalTitle'),
        bodyHtml: `
          <label style="font-size:12px;color:var(--text-secondary);">${esc(t('ntAddModalName'))}</label>
          <input class="glass-input" id="m-dial-title" placeholder="${esc(t('ntAddModalNamePh'))}" />
          <label style="font-size:12px;color:var(--text-secondary);">${esc(t('ntAddModalUrl'))}</label>
          <input class="glass-input" id="m-dial-url" placeholder="https://www.baidu.com" />
        `,
        onConfirm: async () => {
          const title = document.getElementById('m-dial-title').value.trim();
          let u = document.getElementById('m-dial-url').value.trim();
          if (!title || !u) return false;
          if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
          const next = [...dials, { id: 'sd_' + Date.now(), title, url: u, color: '#18372e' }];
          await window.jovqoAPI.settingsUpdate({ speedDials: next });
          return true;
        }
      });
    };

    container.querySelector('#nt-open-settings').onclick = (e) => {
      e.preventDefault();
      window.jovqoAPI.tabNavigate(appCtx.activeTabId, 'jovqo://settings');
    };

    container.querySelector('#nt-quick-lang').onclick = (e) => {
      e.preventDefault();
      window.jovqoAPI.settingsUpdate({ language: lang() === 'en' ? 'zh-CN' : 'en' });
    };
  }

  // ============================================================
  // 2. READER MODE (jovqo://reader)
  // ============================================================
  function renderReader(container, appCtx) {
    const s = appCtx.state.settings;
    const art = currentReaderArticle;
    container.innerHTML = `
      <div class="reader-shell" id="reader-shell" data-reader-theme="${esc(s.readerTheme || 'pine')}">
        <div class="reader-toolbar">
          <button class="btn-glass" id="rd-back">${esc(t('rdBack'))}</button>
          <div style="display:flex;gap:4px;">
            <button class="mini-act-btn" data-rt="pine">${esc(t('rdThemePine'))}</button>
            <button class="mini-act-btn" data-rt="paper">${esc(t('rdThemePaper'))}</button>
            <button class="mini-act-btn" data-rt="sepia">${esc(t('rdThemeSepia'))}</button>
            <button class="mini-act-btn" data-rt="night">${esc(t('rdThemeNight'))}</button>
          </div>
          <button class="mini-act-btn" id="rd-font-dec">A-</button>
          <span style="font-size:12px;">${s.readerFontSize || 18}px</span>
          <button class="mini-act-btn" id="rd-font-inc">A+</button>
          <button class="mini-act-btn" id="rd-font-fam">${esc(s.readerFontFamily === 'serif' ? t('rdSerif') : t('rdSans'))}</button>
          <button class="btn-gold" id="rd-tts">${esc(t('rdTtsStart'))}</button>
          <button class="btn-glass" id="rd-save-rl">${esc(t('rdSaveRl'))}</button>
        </div>

        <article class="reader-article" id="reader-article" style="max-width:${s.readerWidth || 740}px;font-size:${s.readerFontSize || 18}px;line-height:${s.readerLineHeight || 1.85};font-family:${s.readerFontFamily === 'serif' ? 'var(--font-serif)' : 'var(--font-ui)'};">
          <h1>${esc(art.title)}</h1>
          <div class="reader-meta">
            ${esc(art.siteName || '')}${art.byline ? esc(t('rdMetaAuthor', { a: art.byline })) : ''} · ${esc(t('rdMetaWords', { n: art.wordCount || 0, m: art.readingMinutes || 1 }))}
          </div>
          ${art.heroImage ? `<img src="${esc(art.heroImage)}" style="width:100%;max-height:380px;object-fit:cover;border-radius:16px;margin-bottom:22px;" />` : ''}
          <div class="reader-content">${art.contentHtml}</div>
        </article>
      </div>
    `;

    container.querySelector('#rd-back').onclick = () => {
      if (art.url) window.jovqoAPI.tabNavigate(appCtx.activeTabId, art.url);
    };
    container.querySelectorAll('[data-rt]').forEach(btn => {
      btn.onclick = () => window.jovqoAPI.settingsUpdate({ readerTheme: btn.dataset.rt });
    });
    container.querySelector('#rd-font-dec').onclick = () =>
      window.jovqoAPI.settingsUpdate({ readerFontSize: Math.max(13, (s.readerFontSize || 18) - 2) });
    container.querySelector('#rd-font-inc').onclick = () =>
      window.jovqoAPI.settingsUpdate({ readerFontSize: Math.min(30, (s.readerFontSize || 18) + 2) });
    container.querySelector('#rd-font-fam').onclick = () =>
      window.jovqoAPI.settingsUpdate({ readerFontFamily: s.readerFontFamily === 'serif' ? 'sans' : 'serif' });

    const ttsBtn = container.querySelector('#rd-tts');
    ttsBtn.onclick = () => {
      if (!window.speechSynthesis) return window.JovqoApp.toast(t('rdTtsUnsupported'));
      if (ttsSpeaking) {
        window.speechSynthesis.cancel();
        ttsSpeaking = false;
        ttsBtn.textContent = t('rdTtsStart');
      } else {
        const plain = container.querySelector('.reader-content')?.innerText || art.title;
        const utter = new SpeechSynthesisUtterance(plain.slice(0, 6000));
        utter.lang = /[\u4e00-\u9fff]/.test(plain) ? 'zh-CN' : 'en-US';
        utter.onend = () => { ttsSpeaking = false; ttsBtn.textContent = t('rdTtsStart'); };
        window.speechSynthesis.speak(utter);
        ttsSpeaking = true;
        ttsBtn.textContent = t('rdTtsStop');
      }
    };

    container.querySelector('#rd-save-rl').onclick = async () => {
      await window.jovqoAPI.readingListAdd({ title: art.title, url: art.url, excerpt: art.excerpt });
      window.JovqoApp.toast(t('rdSavedRlToast'));
    };
  }

  // ============================================================
  // 3. SETTINGS CENTER (jovqo://settings)
  // ============================================================
  function renderSettings(container, appCtx) {
    const s = appCtx.state.settings;
    const sections = [
      { id: 'appearance', label: t('setNavAppearance') },
      { id: 'search', label: t('setNavSearch') },
      { id: 'privacy', label: t('setNavPrivacy') },
      { id: 'gestures', label: t('setNavGestures') },
      { id: 'translate', label: t('setNavTranslate') },
      { id: 'extensions', label: t('setNavExtensions') },
      { id: 'profiles', label: t('setNavProfiles') },
      { id: 'sync', label: t('setNavSync') },
      { id: 'about', label: t('setNavAbout') }
    ];

    container.innerHTML = `
      <div class="internal-page">
        <div class="settings-layout">
          <div class="settings-nav">
            ${sections.map(sec => `
              <button class="settings-nav-btn ${activeSettingsSection === sec.id ? 'active' : ''}" data-sec="${sec.id}">
                ${esc(sec.label)}
              </button>
            `).join('')}
          </div>
          <div class="settings-panel" id="settings-panel-body"></div>
        </div>
      </div>
    `;

    container.querySelectorAll('[data-sec]').forEach(btn => {
      btn.onclick = () => {
        activeSettingsSection = btn.dataset.sec;
        renderSettings(container, appCtx);
      };
    });

    const body = container.querySelector('#settings-panel-body');
    if (activeSettingsSection === 'appearance') renderAppearanceSettings(body, s);
    else if (activeSettingsSection === 'search') renderSearchSettings(body, s, appCtx.searchEngines || []);
    else if (activeSettingsSection === 'privacy') renderPrivacySettings(body, s);
    else if (activeSettingsSection === 'gestures') renderGesturesAndShortcuts(body, s);
    else if (activeSettingsSection === 'translate') renderTranslateSettings(body, s);
    else if (activeSettingsSection === 'extensions') renderExtensionCompatSettings(body);
    else if (activeSettingsSection === 'profiles') renderProfilesSettings(body, appCtx.state);
    else if (activeSettingsSection === 'sync') renderSyncSettings(body, s);
    else renderAboutSettings(body, appCtx.versions || {});
  }

  function renderAppearanceSettings(body, s) {
    const themes = [
      { id: 'nebula-violet', name: t('themeNebulaViolet'), bg: 'linear-gradient(135deg,#1e3a8a,#6d28d9)', fg: '#ddd6fe' },
      { id: 'pine-gold', name: t('themePineGold'), bg: 'linear-gradient(135deg,#071d16,#144735)', fg: '#f3d37a' },
      { id: 'obsidian-gold', name: t('themeObsidianGold'), bg: 'linear-gradient(135deg,#0c0e10,#28241c)', fg: '#e8c866' },
      { id: 'frosted-pine', name: t('themeFrostedPine'), bg: 'linear-gradient(135deg,#e8f1ec,#d2e4db)', fg: '#153b2d' },
      { id: 'amber-forest', name: t('themeAmberForest'), bg: 'linear-gradient(135deg,#0e1b12,#2e4629)', fg: '#f7c56e' },
      { id: 'aurora-jade', name: t('themeAuroraJade'), bg: 'linear-gradient(135deg,#051e1d,#0e584e)', fg: '#fae18e' }
    ];

    const wallpapers = [
      { id: 'none', name: t('wpNone'), bg: 'linear-gradient(135deg,rgba(148,163,184,0.25),rgba(100,116,139,0.12))', fg: 'var(--text-secondary)' },
      { id: 'nebula', name: t('wpNebula'), bg: 'radial-gradient(circle at 25% 20%,rgba(96,165,250,0.8),transparent 55%),radial-gradient(circle at 80% 85%,rgba(167,139,250,0.85),transparent 55%),linear-gradient(160deg,#05061a,#1e1b4b)', fg: '#e0e7ff' },
      { id: 'aurora-violet', name: t('wpAuroraViolet'), bg: 'linear-gradient(160deg,#04122e 20%,#155e75 55%,#6d28d9 100%)', fg: '#cffafe' },
      { id: 'deep-space', name: t('wpDeepSpace'), bg: 'radial-gradient(circle at 50% 110%,rgba(59,91,219,0.55),transparent 60%),linear-gradient(180deg,#02040f,#0a0f2e)', fg: '#bfdbfe' },
      { id: 'twilight', name: t('wpTwilight'), bg: 'linear-gradient(180deg,#0b1035 0%,#2a1458 55%,#7e22ce 85%,#c026d3 130%)', fg: '#f5d0fe' },
      { id: 'custom', name: t('wpCustom'), bg: 'linear-gradient(135deg,#312e81,#7c3aed)', fg: '#ede9fe' }
    ];

    body.innerHTML = `
      <div class="settings-card">
        <h2>${esc(t('setLangCardTitle'))}</h2>
        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setLangLabel'))}</div>
            <div class="setting-desc">${esc(t('setLangDesc'))}</div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn-glass" id="set-lang-zh" style="${(s.language || 'zh-CN') === 'zh-CN' ? 'border-color:var(--accent-bright);color:var(--accent-bright);' : ''}">简体中文</button>
            <button class="btn-glass" id="set-lang-en" style="${s.language === 'en' ? 'border-color:var(--accent-bright);color:var(--accent-bright);' : ''}">English</button>
          </div>
        </div>
      </div>

      <div class="settings-card">
        <h2>${esc(t('setThemeCardTitle'))}</h2>
        <div class="theme-grid">
          ${themes.map(th => `
            <div class="theme-swatch ${s.theme === th.id ? 'active' : ''}" data-theme-pick="${th.id}">
              <div class="swatch-preview" style="background:${th.bg};color:${th.fg};">JOVQO</div>
              <div style="font-size:12.5px;font-weight:600;">${esc(th.name)}</div>
            </div>
          `).join('')}
        </div>

        <div class="setting-row" style="align-items:flex-start;">
          <div>
            <div class="setting-label">${esc(t('setWallpaperLabel'))}</div>
            <div class="setting-desc">${esc(t('setWallpaperDesc'))}</div>
          </div>
        </div>
        <div class="theme-grid">
          ${wallpapers.map(wp => `
            <div class="theme-swatch ${(s.newtabWallpaper || 'nebula') === wp.id ? 'active' : ''}" data-wallpaper-pick="${wp.id}">
              <div class="swatch-preview" style="background:${wp.bg};color:${wp.fg};">JOVQO</div>
              <div style="font-size:12.5px;font-weight:600;">${esc(wp.name)}</div>
            </div>
          `).join('')}
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('wpCustom'))}</div>
            <div class="setting-desc">${s.customWallpaperFile ? esc(t('wpCustomCurrent', { name: s.customWallpaperFile })) : esc(t('setWallpaperDesc'))}</div>
          </div>
          <button class="btn-glass" id="set-wp-pick">${esc(t('wpPickBtn'))}</button>
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setBlurLabel', { n: s.glassBlur || 22 }))}</div>
            <div class="setting-desc">${esc(t('setBlurDesc'))}</div>
          </div>
          <input type="range" id="set-blur" min="8" max="40" value="${s.glassBlur || 22}" style="width:180px;accent-color:var(--accent);" />
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setOpacityLabel', { n: Math.round((s.glassOpacity || 0.72) * 100) }))}</div>
            <div class="setting-desc">${esc(t('setOpacityDesc'))}</div>
          </div>
          <input type="range" id="set-opacity" min="45" max="95" value="${Math.round((s.glassOpacity || 0.72) * 100)}" style="width:180px;accent-color:var(--accent);" />
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setTabLayoutLabel'))}</div>
            <div class="setting-desc">${esc(t('setTabLayoutDesc'))}</div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn-glass" id="set-tab-h" style="${s.tabLayout === 'horizontal' ? 'border-color:var(--accent-bright);color:var(--accent-bright);' : ''}">${esc(t('setTabH'))}</button>
            <button class="btn-glass" id="set-tab-v" style="${s.tabLayout === 'vertical' ? 'border-color:var(--accent-bright);color:var(--accent-bright);' : ''}">${esc(t('setTabV'))}</button>
          </div>
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setBmBarLabel'))}</div>
            <div class="setting-desc">${esc(t('setBmBarDesc'))}</div>
          </div>
          <label class="switch"><input type="checkbox" id="set-bmbar" ${s.showBookmarksBar ? 'checked' : ''} /><span class="slider"></span></label>
        </div>

        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setRestoreLabel'))}</div>
            <div class="setting-desc">${esc(t('setRestoreDesc'))}</div>
          </div>
          <label class="switch"><input type="checkbox" id="set-restore" ${s.restoreSessionOnStart ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
      </div>
    `;

    body.querySelector('#set-lang-zh').onclick = () => window.jovqoAPI.settingsUpdate({ language: 'zh-CN' });
    body.querySelector('#set-lang-en').onclick = () => window.jovqoAPI.settingsUpdate({ language: 'en' });
    body.querySelectorAll('[data-theme-pick]').forEach(el => {
      el.onclick = () => window.jovqoAPI.settingsUpdate({ theme: el.dataset.themePick });
    });
    const pickWallpaper = async () => {
      const res = await window.jovqoAPI.wallpaperPick();
      if (res && res.ok) window.JovqoApp.toast(t('toastWpSet'));
      else if (res && !res.canceled) window.JovqoApp.toast(t('toastWpFail'));
    };
    body.querySelectorAll('[data-wallpaper-pick]').forEach(el => {
      el.onclick = () => {
        if (el.dataset.wallpaperPick === 'custom' && !s.customWallpaperFile) pickWallpaper();
        else window.jovqoAPI.settingsUpdate({ newtabWallpaper: el.dataset.wallpaperPick });
      };
    });
    const wpPickBtn = body.querySelector('#set-wp-pick');
    if (wpPickBtn) wpPickBtn.onclick = pickWallpaper;
    if (s.customWallpaperFile && window.jovqoAPI.wallpaperData) {
      window.jovqoAPI.wallpaperData().then((url) => {
        const prev = body.querySelector('[data-wallpaper-pick="custom"] .swatch-preview');
        if (url && prev) {
          prev.style.backgroundImage = `url("${url}")`;
          prev.style.backgroundSize = 'cover';
          prev.style.backgroundPosition = 'center';
        }
      }).catch(() => {});
    }
    body.querySelector('#set-blur').onchange = (e) => window.jovqoAPI.settingsUpdate({ glassBlur: Number(e.target.value) });
    body.querySelector('#set-opacity').onchange = (e) => window.jovqoAPI.settingsUpdate({ glassOpacity: Number(e.target.value) / 100 });
    body.querySelector('#set-tab-h').onclick = () => window.jovqoAPI.settingsUpdate({ tabLayout: 'horizontal' });
    body.querySelector('#set-tab-v').onclick = () => window.jovqoAPI.settingsUpdate({ tabLayout: 'vertical' });
    body.querySelector('#set-bmbar').onchange = (e) => window.jovqoAPI.settingsUpdate({ showBookmarksBar: e.target.checked });
    body.querySelector('#set-restore').onchange = (e) => window.jovqoAPI.settingsUpdate({ restoreSessionOnStart: e.target.checked });
  }

  function renderSearchSettings(body, s, engines) {
    body.innerHTML = `
      <div class="settings-card">
        <h2>${esc(t('setSearchTitle'))}</h2>
        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setSuggestLabel'))}</div>
            <div class="setting-desc">${esc(t('setSuggestDesc'))}</div>
          </div>
          <label class="switch"><input type="checkbox" id="se-suggest-enable" ${s.searchSuggestEnabled ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        <p style="margin:0;font-size:12.5px;color:var(--text-secondary);">${esc(t('setSearchHint'))}</p>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${engines.map(e => `
            <div class="list-row">
              <span class="omni-badge">@${esc(e.keyword || e.id)}</span>
              <div class="list-row-main">
                <div class="list-row-title">${esc(window.JovqoI18n.localizeEngineName(e))} ${e.id === s.defaultSearchEngine ? `<span style="color:var(--accent-bright);font-size:11px;">${esc(t('setDefaultTag'))}</span>` : ''}</div>
                <div class="list-row-sub">${esc(e.url)}</div>
              </div>
              <div class="list-row-actions">
                ${e.id !== s.defaultSearchEngine ? `<button class="mini-act-btn" data-def-se="${esc(e.id)}">${esc(t('setMakeDefault'))}</button>` : ''}
                ${engines.length > 1 ? `<button class="mini-act-btn" data-del-se="${esc(e.id)}">${esc(t('delete'))}</button>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
        <div style="display:grid;grid-template-columns:1fr 90px 2fr auto;gap:8px;margin-top:8px;">
          <input class="glass-input" id="se-name" placeholder="${esc(t('seNamePh'))}" />
          <input class="glass-input" id="se-kw" placeholder="${esc(t('seKwPh'))}" />
          <input class="glass-input" id="se-url" placeholder="${esc(t('seUrlPh'))}" />
          <button class="btn-gold" id="se-add">${esc(t('add'))}</button>
        </div>
      </div>
    `;

    body.querySelector('#se-suggest-enable').onchange = (e) => {
      window.jovqoAPI.settingsUpdate({ searchSuggestEnabled: e.target.checked });
      window.JovqoApp.toast(t(e.target.checked ? 'toastSuggestOn' : 'toastSuggestOff'));
    };
    body.querySelectorAll('[data-def-se]').forEach(btn => {
      btn.onclick = () => window.jovqoAPI.settingsUpdate({ defaultSearchEngine: btn.dataset.defSe });
    });
    body.querySelectorAll('[data-del-se]').forEach(btn => {
      btn.onclick = async () => {
        window.JovqoApp.searchEngines = await window.jovqoAPI.searchEnginesDelete(btn.dataset.delSe);
        renderSearchSettings(body, s, window.JovqoApp.searchEngines);
      };
    });
    body.querySelector('#se-add').onclick = async () => {
      const name = body.querySelector('#se-name').value.trim();
      const keyword = body.querySelector('#se-kw').value.trim();
      const url = body.querySelector('#se-url').value.trim();
      if (!name || !url.includes('{q}')) return window.JovqoApp.toast(t('seInvalidToast'));
      window.JovqoApp.searchEngines = await window.jovqoAPI.searchEnginesSave({ name, keyword, url });
      renderSearchSettings(body, s, window.JovqoApp.searchEngines);
    };
  }

  function renderPrivacySettings(body, s) {
    body.innerHTML = `
      <div class="settings-card">
        <h2>${esc(t('setOutboundTitle'))}</h2>
        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setOutboundSuggestLabel'))}</div>
            <div class="setting-desc">${esc(t('setOutboundSuggestDesc'))}</div>
          </div>
          <label class="switch"><input type="checkbox" id="pr-ext-suggest" ${s.searchSuggestEnabled ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setOutboundTransLabel'))}</div>
            <div class="setting-desc">${esc(t('setOutboundTransDesc'))}</div>
          </div>
          <label class="switch"><input type="checkbox" id="pr-ext-translate" ${s.translateEnabled ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setOutboundSyncLabel'))}</div>
            <div class="setting-desc">${esc(t('setOutboundSyncDesc'))}</div>
          </div>
          <label class="switch"><input type="checkbox" id="pr-ext-sync" ${s.syncConfig?.enabled ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
      </div>

      <div class="settings-card">
        <h2>${esc(t('setPrivacyPolicyTitle'))}</h2>
        <div style="white-space:pre-line;font-size:12.5px;line-height:1.75;color:var(--text-secondary);">${esc(t('setPrivacyPolicyBody'))}</div>
      </div>

      <div class="settings-card">
        <h2>${esc(t('setShieldTitle'))}</h2>
        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setAdblockLabel'))}</div>
            <div class="setting-desc">${esc(t('setAdblockDesc'))}</div>
          </div>
          <label class="switch"><input type="checkbox" id="pr-ad" ${s.adblockEnabled ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setTrackerLabel'))}</div>
            <div class="setting-desc">${esc(t('setTrackerDesc'))}</div>
          </div>
          <label class="switch"><input type="checkbox" id="pr-tr" ${s.trackerProtection ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setDntLabel'))}</div>
            <div class="setting-desc">${esc(t('setDntDesc'))}</div>
          </div>
          <label class="switch"><input type="checkbox" id="pr-dnt" ${s.sendDNT ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setHttpsLabel'))}</div>
            <div class="setting-desc">${esc(t('setHttpsDesc'))}</div>
          </div>
          <label class="switch"><input type="checkbox" id="pr-https" ${s.httpsUpgrade ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setClearDataLabel'))}</div>
            <div class="setting-desc">${esc(t('setClearDataDesc'))}</div>
          </div>
          <div style="display:flex;gap:8px;">
            <button class="btn-glass" id="pr-clear-cache">${esc(t('setClearCacheBtn'))}</button>
            <button class="btn-danger" id="pr-clear-all">${esc(t('setClearAllBtn'))}</button>
          </div>
        </div>
      </div>
    `;
    body.querySelector('#pr-ext-suggest').onchange = (e) => window.jovqoAPI.settingsUpdate({ searchSuggestEnabled: e.target.checked });
    body.querySelector('#pr-ext-translate').onchange = (e) => window.jovqoAPI.settingsUpdate({ translateEnabled: e.target.checked });
    body.querySelector('#pr-ext-sync').onchange = (e) => window.jovqoAPI.settingsUpdate({ syncConfig: { ...(s.syncConfig || {}), enabled: e.target.checked } });
    body.querySelector('#pr-ad').onchange = (e) => window.jovqoAPI.settingsUpdate({ adblockEnabled: e.target.checked });
    body.querySelector('#pr-tr').onchange = (e) => window.jovqoAPI.settingsUpdate({ trackerProtection: e.target.checked });
    body.querySelector('#pr-dnt').onchange = (e) => window.jovqoAPI.settingsUpdate({ sendDNT: e.target.checked });
    body.querySelector('#pr-https').onchange = (e) => window.jovqoAPI.settingsUpdate({ httpsUpgrade: e.target.checked });
    body.querySelector('#pr-clear-cache').onclick = () => window.jovqoAPI.clearBrowsingData({ cache: true });
    body.querySelector('#pr-clear-all').onclick = () => window.jovqoAPI.clearBrowsingData({ cache: true, cookies: true, localStorage: true, history: true });
  }

  function renderGesturesAndShortcuts(body, s) {
    const gKeys = ['back', 'forward', 'newTab', 'closeTab', 'reopenTab', 'reload', 'scrollTop', 'scrollBottom', 'nextTab', 'prevTab'];
    const scKeys = [
      'newTab', 'closeTab', 'reopenTab', 'focusOmnibox', 'reload', 'findInPage',
      'bookmarkPage', 'toggleBookmarksBar', 'openHistory', 'openDownloads', 'newIncognito',
      'toggleVerticalTabs', 'toggleSplitView', 'toggleSidebar', 'toggleReaderMode',
      'translatePage', 'screenshotMenu', 'toggleDevTools'
    ];
    const arrow = (code) => code.replace(/L/g, '←').replace(/R/g, '→').replace(/U/g, '↑').replace(/D/g, '↓');

    body.innerHTML = `
      <div class="settings-card">
        <h2>${esc(t('setGesturesTitle'))}</h2>
        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setGesturesEnableLabel'))}</div>
            <div class="setting-desc">${esc(t('setGesturesEnableDesc'))}</div>
          </div>
          <label class="switch"><input type="checkbox" id="gs-enable" ${s.mouseGesturesEnabled ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;">
          ${Object.entries(s.gestures || {}).map(([code, act]) => `
            <div class="list-row" style="cursor:default;">
              <span class="omni-badge" style="min-width:44px;text-align:center;">${arrow(code)}</span>
              <span style="flex:1;font-size:12.5px;">${esc(t('g_' + act))}</span>
              <select class="glass-input" data-gesture-code="${code}" style="padding:3px 6px;font-size:11.5px;">
                ${gKeys.map(k => `<option value="${k}" ${k === act ? 'selected' : ''}>${esc(t('g_' + k))}</option>`).join('')}
              </select>
            </div>
          `).join('')}
        </div>
      </div>

      <div class="settings-card">
        <h2>${esc(t('setShortcutsTitle'))}</h2>
        <div style="display:grid;grid-template-columns:repeat(2,1fr);gap:8px;">
          ${scKeys.map(k => `
            <div class="list-row" style="cursor:default;">
              <span style="flex:1;font-size:12.5px;">${esc(t('sc_' + k))}</span>
              <code style="background:var(--accent-soft);color:var(--accent-bright);padding:3px 8px;border-radius:6px;font-size:11.5px;">${esc(s.shortcuts?.[k] || '')}</code>
            </div>
          `).join('')}
        </div>
      </div>
    `;

    body.querySelector('#gs-enable').onchange = (e) => window.jovqoAPI.settingsUpdate({ mouseGesturesEnabled: e.target.checked });
    body.querySelectorAll('[data-gesture-code]').forEach(sel => {
      sel.onchange = () => {
        const next = { ...s.gestures, [sel.dataset.gestureCode]: sel.value };
        window.jovqoAPI.settingsUpdate({ gestures: next });
      };
    });
  }

  function renderTranslateSettings(body, s) {
    body.innerHTML = `
      <div class="settings-card">
        <h2>${esc(t('setTransTitle'))}</h2>
        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setTransEnableLabel'))}</div>
            <div class="setting-desc">${esc(t('setTransEnableDesc'))}</div>
          </div>
          <label class="switch"><input type="checkbox" id="tr-enabled" ${s.translateEnabled ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        <div class="setting-row">
          <div><div class="setting-label">${esc(t('setTransProviderLabel'))}</div><div class="setting-desc">${esc(t('setTransProviderDesc'))}</div></div>
          <select class="glass-input" id="tr-provider">
            <option value="google" ${s.translateProvider === 'google' ? 'selected' : ''}>${esc(t('setTransProvGoogle'))}</option>
            <option value="mymemory" ${s.translateProvider === 'mymemory' ? 'selected' : ''}>${esc(t('setTransProvMyMemory'))}</option>
            <option value="custom" ${s.translateProvider === 'custom' ? 'selected' : ''}>${esc(t('setTransProvCustom'))}</option>
          </select>
        </div>
        <div class="setting-row">
          <div><div class="setting-label">${esc(t('setTransTargetLabel'))}</div></div>
          <select class="glass-input" id="tr-lang">
            <option value="zh-CN" ${s.translateTargetLang === 'zh-CN' ? 'selected' : ''}>Simplified Chinese (zh-CN)</option>
            <option value="zh-TW" ${s.translateTargetLang === 'zh-TW' ? 'selected' : ''}>Traditional Chinese (zh-TW)</option>
            <option value="en" ${s.translateTargetLang === 'en' ? 'selected' : ''}>English (en)</option>
            <option value="ja" ${s.translateTargetLang === 'ja' ? 'selected' : ''}>Japanese (ja)</option>
            <option value="ko" ${s.translateTargetLang === 'ko' ? 'selected' : ''}>Korean (ko)</option>
            <option value="fr" ${s.translateTargetLang === 'fr' ? 'selected' : ''}>French (fr)</option>
            <option value="de" ${s.translateTargetLang === 'de' ? 'selected' : ''}>German (de)</option>
          </select>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;padding-top:8px;border-top:1px solid var(--border-glass);">
          <div class="setting-label">${esc(t('setTransCustomTitle'))}</div>
          <input class="glass-input" id="tr-url" placeholder="${esc(t('setTransUrlPh'))}" value="${esc(s.translateCustomUrl || '')}" />
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <input class="glass-input" id="tr-key" type="password" placeholder="${esc(t('setTransKeyPh'))}" value="${esc(s.translateCustomKey || '')}" />
            <input class="glass-input" id="tr-model" placeholder="${esc(t('setTransModelPh'))}" value="${esc(s.translateCustomModel || 'gpt-4o-mini')}" />
          </div>
          <div><button class="btn-gold" id="tr-save">${esc(t('setTransSaveBtn'))}</button></div>
        </div>
      </div>
    `;
    body.querySelector('#tr-enabled').onchange = (e) => {
      window.jovqoAPI.settingsUpdate({ translateEnabled: e.target.checked });
      window.JovqoApp.toast(t(e.target.checked ? 'toastTransOn' : 'toastTransOff'));
    };
    body.querySelector('#tr-save').onclick = async () => {
      await window.jovqoAPI.settingsUpdate({
        translateEnabled: body.querySelector('#tr-enabled').checked,
        translateProvider: body.querySelector('#tr-provider').value,
        translateTargetLang: body.querySelector('#tr-lang').value,
        translateCustomUrl: body.querySelector('#tr-url').value.trim(),
        translateCustomKey: body.querySelector('#tr-key').value.trim(),
        translateCustomModel: body.querySelector('#tr-model').value.trim()
      });
      window.JovqoApp.toast(t('toastTransSaved'));
    };
  }

  function renderExtensionCompatSettings(body) {
    const rows = t('extCompatRows') || [];
    body.innerHTML = `
      <div class="settings-card">
        <h2>${esc(t('setExtCompatTitle'))}</h2>
        <p style="margin:0;font-size:12.5px;color:var(--text-secondary);">${esc(t('setExtCompatIntro'))}</p>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${rows.map(([cap, status, detail]) => `
            <div class="drawer-card" style="gap:4px;">
              <div style="display:flex;justify-content:space-between;align-items:center;gap:10px;">
                <strong style="font-size:13px;color:var(--text-primary);">${esc(cap)}</strong>
                <span class="omni-badge">${esc(status)}</span>
              </div>
              <div style="font-size:12px;color:var(--text-secondary);line-height:1.6;">${esc(detail)}</div>
            </div>
          `).join('')}
        </div>
        <div>
          <button class="btn-gold" id="set-open-ext-drawer">${esc(t('setExtOpenPanelBtn'))}</button>
        </div>
      </div>
    `;
    body.querySelector('#set-open-ext-drawer').onclick = () => window.JovqoSidebar.open('extensions');
  }

  function renderProfilesSettings(body, state) {
    const profiles = state.profiles || [];
    body.innerHTML = `
      <div class="settings-card">
        <h2>${esc(t('setProfTitle'))}</h2>
        <div style="display:flex;flex-direction:column;gap:8px;">
          ${profiles.map(p => `
            <div class="list-row">
              <div class="profile-avatar" style="width:34px;height:34px;font-size:18px;border:1px solid ${esc(p.color)};">${esc(p.avatar)}</div>
              <div class="list-row-main">
                <div class="list-row-title">${esc(window.JovqoI18n.localizeProfileName(p))} ${p.id === state.profileId ? `<span class="omni-badge">${esc(t('setProfCurrent'))}</span>` : ''}</div>
                <div class="list-row-sub">${esc(t('setProfPartSub', { id: p.id }))}</div>
              </div>
              <div class="list-row-actions">
                <button class="btn-gold" style="padding:5px 11px;font-size:12px;" data-open-prof="${esc(p.id)}">${esc(t('setProfOpenWin'))}</button>
                ${p.id !== 'default' ? `<button class="btn-danger" style="padding:5px 10px;font-size:12px;" data-del-prof="${esc(p.id)}">${esc(t('delete'))}</button>` : ''}
              </div>
            </div>
          `).join('')}
        </div>
        <div style="display:grid;grid-template-columns:70px 1fr auto;gap:8px;margin-top:8px;">
          <input class="glass-input" id="pf-avatar" value="🦊" style="text-align:center;" />
          <input class="glass-input" id="pf-name" placeholder="${esc(t('setProfNamePh'))}" />
          <button class="btn-gold" id="pf-create">${esc(t('setProfCreateBtn'))}</button>
        </div>
      </div>
    `;
    body.querySelectorAll('[data-open-prof]').forEach(btn => {
      btn.onclick = () => window.jovqoAPI.profilesOpenWindow(btn.dataset.openProf);
    });
    body.querySelectorAll('[data-del-prof]').forEach(btn => {
      btn.onclick = () => window.jovqoAPI.profilesDelete(btn.dataset.delProf);
    });
    body.querySelector('#pf-create').onclick = async () => {
      const name = body.querySelector('#pf-name').value.trim();
      const avatar = body.querySelector('#pf-avatar').value.trim() || '✨';
      if (!name) return;
      await window.jovqoAPI.profilesCreate({ name, avatar, color: '#d4af37' });
      window.JovqoApp.toast(t('toastProfCreated', { name }));
    };
  }

  function renderSyncSettings(body, s) {
    const cfg = s.syncConfig || {};
    body.innerHTML = `
      <div class="settings-card">
        <h2>${esc(t('setSyncTitle'))}</h2>
        <div style="font-size:12.5px;color:var(--accent-bright);">${esc(t('setSyncStatusPrefix'))}${esc(window.JovqoI18n.localizeSyncStatus(cfg.lastSyncStatus))}</div>
        <div class="setting-row">
          <div>
            <div class="setting-label">${esc(t('setSyncEnableLabel'))}</div>
            <div class="setting-desc">${esc(t('setSyncEnableDesc'))}</div>
          </div>
          <label class="switch"><input type="checkbox" id="sy-enabled" ${cfg.enabled ? 'checked' : ''} /><span class="slider"></span></label>
        </div>
        <div class="setting-row">
          <div><div class="setting-label">${esc(t('setSyncModeLabel'))}</div><div class="setting-desc">${esc(t('setSyncModeDesc'))}</div></div>
          <select class="glass-input" id="sy-mode">
            <option value="local-folder" ${cfg.mode === 'local-folder' ? 'selected' : ''}>${esc(t('setSyncModeLocal'))}</option>
            <option value="webdav" ${cfg.mode === 'webdav' ? 'selected' : ''}>${esc(t('setSyncModeWebdav'))}</option>
          </select>
        </div>
        <div style="display:flex;flex-direction:column;gap:8px;">
          <div style="display:flex;gap:8px;">
            <input class="glass-input" style="flex:1;" id="sy-folder" placeholder="${esc(t('setSyncFolderPh'))}" value="${esc(cfg.localFolder || '')}" />
            <button class="btn-glass" id="sy-pick">${esc(t('setSyncPickBtn'))}</button>
          </div>
          <input class="glass-input" id="sy-webdav-url" placeholder="${esc(t('setSyncWebdavUrlPh'))}" value="${esc(cfg.webdavUrl || '')}" />
          <div style="display:grid;grid-template-columns:1fr 1fr;gap:8px;">
            <input class="glass-input" id="sy-webdav-user" placeholder="${esc(t('setSyncWebdavUserPh'))}" value="${esc(cfg.webdavUser || '')}" />
            <input class="glass-input" id="sy-webdav-pass" type="password" placeholder="${esc(t('setSyncWebdavPassPh'))}" value="${esc(cfg.webdavPass || '')}" />
          </div>
          <input class="glass-input" id="sy-pass" type="password" placeholder="${esc(t('setSyncPassPh'))}" value="${esc(cfg.syncPassphrase || '')}" />
        </div>
        <div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:6px;">
          <button class="btn-gold" id="sy-save-run">${esc(t('setSyncSaveRunBtn'))}</button>
          <button class="btn-glass" id="sy-export">${esc(t('setSyncExportBtn'))}</button>
          <button class="btn-glass" id="sy-import">${esc(t('setSyncImportBtn'))}</button>
        </div>
      </div>
    `;
    const readCfg = () => ({
      ...cfg,
      enabled: body.querySelector('#sy-enabled').checked,
      mode: body.querySelector('#sy-mode').value,
      localFolder: body.querySelector('#sy-folder').value.trim(),
      webdavUrl: body.querySelector('#sy-webdav-url').value.trim(),
      webdavUser: body.querySelector('#sy-webdav-user').value.trim(),
      webdavPass: body.querySelector('#sy-webdav-pass').value,
      syncPassphrase: body.querySelector('#sy-pass').value
    });
    body.querySelector('#sy-enabled').onchange = () => {
      window.jovqoAPI.settingsUpdate({ syncConfig: readCfg() });
    };
    body.querySelector('#sy-pick').onclick = async () => {
      const folder = await window.jovqoAPI.syncPickFolder();
      if (folder) body.querySelector('#sy-folder').value = folder;
    };
    body.querySelector('#sy-save-run').onclick = async () => {
      await window.jovqoAPI.settingsUpdate({ syncConfig: readCfg() });
      await window.jovqoAPI.syncRun();
    };
    body.querySelector('#sy-export').onclick = () => window.jovqoAPI.syncExportFile(body.querySelector('#sy-pass').value);
    body.querySelector('#sy-import').onclick = () => window.jovqoAPI.syncImportFile(body.querySelector('#sy-pass').value);
  }

  function renderAboutSettings(body, versions) {
    body.innerHTML = `
      <div class="settings-card" style="align-items:center;text-align:center;padding:34px;">
        <img src="../../assets/icon.png" alt="JOVQO Browser" style="width:82px;height:82px;border-radius:22px;box-shadow:0 16px 36px rgba(0,0,0,0.45);" />
        <h2 style="font-size:24px;margin-top:8px;">${esc(t('aboutHeading'))}</h2>
        <div style="color:var(--accent-bright);font-weight:700;font-size:14.5px;">${esc(t('aboutSub'))}</div>
        <p style="max-width:540px;color:var(--text-secondary);font-size:13.5px;line-height:1.7;">
          ${esc(t('aboutDesc'))}
        </p>
        <div class="newtab-stats-strip" style="margin-top:6px;">
          <div class="stat-chip">${esc(t('aboutVer'))} <strong>v${esc(versions.app || '1.0.0')}</strong></div>
          <div class="stat-chip">Chromium <strong>${esc(versions.chrome || '')}</strong></div>
          <div class="stat-chip">Electron <strong>${esc(versions.electron || '')}</strong></div>
          <div class="stat-chip">Node.js <strong>${esc(versions.node || '')}</strong></div>
        </div>
        <div style="margin-top:14px;font-size:12.5px;color:var(--text-muted);">${esc(t('aboutCopyright'))}</div>
        <div style="margin-top:18px;">
          <button class="btn-gold" id="ota-check-btn">${esc(t('otaCheckBtn'))}</button>
          <div id="ota-status" style="margin-top:12px;font-size:13px;color:var(--text-secondary);text-align:left;"></div>
        </div>
      </div>
    `;
    const otaBtn = body.querySelector('#ota-check-btn');
    const otaStatus = body.querySelector('#ota-status');
    if (otaBtn && window.jovqoAPI && window.jovqoAPI.otaCheck) {
      otaBtn.onclick = async () => {
        otaBtn.disabled = true;
        otaStatus.textContent = t('otaChecking');
        let res;
        try { res = await window.jovqoAPI.otaCheck(); }
        catch (_) { res = { status: 'error' }; }
        otaBtn.disabled = false;
        if (!res || res.status === 'error') {
          otaStatus.textContent = (res && (lang() === 'en' ? res.messageEn : res.message)) || t('otaCheckFailed');
          return;
        }
        if (res.status === 'latest') { otaStatus.textContent = t('otaLatest') + ' (v' + esc(res.latestVersion || versions.app || '') + ')'; return; }
        if (res.status === 'no_release') { otaStatus.textContent = t('otaNoRelease'); return; }
        if (res.status === 'update' && res.update) {
          const u = res.update;
          const stageKeys = ['otaStageChecking', 'otaStageDownloading', 'otaStageVerifying',
            'otaStageBackingUp', 'otaStageInstalling', 'otaStageDone'];
          const stageIds = ['checking', 'downloading', 'verifying', 'backing-up', 'installing', 'done'];
          otaStatus.innerHTML =
            '<div style="font-weight:700;color:var(--accent-bright);">' + esc(t('otaNewVersion')) + ' v' + esc(u.version) + '</div>' +
            '<div style="margin-top:8px;font-weight:600;">' + esc(t('otaNotes')) + '</div>' +
            '<pre style="white-space:pre-wrap;word-break:break-word;max-height:220px;overflow:auto;background:rgba(127,127,127,0.12);border-radius:10px;padding:10px 12px;font-size:12.5px;">' + esc(u.notes || '') + '</pre>' +
            '<div style="font-size:12px;color:var(--text-muted);margin:8px 0;">' + esc(t('otaConfirmHint')) + '</div>' +
            '<button class="btn-gold" id="ota-apply-btn">' + esc(t('otaConfirmBtn')) + '</button> ' +
            '<button class="btn-glass" id="ota-cancel-btn">' + esc(t('otaCancelBtn')) + '</button>' +
            '<div id="ota-progress" style="display:none;margin-top:16px;text-align:left;">' +
              '<style>@keyframes jovqo-ota-slide{0%{transform:translateX(-110%)}100%{transform:translateX(320%)}}' +
              '.jovqo-ota-indeterminate{animation:jovqo-ota-slide 1.2s ease-in-out infinite;}</style>' +
              '<div id="ota-steps" style="display:flex;gap:4px;flex-wrap:wrap;font-size:11.5px;margin-bottom:10px;">' +
                stageKeys.map((k, i) =>
                  '<span data-stage="' + stageIds[i] + '" style="padding:3px 9px;border-radius:999px;' +
                  'background:rgba(127,127,127,0.14);color:var(--text-muted);">' + esc(t(k)) + '</span>'
                ).join('<span style="align-self:center;color:var(--text-muted);">›</span>') +
              '</div>' +
              '<div style="display:flex;align-items:baseline;gap:12px;">' +
                '<span id="ota-percent" style="font-size:34px;font-weight:800;line-height:1;">0%</span>' +
                '<span id="ota-stage-label" style="font-size:13px;color:var(--text-secondary);"></span>' +
              '</div>' +
              '<div style="height:10px;border-radius:999px;background:rgba(127,127,127,0.18);overflow:hidden;margin:10px 0 8px;">' +
                '<div id="ota-bar" style="height:100%;width:0%;border-radius:999px;' +
                'background:linear-gradient(90deg,#3b82f6,#8b5cf6);transition:width 0.25s ease;"></div>' +
              '</div>' +
              '<div id="ota-meta" style="font-size:12.5px;color:var(--text-secondary);min-height:18px;"></div>' +
              '<div id="ota-message" style="font-size:12.5px;margin-top:4px;min-height:18px;"></div>' +
              '<div style="display:flex;gap:10px;align-items:center;margin-top:10px;">' +
                '<button class="btn-glass" id="ota-abort-btn">' + esc(t('otaCancelBtn')) + '</button>' +
                '<span style="font-size:11.5px;color:var(--text-muted);">' + esc(t('otaBackgroundHint')) + '</span>' +
              '</div>' +
            '</div>';
          otaStatus.querySelector('#ota-cancel-btn').onclick = () => { otaStatus.textContent = ''; };

          const fmtBytes = (n) => {
            if (n == null || !isFinite(n)) return '—';
            if (n < 1024) return n + ' B';
            if (n < 1024 * 1024) return (n / 1024).toFixed(1) + ' KB';
            if (n < 1024 * 1024 * 1024) return (n / 1024 / 1024).toFixed(2) + ' MB';
            return (n / 1024 / 1024 / 1024).toFixed(2) + ' GB';
          };
          const fmtEta = (sec) => {
            if (sec == null || !isFinite(sec)) return '—';
            sec = Math.max(0, Math.round(sec));
            if (sec < 60) return sec + 's';
            return Math.floor(sec / 60) + 'm ' + String(sec % 60).padStart(2, '0') + 's';
          };
          // Last known values are kept when an event omits them (e.g. the
          // backup/install stages carry no byte counts).
          const prog = { percent: 0, downloaded: null, total: u.size || null, speed: null, eta: null };
          const renderProgress = (ev) => {
            const panel = otaStatus.querySelector('#ota-progress');
            if (!panel) return;
            panel.style.display = 'block';
            // Mirror fallback switch restarts from byte 0: allow percent to reset.
            if (ev.percent != null) prog.percent = ev.sourceReset
              ? Math.min(100, ev.percent)
              : Math.max(prog.percent, Math.min(100, ev.percent));
            if (ev.downloaded != null) prog.downloaded = ev.downloaded;
            if (ev.total != null) prog.total = ev.total;
            if (ev.speed !== undefined) prog.speed = ev.speed;
            if (ev.eta !== undefined) prog.eta = ev.eta;
            const idx = stageIds.indexOf(ev.stage);
            panel.querySelectorAll('#ota-steps [data-stage]').forEach((el, i) => {
              const active = i === idx;
              const complete = idx >= 0 && i < idx;
              el.style.background = active
                ? 'linear-gradient(90deg,#3b82f6,#8b5cf6)'
                : complete ? 'rgba(99,102,241,0.35)' : 'rgba(127,127,127,0.14)';
              el.style.color = active ? '#fff' : complete ? 'var(--text-primary)' : 'var(--text-muted)';
              el.style.fontWeight = active ? '700' : '400';
            });
            const pctEl = panel.querySelector('#ota-percent');
            const bar = panel.querySelector('#ota-bar');
            if (ev.stage === 'downloading' && ev.percent == null && prog.total == null) {
              pctEl.textContent = '…';
              bar.classList.add('jovqo-ota-indeterminate');
              bar.style.width = '32%';
            } else {
              pctEl.textContent = Math.floor(prog.percent) + '%';
              bar.classList.remove('jovqo-ota-indeterminate');
              bar.style.width = prog.percent + '%';
            }
            const stageKey = stageKeys[idx];
            panel.querySelector('#ota-stage-label').textContent =
              stageKey ? t(stageKey) + ' · v' + u.version : '';
            const meta = [];
            if (prog.downloaded != null) {
              meta.push(fmtBytes(prog.downloaded) + ' / ' + fmtBytes(prog.total));
            }
            if (ev.stage === 'downloading' && prog.speed != null) {
              meta.push((prog.speed / 1024 / 1024).toFixed(2) + ' MB/s');
              meta.push(t('otaRemaining') + ' ' + fmtEta(prog.eta));
            }
            panel.querySelector('#ota-meta').textContent = meta.join(' · ');
            const msg = lang() === 'en' ? ev.messageEn : ev.message;
            if (msg) panel.querySelector('#ota-message').textContent = msg;
            if (ev.stage === 'failed' || ev.stage === 'cancelled') {
              bar.style.background = 'linear-gradient(90deg,#ef4444,#f97316)';
            }
          };

          otaStatus.querySelector('#ota-apply-btn').onclick = async (ev) => {
            const applyBtn = ev.target;
            applyBtn.disabled = true;
            otaBtn.disabled = true;
            prog.percent = 0; prog.downloaded = 0; prog.speed = null; prog.eta = null;
            const panel = otaStatus.querySelector('#ota-progress');
            if (panel) {
              const bar = panel.querySelector('#ota-bar');
              bar.style.background = 'linear-gradient(90deg,#3b82f6,#8b5cf6)';
              panel.querySelector('#ota-message').textContent = '';
            }
            renderProgress({ stage: 'downloading', downloaded: 0, total: u.size || null, percent: 0 });
            const abortBtn = otaStatus.querySelector('#ota-abort-btn');
            if (abortBtn) {
              abortBtn.disabled = false;
              abortBtn.textContent = t('otaCancelBtn');
              abortBtn.style.display = '';
              abortBtn.onclick = async () => {
                abortBtn.disabled = true;
                abortBtn.textContent = t('otaCancelling');
                try { await window.jovqoAPI.otaCancel(); } catch (_) { /* apply result decides */ }
              };
            }
            let off = null;
            if (window.jovqoAPI.onOtaProgress) off = window.jovqoAPI.onOtaProgress(renderProgress);
            let applied;
            try { applied = await window.jovqoAPI.otaApply(u.version); }
            catch (_) { applied = { ok: false }; }
            if (off) off();
            otaBtn.disabled = false;
            if (abortBtn) abortBtn.style.display = 'none';
            const msgEl = otaStatus.querySelector('#ota-message');
            if (applied && applied.ok) {
              renderProgress({ stage: 'done', percent: 100, eta: 0 });
              if (msgEl) msgEl.textContent = t('otaDoneRestart', { v: applied.version || u.version });
            } else if (applied && applied.cancelled) {
              renderProgress({ stage: 'cancelled' });
              if (msgEl) msgEl.textContent = t('otaCancelled');
              applyBtn.disabled = false;
            } else if (applied && applied.reason === 'checksum_failed') {
              renderProgress({ stage: 'failed' });
              if (msgEl) msgEl.textContent = t('otaChecksumFailed');
              applyBtn.disabled = false;
            } else {
              renderProgress({ stage: 'failed' });
              if (msgEl) msgEl.textContent = t('otaApplyFailed');
              applyBtn.disabled = false;
            }
          };
        }
      };
    }
  }

  return { renderInto, setReaderArticle, setActiveSettingsSection, stopTimers };
})();
