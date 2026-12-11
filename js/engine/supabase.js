/* =========================================================================
   BACKEND CENTRALISÉ SUPABASE (+ FALLBACK PROPRE EN LOCALSTORAGE)
   Gâtés Awards 2026 — Identification, Anti-Double Vote & Suivi Live
   ========================================================================= */

/**
 * CONFIGURATION SUPABASE & ADMIN
 * Pour activer la base centralisée entre tous les participants :
 * 1. Créez un projet gratuit sur https://supabase.com
 * 2. Exécutez ./supabase/schema.sql dans SQL Editor
 * 3. Collez ci-dessous votre Project URL et votre clé publique "anon"
 */
export const SUPABASE_CONFIG = {
  SUPABASE_URL: 'https://xaeeaeinzxlrnojtaaqx.supabase.co',
  SUPABASE_ANON_KEY: 'sb_publishable_dHavjCznlWqE2ytWrpqvYA_YWeSgj2g',
  ADMIN_PASSWORD: '16Maximemameri@'
};

const LOCAL_VOTES_KEY = 'gates_awards_2026_sealed_votes_v1';
const LOCAL_REVEAL_KEY = 'gates_awards_2026_results_revealed_v1';
const LOCAL_SESSIONS_KEY = 'gates_awards_2026_voter_sessions_v1';
const SESSION_SETTINGS_PREFIX = 'voter_session_';

// 'table' si public.voter_sessions existe, 'settings' (fallback cloud immédiat via ceremony_settings) sinon
let voterSessionsBackendMode = null;
const sessionHashMemoryCache = new Map();

export function isSupabaseConfigured() {
  const url = String(SUPABASE_CONFIG.SUPABASE_URL || '').trim();
  const key = String(SUPABASE_CONFIG.SUPABASE_ANON_KEY || '').trim();
  return Boolean(url && key && url.startsWith('http'));
}

function getBaseUrl() {
  return String(SUPABASE_CONFIG.SUPABASE_URL || '').trim().replace(/\/+$/, '');
}

function getHeaders(extra = {}) {
  const key = String(SUPABASE_CONFIG.SUPABASE_ANON_KEY || '').trim();
  const headers = {
    apikey: key,
    'Content-Type': 'application/json',
    ...extra
  };
  if (key && !key.startsWith('sb_publishable_')) {
    headers.Authorization = `Bearer ${key}`;
  }
  return headers;
}

/* --- Stockage local (fallback + miroir anti-doublon instantané) --- */

function readLocalVotes() {
  try {
    const raw = localStorage.getItem(LOCAL_VOTES_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

function writeLocalVotes(list) {
  try {
    localStorage.setItem(LOCAL_VOTES_KEY, JSON.stringify(list));
  } catch (_) {}
}

function upsertLocalVote(record) {
  const list = readLocalVotes().filter((v) => v.voter_id !== record.voter_id);
  list.push(record);
  list.sort((a, b) => String(a.created_at || '').localeCompare(String(b.created_at || '')));
  writeLocalVotes(list);
}

function removeLocalVote(voterId) {
  const list = readLocalVotes().filter((v) => v.voter_id !== voterId);
  writeLocalVotes(list);
}

function readLocalReveal() {
  try {
    return localStorage.getItem(LOCAL_REVEAL_KEY) === 'true';
  } catch (_) {
    return false;
  }
}

function writeLocalReveal(val) {
  try {
    localStorage.setItem(LOCAL_REVEAL_KEY, val ? 'true' : 'false');
  } catch (_) {}
}

/* --- API Publique --- */

/**
 * Récupère l'ensemble des bulletins scellés (Supabase ou fallback localStorage).
 */
export async function fetchAllVotes() {
  if (!isSupabaseConfigured()) {
    return readLocalVotes();
  }

  try {
    const url = `${getBaseUrl()}/rest/v1/votes?select=id,voter_id,voter_name,answers,created_at&order=created_at.asc`;
    const res = await fetch(url, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();
    if (Array.isArray(rows)) {
      writeLocalVotes(rows);
      return rows;
    }
    return readLocalVotes();
  } catch (err) {
    console.warn('[Supabase] fetchAllVotes fallback localStorage:', err);
    return readLocalVotes();
  }
}

/**
 * Vérifie si un membre (voter_id) a déjà un bulletin scellé.
 * Retourne le bulletin existant ou null.
 */
export async function getVoterBallot(voterId) {
  if (!voterId) return null;

  if (!isSupabaseConfigured()) {
    return readLocalVotes().find((v) => v.voter_id === voterId) || null;
  }

  try {
    const url = `${getBaseUrl()}/rest/v1/votes?voter_id=eq.${encodeURIComponent(voterId)}&select=id,voter_id,voter_name,answers,created_at&limit=1`;
    const res = await fetch(url, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0) {
      upsertLocalVote(rows[0]);
      return rows[0];
    }
    // Synchronise aussi le miroir local si le vote a été réinitialisé côté serveur
    removeLocalVote(voterId);
    return null;
  } catch (err) {
    console.warn('[Supabase] getVoterBallot fallback localStorage:', err);
    return readLocalVotes().find((v) => v.voter_id === voterId) || null;
  }
}

/**
 * Scelle définitivement le bulletin d'un votant avec contrôle strict anti-doublon.
 * Retourne { ok: true, vote } ou { ok: false, duplicate: true, existing } ou { ok: false, error }.
 */
export async function submitVoterBallot({ voter_id, voter_name, answers }) {
  const cleanId = String(voter_id || '').trim();
  const cleanName = String(voter_name || '').trim();
  if (!cleanId || !cleanName) {
    return { ok: false, error: 'Identité du votant manquante.' };
  }

  // 1. Contrôle anti-doublon préalable
  const existing = await getVoterBallot(cleanId);
  if (existing) {
    return { ok: false, duplicate: true, existing };
  }

  const createdAt = new Date().toISOString();

  // 2. Fallback localStorage si Supabase non configuré
  if (!isSupabaseConfigured()) {
    const localRecord = {
      id: (typeof crypto !== 'undefined' && crypto.randomUUID) ? crypto.randomUUID() : `local_${Date.now()}_${cleanId}`,
      voter_id: cleanId,
      voter_name: cleanName,
      answers: { ...(answers || {}) },
      created_at: createdAt
    };
    upsertLocalVote(localRecord);
    return { ok: true, vote: localRecord, source: 'local' };
  }

  // 3. Insertion Supabase avec contrainte UNIQUE(voter_id) côté serveur
  try {
    const url = `${getBaseUrl()}/rest/v1/votes`;
    const res = await fetch(url, {
      method: 'POST',
      headers: getHeaders({ Prefer: 'return=representation' }),
      body: JSON.stringify({
        voter_id: cleanId,
        voter_name: cleanName,
        answers: answers || {}
      })
    });

    if (res.status === 409) {
      const serverExisting = await getVoterBallot(cleanId);
      return { ok: false, duplicate: true, existing: serverExisting };
    }

    if (!res.ok) {
      let bodyText = '';
      try { bodyText = await res.text(); } catch (_) {}
      if (bodyText.includes('23505') || bodyText.toLowerCase().includes('duplicate')) {
        const serverExisting = await getVoterBallot(cleanId);
        return { ok: false, duplicate: true, existing: serverExisting };
      }
      throw new Error(bodyText || `HTTP ${res.status}`);
    }

    const rows = await res.json();
    const saved = (Array.isArray(rows) && rows[0]) ? rows[0] : {
      id: `sb_${Date.now()}`,
      voter_id: cleanId,
      voter_name: cleanName,
      answers: answers || {},
      created_at: createdAt
    };
    upsertLocalVote(saved);
    resetVoterSession(cleanId).catch(() => {});
    return { ok: true, vote: saved, source: 'supabase' };
  } catch (err) {
    console.error('[Supabase] submitVoterBallot error:', err);
    return { ok: false, error: err.message || 'Erreur réseau lors de l’envoi du bulletin.' };
  }
}

/**
 * Supprime un bulletin (utilisé dans le panneau Admin pour réinitialiser un vote de test).
 */
export async function deleteVoterBallot(voterId) {
  const cleanId = String(voterId || '').trim();
  if (!cleanId) return { ok: false };

  removeLocalVote(cleanId);
  try {
    localStorage.removeItem(`gates_awards_2026_draft_${cleanId}`);
  } catch (_) {}
  await resetVoterSession(cleanId);

  if (!isSupabaseConfigured()) {
    return { ok: true, source: 'local' };
  }

  try {
    const url = `${getBaseUrl()}/rest/v1/votes?voter_id=eq.${encodeURIComponent(cleanId)}`;
    const res = await fetch(url, { method: 'DELETE', headers: getHeaders() });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { ok: true, source: 'supabase' };
  } catch (err) {
    console.error('[Supabase] deleteVoterBallot error:', err);
    return { ok: false, error: err.message || 'Impossible de supprimer le vote.' };
  }
}

/**
 * Lit l'état du mode "Ouvrir les résultats au public".
 */
export async function getResultsRevealState() {
  if (!isSupabaseConfigured()) {
    return readLocalReveal();
  }

  try {
    const url = `${getBaseUrl()}/rest/v1/ceremony_settings?key=eq.results_revealed&select=value&limit=1`;
    const res = await fetch(url, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();
    if (Array.isArray(rows) && rows.length > 0) {
      const revealed = rows[0].value === true || rows[0].value === 'true';
      writeLocalReveal(revealed);
      return revealed;
    }
    return readLocalReveal();
  } catch (err) {
    console.warn('[Supabase] getResultsRevealState fallback localStorage:', err);
    return readLocalReveal();
  }
}

/**
 * Met à jour l'état du mode "Ouvrir les résultats au public".
 */
export async function setResultsRevealState(isRevealed) {
  const nextVal = Boolean(isRevealed);
  writeLocalReveal(nextVal);

  if (!isSupabaseConfigured()) {
    return { ok: true, revealed: nextVal, source: 'local' };
  }

  try {
    const url = `${getBaseUrl()}/rest/v1/ceremony_settings?on_conflict=key`;
    const res = await fetch(url, {
      method: 'POST',
      headers: getHeaders({ Prefer: 'resolution=merge-duplicates,return=representation' }),
      body: JSON.stringify({
        key: 'results_revealed',
        value: nextVal,
        updated_at: new Date().toISOString()
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { ok: true, revealed: nextVal, source: 'supabase' };
  } catch (err) {
    console.error('[Supabase] setResultsRevealState error:', err);
    return { ok: false, revealed: nextVal, error: err.message };
  }
}

/* =========================================================================
   SESSIONS VOTANTS PROTÉGÉES PAR CODE SECRET + BROUILLON CLOUD SUPABASE
   Stockage prioritaire dans public.voter_sessions, avec fallback cloud
   transparent dans public.ceremony_settings (déjà actif en production)
   ========================================================================= */

function readLocalSessionsMap() {
  try {
    const raw = localStorage.getItem(LOCAL_SESSIONS_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch (_) {
    return {};
  }
}

function writeLocalSessionsMap(mapObj) {
  try {
    localStorage.setItem(LOCAL_SESSIONS_KEY, JSON.stringify(mapObj || {}));
  } catch (_) {}
}

function upsertLocalSession(session) {
  if (!session || !session.voter_id) return;
  const map = readLocalSessionsMap();
  map[session.voter_id] = session;
  writeLocalSessionsMap(map);
  if (session.passcode_hash) {
    sessionHashMemoryCache.set(session.voter_id, session.passcode_hash);
  }
}

function removeLocalSession(voterId) {
  if (!voterId) return;
  const map = readLocalSessionsMap();
  delete map[voterId];
  writeLocalSessionsMap(map);
  sessionHashMemoryCache.delete(voterId);
}

/**
 * Hash SHA-256 salé côté client (aucun code secret en clair n'est transmis ni stocké).
 */
export async function hashVoterPasscode(voterId, rawPasscode) {
  const cleanId = String(voterId || '').trim().toLowerCase();
  const cleanCode = String(rawPasscode || '').trim();
  const salted = `gates-awards-2026::${cleanId}::${cleanCode}`;

  try {
    if (typeof crypto !== 'undefined' && crypto.subtle && typeof TextEncoder !== 'undefined') {
      const data = new TextEncoder().encode(salted);
      const digest = await crypto.subtle.digest('SHA-256', data);
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('');
    }
  } catch (_) {}

  // Fallback déterministe si crypto.subtle indisponible en contexte HTTP non-localhost
  let h1 = 0xdeadbeef;
  let h2 = 0x41c6ce57;
  for (let i = 0; i < salted.length; i++) {
    const ch = salted.charCodeAt(i);
    h1 = Math.imul(h1 ^ ch, 2654435761);
    h2 = Math.imul(h2 ^ ch, 1597334677);
  }
  h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
  h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
  return `${(h2 >>> 0).toString(16).padStart(8, '0')}${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

async function detectVoterSessionsBackend() {
  if (!isSupabaseConfigured()) return 'local';
  if (voterSessionsBackendMode) return voterSessionsBackendMode;

  try {
    const res = await fetch(`${getBaseUrl()}/rest/v1/voter_sessions?select=voter_id&limit=1`, {
      method: 'GET',
      headers: getHeaders()
    });
    if (res.ok) {
      voterSessionsBackendMode = 'table';
      return 'table';
    }
  } catch (_) {}

  voterSessionsBackendMode = 'settings';
  return 'settings';
}

function normalizeSessionRecord(raw) {
  if (!raw || typeof raw !== 'object') return null;
  if (raw.reset === true) return null;
  const voterId = String(raw.voter_id || '').trim();
  const hash = String(raw.passcode_hash || '').trim();
  if (!voterId || !hash) return null;
  return {
    voter_id: voterId,
    voter_name: String(raw.voter_name || voterId).trim(),
    passcode_hash: hash,
    current_step: typeof raw.current_step === 'number' ? raw.current_step : 0,
    answers: (raw.answers && typeof raw.answers === 'object') ? { ...raw.answers } : {},
    updated_at: raw.updated_at || new Date().toISOString()
  };
}

/**
 * Récupère la session protégée d'un votant (code secret + brouillon cloud).
 */
export async function getVoterSession(voterId) {
  const cleanId = String(voterId || '').trim();
  if (!cleanId) return null;

  const backend = await detectVoterSessionsBackend();
  if (backend === 'local') {
    return normalizeSessionRecord(readLocalSessionsMap()[cleanId]);
  }

  try {
    if (backend === 'table') {
      const url = `${getBaseUrl()}/rest/v1/voter_sessions?voter_id=eq.${encodeURIComponent(cleanId)}&select=voter_id,voter_name,passcode_hash,current_step,answers,updated_at&limit=1`;
      const res = await fetch(url, { method: 'GET', headers: getHeaders() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = await res.json();
      const norm = (Array.isArray(rows) && rows[0]) ? normalizeSessionRecord(rows[0]) : null;
      if (norm) upsertLocalSession(norm);
      else removeLocalSession(cleanId);
      return norm;
    }

    // Fallback cloud live via public.ceremony_settings
    const settingKey = `${SESSION_SETTINGS_PREFIX}${cleanId}`;
    const url = `${getBaseUrl()}/rest/v1/ceremony_settings?key=eq.${encodeURIComponent(settingKey)}&select=key,value,updated_at&limit=1`;
    const res = await fetch(url, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();
    const norm = (Array.isArray(rows) && rows[0] && rows[0].value)
      ? normalizeSessionRecord({ ...rows[0].value, updated_at: rows[0].value.updated_at || rows[0].updated_at })
      : null;
    if (norm) upsertLocalSession(norm);
    else removeLocalSession(cleanId);
    return norm;
  } catch (err) {
    console.warn('[Supabase] getVoterSession fallback localStorage:', err);
    return normalizeSessionRecord(readLocalSessionsMap()[cleanId]);
  }
}

/**
 * Liste toutes les sessions protégées actives (pour le Panneau Admin — sans jamais exposer les réponses).
 */
export async function fetchAllVoterSessions() {
  const backend = await detectVoterSessionsBackend();
  if (backend === 'local') {
    const map = readLocalSessionsMap();
    return Object.values(map).map(normalizeSessionRecord).filter(Boolean);
  }

  try {
    if (backend === 'table') {
      const url = `${getBaseUrl()}/rest/v1/voter_sessions?select=voter_id,voter_name,passcode_hash,current_step,updated_at`;
      const res = await fetch(url, { method: 'GET', headers: getHeaders() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const rows = await res.json();
      return (Array.isArray(rows) ? rows : []).map(normalizeSessionRecord).filter(Boolean);
    }

    const url = `${getBaseUrl()}/rest/v1/ceremony_settings?key=like.${encodeURIComponent(`${SESSION_SETTINGS_PREFIX}%`)}&select=key,value,updated_at`;
    const res = await fetch(url, { method: 'GET', headers: getHeaders() });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const rows = await res.json();
    return (Array.isArray(rows) ? rows : [])
      .map((r) => (r && r.value ? normalizeSessionRecord({ ...r.value, updated_at: r.value.updated_at || r.updated_at }) : null))
      .filter(Boolean);
  } catch (err) {
    console.warn('[Supabase] fetchAllVoterSessions fallback localStorage:', err);
    return Object.values(readLocalSessionsMap()).map(normalizeSessionRecord).filter(Boolean);
  }
}

async function persistVoterSessionRecord(record) {
  upsertLocalSession(record);
  const backend = await detectVoterSessionsBackend();
  if (backend === 'local') {
    return { ok: true, session: record, source: 'local' };
  }

  try {
    if (backend === 'table') {
      const url = `${getBaseUrl()}/rest/v1/voter_sessions?on_conflict=voter_id`;
      const res = await fetch(url, {
        method: 'POST',
        headers: getHeaders({ Prefer: 'resolution=merge-duplicates,return=representation' }),
        body: JSON.stringify(record)
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { ok: true, session: record, source: 'supabase' };
    }

    const settingKey = `${SESSION_SETTINGS_PREFIX}${record.voter_id}`;
    const url = `${getBaseUrl()}/rest/v1/ceremony_settings?on_conflict=key`;
    const res = await fetch(url, {
      method: 'POST',
      headers: getHeaders({ Prefer: 'resolution=merge-duplicates,return=representation' }),
      body: JSON.stringify({
        key: settingKey,
        value: record,
        updated_at: record.updated_at
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { ok: true, session: record, source: 'supabase' };
  } catch (err) {
    console.warn('[Supabase] persistVoterSessionRecord fallback localStorage:', err);
    return { ok: true, session: record, source: 'local-fallback' };
  }
}

/**
 * Crée un nouveau code secret personnel (min. 3 caractères) pour un votant.
 */
export async function createVoterSession({ voter_id, voter_name, passcode }) {
  const cleanId = String(voter_id || '').trim();
  const cleanName = String(voter_name || cleanId).trim();
  const cleanPass = String(passcode || '').trim();
  if (!cleanId) return { ok: false, error: 'Identité du votant manquante.' };
  if (cleanPass.length < 3) {
    return { ok: false, error: 'Le code secret doit contenir au moins 3 caractères.' };
  }

  const passcodeHash = await hashVoterPasscode(cleanId, cleanPass);
  const record = {
    voter_id: cleanId,
    voter_name: cleanName,
    passcode_hash: passcodeHash,
    current_step: 0,
    answers: {},
    updated_at: new Date().toISOString()
  };

  return persistVoterSessionRecord(record);
}

/**
 * Vérifie le code secret saisi par un votant pour déverrouiller et reprendre sa session.
 */
export async function verifyVoterPasscode(voterId, rawPasscode) {
  const cleanId = String(voterId || '').trim();
  const cleanPass = String(rawPasscode || '').trim();
  if (!cleanId || !cleanPass) {
    return { ok: false, error: 'Code secret incorrect' };
  }

  const session = await getVoterSession(cleanId);
  if (!session || !session.passcode_hash) {
    return { ok: false, noSession: true, error: 'Aucune session protégée trouvée.' };
  }

  const candidateHash = await hashVoterPasscode(cleanId, cleanPass);
  if (candidateHash !== session.passcode_hash) {
    return { ok: false, error: 'Code secret incorrect' };
  }

  sessionHashMemoryCache.set(cleanId, session.passcode_hash);
  return { ok: true, session };
}

/**
 * Sauvegarde en continu la progression (question en cours + réponses) dans Supabase
 * afin de permettre la reprise sur n'importe quel appareil après saisie du code secret.
 */
export async function saveVoterCloudDraft({ voter_id, voter_name, current_step, answers }) {
  const cleanId = String(voter_id || '').trim();
  if (!cleanId) return { ok: false };

  let hash = sessionHashMemoryCache.get(cleanId);
  if (!hash) {
    const existing = await getVoterSession(cleanId);
    hash = existing ? existing.passcode_hash : null;
  }
  if (!hash) return { ok: false, noSession: true };

  const record = {
    voter_id: cleanId,
    voter_name: String(voter_name || cleanId).trim(),
    passcode_hash: hash,
    current_step: typeof current_step === 'number' ? current_step : 0,
    answers: (answers && typeof answers === 'object') ? { ...answers } : {},
    updated_at: new Date().toISOString()
  };

  return persistVoterSessionRecord(record);
}

/**
 * Réinitialise le code secret (et le brouillon) d'un votant — filet de sécurité Admin
 * ou nettoyage automatique après scellement définitif du bulletin.
 */
export async function resetVoterSession(voterId) {
  const cleanId = String(voterId || '').trim();
  if (!cleanId) return { ok: false };

  removeLocalSession(cleanId);
  try {
    localStorage.removeItem(`gates_awards_2026_draft_${cleanId}`);
    const rawGlobal = localStorage.getItem('gates_2026_vote_draft');
    if (rawGlobal) {
      const parsed = JSON.parse(rawGlobal);
      if (parsed && parsed.voter && parsed.voter.id === cleanId) {
        localStorage.removeItem('gates_2026_vote_draft');
      }
    }
  } catch (_) {}

  const backend = await detectVoterSessionsBackend();
  if (backend === 'local') {
    return { ok: true, source: 'local' };
  }

  try {
    if (backend === 'table') {
      const url = `${getBaseUrl()}/rest/v1/voter_sessions?voter_id=eq.${encodeURIComponent(cleanId)}`;
      const res = await fetch(url, { method: 'DELETE', headers: getHeaders() });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { ok: true, source: 'supabase' };
    }

    const settingKey = `${SESSION_SETTINGS_PREFIX}${cleanId}`;
    const url = `${getBaseUrl()}/rest/v1/ceremony_settings?on_conflict=key`;
    const res = await fetch(url, {
      method: 'POST',
      headers: getHeaders({ Prefer: 'resolution=merge-duplicates,return=representation' }),
      body: JSON.stringify({
        key: settingKey,
        value: { reset: true, voter_id: cleanId, passcode_hash: null, current_step: 0, answers: {} },
        updated_at: new Date().toISOString()
      })
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return { ok: true, source: 'supabase' };
  } catch (err) {
    console.warn('[Supabase] resetVoterSession error:', err);
    return { ok: false, error: err.message };
  }
}
