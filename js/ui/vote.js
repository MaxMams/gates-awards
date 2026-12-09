/* =========================================================================
   UI VOTE — SYSTÈME DE VOTE PAR CHAPITRES (FORMAT A PHOTO · FORMAT B TEXTE)
   Sauvegarde locale automatique + hook prêt pour Supabase
   ========================================================================= */

import { NOMINEES } from '../data/nominees.js';
import { VOTE_CHAPTERS, VOTE_QUESTIONS } from '../data/questions.js';
import {
  restoreQuestionImages,
  loadQuestionIllustration,
  saveChoiceMediaToDB,
  deleteChoiceMediaFromDB,
  detectMediaKind,
  probeChoiceMedia,
  restoreChoiceMedia,
  saveChoicePhotoToDB,
  restoreChoicePhotos
} from '../engine/storage.js';

const VOTE_STORAGE_KEY = 'gates_awards_2026_votes_v1';

const QUESTION_IMAGE_ALIASES = {
  plus_grande_deception_2026: ['deception_2026'],
  plus_gros_changement_2026: ['bouleversement_2026'],
  mvp_soirees_2026: ['mvp_ambianceur_2026']
};

const VISUAL_CHOICE_MEDIA = {
  meilleur_jeu_2026: {
    'Fortnite': 'fortnite_2026',
    'EA FC / FIFA': 'fifa_2026',
    'Mario Kart': 'mario_kart_2026',
    'Minecraft': 'minecraft_2026',
    'Rocket League': 'rocket_league_2026'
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

export function createVoteManager({ getNomineePhotoUrls, showToast }) {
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
  const btnPasserVote = document.getElementById('btn-passer-vote');
  const btnScrollToVote = document.getElementById('btn-scroll-to-vote');

  let currentVoteStep = 0;
  let showingChapterId = null;
  let voteIntroTimer = null;
  let pendingChoicePhotoId = null;
  let activeProofChoice = null;
  let isVoteTransitioning = false;
  const userVotes = {};
  const questionImages = {};
  const questionImgMeta = {};
  const questionImgProbed = new Map();
  const preloadedUrls = new Set();
  const choiceMedia = {};
  const choicePhotos = {};
  let activeBgQuestionId = null;
  let voteBgEl = null;
  let voteBgImgEl = null;

  let proofModalEl = null;
  let proofInputEl = null;
  let choicePhotoInputEl = null;

  function ensureVoteQuestionBg() {
    if (voteBgEl) return voteBgEl;
    if (!voteOverlay) return null;

    const existing = document.getElementById('vote-question-bg');
    if (existing) {
      voteBgEl = existing;
    } else {
      voteBgEl = document.createElement('div');
      voteBgEl.id = 'vote-question-bg';
      voteBgEl.className = 'vote-question-bg';
      voteBgEl.setAttribute('aria-hidden', 'true');
      voteBgEl.innerHTML = `
        <img class="vote-question-bg-img" alt="" />
        <div class="vote-question-bg-scrim"></div>
      `;
      voteOverlay.insertBefore(voteBgEl, voteOverlay.firstChild);
    }

    voteBgImgEl = voteBgEl.querySelector('.vote-question-bg-img');
    return voteBgEl;
  }

  function clearQuestionBg() {
    activeBgQuestionId = null;
    if (voteBgEl) {
      voteBgEl.classList.remove('is-visible');
    }
    if (voteOverlay) {
      voteOverlay.classList.remove('has-question-bg');
    }
  }

  function preloadImageUrl(url) {
    if (!url || preloadedUrls.has(url)) return;
    preloadedUrls.add(url);
    const img = new Image();
    img.src = url;
  }

  async function probeQuestionMediaFromQuestionsDir(qId) {
    if (!qId) return null;
    if (questionImgProbed.has(qId)) return questionImgProbed.get(qId);

    const bases = [qId, ...(QUESTION_IMAGE_ALIASES[qId] || [])];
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

  function setQuestionBg(qId, url) {
    ensureVoteQuestionBg();
    if (!voteBgEl || !voteBgImgEl) return;
    if (activeBgQuestionId !== qId) return;

    if (!url) {
      voteBgEl.classList.remove('is-visible');
      if (voteOverlay) voteOverlay.classList.remove('has-question-bg');
      return;
    }

    const applyVisible = () => {
      if (activeBgQuestionId !== qId) return;
      if (voteBgImgEl.getAttribute('src') !== url) {
        voteBgImgEl.src = url;
      }
      voteBgEl.classList.add('is-visible');
      if (voteOverlay) voteOverlay.classList.add('has-question-bg');
    };

    if (preloadedUrls.has(url)) {
      applyVisible();
    } else {
      const loader = new Image();
      loader.onload = () => {
        preloadedUrls.add(url);
        applyVisible();
      };
      loader.onerror = () => {
        if (activeBgQuestionId !== qId) return;
        voteBgEl.classList.remove('is-visible');
        if (voteOverlay) voteOverlay.classList.remove('has-question-bg');
      };
      loader.src = url;
    }
  }

  function openQuestionImageLightbox(q, url) {
    if (!url) return;
    activeProofChoice = null;
    const modal = ensureProofModal();
    const titleEl = document.getElementById('proof-modal-title');
    const subEl = document.getElementById('proof-modal-sub');
    const stageEl = document.getElementById('proof-stage');
    const btnUpload = document.getElementById('btn-proof-upload');
    const btnClear = document.getElementById('btn-proof-clear');

    stopProofMediaPlayback();

    if (titleEl) titleEl.textContent = q.title || 'Illustration';
    if (subEl) {
      subEl.textContent = q.badge || '';
      subEl.classList.toggle('is-hidden', !q.badge);
    }
    if (btnUpload) btnUpload.classList.add('is-hidden');
    if (btnClear) btnClear.classList.add('is-hidden');

    if (stageEl) {
      stageEl.className = 'lightbox-proof-stage is-image';
      stageEl.innerHTML = `
        <img id="proof-image" class="lightbox-proof-img" src="${url}" alt="${escapeHtml(q.title || 'Illustration')}" />
      `;
    }

    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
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
      proofModalEl.setAttribute('aria-hidden', 'true');
      proofModalEl.setAttribute('role', 'dialog');
      proofModalEl.setAttribute('aria-modal', 'true');
      proofModalEl.setAttribute('aria-labelledby', 'proof-modal-title');
      proofModalEl.innerHTML = `
        <div class="lightbox-box lightbox-proof-box">
          <div class="lightbox-bar lightbox-proof-bar">
            <div class="lightbox-proof-heading">
              <span id="proof-modal-title" class="lightbox-proof-title">PREUVE OFFICIELLE</span>
              <span id="proof-modal-sub" class="lightbox-proof-sub"></span>
            </div>
            <div class="lightbox-proof-actions">
              <button type="button" id="btn-proof-upload" class="btn-gold-sm">✦ Importer</button>
              <button type="button" id="btn-proof-clear" class="btn-muted-sm is-hidden">Retirer</button>
              <button type="button" id="btn-proof-close" class="btn-close-modal" aria-label="Fermer">✕</button>
            </div>
          </div>
          <div id="proof-stage" class="lightbox-proof-stage"></div>
        </div>
      `;
      document.body.appendChild(proofModalEl);
    }

    proofInputEl = document.getElementById('hidden-proof-media-input');
    if (!proofInputEl) {
      proofInputEl = document.createElement('input');
      proofInputEl.type = 'file';
      proofInputEl.id = 'hidden-proof-media-input';
      proofInputEl.className = 'sr-file';
      proofInputEl.accept = 'video/*,audio/*,image/*,.mp4,.mov,.MOV,.mp3,.m4a,.jpg,.png,.webp';
      document.body.appendChild(proofInputEl);
    }

    const btnClose = document.getElementById('btn-proof-close');
    const btnUpload = document.getElementById('btn-proof-upload');
    const btnClear = document.getElementById('btn-proof-clear');
    const stageEl = document.getElementById('proof-stage');

    if (btnClose && !btnClose.dataset.bound) {
      btnClose.dataset.bound = '1';
      btnClose.addEventListener('click', closeProofModal);
    }

    if (!proofModalEl.dataset.bound) {
      proofModalEl.dataset.bound = '1';
      proofModalEl.addEventListener('click', (e) => {
        if (e.target === proofModalEl) closeProofModal();
      });
    }

    if (btnUpload && !btnUpload.dataset.bound) {
      btnUpload.dataset.bound = '1';
      btnUpload.addEventListener('click', () => {
        if (!activeProofChoice || !activeProofChoice.media) return;
        proofInputEl.value = '';
        proofInputEl.click();
      });
    }

    if (btnClear && !btnClear.dataset.bound) {
      btnClear.dataset.bound = '1';
      btnClear.addEventListener('click', async () => {
        if (!activeProofChoice || !activeProofChoice.media) return;
        const mediaId = activeProofChoice.media;
        const prev = choiceMedia[mediaId];
        if (prev && prev.url && prev.url.startsWith('blob:')) {
          URL.revokeObjectURL(prev.url);
        }
        delete choiceMedia[mediaId];
        await deleteChoiceMediaFromDB(mediaId);

        const localFallback = await probeChoiceMedia(mediaId);
        if (localFallback) {
          choiceMedia[mediaId] = localFallback;
        }

        renderProofModalContent(activeProofChoice);
        if (isOpen() && !showingChapterId && !isVoteTransitioning) renderVoteStep();
        showToast('Preuve locale retirée');
      });
    }

    if (proofInputEl && !proofInputEl.dataset.bound) {
      proofInputEl.dataset.bound = '1';
      proofInputEl.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (file && activeProofChoice && activeProofChoice.media) {
          await handleProofFileUpload(activeProofChoice.media, file);
        }
      });
    }

    if (stageEl && !stageEl.dataset.bound) {
      stageEl.dataset.bound = '1';
      stageEl.addEventListener('dragover', (e) => {
        e.preventDefault();
        stageEl.classList.add('drag-over');
      });
      stageEl.addEventListener('dragleave', () => stageEl.classList.remove('drag-over'));
      stageEl.addEventListener('drop', async (e) => {
        e.preventDefault();
        stageEl.classList.remove('drag-over');
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file && activeProofChoice && activeProofChoice.media) {
          await handleProofFileUpload(activeProofChoice.media, file);
        }
      });
    }

    return proofModalEl;
  }

  async function handleProofFileUpload(mediaId, file) {
    const prev = choiceMedia[mediaId];
    if (prev && prev.url && prev.url.startsWith('blob:')) {
      URL.revokeObjectURL(prev.url);
    }
    const url = URL.createObjectURL(file);
    const kind = detectMediaKind(file.name || mediaId, file.type);
    choiceMedia[mediaId] = {
      url,
      kind,
      name: file.name || mediaId,
      source: 'db'
    };
    await saveChoiceMediaToDB(mediaId, file);
    if (activeProofChoice && activeProofChoice.media === mediaId) {
      renderProofModalContent(activeProofChoice);
    }
    if (isOpen() && !showingChapterId && !isVoteTransitioning) {
      renderVoteStep();
    }
    showToast('Preuve sauvegardée localement');
  }

  function stopProofMediaPlayback() {
    if (!proofModalEl) return;
    proofModalEl.querySelectorAll('video, audio').forEach((el) => {
      try {
        el.pause();
        el.removeAttribute('src');
        el.load();
      } catch (_) {}
    });
  }

  function renderProofModalContent(choice) {
    ensureProofModal();
    const titleEl = document.getElementById('proof-modal-title');
    const subEl = document.getElementById('proof-modal-sub');
    const stageEl = document.getElementById('proof-stage');
    const btnUpload = document.getElementById('btn-proof-upload');
    const btnClear = document.getElementById('btn-proof-clear');

    stopProofMediaPlayback();

    const mediaId = choice.media;
    const entry = mediaId ? choiceMedia[mediaId] : null;
    if (titleEl) titleEl.textContent = choice.label || 'Preuve officielle';
    if (subEl) {
      subEl.textContent = choice.sub || '';
      subEl.classList.toggle('is-hidden', !choice.sub);
    }
    if (btnUpload) {
      btnUpload.classList.remove('is-hidden');
      btnUpload.textContent = entry ? '↺ Changer' : '✦ Importer';
    }
    if (btnClear) btnClear.classList.toggle('is-hidden', !(entry && entry.source === 'db'));

    if (!stageEl) return;

    if (!entry) {
      stageEl.className = 'lightbox-proof-stage is-empty';
      stageEl.innerHTML = `
        <div class="lightbox-proof-empty">
          <div class="lightbox-proof-empty-icon">▶</div>
          <p class="lightbox-proof-empty-title">Aucune preuve chargée</p>
          <p class="lightbox-proof-empty-desc">
            Importez une vidéo, un audio ou une image depuis cet appareil (sauvegarde locale IndexedDB), ou déposez le fichier
            <code>./questions/${escapeHtml(mediaId)}.mp4</code> <span class="lightbox-proof-exts">(.mov, .mp3, .m4a, .jpg, .png, .webp)</span>.
          </p>
          <button type="button" class="btn-passer-vote lightbox-proof-pick-btn" id="btn-proof-empty-pick">
            <span>✦ Choisir un fichier</span>
          </button>
          <p class="lightbox-proof-drop-hint">ou glissez-déposez le fichier ici</p>
        </div>
      `;
      const pickBtn = document.getElementById('btn-proof-empty-pick');
      if (pickBtn) {
        pickBtn.addEventListener('click', () => {
          proofInputEl.value = '';
          proofInputEl.click();
        });
      }
      return;
    }

    if (entry.kind === 'video') {
      stageEl.className = 'lightbox-proof-stage is-video';
      stageEl.innerHTML = `
        <video id="proof-video" class="lightbox-proof-video" controls playsinline></video>
      `;
      const vid = document.getElementById('proof-video');
      if (vid) {
        vid.src = entry.url;
        vid.muted = false;
        vid.play().catch(() => {});
      }
    } else if (entry.kind === 'audio') {
      const nomineePhotoUrls = getNomineePhotoUrls();
      const firstKey = Array.isArray(choice.keys) && choice.keys.length ? choice.keys[0] : choice.key;
      const nomIdx = firstKey ? NOMINEES.findIndex((n) => n.key === firstKey) : -1;
      const photo = nomIdx >= 0 ? nomineePhotoUrls[nomIdx] : null;
      const initial = getDisplayInitial(choice.label || firstKey || '♪');
      stageEl.className = 'lightbox-proof-stage is-audio';
      stageEl.innerHTML = `
        <div class="lightbox-proof-audio-card">
          <div class="lightbox-proof-audio-cover ${photo ? 'has-photo' : ''}">
            <img src="${photo || ''}" alt="${escapeHtml(choice.label || '')}" />
            <span class="lightbox-proof-audio-mono">${escapeHtml(initial)}</span>
          </div>
          <p class="lightbox-proof-audio-kicker">Extrait Audio · 2026</p>
          <p class="lightbox-proof-audio-label">${escapeHtml(choice.label || '')}</p>
          ${choice.sub ? `<p class="lightbox-proof-audio-sub">${escapeHtml(choice.sub)}</p>` : ''}
          <audio id="proof-audio" class="lightbox-proof-audio" controls></audio>
        </div>
      `;
      const aud = document.getElementById('proof-audio');
      if (aud) {
        aud.src = entry.url;
        aud.muted = false;
        aud.play().catch(() => {});
      }
    } else {
      stageEl.className = 'lightbox-proof-stage is-image';
      stageEl.innerHTML = `
        <img id="proof-image" class="lightbox-proof-img" src="${entry.url}" alt="${escapeHtml(choice.label || 'Preuve')}" />
      `;
    }
  }

  function openProofModal(choice) {
    if (!choice || !choice.media) return;
    activeProofChoice = choice;
    const modal = ensureProofModal();
    renderProofModalContent(choice);
    modal.classList.add('open');
    modal.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeProofModal() {
    if (!proofModalEl || !proofModalEl.classList.contains('open')) return;
    stopProofMediaPlayback();
    proofModalEl.classList.remove('open');
    proofModalEl.setAttribute('aria-hidden', 'true');
    activeProofChoice = null;
    if (!document.querySelector('.modal-backdrop.open') && !isOpen()) {
      document.body.classList.remove('modal-open');
    }
  }

  function isProofModalOpen() {
    return Boolean(proofModalEl && proofModalEl.classList.contains('open'));
  }

  function getChapterById(chapId) {
    return VOTE_CHAPTERS.find((c) => c.id === chapId) || VOTE_CHAPTERS[0];
  }

  function saveVotesToStorage() {
    try {
      localStorage.setItem(VOTE_STORAGE_KEY, JSON.stringify({
        votes: userVotes,
        step: currentVoteStep
      }));
    } catch (_) {}
  }

  function loadVotesFromStorage() {
    try {
      const raw = localStorage.getItem(VOTE_STORAGE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (parsed && parsed.votes && typeof parsed.votes === 'object') {
        Object.keys(parsed.votes).forEach((k) => {
          userVotes[k] = parsed.votes[k];
        });
      }
      if (typeof parsed.step === 'number' && parsed.step >= 0 && parsed.step <= VOTE_QUESTIONS.length) {
        currentVoteStep = parsed.step;
      }
    } catch (_) {}
  }

  function formatVotePickLabel(q, val) {
    if (val === undefined || val === null) return 'Aucun choix';
    if (q.type === 'choices' || q.type === 'duos') {
      const choices = q.choices || [];
      const item = choices[val];
      if (!item) return 'Aucun choix';
      const hasDupLabel = choices.filter((c) => c.label === item.label).length > 1;
      return hasDupLabel && item.sub ? `${item.label} — ${item.sub}` : item.label;
    }
    const nom = NOMINEES[val];
    return nom ? nom.name : 'Aucun choix';
  }

  /**
   * Construit le payload structuré du bulletin final.
   * Point d'intégration direct pour brancher Supabase ultérieurement.
   */
  async function submitBallot() {
    const payload = {
      edition: 4,
      sealedAt: new Date().toISOString(),
      votes: { ...userVotes },
      summary: VOTE_QUESTIONS.map((q) => ({
        questionId: q.id,
        chapter: q.chapter,
        type: q.type || 'nominees',
        value: userVotes[q.id],
        label: formatVotePickLabel(q, userVotes[q.id])
      }))
    };

    // TODO (Supabase) : envoyer `payload` vers votre table `ballots` ici
    // ex. await supabase.from('ballots').insert([payload]);
    saveVotesToStorage();
    return payload;
  }

  function resetAllVotes() {
    Object.keys(userVotes).forEach((k) => delete userVotes[k]);
    currentVoteStep = 0;
    showingChapterId = VOTE_QUESTIONS[0] ? VOTE_QUESTIONS[0].chapter : null;
    try { localStorage.removeItem(VOTE_STORAGE_KEY); } catch (_) {}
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
      voteOverlay.scrollTo({ top: 0, behavior: 'auto' });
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

  function renderVoteStep() {
    const total = VOTE_QUESTIONS.length;
    const nomineePhotoUrls = getNomineePhotoUrls();

    // 1. Écran de transition de chapitre
    if (showingChapterId) {
      clearQuestionBg();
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
        animateVoteSwap(1, () => {
          showingChapterId = null;
          renderVoteStep();
        });
      });
      return;
    }

    // 2. Récapitulatif final groupé par chapitre
    if (currentVoteStep >= total) {
      clearQuestionBg();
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

      voteStage.innerHTML = `
        <div class="vote-summary-box">
          <p class="modal-eyebrow">Bulletin Prêt · Édition 4</p>
          <h3 class="modal-title">Votre bulletin est prêt</h3>
          <p style="font-size:13.5px; color:var(--stone); margin-top:10px;">Vérifiez vos choix avant de sceller définitivement votre vote.</p>
          <div class="vote-summary-list">${rowsHtml}</div>
          <div class="vote-nav-bar">
            <button type="button" class="btn-muted-sm" id="btn-vote-back-last">← Modifier mes choix</button>
            <button type="button" class="btn-passer-vote btn-vote-action" id="btn-seal-ballot">Sceller mon bulletin ✦</button>
          </div>
        </div>
      `;

      document.getElementById('btn-vote-back-last').addEventListener('click', () => {
        transitionVoteStep(total - 1, -1);
      });

      document.getElementById('btn-seal-ballot').addEventListener('click', async () => {
        await submitBallot();
        animateVoteSwap(1, () => {
          voteStage.innerHTML = `
            <div class="vote-summary-box">
              <p class="modal-eyebrow">Vote Enregistré · Merci</p>
              <h3 class="modal-title">Bulletin scellé pour 2026</h3>
              <p style="font-size:14.5px; color:rgba(239,236,230,0.82); line-height:1.65; max-width:480px; margin:14px auto 28px;">
                Vos votes pour l’Édition 4 des Gâtés Awards ont bien été enregistrés. Rendez-vous lors de la révélation officielle !
              </p>
              <button type="button" class="btn-cinema-ghost" id="btn-finish-vote">Retourner aux nominés</button>
            </div>
          `;
          document.getElementById('btn-finish-vote').addEventListener('click', close);
        });
      });
      return;
    }

    // 3. Question en cours (Format A : Photos / Format B : Cartes texte)
    const q = VOTE_QUESTIONS[currentVoteStep];
    activeBgQuestionId = q.id;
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
            <img class="vote-nom-split-photo" src="${photo || ''}" alt="${escapeHtml(altName)}" />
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
        const mediaEntry = ch.media ? choiceMedia[ch.media] : null;
        const souvenirPhoto = ch.photo ? choicePhotos[ch.photo] : null;
        const visualChoiceMap = VISUAL_CHOICE_MEDIA[q.id] || null;
        const visualBase = visualChoiceMap && ch.label ? visualChoiceMap[ch.label] : null;
        const visualChoiceUrl = visualBase && questionImgProbed.has(visualBase) ? questionImgProbed.get(visualBase) : null;

        let singlePhoto = nomIdx >= 0 ? nomineePhotoUrls[nomIdx] : null;
        if (!isMulti && !singlePhoto && souvenirPhoto) {
          singlePhoto = souvenirPhoto;
        }
        if (!isMulti && !singlePhoto && visualChoiceUrl) {
          singlePhoto = visualChoiceUrl;
        }
        if (!isMulti && !singlePhoto && mediaEntry && mediaEntry.kind === 'image') {
          singlePhoto = mediaEntry.url;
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
            <img class="vote-nom-photo" src="${singlePhoto || ''}" alt="${escapeHtml(displayName)}" />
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
        if (ch.media) {
          let btnLabel = '<span class="vote-media-ico" aria-hidden="true">▶</span> Voir le clip';
          let btnTitle = 'Lire ou importer le clip preuve';
          if (mediaEntry) {
            if (mediaEntry.kind === 'image') {
              btnLabel = '<span class="vote-media-ico" aria-hidden="true">🖼</span> Voir la preuve';
              btnTitle = 'Afficher la preuve en grand';
            } else if (mediaEntry.kind === 'audio') {
              btnLabel = '<span class="vote-media-ico" aria-hidden="true">▶</span> Écouter';
              btnTitle = 'Écouter l’extrait audio';
            } else {
              btnLabel = '<span class="vote-media-ico" aria-hidden="true">▶</span> Voir le clip';
              btnTitle = 'Lire le clip avec le son';
            }
          }
          topLeftBtnHtml = `
            <button
              type="button"
              class="vote-media-btn ${mediaEntry ? 'has-media' : 'is-empty'}"
              data-proof-idx="${idx}"
              title="${escapeHtml(btnTitle)}"
            >${btnLabel}</button>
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
      optionsHtml = `<div class="vote-nominees-grid vote-photo-choices-grid">${photoChoicesHtml}</div>`;
    } else {
      const allowedKeys = Array.isArray(q.nominees) && q.nominees.length ? q.nominees : null;
      const nomineesHtml = NOMINEES.map((n, idx) => {
        if (allowedKeys && !allowedKeys.includes(n.key)) return '';
        const photo = nomineePhotoUrls[idx];
        const isSel = selectedVal === idx;
        const nick = q.nicknames && q.nicknames[n.key] ? q.nicknames[n.key] : '';
        return `
          <div class="vote-nom-card ${photo ? 'has-photo' : 'is-monogram-card'} ${isSel ? 'selected' : ''}" data-nom-idx="${idx}">
            <img class="vote-nom-photo" src="${photo || ''}" alt="${escapeHtml(n.name)}" />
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

    voteStage.innerHTML = `
      <div class="vote-question-hero">
        <div
          class="vote-q-media ${qImgUrl ? 'has-img' : ''} ${orientCls}"
          data-q-media-id="${escapeHtml(q.id)}"
          ${qImgUrl ? 'role="button" tabindex="0" aria-label="Agrandir l’illustration"' : ''}
        >
          <img class="vote-q-img-blur" src="${qImgUrl && qMeta && qMeta.isPortrait ? qImgUrl : ''}" alt="" aria-hidden="true" />
          <img class="vote-q-img-main" src="${qImgUrl}" alt="${escapeHtml(q.title)}" />
          <div class="vote-q-placeholder">
            <div class="vote-q-emoji">${q.emoji}</div>
            <p class="vote-q-media-hint">${escapeHtml(q.defaultHint)}</p>
          </div>
          <span class="vote-q-zoom-badge" aria-hidden="true">⛶ Agrandir</span>
        </div>
        <div>
          <p class="vote-q-kicker">${escapeHtml(q.badge)}</p>
          <h3 class="vote-q-title">${escapeHtml(q.title)}</h3>
          <p class="vote-q-desc">${escapeHtml(q.desc)}</p>
        </div>
      </div>

      ${optionsHtml}

      <div class="vote-nav-bar">
        <button type="button" class="btn-muted-sm" id="btn-vote-prev" ${currentVoteStep === 0 ? 'style="visibility:hidden"' : ''}>← Précédent</button>
        <button type="button" class="btn-passer-vote btn-vote-action" id="btn-vote-next" ${selectedVal === undefined ? 'style="opacity:0.45"' : ''}>
          <span>${currentVoteStep === total - 1 ? 'Voir le récapitulatif' : 'Question suivante'}</span>
          <span>→</span>
        </button>
      </div>
    `;

    const qMediaEl = voteStage.querySelector('.vote-q-media');
    const qMediaMainImg = qMediaEl ? qMediaEl.querySelector('.vote-q-img-main') : null;
    if (qMediaMainImg) {
      qMediaMainImg.addEventListener('error', () => {
        if (qMediaEl) {
          qMediaEl.classList.remove('has-img', 'is-portrait', 'is-landscape');
          qMediaEl.removeAttribute('role');
          qMediaEl.removeAttribute('tabindex');
        }
      });
    }

    if (qMediaEl) {
      const triggerZoom = () => {
        const curUrl = questionImages[q.id];
        if (curUrl && qMediaEl.classList.contains('has-img')) {
          openQuestionImageLightbox(q, curUrl);
        }
      };
      qMediaEl.addEventListener('click', triggerZoom);
      qMediaEl.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          triggerZoom();
        }
      });
    }

    const applyQuestionImage = async (qId, url) => {
      if (!url) return;
      const meta = questionImgMeta[qId] || (await detectImageOrientation(url));
      if (!meta.ok) return;
      questionImages[qId] = url;
      questionImgMeta[qId] = meta;
      preloadImageUrl(url);

      if (activeBgQuestionId === qId) {
        setQuestionBg(qId, url);
      }

      const activeBox = voteStage.querySelector(`.vote-q-media[data-q-media-id="${qId}"]`);
      if (activeBox) {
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
        activeBox.setAttribute('role', 'button');
        activeBox.setAttribute('tabindex', '0');
        activeBox.setAttribute('aria-label', 'Agrandir l’illustration');
      }
    };

    const resolveIllustrationForQuestion = async (targetQ) => {
      if (!targetQ) return;
      if (questionImages[targetQ.id]) {
        setQuestionBg(targetQ.id, questionImages[targetQ.id]);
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

      let foundFallback = false;
      await loadQuestionIllustration(targetQ, (qId, url) => {
        foundFallback = true;
        applyQuestionImage(qId, url);
      });
      if (!foundFallback && activeBgQuestionId === targetQ.id) {
        setQuestionBg(targetQ.id, null);
      }
    };

    resolveIllustrationForQuestion(q);

    // Charge les visuels des cartes choix (ex. meilleur_jeu_2026 : Fortnite, FIFA, Minecraft...)
    const visualMap = VISUAL_CHOICE_MEDIA[q.id];
    if (visualMap) {
      Object.values(visualMap).forEach((baseId) => {
        probeQuestionMediaFromQuestionsDir(baseId).then((url) => {
          if (!url || activeBgQuestionId !== q.id) return;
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

    // Préchargement fluide de la question suivante pour éviter tout flash noir
    const nextQ = VOTE_QUESTIONS[currentVoteStep + 1];
    if (nextQ) {
      if (!questionImages[nextQ.id]) {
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
        Object.values(nextVisualMap).forEach((baseId) => {
          probeQuestionMediaFromQuestionsDir(baseId);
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

    if (isPhotoChoices) {
      const allPhotoChoiceCards = Array.from(voteStage.querySelectorAll('.vote-photo-choice-card'));
      allPhotoChoiceCards.forEach((card) => {
        card.addEventListener('click', () => {
          const picked = Number(card.dataset.choiceIdx);
          userVotes[q.id] = picked;
          saveVotesToStorage();
          allPhotoChoiceCards.forEach((c) => {
            const isMatch = c === card;
            c.classList.toggle('selected', isMatch);
            c.classList.remove('just-selected');
            if (isMatch) {
              void c.offsetWidth;
              c.classList.add('just-selected');
            }
          });
          if (btnNext) btnNext.style.opacity = '1';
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
        card.addEventListener('click', () => {
          const picked = Number(card.dataset.nomIdx);
          userVotes[q.id] = picked;
          saveVotesToStorage();
          allVoteCards.forEach((c) => {
            const isMatch = c === card;
            c.classList.toggle('selected', isMatch);
            c.classList.remove('just-selected');
            if (isMatch) {
              void c.offsetWidth;
              c.classList.add('just-selected');
            }
          });
          if (btnNext) btnNext.style.opacity = '1';
        });
      });
    }

    document.getElementById('btn-vote-prev').addEventListener('click', () => {
      if (currentVoteStep > 0) transitionVoteStep(currentVoteStep - 1, -1);
    });

    btnNext.addEventListener('click', () => {
      if (userVotes[q.id] === undefined) {
        showToast('Sélectionnez une réponse pour continuer');
        return;
      }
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

  function open() {
    loadVotesFromStorage();
    const answeredCount = VOTE_QUESTIONS.filter((q) => userVotes[q.id] !== undefined).length;
    const hasResume = answeredCount > 0 && currentVoteStep < VOTE_QUESTIONS.length;

    if (hasResume) {
      showingChapterId = null;
      if (voteIntroResume) {
        voteIntroResume.textContent = `Reprise auto : ${answeredCount} / ${VOTE_QUESTIONS.length} réponses sauvegardées`;
        voteIntroResume.classList.remove('is-hidden');
      }
      if (btnSkipVoteIntro) btnSkipVoteIntro.textContent = 'Reprendre mes votes →';
      if (btnResetVotes) btnResetVotes.classList.remove('is-hidden');
    } else {
      currentVoteStep = 0;
      showingChapterId = VOTE_QUESTIONS[0] ? VOTE_QUESTIONS[0].chapter : null;
      if (voteIntroResume) voteIntroResume.classList.add('is-hidden');
      if (btnSkipVoteIntro) btnSkipVoteIntro.textContent = 'Commencer maintenant →';
      if (btnResetVotes) btnResetVotes.classList.add('is-hidden');
    }

    voteIntroScreen.classList.remove('hidden');
    voteIntroFill.style.width = '0%';
    voteOverlay.classList.add('open');
    voteOverlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        voteIntroFill.style.width = '100%';
      });
    });

    if (voteIntroTimer) clearTimeout(voteIntroTimer);
    voteIntroTimer = setTimeout(dismissVoteIntro, hasResume ? 4200 : 2600);
  }

  function close() {
    closeProofModal();
    clearQuestionBg();
    if (voteIntroTimer) clearTimeout(voteIntroTimer);
    voteOverlay.classList.remove('open');
    voteOverlay.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal-backdrop.open')) {
      document.body.classList.remove('modal-open');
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
    if (btnPasserVote) btnPasserVote.addEventListener('click', open);
    if (btnScrollToVote) {
      btnScrollToVote.addEventListener('click', () => {
        const target = document.getElementById('vote-cta-block');
        if (target) target.scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    }
    if (btnSkipVoteIntro) btnSkipVoteIntro.addEventListener('click', dismissVoteIntro);
    if (btnResetVotes) btnResetVotes.addEventListener('click', resetAllVotes);
    if (btnExitVote) btnExitVote.addEventListener('click', close);

    restoreQuestionImages((qId, url) => {
      questionImages[qId] = url;
    });

    ensureVoteQuestionBg();
    ensureProofModal();
    ensureChoicePhotoInput();

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && isProofModalOpen()) {
        e.stopImmediatePropagation();
        closeProofModal();
      }
    }, true);

    restoreChoiceMedia((mediaId, entry) => {
      choiceMedia[mediaId] = entry;
      if (isOpen() && !showingChapterId && !isVoteTransitioning) {
        const curQ = VOTE_QUESTIONS[currentVoteStep];
        if (curQ && (curQ.choices || []).some((ch) => ch.media === mediaId)) {
          renderVoteStep();
        }
      }
    });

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
    submitBallot
  };
}
