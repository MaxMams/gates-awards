/* =========================================================================
   UI VOTE — SYSTÈME DE VOTE PAR CHAPITRES (FORMAT A PHOTO · FORMAT B TEXTE)
   Sauvegarde locale automatique + hook prêt pour Supabase
   ========================================================================= */

import { NOMINEES } from '../data/nominees.js';
import { VOTE_CHAPTERS, VOTE_QUESTIONS } from '../data/questions.js';
import {
  restoreQuestionImages,
  loadQuestionIllustration,
  saveChoicePhotoToDB,
  restoreChoicePhotos
} from '../engine/storage.js';
import {
  fetchAllVotes,
  getVoterBallot,
  submitVoterBallot,
  getResultsRevealState,
  getVoterSession,
  createVoterSession,
  verifyVoterPasscode,
  saveVoterCloudDraft
} from '../engine/supabase.js';
import {
  resolveAnswerWinners,
  formatOptionLabel
} from '../engine/results.js';

const VOTE_STORAGE_KEY = 'gates_awards_2026_votes_v1';
const VOTE_DRAFT_KEY = 'gates_2026_vote_draft';
const DEMO_VOTE_DRAFT_KEY = 'gates_2026_demo_vote_draft';
const ACTIVE_VOTER_SESSION_KEY = 'gates_awards_2026_active_voter_v1';

export function readSavedDemoVoteDraft() {
  try {
    const raw = sessionStorage.getItem(DEMO_VOTE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      parsed.mode === 'demo' &&
      parsed.answers &&
      typeof parsed.answers === 'object'
    ) {
      return parsed;
    }
  } catch (_) {}
  return null;
}

export function readSavedVoteDraft() {
  try {
    const raw = localStorage.getItem(VOTE_DRAFT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (
      parsed &&
      parsed.voter &&
      parsed.voter.id &&
      NOMINEES.some((n) => n.key === parsed.voter.id) &&
      parsed.answers &&
      typeof parsed.answers === 'object'
    ) {
      return { ...parsed, mode: 'real' };
    }
  } catch (_) {}
  return null;
}

const ADMIN_AUTH_SESSION_KEY = 'gates_awards_2026_admin_auth_v1';

function isAdminSessionActive() {
  try {
    return sessionStorage.getItem(ADMIN_AUTH_SESSION_KEY) === '1';
  } catch (_) {
    return false;
  }
}

export function readActiveVoteSession() {
  if (isAdminSessionActive()) {
    const demo = readSavedDemoVoteDraft();
    if (demo) return demo;
  }
  return readSavedVoteDraft();
}

const QUESTION_IMAGE_ALIASES = {
  plus_grande_deception_2026: ['deception_2026'],
  plus_gros_changement_2026: ['bouleversement_2026'],
  mvp_soirees_2026: ['mvp_ambianceur_2026'],
  bouc_moustache_2026: ['bouc'],
  pecho_canadiennes_2026: ['canada'],
  meilleur_pate_2026: ['pate'],
  langues_2026: ['langues'],
  mario_kart_2026: ['mario_kart'],
  rocket_league_2026: ['rocket_league'],
  brawl_stars_2026: ['brawl_stars'],
  rainbow_six_siege_2026: ['rainbow_six', 'rainbow_six_siege', 'r6']
};

// Questions 100 % vidéo dont les choix possèdent déjà leurs propres clips (évite tout sondage 404)
const NO_ILLUSTRATION_QUESTION_IDS = new Set([
  'replique_2026',
  'video_2026'
]);

const VISUAL_CHOICE_MEDIA = {
  meilleur_jeu_2026: {
    'Fortnite': 'fortnite_2026',
    'EA FC / FIFA': 'fifa_2026',
    'Mario Kart': 'mario_kart_2026',
    'Minecraft': 'minecraft_2026',
    'Rocket League': 'rocket_league_2026',
    'Brawl Stars': 'brawl_stars_2026',
    'Rainbow Six Siege': 'rainbow_six_siege_2026'
  }
};

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function getDisplayInitial(str = '') {
  const cleaned = String(str).replace(/^[«"'“”‘’(\s]+/, '').trim();
  return (cleaned.charAt(0) || '?').toUpperCase();
}

function formatFirstName(rawName = '') {
  return String(rawName)
    .toLowerCase()
    .replace(/(^|[\s-])([a-zà-öø-ÿ])/g, (m, sep, chr) => sep + chr.toUpperCase());
}

export function createVoteManager({ getNomineePhotoUrls, showToast, audio, onVoteSubmitted, onOpenPublicResults, onLaunchDemoCeremony, onAutoResumeDraft }) {
  const voteOverlay = document.getElementById('vote-overlay');
  const voteIntroScreen = document.getElementById('vote-intro-screen');
  const voteIntroFill = document.getElementById('vote-intro-fill');
  const voteIntroResume = document.getElementById('vote-intro-resume');
  const btnSkipVoteIntro = document.getElementById('btn-skip-vote-intro');
  const btnResetVotes = document.getElementById('btn-reset-votes');
  const btnExitVote = document.getElementById('btn-exit-vote');
  const voteStage = document.getElementById('vote-stage');
  const voteProgressLbl = document.getElementById('vote-progress-lbl');
  const voteProgressFill = document.getElementById('vote-progress-fill');
  const voteChapPill = document.getElementById('vote-chap-pill');
  const voteVoterPill = document.getElementById('vote-voter-pill');
  const btnPasserVote = document.getElementById('btn-passer-vote');
  const btnScrollToVote = document.getElementById('btn-scroll-to-vote');

  let currentVoteStep = 0;
  let showingChapterId = null;
  let votePhase = 'identify'; // 'identify' | 'already_voted' | 'voting' | 'sealed'
  let activeVoter = null; // { id, name }
  let blockedVoter = null; // { id, name, created_at }
  let invitedVoterKey = null;
  let sealedVoterIds = new Set();
  let resultsRevealed = false;
  let voteIntroTimer = null;
  let savedMainScrollY = 0;
  let pendingChoicePhotoId = null;
  let activeProofChoice = null;
  let isDemoMode = false;
  let isVoteTransitioning = false;
  const userVotes = {};
  const questionImages = {};
  const questionImgMeta = {};
  const questionImgProbed = new Map();
  const preloadedUrls = new Set();
  const choicePhotos = {};
  let activeQuestionId = null;

  let proofModalEl = null;
  let passcodeModalEl = null;
  let choicePhotoInputEl = null;
  let cloudSyncTimer = null;
  let passcodePendingResolver = null;

  function preloadImageUrl(url) {
    if (!url || preloadedUrls.has(url)) return;
    preloadedUrls.add(url);
    const img = new Image();
    img.src = url;
  }

  async function probeQuestionMediaFromQuestionsDir(qId) {
    if (!qId || NO_ILLUSTRATION_QUESTION_IDS.has(qId)) return null;
    if (questionImgProbed.has(qId)) return questionImgProbed.get(qId);

    // Teste d'abord l'alias exact (ex. bouc.jpg, canada.jpg, pate.jpg) pour garantir 0 erreur 404
    const aliases = QUESTION_IMAGE_ALIASES[qId] || [];
    const bases = aliases.length ? [...aliases, qId] : [qId];
    const exts = ['jpg', 'png', 'jpeg', 'webp'];
    let found = null;

    outer: for (const base of bases) {
      for (const ext of exts) {
        const url = `./questions/${base}.${ext}`;
        try {
          const res = await fetch(url, { method: 'HEAD' });
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (res.ok && !ct.includes('text/html')) {
            found = url;
            break outer;
          }
        } catch (_) {}
      }
    }

    questionImgProbed.set(qId, found);
    if (found) preloadImageUrl(found);
    return found;
  }

  function detectImageOrientation(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        resolve({
          ok: true,
          isPortrait: img.naturalHeight > img.naturalWidth
        });
      };
      img.onerror = () => resolve({ ok: false, isPortrait: false });
      img.src = url;
    });
  }

  function ensureChoicePhotoInput() {
    if (choicePhotoInputEl) return choicePhotoInputEl;
    const existing = document.getElementById('hidden-choice-photo-input');
    if (existing) {
      choicePhotoInputEl = existing;
    } else {
      choicePhotoInputEl = document.createElement('input');
      choicePhotoInputEl.type = 'file';
      choicePhotoInputEl.id = 'hidden-choice-photo-input';
      choicePhotoInputEl.className = 'sr-file';
      choicePhotoInputEl.accept = 'image/*,.jpg,.jpeg,.png,.webp';
      document.body.appendChild(choicePhotoInputEl);
    }

    if (!choicePhotoInputEl.dataset.bound) {
      choicePhotoInputEl.dataset.bound = '1';
      choicePhotoInputEl.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (file && pendingChoicePhotoId) {
          const prev = choicePhotos[pendingChoicePhotoId];
          if (prev && prev.startsWith('blob:')) URL.revokeObjectURL(prev);
          const url = URL.createObjectURL(file);
          choicePhotos[pendingChoicePhotoId] = url;
          await saveChoicePhotoToDB(pendingChoicePhotoId, file);
          pendingChoicePhotoId = null;
          if (isOpen() && !showingChapterId && !isVoteTransitioning) {
            renderVoteStep();
          }
          showToast('Photo souvenir sauvegardée');
        }
      });
    }
    return choicePhotoInputEl;
  }

  function ensureProofModal() {
    if (proofModalEl) return proofModalEl;

    const existing = document.getElementById('modal-proof');
    if (existing) {
      proofModalEl = existing;
    } else {
      proofModalEl = document.createElement('div');
      proofModalEl.id = 'modal-proof';
      proofModalEl.className = 'modal-backdrop modal-proof';
      proofModalEl.style.setProperty('display', 'none', 'important');
      proofModalEl.style.setProperty('pointer-events', 'none', 'important');
      proofModalEl.setAttribute('aria-hidden', 'true');
      proofModalEl.setAttribute('role', 'dialog');
      proofModalEl.setAttribute('aria-modal', 'true');
      proofModalEl.setAttribute('aria-labelledby', 'proof-modal-title');
      proofModalEl.innerHTML = `
        <div class="lightbox-box lightbox-proof-box">
          <div class="lightbox-bar lightbox-proof-bar">
            <div class="lightbox-proof-heading">
              <span id="proof-modal-title" class="lightbox-proof-title">EXTRAIT VIDÉO</span>
              <span id="proof-modal-sub" class="lightbox-proof-sub"></span>
            </div>
            <div class="lightbox-proof-actions">
              <button type="button" id="btn-proof-close" class="btn-proof-close" aria-label="Fermer">✕ Fermer</button>
            </div>
          </div>
          <div id="proof-stage" class="lightbox-proof-stage"></div>
        </div>
      `;
      document.body.appendChild(proofModalEl);
    }

    const btnClose = document.getElementById('btn-proof-close');

    if (btnClose && !btnClose.dataset.bound) {
      btnClose.dataset.bound = '1';
      btnClose.addEventListener('click', closeProofModal);
    }

    if (!proofModalEl.dataset.bound) {
      proofModalEl.dataset.bound = '1';
      proofModalEl.addEventListener('click', (e) => {
        if (e.target === proofModalEl) closeProofModal();
      });
      const observer = new MutationObserver(() => {
        if (!proofModalEl.classList.contains('open')) {
          stopProofMediaPlayback();
          activeProofChoice = null;
          proofModalEl.style.setProperty('display', 'none', 'important');
          proofModalEl.style.setProperty('pointer-events', 'none', 'important');
        }
      });
      observer.observe(proofModalEl, { attributes: true, attributeFilter: ['class'] });
    }

    return proofModalEl;
  }

  function stopProofMediaPlayback() {
    if (!proofModalEl) return;
    proofModalEl.querySelectorAll('video, audio').forEach((el) => {
      try {
        el.pause();
        el.currentTime = 0;
        el.removeAttribute('src');
        el.load();
      } catch (_) {}
    });
    const stageEl = document.getElementById('proof-stage');
    if (stageEl) stageEl.innerHTML = '';
  }

  function renderProofModalContent(choice) {
    ensureProofModal();
    const titleEl = document.getElementById('proof-modal-title');
    const subEl = document.getElementById('proof-modal-sub');
    const stageEl = document.getElementById('proof-stage');

    stopProofMediaPlayback();

    const videoUrl = choice && choice.video ? String(choice.video).trim() : '';
    if (titleEl) titleEl.textContent = choice.label || 'Extrait vidéo';
    if (subEl) {
      subEl.textContent = choice.sub || '';
      subEl.classList.toggle('is-hidden', !choice.sub);
    }

    if (!stageEl || !videoUrl) return;

    stageEl.className = 'lightbox-proof-stage is-video';
    stageEl.innerHTML = `
      <video id="proof-video" class="lightbox-proof-video" src="${escapeHtml(videoUrl)}" controls autoplay playsinline webkit-playsinline></video>
    `;
    const vid = document.getElementById('proof-video');
    if (vid) {
      vid.playsInline = true;
      vid.setAttribute('webkit-playsinline', '');
      vid.muted = false;
      vid.currentTime = 0;
      vid.play().catch(() => {});
    }
  }

  function openProofModal(choice) {
    if (!choice || !choice.video || !String(choice.video).trim()) return;
    activeProofChoice = choice;
    const modal = ensureProofModal();
    renderProofModalContent(choice);
    modal.style.setProperty('display', 'flex', 'important');
    modal.style.setProperty('pointer-events', 'auto', 'important');
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeProofModal() {
    if (!proofModalEl) return;
    const wasOpen = proofModalEl.classList.contains('open');
    stopProofMediaPlayback();
    proofModalEl.classList.remove('open');
    proofModalEl.setAttribute('aria-hidden', 'true');
    // Force la disparition physique immédiate (aucun conteneur fantôme WebKit / iOS Safari)
    proofModalEl.style.setProperty('display', 'none', 'important');
    proofModalEl.style.setProperty('pointer-events', 'none', 'important');
    activeProofChoice = null;
    if (!document.querySelector('.modal-backdrop.open')) {
      document.body.classList.remove('modal-open');
    }
    if (wasOpen) {
      // Réinitialise explicitement les positions scroll pour supprimer tout décalage fantôme sur mobile
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      if (voteOverlay) voteOverlay.scrollTop = 0;
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  function isProofModalOpen() {
    return Boolean(proofModalEl && proofModalEl.classList.contains('open'));
  }

  /* --- Modale Code Secret Personnel (Création 1re connexion / Déverrouillage reprise) --- */

  function ensurePasscodeModal() {
    if (passcodeModalEl) return passcodeModalEl;
    const existing = document.getElementById('modal-voter-passcode');
    if (existing) {
      passcodeModalEl = existing;
      return passcodeModalEl;
    }

    passcodeModalEl = document.createElement('div');
    passcodeModalEl.id = 'modal-voter-passcode';
    passcodeModalEl.className = 'modal-backdrop modal-passcode';
    passcodeModalEl.style.setProperty('display', 'none', 'important');
    passcodeModalEl.style.setProperty('pointer-events', 'none', 'important');
    passcodeModalEl.setAttribute('aria-hidden', 'true');
    passcodeModalEl.setAttribute('role', 'dialog');
    passcodeModalEl.setAttribute('aria-modal', 'true');
    passcodeModalEl.setAttribute('aria-labelledby', 'passcode-modal-title');
    passcodeModalEl.innerHTML = `
      <div class="modal-card passcode-card">
        <div class="modal-head">
          <div>
            <p id="passcode-modal-eyebrow" class="modal-eyebrow">SÉCURITÉ PERSONNELLE · ÉDITION 4</p>
            <h3 id="passcode-modal-title" class="modal-title passcode-title">🔐 CRÉEZ VOTRE CODE SECRET</h3>
          </div>
          <button type="button" id="btn-passcode-close" class="btn-close-modal" aria-label="Fermer">✕</button>
        </div>
        <p id="passcode-modal-desc" class="passcode-desc"></p>
        <form id="passcode-modal-form" class="passcode-form" autocomplete="off" novalidate>
          <div class="passcode-input-wrap">
            <input
              type="password"
              id="passcode-modal-input"
              class="passcode-input"
              minlength="3"
              maxlength="40"
              placeholder="Votre code secret (min. 3 caractères)"
              autocomplete="new-password"
              required
            />
            <button type="button" id="btn-passcode-eye" class="passcode-eye-btn" aria-label="Afficher ou masquer le code">👁</button>
          </div>
          <p id="passcode-modal-error" class="passcode-error is-hidden" role="alert"></p>
          <div class="passcode-actions">
            <button type="button" id="btn-passcode-cancel" class="btn-muted-sm">Annuler</button>
            <button type="submit" id="btn-passcode-submit" class="btn-passer-vote passcode-submit-btn">
              <span id="passcode-submit-label">Valider et commencer à voter</span>
            </button>
          </div>
        </form>
      </div>
    `;
    document.body.appendChild(passcodeModalEl);

    const closeWithoutUnlock = () => closePasscodeModal(null);
    document.getElementById('btn-passcode-close')?.addEventListener('click', closeWithoutUnlock);
    document.getElementById('btn-passcode-cancel')?.addEventListener('click', closeWithoutUnlock);
    passcodeModalEl.addEventListener('click', (e) => {
      if (e.target === passcodeModalEl) closeWithoutUnlock();
    });

    const eyeBtn = document.getElementById('btn-passcode-eye');
    const inp = document.getElementById('passcode-modal-input');
    if (eyeBtn && inp) {
      eyeBtn.addEventListener('click', () => {
        const isPwd = inp.type === 'password';
        inp.type = isPwd ? 'text' : 'password';
        eyeBtn.textContent = isPwd ? '🙈' : '👁';
        inp.focus();
      });
    }

    return passcodeModalEl;
  }

  function isPasscodeModalOpen() {
    return Boolean(passcodeModalEl && passcodeModalEl.classList.contains('open'));
  }

  function closePasscodeModal(result = null) {
    if (!passcodeModalEl) return;
    passcodeModalEl.classList.remove('open');
    passcodeModalEl.setAttribute('aria-hidden', 'true');
    passcodeModalEl.style.setProperty('display', 'none', 'important');
    passcodeModalEl.style.setProperty('pointer-events', 'none', 'important');
    const inp = document.getElementById('passcode-modal-input');
    if (inp) {
      inp.value = '';
      inp.type = 'password';
    }
    const eyeBtn = document.getElementById('btn-passcode-eye');
    if (eyeBtn) eyeBtn.textContent = '👁';
    if (!document.querySelector('.modal-backdrop.open')) {
      document.body.classList.remove('modal-open');
    }
    if (passcodePendingResolver) {
      const resolve = passcodePendingResolver;
      passcodePendingResolver = null;
      resolve(result);
    }
  }

  /**
   * Ouvre la modale Code Secret en mode 'create' (1re connexion) ou 'unlock' (reprise protégée).
   * Retourne la session validée ({ voter_id, current_step, answers, ... }) ou null si annulé.
   */
  function promptVoterPasscode({ nom, mode }) {
    const modal = ensurePasscodeModal();
    const titleEl = document.getElementById('passcode-modal-title');
    const descEl = document.getElementById('passcode-modal-desc');
    const formEl = document.getElementById('passcode-modal-form');
    const inputEl = document.getElementById('passcode-modal-input');
    const errorEl = document.getElementById('passcode-modal-error');
    const submitBtn = document.getElementById('btn-passcode-submit');
    const submitLbl = document.getElementById('passcode-submit-label');

    const upperName = String(nom.name || '').toUpperCase();
    const isCreate = mode === 'create';

    if (titleEl) {
      titleEl.textContent = isCreate
        ? `🔐 CRÉEZ VOTRE CODE SECRET — ${upperName}`
        : `🔒 SESSION PROTÉGÉE — ${upperName}`;
    }
    if (descEl) {
      descEl.textContent = isCreate
        ? 'Choisissez un petit mot de passe ou code secret (min. 3 caractères) pour protéger vos votes et pouvoir reprendre votre session à tout moment.'
        : 'Entrez votre code secret pour reprendre votre vote en cours :';
    }
    if (submitLbl) {
      submitLbl.textContent = isCreate ? 'Valider et commencer à voter' : 'Déverrouiller et reprendre';
    }
    if (inputEl) {
      inputEl.value = '';
      inputEl.type = 'password';
      inputEl.placeholder = isCreate
        ? 'Choisissez un code secret (min. 3 caractères)'
        : 'Entrez votre code secret';
    }
    if (errorEl) {
      errorEl.textContent = '';
      errorEl.classList.add('is-hidden');
    }
    if (submitBtn) submitBtn.disabled = false;

    const showErr = (msg) => {
      if (!errorEl) return;
      errorEl.textContent = msg;
      errorEl.classList.remove('is-hidden');
      errorEl.classList.remove('is-shake');
      void errorEl.offsetWidth;
      errorEl.classList.add('is-shake');
    };

    return new Promise((resolve) => {
      passcodePendingResolver = resolve;

      if (formEl) {
        formEl.onsubmit = async (e) => {
          e.preventDefault();
          const rawCode = inputEl ? inputEl.value.trim() : '';
          if (rawCode.length < 3) {
            showErr(isCreate ? 'Le code secret doit contenir au moins 3 caractères.' : 'Code secret incorrect');
            if (inputEl) inputEl.focus();
            return;
          }

          if (submitBtn) submitBtn.disabled = true;
          if (submitLbl) submitLbl.textContent = isCreate ? 'Création…' : 'Vérification…';
          if (errorEl) errorEl.classList.add('is-hidden');

          if (isCreate) {
            const created = await createVoterSession({
              voter_id: nom.key,
              voter_name: nom.name,
              passcode: rawCode
            });
            if (!created || !created.ok) {
              if (submitBtn) submitBtn.disabled = false;
              if (submitLbl) submitLbl.textContent = 'Valider et commencer à voter';
              showErr((created && created.error) || 'Impossible de créer le code secret.');
              return;
            }
            if (audio && audio.playConfirmSfx) audio.playConfirmSfx();
            closePasscodeModal({ mode: 'create', session: created.session });
          } else {
            const verified = await verifyVoterPasscode(nom.key, rawCode);
            if (!verified || !verified.ok) {
              if (submitBtn) submitBtn.disabled = false;
              if (submitLbl) submitLbl.textContent = 'Déverrouiller et reprendre';
              showErr('Code secret incorrect');
              if (inputEl) {
                inputEl.select();
                inputEl.focus();
              }
              return;
            }
            if (audio && audio.playConfirmSfx) audio.playConfirmSfx();
            closePasscodeModal({ mode: 'unlock', session: verified.session });
          }
        };
      }

      modal.style.setProperty('display', 'flex', 'important');
      modal.style.setProperty('pointer-events', 'auto', 'important');
      modal.classList.add('open');
      modal.setAttribute('aria-hidden', 'false');
      document.body.classList.add('modal-open');
      setTimeout(() => { if (inputEl) inputEl.focus(); }, 120);
    });
  }

  function getChapterById(chapId) {
    return VOTE_CHAPTERS.find((c) => c.id === chapId) || VOTE_CHAPTERS[0];
  }

  function getDraftStorageKey(voterId) {
    return voterId ? `gates_awards_2026_draft_${voterId}` : VOTE_STORAGE_KEY;
  }

  function hasValidAnswer(q, val) {
    if (!q || val === undefined || val === null || val === '') return false;
    if (typeof val !== 'number' || !Number.isInteger(val) || val < 0) return false;
    if (q.type === 'choices' || q.type === 'duos') {
      return val < (q.choices || []).length;
    }
    if (val >= NOMINEES.length) return false;
    if (Array.isArray(q.nominees) && q.nominees.length) {
      return q.nominees.includes(NOMINEES[val].key);
    }
    return true;
  }

  function getMissingQuestions() {
    return VOTE_QUESTIONS.filter((q) => !hasValidAnswer(q, userVotes[q.id]));
  }

  function fillRandomDemoVotes() {
    VOTE_QUESTIONS.forEach((q) => {
      if (q.type === 'choices' || q.type === 'duos') {
        const len = (q.choices || []).length;
        if (len > 0) userVotes[q.id] = Math.floor(Math.random() * len);
      } else {
        const allowedKeys = Array.isArray(q.nominees) && q.nominees.length ? q.nominees : null;
        const pool = NOMINEES
          .map((n, idx) => ({ n, idx }))
          .filter(({ n }) => !allowedKeys || allowedKeys.includes(n.key));
        if (pool.length > 0) {
          userVotes[q.id] = pool[Math.floor(Math.random() * pool.length)].idx;
        }
      }
    });
  }

  function renderDemoQuickBarHtml() {
    if (!isDemoMode) return '';
    const idxBouc = VOTE_QUESTIONS.findIndex((q) => q.id === 'bouc_moustache_2026');
    const idxCan = VOTE_QUESTIONS.findIndex((q) => q.id === 'pecho_canadiennes_2026');
    const lastIdx = VOTE_QUESTIONS.length - 1;
    return `
      <div class="vote-demo-bar" role="region" aria-label="Barre Mode Démo">
        <span class="vote-demo-badge">🧪 MODE DÉMO · Bac à sable (aucun vote enregistré sur Supabase)</span>
        <div class="vote-demo-jumps">
          <button type="button" class="vote-demo-jump-btn" data-demo-fill-all="1">🎲 Remplir aléatoirement</button>
          <button type="button" class="vote-demo-jump-btn" data-demo-jump="0">Q1</button>
          ${idxBouc >= 0 ? `<button type="button" class="vote-demo-jump-btn" data-demo-jump="${idxBouc}">Duel Bouc (${idxBouc + 1}/${VOTE_QUESTIONS.length})</button>` : ''}
          ${idxCan >= 0 ? `<button type="button" class="vote-demo-jump-btn" data-demo-jump="${idxCan}">Duel Canadiennes (${idxCan + 1}/${VOTE_QUESTIONS.length})</button>` : ''}
          <button type="button" class="vote-demo-jump-btn" data-demo-jump="${lastIdx}">Q${VOTE_QUESTIONS.length}</button>
          <button type="button" class="vote-demo-jump-btn is-gold" data-demo-jump="${VOTE_QUESTIONS.length}">Sceller ✦</button>
        </div>
      </div>
    `;
  }

  function bindDemoQuickBar() {
    if (!isDemoMode) return;
    voteStage.querySelectorAll('[data-demo-fill-all]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (audio && audio.playConfirmSfx) audio.playConfirmSfx();
        fillRandomDemoVotes();
        saveVotesToStorage();
        showToast(`🎲 ${VOTE_QUESTIONS.length} réponses aléatoires remplies (Démo)`);
        renderVoteStep();
      });
    });
    voteStage.querySelectorAll('[data-demo-jump]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const target = Number(btn.dataset.demoJump);
        if (Number.isNaN(target)) return;
        if (audio && audio.playConfirmSfx) audio.playConfirmSfx();
        showingChapterId = null;
        currentVoteStep = Math.max(0, Math.min(VOTE_QUESTIONS.length, target));
        saveVotesToStorage();
        renderVoteStep();
      });
    });
  }

  function updateVoterPill() {
    if (!voteVoterPill) return;
    if (isDemoMode) {
      voteVoterPill.textContent = '🧪 MODE DÉMO';
      voteVoterPill.classList.remove('is-hidden');
      return;
    }
    if (activeVoter && activeVoter.name && (votePhase === 'voting' || votePhase === 'sealed')) {
      voteVoterPill.textContent = `VOTANT : ${activeVoter.name}`;
      voteVoterPill.classList.remove('is-hidden');
    } else {
      voteVoterPill.textContent = '';
      voteVoterPill.classList.add('is-hidden');
    }
  }

  function saveActiveVoterSession(voter) {
    try {
      if (voter) sessionStorage.setItem(ACTIVE_VOTER_SESSION_KEY, JSON.stringify(voter));
      else sessionStorage.removeItem(ACTIVE_VOTER_SESSION_KEY);
    } catch (_) {}
  }

  function loadActiveVoterSession() {
    try {
      const raw = sessionStorage.getItem(ACTIVE_VOTER_SESSION_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.id && parsed.name) return parsed;
    } catch (_) {}
    return null;
  }

  function clearVotesMemory() {
    Object.keys(userVotes).forEach((k) => delete userVotes[k]);
    currentVoteStep = 0;
  }

  function clearGlobalVoteDraft() {
    try { localStorage.removeItem(VOTE_DRAFT_KEY); } catch (_) {}
  }

  function clearDemoVoteDraft() {
    try { sessionStorage.removeItem(DEMO_VOTE_DRAFT_KEY); } catch (_) {}
  }

  function flushCloudDraftSync(immediate = false) {
    if (isDemoMode || !activeVoter || !activeVoter.id) return;
    if (cloudSyncTimer) {
      clearTimeout(cloudSyncTimer);
      cloudSyncTimer = null;
    }
    const snapshot = {
      voter_id: activeVoter.id,
      voter_name: activeVoter.name,
      current_step: currentVoteStep,
      answers: { ...userVotes }
    };
    if (immediate) {
      saveVoterCloudDraft(snapshot).catch(() => {});
    } else {
      cloudSyncTimer = setTimeout(() => {
        cloudSyncTimer = null;
        saveVoterCloudDraft(snapshot).catch(() => {});
      }, 180);
    }
  }

  function saveVotesToStorage(immediateCloud = false) {
    if (isDemoMode) {
      const demoPayload = {
        mode: 'demo',
        voter: activeVoter ? { id: activeVoter.id, name: activeVoter.name } : { id: 'demo', name: 'MODE DÉMO' },
        currentQuestionIndex: currentVoteStep,
        currentStep: currentVoteStep,
        answers: { ...userVotes },
        updatedAt: Date.now()
      };
      try {
        sessionStorage.setItem(DEMO_VOTE_DRAFT_KEY, JSON.stringify(demoPayload));
      } catch (_) {}
      return;
    }

    if (!activeVoter || !activeVoter.id) return;
    const draftPayload = {
      mode: 'real',
      voter: { id: activeVoter.id, name: activeVoter.name },
      currentQuestionIndex: currentVoteStep,
      currentStep: currentVoteStep,
      answers: { ...userVotes },
      updatedAt: Date.now()
    };
    try {
      localStorage.setItem(VOTE_DRAFT_KEY, JSON.stringify(draftPayload));
      localStorage.setItem(getDraftStorageKey(activeVoter.id), JSON.stringify({
        votes: userVotes,
        step: currentVoteStep
      }));
    } catch (_) {}

    // Synchronisation cloud Supabase pour reprise protégée sur n'importe quel appareil
    flushCloudDraftSync(immediateCloud);
  }

  function loadVotesFromStorage(voterId) {
    clearVotesMemory();
    if (!voterId) return;
    try {
      const globalDraft = readSavedVoteDraft();
      if (globalDraft && globalDraft.voter && globalDraft.voter.id === voterId) {
        Object.keys(globalDraft.answers || {}).forEach((k) => {
          userVotes[k] = globalDraft.answers[k];
        });
        const savedIdx = typeof globalDraft.currentQuestionIndex === 'number'
          ? globalDraft.currentQuestionIndex
          : globalDraft.currentStep;
        if (typeof savedIdx === 'number' && savedIdx >= 0 && savedIdx <= VOTE_QUESTIONS.length) {
          currentVoteStep = savedIdx;
        }
      } else {
        const raw = localStorage.getItem(getDraftStorageKey(voterId));
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && parsed.votes && typeof parsed.votes === 'object') {
            Object.keys(parsed.votes).forEach((k) => {
              userVotes[k] = parsed.votes[k];
            });
          }
          if (typeof parsed.step === 'number' && parsed.step >= 0 && parsed.step <= VOTE_QUESTIONS.length) {
            currentVoteStep = parsed.step;
          }
        }
      }
      // Empêche de reprendre au-delà d'une question restée sans réponse en vrai vote
      if (!isDemoMode) {
        const firstMissingIdx = VOTE_QUESTIONS.findIndex((q) => !hasValidAnswer(q, userVotes[q.id]));
        if (firstMissingIdx >= 0 && currentVoteStep > firstMissingIdx) {
          currentVoteStep = firstMissingIdx;
        }
      }
    } catch (_) {}
  }

  function formatVotePickLabel(q, val) {
    return formatOptionLabel(q, val);
  }

  function resolveVoteWinners(q, val) {
    return resolveAnswerWinners(q, val);
  }

  async function syncSealedState() {
    const [allVotes, revealed] = await Promise.all([
      fetchAllVotes(),
      getResultsRevealState()
    ]);
    sealedVoterIds = new Set((allVotes || []).map((v) => v.voter_id).filter(Boolean));
    resultsRevealed = Boolean(revealed);
    if (isOpen() && voteIntroScreen.classList.contains('hidden') && !isVoteTransitioning) {
      if (votePhase === 'identify' || votePhase === 'already_voted' || votePhase === 'sealed') {
        renderVoteStep();
      }
    }
  }

  /**
   * Construit et envoie le bulletin définitif (Supabase avec contrainte UNIQUE + fallback localStorage).
   */
  async function submitBallot() {
    // Garde stricte anti-soumission partielle : toutes les 92 questions doivent avoir une réponse valide
    const missing = getMissingQuestions();
    if (!isDemoMode && missing.length > 0) {
      return {
        remoteResult: {
          ok: false,
          error: `Tu dois répondre aux ${VOTE_QUESTIONS.length} questions avant de sceller ton bulletin (${missing.length} manquante${missing.length > 1 ? 's' : ''}).`
        }
      };
    }

    const scores = {};
    NOMINEES.forEach((n) => { scores[n.key] = 0; });

    const summary = VOTE_QUESTIONS.map((q) => {
      const val = userVotes[q.id];
      const winners = resolveVoteWinners(q, val);
      winners.forEach((wKey) => {
        if (Object.prototype.hasOwnProperty.call(scores, wKey)) {
          scores[wKey] += 1;
        }
      });
      return {
        questionId: q.id,
        chapter: q.chapter,
        type: q.type || 'nominees',
        value: val,
        label: formatVotePickLabel(q, val),
        winners
      };
    });

    const ranking = NOMINEES
      .map((n) => ({ key: n.key, name: n.name, count: scores[n.key] || 0 }))
      .sort((a, b) => b.count - a.count);
    const maxScore = ranking.length ? ranking[0].count : 0;
    const gateOr = maxScore > 0 ? ranking.filter((r) => r.count === maxScore) : [];

    let remoteResult = { ok: true };
    if (activeVoter && activeVoter.id) {
      remoteResult = await submitVoterBallot({
        voter_id: activeVoter.id,
        voter_name: activeVoter.name,
        answers: { ...userVotes }
      });

      if (remoteResult.ok) {
        if (cloudSyncTimer) {
          clearTimeout(cloudSyncTimer);
          cloudSyncTimer = null;
        }
        sealedVoterIds.add(activeVoter.id);
        clearGlobalVoteDraft();
        try { localStorage.removeItem(getDraftStorageKey(activeVoter.id)); } catch (_) {}
      } else if (remoteResult.duplicate) {
        if (cloudSyncTimer) {
          clearTimeout(cloudSyncTimer);
          cloudSyncTimer = null;
        }
        clearGlobalVoteDraft();
        try { localStorage.removeItem(getDraftStorageKey(activeVoter.id)); } catch (_) {}
      }
    }

    const payload = {
      edition: 4,
      totalQuestions: VOTE_QUESTIONS.length,
      voter: activeVoter ? { ...activeVoter } : null,
      sealedAt: new Date().toISOString(),
      votes: { ...userVotes },
      scores,
      ranking,
      gateOr,
      summary,
      remoteResult
    };

    return payload;
  }

  function resetAllVotes() {
    clearVotesMemory();
    showingChapterId = VOTE_QUESTIONS[0] ? VOTE_QUESTIONS[0].chapter : null;
    clearGlobalVoteDraft();
    if (activeVoter && activeVoter.id) {
      try { localStorage.removeItem(getDraftStorageKey(activeVoter.id)); } catch (_) {}
    }
    showToast('Progression remise à zéro');
    dismissVoteIntro();
  }

  function animateVoteSwap(dir, renderFn) {
    if (isVoteTransitioning) return;
    isVoteTransitioning = true;
    const exitCls = dir >= 0 ? 'is-exiting-next' : 'is-exiting-prev';
    const enterCls = dir >= 0 ? 'is-entering-next' : 'is-entering-prev';

    voteStage.classList.remove('is-exiting-next', 'is-exiting-prev', 'is-entering-next', 'is-entering-prev');
    voteStage.classList.add(exitCls);

    setTimeout(() => {
      renderFn();
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      if (voteOverlay) voteOverlay.scrollTop = 0;
      window.scrollTo({ top: 0, behavior: 'auto' });
      voteStage.classList.remove(exitCls);
      voteStage.classList.add(enterCls);
      void voteStage.offsetWidth;

      requestAnimationFrame(() => {
        voteStage.classList.remove(enterCls);
        setTimeout(() => { isVoteTransitioning = false; }, 320);
      });
    }, 200);
  }

  function transitionVoteStep(nextStep, dir = 1) {
    const prevQ = VOTE_QUESTIONS[currentVoteStep];
    const nextQ = VOTE_QUESTIONS[nextStep];
    const enteringNewChapter = dir > 0 && nextQ && (!prevQ || prevQ.chapter !== nextQ.chapter);

    animateVoteSwap(dir, () => {
      currentVoteStep = nextStep;
      showingChapterId = enteringNewChapter ? nextQ.chapter : null;
      saveVotesToStorage();
      renderVoteStep();
    });
  }

  function renderVoterIdentificationScreen(nomineePhotoUrls) {
    activeQuestionId = null;
    voteProgressLbl.textContent = 'Identification · Édition 4';
    voteProgressFill.style.width = '4%';
    if (voteChapPill) voteChapPill.textContent = 'Accès';
    updateVoterPill();

    const cardsHtml = NOMINEES.map((n, idx) => {
      const photo = nomineePhotoUrls[idx];
      const isAlreadyVoted = sealedVoterIds.has(n.key);
      const isInvited = invitedVoterKey && invitedVoterKey === n.key && !isAlreadyVoted;
      return `
        <div
          class="vote-nom-card vote-voter-card ${photo ? 'has-photo' : 'is-monogram-card'} ${isAlreadyVoted ? 'is-already-voted' : ''} ${isInvited ? 'is-invited' : ''}"
          data-voter-key="${escapeHtml(n.key)}"
          ${isAlreadyVoted ? 'aria-disabled="true"' : 'role="button" tabindex="0"'}
        >
          <img class="vote-nom-photo" ${photo ? `src="${photo}"` : ''} alt="${escapeHtml(n.name)}" />
          <div class="vote-nom-placeholder">
            <span class="vote-nom-mono-ring">
              <span class="vote-nom-mono">${escapeHtml(n.name.charAt(0))}</span>
            </span>
          </div>
          <div class="vote-nom-grad"></div>
          <div class="vote-nom-inner-frame"></div>
          ${isAlreadyVoted ? '<span class="vote-voter-voted-badge">✅ A VOTÉ</span>' : ''}
          ${isInvited ? '<span class="vote-voter-invite-badge">✦ Votre profil</span>' : ''}
          <div class="vote-nom-bottom">
            <p class="vote-nom-name">${escapeHtml(n.name)}</p>
            <p class="vote-nom-sub">${isAlreadyVoted ? 'Bulletin définitivement scellé' : 'Cliquer pour voter'}</p>
          </div>
        </div>
      `;
    }).join('');

    voteStage.innerHTML = `
      <div class="vote-identify-wrap">
        <div class="vote-identify-head">
          <p class="vote-identify-kicker">Identification Obligatoire · Scrutin Officiel</p>
          <h2 class="vote-identify-title">Qui êtes-<em>vous</em> ?</h2>
          <p class="vote-identify-sub">
            Sélectionnez votre profil pour ouvrir votre bulletin personnel des ${VOTE_QUESTIONS.length} catégories. Un seul vote est autorisé par membre du groupe.
          </p>
        </div>
        <div class="vote-nominees-grid">${cardsHtml}</div>
      </div>
    `;

    voteStage.querySelectorAll('.vote-nom-photo').forEach((img) => {
      img.addEventListener('error', () => {
        const card = img.closest('.vote-nom-card');
        if (card) {
          card.classList.remove('has-photo');
          card.classList.add('is-monogram-card');
        }
      });
    });

    const handleSelectVoter = async (card) => {
      const voterKey = card.dataset.voterKey;
      const nom = NOMINEES.find((n) => n.key === voterKey);
      if (!nom || card.classList.contains('is-checking') || card.classList.contains('is-already-voted') || sealedVoterIds.has(nom.key)) return;

      if (audio && audio.playSelectSfx) audio.playSelectSfx();

      if (isDemoMode) {
        activeVoter = { id: nom.key, name: `${nom.name} (DÉMO)` };
        blockedVoter = null;
        clearVotesMemory();
        currentVoteStep = 0;
        showingChapterId = null;
        animateVoteSwap(1, () => {
          votePhase = 'voting';
          renderVoteStep();
        });
        return;
      }

      card.classList.add('is-checking');
      const [existingBallot, isRevealed, existingSession] = await Promise.all([
        getVoterBallot(nom.key),
        getResultsRevealState(),
        getVoterSession(nom.key)
      ]);
      resultsRevealed = Boolean(isRevealed);
      card.classList.remove('is-checking');

      if (existingBallot) {
        sealedVoterIds.add(nom.key);
        const curDraft = readSavedVoteDraft();
        if (curDraft && curDraft.voter && curDraft.voter.id === nom.key) {
          clearGlobalVoteDraft();
        }
        showToast(`✅ ${formatFirstName(nom.name)} a déjà scellé son bulletin !`);
        renderVoterIdentificationScreen(getNomineePhotoUrls());
        return;
      }

      // Sécurité par code secret personnel : création (1re connexion) ou déverrouillage (reprise)
      const modalMode = existingSession && existingSession.passcode_hash ? 'unlock' : 'create';
      const authResult = await promptVoterPasscode({ nom, mode: modalMode });
      if (!authResult) return; // Annulé ou code refusé

      activeVoter = { id: nom.key, name: nom.name };
      blockedVoter = null;
      saveActiveVoterSession(activeVoter);

      // Charge le brouillon local éventuel puis fusionne avec le brouillon cloud Supabase (multi-appareils)
      loadVotesFromStorage(activeVoter.id);
      const localCount = VOTE_QUESTIONS.filter((q) => hasValidAnswer(q, userVotes[q.id])).length;
      const cloudSession = authResult.session || existingSession;
      const cloudAnswers = (cloudSession && cloudSession.answers && typeof cloudSession.answers === 'object')
        ? cloudSession.answers
        : {};
      const cloudCount = VOTE_QUESTIONS.filter((q) => hasValidAnswer(q, cloudAnswers[q.id])).length;

      if (modalMode === 'create') {
        clearVotesMemory();
        currentVoteStep = 0;
      } else if (cloudCount >= localCount) {
        clearVotesMemory();
        Object.keys(cloudAnswers).forEach((k) => {
          userVotes[k] = cloudAnswers[k];
        });
        const cloudStep = typeof cloudSession.current_step === 'number' ? cloudSession.current_step : cloudCount;
        currentVoteStep = Math.max(0, Math.min(VOTE_QUESTIONS.length, cloudStep));
        const firstMissingIdx = VOTE_QUESTIONS.findIndex((q) => !hasValidAnswer(q, userVotes[q.id]));
        if (firstMissingIdx >= 0 && currentVoteStep > firstMissingIdx) {
          currentVoteStep = firstMissingIdx;
        }
      }

      const answeredCount = VOTE_QUESTIONS.filter((q) => hasValidAnswer(q, userVotes[q.id])).length;
      if (answeredCount > 0 && currentVoteStep <= VOTE_QUESTIONS.length) {
        showingChapterId = null;
        showToast(`🔓 Reprise de ton bulletin, ${formatFirstName(nom.name)} (${answeredCount}/${VOTE_QUESTIONS.length})`);
      } else {
        currentVoteStep = 0;
        showingChapterId = VOTE_QUESTIONS[0] ? VOTE_QUESTIONS[0].chapter : null;
        if (modalMode === 'create') {
          showToast(`🔐 Code secret enregistré pour ${formatFirstName(nom.name)}`);
        }
      }

      // Sauvegarde immédiatement l'état actif en local + cloud
      saveVotesToStorage(true);

      animateVoteSwap(1, () => {
        votePhase = 'voting';
        renderVoteStep();
      });
    };

    voteStage.querySelectorAll('.vote-voter-card:not(.is-already-voted)').forEach((card) => {
      card.addEventListener('mouseenter', () => {
        if (audio && audio.playHoverSfx) audio.playHoverSfx();
      });
      card.addEventListener('click', () => handleSelectVoter(card));
      card.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          handleSelectVoter(card);
        }
      });
    });
  }

  function renderAlreadyVotedScreen() {
    activeQuestionId = null;
    const target = blockedVoter || activeVoter || { name: 'Votant' };
    const firstName = formatFirstName(target.name);
    voteProgressLbl.textContent = 'Bulletin déjà scellé';
    voteProgressFill.style.width = '100%';
    if (voteChapPill) voteChapPill.textContent = 'Scellé';
    updateVoterPill();

    voteStage.innerHTML = `
      <div class="vote-sealed-card">
        <div class="vote-sealed-icon" aria-hidden="true">✦</div>
        <p class="modal-eyebrow">Scrutin Verrouillé · Édition 4</p>
        <h3 class="modal-title">${escapeHtml(firstName)}, ton bulletin est déjà scellé !</h3>
        <p class="vote-sealed-text">
          Merci pour ta participation, rendez-vous à la cérémonie des Gâtés Awards 2026.
        </p>
        ${resultsRevealed
          ? `<div class="vote-sealed-actions">
               <button type="button" class="btn-passer-vote" id="btn-sealed-open-results">
                 <span>🏆 Découvrir les résultats officiels</span>
               </button>
             </div>`
          : `<p class="vote-sealed-suspense">🔒 Bulletin scellé — Résultats révélés lors de la cérémonie</p>`}
        <div class="vote-sealed-actions">
          <button type="button" class="btn-muted-sm" id="btn-switch-voter">← Changer de profil</button>
          <button type="button" class="btn-cinema-ghost" id="btn-sealed-back">Retourner aux nominés</button>
        </div>
      </div>
    `;

    document.getElementById('btn-sealed-open-results')?.addEventListener('click', () => {
      if (onOpenPublicResults) onOpenPublicResults();
    });
    document.getElementById('btn-switch-voter')?.addEventListener('click', () => {
      blockedVoter = null;
      activeVoter = null;
      saveActiveVoterSession(null);
      animateVoteSwap(-1, () => {
        votePhase = 'identify';
        renderVoteStep();
      });
    });
    document.getElementById('btn-sealed-back')?.addEventListener('click', close);
  }

  function renderVoteStep() {
    const total = VOTE_QUESTIONS.length;
    const nomineePhotoUrls = getNomineePhotoUrls();

    // 0. Identification obligatoire avant la Question 1 / 90
    if (votePhase === 'identify' || (!activeVoter && votePhase !== 'already_voted')) {
      votePhase = 'identify';
      renderVoterIdentificationScreen(nomineePhotoUrls);
      return;
    }

    // 0b. Déjà voté / bloqué
    if (votePhase === 'already_voted') {
      renderAlreadyVotedScreen();
      return;
    }

    // 0c. Confirmation post-scellement
    if (votePhase === 'sealed') {
      activeQuestionId = null;
      const firstName = activeVoter ? formatFirstName(activeVoter.name) : '';
      voteProgressLbl.textContent = 'Bulletin Scellé';
      voteProgressFill.style.width = '100%';
      if (voteChapPill) voteChapPill.textContent = 'Terminé';
      updateVoterPill();

      voteStage.innerHTML = `
        <div class="vote-sealed-card">
          <div class="vote-sealed-icon" aria-hidden="true">${isDemoMode ? '🧪' : '✦'}</div>
          <p class="modal-eyebrow">${isDemoMode ? 'Mode Démo · Aucun vote enregistré sur Supabase' : `Vote Enregistré · Merci ${escapeHtml(firstName)}`}</p>
          <h3 class="modal-title">${isDemoMode ? 'Simulation de bulletin scellée !' : 'Bulletin scellé pour 2026'}</h3>
          <p class="vote-sealed-text">
            ${isDemoMode
              ? `Ton test du parcours de vote (${total} questions & duels) est terminé sans polluer la vraie base de données. Enchaîne maintenant sur la Cérémonie Finale simulée !`
              : `${escapeHtml(firstName)}, tes ${total} votes pour l’Édition 4 des Gâtés Awards ont bien été enregistrés et verrouillés.`}
          </p>
          ${isDemoMode
            ? `<div class="vote-sealed-actions">
                 <button type="button" class="btn-passer-vote" id="btn-demo-chain-finale">
                   <span>👑 Tester la Révélation Finale (Gâté d’Or)</span>
                 </button>
               </div>`
            : (resultsRevealed
              ? `<div class="vote-sealed-actions">
                   <button type="button" class="btn-passer-vote" id="btn-final-open-results">
                     <span>🏆 Voir le palmarès & le Gâté d’Or</span>
                   </button>
                 </div>`
              : `<p class="vote-sealed-suspense">🔒 Bulletin scellé — Résultats révélés lors de la cérémonie</p>`)}
          <div class="vote-sealed-actions">
            <button type="button" class="btn-cinema-ghost" id="btn-finish-vote">Retourner aux nominés</button>
          </div>
        </div>
      `;

      document.getElementById('btn-demo-chain-finale')?.addEventListener('click', () => {
        if (audio && audio.playConfirmSfx) audio.playConfirmSfx();
        if (onLaunchDemoCeremony) onLaunchDemoCeremony({ startAtFinale: true });
      });
      document.getElementById('btn-final-open-results')?.addEventListener('click', () => {
        if (onOpenPublicResults) onOpenPublicResults();
      });
      document.getElementById('btn-finish-vote')?.addEventListener('click', close);
      return;
    }

    updateVoterPill();

    // 1. Écran de transition de chapitre
    if (showingChapterId) {
      activeQuestionId = null;
      const chap = getChapterById(showingChapterId);
      const chapQuestions = VOTE_QUESTIONS.filter((item) => item.chapter === chap.id);
      const pct = Math.round((currentVoteStep / total) * 100);
      voteProgressLbl.textContent = `${chap.num} · ${chapQuestions.length} question${chapQuestions.length > 1 ? 's' : ''}`;
      voteProgressFill.style.width = `${Math.max(4, pct)}%`;
      if (voteChapPill) voteChapPill.textContent = chap.short;

      voteStage.innerHTML = `
        <div class="vote-chapter-card">
          <p class="vote-chapter-num">${chap.num}</p>
          <h3 class="vote-chapter-title">${chap.title}</h3>
          <p class="vote-chapter-sub">${chap.subtitle}</p>
          <span class="vote-chapter-meta">${chapQuestions.length} catégorie${chapQuestions.length > 1 ? 's' : ''} à départager</span>
          <button type="button" class="btn-passer-vote" id="btn-enter-chapter" style="margin-top:12px; padding:15px 34px;">
            <span>C’est parti</span>
            <span>→</span>
          </button>
        </div>
      `;

      document.getElementById('btn-enter-chapter').addEventListener('click', () => {
        if (audio && audio.playConfirmSfx) audio.playConfirmSfx();
        animateVoteSwap(1, () => {
          showingChapterId = null;
          renderVoteStep();
        });
      });
      return;
    }

    // 2. Récapitulatif final groupé par chapitre
    if (currentVoteStep >= total) {
      activeQuestionId = null;
      voteProgressLbl.textContent = 'Récapitulatif Final';
      voteProgressFill.style.width = '100%';
      if (voteChapPill) voteChapPill.textContent = 'Bilan';

      const rowsHtml = VOTE_CHAPTERS.map((chap) => {
        const qs = VOTE_QUESTIONS.filter((q) => q.chapter === chap.id);
        if (!qs.length) return '';
        const items = qs.map((q) => {
          const globalIdx = VOTE_QUESTIONS.indexOf(q) + 1;
          const pickedLabel = formatVotePickLabel(q, userVotes[q.id]);
          return `
            <div class="vote-summary-row">
              <span class="vote-summary-cat">${globalIdx}. ${q.title}</span>
              <span class="vote-summary-pick">${pickedLabel}</span>
            </div>
          `;
        }).join('');
        return `<div class="vote-summary-chap">${chap.num} · ${chap.title}</div>${items}`;
      }).join('');

      const missingQuestions = getMissingQuestions();
      const firstMissingIdx = missingQuestions.length ? VOTE_QUESTIONS.indexOf(missingQuestions[0]) : -1;
      const sealBlocked = !isDemoMode && missingQuestions.length > 0;

      voteStage.innerHTML = `
        ${renderDemoQuickBarHtml()}
        <div class="vote-summary-box">
          <p class="modal-eyebrow">${isDemoMode ? 'Mode Démo · Bulletin Simulé' : 'Bulletin Prêt · Édition 4'}</p>
          <h3 class="modal-title">${sealBlocked ? 'Bulletin incomplet' : 'Votre bulletin est prêt'}</h3>
          <p style="font-size:13.5px; color:var(--stone); margin-top:10px;">
            ${isDemoMode
              ? 'Testez le scellement solennel (aucune donnée ne sera envoyée à Supabase).'
              : (sealBlocked
                ? `Il manque encore ${missingQuestions.length} réponse${missingQuestions.length > 1 ? 's' : ''} sur ${total}. Réponds à toutes les catégories pour sceller ton bulletin.`
                : 'Vérifiez vos choix avant de sceller définitivement votre vote.')}
          </p>
          ${sealBlocked
            ? `<div style="margin-top:14px;">
                 <button type="button" class="btn-cinema-ghost" id="btn-jump-first-missing">
                   Compléter la question ${firstMissingIdx + 1} / ${total} →
                 </button>
               </div>`
            : ''}
          <div class="vote-summary-list">${rowsHtml}</div>
          <div class="vote-nav-bar">
            <button type="button" class="btn-muted-sm" id="btn-vote-back-last">← Modifier mes choix</button>
            <div class="vote-next-wrap" id="vote-seal-wrap">
              <button
                type="button"
                class="btn-passer-vote btn-vote-action ${sealBlocked ? 'is-locked' : ''}"
                id="btn-seal-ballot"
                ${sealBlocked ? 'disabled aria-disabled="true"' : ''}
              >${isDemoMode ? 'Sceller (Démo) ✦' : 'Sceller mon bulletin ✦'}</button>
              <span class="vote-required-hint ${sealBlocked ? '' : 'is-hidden'}" id="vote-seal-hint">Réponds aux ${total} questions pour sceller</span>
            </div>
          </div>
        </div>
      `;
      bindDemoQuickBar();

      document.getElementById('btn-jump-first-missing')?.addEventListener('click', () => {
        if (firstMissingIdx >= 0) transitionVoteStep(firstMissingIdx, -1);
      });

      document.getElementById('btn-vote-back-last').addEventListener('click', () => {
        transitionVoteStep(total - 1, -1);
      });

      const btnSeal = document.getElementById('btn-seal-ballot');
      const sealWrap = document.getElementById('vote-seal-wrap');
      if (sealWrap && sealBlocked) {
        sealWrap.addEventListener('click', () => {
          showToast(`Complète les ${missingQuestions.length} question${missingQuestions.length > 1 ? 's' : ''} restante${missingQuestions.length > 1 ? 's' : ''} avant de sceller`);
        });
      }

      btnSeal.addEventListener('click', async () => {
        if (btnSeal.disabled) return;
        if (!isDemoMode && getMissingQuestions().length > 0) {
          showToast(`Tu dois répondre aux ${total} questions avant de sceller ton bulletin`);
          return;
        }
        btnSeal.disabled = true;

        if (isDemoMode) {
          clearDemoVoteDraft();
          if (audio && audio.playSealSfx) audio.playSealSfx();
          showToast('🧪 Bulletin Démo scellé (non enregistré en base)');
          animateVoteSwap(1, () => {
            votePhase = 'sealed';
            renderVoteStep();
          });
          return;
        }

        btnSeal.textContent = 'Scellement en cours…';

        const payload = await submitBallot();
        const remote = payload.remoteResult || { ok: true };

        if (remote.duplicate) {
          blockedVoter = activeVoter ? { ...activeVoter } : null;
          activeVoter = null;
          saveActiveVoterSession(null);
          showToast('Ce profil a déjà scellé son bulletin');
          animateVoteSwap(1, () => {
            votePhase = 'already_voted';
            renderVoteStep();
          });
          return;
        }

        if (!remote.ok) {
          btnSeal.disabled = false;
          btnSeal.textContent = 'Sceller mon bulletin ✦';
          showToast(remote.error || 'Erreur lors de l’enregistrement du vote');
          return;
        }

        if (audio && audio.playSealSfx) audio.playSealSfx();
        resultsRevealed = await getResultsRevealState();
        if (onVoteSubmitted) onVoteSubmitted();
        showToast('Bulletin officiellement scellé !');
        animateVoteSwap(1, () => {
          votePhase = 'sealed';
          renderVoteStep();
        });
      });
      return;
    }

    // 3. Question en cours (Format A : Photos / Format B : Cartes texte)
    const q = VOTE_QUESTIONS[currentVoteStep];
    activeQuestionId = q.id;
    const chap = getChapterById(q.chapter);
    const pct = Math.round(((currentVoteStep + 1) / total) * 100);
    voteProgressLbl.textContent = `Question ${currentVoteStep + 1} / ${total}`;
    voteProgressFill.style.width = `${pct}%`;
    if (voteChapPill) voteChapPill.textContent = chap.short;

    const qImgUrl = questionImages[q.id] || '';
    const qMeta = questionImgMeta[q.id] || null;
    const orientCls = qImgUrl && qMeta ? (qMeta.isPortrait ? 'is-portrait' : 'is-landscape') : '';
    const selectedVal = userVotes[q.id];
    const isPhotoChoices = q.type === 'choices' || q.type === 'duos';
    let optionsHtml = '';

    if (isPhotoChoices) {
      const renderSplitSlot = (nomKey) => {
        const nomIdx = NOMINEES.findIndex((n) => n.key === nomKey);
        const nom = nomIdx >= 0 ? NOMINEES[nomIdx] : null;
        const photo = nomIdx >= 0 ? nomineePhotoUrls[nomIdx] : null;
        const initial = getDisplayInitial(nom ? nom.name : nomKey);
        const altName = nom ? nom.name : nomKey;
        return `
          <div class="vote-nom-split-slot ${photo ? 'has-photo' : ''}">
            <img class="vote-nom-split-photo" ${photo ? `src="${photo}"` : ''} alt="${escapeHtml(altName)}" />
            <div class="vote-nom-split-placeholder">
              <span class="vote-nom-split-mono">${escapeHtml(initial)}</span>
            </div>
          </div>
        `;
      };

      const photoChoicesHtml = (q.choices || []).map((ch, idx) => {
        const keysList = Array.isArray(ch.keys) && ch.keys.length
          ? ch.keys
          : (ch.key ? [ch.key] : []);
        const isMulti = keysList.length >= 2;
        const singleKey = keysList.length === 1 ? keysList[0] : null;
        const nomIdx = singleKey ? NOMINEES.findIndex((n) => n.key === singleKey) : -1;
        const nom = nomIdx >= 0 ? NOMINEES[nomIdx] : null;
        const hasVideoClip = Boolean(ch.video && String(ch.video).trim());
        const souvenirPhoto = ch.photo ? choicePhotos[ch.photo] : null;
        const visualChoiceMap = VISUAL_CHOICE_MEDIA[q.id] || null;
        const visualBase = visualChoiceMap && ch.label ? visualChoiceMap[ch.label] : null;
        const visualChoiceUrl = visualBase && questionImgProbed.has(visualBase) ? questionImgProbed.get(visualBase) : null;

        let singlePhoto = nomIdx >= 0 ? nomineePhotoUrls[nomIdx] : null;
        if (!isMulti && !singlePhoto && ch.image) {
          singlePhoto = ch.image;
        }
        if (!isMulti && !singlePhoto && souvenirPhoto) {
          singlePhoto = souvenirPhoto;
        }
        if (!isMulti && !singlePhoto && visualChoiceUrl) {
          singlePhoto = visualChoiceUrl;
        }

        const rawLabel = ch.label || (nom ? nom.name : '');
        const displayName = rawLabel;
        const initial = getDisplayInitial(rawLabel || (nom ? nom.name : ''));
        const isLongLabel = rawLabel.length > 22;
        const isQuote = rawLabel.trim().startsWith('«');
        const hasSub = Boolean(ch.sub && ch.sub.trim());
        const isLongSub = hasSub && ch.sub.trim().length > 52;
        const isSel = selectedVal === idx;
        const isEmojiPlaceholder = Boolean(ch.emoji);

        let visualHtml = '';
        if (isMulti) {
          visualHtml = `
            <div class="vote-nom-split vote-nom-split-${keysList.length}" style="grid-template-columns: repeat(${keysList.length}, 1fr);">
              ${keysList.map(renderSplitSlot).join('')}
            </div>
          `;
        } else {
          visualHtml = `
            <img class="vote-nom-photo" ${singlePhoto ? `src="${singlePhoto}"` : ''} alt="${escapeHtml(displayName)}" />
            <div class="vote-nom-placeholder">
              <span class="vote-nom-mono-ring ${isEmojiPlaceholder ? 'is-emoji' : ''}">
                ${isEmojiPlaceholder
                  ? `<span class="vote-nom-emoji" aria-hidden="true">${ch.emoji}</span>`
                  : `<span class="vote-nom-mono">${escapeHtml(initial)}</span>`}
              </span>
            </div>
          `;
        }

        let topLeftBtnHtml = '';
        if (hasVideoClip) {
          topLeftBtnHtml = `
            <button
              type="button"
              class="vote-media-btn has-media"
              data-proof-idx="${idx}"
              title="Lire le clip avec le son"
            ><span class="vote-media-ico" aria-hidden="true">▶&#xFE0E;</span> Voir le clip</button>
          `;
        } else if (ch.photo) {
          topLeftBtnHtml = `
            <button
              type="button"
              class="vote-media-btn vote-photo-btn ${souvenirPhoto ? 'has-media' : 'is-empty'}"
              data-photo-id="${escapeHtml(ch.photo)}"
              title="${souvenirPhoto ? 'Changer la photo souvenir' : 'Ajouter une photo souvenir'}"
            >${souvenirPhoto ? '↺ Photo' : '+ Photo'}</button>
          `;
        }

        return `
          <div class="vote-nom-card vote-photo-choice-card ${isMulti ? 'is-multi-photo' : ''} ${!isMulti && singlePhoto ? 'has-photo' : ''} ${!isMulti && !singlePhoto ? 'is-monogram-card' : ''} ${isLongSub ? 'has-long-sub' : ''} ${isSel ? 'selected' : ''}" data-choice-idx="${idx}" ${visualBase ? `data-visual-base="${escapeHtml(visualBase)}"` : ''}>
            ${visualHtml}
            <div class="vote-nom-grad"></div>
            <div class="vote-nom-inner-frame"></div>
            ${topLeftBtnHtml}
            <span class="vote-nom-check">✓</span>
            <div class="vote-nom-bottom">
              <p class="vote-nom-name ${isLongLabel ? 'is-long-label' : ''} ${isQuote ? 'is-quote' : ''}">${escapeHtml(displayName)}</p>
              ${hasSub ? `<p class="vote-nom-sub ${isLongSub ? 'is-long-sub' : ''}">${escapeHtml(ch.sub)}</p>` : ''}
            </div>
          </div>
        `;
      }).join('');
      const isDuelGrid = (q.choices || []).length === 2;
      optionsHtml = `<div class="vote-nominees-grid vote-photo-choices-grid ${isDuelGrid ? 'is-duel-grid' : ''}">${photoChoicesHtml}</div>`;
    } else {
      const allowedKeys = Array.isArray(q.nominees) && q.nominees.length ? q.nominees : null;
      const nomineesHtml = NOMINEES.map((n, idx) => {
        if (allowedKeys && !allowedKeys.includes(n.key)) return '';
        const photo = nomineePhotoUrls[idx];
        const isSel = selectedVal === idx;
        const nick = q.nicknames && q.nicknames[n.key] ? q.nicknames[n.key] : '';
        return `
          <div class="vote-nom-card ${photo ? 'has-photo' : 'is-monogram-card'} ${isSel ? 'selected' : ''}" data-nom-idx="${idx}">
            <img class="vote-nom-photo" ${photo ? `src="${photo}"` : ''} alt="${escapeHtml(n.name)}" />
            <div class="vote-nom-placeholder">
              <span class="vote-nom-mono-ring">
                <span class="vote-nom-mono">${escapeHtml(n.name.charAt(0))}</span>
              </span>
            </div>
            <div class="vote-nom-grad"></div>
            <div class="vote-nom-inner-frame"></div>
            <span class="vote-nom-check">✓</span>
            <div class="vote-nom-bottom">
              <p class="vote-nom-name">${escapeHtml(n.name)}</p>
              ${nick ? `<p class="vote-nom-sub">${escapeHtml(nick)}</p>` : ''}
            </div>
          </div>
        `;
      }).join('');
      optionsHtml = `<div class="vote-nominees-grid">${nomineesHtml}</div>`;
    }

    const hasSelection = hasValidAnswer(q, selectedVal);
    const isLastQuestion = currentVoteStep === total - 1;

    voteStage.innerHTML = `
      ${renderDemoQuickBarHtml()}
      <div class="vote-question-hero ${qImgUrl ? '' : 'no-media'}">
        <div
          class="vote-q-media ${qImgUrl ? 'has-img' : ''} ${orientCls}"
          data-q-media-id="${escapeHtml(q.id)}"
        >
          <img class="vote-q-img-blur" ${qImgUrl && qMeta && qMeta.isPortrait ? `src="${qImgUrl}"` : ''} alt="" aria-hidden="true" draggable="false" />
          <img class="vote-q-img-main" ${qImgUrl ? `src="${qImgUrl}"` : ''} alt="${escapeHtml(q.title)}" draggable="false" />
        </div>
        <div class="vote-q-copy">
          <p class="vote-q-kicker">${escapeHtml(q.badge)}</p>
          <h3 class="vote-q-title">${escapeHtml(q.title)}</h3>
          <p class="vote-q-desc">${escapeHtml(q.desc)}</p>
        </div>
      </div>

      ${optionsHtml}

      <div class="vote-nav-bar">
        <button type="button" class="btn-muted-sm" id="btn-vote-prev" ${currentVoteStep === 0 ? 'style="visibility:hidden"' : ''}>← Précédent</button>
        <div class="vote-next-wrap" id="vote-next-wrap">
          <button
            type="button"
            class="btn-passer-vote btn-vote-action ${hasSelection ? '' : 'is-locked'}"
            id="btn-vote-next"
            ${hasSelection ? '' : 'disabled aria-disabled="true"'}
          >
            <span>${isLastQuestion ? 'Sceller mon bulletin' : 'Question suivante'}</span>
            <span>${isLastQuestion ? '✦' : '→'}</span>
          </button>
          <span class="vote-required-hint ${hasSelection ? 'is-hidden' : ''}" id="vote-required-hint">Sélectionne un candidat pour continuer</span>
        </div>
      </div>
    `;

    const qHeroEl = voteStage.querySelector('.vote-question-hero');
    const qMediaEl = voteStage.querySelector('.vote-q-media');
    const qMediaMainImg = qMediaEl ? qMediaEl.querySelector('.vote-q-img-main') : null;
    if (qMediaMainImg) {
      qMediaMainImg.addEventListener('error', () => {
        if (qMediaEl) {
          qMediaEl.classList.remove('has-img', 'is-portrait', 'is-landscape');
        }
        if (qHeroEl) qHeroEl.classList.add('no-media');
      });
    }

    const applyQuestionImage = async (qId, url) => {
      if (!url) return;
      const meta = questionImgMeta[qId] || (await detectImageOrientation(url));
      if (!meta.ok) return;
      questionImages[qId] = url;
      questionImgMeta[qId] = meta;
      preloadImageUrl(url);

      const activeBox = voteStage.querySelector(`.vote-q-media[data-q-media-id="${qId}"]`);
      if (activeBox) {
        const hero = activeBox.closest('.vote-question-hero');
        const mainImg = activeBox.querySelector('.vote-q-img-main');
        const blurImg = activeBox.querySelector('.vote-q-img-blur');
        if (mainImg) mainImg.src = url;
        if (blurImg) {
          if (meta.isPortrait) {
            blurImg.src = url;
          } else {
            blurImg.removeAttribute('src');
          }
        }
        activeBox.classList.toggle('is-portrait', meta.isPortrait);
        activeBox.classList.toggle('is-landscape', !meta.isPortrait);
        activeBox.classList.add('has-img');
        if (hero) hero.classList.remove('no-media');
      }
    };

    const resolveIllustrationForQuestion = async (targetQ) => {
      if (!targetQ || NO_ILLUSTRATION_QUESTION_IDS.has(targetQ.id)) return;
      if (questionImages[targetQ.id]) {
        if (!questionImgMeta[targetQ.id]) {
          await applyQuestionImage(targetQ.id, questionImages[targetQ.id]);
        }
        return;
      }

      const fromQuestions = await probeQuestionMediaFromQuestionsDir(targetQ.id);
      if (fromQuestions) {
        await applyQuestionImage(targetQ.id, fromQuestions);
        return;
      }

      await loadQuestionIllustration(targetQ, (qId, url) => {
        applyQuestionImage(qId, url);
      });
    };

    resolveIllustrationForQuestion(q);

    // Charge les visuels des cartes choix uniquement si non déjà définis par ch.image
    const visualMap = VISUAL_CHOICE_MEDIA[q.id];
    if (visualMap) {
      (q.choices || []).forEach((ch) => {
        if (ch.image) return;
        const baseId = ch.label ? visualMap[ch.label] : null;
        if (!baseId) return;
        probeQuestionMediaFromQuestionsDir(baseId).then((url) => {
          if (!url || activeQuestionId !== q.id) return;
          const card = voteStage.querySelector(`.vote-photo-choice-card[data-visual-base="${baseId}"]`);
          if (card && !card.classList.contains('has-photo')) {
            const img = card.querySelector('.vote-nom-photo');
            if (img) img.src = url;
            card.classList.add('has-photo');
            card.classList.remove('is-monogram-card');
          }
        });
      });
    }

    // Préchargement fluide de la vignette de la question suivante
    const nextQ = VOTE_QUESTIONS[currentVoteStep + 1];
    if (nextQ) {
      if (!questionImages[nextQ.id] && !NO_ILLUSTRATION_QUESTION_IDS.has(nextQ.id)) {
        probeQuestionMediaFromQuestionsDir(nextQ.id).then((found) => {
          if (found) {
            preloadImageUrl(found);
            detectImageOrientation(found).then((meta) => {
              if (meta.ok) {
                questionImages[nextQ.id] = found;
                questionImgMeta[nextQ.id] = meta;
              }
            });
          }
        });
      }
      const nextVisualMap = VISUAL_CHOICE_MEDIA[nextQ.id];
      if (nextVisualMap) {
        (nextQ.choices || []).forEach((ch) => {
          if (ch.image) {
            preloadImageUrl(ch.image);
            return;
          }
          const baseId = ch.label ? nextVisualMap[ch.label] : null;
          if (baseId) probeQuestionMediaFromQuestionsDir(baseId);
        });
      }
    }

    voteStage.querySelectorAll('.vote-nom-photo').forEach((img) => {
      img.addEventListener('error', () => {
        const card = img.closest('.vote-nom-card');
        if (card) {
          card.classList.remove('has-photo');
          card.classList.add('is-monogram-card');
        }
      });
    });

    voteStage.querySelectorAll('.vote-nom-split-photo').forEach((img) => {
      img.addEventListener('error', () => {
        const slot = img.closest('.vote-nom-split-slot');
        if (slot) slot.classList.remove('has-photo');
      });
    });

    const btnNext = document.getElementById('btn-vote-next');
    const nextWrap = document.getElementById('vote-next-wrap');
    const requiredHint = document.getElementById('vote-required-hint');

    const unlockNextButton = () => {
      if (btnNext) {
        btnNext.disabled = false;
        btnNext.removeAttribute('aria-disabled');
        btnNext.classList.remove('is-locked');
      }
      if (requiredHint) {
        requiredHint.classList.add('is-hidden');
      }
    };

    bindDemoQuickBar();

    if (isPhotoChoices) {
      const allPhotoChoiceCards = Array.from(voteStage.querySelectorAll('.vote-photo-choice-card'));
      allPhotoChoiceCards.forEach((card) => {
        card.addEventListener('mouseenter', () => {
          if (audio && audio.playHoverSfx) audio.playHoverSfx();
        });
        card.addEventListener('click', () => {
          const picked = Number(card.dataset.choiceIdx);
          userVotes[q.id] = picked;
          saveVotesToStorage();
          if (audio && audio.playSelectSfx) audio.playSelectSfx();
          allPhotoChoiceCards.forEach((c) => {
            const isMatch = c === card;
            c.classList.toggle('selected', isMatch);
            c.classList.remove('just-selected');
            if (isMatch) {
              void c.offsetWidth;
              c.classList.add('just-selected');
            }
          });
          unlockNextButton();
        });
      });

      voteStage.querySelectorAll('.vote-media-btn[data-proof-idx]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          const idx = Number(btn.dataset.proofIdx);
          const choice = (q.choices || [])[idx];
          if (choice) openProofModal(choice);
        });
      });

      voteStage.querySelectorAll('.vote-photo-btn[data-photo-id]').forEach((btn) => {
        btn.addEventListener('click', (e) => {
          e.preventDefault();
          e.stopPropagation();
          pendingChoicePhotoId = btn.dataset.photoId;
          const input = ensureChoicePhotoInput();
          if (input) {
            input.value = '';
            input.click();
          }
        });
      });
    } else {
      const allVoteCards = Array.from(voteStage.querySelectorAll('.vote-nom-card'));
      allVoteCards.forEach((card) => {
        card.addEventListener('mouseenter', () => {
          if (audio && audio.playHoverSfx) audio.playHoverSfx();
        });
        card.addEventListener('click', () => {
          const picked = Number(card.dataset.nomIdx);
          userVotes[q.id] = picked;
          saveVotesToStorage();
          if (audio && audio.playSelectSfx) audio.playSelectSfx();
          allVoteCards.forEach((c) => {
            const isMatch = c === card;
            c.classList.toggle('selected', isMatch);
            c.classList.remove('just-selected');
            if (isMatch) {
              void c.offsetWidth;
              c.classList.add('just-selected');
            }
          });
          unlockNextButton();
        });
      });
    }

    document.getElementById('btn-vote-prev').addEventListener('click', () => {
      if (audio && audio.playHoverSfx) audio.playHoverSfx();
      if (currentVoteStep > 0) transitionVoteStep(currentVoteStep - 1, -1);
    });

    if (nextWrap) {
      nextWrap.addEventListener('click', () => {
        if (btnNext && btnNext.disabled) {
          if (requiredHint) {
            requiredHint.classList.remove('is-shake');
            void requiredHint.offsetWidth;
            requiredHint.classList.add('is-shake');
          }
          showToast('Sélectionne un candidat pour continuer');
        }
      });
    }

    btnNext.addEventListener('click', () => {
      if (btnNext.disabled || !hasValidAnswer(q, userVotes[q.id])) {
        showToast('Sélectionne un candidat pour continuer');
        return;
      }
      if (audio && audio.playConfirmSfx) audio.playConfirmSfx();
      transitionVoteStep(currentVoteStep + 1, 1);
    });
  }

  function dismissVoteIntro() {
    if (voteIntroTimer) {
      clearTimeout(voteIntroTimer);
      voteIntroTimer = null;
    }
    voteIntroScreen.classList.add('hidden');
    renderVoteStep();
    voteStage.classList.add('is-entering-next');
    void voteStage.offsetWidth;
    requestAnimationFrame(() => {
      voteStage.classList.remove('is-entering-next');
    });
  }

  function activateNativeVoteScroll() {
    savedMainScrollY = window.scrollY || document.documentElement.scrollTop || 0;
    document.documentElement.classList.add('vote-active');
    document.body.classList.add('vote-active');
    document.body.classList.remove('modal-open');
    document.documentElement.scrollTop = 0;
    document.body.scrollTop = 0;
    if (voteOverlay) voteOverlay.scrollTop = 0;
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function deactivateNativeVoteScroll() {
    document.documentElement.classList.remove('vote-active');
    document.body.classList.remove('vote-active');
    if (!document.querySelector('.modal-backdrop.open')) {
      document.body.classList.remove('modal-open');
    }
    requestAnimationFrame(() => {
      window.scrollTo({ top: savedMainScrollY, behavior: 'auto' });
    });
  }

  async function open(options = {}) {
    isDemoMode = Boolean(options && options.demo);
    // Passe strictement sur l'état audio 'VOTE' (fade-out 0.6s + pause des musiques, SFX UI conservés)
    if (audio && audio.setAudioScene) {
      audio.setAudioScene('VOTE');
    }

    if (isDemoMode) {
      activeVoter = { id: 'demo', name: 'MODE DÉMO' };
      blockedVoter = null;
      clearVotesMemory();
      currentVoteStep = typeof options.startStep === 'number' ? options.startStep : 0;
      showingChapterId = null;
      votePhase = 'voting';
      saveVotesToStorage();
      voteOverlay.classList.add('open');
      voteOverlay.setAttribute('aria-hidden', 'false');
      activateNativeVoteScroll();
      dismissVoteIntro();
      showToast('🧪 Mode Démo Vote actif (aucun enregistrement Supabase)');
      return;
    }

    if (options && options.invitedVoterKey) {
      invitedVoterKey = options.invitedVoterKey;
    }

    // Rafraîchit la liste des votants déjà scellés & l'état de révélation
    const [allVotes, revealed] = await Promise.all([
      fetchAllVotes(),
      getResultsRevealState()
    ]);
    sealedVoterIds = new Set((allVotes || []).map((v) => v.voter_id).filter(Boolean));
    resultsRevealed = Boolean(revealed);

    // Restaure la session votant (priorité au brouillon localStorage gates_2026_vote_draft puis sessionStorage)
    const savedDraft = readSavedVoteDraft();
    const savedSession = (savedDraft && savedDraft.voter) ? savedDraft.voter : loadActiveVoterSession();
    if (savedSession && (!invitedVoterKey || invitedVoterKey === savedSession.id)) {
      if (sealedVoterIds.has(savedSession.id)) {
        if (savedDraft && savedDraft.voter && savedDraft.voter.id === savedSession.id) {
          clearGlobalVoteDraft();
        }
        blockedVoter = { ...savedSession };
        activeVoter = null;
        saveActiveVoterSession(null);
        votePhase = 'already_voted';
      } else {
        activeVoter = savedSession;
        saveActiveVoterSession(activeVoter);
        loadVotesFromStorage(activeVoter.id);
        votePhase = 'voting';
      }
    } else {
      activeVoter = null;
      blockedVoter = null;
      votePhase = 'identify';
    }

    const answeredCount = activeVoter
      ? VOTE_QUESTIONS.filter((q) => userVotes[q.id] !== undefined).length
      : 0;
    const hasResume = Boolean(activeVoter && answeredCount > 0 && currentVoteStep <= VOTE_QUESTIONS.length);

    if (hasResume) {
      showingChapterId = null;
      if (voteIntroResume) {
        voteIntroResume.textContent = `${formatFirstName(activeVoter.name)} · Reprise auto : ${answeredCount} / ${VOTE_QUESTIONS.length} réponses sauvegardées`;
        voteIntroResume.classList.remove('is-hidden');
      }
      if (btnSkipVoteIntro) btnSkipVoteIntro.textContent = 'Reprendre mes votes →';
      if (btnResetVotes) btnResetVotes.classList.remove('is-hidden');
    } else {
      if (votePhase === 'voting') {
        currentVoteStep = 0;
        showingChapterId = VOTE_QUESTIONS[0] ? VOTE_QUESTIONS[0].chapter : null;
      }
      if (voteIntroResume) voteIntroResume.classList.add('is-hidden');
      if (btnSkipVoteIntro) btnSkipVoteIntro.textContent = 'Commencer maintenant →';
      if (btnResetVotes) btnResetVotes.classList.add('is-hidden');
    }

    voteOverlay.classList.add('open');
    voteOverlay.setAttribute('aria-hidden', 'false');
    activateNativeVoteScroll();

    if (options && options.skipIntro) {
      dismissVoteIntro();
      return;
    }

    voteIntroScreen.classList.remove('hidden');
    voteIntroFill.style.width = '0%';

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        voteIntroFill.style.width = '100%';
      });
    });

    if (voteIntroTimer) clearTimeout(voteIntroTimer);
    voteIntroTimer = setTimeout(dismissVoteIntro, hasResume ? 3600 : 2200);
  }

  function close() {
    closeProofModal();
    closePasscodeModal(null);
    // Synchronise immédiatement le dernier brouillon vers Supabase avant de quitter, puis nettoie la session active
    if (!isDemoMode && activeVoter && activeVoter.id && votePhase === 'voting') {
      flushCloudDraftSync(true);
    }
    if (isDemoMode) {
      clearDemoVoteDraft();
    } else {
      clearGlobalVoteDraft();
      saveActiveVoterSession(null);
      activeVoter = null;
    }
    isDemoMode = false;
    activeQuestionId = null;
    if (voteIntroTimer) clearTimeout(voteIntroTimer);
    voteOverlay.classList.remove('open');
    voteOverlay.setAttribute('aria-hidden', 'true');
    deactivateNativeVoteScroll();
    // Retour vers l'accueil / Menu -> relance automatiquement menu.mp3 en fondu doux
    if (audio && audio.setAudioScene) {
      audio.setAudioScene('MENU');
    }
  }

  function isOpen() {
    return Boolean(voteOverlay && voteOverlay.classList.contains('open'));
  }

  function refreshIfOpen() {
    if (isOpen() && voteIntroScreen && voteIntroScreen.classList.contains('hidden') && !showingChapterId && !isVoteTransitioning) {
      renderVoteStep();
    }
  }

  function init() {
    if (btnPasserVote) btnPasserVote.addEventListener('click', () => open());
    if (btnScrollToVote) {
      btnScrollToVote.addEventListener('click', () => {
        const target = document.getElementById('vote-cta-block');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
    if (btnSkipVoteIntro) btnSkipVoteIntro.addEventListener('click', dismissVoteIntro);
    if (btnResetVotes) btnResetVotes.addEventListener('click', resetAllVotes);
    if (btnExitVote) btnExitVote.addEventListener('click', close);

    // Restauration SYNCHRONE & IMMÉDIATE d'une session de vote active (Démo ou Réel) AVANT d'afficher la cinématique
    try {
      const params = new URLSearchParams(window.location.search);
      const isAdminOrCeremony = params.get('admin') === '1' || Boolean(params.get('ceremonie'));
      const invited = params.get('voter');
      if (invited && NOMINEES.some((n) => n.key === invited)) {
        invitedVoterKey = invited;
        setTimeout(() => open({ invitedVoterKey: invited, skipIntro: true }), 450);
      } else if (!isAdminOrCeremony) {
        const activeSession = readActiveVoteSession();
        if (activeSession) {
          if (onAutoResumeDraft) onAutoResumeDraft();

          if (activeSession.mode === 'demo') {
            isDemoMode = true;
            activeVoter = activeSession.voter || { id: 'demo', name: 'MODE DÉMO' };
            blockedVoter = null;
            clearVotesMemory();
            Object.keys(activeSession.answers || {}).forEach((k) => {
              userVotes[k] = activeSession.answers[k];
            });
            const savedStep = typeof activeSession.currentQuestionIndex === 'number'
              ? activeSession.currentQuestionIndex
              : (typeof activeSession.currentStep === 'number' ? activeSession.currentStep : 0);
            currentVoteStep = Math.max(0, Math.min(VOTE_QUESTIONS.length, savedStep));
            showingChapterId = null;
            votePhase = 'voting';
            voteOverlay.classList.add('open');
            voteOverlay.setAttribute('aria-hidden', 'false');
            activateNativeVoteScroll();
            dismissVoteIntro();
            const stepNum = Math.min(currentVoteStep + 1, VOTE_QUESTIONS.length);
            showToast(`🧪 Session Démo restaurée (Q${stepNum}/${VOTE_QUESTIONS.length})`);
          } else if (activeSession.voter && activeSession.voter.id) {
            isDemoMode = false;
            activeVoter = { id: activeSession.voter.id, name: activeSession.voter.name };
            blockedVoter = null;
            saveActiveVoterSession(activeVoter);
            loadVotesFromStorage(activeVoter.id);
            showingChapterId = null;
            votePhase = 'voting';
            voteOverlay.classList.add('open');
            voteOverlay.setAttribute('aria-hidden', 'false');
            activateNativeVoteScroll();
            dismissVoteIntro();
            const stepNum = Math.min(currentVoteStep + 1, VOTE_QUESTIONS.length);
            showToast(`Reprise auto de ton vote, ${formatFirstName(activeVoter.name)} (Q${stepNum}/${VOTE_QUESTIONS.length})`);

            // Vérification Supabase en arrière-plan (au cas où ce votant aurait déjà scellé sur un autre appareil)
            const resumedVoterId = activeVoter.id;
            getVoterBallot(resumedVoterId).then((existing) => {
              if (!existing) return;
              clearGlobalVoteDraft();
              try { localStorage.removeItem(getDraftStorageKey(resumedVoterId)); } catch (_) {}
              if (activeVoter && activeVoter.id === resumedVoterId && !isDemoMode) {
                blockedVoter = { id: resumedVoterId, name: activeVoter.name, created_at: existing.created_at };
                activeVoter = null;
                saveActiveVoterSession(null);
                votePhase = 'already_voted';
                renderVoteStep();
              }
            }).catch(() => {});
          }
        }
      }
    } catch (_) {}

    restoreQuestionImages((qId, url) => {
      questionImages[qId] = url;
    });

    ensureProofModal();
    ensureChoicePhotoInput();

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isPasscodeModalOpen()) {
        e.stopImmediatePropagation();
        closePasscodeModal(null);
        return;
      }
      if (e.key === 'Escape' && isProofModalOpen()) {
        e.stopImmediatePropagation();
        closeProofModal();
      }
    }, true);

    restoreChoicePhotos((photoId, url) => {
      choicePhotos[photoId] = url;
      if (isOpen() && !showingChapterId && !isVoteTransitioning) {
        const curQ = VOTE_QUESTIONS[currentVoteStep];
        if (curQ && (curQ.choices || []).some((ch) => ch.photo === photoId)) {
          renderVoteStep();
        }
      }
    });
  }

  return {
    init,
    open,
    close,
    isOpen,
    refreshIfOpen,
    syncSealedState,
    submitBallot
  };
}
