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

function openMediaDB() {
  return new Promise((resolve, reject) => {
    if (!('indexedDB' in window)) return reject(new Error('IndexedDB absent'));
    const req = indexedDB.open(DB_NAME, 3);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(DB_STORE)) db.createObjectStore(DB_STORE);
      if (!db.objectStoreNames.contains(PHOTO_STORE)) db.createObjectStore(PHOTO_STORE);
      if (!db.objectStoreNames.contains(QIMG_STORE)) db.createObjectStore(QIMG_STORE);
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

export async function probeFirstUrl(candidates) {
  for (const url of candidates) {
    try {
      const res = await fetch(url, { method: 'HEAD' });
      if (res.ok) return url;
    } catch (_) {}
  }
  return null;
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

/**
 * Restaure les images d'illustration des questions (IndexedDB + champ optionnel `q.image`).
 * Évite tout probing inutile qui générerait des erreurs 404 en console.
 */
export async function restoreQuestionImages(onImageReady) {
  for (const q of VOTE_QUESTIONS) {
    const saved = await loadQImgFromDB(q.id);
    if (saved) {
      onImageReady(q.id, URL.createObjectURL(saved));
      continue;
    }
    if (q.image) {
      const found = await probeFirstUrl([q.image]);
      if (found) onImageReady(q.id, found);
    }
  }
}
