const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const AdmZip = require('adm-zip');

/**
 * JOVQO Chrome Extension Manager
 * Supports real Chromium MV2/MV3 extensions via Electron session.extensions.loadExtension:
 * - Unpacked extension directories
 * - .zip and .crx (CRX2 / CRX3 header stripping + unzip) Chrome extension packages
 * - Bundled sample Chrome MV3 extensions
 * - Enable / Disable / Reload / Remove per profile
 * - Action popup URL & icon data URL resolution
 */
class ExtensionManager {
  constructor(store, appRootDir) {
    this.store = store;
    this.appRootDir = appRootDir;
    this.loadedBySession = new WeakMap(); // session -> Map<extPath, ElectronExtension>
  }

  _getBundledDir() {
    // Works in both dev mode and packaged app (extraResources)
    const prodPath = path.join(process.resourcesPath || '', 'extensions');
    if (process.resourcesPath && fs.existsSync(prodPath)) {
      return prodPath;
    }
    return path.join(this.appRootDir, 'extensions');
  }

  _getProfileExtDir(profileId) {
    const dir = path.join(this.store.getProfileDir(profileId), 'extensions');
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    return dir;
  }

  _loadExtensionAPI(ses) {
    if (ses.extensions && typeof ses.extensions.loadExtension === 'function') {
      return {
        load: (p) => ses.extensions.loadExtension(p, { allowFileAccess: true }),
        remove: (id) => ses.extensions.removeExtension(id),
        getAll: () => ses.extensions.getAllExtensions()
      };
    }
    return {
      load: (p) => ses.loadExtension(p, { allowFileAccess: true }),
      remove: (id) => ses.removeExtension(id),
      getAll: () => ses.getAllExtensions()
    };
  }

  _readManifest(extDir) {
    const mfPath = path.join(extDir, 'manifest.json');
    if (!fs.existsSync(mfPath)) return null;
    try {
      return JSON.parse(fs.readFileSync(mfPath, 'utf8'));
    } catch (_) {
      return null;
    }
  }

  _resolveIconDataUrl(extDir, manifest) {
    if (!manifest) return '';
    const icons = manifest.icons || manifest.action?.default_icon || manifest.browser_action?.default_icon;
    let relPath = '';
    if (typeof icons === 'string') {
      relPath = icons;
    } else if (icons && typeof icons === 'object') {
      const sizes = ['128', '64', '48', '32', '16'];
      for (const s of sizes) {
        if (icons[s]) {
          relPath = icons[s];
          break;
        }
      }
      if (!relPath) relPath = Object.values(icons)[0] || '';
    }
    if (!relPath) return '';
    const full = path.join(extDir, relPath);
    if (!fs.existsSync(full)) return '';
    try {
      const ext = path.extname(full).toLowerCase();
      const mime = ext === '.svg' ? 'image/svg+xml' : ext === '.jpg' || ext === '.jpeg' ? 'image/jpeg' : 'image/png';
      const b64 = fs.readFileSync(full).toString('base64');
      return `data:${mime};base64,${b64}`;
    } catch (_) {
      return '';
    }
  }

  _resolvePopupPath(manifest) {
    if (!manifest) return '';
    return (
      manifest.action?.default_popup ||
      manifest.browser_action?.default_popup ||
      manifest.page_action?.default_popup ||
      ''
    );
  }

  _resolveOptionsPath(manifest) {
    if (!manifest) return '';
    return manifest.options_ui?.page || manifest.options_page || '';
  }

  _ensureBundledInstalled(profileId) {
    const data = this.store.getProfileData(profileId);
    const meta = data.extensionsMeta;
    if (meta.bundledSeeded) return;

    const bundledRoot = this._getBundledDir();
    if (fs.existsSync(bundledRoot)) {
      const entries = fs.readdirSync(bundledRoot, { withFileTypes: true });
      for (const entry of entries) {
        if (!entry.isDirectory()) continue;
        const srcDir = path.join(bundledRoot, entry.name);
        if (!fs.existsSync(path.join(srcDir, 'manifest.json'))) continue;
        const already = meta.installed.some(e => e.bundledKey === entry.name);
        if (!already) {
          const destDir = path.join(this._getProfileExtDir(profileId), entry.name);
          this._copyDirSync(srcDir, destDir);
          meta.installed.push({
            uid: 'ext_' + crypto.randomBytes(4).toString('hex'),
            bundledKey: entry.name,
            path: destDir,
            enabled: true,
            installedAt: Date.now()
          });
        }
      }
    }
    meta.bundledSeeded = true;
    this.store.saveProfileKey(profileId, 'extensionsMeta');
  }

  _copyDirSync(src, dest) {
    if (!fs.existsSync(dest)) fs.mkdirSync(dest, { recursive: true });
    for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
      const s = path.join(src, entry.name);
      const d = path.join(dest, entry.name);
      if (entry.isDirectory()) this._copyDirSync(s, d);
      else fs.copyFileSync(s, d);
    }
  }

  async initSessionExtensions(ses, profileId) {
    this._ensureBundledInstalled(profileId);
    const data = this.store.getProfileData(profileId);
    const api = this._loadExtensionAPI(ses);
    let map = this.loadedBySession.get(ses);
    if (!map) {
      map = new Map();
      this.loadedBySession.set(ses, map);
    }

    for (const item of data.extensionsMeta.installed) {
      if (!item.enabled) continue;
      if (!fs.existsSync(item.path)) continue;
      if (map.has(item.path)) continue;
      try {
        const ext = await api.load(item.path);
        item.chromeId = ext.id;
        map.set(item.path, ext);
      } catch (err) {
        console.error('[Extensions] Failed to load extension:', item.path, err.message);
        item.lastError = err.message;
      }
    }
    this.store.saveProfileKey(profileId, 'extensionsMeta');
    return this.list(ses, profileId);
  }

  list(ses, profileId) {
    const data = this.store.getProfileData(profileId);
    const map = this.loadedBySession.get(ses) || new Map();
    const results = [];

    for (const item of data.extensionsMeta.installed) {
      const manifest = this._readManifest(item.path);
      if (!manifest) continue;
      const loaded = map.get(item.path);
      const chromeId = loaded?.id || item.chromeId || '';
      const popupRel = this._resolvePopupPath(manifest);
      const optionsRel = this._resolveOptionsPath(manifest);

      results.push({
        uid: item.uid,
        chromeId,
        name: manifest.name || path.basename(item.path),
        version: manifest.version || '1.0.0',
        description: manifest.description || '',
        manifestVersion: manifest.manifest_version || 3,
        permissions: manifest.permissions || [],
        hostPermissions: manifest.host_permissions || [],
        path: item.path,
        enabled: !!item.enabled,
        loaded: !!loaded,
        iconUrl: this._resolveIconDataUrl(item.path, manifest),
        popupUrl: chromeId && popupRel ? `chrome-extension://${chromeId}/${popupRel.replace(/^\//, '')}` : '',
        optionsUrl: chromeId && optionsRel ? `chrome-extension://${chromeId}/${optionsRel.replace(/^\//, '')}` : '',
        bundled: !!item.bundledKey,
        lastError: item.lastError || ''
      });
    }
    return results;
  }

  async installUnpacked(ses, profileId, folderPath) {
    const { tm } = require('./i18n-main');
    const lang = this.store.getSettings(profileId).language || 'zh-CN';
    const manifest = this._readManifest(folderPath);
    if (!manifest) {
      throw new Error(tm(lang, 'errExtNoManifest'));
    }
    const data = this.store.getProfileData(profileId);
    let existing = data.extensionsMeta.installed.find(e => e.path === folderPath);
    if (!existing) {
      existing = {
        uid: 'ext_' + crypto.randomBytes(4).toString('hex'),
        path: folderPath,
        enabled: true,
        installedAt: Date.now()
      };
      data.extensionsMeta.installed.push(existing);
    } else {
      existing.enabled = true;
    }

    const api = this._loadExtensionAPI(ses);
    let map = this.loadedBySession.get(ses);
    if (!map) {
      map = new Map();
      this.loadedBySession.set(ses, map);
    }
    const ext = await api.load(folderPath);
    existing.chromeId = ext.id;
    existing.lastError = '';
    map.set(folderPath, ext);
    this.store.saveProfileKey(profileId, 'extensionsMeta');
    return this.list(ses, profileId);
  }

  /**
   * Supports .crx (CRX2 / CRX3) and .zip Chrome extensions
   */
  async installPackage(ses, profileId, filePath) {
    const { tm } = require('./i18n-main');
    const lang = this.store.getSettings(profileId).language || 'zh-CN';
    let buf = fs.readFileSync(filePath);
    // Strip CRX header if starts with "Cr24"
    if (buf.length > 16 && buf.slice(0, 4).toString('ascii') === 'Cr24') {
      const version = buf.readUInt32LE(4);
      if (version === 2) {
        const pubKeyLen = buf.readUInt32LE(8);
        const sigLen = buf.readUInt32LE(12);
        buf = buf.slice(16 + pubKeyLen + sigLen);
      } else if (version === 3) {
        const headerSize = buf.readUInt32LE(8);
        buf = buf.slice(12 + headerSize);
      }
    }
    // Locate ZIP magic PK\x03\x04 just in case
    const zipOffset = buf.indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
    if (zipOffset < 0) {
      throw new Error(tm(lang, 'errExtBadPkg'));
    }
    const zipBuf = zipOffset > 0 ? buf.slice(zipOffset) : buf;
    const zip = new AdmZip(zipBuf);
    const targetName = path.basename(filePath, path.extname(filePath)).replace(/[^a-zA-Z0-9_-]/g, '_') + '_' + Date.now();
    const destDir = path.join(this._getProfileExtDir(profileId), targetName);
    zip.extractAllTo(destDir, true);

    // Handle single nested root directory inside zip
    let finalDir = destDir;
    if (!fs.existsSync(path.join(destDir, 'manifest.json'))) {
      const sub = fs.readdirSync(destDir, { withFileTypes: true }).find(d => d.isDirectory());
      if (sub && fs.existsSync(path.join(destDir, sub.name, 'manifest.json'))) {
        finalDir = path.join(destDir, sub.name);
      }
    }
    return this.installUnpacked(ses, profileId, finalDir);
  }

  async toggleExtension(ses, profileId, uid, enabled) {
    const data = this.store.getProfileData(profileId);
    const item = data.extensionsMeta.installed.find(e => e.uid === uid);
    if (!item) return this.list(ses, profileId);

    const api = this._loadExtensionAPI(ses);
    let map = this.loadedBySession.get(ses);
    if (!map) {
      map = new Map();
      this.loadedBySession.set(ses, map);
    }

    item.enabled = !!enabled;
    if (item.enabled) {
      try {
        const ext = await api.load(item.path);
        item.chromeId = ext.id;
        item.lastError = '';
        map.set(item.path, ext);
      } catch (err) {
        item.lastError = err.message;
      }
    } else {
      const loaded = map.get(item.path);
      if (loaded) {
        try { api.remove(loaded.id); } catch (_) {}
        map.delete(item.path);
      } else if (item.chromeId) {
        try { api.remove(item.chromeId); } catch (_) {}
      }
    }
    this.store.saveProfileKey(profileId, 'extensionsMeta');
    return this.list(ses, profileId);
  }

  async reloadExtension(ses, profileId, uid) {
    await this.toggleExtension(ses, profileId, uid, false);
    return this.toggleExtension(ses, profileId, uid, true);
  }

  async removeExtension(ses, profileId, uid) {
    const data = this.store.getProfileData(profileId);
    const idx = data.extensionsMeta.installed.findIndex(e => e.uid === uid);
    if (idx === -1) return this.list(ses, profileId);
    const item = data.extensionsMeta.installed[idx];
    await this.toggleExtension(ses, profileId, uid, false);
    data.extensionsMeta.installed.splice(idx, 1);
    this.store.saveProfileKey(profileId, 'extensionsMeta');
    // Delete unpacked folder if inside profile extensions dir
    const profExtDir = this._getProfileExtDir(profileId);
    if (item.path && item.path.startsWith(profExtDir)) {
      try { fs.rmSync(item.path, { recursive: true, force: true }); } catch (_) {}
    }
    return this.list(ses, profileId);
  }
}

module.exports = { ExtensionManager };
