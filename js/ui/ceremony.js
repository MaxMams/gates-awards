/* =========================================================================
   MODE CÉRÉMONIE — REVEAL LIVE GRAND ÉCRAN 16:9 · GÂTÉS AWARDS 2026
   Accès : Panneau Admin (« Lancer la Cérémonie 🏆 »), ?ceremonie=1, ?ceremonie=demo
   ========================================================================= */

import { NOMINEES } from '../data/nominees.js';
import { VOTE_CHAPTERS, VOTE_QUESTIONS } from '../data/questions.js';
import { fetchAllVotes } from '../engine/supabase.js';
import { computeCeremonyResults } from '../engine/results.js';

const QUESTION_IMAGE_ALIASES = {
  plus_grande_deception_2026: ['deception_2026'],
  plus_gros_changement_2026: ['bouleversement_2026'],
  mvp_soirees_2026: ['mvp_ambianceur_2026']
};

function escapeHtml(str = '') {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function formatDisplayName(rawName = '') {
  return String(rawName)
    .toLowerCase()
    .replace(/(^|[\s-])([a-zà-öø-ÿ])/g, (m, sep, chr) => sep + chr.toUpperCase());
}

function getInitial(str = '') {
  const cleaned = String(str).replace(/^[«"'“”‘’(\s]+/, '').trim();
  return (cleaned.charAt(0) || '?').toUpperCase();
}

/**
 * Génère en mémoire (sans rien écrire en base ni localStorage) 10 bulletins
 * fictifs réalistes pour tester la cérémonie complète de A à Z.
 */
function generateDemoVotes() {
  // Générateur pseudo-aléatoire stable mais varié
  let seed = 20260419;
  const rand = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };

  // Favoris réalistes sur quelques catégories emblématiques pour un test vivant
  const weightedFavs = {
    gros_biceps_2026: 8,   // Marilou
    pronostiqueur_2026: 4, // Maxime
    foot_2026: 0,          // Yohann
    course_longue_2026: 2, // Mateo
    randonneur_2026: 4,    // Maxime
    revendeur_vinted_2026: 4,
    prime_2026: 1,         // Mathias
    mvp_soirees_2026: 6,   // Simon
    drole_2026: 6
  };

  // Distribution réaliste de gagnants variés entre les 90 questions
  const questionHotTarget = {};
  VOTE_QUESTIONS.forEach((q, qIdx) => {
    const optCount = (q.type === 'choices' || q.type === 'duos')
      ? (q.choices ? q.choices.length : 1)
      : NOMINEES.length;
    if (Object.prototype.hasOwnProperty.call(weightedFavs, q.id) && weightedFavs[q.id] < optCount) {
      questionHotTarget[q.id] = { primary: weightedFavs[q.id], secondary: (weightedFavs[q.id] + 2) % optCount, forceTie: false };
    } else {
      const primary = Math.floor(rand() * optCount);
      const secondary = (primary + 1 + Math.floor(rand() * Math.max(1, optCount - 1))) % optCount;
      // Injecte quelques égalités palpitantes (ex: Q3, Q12, Q55) pour tester l'affichage Ex Æquo
      const forceTie = optCount >= 2 && (qIdx === 2 || qIdx === 11 || qIdx === 55);
      questionHotTarget[q.id] = { primary, secondary, forceTie };
    }
  });

  return NOMINEES.map((voter, vIdx) => {
    const answers = {};
    VOTE_QUESTIONS.forEach((q) => {
      const optCount = (q.type === 'choices' || q.type === 'duos')
        ? (q.choices ? q.choices.length : 1)
        : NOMINEES.length;
      if (optCount <= 1) {
        answers[q.id] = 0;
        return;
      }

      const target = questionHotTarget[q.id];
      if (target.forceTie) {
        if (vIdx < 4) answers[q.id] = target.primary;
        else if (vIdx < 8) answers[q.id] = target.secondary;
        else answers[q.id] = (target.secondary + 1) % optCount;
        return;
      }

      const r = rand();
      if (r < 0.44) {
        answers[q.id] = target.primary;
      } else if (r < 0.72) {
        answers[q.id] = target.secondary;
      } else {
        answers[q.id] = Math.floor(rand() * optCount);
      }
    });

    return {
      id: `demo_${voter.key}`,
      voter_id: voter.key,
      voter_name: voter.name,
      answers,
      created_at: new Date(Date.now() - (10 - vIdx) * 600000).toISOString()
    };
  });
}

export function createCeremonyManager({ getNomineePhotoUrls, showToast }) {
  let overlayEl = null;
  let confettiCanvas = null;
  let confettiRaf = null;
  let confettiParticles = [];

  const totalQuestions = VOTE_QUESTIONS.length;
  const FINALE_INDEX = totalQuestions; // Index 90 = Slide Finale Gâté d'Or

  let currentIndex = 0; // 0..89 = Questions 1..90 ; 90 = Finale Gâté d'Or
  let stagePhase = 'suspense'; // 'suspense' | 'countdown' | 'revealed'
  let isDemoMode = false;
  let animMode = 'simultaneous'; // 'simultaneous' | 'staggered'
  let liveVotes = [];
  let demoVotes = null;
  let cachedResults = null;
  let countdownTimer = null;
  const probedQuestionImgs = new Map();

  function getActiveVotes() {
    if (isDemoMode) {
      if (!demoVotes) demoVotes = generateDemoVotes();
      return demoVotes;
    }
    return liveVotes;
  }

  function recomputeResults() {
    cachedResults = computeCeremonyResults(getActiveVotes());
    return cachedResults;
  }

  async function probeQuestionImage(qId) {
    if (!qId) return null;
    if (probedQuestionImgs.has(qId)) return probedQuestionImgs.get(qId);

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

    probedQuestionImgs.set(qId, found);
    return found;
  }

  /* --- Confettis dorés (Canvas 60fps pour la Finale Gâté d'Or) --- */

  function stopConfetti() {
    if (confettiRaf) {
      cancelAnimationFrame(confettiRaf);
      confettiRaf = null;
    }
    confettiParticles = [];
    if (confettiCanvas) {
      const ctx = confettiCanvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
  }

  function launchGoldenConfetti() {
    if (!confettiCanvas) return;
    stopConfetti();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    confettiCanvas.width = w * dpr;
    confettiCanvas.height = h * dpr;
    const ctx = confettiCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const palette = ['#F7E7B8', '#D4AF37', '#C9A227', '#FFF4D2', '#B88928', '#EFECE6'];
    const count = 170;
    confettiParticles = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * w,
      y: -20 - Math.random() * h * 0.85,
      vx: (Math.random() - 0.5) * 2.4,
      vy: 2.1 + Math.random() * 3.4,
      size: 6 + Math.random() * 8,
      ratio: 0.4 + Math.random() * 0.5,
      rot: Math.random() * Math.PI * 2,
      vrot: (Math.random() - 0.5) * 0.16,
      wobble: Math.random() * Math.PI * 2,
      color: palette[i % palette.length],
      alpha: 0.78 + Math.random() * 0.22
    }));

    const startTime = performance.now();
    const tick = (now) => {
      const elapsed = now - startTime;
      ctx.clearRect(0, 0, w, h);

      let alive = 0;
      confettiParticles.forEach((p) => {
        p.wobble += 0.06;
        p.x += p.vx + Math.sin(p.wobble) * 0.9;
        p.y += p.vy;
        p.rot += p.vrot;

        // Boucle douce pendant les 6 premières secondes, puis laisse tomber naturellement
        if (p.y > h + 24 && elapsed < 6200) {
          p.y = -18;
          p.x = Math.random() * w;
        }
        if (p.y <= h + 30) {
          alive += 1;
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.globalAlpha = elapsed > 7500 ? Math.max(0, p.alpha * (1 - (elapsed - 7500) / 2200)) : p.alpha;
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.size / 2, -(p.size * p.ratio) / 2, p.size, p.size * p.ratio);
          ctx.restore();
        }
      });

      if (alive > 0 && elapsed < 10000) {
        confettiRaf = requestAnimationFrame(tick);
      } else {
        stopConfetti();
      }
    };

    confettiRaf = requestAnimationFrame(tick);
  }

  /* --- Helpers Visuels des Cartes sous l'Axe Horizontal --- */

  function renderAxisCardVisual(q, optVal, label, photoUrls) {
    // 1. Question de type 'nominees' ou Finale (nominé direct)
    if (!q || (q.type !== 'choices' && q.type !== 'duos')) {
      const nomIdx = typeof optVal === 'string'
        ? NOMINEES.findIndex((n) => n.key === optVal)
        : Number(optVal);
      const nom = nomIdx >= 0 ? NOMINEES[nomIdx] : null;
      const photo = nomIdx >= 0 && photoUrls ? photoUrls[nomIdx] : null;
      const initial = getInitial(nom ? nom.name : label);
      return `
        <div class="cer-axis-thumb ${photo ? 'has-photo' : ''}">
          ${photo ? `<img src="${photo}" alt="${escapeHtml(label)}" />` : ''}
          <span class="cer-axis-mono">${escapeHtml(initial)}</span>
        </div>
      `;
    }

    // 2. Question de type 'choices' / 'duos'
    const choice = (q.choices || [])[optVal];
    if (!choice) {
      return `
        <div class="cer-axis-thumb">
          <span class="cer-axis-mono">${escapeHtml(getInitial(label))}</span>
        </div>
      `;
    }

    // Image dédiée (ex: jaquettes jeux vidéo, photos moment_2026, Fortnite OG)
    if (choice.image) {
      return `
        <div class="cer-axis-thumb has-photo">
          <img src="${escapeHtml(choice.image)}" alt="${escapeHtml(label)}" />
          <span class="cer-axis-mono">${escapeHtml(getInitial(label))}</span>
        </div>
      `;
    }

    // Multi-personnes côte à côte (duos / trios / quatuors)
    const keysList = Array.isArray(choice.keys) && choice.keys.length
      ? choice.keys
      : (choice.key ? [choice.key] : []);

    if (keysList.length >= 2) {
      const slots = keysList.map((k) => {
        const idx = NOMINEES.findIndex((n) => n.key === k);
        const p = idx >= 0 && photoUrls ? photoUrls[idx] : null;
        return `
          <div class="cer-axis-split-slot ${p ? 'has-photo' : ''}">
            ${p ? `<img src="${p}" alt="${escapeHtml(k)}" />` : ''}
            <span>${escapeHtml(getInitial(k))}</span>
          </div>
        `;
      }).join('');
      return `
        <div class="cer-axis-thumb is-split" style="grid-template-columns: repeat(${keysList.length}, 1fr);">
          ${slots}
        </div>
      `;
    }

    if (keysList.length === 1) {
      const idx = NOMINEES.findIndex((n) => n.key === keysList[0]);
      const p = idx >= 0 && photoUrls ? photoUrls[idx] : null;
      const initial = getInitial(NOMINEES[idx] ? NOMINEES[idx].name : label);
      return `
        <div class="cer-axis-thumb ${p ? 'has-photo' : ''}">
          ${p ? `<img src="${p}" alt="${escapeHtml(label)}" />` : ''}
          <span class="cer-axis-mono">${escapeHtml(initial)}</span>
        </div>
      `;
    }

    return `
      <div class="cer-axis-thumb">
        <span class="cer-axis-mono">${choice.emoji ? choice.emoji : escapeHtml(getInitial(label))}</span>
      </div>
    `;
  }

  /**
   * Calcule les rangs avec gestion exacte des égalités (1, 1, 3...).
   */
  function assignRanksWithTies(items, getVal) {
    const out = [];
    let currentRank = 1;
    items.forEach((item, idx) => {
      const val = getVal(item);
      if (idx > 0 && val < getVal(items[idx - 1])) {
        currentRank = idx + 1;
      }
      out.push({ ...item, rank: currentRank });
    });

    // Compte combien d'éléments partagent chaque rang pour afficher "EX ÆQUO"
    const rankCounts = {};
    out.forEach((x) => { rankCounts[x.rank] = (rankCounts[x.rank] || 0) + 1; });
    return out.map((x) => ({ ...x, isTiedRank: rankCounts[x.rank] > 1 }));
  }

  /**
   * Construit le graphique en barres verticales décroissant (gauche → droite)
   * avec animation simultanée à vitesse constante ou en cascade droite → gauche.
   */
  function buildBarChartHtml({ items, maxVal, unitLabel, q, photoUrls, isFinale = false }) {
    if (!items.length || maxVal <= 0) {
      return `
        <div class="cer-no-votes">
          <p class="cer-no-votes-ico">🗳️</p>
          <p class="cer-no-votes-title">Aucun vote enregistré pour cette catégorie</p>
          <p class="cer-no-votes-sub">Activez le <strong>Mode Démo (votes simulés)</strong> en haut pour tester l’animation complète dès maintenant.</p>
          <button type="button" class="btn-passer-vote" id="btn-cer-enable-demo-inline">
            <span>🎭 Tester en Mode Démo (votes simulés)</span>
          </button>
        </div>
      `;
    }

    const ranked = assignRanksWithTies(items, (x) => x.score);
    const totalCols = ranked.length;

    const colsHtml = ranked.map((item, idx) => {
      const ratio = Math.max(0.08, item.score / maxVal);
      const targetHeightPct = Math.round(ratio * 100);
      const isWinner = item.rank === 1;

      let tierClass = 'tier-rest';
      if (item.rank === 1) tierClass = 'tier-gold';
      else if (item.rank === 2) tierClass = 'tier-copper';
      else if (item.rank === 3) tierClass = 'tier-bronze';

      // Calcul des timings d'animation :
      // - Mode 'simultaneous' : toutes les barres partent en même temps à la MÊME VITESSE
      //   (le 1er monte plus longtemps et dépasse tout le monde sous les cris du public !)
      // - Mode 'staggered' : du dernier (à droite) vers le 1er (à gauche)
      let durationMs = Math.round(700 + ratio * 1650);
      let delayMs = 120;
      if (animMode === 'staggered') {
        const revIdx = totalCols - 1 - idx;
        durationMs = isWinner ? 1350 : 820;
        delayMs = 120 + revIdx * 280;
      }
      const scoreRevealDelayMs = delayMs + Math.round(durationMs * 0.88);

      const rankLabel = item.isTiedRank ? `#${item.rank} EX ÆQUO` : `#${item.rank}`;
      const displayLabel = isFinale ? formatDisplayName(item.label) : item.label;

      return `
        <div
          class="cer-bar-col ${tierClass} ${isWinner ? 'is-winner' : ''} ${totalCols >= 8 ? 'is-dense' : ''}"
          style="--target-h: ${targetHeightPct}%; --bar-dur: ${durationMs}ms; --bar-delay: ${delayMs}ms; --score-delay: ${scoreRevealDelayMs}ms;"
        >
          <div class="cer-bar-stage">
            <div class="cer-bar-stack">
              <div class="cer-bar-head">
                ${isWinner ? '<span class="cer-crown" aria-hidden="true">👑</span>' : ''}
                <span class="cer-bar-score">${item.score}</span>
                <span class="cer-bar-rank">${rankLabel}</span>
              </div>
              <div class="cer-bar-pillar">
                <div class="cer-bar-sheen"></div>
              </div>
            </div>
          </div>

          <div class="cer-axis-item">
            ${renderAxisCardVisual(q, item.value, item.label, photoUrls)}
            <p class="cer-axis-name" title="${escapeHtml(displayLabel)}">${escapeHtml(displayLabel)}</p>
            ${item.sub ? `<p class="cer-axis-sub" title="${escapeHtml(item.sub)}">${escapeHtml(item.sub)}</p>` : ''}
            ${unitLabel && isFinale ? `<p class="cer-axis-sub">${item.score} ${unitLabel}${item.score > 1 ? 's' : ''}</p>` : ''}
          </div>
        </div>
      `;
    }).join('');

    return `
      <div class="cer-chart-wrap ${totalCols >= 8 ? 'is-many' : ''} ${totalCols <= 4 ? 'is-compact' : ''}">
        <div class="cer-chart-gridlines" aria-hidden="true">
          <span></span><span></span><span></span><span></span>
        </div>
        <div class="cer-bars-row">${colsHtml}</div>
        <div class="cer-axis-line" aria-hidden="true"></div>
      </div>
    `;
  }

  /* --- Construction du sélecteur rapide de questions --- */

  function buildJumpSelectOptions() {
    const groups = VOTE_CHAPTERS.map((chap) => {
      const opts = VOTE_QUESTIONS
        .map((q, idx) => ({ q, idx }))
        .filter(({ q }) => q.chapter === chap.id)
        .map(({ q, idx }) => `
          <option value="${idx}" ${currentIndex === idx ? 'selected' : ''}>
            ${String(idx + 1).padStart(2, '0')}. ${escapeHtml(q.title)}
          </option>
        `).join('');
      return `<optgroup label="${escapeHtml(chap.num)} · ${escapeHtml(chap.title)}">${opts}</optgroup>`;
    }).join('');

    return `
      ${groups}
      <optgroup label="Grande Finale">
        <option value="${FINALE_INDEX}" ${currentIndex === FINALE_INDEX ? 'selected' : ''}>
          🏆 FINALE — LE GÂTÉ D’OR 2026
        </option>
      </optgroup>
    `;
  }

  /* --- Rendu principal de l'écran Cérémonie --- */

  function ensureOverlay() {
    if (overlayEl) return overlayEl;
    overlayEl = document.createElement('section');
    overlayEl.id = 'ceremony-overlay';
    overlayEl.className = 'cer-overlay';
    overlayEl.setAttribute('aria-hidden', 'true');
    overlayEl.setAttribute('aria-label', 'Mode Cérémonie 16:9');
    document.body.appendChild(overlayEl);
    return overlayEl;
  }

  function clearCountdown() {
    if (countdownTimer) {
      clearTimeout(countdownTimer);
      countdownTimer = null;
    }
  }

  function triggerRevealAnimation() {
    if (stagePhase !== 'suspense') return;
    clearCountdown();
    stagePhase = 'countdown';
    render();

    // Courte montée de tension dramatique (1.5s) avant le déploiement des barres
    countdownTimer = setTimeout(() => {
      stagePhase = 'revealed';
      render();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const chart = overlayEl?.querySelector('.cer-chart-wrap');
          if (chart) chart.classList.add('is-animated');
          if (currentIndex === FINALE_INDEX) {
            // Déclenche les confettis dorés au pic de montée de la barre #1 !
            setTimeout(() => {
              if (isOpen() && currentIndex === FINALE_INDEX && stagePhase === 'revealed') {
                launchGoldenConfetti();
              }
            }, animMode === 'simultaneous' ? 1900 : 1200);
          }
        });
      });
    }, 1450);
  }

  function replayBarsAnimation() {
    if (stagePhase !== 'revealed') return;
    stopConfetti();
    const chart = overlayEl?.querySelector('.cer-chart-wrap');
    if (!chart) return;
    chart.classList.remove('is-animated');
    void chart.offsetWidth;
    requestAnimationFrame(() => {
      chart.classList.add('is-animated');
      if (currentIndex === FINALE_INDEX) {
        setTimeout(() => {
          if (isOpen() && currentIndex === FINALE_INDEX && stagePhase === 'revealed') {
            launchGoldenConfetti();
          }
        }, 1800);
      }
    });
  }

  function goToSlide(targetIdx) {
    clearCountdown();
    stopConfetti();
    currentIndex = Math.max(0, Math.min(FINALE_INDEX, targetIdx));
    stagePhase = 'suspense';
    render();
  }

  function handleNextAction() {
    if (stagePhase === 'suspense') {
      triggerRevealAnimation();
    } else if (stagePhase === 'revealed' && currentIndex < FINALE_INDEX) {
      goToSlide(currentIndex + 1);
    }
  }

  function handlePrevAction() {
    if (currentIndex > 0) {
      goToSlide(currentIndex - 1);
    }
  }

  function render() {
    const overlay = ensureOverlay();
    const photoUrls = getNomineePhotoUrls ? getNomineePhotoUrls() : [];
    const results = cachedResults || recomputeResults();
    const isFinale = currentIndex === FINALE_INDEX;
    const q = !isFinale ? VOTE_QUESTIONS[currentIndex] : null;
    const catResult = !isFinale ? results.categories[currentIndex] : null;
    const qImgUrl = q && probedQuestionImgs.has(q.id) ? probedQuestionImgs.get(q.id) : null;

    let stageBodyHtml = '';

    /* ===================== FINALE : LE GÂTÉ D'OR 2026 ===================== */
    if (isFinale) {
      if (stagePhase === 'suspense' || stagePhase === 'countdown') {
        stageBodyHtml = `
          <div class="cer-suspense-stage is-finale">
            <div class="cer-finale-emblem" aria-hidden="true">👑</div>
            <p class="cer-kicker">GRANDE FINALE · ÉDITION 4 · 90 AWARDS DÉCERNÉS</p>
            <h1 class="cer-main-title is-finale">LE GÂTÉ D’OR <em>2026</em></h1>
            <p class="cer-main-desc">
              Le classement général absolu : qui a remporté le plus grand nombre de trophées tout au long de cette cérémonie ?
            </p>
            ${stagePhase === 'countdown' ? `
              <div class="cer-countdown-ring">
                <span class="cer-countdown-pulse"></span>
                <span class="cer-countdown-text">VERDICT EN COURS…</span>
              </div>
            ` : `
              <button type="button" id="btn-cer-reveal" class="cer-reveal-btn is-finale">
                <span>👑 RÉVÉLER LE GÂTÉ D’OR 2026</span>
              </button>
              <p class="cer-kbd-hint">Appuyez sur <kbd>Espace</kbd> ou <kbd>→</kbd> pour lancer la révélation</p>
            `}
          </div>
        `;
      } else {
        const finaleItems = results.ranking.map((r) => ({
          value: r.key,
          label: r.name,
          sub: `${r.rawVotes} voix`,
          score: r.trophies
        }));
        const maxTrophies = finaleItems.length ? finaleItems[0].score : 0;
        const championsText = results.gateOr.length
          ? results.gateOr.map((g) => escapeHtml(formatDisplayName(g.name))).join(' & ')
          : 'En attente de votes';

        stageBodyHtml = `
          <div class="cer-reveal-stage is-finale">
            <div class="cer-reveal-header">
              <p class="cer-kicker">🏆 CLASSEMENT GÉNÉRAL FINAL · ${results.totalQuestions} CATÉGORIES</p>
              <h2 class="cer-reveal-title">
                LE GÂTÉ D’OR 2026 : <em>${championsText}</em>
              </h2>
              ${results.gateOr.length ? `
                <p class="cer-winner-banner">
                  👑 ${championsText} ${results.gateOr.length > 1 ? 'remportent ex æquo' : 'remporte'} le titre suprême avec <strong>${maxTrophies} trophée${maxTrophies > 1 ? 's' : ''}</strong> !
                </p>
              ` : ''}
            </div>

            ${buildBarChartHtml({
              items: finaleItems,
              maxVal: maxTrophies,
              unitLabel: 'trophée',
              q: null,
              photoUrls,
              isFinale: true
            })}
          </div>
        `;
      }
    } else {
      /* ===================== QUESTIONS 1 À 90 ===================== */
      if (stagePhase === 'suspense' || stagePhase === 'countdown') {
        stageBodyHtml = `
          <div class="cer-suspense-stage">
            <div class="cer-suspense-card ${qImgUrl ? 'has-media' : ''}">
              ${qImgUrl ? `
                <div class="cer-suspense-media">
                  <img src="${escapeHtml(qImgUrl)}" alt="${escapeHtml(q.title)}" />
                </div>
              ` : ''}
              <div class="cer-suspense-copy">
                <p class="cer-kicker">AWARD ${String(currentIndex + 1).padStart(2, '0')} / ${totalQuestions} · ${escapeHtml(q.badge)}</p>
                <h1 class="cer-main-title">${escapeHtml(q.title)}</h1>
                <p class="cer-main-desc">${escapeHtml(q.desc)}</p>
              </div>
            </div>

            <div class="cer-suspense-cta">
              ${stagePhase === 'countdown' ? `
                <div class="cer-countdown-ring">
                  <span class="cer-countdown-pulse"></span>
                  <span class="cer-countdown-text">OUVERTURE DE L’ENVELOPPE…</span>
                </div>
              ` : `
                <button type="button" id="btn-cer-reveal" class="cer-reveal-btn">
                  <span>✨ RÉVÉLER LE CLASSEMENT</span>
                </button>
                <p class="cer-kbd-hint">Appuyez sur <kbd>Espace</kbd> ou <kbd>→</kbd> pour révéler</p>
              `}
            </div>
          </div>
        `;
      } else {
        // Ne conserve que les options ayant reçu au moins 1 voix (tri décroissant gauche → droite)
        const chartItems = (catResult.breakdown || [])
          .filter((b) => b.count > 0)
          .map((b) => {
            let sub = '';
            if ((q.type === 'choices' || q.type === 'duos') && q.choices && q.choices[b.value] && q.choices[b.value].sub) {
              sub = q.choices[b.value].sub;
            }
            return {
              value: b.value,
              label: b.label,
              sub,
              score: b.count
            };
          });

        const maxVotes = chartItems.length ? chartItems[0].score : 0;
        const winText = catResult.winningOptions.length
          ? catResult.winningOptions.map((o) => escapeHtml(o.label)).join(' · ')
          : 'Aucun vote';

        stageBodyHtml = `
          <div class="cer-reveal-stage">
            <div class="cer-reveal-header">
              <p class="cer-kicker">AWARD ${String(currentIndex + 1).padStart(2, '0')} / ${totalQuestions} · ${escapeHtml(q.badge)}</p>
              <h2 class="cer-reveal-title">${escapeHtml(q.title)}</h2>
              ${catResult.winningOptions.length ? `
                <p class="cer-winner-banner">
                  ${catResult.isTie ? '👑 Égalité en tête :' : '👑 Vainqueur :'} <strong>${winText}</strong> (${maxVotes} voix)
                </p>
              ` : ''}
            </div>

            ${buildBarChartHtml({
              items: chartItems,
              maxVal: maxVotes,
              unitLabel: 'voix',
              q,
              photoUrls,
              isFinale: false
            })}
          </div>
        `;
      }
    }

    const isFullscreen = Boolean(document.fullscreenElement);

    overlay.innerHTML = `
      <canvas id="cer-confetti-canvas" class="cer-confetti-canvas" aria-hidden="true"></canvas>
      <div class="cer-shell">
        <header class="cer-topbar">
          <div class="cer-brand-group">
            <span class="cer-brand-mark">G·A</span>
            <span class="cer-mode-badge ${isDemoMode ? 'is-demo' : 'is-live'}">
              ${isDemoMode
                ? `🎭 MODE DÉMO · ${results.totalVoters} VOTES SIMULÉS`
                : `✦ DIRECT · ${results.totalVoters}/${results.totalMembers} VOTES`}
            </span>
            <button type="button" id="btn-cer-toggle-demo" class="btn-gold-sm cer-demo-btn">
              ${isDemoMode ? '↺ Revenir aux vrais votes' : '🎭 Tester en Mode Démo'}
            </button>
          </div>

          <div class="cer-jump-wrap">
            <select id="cer-jump-select" class="cer-jump-select" aria-label="Aller à une question">
              ${buildJumpSelectOptions()}
            </select>
          </div>

          <div class="cer-top-actions">
            <button
              type="button"
              id="btn-cer-anim-mode"
              class="btn-muted-sm"
              title="Changer l'ordre de montée des barres"
            >${animMode === 'simultaneous' ? '⚡ Montée simultanée' : '🎬 Droite → Gauche'}</button>
            <button type="button" id="btn-cer-fullscreen" class="btn-muted-sm" title="Plein écran TV">
              ${isFullscreen ? '⤢ Quitter TV' : '⛶ Plein écran'}
            </button>
            <button type="button" id="btn-cer-close" class="btn-proof-close" aria-label="Quitter la cérémonie">✕ Quitter</button>
          </div>
        </header>

        <main class="cer-stage">
          ${stageBodyHtml}
        </main>

        <footer class="cer-footer">
          <button type="button" id="btn-cer-prev" class="btn-muted-sm" ${currentIndex === 0 ? 'disabled style="opacity:0.35;pointer-events:none;"' : ''}>
            ← Précédent
          </button>

          <div class="cer-footer-center">
            ${stagePhase === 'revealed' ? `
              <button type="button" id="btn-cer-replay" class="btn-muted-sm">↺ Rejouer l’animation</button>
            ` : ''}
            <span class="cer-progress-mini">
              ${isFinale ? '🏆 FINALE · GÂTÉ D’OR 2026' : `Slide ${currentIndex + 1} / ${totalQuestions}`}
            </span>
          </div>

          ${stagePhase === 'suspense' ? `
            <button type="button" id="btn-cer-footer-action" class="btn-passer-vote cer-next-btn">
              <span>${isFinale ? '👑 Révéler le Gâté d’Or' : '✨ Révéler les résultats'}</span>
            </button>
          ` : (currentIndex < FINALE_INDEX ? `
            <button type="button" id="btn-cer-footer-action" class="btn-passer-vote cer-next-btn">
              <span>${currentIndex === totalQuestions - 1 ? '🏆 Finale : Le Gâté d’Or →' : 'Question suivante →'}</span>
            </button>
          ` : `
            <button type="button" id="btn-cer-footer-confetti" class="btn-passer-vote cer-next-btn">
              <span>✨ Relancer les confettis</span>
            </button>
          `)}
        </footer>
      </div>
    `;

    confettiCanvas = document.getElementById('cer-confetti-canvas');

    // Charge la photo de la question si pas encore en cache
    if (q && !probedQuestionImgs.has(q.id)) {
      probeQuestionImage(q.id).then((url) => {
        if (url && isOpen() && currentIndex === VOTE_QUESTIONS.indexOf(q) && stagePhase === 'suspense') {
          render();
        }
      });
    }
    // Précharge la photo de la question suivante
    const nextQ = !isFinale ? VOTE_QUESTIONS[currentIndex + 1] : null;
    if (nextQ && !probedQuestionImgs.has(nextQ.id)) {
      probeQuestionImage(nextQ.id);
    }

    // Bindings
    document.getElementById('btn-cer-close')?.addEventListener('click', close);
    document.getElementById('btn-cer-reveal')?.addEventListener('click', triggerRevealAnimation);
    document.getElementById('btn-cer-prev')?.addEventListener('click', handlePrevAction);
    document.getElementById('btn-cer-footer-action')?.addEventListener('click', handleNextAction);
    document.getElementById('btn-cer-replay')?.addEventListener('click', replayBarsAnimation);
    document.getElementById('btn-cer-footer-confetti')?.addEventListener('click', launchGoldenConfetti);

    const toggleDemo = () => {
      isDemoMode = !isDemoMode;
      recomputeResults();
      stagePhase = 'suspense';
      stopConfetti();
      render();
      showToast(
        isDemoMode
          ? '🎭 Mode Démo activé : 10 bulletins simulés (rien enregistré en base)'
          : `✦ Retour aux vrais votes (${liveVotes.length} bulletin${liveVotes.length > 1 ? 's' : ''})`
      );
    };
    document.getElementById('btn-cer-toggle-demo')?.addEventListener('click', toggleDemo);
    document.getElementById('btn-cer-enable-demo-inline')?.addEventListener('click', toggleDemo);

    document.getElementById('btn-cer-anim-mode')?.addEventListener('click', () => {
      animMode = animMode === 'simultaneous' ? 'staggered' : 'simultaneous';
      render();
      if (stagePhase === 'revealed') {
        requestAnimationFrame(() => {
          const chart = overlayEl?.querySelector('.cer-chart-wrap');
          if (chart) chart.classList.add('is-animated');
        });
      }
      showToast(animMode === 'simultaneous'
        ? 'Animation : montée simultanée (même vitesse)'
        : 'Animation : suspense de droite à gauche');
    });

    document.getElementById('btn-cer-fullscreen')?.addEventListener('click', async () => {
      try {
        if (!document.fullscreenElement) {
          await overlay.requestFullscreen();
        } else {
          await document.exitFullscreen();
        }
      } catch (_) {}
    });

    const jumpSel = document.getElementById('cer-jump-select');
    if (jumpSel) {
      jumpSel.addEventListener('change', (e) => {
        const val = Number(e.target.value);
        if (!Number.isNaN(val)) goToSlide(val);
      });
    }
  }

  async function open({ demo = false, startIndex = 0 } = {}) {
    clearCountdown();
    stopConfetti();
    isDemoMode = Boolean(demo);
    currentIndex = Math.max(0, Math.min(FINALE_INDEX, startIndex));
    stagePhase = 'suspense';

    liveVotes = await fetchAllVotes();
    recomputeResults();

    const overlay = ensureOverlay();
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
    render();
  }

  function close() {
    clearCountdown();
    stopConfetti();
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }
    if (!overlayEl) return;
    overlayEl.classList.remove('open');
    overlayEl.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.modal-backdrop.open')
      && !document.getElementById('admin-overlay')?.classList.contains('open')
      && !document.getElementById('vote-overlay')?.classList.contains('open')) {
      document.body.classList.remove('modal-open');
    }
  }

  function isOpen() {
    return Boolean(overlayEl && overlayEl.classList.contains('open'));
  }

  function init() {
    // Raccourcis clavier TV / Présentateur
    window.addEventListener('keydown', (e) => {
      if (!isOpen()) return;
      const tag = (e.target && e.target.tagName) ? e.target.tagName.toLowerCase() : '';
      if (tag === 'select' || tag === 'input') return;

      if (e.key === 'Escape') {
        e.stopImmediatePropagation();
        close();
      } else if (e.key === 'ArrowRight' || e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        e.stopImmediatePropagation();
        handleNextAction();
      } else if (e.key === 'ArrowLeft') {
        e.preventDefault();
        e.stopImmediatePropagation();
        handlePrevAction();
      } else if (e.key === 'r' || e.key === 'R') {
        e.preventDefault();
        replayBarsAnimation();
      }
    }, true);

    document.addEventListener('fullscreenchange', () => {
      if (isOpen()) {
        const btn = document.getElementById('btn-cer-fullscreen');
        if (btn) btn.textContent = document.fullscreenElement ? '⤢ Quitter TV' : '⛶ Plein écran';
      }
    });

    // Accès direct via ?ceremonie=1 ou ?ceremonie=demo
    try {
      const params = new URLSearchParams(window.location.search);
      const cerParam = params.get('ceremonie');
      if (cerParam === '1' || cerParam === 'true') {
        setTimeout(() => open({ demo: false }), 350);
      } else if (cerParam === 'demo') {
        setTimeout(() => open({ demo: true }), 350);
      }
    } catch (_) {}
  }

  return {
    init,
    open,
    close,
    isOpen,
    goToSlide
  };
}
