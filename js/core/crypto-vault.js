/**
 * CarboxMol Scientific Society (CMSS) — Zero-Plaintext Cryptographic Auth & Admin Vault Engine
 *
 * Security Architecture (v5.0.0):
 *  1. Salted SHA-256 authentication verification (`authSalt` + `authHash`) for all Members,
 *     Teachers, Coordinators, and Chairs — ZERO plaintext passwords in js/data.js,
 *     data/members_registry.json, localStorage, or public network payloads.
 *  2. Hybrid Public-Key / Symmetric Admin Credential Vault:
 *     - Static encrypted vault (`data/admin_vault.enc.json`) encrypted with AES-256-GCM
 *       using PBKDF2-HMAC-SHA256 (210,000 iterations) from the Admin Vault Master Key.
 *     - Contains an RSA-OAEP-2048 Private Key (JWK) + decrypted credential records for all
 *       members, teachers, coordinators, and chairs.
 *     - The matching RSA-OAEP-2048 Public Key (JWK) allows new student/teacher registrations
 *       to encrypt their passwords directly to the Admin Vault even when Admin is offline.
 *  3. Unlocked key material and decrypted credentials live STRICTLY in RAM (never written
 *     to localStorage/sessionStorage in plaintext) and are wiped immediately on Admin lock/logout.
 */
(function (global) {
  'use strict';

  const AUTH_PEPPER = 'CMSS_AUTH_V2_SALTSHA256_2026';
  const LOGIN_PEPPER = 'CMSS_LOGIN_V2_2026';
  const VAULT_PBKDF2_ITERATIONS = 210000;
  const VAULT_LOCAL_OVERRIDE_KEY = 'cmss_admin_encrypted_vault_override_v1';

  // Pure-JS RFC 6234 SHA-256 fallback (guarantees login works even on non-HTTPS local file:// tests)
  function _sha256FallbackHex(asciiStr) {
    const utf8 = unescape(encodeURIComponent(String(asciiStr || '')));
    const maxWord = Math.pow(2, 32);
    const words = [];
    const bitLen = utf8.length * 8;
    const hash = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const k = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    const rrot = (v, n) => (v >>> n) | (v << (32 - n));
    const padded = utf8 + '\x80';
    let l = padded.length;
    while (l % 64 !== 56) l++;
    for (let i = 0; i < padded.length; i++) {
      words[i >> 2] = (words[i >> 2] || 0) | (padded.charCodeAt(i) << ((3 - (i % 4)) * 8));
    }
    words[l >> 2] = (bitLen / maxWord) | 0;
    words[(l >> 2) + 1] = bitLen | 0;
    const w = new Array(64);
    for (let j = 0; j < words.length; j += 16) {
      let a = hash[0], b = hash[1], c = hash[2], d = hash[3];
      let e = hash[4], f = hash[5], g = hash[6], h = hash[7];
      for (let i = 0; i < 64; i++) {
        if (i < 16) {
          w[i] = words[j + i] | 0;
        } else {
          const s0 = rrot(w[i - 15], 7) ^ rrot(w[i - 15], 18) ^ (w[i - 15] >>> 3);
          const s1 = rrot(w[i - 2], 17) ^ rrot(w[i - 2], 19) ^ (w[i - 2] >>> 10);
          w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
        }
        const S1 = rrot(e, 6) ^ rrot(e, 11) ^ rrot(e, 25);
        const ch = (e & f) ^ ((~e) & g);
        const t1 = (h + S1 + ch + k[i] + w[i]) | 0;
        const S0 = rrot(a, 2) ^ rrot(a, 13) ^ rrot(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0;
        d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      hash[0] = (hash[0] + a) | 0; hash[1] = (hash[1] + b) | 0;
      hash[2] = (hash[2] + c) | 0; hash[3] = (hash[3] + d) | 0;
      hash[4] = (hash[4] + e) | 0; hash[5] = (hash[5] + f) | 0;
      hash[6] = (hash[6] + g) | 0; hash[7] = (hash[7] + h) | 0;
    }
    return hash.map(v => (v >>> 0).toString(16).padStart(8, '0')).join('');
  }

  function _b64ToBytes(b64) {
    const bin = atob(String(b64 || ''));
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytes;
  }

  function _bytesToB64(bytes) {
    let bin = '';
    const arr = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i++) bin += String.fromCharCode(arr[i]);
    return btoa(bin);
  }

  function _randomHex(byteLen = 16) {
    const arr = new Uint8Array(byteLen);
    if (global.crypto && typeof global.crypto.getRandomValues === 'function') {
      global.crypto.getRandomValues(arr);
    } else {
      for (let i = 0; i < byteLen; i++) arr[i] = Math.floor(Math.random() * 256);
    }
    return Array.from(arr).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  async function sha256Hex(text) {
    const str = String(text || '');
    if (global.crypto && global.crypto.subtle && typeof global.crypto.subtle.digest === 'function') {
      const buf = await global.crypto.subtle.digest('SHA-256', new TextEncoder().encode(str));
      return Array.from(new Uint8Array(buf)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    return _sha256FallbackHex(str);
  }

  async function hashPasswordWithSalt(password, salt) {
    const cleanPass = String(password || '').trim();
    const s = String(salt || _randomHex(16));
    const digest = await sha256Hex(`${s}::${AUTH_PEPPER}::${cleanPass}`);
    return { authSalt: s, authHash: digest };
  }

  async function hashLoginIdentifier(identifier) {
    const clean = String(identifier || '').toLowerCase().replace(/^@/, '').trim();
    if (!clean) return '';
    return sha256Hex(`${LOGIN_PEPPER}::${clean}`);
  }

  /**
   * Constant-time string compare to mitigate timing side-channels.
   */
  function _safeEqual(a, b) {
    const sa = String(a || '');
    const sb = String(b || '');
    if (!sa || !sb || sa.length !== sb.length) return false;
    let diff = 0;
    for (let i = 0; i < sa.length; i++) {
      diff |= sa.charCodeAt(i) ^ sb.charCodeAt(i);
    }
    return diff === 0;
  }

  /**
   * Verifies a candidate password against a member/teacher/chair record.
   * Supports salted SHA-256 (`authSalt` + `authHash`) as primary path and
   * gracefully falls back to legacy plaintext ONLY if an unmigrated local record exists.
   */
  async function verifyRecordPassword(candidatePassword, record) {
    if (!record || !candidatePassword) return false;
    const clean = String(candidatePassword).trim();
    if (!clean) return false;
    if (record.authSalt && record.authHash) {
      const { authHash } = await hashPasswordWithSalt(clean, record.authSalt);
      return _safeEqual(authHash, record.authHash);
    }
    if (record.password && String(record.password).trim().length > 0 && String(record.password) !== '[ENCRYPTED]') {
      return _safeEqual(String(record.password).trim(), clean);
    }
    return false;
  }

  async function _deriveAesKey(passphrase, saltBytes, iterations = VAULT_PBKDF2_ITERATIONS) {
    const subtle = global.crypto && global.crypto.subtle;
    if (!subtle) throw new Error('Web Crypto API (HTTPS) tələb olunur.');
    const baseKey = await subtle.importKey(
      'raw',
      new TextEncoder().encode(String(passphrase || '')),
      'PBKDF2',
      false,
      ['deriveKey']
    );
    return subtle.deriveKey(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations: Number(iterations) || VAULT_PBKDF2_ITERATIONS,
        hash: 'SHA-256'
      },
      baseKey,
      { name: 'AES-GCM', length: 256 },
      false,
      ['encrypt', 'decrypt']
    );
  }

  class CMSSCryptoVaultEngine {
    constructor() {
      this._vaultEnvelope = null;       // Raw encrypted envelope fetched from data/admin_vault.enc.json
      this._unlockedPayload = null;     // Decrypted vault JSON (RAM ONLY — never persisted!)
      this._unlockedPrivateKey = null;  // CryptoKey (RSA-OAEP private key in RAM ONLY)
      this._unlockedMasterPass = null;  // RAM ONLY (used for re-encryption when Admin updates/adds a password)
      this._publicKeyJwk = null;        // Public RSA-OAEP JWK for encrypting new registrations
      this._publicKeyCrypto = null;
    }

    isUnlocked() {
      return Boolean(this._unlockedPayload && this._unlockedMasterPass);
    }

    lock() {
      this._unlockedPayload = null;
      this._unlockedPrivateKey = null;
      this._unlockedMasterPass = null;
    }

    getPublicKeyJwk() {
      return this._publicKeyJwk || (this._vaultEnvelope && this._vaultEnvelope.publicKeyJwk) || null;
    }

    async loadVaultEnvelope(force = false) {
      if (this._vaultEnvelope && !force) return this._vaultEnvelope;
      // Check if Admin saved a newer encrypted vault override locally during this device session
      try {
        const localRaw = localStorage.getItem(VAULT_LOCAL_OVERRIDE_KEY);
        if (localRaw && !force) {
          const parsedLocal = JSON.parse(localRaw);
          if (parsedLocal && parsedLocal.ciphertext && parsedLocal.iv && parsedLocal.salt) {
            this._vaultEnvelope = parsedLocal;
            this._publicKeyJwk = parsedLocal.publicKeyJwk || null;
            return this._vaultEnvelope;
          }
        }
      } catch (e) {}

      if (typeof fetch === 'function') {
        const res = await fetch(`./data/admin_vault.enc.json?t=${Date.now()}`, { cache: 'no-store' }).catch(() => null);
        if (res && res.ok) {
          const json = await res.json();
          if (json && json.ciphertext && json.iv && json.salt) {
            this._vaultEnvelope = json;
            this._publicKeyJwk = json.publicKeyJwk || null;
            return this._vaultEnvelope;
          }
        }
      }
      return this._vaultEnvelope;
    }

    /**
     * Encrypts a new user's credential object using the Admin's RSA-OAEP-2048 Public Key.
     * Safe to run on public registration forms without Admin being signed in!
     */
    async sealForAdmin(credObj) {
      try {
        const subtle = global.crypto && global.crypto.subtle;
        if (!subtle) return null;
        await this.loadVaultEnvelope(false);
        const jwk = this.getPublicKeyJwk();
        if (!jwk) return null;
        if (!this._publicKeyCrypto) {
          this._publicKeyCrypto = await subtle.importKey(
            'jwk',
            jwk,
            { name: 'RSA-OAEP', hash: 'SHA-256' },
            false,
            ['encrypt']
          );
        }
        // Hybrid envelope: ephemeral AES-256-GCM key wrapped with RSA-OAEP-2048
        const aesKey = await subtle.generateKey({ name: 'AES-GCM', length: 256 }, true, ['encrypt', 'decrypt']);
        const rawAes = new Uint8Array(await subtle.exportKey('raw', aesKey));
        const iv = new Uint8Array(12);
        global.crypto.getRandomValues(iv);
        const encData = await subtle.encrypt(
          { name: 'AES-GCM', iv },
          aesKey,
          new TextEncoder().encode(JSON.stringify(credObj || {}))
        );
        const wrappedKey = await subtle.encrypt({ name: 'RSA-OAEP' }, this._publicKeyCrypto, rawAes);
        return {
          v: 2,
          alg: 'RSA-OAEP-2048+AES-256-GCM',
          wk: _bytesToB64(wrappedKey),
          iv: _bytesToB64(iv),
          ct: _bytesToB64(encData)
        };
      } catch (e) {
        console.warn('[CMSSCryptoVault] sealForAdmin warning:', e);
        return null;
      }
    }

    /**
     * Decrypts a per-record hybrid sealed object (only works while Admin Vault is unlocked in RAM).
     */
    async unsealRecord(sealedObj) {
      if (!sealedObj || !sealedObj.wk || !sealedObj.iv || !sealedObj.ct) return null;
      if (!this._unlockedPrivateKey) return null;
      const subtle = global.crypto && global.crypto.subtle;
      if (!subtle) return null;
      try {
        const rawAes = await subtle.decrypt(
          { name: 'RSA-OAEP' },
          this._unlockedPrivateKey,
          _b64ToBytes(sealedObj.wk)
        );
        const aesKey = await subtle.importKey('raw', rawAes, { name: 'AES-GCM' }, false, ['decrypt']);
        const plainBuf = await subtle.decrypt(
          { name: 'AES-GCM', iv: _b64ToBytes(sealedObj.iv) },
          aesKey,
          _b64ToBytes(sealedObj.ct)
        );
        return JSON.parse(new TextDecoder().decode(plainBuf));
      } catch (e) {
        return null;
      }
    }

    /**
     * Unlocks the AES-256-GCM Admin Vault into RAM using the Admin Vault Master Key.
     * ONLY accessible when Admin (@suleimanhajizadeh) is authenticated.
     */
    async unlock(masterPassphrase) {
      if (typeof global.isAdminLoggedIn === 'function' && !global.isAdminLoggedIn()) {
        throw new Error('Yalnız Sistem Administratoru (Süleyman Hacızadə) şifrəli seyfi aça bilər.');
      }
      const env = await this.loadVaultEnvelope(false);
      if (!env || !env.ciphertext || !env.iv || !env.salt) {
        throw new Error('Şifrəli seyf faylı (data/admin_vault.enc.json) tapılmadı.');
      }
      const subtle = global.crypto && global.crypto.subtle;
      if (!subtle) throw new Error('Brauzerdə Web Crypto API (HTTPS) aktiv olmalıdır.');

      const key = await _deriveAesKey(masterPassphrase, _b64ToBytes(env.salt), env.iterations || VAULT_PBKDF2_ITERATIONS);
      let plainBuf;
      try {
        plainBuf = await subtle.decrypt(
          { name: 'AES-GCM', iv: _b64ToBytes(env.iv) },
          key,
          _b64ToBytes(env.ciphertext)
        );
      } catch (err) {
        throw new Error('Admin Seyf Açarı yanlışdır — deşifrələmə rədd edildi.');
      }

      const payload = JSON.parse(new TextDecoder().decode(plainBuf));
      this._unlockedPayload = payload;
      this._unlockedMasterPass = String(masterPassphrase);

      if (payload.privateKeyJwk) {
        this._unlockedPrivateKey = await subtle.importKey(
          'jwk',
          payload.privateKeyJwk,
          { name: 'RSA-OAEP', hash: 'SHA-256' },
          false,
          ['decrypt']
        );
      }
      return this.getDecryptedCredentialsMap();
    }

    /**
     * Returns decrypted credentials dictionary keyed by normalized username, id, and email.
     * Also decrypts any newly self-registered sealed records (`encVault`) on the fly!
     */
    async getDecryptedCredentialsMap(liveData) {
      if (!this.isUnlocked()) return null;
      const byKey = new Map();
      const entries = Array.isArray(this._unlockedPayload.entries) ? this._unlockedPayload.entries : [];
      const putEntry = (entry) => {
        if (!entry) return;
        const idK = String(entry.id || '').toLowerCase().trim();
        const uK = String(entry.username || '').toLowerCase().replace(/^@/, '').trim();
        const eK = String(entry.email || '').toLowerCase().trim();
        if (idK) byKey.set(idK, entry);
        if (uK) byKey.set(uK, entry);
        if (eK) byKey.set(eK, entry);
      };
      entries.forEach(putEntry);

      // Decrypt any newly registered records sealed with RSA-OAEP public key
      if (liveData && this._unlockedPrivateKey) {
        const pools = [
          ...(liveData.members || []),
          ...(liveData.applications || []),
          ...(liveData.teachers || []),
          ...(liveData.teacherApplications || []),
          ...(liveData.chairs || [])
        ];
        for (const rec of pools) {
          if (rec && rec.encVault && rec.encVault.ct) {
            const opened = await this.unsealRecord(rec.encVault);
            if (opened && opened.password) {
              putEntry(Object.assign({
                id: rec.id,
                username: rec.username,
                email: rec.email,
                fullName: rec.fullName
              }, opened));
            }
          }
        }
      }
      return byKey;
    }

    getDecryptedRecordSync(record) {
      if (!this.isUnlocked() || !record) return null;
      const entries = Array.isArray(this._unlockedPayload.entries) ? this._unlockedPayload.entries : [];
      const idK = String(record.id || '').toLowerCase().trim();
      const memIdK = String(record.memberId || '').toLowerCase().trim();
      const uK = String(record.username || '').toLowerCase().replace(/^@/, '').trim();
      const eK = String(record.email || '').toLowerCase().trim();
      return entries.find((en) => {
        if (!en) return false;
        const enId = String(en.id || '').toLowerCase().trim();
        const enU = String(en.username || '').toLowerCase().replace(/^@/, '').trim();
        const enE = String(en.email || '').toLowerCase().trim();
        return (idK && enId === idK) || (memIdK && enId === memIdK) || (uK && enU === uK) || (eK && enE === eK);
      }) || null;
    }

    /**
     * Upserts a credential entry inside the unlocked Admin Vault and re-encrypts with AES-256-GCM.
     */
    async upsertCredential(entry, newMasterPassphrase) {
      if (!this.isUnlocked()) throw new Error('Seyf kilidlidir.');
      const entries = Array.isArray(this._unlockedPayload.entries) ? this._unlockedPayload.entries : [];
      const uNorm = String(entry.username || '').toLowerCase().replace(/^@/, '').trim();
      const eNorm = String(entry.email || '').toLowerCase().trim();
      const idx = entries.findIndex((x) =>
        x && (
          (entry.id && x.id === entry.id) ||
          (uNorm && String(x.username || '').toLowerCase().replace(/^@/, '').trim() === uNorm) ||
          (eNorm && String(x.email || '').toLowerCase().trim() === eNorm)
        )
      );
      const cleanEntry = {
        id: entry.id || ('vault-' + Date.now()),
        roleType: entry.roleType || 'member',
        fullName: entry.fullName || '',
        username: uNorm,
        password: String(entry.password || ''),
        email: entry.email || '',
        phone: entry.phone || '',
        updatedAt: new Date().toISOString()
      };
      if (idx === -1) entries.unshift(cleanEntry);
      else entries[idx] = Object.assign({}, entries[idx], cleanEntry);
      this._unlockedPayload.entries = entries;
      this._unlockedPayload.updatedAt = new Date().toISOString();

      return this.reEncryptVault(newMasterPassphrase || this._unlockedMasterPass);
    }

    async reEncryptVault(masterPassphrase) {
      if (!this.isUnlocked()) throw new Error('Seyf kilidlidir.');
      const subtle = global.crypto && global.crypto.subtle;
      if (!subtle) throw new Error('Web Crypto API tələb olunur.');
      const salt = new Uint8Array(16);
      const iv = new Uint8Array(12);
      global.crypto.getRandomValues(salt);
      global.crypto.getRandomValues(iv);
      const key = await _deriveAesKey(masterPassphrase, salt, VAULT_PBKDF2_ITERATIONS);
      const plainBytes = new TextEncoder().encode(JSON.stringify(this._unlockedPayload));
      const ct = await subtle.encrypt({ name: 'AES-GCM', iv }, key, plainBytes);
      const nextEnv = {
        version: '5.0.0',
        alg: 'PBKDF2-SHA256+AES-256-GCM+RSA-OAEP-2048',
        iterations: VAULT_PBKDF2_ITERATIONS,
        updatedAt: new Date().toISOString(),
        publicKeyJwk: this.getPublicKeyJwk(),
        salt: _bytesToB64(salt),
        iv: _bytesToB64(iv),
        ciphertext: _bytesToB64(ct)
      };
      this._vaultEnvelope = nextEnv;
      this._unlockedMasterPass = String(masterPassphrase);
      try {
        localStorage.setItem(VAULT_LOCAL_OVERRIDE_KEY, JSON.stringify(nextEnv));
      } catch (e) {}
      return nextEnv;
    }

    exportEncryptedVaultJson() {
      return this._vaultEnvelope ? JSON.stringify(this._vaultEnvelope, null, 2) : null;
    }
  }

  const vaultInstance = new CMSSCryptoVaultEngine();
  vaultInstance.sha256Hex = sha256Hex;
  vaultInstance.hashPasswordWithSalt = hashPasswordWithSalt;
  vaultInstance.hashLoginIdentifier = hashLoginIdentifier;
  vaultInstance.verifyRecordPassword = verifyRecordPassword;

  global.CMSS = global.CMSS || {};
  global.CMSS.crypto = vaultInstance;
  global.CMSSCryptoVault = vaultInstance;
})(typeof window !== 'undefined' ? window : globalThis);
