/* =========================================================================
   MOTEUR DE STOCKAGE — INDEXEDDB & DÉTECTION AUTO ./photos/ ET ./videos/
   ========================================================================= */

import {
  ARCHIVE_YEARS,
  NOMINEES,
  NOMINEE_PHOTO_FILES,
  NOMINEE_PHOTO_ALIASES
} from '../data/nominees.js';
import { VOTE_QUESTIONS } from '../data/questions.js';

const DB_NAME = 'gates_awards_2026_media_db';
const DB_STORE = 'clips';
const PHOTO_STORE = 'photos';
const QIMG_STORE = 'question_imgs';
const CHOICE_MEDIA_STORE = 'choice_media';

function openMediaDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB absent'));
    const req = indexedDB.open(DB_NAME, 4);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      if (!db.objectStoreNames.contains(PHOTO_STORE)) db.createObjectStore(PHOTO_STORE);
      if (!db.objectStoreNames.contains(QIMG_STORE)) db.createObjectStore(QIMG_STORE);
      if (!db.objectStoreNames.contains(CHOICE_MEDIA_STORE)) db.createObjectStore(CHOICE_MEDIA_STORE);
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

async function saveToStore(storeName, key, val) {
  try {
    const db = await openMediaDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).put(val, String(key));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (_) {}
}

async function loadFromStore(storeName, key) {
  try {
    const db = await openMediaDB();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readonly');
      const req = tx.objectStore(storeName).get(String(key));
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  } catch (_) {
    return null;
  }
}

async function deleteFromStore(storeName, key) {
  try {
    const db = await openMediaDB();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, 'readwrite');
      tx.objectStore(storeName).delete(String(key));
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch (_) {}
}

export const savePhotoToDB = (key, blob) => saveToStore(PHOTO_STORE, key, blob);
export const loadPhotoFromDB = (key) => loadFromStore(PHOTO_STORE, key);

export const saveQImgToDB = (qId, blob) => saveToStore(QIMG_STORE, qId, blob);
export const loadQImgFromDB = (qId) => loadFromStore(QIMG_STORE, qId);

export const saveClipToDB = (year, file) =>
  saveToStore(DB_STORE, year, { blob: file, name: file.name || `Clip ${year}` });
export const loadClipFromDB = (year) => loadFromStore(DB_STORE, year);
export const deleteClipFromDB = (year) => deleteFromStore(DB_STORE, year);

export const saveChoiceMediaToDB = (mediaId, file) =>
  saveToStore(CHOICE_MEDIA_STORE, mediaId, {
    blob: file,
    name: file.name || mediaId,
    type: file.type || ''
  });
export const loadChoiceMediaFromDB = (mediaId) => loadFromStore(CHOICE_MEDIA_STORE, mediaId);
export const deleteChoiceMediaFromDB = (mediaId) => deleteFromStore(CHOICE_MEDIA_STORE, mediaId);

export const saveChoicePhotoToDB = (photoId, file) =>
  saveToStore(CHOICE_MEDIA_STORE, `photo:${photoId}`, file);
export const loadChoicePhotoFromDB = (photoId) =>
  loadFromStore(CHOICE_MEDIA_STORE, `photo:${photoId}`);

export function detectMediaKind(nameOrUrl = '', mimeType = '') {
  const mime = String(mimeType || '').toLowerCase();
  if (mime.startsWith('video/')) return 'video';
  if (mime.startsWith('audio/')) return 'audio';
  if (mime.startsWith('image/')) return 'image';

  const clean = String(nameOrUrl || '').split('?')[0].split('#')[0].toLowerCase();
  if (/\.(mp4|mov|webm|m4v|ogv)$/.test(clean)) return 'video';
  if (/\.(mp3|m4a|wav|ogg|aac|flac)$/.test(clean)) return 'audio';
  return 'image';
}

export async function probeFirstUrl(candidates) {
  for (const url of candidates) {
    try {
      const res = await fetch(url, { method: 'HEAD' });
      const ct = (res.headers.get('content-type') || '').toLowerCase();
      if (res.ok && !ct.includes('text/html')) return url;
    } catch (_) {}
  }
  return null;
}

export async function probeChoiceMedia(mediaId) {
  if (!mediaId) return null;
  const exts = mediaId.startsWith('son_')
    ? ['mp3', 'm4a', 'mp4', 'mov', 'MOV', 'jpg', 'png', 'webp']
    : ['mp4', 'mov', 'MOV', 'mp3', 'm4a', 'jpg', 'png', 'webp'];
  const candidates = exts.map((ext) => `./questions/${mediaId}.${ext}`);
  const found = await probeFirstUrl(candidates);
  if (!found) return null;
  return {
    url: found,
    kind: detectMediaKind(found),
    name: found.replace('./questions/', ''),
    source: 'local'
  };
}

/**
 * Restaure les preuves média (vidéo / audio / image) des choix depuis IndexedDB
 * puis vérifie automatiquement la présence d'un fichier dans ./questions/.
 */
export async function restoreChoiceMedia(onMediaReady) {
  const mediaIds = [];
  VOTE_QUESTIONS.forEach((q) => {
    (q.choices || []).forEach((ch) => {
      if (ch.media && !mediaIds.includes(ch.media)) {
        mediaIds.push(ch.media);
      }
    });
  });

  const toProbe = [];
  for (const mediaId of mediaIds) {
    const saved = await loadChoiceMediaFromDB(mediaId);
    if (saved && saved.blob) {
      onMediaReady(mediaId, {
        url: URL.createObjectURL(saved.blob),
        kind: detectMediaKind(saved.name || mediaId, saved.type || saved.blob.type),
        name: saved.name || mediaId,
        source: 'db'
      });
    } else {
      toProbe.push(mediaId);
    }
  }

  if (!toProbe.length) return;

  // Laisse les portraits nominés charger en priorité avant le sondage ./questions/
  await new Promise((resolve) => setTimeout(resolve, 350));

  const concurrency = 3;
  let cursor = 0;

  async function worker() {
    while (cursor < toProbe.length) {
      const mediaId = toProbe[cursor++];
      const localFound = await probeChoiceMedia(mediaId);
      if (localFound) {
        onMediaReady(mediaId, localFound);
      }
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, toProbe.length) }, () => worker()));
}

export async function probeChoicePhoto(photoId) {
  if (!photoId) return null;
  const exts = ['jpg', 'png', 'jpeg', 'webp', 'JPG', 'PNG'];
  const candidates = exts.map((ext) => `./questions/${photoId}.${ext}`);
  return probeFirstUrl(candidates);
}

/**
 * Restaure les photos souvenirs collectives (champ `photo` des options)
 * depuis IndexedDB puis vérifie automatiquement ./questions/.
 */
export async function restoreChoicePhotos(onPhotoReady) {
  const photoIds = [];
  VOTE_QUESTIONS.forEach((q) => {
    (q.choices || []).forEach((ch) => {
      if (ch.photo && !photoIds.includes(ch.photo)) {
        photoIds.push(ch.photo);
      }
    });
  });

  const toProbe = [];
  for (const photoId of photoIds) {
    const saved = await loadChoicePhotoFromDB(photoId);
    if (saved) {
      onPhotoReady(photoId, URL.createObjectURL(saved), 'db');
    } else {
      toProbe.push(photoId);
    }
  }

  if (!toProbe.length) return;

  await new Promise((resolve) => setTimeout(resolve, 420));

  const concurrency = 3;
  let cursor = 0;

  async function worker() {
    while (cursor < toProbe.length) {
      const photoId = toProbe[cursor++];
      const found = await probeChoicePhoto(photoId);
      if (found) onPhotoReady(photoId, found, 'local');
    }
  }

  await Promise.all(Array.from({ length: Math.min(concurrency, toProbe.length) }, () => worker()));
}

/**
 * Restaure les clips 2023–2025 depuis IndexedDB ou détecte automatiquement ./videos/.
 * Les fichiers ./videos/2023.mp4, 2024.mp4, 2025.mp4 sont testés en premier (0 erreur 404).
 */
export async function restoreVideosAndProbeLocal(onVideoReady) {
  const videoCandidates = {
    '2023': ['./videos/2023.mp4', './videos/2023.mov', './videos/2023.MOV', './videos/mateo.MOV', './videos/mateo.mov', './videos/mateo.mp4', './videos/MATEO.MOV'],
    '2024': ['./videos/2024.mp4', './videos/2024.mov', './videos/2024.MOV', './videos/mathias.MOV', './videos/mathias.mov', './videos/mathias.mp4', './videos/MATHIAS.MOV'],
    '2025': ['./videos/2025.mp4', './videos/2025.mov', './videos/2025.MOV', './videos/yohann.mov', './videos/yohann.MOV', './videos/yohann.mp4', './videos/YOHANN.MOV']
  };

  for (const year of ARCHIVE_YEARS) {
    const saved = await loadClipFromDB(year);
    if (saved && saved.blob) {
      onVideoReady(year, URL.createObjectURL(saved.blob), saved.name || `Clip ${year}`, true);
      continue;
    }
    const found = await probeFirstUrl(videoCandidates[year] || []);
    if (found) {
      onVideoReady(year, found, found.replace('./', ''), false);
    }
  }
}

/**
 * Restaure les photos nominés depuis IndexedDB ou détecte automatiquement ./photos/.
 * Les noms exacts (YOHANN.PNG, etc.) sont testés en premier (0 erreur 404).
 */
export async function restoreNomineePhotos(onPhotoReady) {
  const exts = ['PNG', 'png', 'jpg', 'JPG', 'jpeg', 'webp'];

  for (let i = 0; i < NOMINEES.length; i++) {
    const key = NOMINEES[i].key;
    const saved = await loadPhotoFromDB(key);
    if (saved) {
      onPhotoReady(i, URL.createObjectURL(saved));
      continue;
    }

    const candidates = [];
    if (NOMINEE_PHOTO_FILES[key]) {
      candidates.push(`./photos/${NOMINEE_PHOTO_FILES[key]}`);
    }
    const baseNames = NOMINEE_PHOTO_ALIASES[key] || [key];
    baseNames.forEach((b) => {
      ['jpg', 'png', 'webp', 'JPG', 'PNG'].forEach((ext) => {
        const assetUrl = `./assets/nominees/${b}.${ext}`;
        if (!candidates.includes(assetUrl)) candidates.push(assetUrl);
      });
      [b.toUpperCase(), b, b.charAt(0).toUpperCase() + b.slice(1)].forEach((name) => {
        exts.forEach((ext) => {
          const url = `./photos/${name}.${ext}`;
          if (!candidates.includes(url)) candidates.push(url);
        });
      });
    });

    const found = await probeFirstUrl(candidates);
    if (found) onPhotoReady(i, found);
  }
}

const probedQuestionIds = new Set();

export async function probeQuestionIllustration(q) {
  if (!q || !q.id) return null;
  const exts = ['jpg', 'png', 'jpeg', 'webp', 'JPG', 'PNG'];
  const candidates = [];
  if (q.image) candidates.push(q.image);
  exts.forEach((ext) => {
    candidates.push(`./assets/questions/${q.id}.${ext}`);
  });
  return probeFirstUrl(candidates);
}

/**
 * Restaure l'illustration d'une question spécifique à la demande (IndexedDB + ./assets/questions/<id>.*)
 * avec cache en mémoire pour éviter tout double sondage.
 */
export async function loadQuestionIllustration(q, onImageReady) {
  if (!q || !q.id || probedQuestionIds.has(q.id)) return;
  probedQuestionIds.add(q.id);

  const saved = await loadQImgFromDB(q.id);
  if (saved) {
    onImageReady(q.id, URL.createObjectURL(saved));
    return;
  }

  const found = await probeQuestionIllustration(q);
  if (found) {
    onImageReady(q.id, found);
  }
}

/**
 * Restaure les images d'illustration des questions déjà en IndexedDB au démarrage.
 */
export async function restoreQuestionImages(onImageReady) {
  for (const q of VOTE_QUESTIONS) {
    const saved = await loadQImgFromDB(q.id);
    if (saved) {
      probedQuestionIds.add(q.id);
      onImageReady(q.id, URL.createObjectURL(saved));
    }
  }
}
