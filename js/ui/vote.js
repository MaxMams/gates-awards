/* =========================================================================
   UI VOTE — SYSTÈME DE VOTE PAR CHAPITRES (FORMAT A PHOTO · FORMAT B TEXTE)
   Sauvegarde locale automatique + hook prêt pour Supabase
   ========================================================================= */

import { NOMINEES } from '../data/nominees.js';
import { VOTE_CHAPTERS, VOTE_QUESTIONS } from '../data/questions.js';
import { saveQImgToDB, restoreQuestionImages } from '../engine/storage.js';

const VOTE_STORAGE_KEY = 'gates_awards_2026_votes_v1';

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
  const hiddenQuestionImgInput = document.getElementById('hidden-question-img-input');
  const btnPasserVote = document.getElementById('btn-passer-vote');
  const btnScrollToVote = document.getElementById('btn-scroll-to-vote');

  let currentVoteStep = 0;
  let showingChapterId = null;
  let voteIntroTimer = null;
  let pendingQuestionImgId = null;
  let isVoteTransitioning = false;
  const userVotes = {};
  const questionImages = {};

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
    const chap = getChapterById(q.chapter);
    const pct = Math.round(((currentVoteStep + 1) / total) * 100);
    voteProgressLbl.textContent = `Question ${currentVoteStep + 1} / ${total}`;
    voteProgressFill.style.width = `${pct}%`;
    if (voteChapPill) voteChapPill.textContent = chap.short;

    const qImgUrl = questionImages[q.id] || '';
    const selectedVal = userVotes[q.id];
    const isDuosQuestion =
      q.type === 'duos' ||
      (q.type === 'choices' && (q.choices || []).some((ch) => Array.isArray(ch.keys || ch.pair) && (ch.keys || ch.pair).length >= 2));
    const isPhotoChoices =
      !isDuosQuestion &&
      q.type === 'choices' &&
      (q.choices || []).some((ch) => Boolean(ch.key));
    let optionsHtml = '';

    if (isDuosQuestion) {
      const renderPairHalf = (nomKey) => {
        const nomIdx = NOMINEES.findIndex((n) => n.key === nomKey);
        const nom = nomIdx >= 0 ? NOMINEES[nomIdx] : null;
        const photo = nomIdx >= 0 ? nomineePhotoUrls[nomIdx] : null;
        const initial = nom ? nom.name.charAt(0) : String(nomKey || '?').charAt(0).toUpperCase();
        const altName = nom ? nom.name : nomKey;
        return `
          <div class="vote-pair-half ${photo ? 'has-photo' : ''}">
            <img class="vote-pair-photo" src="${photo || ''}" alt="${altName}" />
            <div class="vote-pair-placeholder">
              <span class="vote-pair-mono">${initial}</span>
            </div>
          </div>
        `;
      };

      const pairsHtml = (q.choices || []).map((ch, idx) => {
        const isSel = selectedVal === idx;
        const [k1, k2] = ch.keys || ch.pair || [];
        return `
          <button type="button" class="vote-pair-card ${isSel ? 'selected' : ''}" data-choice-idx="${idx}">
            <div class="vote-pair-split">
              ${renderPairHalf(k1)}
              ${renderPairHalf(k2)}
            </div>
            <span class="vote-pair-divider" aria-hidden="true"></span>
            <div class="vote-nom-grad"></div>
            <div class="vote-nom-inner-frame"></div>
            <span class="vote-nom-check">✓</span>
            <div class="vote-pair-bottom">
              <p class="vote-pair-name">${ch.label}</p>
              ${ch.sub ? `<p class="vote-pair-sub">${ch.sub}</p>` : ''}
            </div>
          </button>
        `;
      }).join('');
      optionsHtml = `<div class="vote-pairs-grid">${pairsHtml}</div>`;
    } else if (isPhotoChoices) {
      const photoChoicesHtml = (q.choices || []).map((ch, idx) => {
        const nomIdx = NOMINEES.findIndex((n) => n.key === ch.key);
        const nom = nomIdx >= 0 ? NOMINEES[nomIdx] : null;
        const photo = nomIdx >= 0 ? nomineePhotoUrls[nomIdx] : null;
        const displayName = (ch.label || (nom ? nom.name : '')).toUpperCase();
        const initial = displayName.charAt(0) || '?';
        const isSel = selectedVal === idx;
        return `
          <div class="vote-nom-card vote-photo-choice-card ${photo ? 'has-photo' : ''} ${isSel ? 'selected' : ''}" data-choice-idx="${idx}">
            <img class="vote-nom-photo" src="${photo || ''}" alt="${displayName}" />
            <div class="vote-nom-placeholder">
              <span class="vote-nom-mono">${initial}</span>
            </div>
            <div class="vote-nom-grad"></div>
            <div class="vote-nom-inner-frame"></div>
            <span class="vote-nom-check">✓</span>
            <div class="vote-nom-bottom">
              <p class="vote-nom-name">${displayName}</p>
              ${ch.sub ? `<p class="vote-nom-sub">${ch.sub}</p>` : ''}
            </div>
          </div>
        `;
      }).join('');
      optionsHtml = `<div class="vote-nominees-grid vote-photo-choices-grid">${photoChoicesHtml}</div>`;
    } else if (q.type === 'choices') {
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const choicesHtml = (q.choices || []).map((ch, idx) => {
        const isSel = selectedVal === idx;
        let avatarHtml = '';
        if (ch.key) {
          const nomIdx = NOMINEES.findIndex((n) => n.key === ch.key);
          const nom = nomIdx >= 0 ? NOMINEES[nomIdx] : null;
          const photo = nomIdx >= 0 ? nomineePhotoUrls[nomIdx] : null;
          const initial = nom ? nom.name.charAt(0) : String(ch.label || '?').charAt(0).toUpperCase();
          avatarHtml = `
            <span class="vote-choice-avatar ${photo ? 'has-photo' : ''}" aria-hidden="true">
              <img class="vote-choice-avatar-img" src="${photo || ''}" alt="${nom ? nom.name : ch.label}" />
              <span class="vote-choice-avatar-mono">${initial}</span>
            </span>
          `;
        }
        return `
          <button type="button" class="vote-choice-card ${ch.key ? 'has-avatar' : ''} ${isSel ? 'selected' : ''}" data-choice-idx="${idx}">
            ${avatarHtml}
            <span class="vote-choice-body">
              <span class="vote-choice-label">${ch.label}</span>
              ${ch.sub ? `<span class="vote-choice-sub">${ch.sub}</span>` : ''}
            </span>
            <span class="vote-choice-key">${isSel ? '✓' : (letters[idx] || idx + 1)}</span>
          </button>
        `;
      }).join('');
      optionsHtml = `<div class="vote-choices-list">${choicesHtml}</div>`;
    } else {
      const allowedKeys = Array.isArray(q.nominees) && q.nominees.length ? q.nominees : null;
      const nomineesHtml = NOMINEES.map((n, idx) => {
        if (allowedKeys && !allowedKeys.includes(n.key)) return '';
        const photo = nomineePhotoUrls[idx];
        const isSel = selectedVal === idx;
        const nick = q.nicknames && q.nicknames[n.key] ? q.nicknames[n.key] : '';
        return `
          <div class="vote-nom-card ${photo ? 'has-photo' : ''} ${isSel ? 'selected' : ''}" data-nom-idx="${idx}">
            <img class="vote-nom-photo" src="${photo || ''}" alt="${n.name}" />
            <div class="vote-nom-placeholder">
              <span class="vote-nom-mono">${n.name.charAt(0)}</span>
            </div>
            <div class="vote-nom-grad"></div>
            <div class="vote-nom-inner-frame"></div>
            <span class="vote-nom-check">✓</span>
            <div class="vote-nom-bottom">
              <p class="vote-nom-name">${n.name}</p>
              ${nick ? `<p class="vote-nom-sub">${nick}</p>` : ''}
            </div>
          </div>
        `;
      }).join('');
      optionsHtml = `<div class="vote-nominees-grid">${nomineesHtml}</div>`;
    }

    voteStage.innerHTML = `
      <div class="vote-question-hero">
        <div class="vote-q-media ${qImgUrl ? 'has-img' : ''}">
          <img src="${qImgUrl}" alt="${q.title}" />
          <div class="vote-q-placeholder">
            <div class="vote-q-emoji">${q.emoji}</div>
            <p class="vote-q-media-hint">${q.defaultHint}</p>
          </div>
          <button type="button" class="vote-q-img-btn" id="btn-q-img">✦ Image</button>
        </div>
        <div>
          <p class="vote-q-kicker">${q.badge}</p>
          <h3 class="vote-q-title">${q.title}</h3>
          <p class="vote-q-desc">${q.desc}</p>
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

    document.getElementById('btn-q-img').addEventListener('click', () => {
      pendingQuestionImgId = q.id;
      if (hiddenQuestionImgInput) {
        hiddenQuestionImgInput.value = '';
        hiddenQuestionImgInput.click();
      }
    });

    const btnNext = document.getElementById('btn-vote-next');

    if (isDuosQuestion) {
      const allPairCards = Array.from(voteStage.querySelectorAll('.vote-pair-card'));
      allPairCards.forEach((card) => {
        card.addEventListener('click', () => {
          const picked = Number(card.dataset.choiceIdx);
          userVotes[q.id] = picked;
          saveVotesToStorage();
          allPairCards.forEach((c) => {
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
    } else if (isPhotoChoices) {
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
    } else if (q.type === 'choices') {
      const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
      const allChoiceCards = Array.from(voteStage.querySelectorAll('.vote-choice-card'));
      allChoiceCards.forEach((card) => {
        card.addEventListener('click', () => {
          const picked = Number(card.dataset.choiceIdx);
          userVotes[q.id] = picked;
          saveVotesToStorage();
          allChoiceCards.forEach((c) => {
            const idx = Number(c.dataset.choiceIdx);
            const isMatch = c === card;
            c.classList.toggle('selected', isMatch);
            const keyEl = c.querySelector('.vote-choice-key');
            if (keyEl) keyEl.textContent = isMatch ? '✓' : (letters[idx] || idx + 1);
          });
          if (btnNext) btnNext.style.opacity = '1';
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

    if (hiddenQuestionImgInput) {
      hiddenQuestionImgInput.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (file && pendingQuestionImgId) {
          await saveQImgToDB(pendingQuestionImgId, file);
          questionImages[pendingQuestionImgId] = URL.createObjectURL(file);
          renderVoteStep();
          showToast('Image de catégorie sauvegardée');
        }
      });
    }

    restoreQuestionImages((qId, url) => {
      questionImages[qId] = url;
    });
  }

  return {
    init,
    open,
    close,
    isOpen,
    submitBallot
  };
}
