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
