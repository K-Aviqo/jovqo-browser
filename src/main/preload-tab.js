const { ipcRenderer } = require('electron');

/**
 * JOVQO Tab Preload Script (Runs in isolated context inside every web tab)
 * Provides:
 * 1. Mouse Gestures (Right-click hold + drag with live glowing Canvas trail & HUD)
 * 2. Password Form Auto-Detection, Save Prompt & Autofill Pill
 * 3. Full-Page & Selection DOM Translator (Translated / Bilingual / Original toggle)
 * 4. Readability Article Extractor for Reader Mode
 * 5. Cosmetic Ad-Block CSS injection
 */

const GESTURE_LABELS = {
  back: '← 后退',
  forward: '→ 前进',
  newTab: '+ 新建标签页',
  closeTab: '✕ 关闭标签页',
  reopenTab: '↺ 恢复关闭标签',
  reload: '↻ 刷新页面',
  scrollTop: '↑ 回到顶部',
  scrollBottom: '↓ 滚动到底部',
  nextTab: '⇥ 下一个标签',
  prevTab: '⇤ 上一个标签'
};

let gestureConfig = {
  enabled: true,
  map: {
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
  }
};

// Pull live settings from main process
ipcRenderer.invoke('tab:get-runtime-config').then((cfg) => {
  if (!cfg) return;
  if (cfg.gestures) gestureConfig = cfg.gestures;
  if (cfg.cosmeticCSS) injectCosmeticCSS(cfg.cosmeticCSS);
}).catch(() => {});

ipcRenderer.on('tab:update-runtime-config', (_e, cfg) => {
  if (cfg?.gestures) gestureConfig = cfg.gestures;
});

function injectCosmeticCSS(css) {
  if (!css) return;
  const apply = () => {
    if (document.getElementById('jovqo-cosmetic-style')) return;
    const style = document.createElement('style');
    style.id = 'jovqo-cosmetic-style';
    style.textContent = css;
    (document.head || document.documentElement).appendChild(style);
  };
  if (document.head || document.documentElement) apply();
  else window.addEventListener('DOMContentLoaded', apply, { once: true });
}

// ============================================================
// 1. MOUSE GESTURES (Gesture Trail + HUD)
// ============================================================
(function setupMouseGestures() {
  let tracking = false;
  let movedEnough = false;
  let suppressNextContextMenu = false;
  let startX = 0;
  let startY = 0;
  let lastX = 0;
  let lastY = 0;
  let points = [];
  let dirs = [];

  let hostEl = null;
  let canvas = null;
  let ctx = null;
  let hudEl = null;

  function ensureOverlay() {
    if (hostEl && document.documentElement.contains(hostEl)) return;
    hostEl = document.createElement('div');
    hostEl.id = 'jovqo-gesture-host';
    hostEl.style.cssText = 'position:fixed;inset:0;z-index:2147483647;pointer-events:none;';
    const shadow = hostEl.attachShadow({ mode: 'closed' });

    const style = document.createElement('style');
    style.textContent = `
      canvas { position: fixed; inset: 0; width: 100vw; height: 100vh; pointer-events: none; }
      .hud {
        position: fixed;
        top: 50%;
        left: 50%;
        transform: translate(-50%, -50%) scale(0.95);
        padding: 12px 24px;
        border-radius: 18px;
        background: rgba(10, 31, 24, 0.84);
        backdrop-filter: blur(18px) saturate(160%);
        border: 1px solid rgba(212, 175, 55, 0.55);
        box-shadow: 0 16px 40px rgba(0,0,0,0.45), inset 0 1px 0 rgba(255,240,180,0.22);
        color: #f4e4b8;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", "Microsoft YaHei", sans-serif;
        display: flex;
        align-items: center;
        gap: 12px;
        opacity: 0;
        transition: opacity 0.12s ease, transform 0.12s ease;
        pointer-events: none;
      }
      .hud.show { opacity: 1; transform: translate(-50%, -50%) scale(1); }
      .arrows {
        font-size: 18px;
        font-weight: 700;
        color: #f3d37a;
        letter-spacing: 3px;
      }
      .label {
        font-size: 14px;
        font-weight: 600;
        color: #e8f5ef;
      }
    `;
    canvas = document.createElement('canvas');
    hudEl = document.createElement('div');
    hudEl.className = 'hud';
    shadow.appendChild(style);
    shadow.appendChild(canvas);
    shadow.appendChild(hudEl);
    (document.documentElement || document.body).appendChild(hostEl);
  }

  function resizeCanvas() {
    if (!canvas) return;
    const dpr = window.devicePixelRatio || 1;
    canvas.width = window.innerWidth * dpr;
    canvas.height = window.innerHeight * dpr;
    ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function clearOverlay() {
    if (ctx && canvas) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
    if (hudEl) {
      hudEl.classList.remove('show');
    }
  }

  function drawTrail() {
    if (!ctx || points.length < 2) return;
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    // Outer emerald-gold glow
    ctx.shadowColor = 'rgba(212, 175, 55, 0.85)';
    ctx.shadowBlur = 14;
    ctx.strokeStyle = 'rgba(243, 211, 122, 0.92)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i++) {
      ctx.lineTo(points[i].x, points[i].y);
    }
    ctx.stroke();

    // Inner bright highlight
    ctx.shadowBlur = 0;
    ctx.strokeStyle = 'rgba(255, 250, 224, 0.85)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.restore();
  }

  function updateHud() {
    if (!hudEl) return;
    const code = dirs.join('');
    const action = gestureConfig.map?.[code];
    const arrowMap = { L: '←', R: '→', U: '↑', D: '↓' };
    const arrows = dirs.map(d => arrowMap[d] || d).join(' ');
    const label = action ? (GESTURE_LABELS[action] || action) : '未绑定手势';
    hudEl.innerHTML = `<span class="arrows">${arrows}</span><span class="label">${label}</span>`;
    hudEl.classList.add('show');
  }

  window.addEventListener('mousedown', (e) => {
    if (!gestureConfig.enabled || e.button !== 2) return;
    tracking = true;
    movedEnough = false;
    startX = lastX = e.clientX;
    startY = lastY = e.clientY;
    points = [{ x: e.clientX, y: e.clientY }];
    dirs = [];
  }, true);

  window.addEventListener('mousemove', (e) => {
    if (!tracking) return;
    const dxTotal = e.clientX - startX;
    const dyTotal = e.clientY - startY;
    if (!movedEnough && Math.hypot(dxTotal, dyTotal) >= 24) {
      movedEnough = true;
      ensureOverlay();
      resizeCanvas();
    }
    if (!movedEnough) return;

    points.push({ x: e.clientX, y: e.clientY });
    if (points.length > 180) points.shift();

    const dx = e.clientX - lastX;
    const dy = e.clientY - lastY;
    if (Math.hypot(dx, dy) >= 30) {
      const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'R' : 'L') : (dy > 0 ? 'D' : 'U');
      if (dirs[dirs.length - 1] !== dir && dirs.length < 4) {
        dirs.push(dir);
      }
      lastX = e.clientX;
      lastY = e.clientY;
    }

    drawTrail();
    if (dirs.length > 0) updateHud();
  }, true);

  window.addEventListener('mouseup', (e) => {
    if (!tracking || e.button !== 2) return;
    tracking = false;
    if (movedEnough) {
      suppressNextContextMenu = true;
      setTimeout(() => { suppressNextContextMenu = false; }, 300);
      const code = dirs.join('');
      const action = gestureConfig.map?.[code];
      clearOverlay();
      if (action === 'scrollTop') {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      } else if (action === 'scrollBottom') {
        window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'smooth' });
      } else if (action) {
        ipcRenderer.send('tab:gesture-action', action);
      }
    }
  }, true);

  window.addEventListener('contextmenu', (e) => {
    if (suppressNextContextMenu) {
      e.preventDefault();
      e.stopPropagation();
      suppressNextContextMenu = false;
    }
  }, true);
})();

// ============================================================
// 2. PASSWORD AUTO-DETECTION & AUTOFILL
// ============================================================
(function setupPasswordAutofill() {
  let activePill = null;

  function findUsernameInput(pwInput) {
    const form = pwInput.form || pwInput.closest('form') || document;
    const candidates = Array.from(form.querySelectorAll('input[type="text"], input[type="email"], input[type="tel"], input:not([type])'))
      .filter(el => el.offsetParent !== null && !el.disabled && !el.readOnly);
    // Prefer closest preceding input
    let best = null;
    for (const el of candidates) {
      if (el.compareDocumentPosition(pwInput) & Node.DOCUMENT_POSITION_FOLLOWING) {
        best = el;
      }
    }
    return best || candidates[0] || null;
  }

  function setNativeValue(el, val) {
    if (!el) return;
    const proto = Object.getPrototypeOf(el);
    const desc = Object.getOwnPropertyDescriptor(proto, 'value') || Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value');
    if (desc && desc.set) desc.set.call(el, val);
    else el.value = val;
    el.dispatchEvent(new Event('input', { bubbles: true }));
    el.dispatchEvent(new Event('change', { bubbles: true }));
  }

  function removePill() {
    if (activePill) {
      activePill.remove();
      activePill = null;
    }
  }

  async function showAutofillPill(targetInput) {
    removePill();
    if (!location.href.startsWith('http')) return;
    let creds = [];
    try {
      creds = await ipcRenderer.invoke('tab:vault-lookup', location.href);
    } catch (_) {
      return;
    }
    if (!Array.isArray(creds) || creds.length === 0) return;

    const rect = targetInput.getBoundingClientRect();
    const host = document.createElement('div');
    host.style.cssText = `position:fixed;left:${Math.max(8, rect.left)}px;top:${Math.min(window.innerHeight - 160, rect.bottom + 6)}px;z-index:2147483646;`;
    const shadow = host.attachShadow({ mode: 'closed' });
    shadow.innerHTML = `
      <style>
        .box {
          min-width: 220px; max-width: 300px;
          background: rgba(10, 31, 24, 0.94);
          backdrop-filter: blur(18px);
          border: 1px solid rgba(212, 175, 55, 0.55);
          border-radius: 12px;
          padding: 6px;
          box-shadow: 0 12px 30px rgba(0,0,0,0.45);
          font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
          color: #eef7f2;
        }
        .hdr { font-size: 11px; color: #f3d37a; padding: 4px 8px; display:flex; align-items:center; justify-content:space-between; }
        .item {
          padding: 7px 9px; border-radius: 8px; cursor: pointer;
          display: flex; flex-direction: column; gap: 2px;
        }
        .item:hover { background: rgba(212, 175, 55, 0.18); }
        .u { font-size: 13px; font-weight: 600; color: #fff; }
        .s { font-size: 11px; color: #9ec0b2; }
      </style>
      <div class="box">
        <div class="hdr"><span>🔐 JOVQO 密码自动填充</span><span id="close" style="cursor:pointer;">✕</span></div>
        <div id="list"></div>
      </div>
    `;
    const listEl = shadow.getElementById('list');
    shadow.getElementById('close').onclick = removePill;
    for (const c of creds) {
      const div = document.createElement('div');
      div.className = 'item';
      div.innerHTML = `<div class="u">${c.username.replace(/</g, '&lt;')}</div><div class="s">•••••••• · ${c.title || location.hostname}</div>`;
      div.onmousedown = (ev) => {
        ev.preventDefault();
        const pwInput = targetInput.type === 'password'
          ? targetInput
          : (targetInput.form || document).querySelector('input[type="password"]');
        const userInput = targetInput.type === 'password' ? findUsernameInput(targetInput) : targetInput;
        if (userInput) setNativeValue(userInput, c.username);
        if (pwInput) setNativeValue(pwInput, c.password);
        removePill();
      };
      listEl.appendChild(div);
    }
    document.documentElement.appendChild(host);
    activePill = host;
  }

  window.addEventListener('focusin', (e) => {
    const t = e.target;
    if (t && t.tagName === 'INPUT') {
      const type = (t.type || 'text').toLowerCase();
      if (type === 'password' || type === 'email' || (type === 'text' && (t.form || document).querySelector('input[type="password"]'))) {
        showAutofillPill(t);
      }
    }
  }, true);

  window.addEventListener('mousedown', (e) => {
    if (activePill && e.target !== activePill) {
      setTimeout(removePill, 150);
    }
  }, true);

  function captureFormCredentials(root) {
    const pw = (root || document).querySelector('input[type="password"]');
    if (!pw || !pw.value) return;
    const u = findUsernameInput(pw);
    const username = u ? u.value.trim() : '';
    if (!username || !pw.value) return;
    ipcRenderer.send('tab:password-detected', {
      origin: location.origin,
      title: document.title || location.hostname,
      username,
      password: pw.value
    });
  }

  window.addEventListener('submit', (e) => {
    captureFormCredentials(e.target);
  }, true);

  window.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && e.target?.tagName === 'INPUT' && e.target.type === 'password') {
      captureFormCredentials(e.target.form || document);
    }
  }, true);
})();

// ============================================================
// 3. PAGE & SELECTION TRANSLATION
// ============================================================
let translatedNodes = new Map(); // TextNode -> originalText
let isPageTranslated = false;

async function togglePageTranslation(targetLang) {
  if (isPageTranslated) {
    for (const [node, orig] of translatedNodes.entries()) {
      if (node.parentNode) node.nodeValue = orig;
    }
    translatedNodes.clear();
    isPageTranslated = false;
    return { translated: false, count: 0 };
  }

  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, {
    acceptNode(node) {
      const parent = node.parentElement;
      if (!parent) return NodeFilter.FILTER_REJECT;
      const tag = parent.tagName;
      if (['SCRIPT', 'STYLE', 'NOSCRIPT', 'CODE', 'PRE', 'TEXTAREA', 'SVG', 'CANVAS'].includes(tag)) {
        return NodeFilter.FILTER_REJECT;
      }
      if (parent.closest('#jovqo-gesture-host, #jovqo-translate-toast')) return NodeFilter.FILTER_REJECT;
      const text = node.nodeValue.trim();
      if (text.length < 2 || /^[\d\s.,:;!?@#$%^&*()_+\-=[\]{}|\\/<>]+$/.test(text)) {
        return NodeFilter.FILTER_REJECT;
      }
      return NodeFilter.FILTER_ACCEPT;
    }
  });

  const nodes = [];
  let n;
  while ((n = walker.nextNode()) && nodes.length < 220) {
    nodes.push(n);
  }
  if (nodes.length === 0) return { translated: false, count: 0 };

  const texts = nodes.map(nd => nd.nodeValue.trim());
  const translated = await ipcRenderer.invoke('tab:translate-batch', { texts, targetLang });
  if (Array.isArray(translated)) {
    for (let i = 0; i < nodes.length; i++) {
      if (translated[i] && translated[i] !== texts[i]) {
        translatedNodes.set(nodes[i], nodes[i].nodeValue);
        const leading = nodes[i].nodeValue.match(/^\s*/)[0];
        const trailing = nodes[i].nodeValue.match(/\s*$/)[0];
        nodes[i].nodeValue = leading + translated[i] + trailing;
      }
    }
    isPageTranslated = true;
    return { translated: true, count: translatedNodes.size };
  }
  return { translated: false, count: 0 };
}

function showTranslationBubble(origText, translatedText) {
  const existing = document.getElementById('jovqo-translate-toast');
  if (existing) existing.remove();
  const host = document.createElement('div');
  host.id = 'jovqo-translate-toast';
  host.style.cssText = 'position:fixed;right:24px;bottom:24px;z-index:2147483646;max-width:400px;';
  const shadow = host.attachShadow({ mode: 'closed' });
  const esc = s => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  shadow.innerHTML = `
    <style>
      .card {
        background: rgba(10, 31, 24, 0.94);
        backdrop-filter: blur(20px);
        border: 1px solid rgba(212, 175, 55, 0.6);
        border-radius: 16px;
        padding: 14px 16px;
        box-shadow: 0 18px 44px rgba(0,0,0,0.5);
        color: #eff8f3;
        font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", "PingFang SC", sans-serif;
      }
      .top { display:flex; align-items:center; justify-content:space-between; margin-bottom:8px; }
      .badge { font-size:12px; font-weight:700; color:#f3d37a; }
      .close { background:none; border:none; color:#9ec0b2; cursor:pointer; font-size:14px; }
      .orig { font-size:12px; color:#9ec0b2; margin-bottom:8px; max-height:60px; overflow:auto; border-left:2px solid rgba(212,175,55,0.4); padding-left:8px; }
      .tr { font-size:14px; line-height:1.65; color:#ffffff; max-height:180px; overflow:auto; }
    </style>
    <div class="card">
      <div class="top"><span class="badge">🌐 JOVQO 即时翻译</span><button class="close" id="cls">✕</button></div>
      <div class="orig">${esc(origText.slice(0, 200))}</div>
      <div class="tr">${esc(translatedText)}</div>
    </div>
  `;
  shadow.getElementById('cls').onclick = () => host.remove();
  document.documentElement.appendChild(host);
  setTimeout(() => { if (document.documentElement.contains(host)) host.remove(); }, 18000);
}

ipcRenderer.on('tab:cmd-translate-page', async (_e, { targetLang } = {}) => {
  const res = await togglePageTranslation(targetLang);
  ipcRenderer.send('tab:translate-status', res);
});

ipcRenderer.on('tab:cmd-translate-selection', async (_e, { text, targetLang } = {}) => {
  const selected = (text || window.getSelection()?.toString() || '').trim();
  if (!selected) return;
  const res = await ipcRenderer.invoke('tab:translate-one', { text: selected, targetLang });
  showTranslationBubble(selected, res?.translated || selected);
});

// ============================================================
// 4. READER MODE ARTICLE EXTRACTOR
// ============================================================
function extractReadableArticle() {
  const title =
    document.querySelector('meta[property="og:title"]')?.content ||
    document.querySelector('article h1, main h1, h1')?.innerText?.trim() ||
    document.title ||
    '无标题文章';

  const byline =
    document.querySelector('meta[name="author"]')?.content ||
    document.querySelector('[rel="author"], .author, .byline')?.innerText?.trim() ||
    '';

  const siteName =
    document.querySelector('meta[property="og:site_name"]')?.content ||
    location.hostname;

  const heroImage = document.querySelector('meta[property="og:image"]')?.content || '';

  // Score candidate containers
  const candidates = Array.from(document.querySelectorAll('article, main, [role="main"], .article, .post, .content, .entry-content, section, div'));
  let bestEl = document.body;
  let bestScore = -1;

  for (const el of candidates) {
    if (el.offsetHeight < 100) continue;
    const cls = (el.className + ' ' + el.id).toLowerCase();
    if (/(nav|footer|header|sidebar|comment|menu|popup|modal|banner|cookie|advert)/i.test(cls)) continue;
    const paras = el.querySelectorAll('p');
    let textLen = 0;
    for (const p of paras) textLen += (p.innerText || '').trim().length;
    const linkLen = Array.from(el.querySelectorAll('a')).reduce((acc, a) => acc + (a.innerText || '').length, 0);
    const linkDensity = textLen > 0 ? linkLen / textLen : 1;
    let score = textLen * (1 - Math.min(0.85, linkDensity));
    if (el.tagName === 'ARTICLE') score *= 1.5;
    if (el.tagName === 'MAIN') score *= 1.3;
    if (score > bestScore) {
      bestScore = score;
      bestEl = el;
    }
  }

  const clone = bestEl.cloneNode(true);
  // Strip noisy tags
  clone.querySelectorAll('script, style, noscript, iframe, nav, footer, aside, form, button, input, svg, .ad, .ads, .advertisement, .share, .related, .comments').forEach(el => el.remove());
  // Avoid duplicating the main article H1 that Reader Mode renders in its header
  const firstH1 = clone.querySelector('h1');
  if (firstH1 && firstH1.innerText?.trim() === title.trim()) {
    firstH1.remove();
  }

  // Clean inline styles and convert relative links/images to absolute
  clone.querySelectorAll('*').forEach(el => {
    el.removeAttribute('style');
    el.removeAttribute('class');
    el.removeAttribute('id');
    for (const attr of Array.from(el.attributes)) {
      if (attr.name.startsWith('on') || attr.name.startsWith('data-')) {
        el.removeAttribute(attr.name);
      }
    }
    if (el.tagName === 'IMG') {
      const src = el.getAttribute('src') || el.getAttribute('data-src');
      if (src) {
        try { el.setAttribute('src', new URL(src, location.href).href); } catch (_) {}
      }
    }
    if (el.tagName === 'A') {
      const href = el.getAttribute('href');
      if (href) {
        try { el.setAttribute('href', new URL(href, location.href).href); } catch (_) {}
      }
      el.setAttribute('target', '_blank');
    }
  });

  const textContent = (clone.innerText || '').trim();
  const wordCount = textContent.replace(/\s+/g, '').length;
  const readingMinutes = Math.max(1, Math.round(wordCount / 400));

  return {
    url: location.href,
    title: title.slice(0, 200),
    byline: byline.slice(0, 100),
    siteName,
    heroImage,
    readingMinutes,
    wordCount,
    contentHtml: clone.innerHTML || `<p>${textContent.replace(/\n+/g, '</p><p>')}</p>`,
    excerpt: textContent.slice(0, 240)
  };
}

ipcRenderer.on('tab:cmd-extract-reader', () => {
  try {
    const article = extractReadableArticle();
    ipcRenderer.send('tab:reader-extracted', article);
  } catch (err) {
    ipcRenderer.send('tab:reader-extracted', { error: err.message });
  }
});
