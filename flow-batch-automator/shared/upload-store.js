/**
 * Upload library persistence & SHA-256 deduplication store.
 * Caches records in chrome.storage.local under STORAGE_KEYS.UPLOAD_LIBRARY:
 * {
 *   version: 1,
 *   records: [
 *     {
 *       hash, alias, fileName, mime, size, thumb,
 *       createdAt, updatedAt,
 *       placements: { [projectId]: { mediaId, token, src, uploadedAt } }
 *     }
 *   ]
 * }
 */

import {
  STORAGE_KEYS,
  MAX_FILE_BYTES,
  ALLOWED_MIME_TYPES
} from './constants.js';
import { extractMediaId, extractAsbToken } from './selectors.js';

export async function sha256Hex(arrayBuffer) {
  const digest = await crypto.subtle.digest('SHA-256', arrayBuffer);
  return Array.from(new Uint8Array(digest))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

export function sanitizeAlias(rawName = '') {
  const cleaned = String(rawName || '')
    .replace(/\.[a-z0-9]{2,5}$/i, '')
    .normalize('NFC')
    .trim()
    .replace(/\s+/g, '_')
    .replace(/[^\p{L}\p{N}_-]/gu, '')
    .replace(/_{2,}/g, '_')
    .replace(/^[-_]+|[-_]+$/g, '')
    .slice(0, 48);
  return cleaned || 'Asset';
}

export function resolveMimeType(mime = '', fileName = '') {
  const lowerMime = String(mime || '').toLowerCase();
  if (ALLOWED_MIME_TYPES[lowerMime]) {
    return lowerMime;
  }
  const extMatch = String(fileName || '').match(/\.([a-z0-9]{2,5})$/i);
  const ext = extMatch ? extMatch[1].toLowerCase() : '';
  if (ext === 'png') return 'image/png';
  if (ext === 'jpg' || ext === 'jpeg') return 'image/jpeg';
  if (ext === 'webp') return 'image/webp';
  return '';
}

export function validateLocalFile({ mime = '', name = '', size = 0 } = {}) {
  const resolvedMime = resolveMimeType(mime, name);
  if (!resolvedMime) {
    return { ok: false, error: 'Unsupported file type (allowed: PNG, JPG, JPEG, WEBP).' };
  }
  const byteSize = Number(size) || 0;
  if (byteSize <= 0) {
    return { ok: false, error: 'File is empty.' };
  }
  if (byteSize > MAX_FILE_BYTES) {
    return { ok: false, error: `File exceeds 20 MB limit (${(byteSize / 1048576).toFixed(1)} MB).` };
  }
  return { ok: true, mime: resolvedMime };
}

function normalizePlacement(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const mediaId = extractMediaId(raw.mediaId || '') || extractMediaId(raw.src || '');
  const token = String(raw.token || '') || extractAsbToken(raw.src || '');
  const src = String(raw.src || '');
  if (!mediaId && !token && !src) return null;
  return {
    mediaId,
    token,
    src,
    uploadedAt: Number(raw.uploadedAt) || Date.now()
  };
}

function normalizeRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const hash = String(raw.hash || '').toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(hash)) return null;

  const placements = {};
  if (raw.placements && typeof raw.placements === 'object') {
    for (const [projId, placement] of Object.entries(raw.placements)) {
      const normalized = normalizePlacement(placement);
      if (projId && normalized) {
        placements[String(projId).toLowerCase()] = normalized;
      }
    }
  }

  return {
    hash,
    alias: sanitizeAlias(raw.alias || raw.fileName || ''),
    fileName: String(raw.fileName || ''),
    mime: String(raw.mime || 'image/png'),
    size: Number(raw.size) || 0,
    thumb: /^data:image\//.test(String(raw.thumb || '')) ? String(raw.thumb) : '',
    createdAt: Number(raw.createdAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now(),
    placements
  };
}

export function normalizeLibrary(raw) {
  const seen = new Set();
  const records = [];
  const list = Array.isArray(raw?.records) ? raw.records : [];
  for (const item of list) {
    const rec = normalizeRecord(item);
    if (rec && !seen.has(rec.hash)) {
      seen.add(rec.hash);
      records.push(rec);
    }
  }
  return { version: 1, records };
}

export async function readUploadLibrary() {
  const res = await chrome.storage.local.get(STORAGE_KEYS.UPLOAD_LIBRARY);
  return normalizeLibrary(res?.[STORAGE_KEYS.UPLOAD_LIBRARY]);
}

export async function writeUploadLibrary(library) {
  const normalized = normalizeLibrary(library);
  await chrome.storage.local.set({ [STORAGE_KEYS.UPLOAD_LIBRARY]: normalized });
  return normalized;
}

export function uniqueAlias(library, desiredAlias, excludeHash = '') {
  const base = sanitizeAlias(desiredAlias);
  const taken = (candidate) =>
    library.records.some(
      (r) => r.hash !== excludeHash && r.alias.toLowerCase() === candidate.toLowerCase()
    );
  if (!taken(base)) return base;
  for (let i = 2; i < 1000; i += 1) {
    const suffix = `_${i}`;
    const candidate = `${base.slice(0, 48 - suffix.length)}${suffix}`;
    if (!taken(candidate)) return candidate;
  }
  return `${base.slice(0, 34)}_${Date.now()}`;
}

export async function upsertLocalFileRecord({ hash, fileName, mime, size, thumb = '', alias = '' }) {
  const library = await readUploadLibrary();
  const lowerHash = String(hash).toLowerCase();
  const existingIdx = library.records.findIndex((r) => r.hash === lowerHash);
  const now = Date.now();

  if (existingIdx >= 0) {
    const existing = library.records[existingIdx];
    const updated = {
      ...existing,
      fileName: fileName || existing.fileName,
      mime: mime || existing.mime,
      size: size || existing.size,
      thumb: thumb || existing.thumb,
      updatedAt: now
    };
    library.records[existingIdx] = updated;
    await writeUploadLibrary(library);
    return { library, record: updated, deduplicated: true };
  }

  const assignedAlias = uniqueAlias(library, alias || fileName);
  const created = {
    hash: lowerHash,
    alias: assignedAlias,
    fileName,
    mime,
    size,
    thumb,
    createdAt: now,
    updatedAt: now,
    placements: {}
  };
  library.records.unshift(created);
  await writeUploadLibrary(library);
  return { library, record: created, deduplicated: false };
}

export async function saveProjectPlacement(hash, projectId, { mediaId = '', token = '', src = '' }) {
  const library = await readUploadLibrary();
  const lowerHash = String(hash || '').toLowerCase();
  const lowerProj = String(projectId || 'default').toLowerCase();
  const idx = library.records.findIndex((r) => r.hash === lowerHash);
  if (idx < 0) return null;

  const placement = normalizePlacement({
    mediaId,
    token,
    src,
    uploadedAt: Date.now()
  });
  if (!placement) return null;

  const existing = library.records[idx];
  const updated = {
    ...existing,
    updatedAt: Date.now(),
    placements: {
      ...existing.placements,
      [lowerProj]: placement
    }
  };
  library.records[idx] = updated;
  await writeUploadLibrary(library);
  return updated;
}

export async function renameUploadAlias(hash, newAlias) {
  const library = await readUploadLibrary();
  const lowerHash = String(hash || '').toLowerCase();
  const idx = library.records.findIndex((r) => r.hash === lowerHash);
  if (idx < 0) return { ok: false, error: 'Record not found.' };

  const cleaned = sanitizeAlias(newAlias);
  const conflict = library.records.some(
    (r) => r.hash !== lowerHash && r.alias.toLowerCase() === cleaned.toLowerCase()
  );
  if (conflict) return { ok: false, error: `Alias "${cleaned}" is already in use.` };

  library.records[idx] = {
    ...library.records[idx],
    alias: cleaned,
    updatedAt: Date.now()
  };
  await writeUploadLibrary(library);
  return { ok: true, record: library.records[idx], library };
}

export async function removeUploadRecord(hash) {
  const library = await readUploadLibrary();
  const lowerHash = String(hash || '').toLowerCase();
  library.records = library.records.filter((r) => r.hash !== lowerHash);
  await writeUploadLibrary(library);
  return library;
}

export function getPlacementForProject(record, projectId) {
  if (!record || !record.placements) return null;
  const key = String(projectId || 'default').toLowerCase();
  return record.placements[key] || null;
}

export function findRecordByAlias(library, alias) {
  const target = sanitizeAlias(alias).toLowerCase();
  return library.records.find((r) => r.alias.toLowerCase() === target) || null;
}
