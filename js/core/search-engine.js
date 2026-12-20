/**
 * CarboxMol Scientific Society (CMSS) — Fast Normalized Search Index Engine
 * Provides Azerbaijani/Turkish/Latin diacritic normalization + inverted token
 * index for O(k) sub-millisecond filtering across members, teachers, resources,
 * and scientific collaborators.
 */
(function (global) {
  'use strict';

  const CHAR_MAP = Object.freeze({
    'ə': 'e', 'Ə': 'e',
    'ı': 'i', 'İ': 'i', 'I': 'i',
    'ö': 'o', 'Ö': 'o',
    'ü': 'u', 'Ü': 'u',
    'ş': 's', 'Ş': 's',
    'ç': 'c', 'Ç': 'c',
    'ğ': 'g', 'Ğ': 'g'
  });

  class SearchIndexEngine {
    constructor() {
      /** @type {Map<string, { items: Array, normalized: string[], tokenMap: Map<string, Set<number>> }>} */
      this._namespaces = new Map();
    }

    /**
     * Fast single-pass Azerbaijani/Latin lowercase normalizer (avoids heavy RegExp/NFD chains).
     * @param {string} text
     * @returns {string}
     */
    normalize(text) {
      if (!text) return '';
      const str = String(text);
      let out = '';
      for (let i = 0; i < str.length; i++) {
        const ch = str[i];
        out += CHAR_MAP[ch] || ch.toLowerCase();
      }
      return out.trim();
    }

    /**
     * Build an inverted prefix/token index for a named collection.
     * @template T
     * @param {string} namespace
     * @param {Array<T>} items
     * @param {(item: T) => string} textExtractor
     */
    buildIndex(namespace, items, textExtractor) {
      const normalized = new Array(items.length);
      const tokenMap = new Map();

      for (let i = 0; i < items.length; i++) {
        const norm = this.normalize(textExtractor(items[i]));
        normalized[i] = norm;
        const tokens = norm.split(/[\s,.;:()/_-]+/);
        for (let t = 0; t < tokens.length; t++) {
          const tok = tokens[t];
          if (tok.length < 2) continue;
          // Index prefixes of length 2..4 for instant O(1) bucket narrowing
          const maxP = Math.min(tok.length, 4);
          for (let p = 2; p <= maxP; p++) {
            const prefix = tok.slice(0, p);
            let set = tokenMap.get(prefix);
            if (!set) {
              set = new Set();
              tokenMap.set(prefix, set);
            }
            set.add(i);
          }
        }
      }

      this._namespaces.set(namespace, { items, normalized, tokenMap });
    }

    /**
     * Query a built namespace in O(k) time (candidate set intersection + substring verify).
     * @param {string} namespace
     * @param {string} rawQuery
     * @returns {Array}
     */
    query(namespace, rawQuery) {
      const entry = this._namespaces.get(namespace);
      if (!entry) return [];
      const q = this.normalize(rawQuery);
      if (!q) return entry.items;

      const terms = q.split(/\s+/).filter(Boolean);
      let candidates = null;

      for (let i = 0; i < terms.length; i++) {
        const term = terms[i];
        if (term.length >= 2) {
          const bucket = entry.tokenMap.get(term.slice(0, Math.min(term.length, 4)));
          if (!bucket) {
            // Fall back to substring scan for mid-word queries (e.g. email domain)
            candidates = null;
            break;
          }
          if (candidates === null) {
            candidates = new Set(bucket);
          } else {
            for (const id of candidates) {
              if (!bucket.has(id)) candidates.delete(id);
            }
          }
        }
      }

      const results = [];
      if (candidates !== null) {
        for (const idx of candidates) {
          const hay = entry.normalized[idx];
          let allMatch = true;
          for (let t = 0; t < terms.length; t++) {
            if (hay.indexOf(terms[t]) === -1) {
              allMatch = false;
              break;
            }
          }
          if (allMatch) results.push(entry.items[idx]);
        }
      } else {
        for (let i = 0; i < entry.normalized.length; i++) {
          const hay = entry.normalized[i];
          let allMatch = true;
          for (let t = 0; t < terms.length; t++) {
            if (hay.indexOf(terms[t]) === -1) {
              allMatch = false;
              break;
            }
          }
          if (allMatch) results.push(entry.items[i]);
        }
      }

      return results;
    }

    clear(namespace) {
      if (namespace) this._namespaces.delete(namespace);
      else this._namespaces.clear();
    }
  }

  global.CMSS = global.CMSS || {};
  global.CMSS.SearchIndexEngine = SearchIndexEngine;
  global.CMSS.search = global.CMSS.search || new SearchIndexEngine();
})(typeof window !== 'undefined' ? window : globalThis);
