const https = require('https');
const http = require('http');

/**
 * JOVQO Translator — Multi-Provider Translation Service
 * Providers:
 * 1. Google Translate public GTX endpoint (fast, zero-config)
 * 2. MyMemory public API fallback
 * 3. Custom OpenAI-compatible / DeepL / LibreTranslate API configured in Settings
 * Includes an in-memory LRU cache to accelerate full-page translation.
 */
class TranslatorService {
  constructor(store) {
    this.store = store;
    this.cache = new Map();
    this.maxCache = 2000;
  }

  _cacheKey(provider, targetLang, text) {
    return `${provider}|${targetLang}|${text}`;
  }

  _putCache(key, val) {
    if (this.cache.size >= this.maxCache) {
      const firstKey = this.cache.keys().next().value;
      this.cache.delete(firstKey);
    }
    this.cache.set(key, val);
  }

  _httpRequest(urlStr, options = {}, body = null) {
    return new Promise((resolve, reject) => {
      const u = new URL(urlStr);
      const lib = u.protocol === 'https:' ? https : http;
      const req = lib.request(
        {
          hostname: u.hostname,
          port: u.port || (u.protocol === 'https:' ? 443 : 80),
          path: u.pathname + u.search,
          method: options.method || 'GET',
          headers: {
            'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36',
            ...(options.headers || {})
          },
          timeout: options.timeout || 10000
        },
        (res) => {
          const chunks = [];
          res.on('data', (c) => chunks.push(c));
          res.on('end', () => {
            const raw = Buffer.concat(chunks).toString('utf8');
            if (res.statusCode >= 200 && res.statusCode < 300) {
              resolve(raw);
            } else {
              reject(new Error(`HTTP ${res.statusCode}: ${raw.slice(0, 160)}`));
            }
          });
        }
      );
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('翻译请求超时'));
      });
      if (body) req.write(body);
      req.end();
    });
  }

  async _translateGoogle(text, targetLang) {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=auto&tl=${encodeURIComponent(targetLang)}&dt=t&q=${encodeURIComponent(text)}`;
    const raw = await this._httpRequest(url);
    const data = JSON.parse(raw);
    if (Array.isArray(data) && Array.isArray(data[0])) {
      const translated = data[0].map(seg => (Array.isArray(seg) ? seg[0] : '')).join('');
      const detectedLang = data[2] || 'auto';
      return { translated, detectedLang };
    }
    throw new Error('Google Translate 响应格式异常');
  }

  async _translateMyMemory(text, targetLang) {
    const langMap = { 'zh-CN': 'zh-CN', 'zh-TW': 'zh-TW', en: 'en', ja: 'ja', ko: 'ko', fr: 'fr', de: 'de', es: 'es' };
    const tl = langMap[targetLang] || targetLang;
    const sl = /[\u4e00-\u9fff]/.test(text) ? 'zh-CN' : 'en';
    if (sl === tl) return { translated: text, detectedLang: sl };
    const url = `https://api.mymemory.translated.net/get?q=${encodeURIComponent(text.slice(0, 500))}&langpair=${encodeURIComponent(sl)}|${encodeURIComponent(tl)}`;
    const raw = await this._httpRequest(url);
    const data = JSON.parse(raw);
    const translated = data?.responseData?.translatedText || text;
    return { translated, detectedLang: sl };
  }

  async _translateCustom(text, targetLang, settings) {
    const apiUrl = (settings.translateCustomUrl || '').trim();
    const apiKey = (settings.translateCustomKey || '').trim();
    const model = (settings.translateCustomModel || 'gpt-4o-mini').trim();
    if (!apiUrl) throw new Error('未配置自定义翻译 API 地址');

    // OpenAI-compatible chat completions endpoint
    const payload = JSON.stringify({
      model,
      temperature: 0.2,
      messages: [
        {
          role: 'system',
          content: `You are a precise translator. Translate the user text directly into ${targetLang}. Return ONLY the translated text with no extra commentary.`
        },
        { role: 'user', content: text }
      ]
    });
    const raw = await this._httpRequest(
      apiUrl,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {})
        },
        timeout: 20000
      },
      payload
    );
    const data = JSON.parse(raw);
    const translated = data?.choices?.[0]?.message?.content?.trim() || data?.translatedText || text;
    return { translated, detectedLang: 'auto' };
  }

  async translateOne(profileId, text, targetLangOverride) {
    const clean = String(text || '').trim();
    if (!clean) return { translated: '', detectedLang: 'auto', provider: 'none' };

    const settings = this.store.getSettings(profileId);
    if (!settings.translateEnabled) {
      return {
        translated: clean,
        detectedLang: 'auto',
        provider: 'disabled',
        disabled: true,
        error: '外部翻译服务默认关闭，请在「设置 → 网页翻译配置」中手动开启'
      };
    }

    const provider = settings.translateProvider || 'google';
    const targetLang = targetLangOverride || settings.translateTargetLang || 'zh-CN';
    const key = this._cacheKey(provider, targetLang, clean);
    if (this.cache.has(key)) {
      return { ...this.cache.get(key), cached: true };
    }

    let result;
    try {
      if (provider === 'custom' && settings.translateCustomUrl) {
        result = await this._translateCustom(clean, targetLang, settings);
      } else if (provider === 'mymemory') {
        result = await this._translateMyMemory(clean, targetLang);
      } else {
        try {
          result = await this._translateGoogle(clean, targetLang);
        } catch (_) {
          result = await this._translateMyMemory(clean, targetLang);
        }
      }
      result.provider = provider;
      this._putCache(key, result);
      return result;
    } catch (err) {
      return {
        translated: clean,
        detectedLang: 'auto',
        error: err.message
      };
    }
  }

  async translateBatch(profileId, texts = [], targetLangOverride) {
    if (!Array.isArray(texts) || texts.length === 0) return [];
    const settings = this.store.getSettings(profileId);
    if (!settings.translateEnabled) {
      return [];
    }
    const targetLang = targetLangOverride || settings.translateTargetLang || 'zh-CN';
    const provider = settings.translateProvider || 'google';

    // Check cache first, pack uncached segments together with unique delimiter for speed
    const results = new Array(texts.length);
    const uncachedIndices = [];
    for (let i = 0; i < texts.length; i++) {
      const t = String(texts[i] || '').trim();
      const key = this._cacheKey(provider, targetLang, t);
      if (!t) {
        results[i] = '';
      } else if (this.cache.has(key)) {
        results[i] = this.cache.get(key).translated;
      } else {
        uncachedIndices.push(i);
      }
    }

    // Batch in chunks up to 1200 chars
    const SEP = '\n[[JOVQO_SEG]]\n';
    let cursor = 0;
    while (cursor < uncachedIndices.length) {
      const chunk = [];
      let totalLen = 0;
      while (cursor < uncachedIndices.length && chunk.length < 15 && totalLen < 1200) {
        const idx = uncachedIndices[cursor];
        const t = String(texts[idx]).trim();
        chunk.push({ idx, text: t });
        totalLen += t.length + SEP.length;
        cursor++;
      }

      if (chunk.length === 1) {
        const r = await this.translateOne(profileId, chunk[0].text, targetLang);
        results[chunk[0].idx] = r.translated;
      } else {
        const joined = chunk.map(c => c.text).join(SEP);
        const r = await this.translateOne(profileId, joined, targetLang);
        const parts = r.translated.split(/\s*\[\[JOVQO_SEG\]\]\s*/);
        if (parts.length === chunk.length) {
          for (let j = 0; j < chunk.length; j++) {
            const tr = parts[j].trim();
            results[chunk[j].idx] = tr;
            this._putCache(this._cacheKey(provider, targetLang, chunk[j].text), {
              translated: tr,
              detectedLang: r.detectedLang || 'auto',
              provider
            });
          }
        } else {
          // Fallback individually if delimiter got mangled
          for (const c of chunk) {
            const one = await this.translateOne(profileId, c.text, targetLang);
            results[c.idx] = one.translated;
          }
        }
      }
    }
    return results;
  }
}

module.exports = { TranslatorService };
