const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const https = require('https');
const http = require('http');

/**
 * JOVQO Sync Engine — End-to-End Encrypted Multi-Device / Multi-Profile Sync
 * Supported backends:
 * 1. Local Folder Sync (e.g. OneDrive / iCloud / Dropbox / Syncthing / LAN folder)
 * 2. WebDAV Server (Nextcloud / Jianguoyun 坚果云 / Alist / custom WebDAV)
 * 3. Manual Encrypted Snapshot Export / Import (.jovqo-sync)
 *
 * All sync payloads are encrypted with AES-256-GCM + scrypt when passphrase is set.
 * Merging uses smart bidirectional timestamp / deduplication conflict resolution.
 */
class SyncEngine {
  constructor(store, vault) {
    this.store = store;
    this.vault = vault;
  }

  _deriveKey(passphrase, saltHex) {
    return crypto.scryptSync(String(passphrase || 'jovqo-sync-default'), Buffer.from(saltHex, 'hex'), 32, {
      N: 16384,
      r: 8,
      p: 1
    });
  }

  _packSnapshot(profileId, syncConfig) {
    const data = this.store.getProfileData(profileId);
    const bundle = {
      format: 'jovqo-sync-v1',
      author: 'JOVQO',
      profileId,
      exportedAt: Date.now(),
      bookmarks: syncConfig.syncBookmarks !== false ? data.bookmarks : undefined,
      history: syncConfig.syncHistory !== false ? data.history.slice(0, 1000) : undefined,
      searchEngines: data.searchEngines,
      notes: data.notes,
      readingList: data.readingList,
      adblockCustom: data.adblockCustom,
      settings: syncConfig.syncSettings !== false ? {
        theme: data.settings.theme,
        glassBlur: data.settings.glassBlur,
        glassOpacity: data.settings.glassOpacity,
        accentColor: data.settings.accentColor,
        tabLayout: data.settings.tabLayout,
        showBookmarksBar: data.settings.showBookmarksBar,
        defaultSearchEngine: data.settings.defaultSearchEngine,
        adblockEnabled: data.settings.adblockEnabled,
        trackerProtection: data.settings.trackerProtection,
        mouseGesturesEnabled: data.settings.mouseGesturesEnabled,
        gestures: data.settings.gestures,
        shortcuts: data.settings.shortcuts,
        speedDials: data.settings.speedDials
      } : undefined,
      passwords: undefined
    };

    if (syncConfig.syncPasswords !== false && this.vault.getStatus(profileId).unlocked) {
      bundle.passwords = this.vault.list(profileId);
    }

    const pass = (syncConfig.syncPassphrase || '').trim();
    if (pass) {
      const salt = crypto.randomBytes(16).toString('hex');
      const key = this._deriveKey(pass, salt);
      const iv = crypto.randomBytes(12);
      const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
      const plaintext = Buffer.from(JSON.stringify(bundle), 'utf8');
      const enc = Buffer.concat([cipher.update(plaintext), cipher.final()]);
      const tag = cipher.getAuthTag();
      return JSON.stringify({
        format: 'jovqo-sync-e2ee-v1',
        encrypted: true,
        exportedAt: bundle.exportedAt,
        salt,
        iv: iv.toString('hex'),
        tag: tag.toString('hex'),
        data: enc.toString('hex')
      }, null, 2);
    }
    return JSON.stringify(bundle, null, 2);
  }

  _unpackSnapshot(rawText, passphrase) {
    const parsed = JSON.parse(rawText);
    if (parsed.format === 'jovqo-sync-e2ee-v1' && parsed.encrypted) {
      const pass = (passphrase || '').trim();
      if (!pass) throw new Error('该同步文件已端到端加密，请输入同步加密口令');
      const key = this._deriveKey(pass, parsed.salt);
      const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(parsed.iv, 'hex'));
      decipher.setAuthTag(Buffer.from(parsed.tag, 'hex'));
      const dec = Buffer.concat([
        decipher.update(Buffer.from(parsed.data, 'hex')),
        decipher.final()
      ]);
      return JSON.parse(dec.toString('utf8'));
    }
    if (parsed.format === 'jovqo-sync-v1') return parsed;
    throw new Error('无效的 JOVQO 同步数据包');
  }

  _mergeBundle(profileId, incoming, syncConfig) {
    const data = this.store.getProfileData(profileId);
    const stats = { bookmarks: 0, history: 0, passwords: 0, notes: 0 };

    if (syncConfig.syncBookmarks !== false && Array.isArray(incoming.bookmarks)) {
      const map = new Map(data.bookmarks.map(b => [b.url, b]));
      for (const b of incoming.bookmarks) {
        const cur = map.get(b.url);
        if (!cur || (b.updatedAt || b.createdAt || 0) > (cur.updatedAt || cur.createdAt || 0)) {
          map.set(b.url, b);
          stats.bookmarks++;
        }
      }
      data.bookmarks = Array.from(map.values()).sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      this.store.saveProfileKey(profileId, 'bookmarks');
    }

    if (syncConfig.syncHistory !== false && Array.isArray(incoming.history)) {
      const map = new Map(data.history.map(h => [h.url, h]));
      for (const h of incoming.history) {
        const cur = map.get(h.url);
        if (!cur || (h.visitedAt || 0) > (cur.visitedAt || 0)) {
          map.set(h.url, h);
          stats.history++;
        }
      }
      data.history = Array.from(map.values())
        .sort((a, b) => (b.visitedAt || 0) - (a.visitedAt || 0))
        .slice(0, 5000);
      this.store.saveProfileKey(profileId, 'history');
    }

    if (Array.isArray(incoming.notes)) {
      const map = new Map(data.notes.map(n => [n.id, n]));
      for (const n of incoming.notes) {
        const cur = map.get(n.id);
        if (!cur || (n.updatedAt || 0) > (cur.updatedAt || 0)) {
          map.set(n.id, n);
          stats.notes++;
        }
      }
      data.notes = Array.from(map.values()).sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      this.store.saveProfileKey(profileId, 'notes');
    }

    if (syncConfig.syncPasswords !== false && Array.isArray(incoming.passwords) && this.vault.getStatus(profileId).unlocked) {
      for (const pw of incoming.passwords) {
        if (pw.origin && pw.username && pw.password) {
          this.vault.save(profileId, pw);
          stats.passwords++;
        }
      }
    }

    if (syncConfig.syncSettings !== false && incoming.settings && typeof incoming.settings === 'object') {
      this.store.updateSettings(profileId, incoming.settings);
    }

    return stats;
  }

  _httpReq(urlStr, method, headers = {}, body = null) {
    return new Promise((resolve, reject) => {
      const u = new URL(urlStr);
      const lib = u.protocol === 'https:' ? https : http;
      const req = lib.request(
        {
          hostname: u.hostname,
          port: u.port || (u.protocol === 'https:' ? 443 : 80),
          path: u.pathname + u.search,
          method,
          headers: {
            'User-Agent': 'JOVQO/1.0 (Author: JOVQO)',
            ...headers
          },
          timeout: 15000
        },
        (res) => {
          const chunks = [];
          res.on('data', c => chunks.push(c));
          res.on('end', () => resolve({ status: res.statusCode, body: Buffer.concat(chunks).toString('utf8') }));
        }
      );
      req.on('error', reject);
      req.on('timeout', () => {
        req.destroy();
        reject(new Error('同步网络超时'));
      });
      if (body) req.write(body);
      req.end();
    });
  }

  async syncNow(profileId) {
    const settings = this.store.getSettings(profileId);
    const cfg = settings.syncConfig || {};
    const mode = cfg.mode || 'local-folder';
    let mergedStats = { bookmarks: 0, history: 0, passwords: 0, notes: 0 };

    try {
      if (mode === 'local-folder') {
        const folder = (cfg.localFolder || '').trim() || path.join(this.store.rootDir, 'sync-cloud');
        if (!fs.existsSync(folder)) fs.mkdirSync(folder, { recursive: true });
        const syncFile = path.join(folder, 'jovqo-sync-bundle.json');

        // Pull and merge first if remote file exists
        if (fs.existsSync(syncFile)) {
          const raw = fs.readFileSync(syncFile, 'utf8');
          const remote = this._unpackSnapshot(raw, cfg.syncPassphrase);
          mergedStats = this._mergeBundle(profileId, remote, cfg);
        }
        // Push merged state back
        const packed = this._packSnapshot(profileId, cfg);
        fs.writeFileSync(syncFile, packed, 'utf8');
      } else if (mode === 'webdav') {
        if (!cfg.enabled) throw new Error('云端网络同步默认已关闭，请在「设置 → 端到端加密同步」中手动开启');
        const base = (cfg.webdavUrl || '').trim().replace(/\/+$/, '');
        if (!base) throw new Error('请先填写 WebDAV 服务器地址');
        const targetUrl = `${base}/jovqo-sync-bundle.json`;
        const auth = cfg.webdavUser
          ? { Authorization: 'Basic ' + Buffer.from(`${cfg.webdavUser}:${cfg.webdavPass || ''}`).toString('base64') }
          : {};

        const getRes = await this._httpReq(targetUrl, 'GET', auth);
        if (getRes.status >= 200 && getRes.status < 300 && getRes.body.trim()) {
          const remote = this._unpackSnapshot(getRes.body, cfg.syncPassphrase);
          mergedStats = this._mergeBundle(profileId, remote, cfg);
        }
        const packed = this._packSnapshot(profileId, cfg);
        const putRes = await this._httpReq(targetUrl, 'PUT', { ...auth, 'Content-Type': 'application/json' }, packed);
        if (putRes.status < 200 || putRes.status >= 300) {
          throw new Error(`WebDAV 上传失败 (HTTP ${putRes.status})`);
        }
      }

      const now = Date.now();
      this.store.updateSettings(profileId, {
        syncConfig: {
          ...cfg,
          lastSyncAt: now,
          lastSyncStatus: `同步成功 (${new Date(now).toLocaleTimeString()})`
        }
      });
      return { ok: true, mergedStats, lastSyncAt: now };
    } catch (err) {
      this.store.updateSettings(profileId, {
        syncConfig: {
          ...cfg,
          lastSyncStatus: `同步失败: ${err.message}`
        }
      });
      return { ok: false, error: err.message };
    }
  }

  exportToFile(profileId, filePath, passphrase) {
    const cfg = { ...this.store.getSettings(profileId).syncConfig, syncPassphrase: passphrase || '' };
    const content = this._packSnapshot(profileId, cfg);
    fs.writeFileSync(filePath, content, 'utf8');
    return { ok: true, filePath };
  }

  importFromFile(profileId, filePath, passphrase) {
    const raw = fs.readFileSync(filePath, 'utf8');
    const cfg = { ...this.store.getSettings(profileId).syncConfig, syncPassphrase: passphrase || '' };
    const remote = this._unpackSnapshot(raw, passphrase);
    const mergedStats = this._mergeBundle(profileId, remote, cfg);
    return { ok: true, mergedStats };
  }
}

module.exports = { SyncEngine };
