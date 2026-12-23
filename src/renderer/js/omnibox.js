/* ============================================================
   JOVQO Smart Omnibox — URL Detection, Multi-Search @Keywords,
   History/Bookmark Autocomplete & Opt-In Search Suggestions
   Fully bilingual (zh-CN / en)
   ============================================================ */

window.JovqoOmnibox = (function () {
  const esc = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  const t = (k, v) => window.JovqoI18n.t(k, v);

  let inputEl = null;
  let dropdownEl = null;
  let items = [];
  let selectedIdx = -1;
  let suggestTimer = null;

  function init() {
    inputEl = document.getElementById('omnibox-input');
    dropdownEl = document.getElementById('omnibox-dropdown');

    inputEl.addEventListener('focus', () => {
      inputEl.select();
      if (inputEl.value.trim()) updateSuggestions(inputEl.value);
    });

    inputEl.addEventListener('input', () => {
      clearTimeout(suggestTimer);
      suggestTimer = setTimeout(() => updateSuggestions(inputEl.value), 120);
    });

    inputEl.addEventListener('keydown', (e) => {
      if (e.key === 'ArrowDown') {
        if (items.length > 0) {
          e.preventDefault();
          selectedIdx = (selectedIdx + 1) % items.length;
          renderDropdown();
        }
      } else if (e.key === 'ArrowUp') {
        if (items.length > 0) {
          e.preventDefault();
          selectedIdx = (selectedIdx - 1 + items.length) % items.length;
          renderDropdown();
        }
      } else if (e.key === 'Escape') {
        hideDropdown();
        inputEl.blur();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const chosen = selectedIdx >= 0 && items[selectedIdx] ? items[selectedIdx].actionValue : inputEl.value.trim();
        hideDropdown();
        inputEl.blur();
        if (chosen) {
          window.jovqoAPI.tabNavigate(window.JovqoApp.state.activeTabId, chosen);
        }
      }
    });

    inputEl.addEventListener('blur', () => {
      setTimeout(hideDropdown, 160);
    });

    document.getElementById('btn-engine-switch').onclick = cycleSearchEngine;
  }

  async function cycleSearchEngine() {
    const engines = window.JovqoApp.searchEngines || [];
    if (engines.length < 2) return;
    const curId = window.JovqoApp.state.settings.defaultSearchEngine;
    const idx = engines.findIndex(e => e.id === curId);
    const next = engines[(idx + 1) % engines.length];
    await window.jovqoAPI.settingsUpdate({ defaultSearchEngine: next.id });
    window.JovqoApp.toast(t('toastSwitchEngine', { name: window.JovqoI18n.localizeEngineName(next) }));
  }

  async function updateSuggestions(raw) {
    const q = (raw || '').trim();
    if (!q) {
      hideDropdown();
      return;
    }

    const ql = q.toLowerCase();
    const list = [];

    const engines = window.JovqoApp.searchEngines || [];
    const curEng = engines.find(e => e.id === window.JovqoApp.state.settings.defaultSearchEngine) || engines[0];
    const curEngName = window.JovqoI18n.localizeEngineName(curEng) || t('omniSearch');
    const isLikelyUrl = /^https?:\/\//i.test(q) || q.startsWith('jovqo://') || (/^[^\s]+\.[a-zA-Z]{2,}/.test(q) && !q.includes(' '));

    list.push({
      badge: isLikelyUrl ? t('omniDirect') : curEngName,
      title: q,
      sub: isLikelyUrl ? t('omniOpenTarget') : t('omniSearchWith', { name: curEngName }),
      actionValue: q
    });

    if (q.startsWith('@') && !q.includes(' ')) {
      for (const e of engines) {
        if (('@' + e.keyword).startsWith(ql)) {
          const eName = window.JovqoI18n.localizeEngineName(e);
          list.push({
            badge: `@${e.keyword}`,
            title: t('omniKeywordHint', { name: eName }),
            sub: t('omniKeywordSub', { kw: e.keyword }),
            fillOnly: `@${e.keyword} `
          });
        }
      }
    }

    const bms = (window.JovqoApp.bookmarks || [])
      .map(b => window.JovqoI18n.localizeBookmark(b))
      .filter(b => (b.title || '').toLowerCase().includes(ql) || (b.url || '').toLowerCase().includes(ql))
      .slice(0, 3);
    for (const b of bms) {
      list.push({ badge: t('omniBookmark'), title: b.title, sub: b.url, actionValue: b.url });
    }

    try {
      const his = await window.jovqoAPI.historyList(q);
      for (const h of (his || []).slice(0, 3)) {
        if (!list.some(x => x.actionValue === h.url)) {
          list.push({ badge: t('omniHistory'), title: h.title || h.url, sub: h.url, actionValue: h.url });
        }
      }
    } catch (_) {}

    // Remote Search Suggestions (OFF by default — zero outbound request unless manually enabled in Settings)
    if (window.JovqoApp.state?.settings?.searchSuggestEnabled === true && !isLikelyUrl && !q.startsWith('@')) {
      try {
        const remote = await window.jovqoAPI.searchSuggest(q, curEng?.id);
        for (const s of (remote || []).slice(0, 4)) {
          if (s.toLowerCase() !== ql) {
            list.push({ badge: t('omniSuggest'), title: s, sub: '', actionValue: s });
          }
        }
      } catch (_) {}
    }

    items = list.slice(0, 9);
    selectedIdx = 0;
    renderDropdown();
  }

  function renderDropdown() {
    if (!items.length) return hideDropdown();
    dropdownEl.classList.remove('hidden');
    window.jovqoAPI.setOverlayActive(true);
    dropdownEl.innerHTML = items.map((it, idx) => `
      <div class="omni-item ${idx === selectedIdx ? 'selected' : ''}" data-idx="${idx}">
        <span class="omni-badge">${esc(it.badge)}</span>
        <span style="overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(it.title)}</span>
        ${it.sub ? `<span class="omni-url">${esc(it.sub)}</span>` : ''}
      </div>
    `).join('');

    dropdownEl.querySelectorAll('.omni-item').forEach(el => {
      el.onmousedown = (e) => {
        e.preventDefault();
        const item = items[Number(el.dataset.idx)];
        if (!item) return;
        if (item.fillOnly) {
          inputEl.value = item.fillOnly;
          inputEl.focus();
          updateSuggestions(inputEl.value);
          return;
        }
        hideDropdown();
        inputEl.blur();
        window.jovqoAPI.tabNavigate(window.JovqoApp.state.activeTabId, item.actionValue);
      };
    });
  }

  function hideDropdown() {
    if (!dropdownEl.classList.contains('hidden')) {
      dropdownEl.classList.add('hidden');
      dropdownEl.innerHTML = '';
      items = [];
      selectedIdx = -1;
      if (!window.JovqoApp?.hasModalOpen()) {
        window.jovqoAPI.setOverlayActive(false);
      }
    }
  }

  function syncUrl(url) {
    if (!inputEl || document.activeElement === inputEl) return;
    inputEl.value = url === 'jovqo://newtab' ? '' : (url || '');
  }

  function syncEngineBadge(engines, activeId) {
    const pill = document.getElementById('btn-engine-switch');
    const eng = (engines || []).find(e => e.id === activeId) || engines?.[0];
    if (pill && eng) {
      const iconMap = { baidu: 'BD', bilibili: 'BL', zhihu: 'ZH' };
      pill.textContent = (window.JovqoI18n.getLang() === 'en' && iconMap[eng.id]) ? iconMap[eng.id] : (eng.icon || eng.name.slice(0, 2));
    }
  }

  function focus() {
    if (inputEl) {
      inputEl.focus();
      inputEl.select();
    }
  }

  return { init, syncUrl, syncEngineBadge, focus, hideDropdown };
})();
