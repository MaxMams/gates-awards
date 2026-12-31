/* =========================================================================
   TABLEAU DE BORD ORGANISATEUR (ADMIN) & RÉVÉLATION DES RÉSULTATS PUBLICS
   Accès discret via bouton ADMIN (footer) ou ?admin=1 — protégé par mot de passe
   ========================================================================= */

import { NOMINEES } from '../data/nominees.js';
import { VOTE_CHAPTERS } from '../data/questions.js';
import {
  SUPABASE_CONFIG,
  isSupabaseConfigured,
  fetchAllVotes,
  deleteVoterBallot,
  getResultsRevealState,
  setResultsRevealState,
  fetchAllVoterSessions,
  resetVoterSession
} from '../engine/supabase.js';
import { computeCeremonyResults } from '../engine/results.js';

const ADMIN_SESSION_KEY = 'gates_awards_2026_admin_auth_v1';

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDateFr(iso) {
  if (!iso) return 'À l’instant';
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return 'Date inconnue';
    return d.toLocaleString('fr-FR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit'
    });
  } catch (_) {
    return 'Date inconnue';
  }
}

function formatDisplayName(rawName = '') {
  return String(rawName)
    .toLowerCase()
    .replace(/(^|[\s-])([a-zà-öø-ÿ])/g, (m, sep, chr) => sep + chr.toUpperCase());
}

export function createAdminManager({ getNomineePhotoUrls, showToast, onVoteChanged, onLaunchCeremony, onLaunchDemoVote }) {
  let authModalEl = null;
  let adminOverlayEl = null;
  let publicResultsEl = null;
  let activeTab = 'tracker'; // 'tracker' | 'podium' | 'categories'
  let antiSpoilActive = true; // Activé par défaut pour ne jamais spoiler l'organisateur
  let categoryFilterChapter = 'all';
  let categorySearch = '';
  let cachedVotes = [];
  let cachedSessions = [];
  let cachedRevealed = false;
  let pendingResetVoterId = null;
  let pendingResetCodeVoterId = null;

  function isAuthenticated() {
    try {
      return sessionStorage.getItem(ADMIN_SESSION_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function setAuthenticated(val) {
    try {
      if (val) sessionStorage.setItem(ADMIN_SESSION_KEY, '1');
      else sessionStorage.removeItem(ADMIN_SESSION_KEY);
    } catch (_) {}
  }

  function buildInviteUrl(voterKey) {
    const base = `${window.location.origin}${window.location.pathname}`;
    return `${base}?voter=${encodeURIComponent(voterKey)}`;
  }

  async function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(text);
        return true;
      }
    } catch (_) {}
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      document.execCommand('copy');
      ta.remove();
      return true;
    } catch (_) {
      return false;
    }
  }

  /* --- 1. Modale Mot de Passe Organisateur --- */

  function ensureAuthModal() {
    if (authModalEl) return authModalEl;
    authModalEl = document.createElement('div');
    authModalEl.id = 'modal-admin-auth';
    authModalEl.className = 'modal-backdrop modal-admin-auth';
    authModalEl.setAttribute('aria-hidden', 'true');
    authModalEl.setAttribute('role', 'dialog');
    authModalEl.setAttribute('aria-modal', 'true');
    authModalEl.innerHTML = `
      <div class="modal-card admin-auth-card">
        <div class="modal-head">
          <div>
            <p class="modal-eyebrow">Accès Restreint · Organisateur</p>
            <h3 class="modal-title">Panneau Admin</h3>
          </div>
          <button type="button" id="btn-admin-auth-close" class="btn-close-modal" aria-label="Fermer">✕</button>
        </div>
        <form id="admin-auth-form" class="admin-auth-form">
          <label for="admin-pwd-input" class="admin-auth-label">Mot de passe organisateur</label>
          <input
            type="password"
            id="admin-pwd-input"
            class="admin-auth-input"
            placeholder="Entrez le code secret..."
            autocomplete="current-password"
            required
          />
          <p id="admin-auth-error" class="admin-auth-error is-hidden">Code incorrect. Réessayez.</p>
          <div class="admin-auth-actions">
            <button type="button" id="btn-admin-auth-cancel" class="btn-muted-sm">Annuler</button>
            <button type="submit" class="btn-passer-vote admin-auth-submit">
              <span>Déverrouiller</span>
              <span>→</span>
            </button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(authModalEl);

    const closeBtn = document.getElementById('btn-admin-auth-close');
    const cancelBtn = document.getElementById('btn-admin-auth-cancel');
    const form = document.getElementById('admin-auth-form');
    const input = document.getElementById('admin-pwd-input');
    const errEl = document.getElementById('admin-auth-error');

    const closeAuth = () => {
      authModalEl.classList.remove('open');
      authModalEl.setAttribute('aria-hidden', 'true');
      if (!document.querySelector('.modal-backdrop.open') && !isAdminOpen()) {
        document.body.classList.remove('modal-open');
      }
    };

    closeBtn.addEventListener('click', closeAuth);
    cancelBtn.addEventListener('click', closeAuth);
    authModalEl.addEventListener('click', (e) => {
      if (e.target === authModalEl) closeAuth();
    });

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const entered = String(input.value || '').trim();
      const expected = String(SUPABASE_CONFIG.ADMIN_PASSWORD || '16Maximemameri@').trim();
      if (entered === expected) {
        errEl.classList.add('is-hidden');
        input.value = '';
        setAuthenticated(true);
        closeAuth();
        await openAdminDashboard();
      } else {
        errEl.classList.remove('is-hidden');
        input.focus();
        input.select();
      }
    });

    return authModalEl;
  }

  function openAuthOrDashboard() {
    if (isAuthenticated()) {
      openAdminDashboard();
      return;
    }
    const modal = ensureAuthModal();
    const input = document.getElementById('admin-pwd-input');
    const errEl = document.getElementById('admin-auth-error');
    if (errEl) errEl.classList.add('is-hidden');
    if (input) input.value = '';
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    setTimeout(() => { if (input) input.focus(); }, 120);
  }

  /* --- 2. Panneau Admin Plein Écran --- */

  function ensureAdminOverlay() {
    if (adminOverlayEl) return adminOverlayEl;
    adminOverlayEl = document.createElement('section');
    adminOverlayEl.id = 'admin-overlay';
    adminOverlayEl.className = 'admin-overlay';
    adminOverlayEl.setAttribute('aria-hidden', 'true');
    adminOverlayEl.setAttribute('aria-label', 'Tableau de bord Organisateur');
    document.body.appendChild(adminOverlayEl);
    return adminOverlayEl;
  }

  function renderAvatarHtml(nominee, photoUrls) {
    const idx = NOMINEES.findIndex((n) => n.key === nominee.key);
    const photo = idx >= 0 && photoUrls ? photoUrls[idx] : null;
    const initial = (nominee.name || '?').charAt(0).toUpperCase();
    return `
      <span class="admin-avatar ${photo ? 'has-photo' : ''}">
        ${photo ? `<img src="${photo}" alt="${escapeHtml(nominee.name)}" />` : ''}
        <span class="admin-avatar-mono">${escapeHtml(initial)}</span>
      </span>
    `;
  }

  function renderPodiumAndRankingHtml(results, photoUrls, { isPublic = false } = {}) {
    if (results.totalVoters === 0) {
      return `
        <div class="admin-empty-panel">
          <p class="admin-empty-ico">🏆</p>
          <p class="admin-empty-title">Aucun vote enregistré pour le moment</p>
          <p class="admin-empty-sub">Le classement général, le podium et le Grand Gâté d’Or apparaîtront ici dès le premier bulletin scellé.</p>
        </div>
      `;
    }

    const gateOrHtml = results.gateOr.length
      ? `
        <div class="results-gateor-card">
          <p class="results-gateor-eyebrow">👑 Grand Gâté d’Or 2026 ${results.gateOr.length > 1 ? '· Ex-Æquo' : ''}</p>
          <div class="results-gateor-winners">
            ${results.gateOr.map((w) => {
              const nom = NOMINEES[w.index];
              return `
                <div class="results-gateor-person">
                  ${renderAvatarHtml(nom, photoUrls)}
                  <div>
                    <h3 class="results-gateor-name">${escapeHtml(formatDisplayName(w.name))}</h3>
                    <p class="results-gateor-stat"><strong>${w.trophies}</strong> trophée${w.trophies > 1 ? 's' : ''} remporté${w.trophies > 1 ? 's' : ''} · ${w.rawVotes} voix au total</p>
                  </div>
                </div>
              `;
            }).join('')}
          </div>
          <p class="results-gateor-note">Attribué automatiquement au membre ayant remporté le plus grand nombre de catégories sur les ${results.totalQuestions} awards (${results.totalVoters} votant${results.totalVoters > 1 ? 's' : ''}).</p>
        </div>
      `
      : '';

    const podiumOrder = [1, 0, 2]; // Argent à gauche, Or au centre, Bronze à droite
    const podiumCardsHtml = podiumOrder.map((rankIdx) => {
      const entry = results.podium[rankIdx];
      if (!entry) return '';
      const nom = NOMINEES[entry.index];
      const medals = ['🥇 1er', '🥈 2ᵉ', '🥉 3ᵉ'];
      return `
        <div class="results-podium-col rank-${rankIdx + 1}">
          <span class="results-podium-medal">${medals[rankIdx]}</span>
          ${renderAvatarHtml(nom, photoUrls)}
          <p class="results-podium-name">${escapeHtml(formatDisplayName(entry.name))}</p>
          <p class="results-podium-score">${entry.trophies} <span>trophée${entry.trophies > 1 ? 's' : ''}</span></p>
          <p class="results-podium-raw">${entry.rawVotes} voix</p>
        </div>
      `;
    }).join('');

    const tableRowsHtml = results.ranking.map((entry, pos) => {
      const nom = NOMINEES[entry.index];
      const maxTrophies = Math.max(1, results.ranking[0]?.trophies || 1);
      const barPct = Math.round((entry.trophies / maxTrophies) * 100);
      return `
        <div class="results-rank-row ${pos === 0 && entry.trophies > 0 ? 'is-leader' : ''}">
          <span class="results-rank-pos">#${pos + 1}</span>
          ${renderAvatarHtml(nom, photoUrls)}
          <div class="results-rank-info">
            <div class="results-rank-top">
              <span class="results-rank-name">${escapeHtml(formatDisplayName(entry.name))}</span>
              <span class="results-rank-pts"><strong>${entry.trophies}</strong> trophée${entry.trophies > 1 ? 's' : ''} <small>(${entry.rawVotes} voix)</small></span>
            </div>
            <div class="results-rank-bar-track"><div class="results-rank-bar-fill" style="width:${barPct}%"></div></div>
          </div>
        </div>
      `;
    }).join('');

    return `
      ${gateOrHtml}
      <div class="results-podium-grid">${podiumCardsHtml}</div>
      <div class="admin-panel-box">
        <div class="admin-panel-head">
          <h4 class="admin-panel-title">${isPublic ? 'Classement Général Officiel' : 'Classement Complet (10 nominés)'}</h4>
          <span class="admin-panel-count">${results.totalVoters} / ${results.totalMembers} votants</span>
        </div>
        <div class="results-rank-list">${tableRowsHtml}</div>
      </div>
    `;
  }

  function renderCategoriesHtml(results) {
    const filtered = results.categories.filter((cat) => {
      if (categoryFilterChapter !== 'all' && cat.chapter !== categoryFilterChapter) return false;
      if (categorySearch.trim()) {
        const needle = categorySearch.trim().toLowerCase();
        const hay = `${cat.index} ${cat.title} ${cat.badge} ${cat.winningOptions.map((o) => o.label).join(' ')}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      return true;
    });

    const chapBtns = [
      { id: 'all', label: `Toutes (${results.totalQuestions})` },
      ...VOTE_CHAPTERS.map((c) => ({
        id: c.id,
        label: `${c.short} (${results.categories.filter((x) => x.chapter === c.id).length})`
      }))
    ];

    const listHtml = filtered.map((cat) => {
      const winnerSummary = cat.winningOptions.length
        ? cat.winningOptions.map((o) => escapeHtml(o.label)).join(' · ')
        : 'En attente de votes';
      const barsHtml = cat.breakdown.slice(0, 5).map((opt, idx) => `
        <div class="cat-res-opt ${idx === 0 && opt.count === cat.topCount ? 'is-win' : ''}">
          <div class="cat-res-opt-row">
            <span class="cat-res-opt-lbl">${escapeHtml(opt.label)}</span>
            <span class="cat-res-opt-val">${opt.count} voix (${opt.pct}%)</span>
          </div>
          <div class="cat-res-bar-track"><div class="cat-res-bar-fill" style="width:${opt.pct}%"></div></div>
        </div>
      `).join('');

      return `
        <article class="cat-res-card">
          <div class="cat-res-head">
            <span class="cat-res-num">#${cat.index} · ${escapeHtml(cat.chapterShort)}</span>
            <span class="cat-res-total">${cat.totalAnswers} réponse${cat.totalAnswers > 1 ? 's' : ''}</span>
          </div>
          <h5 class="cat-res-title">${escapeHtml(cat.title)}</h5>
          <p class="cat-res-winner ${cat.winningOptions.length ? '' : 'is-empty'}">
            ${cat.isTie ? '⚖️ Égalité : ' : '🏆 '}<span>${winnerSummary}</span>
          </p>
          ${barsHtml ? `<div class="cat-res-bars">${barsHtml}</div>` : ''}
        </article>
      `;
    }).join('');

    return `
      <div class="cat-res-toolbar">
        <div class="cat-res-filters">
          ${chapBtns.map((b) => `
            <button type="button" class="cat-filter-pill ${categoryFilterChapter === b.id ? 'active' : ''}" data-cat-chap="${b.id}">${escapeHtml(b.label)}</button>
          `).join('')}
        </div>
        <input
          type="search"
          id="admin-cat-search"
          class="admin-cat-search"
          placeholder="Rechercher une catégorie ou un nominé..."
          value="${escapeHtml(categorySearch)}"
        />
      </div>
      <div class="cat-res-grid">
        ${listHtml || '<p class="admin-empty-sub">Aucune catégorie ne correspond à ce filtre.</p>'}
      </div>
    `;
  }

  function renderAdminDashboard() {
    const overlay = ensureAdminOverlay();
    const photoUrls = getNomineePhotoUrls ? getNomineePhotoUrls() : [];
    const results = computeCeremonyResults(cachedVotes);

    const voteByVoterId = new Map();
    cachedVotes.forEach((v) => {
      if (v && v.voter_id) voteByVoterId.set(v.voter_id, v);
    });

    const sessionByVoterId = new Map();
    cachedSessions.forEach((s) => {
      if (s && s.voter_id) sessionByVoterId.set(s.voter_id, s);
    });

    const votedMembers = NOMINEES.filter((n) => voteByVoterId.has(n.key));
    const pendingMembers = NOMINEES.filter((n) => !voteByVoterId.has(n.key));
    const pctDone = Math.round((votedMembers.length / NOMINEES.length) * 100);
    const sbLive = isSupabaseConfigured();

    let bodyHtml = '';

    if (activeTab === 'tracker') {
      const votedHtml = votedMembers.length
        ? votedMembers.map((nom) => {
          const rec = voteByVoterId.get(nom.key);
          const answeredCount = rec && rec.answers ? Object.keys(rec.answers).length : 0;
          const isConfirming = pendingResetVoterId === nom.key;
          return `
            <div class="admin-voter-row is-voted">
              <div class="admin-voter-left">
                ${renderAvatarHtml(nom, photoUrls)}
                <div class="admin-voter-meta">
                  <p class="admin-voter-name">${escapeHtml(formatDisplayName(nom.name))}</p>
                  <p class="admin-voter-sub">
                    <span class="status-badge is-green">✅ Voté</span>
                    <span>${escapeHtml(formatDateFr(rec.created_at))} · ${answeredCount}/${results.totalQuestions}</span>
                  </p>
                </div>
              </div>
              <div class="admin-voter-actions">
                ${isConfirming ? `
                  <button type="button" class="btn-danger-sm" data-confirm-reset="${escapeHtml(nom.key)}">Confirmer</button>
                  <button type="button" class="btn-muted-sm" data-cancel-reset="1">Annuler</button>
                ` : `
                  <button type="button" class="btn-muted-sm btn-reset-voter" data-ask-reset="${escapeHtml(nom.key)}">↺ Réinitialiser ce vote</button>
                `}
              </div>
            </div>
          `;
        }).join('')
        : '<p class="admin-list-empty">Aucun bulletin reçu pour le moment.</p>';

      const pendingHtml = pendingMembers.length
        ? pendingMembers.map((nom) => {
          const hasPasscode = sessionByVoterId.has(nom.key);
          const isConfirmingCodeReset = pendingResetCodeVoterId === nom.key;
          return `
            <div class="admin-voter-row is-pending">
              <div class="admin-voter-left">
                ${renderAvatarHtml(nom, photoUrls)}
                <div class="admin-voter-meta">
                  <p class="admin-voter-name">${escapeHtml(formatDisplayName(nom.name))}</p>
                  <p class="admin-voter-sub">
                    <span class="status-badge is-orange">⏳ En attente</span>
                    <span>${hasPasscode ? '🔒 Code secret défini' : 'N’a pas encore commencé'}</span>
                  </p>
                </div>
              </div>
              <div class="admin-voter-actions">
                ${isConfirmingCodeReset ? `
                  <button type="button" class="btn-danger-sm" data-confirm-reset-code="${escapeHtml(nom.key)}">Confirmer</button>
                  <button type="button" class="btn-muted-sm" data-cancel-reset-code="1">Annuler</button>
                ` : `
                  <button type="button" class="btn-muted-sm" data-ask-reset-code="${escapeHtml(nom.key)}" title="Efface le code secret si ce votant l'a oublié (sans afficher ses réponses)">🔑 Réinitialiser le code</button>
                  <button type="button" class="btn-gold-sm" data-copy-invite="${escapeHtml(nom.key)}">🔗 Copier le lien</button>
                `}
              </div>
            </div>
          `;
        }).join('')
        : '<p class="admin-list-empty is-complete">🎉 Tous les membres ont voté ! Les 10 bulletins sont scellés.</p>';

      bodyHtml = `
        <div class="admin-tracker-grid">
          <div class="admin-panel-box">
            <div class="admin-panel-head">
              <h4 class="admin-panel-title">Ont déjà voté</h4>
              <span class="status-badge is-green">${votedMembers.length} / ${NOMINEES.length}</span>
            </div>
            <div class="admin-voter-list">${votedHtml}</div>
          </div>

          <div class="admin-panel-box">
            <div class="admin-panel-head">
              <h4 class="admin-panel-title">N’ont pas encore voté</h4>
              <span class="status-badge is-orange">${pendingMembers.length} restant${pendingMembers.length > 1 ? 's' : ''}</span>
            </div>
            <div class="admin-voter-list">${pendingHtml}</div>
          </div>
        </div>
      `;
    } else if (antiSpoilActive) {
      bodyHtml = `
        <div class="admin-antispoil-shield">
          <div class="admin-antispoil-ico" aria-hidden="true">🙈</div>
          <p class="modal-eyebrow">Protection Organisateur · Zéro Spoil</p>
          <h3 class="admin-antispoil-title">Anti-Spoil activé</h3>
          <p class="admin-antispoil-desc">
            Les résultats sont masqués pour vous garder la surprise jusqu’à la cérémonie !
          </p>
          <div class="admin-antispoil-actions">
            <button type="button" id="btn-back-to-tracker" class="btn-gold-sm">← Retour au Suivi des votants</button>
            <button type="button" id="btn-unlock-antispoil" class="btn-danger-sm">
              👁️ Déverrouiller quand même (Attention au spoil)
            </button>
          </div>
        </div>
      `;
    } else if (activeTab === 'podium') {
      bodyHtml = renderPodiumAndRankingHtml(results, photoUrls, { isPublic: false });
    } else {
      bodyHtml = renderCategoriesHtml(results);
    }

    overlay.innerHTML = `
      <div class="admin-shell">
        <header class="admin-topbar">
          <div>
            <p class="modal-eyebrow">Tableau de Bord Organisateur · Édition 4</p>
            <h2 class="admin-title">Suivi des Votes & Résultats Live</h2>
          </div>
          <div class="admin-topbar-actions">
            <span class="admin-db-pill ${sbLive ? 'is-live' : 'is-local'}" title="${sbLive ? 'Base Supabase active' : 'Mode localStorage (renseignez SUPABASE_URL et SUPABASE_ANON_KEY dans js/engine/supabase.js)'}">
              ${sbLive ? '🟢 Supabase Live' : '🟡 Mode Local'}
            </span>
            <button type="button" id="btn-admin-launch-demo-intro" class="btn-gold-sm" title="Simuler l’Intro rythmée + Apparition Yohann + Musique des résultats (votes fictifs)">
              🎬 Simuler Intro Cérémonie
            </button>
            <button type="button" id="btn-admin-launch-demo-buzzer" class="btn-gold-sm" title="Tester le Buzzer Live (Espace + Musique Suspense + Golden Buzzer + Feux d'artifice + Choix du duo) en mode Démo">
              🔴 Simuler Buzzer Épreuve
            </button>
            <button type="button" id="btn-admin-launch-demo-bonus" class="btn-gold-sm" title="Simuler l’Épreuve Bonus Course d’Orientation (+1 pt duo) puis la Finale avec votes fictifs">
              🧭 Simuler Épreuve Bonus
            </button>
            <button type="button" id="btn-admin-launch-demo-ceremony" class="btn-gold-sm" title="Simuler la Cérémonie & la Finale Gâté d'Or avec votes fictifs">
              🎭 Simuler la Finale
            </button>
            <button type="button" id="btn-admin-launch-ceremony" class="btn-passer-vote" style="padding:8px 16px;font-size:10px;">
              <span>Lancer la Cérémonie 🏆</span>
            </button>
            <button type="button" id="btn-admin-refresh" class="btn-gold-sm">↺ Actualiser</button>
            <button type="button" id="btn-admin-logout" class="btn-muted-sm">Déconnexion</button>
            <button type="button" id="btn-admin-close" class="btn-proof-close" aria-label="Fermer">✕ Fermer</button>
          </div>
        </header>

        <section class="admin-kpi-strip">
          <div class="admin-kpi-card admin-kpi-progress">
            <div class="admin-kpi-top">
              <span class="admin-kpi-lbl">Statut des votes en temps réel</span>
              <span class="admin-kpi-big"><strong>${votedMembers.length}</strong> / ${NOMINEES.length} votes reçus</span>
            </div>
            <div class="admin-progress-track">
              <div class="admin-progress-fill" style="width:${pctDone}%"></div>
            </div>
            <p class="admin-kpi-hint">${pendingMembers.length === 0 ? 'Tous les bulletins sont scellés — prêt pour la cérémonie !' : `${pendingMembers.length} participant${pendingMembers.length > 1 ? 's' : ''} encore attendu${pendingMembers.length > 1 ? 's' : ''}.`}</p>
          </div>

          <div class="admin-kpi-card admin-kpi-reveal">
            <div class="admin-reveal-copy">
              <span class="admin-kpi-lbl">Visibilité des résultats</span>
              <p class="admin-reveal-status ${cachedRevealed ? 'is-open' : ''}">
                ${cachedRevealed ? '🏆 Résultats ouverts au public' : '🔒 Mode Suspense actif (résultats masqués)'}
              </p>
              <p class="admin-kpi-hint">
                ${cachedRevealed
                  ? `Les participants peuvent consulter le podium, le Gâté d’Or et les ${results.totalQuestions} catégories.`
                  : 'Les participants voient uniquement « Bulletin scellé — Résultats révélés lors de la cérémonie ».'}
              </p>
            </div>
            <label class="admin-toggle-wrap">
              <input type="checkbox" id="chk-admin-reveal" ${cachedRevealed ? 'checked' : ''} />
              <span class="admin-toggle-slider"></span>
              <span class="admin-toggle-text">Ouvrir les résultats au public</span>
            </label>
          </div>
        </section>

        <div class="admin-antispoil-bar ${antiSpoilActive ? 'is-protected' : 'is-unlocked'}">
          <label class="admin-toggle-wrap admin-antispoil-toggle">
            <input type="checkbox" id="chk-admin-antispoil" ${antiSpoilActive ? 'checked' : ''} />
            <span class="admin-toggle-slider"></span>
            <span class="admin-toggle-text">
              ${antiSpoilActive
                ? '🙈 Mode Anti-Spoil Actif (Ne pas me spoiler les résultats)'
                : '👁️ Mode Anti-Spoil désactivé (Résultats visibles dans cet espace)'}
            </span>
          </label>
          <span class="admin-antispoil-badge">
            ${antiSpoilActive ? `🔒 Podium & ${results.totalQuestions} catégories verrouillés` : '⚠️ Attention au spoil'}
          </span>
        </div>

        <nav class="admin-tabs" role="tablist">
          <button type="button" class="admin-tab ${activeTab === 'tracker' ? 'active' : ''}" data-admin-tab="tracker">
            Suivi des votants (${votedMembers.length}/${NOMINEES.length})
          </button>
          <button type="button" class="admin-tab ${activeTab === 'podium' ? 'active' : ''} ${antiSpoilActive ? 'is-locked' : ''}" data-admin-tab="podium">
            ${antiSpoilActive ? '🔒 ' : '👑 '}Podium & Gâté d’Or
          </button>
          <button type="button" class="admin-tab ${activeTab === 'categories' ? 'active' : ''} ${antiSpoilActive ? 'is-locked' : ''}" data-admin-tab="categories">
            ${antiSpoilActive ? '🔒 ' : ''}Classement des ${results.totalQuestions} catégories
          </button>
        </nav>

        <div class="admin-body">
          ${bodyHtml}
        </div>
      </div>
    `;

    // Bindings
    document.getElementById('btn-admin-launch-demo-intro')?.addEventListener('click', () => {
      if (onLaunchCeremony) onLaunchCeremony({ demo: true, startWithIntro: true });
    });
    document.getElementById('btn-admin-launch-demo-buzzer')?.addEventListener('click', () => {
      if (onLaunchCeremony) onLaunchCeremony({ demo: true, startAtBuzzer: true });
    });
    document.getElementById('btn-admin-launch-demo-bonus')?.addEventListener('click', () => {
      if (onLaunchCeremony) onLaunchCeremony({ demo: true, startAtBonus: true });
    });
    document.getElementById('btn-admin-launch-demo-ceremony')?.addEventListener('click', () => {
      if (onLaunchCeremony) onLaunchCeremony({ demo: true, startAtFinale: true });
    });
    document.getElementById('btn-admin-launch-ceremony')?.addEventListener('click', () => {
      if (onLaunchCeremony) onLaunchCeremony({ demo: false, startWithIntro: true });
    });
    document.getElementById('btn-admin-close')?.addEventListener('click', closeAdminDashboard);
    document.getElementById('btn-admin-logout')?.addEventListener('click', () => {
      setAuthenticated(false);
      closeAdminDashboard();
      showToast('Session admin verrouillée');
    });
    document.getElementById('btn-admin-refresh')?.addEventListener('click', async () => {
      await refreshAdminData();
      showToast('Données actualisées');
    });

    const antiSpoilChk = document.getElementById('chk-admin-antispoil');
    if (antiSpoilChk) {
      antiSpoilChk.addEventListener('change', () => {
        antiSpoilActive = antiSpoilChk.checked;
        if (antiSpoilActive) activeTab = 'tracker';
        renderAdminDashboard();
        showToast(antiSpoilActive ? '🙈 Mode Anti-Spoil activé' : '👁️ Résultats déverrouillés dans le panneau Admin');
      });
    }

    document.getElementById('btn-unlock-antispoil')?.addEventListener('click', () => {
      antiSpoilActive = false;
      renderAdminDashboard();
      showToast('👁️ Résultats déverrouillés — attention au spoil !');
    });

    document.getElementById('btn-back-to-tracker')?.addEventListener('click', () => {
      activeTab = 'tracker';
      renderAdminDashboard();
    });

    const revealChk = document.getElementById('chk-admin-reveal');
    if (revealChk) {
      revealChk.addEventListener('change', async () => {
        const nextState = revealChk.checked;
        cachedRevealed = nextState;
        const res = await setResultsRevealState(nextState);
        updateHubPublicResultsButton(nextState);
        renderAdminDashboard();
        if (onVoteChanged) onVoteChanged();
        showToast(
          res.ok
            ? (nextState ? '🏆 Résultats ouverts au public !' : '🔒 Résultats masqués (mode suspense)')
            : 'Erreur lors de la mise à jour'
        );
      });
    }

    overlay.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeTab = btn.dataset.adminTab;
        pendingResetVoterId = null;
        renderAdminDashboard();
      });
    });

    overlay.querySelectorAll('[data-ask-reset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pendingResetVoterId = btn.dataset.askReset;
        renderAdminDashboard();
      });
    });

    overlay.querySelectorAll('[data-cancel-reset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pendingResetVoterId = null;
        renderAdminDashboard();
      });
    });

    overlay.querySelectorAll('[data-confirm-reset]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const voterId = btn.dataset.confirmReset;
        pendingResetVoterId = null;
        const res = await deleteVoterBallot(voterId);
        if (res.ok) {
          await refreshAdminData();
          if (onVoteChanged) onVoteChanged();
          showToast(`Vote de ${formatDisplayName(voterId)} réinitialisé`);
        } else {
          showToast('Impossible de réinitialiser ce vote');
        }
      });
    });

    overlay.querySelectorAll('[data-ask-reset-code]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pendingResetCodeVoterId = btn.dataset.askResetCode;
        renderAdminDashboard();
      });
    });

    overlay.querySelectorAll('[data-cancel-reset-code]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pendingResetCodeVoterId = null;
        renderAdminDashboard();
      });
    });

    overlay.querySelectorAll('[data-confirm-reset-code]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const voterId = btn.dataset.confirmResetCode;
        pendingResetCodeVoterId = null;
        const res = await resetVoterSession(voterId);
        if (res && res.ok) {
          await refreshAdminData();
          showToast(`🔑 Code secret réinitialisé pour ${formatDisplayName(voterId)}`);
        } else {
          showToast('Impossible de réinitialiser ce code secret');
        }
      });
    });

    overlay.querySelectorAll('[data-copy-invite]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const key = btn.dataset.copyInvite;
        const nom = NOMINEES.find((n) => n.key === key);
        const link = buildInviteUrl(key);
        const ok = await copyText(link);
        showToast(ok ? `Lien d’invitation copié pour ${formatDisplayName(nom ? nom.name : key)}` : link);
      });
    });

    overlay.querySelectorAll('[data-cat-chap]').forEach((btn) => {
      btn.addEventListener('click', () => {
        categoryFilterChapter = btn.dataset.catChap;
        renderAdminDashboard();
      });
    });

    const searchInput = document.getElementById('admin-cat-search');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        categorySearch = e.target.value;
        const pos = e.target.selectionStart;
        renderAdminDashboard();
        const reInput = document.getElementById('admin-cat-search');
        if (reInput) {
          reInput.focus();
          try { reInput.setSelectionRange(pos, pos); } catch (_) {}
        }
      });
    }
  }

  async function refreshAdminData() {
    const [votes, revealed, sessions] = await Promise.all([
      fetchAllVotes(),
      getResultsRevealState(),
      fetchAllVoterSessions()
    ]);
    cachedVotes = votes;
    cachedRevealed = revealed;
    cachedSessions = sessions || [];
    updateHubPublicResultsButton(revealed);
    if (isAdminOpen()) {
      renderAdminDashboard();
    }
  }

  async function openAdminDashboard() {
    // Par défaut à l'ouverture : toujours Suivi des votants + Anti-Spoil actif
    activeTab = 'tracker';
    antiSpoilActive = true;
    pendingResetVoterId = null;
    const overlay = ensureAdminOverlay();
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    await refreshAdminData();
    renderAdminDashboard();
  }

  function closeAdminDashboard() {
    if (!adminOverlayEl) return;
    adminOverlayEl.classList.remove('open');
    adminOverlayEl.setAttribute('aria-hidden', 'true');
    pendingResetVoterId = null;
    if (!document.querySelector('.modal-backdrop.open') && !document.getElementById('vote-overlay')?.classList.contains('open')) {
      document.body.classList.remove('modal-open');
    }
  }

  function isAdminOpen() {
    return Boolean(adminOverlayEl && adminOverlayEl.classList.contains('open'));
  }

  /* --- 3. Vue Publique des Résultats (uniquement quand l'Admin a activé la révélation) --- */

  function ensurePublicResultsOverlay() {
    if (publicResultsEl) return publicResultsEl;
    publicResultsEl = document.createElement('section');
    publicResultsEl.id = 'public-results-overlay';
    publicResultsEl.className = 'admin-overlay public-results-overlay';
    publicResultsEl.setAttribute('aria-hidden', 'true');
    publicResultsEl.setAttribute('aria-label', 'Résultats Officiels 2026');
    document.body.appendChild(publicResultsEl);
    return publicResultsEl;
  }

  async function openPublicResults() {
    const revealed = await getResultsRevealState();
    if (!revealed) {
      showToast('Les résultats seront révélés lors de la cérémonie !');
      return;
    }

    const votes = await fetchAllVotes();
    const results = computeCeremonyResults(votes);
    const photoUrls = getNomineePhotoUrls ? getNomineePhotoUrls() : [];
    const overlay = ensurePublicResultsOverlay();

    let publicTab = 'podium';
    const draw = () => {
      overlay.innerHTML = `
        <div class="admin-shell">
          <header class="admin-topbar">
            <div>
              <p class="modal-eyebrow">Cérémonie Officielle · Palmarès 2026</p>
              <h2 class="admin-title">Résultats des Gâtés Awards 2026</h2>
            </div>
            <div class="admin-topbar-actions">
              <button type="button" id="btn-pub-res-close" class="btn-proof-close" aria-label="Fermer">✕ Fermer</button>
            </div>
          </header>

          <nav class="admin-tabs" role="tablist">
            <button type="button" class="admin-tab ${publicTab === 'podium' ? 'active' : ''}" data-pub-tab="podium">
              👑 Podium & Grand Gâté d’Or
            </button>
            <button type="button" class="admin-tab ${publicTab === 'categories' ? 'active' : ''}" data-pub-tab="categories">
              Palmarès des ${results.totalQuestions} catégories
            </button>
          </nav>

          <div class="admin-body">
            ${publicTab === 'podium'
              ? renderPodiumAndRankingHtml(results, photoUrls, { isPublic: true })
              : renderCategoriesHtml(results)}
          </div>
        </div>
      `;

      document.getElementById('btn-pub-res-close')?.addEventListener('click', closePublicResults);
      overlay.querySelectorAll('[data-pub-tab]').forEach((btn) => {
        btn.addEventListener('click', () => {
          publicTab = btn.dataset.pubTab;
          draw();
        });
      });
      overlay.querySelectorAll('[data-cat-chap]').forEach((btn) => {
        btn.addEventListener('click', () => {
          categoryFilterChapter = btn.dataset.catChap;
          draw();
        });
      });
      const searchInput = document.getElementById('admin-cat-search');
      if (searchInput) {
        searchInput.addEventListener('input', (e) => {
          categorySearch = e.target.value;
          const pos = e.target.selectionStart;
          draw();
          const reInput = document.getElementById('admin-cat-search');
          if (reInput) {
            reInput.focus();
            try { reInput.setSelectionRange(pos, pos); } catch (_) {}
          }
        });
      }
    };

    draw();
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closePublicResults() {
    if (!publicResultsEl) return;
    publicResultsEl.classList.remove('open');
    publicResultsEl.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal-backdrop.open') && !document.getElementById('vote-overlay')?.classList.contains('open')) {
      document.body.classList.remove('modal-open');
    }
  }

  function isPublicResultsOpen() {
    return Boolean(publicResultsEl && publicResultsEl.classList.contains('open'));
  }

  function updateHubPublicResultsButton(isRevealed) {
    const btn = document.getElementById('btn-hub-public-results');
    if (btn) btn.classList.toggle('is-hidden', !isRevealed);
  }

  function init() {
    const btnAdmin = document.getElementById('btn-open-admin');
    if (btnAdmin) btnAdmin.addEventListener('click', openAuthOrDashboard);

    const btnPubResults = document.getElementById('btn-hub-public-results');
    if (btnPubResults) btnPubResults.addEventListener('click', openPublicResults);

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        if (isPublicResultsOpen()) {
          e.stopImmediatePropagation();
          closePublicResults();
        } else if (isAdminOpen()) {
          e.stopImmediatePropagation();
          closeAdminDashboard();
        } else if (authModalEl && authModalEl.classList.contains('open')) {
          e.stopImmediatePropagation();
          authModalEl.classList.remove('open');
          authModalEl.setAttribute('aria-hidden', 'true');
          if (!document.querySelector('.modal-backdrop.open') && !isAdminOpen()) {
            document.body.classList.remove('modal-open');
          }
        }
      }
    }, true);

    // Vérifie si les résultats publics sont déjà ouverts pour afficher le bouton sur le Hub
    getResultsRevealState().then((revealed) => {
      cachedRevealed = revealed;
      updateHubPublicResultsButton(revealed);
    });

    // Accès direct via ?admin=1
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get('admin') === '1') {
        setTimeout(() => openAuthOrDashboard(), 350);
      }
    } catch (_) {}
  }

  return {
    init,
    openAuthOrDashboard,
    openAdminDashboard,
    closeAdminDashboard,
    isAdminOpen,
    openPublicResults,
    closePublicResults,
    isPublicResultsOpen,
    refreshAdminData
  };
}
