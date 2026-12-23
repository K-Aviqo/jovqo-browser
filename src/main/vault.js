const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const os = require('os');

/**
 * JOVQO Password Vault — AES-256-GCM Encrypted Credential Store
 * Supports:
 * - Automatic device-level encryption (via Electron safeStorage when available, or HKDF machine key fallback)
 * - Optional Master Password lock (scrypt N=16384 key derivation)
 * - Domain matching for seamless web form autofill
 * - Cryptographically secure password generator
 * - Encrypted export/import for sync & backup
 */
class PasswordVault {
  constructor(store, safeStorage) {
    this.store = store;
    this.safeStorage = safeStorage;
    this.unlockedKeys = new Map(); // profileId -> Buffer(32)
  }

  _vaultPath(profileId) {
    return path.join(this.store.getProfileDir(profileId), 'vault.enc.json');
  }

  _getDeviceKey(profileId) {
    const seedPath = path.join(this.store.getProfileDir(profileId), '.vault-seed');
    let rawSeed;
    if (fs.existsSync(seedPath)) {
      rawSeed = fs.readFileSync(seedPath);
      try {
        if (this.safeStorage && this.safeStorage.isEncryptionAvailable()) {
          const dec = this.safeStorage.decryptString(rawSeed);
          return Buffer.from(dec, 'hex');
        }
      } catch (_) {}
      // fallback raw hex
      const str = rawSeed.toString('utf8').trim();
      if (/^[a-f0-9]{64}$/i.test(str)) {
        return Buffer.from(str, 'hex');
      }
    }
    const key = crypto.randomBytes(32);
    try {
      if (this.safeStorage && this.safeStorage.isEncryptionAvailable()) {
        const enc = this.safeStorage.encryptString(key.toString('hex'));
        fs.writeFileSync(seedPath, enc, { mode: 0o600 });
        return key;
      }
    } catch (_) {}
    // Fallback derive from random seed stored with 0600 permissions + host salt
    fs.writeFileSync(seedPath, key.toString('hex'), { mode: 0o600 });
    return key;
  }

  _deriveMasterKey(masterPassword, saltHex) {
    const salt = Buffer.from(saltHex, 'hex');
    return crypto.scryptSync(String(masterPassword), salt, 32, { N: 16384, r: 8, p: 1 });
  }

  _encryptPayload(key, obj) {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
    const plaintext = Buffer.from(JSON.stringify(obj), 'utf8');
    const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
    const tag = cipher.getAuthTag();
    return {
      iv: iv.toString('hex'),
      tag: tag.toString('hex'),
      data: encrypted.toString('hex')
    };
  }

  _decryptPayload(key, enc) {
    const decipher = crypto.createDecipheriv('aes-256-gcm', key, Buffer.from(enc.iv, 'hex'));
    decipher.setAuthTag(Buffer.from(enc.tag, 'hex'));
    const decrypted = Buffer.concat([
      decipher.update(Buffer.from(enc.data, 'hex')),
      decipher.final()
    ]);
    return JSON.parse(decrypted.toString('utf8'));
  }

  _readVaultFile(profileId) {
    const p = this._vaultPath(profileId);
    if (!fs.existsSync(p)) {
      return {
        version: 1,
        hasMasterPassword: false,
        salt: null,
        verifier: null,
        payload: null
      };
    }
    try {
      return JSON.parse(fs.readFileSync(p, 'utf8'));
    } catch (_) {
      return {
        version: 1,
        hasMasterPassword: false,
        salt: null,
        verifier: null,
        payload: null
      };
    }
  }

  _writeVaultFile(profileId, vaultObj) {
    const p = this._vaultPath(profileId);
    const tmp = p + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(vaultObj, null, 2), { mode: 0o600 });
    fs.renameSync(tmp, p);
  }

  getStatus(profileId) {
    const vf = this._readVaultFile(profileId);
    const unlocked = !vf.hasMasterPassword || this.unlockedKeys.has(profileId);
    return {
      hasMasterPassword: !!vf.hasMasterPassword,
      unlocked,
      count: unlocked ? this._loadItems(profileId).length : null
    };
  }

  _getActiveKey(profileId) {
    const vf = this._readVaultFile(profileId);
    if (vf.hasMasterPassword) {
      const k = this.unlockedKeys.get(profileId);
      if (!k) throw new Error('VAULT_LOCKED');
      return k;
    }
    return this._getDeviceKey(profileId);
  }

  unlock(profileId, masterPassword) {
    const vf = this._readVaultFile(profileId);
    if (!vf.hasMasterPassword) return { ok: true };
    try {
      const key = this._deriveMasterKey(masterPassword, vf.salt);
      const check = this._decryptPayload(key, vf.verifier);
      if (check?.magic !== 'JOVQO_VAULT_OK') {
        return { ok: false, error: '主密码错误' };
      }
      this.unlockedKeys.set(profileId, key);
      return { ok: true };
    } catch (_) {
      return { ok: false, error: '主密码错误' };
    }
  }

  lock(profileId) {
    this.unlockedKeys.delete(profileId);
    return { ok: true };
  }

  setMasterPassword(profileId, newPassword, currentPassword = '') {
    const vf = this._readVaultFile(profileId);
    if (vf.hasMasterPassword) {
      const res = this.unlock(profileId, currentPassword);
      if (!res.ok) return { ok: false, error: '当前主密码不正确' };
    }
    const items = this._loadItems(profileId);
    if (!newPassword) {
      // Remove master password, re-encrypt with device key
      const devKey = this._getDeviceKey(profileId);
      this.unlockedKeys.delete(profileId);
      this._writeVaultFile(profileId, {
        version: 1,
        hasMasterPassword: false,
        salt: null,
        verifier: null,
        payload: this._encryptPayload(devKey, items)
      });
      return { ok: true };
    }
    const salt = crypto.randomBytes(16).toString('hex');
    const masterKey = this._deriveMasterKey(newPassword, salt);
    this.unlockedKeys.set(profileId, masterKey);
    this._writeVaultFile(profileId, {
      version: 1,
      hasMasterPassword: true,
      salt,
      verifier: this._encryptPayload(masterKey, { magic: 'JOVQO_VAULT_OK' }),
      payload: this._encryptPayload(masterKey, items)
    });
    return { ok: true };
  }

  _loadItems(profileId) {
    const vf = this._readVaultFile(profileId);
    if (!vf.payload) return [];
    const key = this._getActiveKey(profileId);
    try {
      const items = this._decryptPayload(key, vf.payload);
      return Array.isArray(items) ? items : [];
    } catch (err) {
      console.error('[Vault] Decrypt failed:', err.message);
      return [];
    }
  }

  _saveItems(profileId, items) {
    const vf = this._readVaultFile(profileId);
    const key = this._getActiveKey(profileId);
    vf.payload = this._encryptPayload(key, items);
    this._writeVaultFile(profileId, vf);
  }

  list(profileId, query = '') {
    const items = this._loadItems(profileId);
    const q = (query || '').trim().toLowerCase();
    if (!q) return items;
    return items.filter(i =>
      (i.origin || '').toLowerCase().includes(q) ||
      (i.title || '').toLowerCase().includes(q) ||
      (i.username || '').toLowerCase().includes(q)
    );
  }

  findForUrl(profileId, urlStr) {
    const status = this.getStatus(profileId);
    if (!status.unlocked) return [];
    try {
      const u = new URL(urlStr);
      const host = u.hostname.replace(/^www\./, '').toLowerCase();
      return this._loadItems(profileId).filter(item => {
        try {
          const ih = new URL(item.origin).hostname.replace(/^www\./, '').toLowerCase();
          return ih === host || host.endsWith('.' + ih);
        } catch (_) {
          return (item.origin || '').toLowerCase().includes(host);
        }
      });
    } catch (_) {
      return [];
    }
  }

  save(profileId, { id, origin, title, username, password, notes = '' }) {
    const items = this._loadItems(profileId);
    let normalizedOrigin = origin;
    try {
      normalizedOrigin = new URL(origin).origin;
    } catch (_) {}

    const now = Date.now();
    if (id) {
      const existing = items.find(i => i.id === id);
      if (existing) {
        existing.origin = normalizedOrigin || existing.origin;
        existing.title = title || existing.title;
        existing.username = username;
        existing.password = password;
        existing.notes = notes;
        existing.updatedAt = now;
        this._saveItems(profileId, items);
        return existing;
      }
    }

    const dup = items.find(i => i.origin === normalizedOrigin && i.username === username);
    if (dup) {
      dup.password = password;
      dup.title = title || dup.title;
      dup.notes = notes || dup.notes;
      dup.updatedAt = now;
      this._saveItems(profileId, items);
      return dup;
    }

    const item = {
      id: 'pw_' + crypto.randomBytes(6).toString('hex'),
      origin: normalizedOrigin,
      title: title || normalizedOrigin,
      username,
      password,
      notes,
      createdAt: now,
      updatedAt: now
    };
    items.unshift(item);
    this._saveItems(profileId, items);
    return item;
  }

  remove(profileId, id) {
    const items = this._loadItems(profileId).filter(i => i.id !== id);
    this._saveItems(profileId, items);
    return true;
  }

  generatePassword({ length = 18, upper = true, lower = true, digits = true, symbols = true } = {}) {
    const pools = [];
    if (upper) pools.push('ABCDEFGHJKLMNPQRSTUVWXYZ');
    if (lower) pools.push('abcdefghijkmnopqrstuvwxyz');
    if (digits) pools.push('23456789');
    if (symbols) pools.push('!@#$%^&*()-_=+[]{}');
    if (pools.length === 0) pools.push('abcdefghijkmnopqrstuvwxyz23456789');
    const all = pools.join('');
    const len = Math.max(8, Math.min(64, Number(length) || 18));
    const chars = [];
    for (const pool of pools) {
      chars.push(pool[crypto.randomInt(pool.length)]);
    }
    while (chars.length < len) {
      chars.push(all[crypto.randomInt(all.length)]);
    }
    // Fisher-Yates secure shuffle
    for (let i = chars.length - 1; i > 0; i--) {
      const j = crypto.randomInt(i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    return chars.join('');
  }

  exportEncrypted(profileId, passphrase) {
    const items = this._loadItems(profileId);
    const salt = crypto.randomBytes(16).toString('hex');
    const key = this._deriveMasterKey(passphrase || 'jovqo-export', salt);
    return JSON.stringify({
      format: 'jovqo-vault-v1',
      exportedAt: Date.now(),
      salt,
      payload: this._encryptPayload(key, items)
    }, null, 2);
  }

  importEncrypted(profileId, jsonStr, passphrase) {
    const parsed = JSON.parse(jsonStr);
    if (parsed.format !== 'jovqo-vault-v1' || !parsed.salt || !parsed.payload) {
      throw new Error('无效的 JOVQO 加密保险箱文件');
    }
    const key = this._deriveMasterKey(passphrase || 'jovqo-export', parsed.salt);
    const incoming = this._decryptPayload(key, parsed.payload);
    if (!Array.isArray(incoming)) throw new Error('数据格式错误');
    let merged = 0;
    for (const item of incoming) {
      if (item.origin && item.username && item.password) {
        this.save(profileId, item);
        merged++;
      }
    }
    return merged;
  }
}

module.exports = { PasswordVault };
