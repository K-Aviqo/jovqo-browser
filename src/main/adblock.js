/**
 * JOVQO Shield — Real Chromium webRequest Ad Blocker & Tracker Protection Engine
 * Features:
 * - High-speed O(1) hostname suffix matching + URL pattern matching
 * - Curated Ad / Tracker / Analytics / Cryptominer domain & pattern ruleset
 * - Custom user EasyList-style filter rules (||domain^, /regex/, @@||allow^)
 * - Per-site Shield allowlist
 * - Tracker header stripping (DNT, GPC, cross-site Referer minimization)
 * - Optional HTTPS Upgrade
 * - Per-webContents real-time blocked counter & blocked domain log
 * - Cosmetic CSS selector rules for clean page rendering
 */

const BUILTIN_AD_DOMAINS = [
  // Major Ad Networks
  'doubleclick.net', 'googlesyndication.com', 'googleadservices.com', 'adservice.google.com',
  'pagead2.googlesyndication.com', 'tpc.googlesyndication.com', 'adnxs.com', 'adsrvr.org',
  'advertising.com', 'adform.net', 'adroll.com', 'amazon-adsystem.com', 'criteo.com',
  'criteo.net', 'outbrain.com', 'taboola.com', 'pubmatic.com', 'rubiconproject.com',
  'openx.net', 'casalemedia.com', 'indexww.com', 'smartadserver.com', 'sharethrough.com',
  'triplelift.com', 'yieldmo.com', 'mgid.com', 'revcontent.com', 'zedo.com', 'bidswitch.net',
  'media.net', 'popads.net', 'popcash.net', 'propellerads.com', 'exoclick.com', 'juicyads.com',
  'adsterra.com', 'adcolony.com', 'applovin.com', 'unityads.unity3d.com', 'vungle.com',
  'mopub.com', 'inmobi.com', 'chartboost.com', 'ironsrc.com', 'tapjoy.com',
  // CN Ad & Promotion Networks
  'cpro.baidu.com', 'pos.baidu.com', 'dup.baidustatic.com', 'eclick.baidu.com', 'hm.baidu.com',
  'als.baidu.com', 'cbjs.baidu.com', 'tanx.com', 'alimama.com', 'mmstat.com', 'gdt.qq.com',
  'l.qq.com', 'ad.qq.com', 'e.qq.com', 'mi.gdt.qq.com', 't.gdt.qq.com', 'beacon.qq.com',
  'pangolin-sdk-toutiao.com', 'pglstatp-toutiao.com', 'ad.toutiao.com', 'snssdk.com',
  'mediav.com', '360in.com', 'sogou.com/cpc', 'union.sogou.com', 'inte.sogou.com',
  'sax.sina.com.cn', 'd0.sina.com.cn', 'd1.sina.com.cn', 'd2.sina.com.cn',
  'ad.163.com', 'nex.163.com', 'g.163.com', 'cm.bilibili.com',
  // Analytics & Trackers
  'google-analytics.com', 'googletagmanager.com', 'googletagservices.com',
  'analytics.google.com', 'stats.g.doubleclick.net', 'scorecardresearch.com',
  'quantserve.com', 'mixpanel.com', 'segment.io', 'segment.com', 'amplitude.com',
  'hotjar.com', 'hotjar.io', 'fullstory.com', 'mouseflow.com', 'crazyegg.com',
  'clarity.ms', 'newrelic.com', 'nr-data.net', 'omtrdc.net', 'demdex.net',
  'krxd.net', 'bluekai.com', 'exelator.com', 'rlcdn.com', 'addthis.com',
  'sharethis.com', 'chartbeat.com', 'chartbeat.net', 'parsely.com', 'kissmetrics.com',
  'hubspot.com/hs-analytics', 'hs-analytics.net', 'marketo.net', 'mktoresp.com',
  'pardot.com', 'branch.io', 'app.link', 'appsflyer.com', 'adjust.com', 'kochava.com',
  'cnzz.com', 'umeng.com', '51.la', 'growingio.com', 'sensorsdata.cn',
  // Social Trackers
  'connect.facebook.net/signals', 'pixel.facebook.com', 'an.facebook.com',
  'ads-twitter.com', 'analytics.twitter.com', 'ads.linkedin.com', 'px.ads.linkedin.com',
  'ads.pinterest.com', 'ct.pinterest.com', 'analytics.tiktok.com', 'ads.tiktok.com',
  'bat.bing.com', 'tr.snapchat.com',
  // Cryptominers & Malware Trackers
  'coinhive.com', 'coin-hive.com', 'cryptoloot.pro', 'jsecoin.com', 'minero.cc',
  'webminepool.com', 'authedmine.com', 'ppoi.org', 'crypto-loot.com'
];

const BUILTIN_URL_PATTERNS = [
  /\/pagead\/(js|ads|conversion|show_ads)/i,
  /\/google_ads\//i,
  /\/adserver\//i,
  /\/adsystem\//i,
  /\/adservice\//i,
  /\/doubleclick\//i,
  /\/banner[_-]?ads?\//i,
  /\/popunder\.(js|html)/i,
  /[?&](utm_source|utm_medium|utm_campaign|fbclid|gclid)=.*adtrack/i,
  /\/tracker\.(js|php|gif)/i,
  /\/pixel\.(gif|png)\?.*(track|ad|campaign)/i,
  /\/adsbygoogle\.js/i,
  /\/gpt\.js$/i
];

const COSMETIC_AD_CSS = `
  ins.adsbygoogle,
  [id^="google_ads_iframe"],
  [id^="div-gpt-ad"],
  .ad-banner,
  .ad-container,
  .ad-wrapper,
  .advert-box,
  .sponsored-ad,
  .adsbygoogle,
  iframe[src*="doubleclick.net"],
  iframe[src*="googlesyndication.com"],
  iframe[src*="cpro.baidu.com"],
  iframe[src*="pos.baidu.com"],
  [data-ad-slot],
  [data-google-query-id] {
    display: none !important;
    visibility: hidden !important;
    height: 0 !important;
    min-height: 0 !important;
    overflow: hidden !important;
    pointer-events: none !important;
  }
`;

class AdBlockEngine {
  constructor(store) {
    this.store = store;
    this.builtinDomainSet = new Set(BUILTIN_AD_DOMAINS.filter(d => !d.includes('/')));
    this.builtinPathHints = BUILTIN_AD_DOMAINS.filter(d => d.includes('/'));
    this.tabStats = new Map(); // webContentsId -> { count, domains: Map<host, count>, recent: [] }
    this.attachedSessions = new WeakSet();
    this.onStatsUpdate = null;
  }

  getCosmeticCSS() {
    return COSMETIC_AD_CSS;
  }

  _parseCustomRules(rules = []) {
    const blockDomains = new Set();
    const allowDomains = new Set();
    const patterns = [];

    for (const raw of rules) {
      const line = String(raw || '').trim();
      if (!line || line.startsWith('!') || line.startsWith('#')) continue;
      if (line.startsWith('@@||')) {
        const d = line.slice(4).replace(/[\^\/\*].*$/, '').toLowerCase();
        if (d) allowDomains.add(d);
      } else if (line.startsWith('||')) {
        const d = line.slice(2).replace(/[\^\/\*].*$/, '').toLowerCase();
        if (d) blockDomains.add(d);
      } else if (line.startsWith('/') && line.endsWith('/') && line.length > 2) {
        try {
          patterns.push(new RegExp(line.slice(1, -1), 'i'));
        } catch (_) {}
      } else if (/^[a-z0-9.-]+\.[a-z]{2,}$/i.test(line)) {
        blockDomains.add(line.toLowerCase());
      }
    }
    return { blockDomains, allowDomains, patterns };
  }

  _hostMatchesSet(host, set) {
    if (!host) return false;
    let cur = host.toLowerCase();
    while (cur) {
      if (set.has(cur)) return true;
      const idx = cur.indexOf('.');
      if (idx === -1) break;
      cur = cur.slice(idx + 1);
    }
    return false;
  }

  shouldBlock(profileId, requestUrl, pageUrl, resourceType) {
    if (!requestUrl || !/^https?:/i.test(requestUrl)) return { blocked: false };
    // Never block top-level document navigation so user can intentionally open any URL
    if (resourceType === 'mainFrame') return { blocked: false };

    const data = this.store.getProfileData(profileId);
    const settings = data.settings;
    if (!settings.adblockEnabled && !settings.trackerProtection) return { blocked: false };

    const custom = data.adblockCustom || { allowlist: [], customRules: [], totalBlocked: 0 };
    let pageHost = '';
    try {
      pageHost = new URL(pageUrl || '').hostname.toLowerCase();
    } catch (_) {}

    if (pageHost && Array.isArray(custom.allowlist)) {
      if (custom.allowlist.some(d => pageHost === d || pageHost.endsWith('.' + d))) {
        return { blocked: false };
      }
    }

    let reqUrlObj;
    try {
      reqUrlObj = new URL(requestUrl);
    } catch (_) {
      return { blocked: false };
    }
    const reqHost = reqUrlObj.hostname.toLowerCase();
    const parsed = this._parseCustomRules(custom.customRules);

    if (this._hostMatchesSet(reqHost, parsed.allowDomains)) {
      return { blocked: false };
    }

    if (this._hostMatchesSet(reqHost, parsed.blockDomains)) {
      return { blocked: true, host: reqHost, reason: '自定义规则' };
    }

    for (const rx of parsed.patterns) {
      if (rx.test(requestUrl)) return { blocked: true, host: reqHost, reason: '自定义正则' };
    }

    if (this._hostMatchesSet(reqHost, this.builtinDomainSet)) {
      return { blocked: true, host: reqHost, reason: '广告/追踪域名' };
    }

    for (const hint of this.builtinPathHints) {
      if (requestUrl.includes(hint)) {
        return { blocked: true, host: reqHost, reason: '追踪脚本' };
      }
    }

    for (const rx of BUILTIN_URL_PATTERNS) {
      if (rx.test(requestUrl)) {
        return { blocked: true, host: reqHost, reason: '广告特征匹配' };
      }
    }

    return { blocked: false };
  }

  attachToSession(ses, profileId, getPageUrlByWebContentsId) {
    if (this.attachedSessions.has(ses)) return;
    this.attachedSessions.add(ses);

    ses.webRequest.onBeforeRequest({ urls: ['http://*/*', 'https://*/*'] }, (details, callback) => {
      try {
        const settings = this.store.getSettings(profileId);
        // Optional HTTPS Upgrade for mainFrame
        if (settings.httpsUpgrade && details.resourceType === 'mainFrame' && details.url.startsWith('http://')) {
          const u = new URL(details.url);
          if (!['localhost', '127.0.0.1', '::1'].includes(u.hostname) && !/^\d+\.\d+\.\d+\.\d+$/.test(u.hostname)) {
            return callback({ redirectURL: details.url.replace(/^http:\/\//i, 'https://') });
          }
        }

        const pageUrl = getPageUrlByWebContentsId ? getPageUrlByWebContentsId(details.webContentsId) : (details.referrer || '');
        const verdict = this.shouldBlock(profileId, details.url, pageUrl, details.resourceType);
        if (verdict.blocked) {
          this._recordBlock(profileId, details.webContentsId, verdict.host, details.url, verdict.reason);
          return callback({ cancel: true });
        }
      } catch (_) {}
      callback({});
    });

    ses.webRequest.onBeforeSendHeaders({ urls: ['http://*/*', 'https://*/*'] }, (details, callback) => {
      try {
        const settings = this.store.getSettings(profileId);
        const headers = { ...details.requestHeaders };
        if (settings.sendDNT) {
          headers['DNT'] = '1';
          headers['Sec-GPC'] = '1';
        }
        if (settings.trackerProtection && details.referrer) {
          try {
            const refHost = new URL(details.referrer).hostname;
            const targetHost = new URL(details.url).hostname;
            if (refHost !== targetHost) {
              // Trim cross-origin Referer to origin only
              headers['Referer'] = new URL(details.referrer).origin + '/';
            }
          } catch (_) {}
        }
        return callback({ requestHeaders: headers });
      } catch (_) {}
      callback({});
    });
  }

  _recordBlock(profileId, wcId, host, url, reason) {
    if (wcId) {
      let stat = this.tabStats.get(wcId);
      if (!stat) {
        stat = { count: 0, domains: {}, recent: [] };
        this.tabStats.set(wcId, stat);
      }
      stat.count++;
      stat.domains[host] = (stat.domains[host] || 0) + 1;
      stat.recent.unshift({ host, url: url.slice(0, 140), reason, ts: Date.now() });
      if (stat.recent.length > 40) stat.recent.length = 40;
    }

    const data = this.store.getProfileData(profileId);
    data.adblockCustom.totalBlocked = (data.adblockCustom.totalBlocked || 0) + 1;
    // Debounced persist every 10 blocks
    if (data.adblockCustom.totalBlocked % 10 === 0) {
      this.store.saveProfileKey(profileId, 'adblockCustom');
    }

    if (this.onStatsUpdate && wcId) {
      this.onStatsUpdate(wcId, this.getTabStats(wcId));
    }
  }

  resetTabStats(wcId) {
    this.tabStats.set(wcId, { count: 0, domains: {}, recent: [] });
  }

  deleteTabStats(wcId) {
    this.tabStats.delete(wcId);
  }

  getTabStats(wcId) {
    return this.tabStats.get(wcId) || { count: 0, domains: {}, recent: [] };
  }

  getShieldInfo(profileId, wcId, pageUrl) {
    const data = this.store.getProfileData(profileId);
    const custom = data.adblockCustom;
    let host = '';
    try {
      host = new URL(pageUrl || '').hostname.toLowerCase();
    } catch (_) {}
    const siteAllowed = host ? custom.allowlist.includes(host) : false;
    return {
      enabled: !!data.settings.adblockEnabled,
      trackerProtection: !!data.settings.trackerProtection,
      httpsUpgrade: !!data.settings.httpsUpgrade,
      antiFingerprint: !!data.settings.antiFingerprint,
      host,
      siteAllowed,
      tabStats: this.getTabStats(wcId),
      totalBlocked: custom.totalBlocked || 0,
      customRules: custom.customRules || [],
      allowlist: custom.allowlist || [],
      builtinRuleCount: BUILTIN_AD_DOMAINS.length + BUILTIN_URL_PATTERNS.length
    };
  }

  toggleSiteAllow(profileId, host) {
    if (!host) return false;
    const h = host.toLowerCase();
    const data = this.store.getProfileData(profileId);
    const list = data.adblockCustom.allowlist;
    const idx = list.indexOf(h);
    if (idx !== -1) list.splice(idx, 1);
    else list.push(h);
    this.store.saveProfileKey(profileId, 'adblockCustom');
    return idx === -1;
  }

  setCustomRules(profileId, rulesArray) {
    const data = this.store.getProfileData(profileId);
    data.adblockCustom.customRules = Array.isArray(rulesArray) ? rulesArray : [];
    this.store.saveProfileKey(profileId, 'adblockCustom');
    return data.adblockCustom.customRules;
  }
}

module.exports = { AdBlockEngine, BUILTIN_AD_DOMAINS };
