/* =========================================================================
   MODE CÉRÉMONIE — REVEAL LIVE GRAND ÉCRAN 16:9 · GÂTÉS AWARDS 2026
   Accès : Panneau Admin (« Lancer la Cérémonie 🏆 »), ?ceremonie=1, ?ceremonie=demo
   ========================================================================= */

import { NOMINEES, NOMINEE_PHOTO_FILES } from '../data/nominees.js';
import { VOTE_CHAPTERS, VOTE_QUESTIONS } from '../data/questions.js';
import { fetchAllVotes } from '../engine/supabase.js';
import { computeCeremonyResults } from '../engine/results.js';

const QUESTION_IMAGE_ALIASES = {
  plus_grande_deception_2026: ['deception_2026'],
  plus_gros_changement_2026: ['bouleversement_2026'],
  mvp_soirees_2026: ['mvp_ambianceur_2026'],
  bouc_moustache_2026: ['bouc'],
  pecho_canadiennes_2026: ['canada'],
  meilleur_pate_2026: ['pate'],
  langues_2026: ['langues']
};

const NO_ILLUSTRATION_QUESTION_IDS = new Set([
  'replique_2026',
  'video_2026'
]);

// Participants présents à la course d'orientation (Maxime est organisateur, hors épreuve)
const ORIENTEERING_PARTICIPANTS = [
  'simon',
  'yohann',
  'mateo',
  'jujumax',
  'mathias',
  'laurianne'
];

// Pistes audio Cérémonie (Intro rythmée + Musique continue des résultats)
const CEREMONY_INTRO_AUDIO_URL = './assets/audio/ceremony-intro.mp3';
const CEREMONY_RESULTS_AUDIO_URL = './assets/audio/ceremony-results.mp3';
const CEREMONY_RESULTS_TARGET_VOL = 0.42;

// Pistes audio Épreuve Buzzer (Suspense continu avant buzz + Golden Buzzer & Victoire après buzz)
const BUZZER_SUSPENSE_AUDIO_URL = './assets/audio/buzzer-suspense.mp3';
const BUZZER_VICTORY_AUDIO_URL = './assets/audio/buzzer-victory.mp3';

// Timestamps calés sur les beats de ceremony-intro.mp3 (climax BOOM à 12.2s)
const INTRO_BEAT_CUES = [0.0, 1.2, 2.2, 3.2, 4.2, 5.2, 6.2, 7.2, 8.0, 8.8, 9.6, 10.3, 11.0, 11.6];
const INTRO_BOOM_TIME_SEC = 12.2;
const INTRO_SILENCE_MS = 1450;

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

function getSafeNomineePhoto(idx, photoUrls) {
  const fromCarousel = idx >= 0 && photoUrls ? photoUrls[idx] : null;
  if (fromCarousel) return fromCarousel;
  const nom = idx >= 0 ? NOMINEES[idx] : null;
  if (nom && NOMINEE_PHOTO_FILES[nom.key]) {
    return `./photos/${NOMINEE_PHOTO_FILES[nom.key]}`;
  }
  return null;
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
  const BONUS_INDEX = totalQuestions; // Slide Épreuve Surprise Course d'Orientation (entre Q94 et Finale)
  const FINALE_INDEX = totalQuestions + 1; // Slide Finale Gâté d'Or 2026
  const getFinaleIndex = () => FINALE_INDEX;
  const isBonusSlide = () => currentIndex === BONUS_INDEX;
  const isFinaleSlide = () => currentIndex === FINALE_INDEX;

  let currentIndex = 0; // 0..93 = Questions 1..94 ; 94 = Épreuve Bonus Surprise ; 95 = Finale Gâté d'Or
  let stagePhase = 'suspense'; // 'suspense' | 'countdown' | 'revealed'
  let introPhase = 'none'; // 'none' | 'montage' | 'silence' | 'yohann'
  let bonusPhase = 'buzzer_idle'; // 'buzzer_idle' | 'buzzer_ready' | 'buzzer_hit' | 'select' | 'awarded'
  let bonusSelectedKeys = []; // jusqu'à 2 clés sélectionnées pendant l'épreuve
  let bonusAwardedKeys = []; // les 2 clés validées (+1 trophée chacune en mémoire cérémonie)
  let buzzerStartTs = 0;
  let buzzerAccumMs = 0;
  let buzzerPaused = false;
  let buzzerHitTs = 0;
  let buzzerElapsedStr = '00:00.0';
  let buzzerChronoInterval = null;
  let buzzerSuspenseAudio = null;
  let buzzerVictoryAudio = null;
  let fireworksRaf = null;
  let fireworksRockets = [];
  let fireworksSparks = [];
  let finaleStep = -1; // -1: intro, 0..N-1: #10->#3, N: Face-à-Face Top 2, N+1: Sacre Final
  let finaleSubPhase = 'mystery'; // 'mystery' | 'revealed' pour chaque rang #10..#3
  let isDemoMode = false;
  let animMode = 'simultaneous'; // 'simultaneous' | 'staggered'
  let liveVotes = [];
  let demoVotes = null;
  let cachedResults = null;
  let countdownTimer = null;
  let flashTimer = null;
  let swapTimer = null;
  let isStageTransitioning = false;
  let introRaf = null;
  let introSilenceTimer = null;
  let introFadeTimer = null;
  let introFallbackStartTs = 0;
  let introAudio = null;
  let resultsAudio = null;
  let resultsFadeRaf = null;
  let ceremonyMusicMuted = false;
  let ceremonyMusicActive = false;
  const probedQuestionImgs = new Map();

  function ensureCeremonyAudios() {
    if (!introAudio) {
      introAudio = new Audio(CEREMONY_INTRO_AUDIO_URL);
      introAudio.preload = 'auto';
      introAudio.loop = false;
      introAudio.volume = 0.92;
    }
    if (!resultsAudio) {
      resultsAudio = new Audio(CEREMONY_RESULTS_AUDIO_URL);
      resultsAudio.preload = 'auto';
      resultsAudio.loop = true;
      resultsAudio.volume = 0;
    }
    if (!buzzerSuspenseAudio) {
      buzzerSuspenseAudio = new Audio(BUZZER_SUSPENSE_AUDIO_URL);
      buzzerSuspenseAudio.preload = 'auto';
      buzzerSuspenseAudio.loop = true;
      buzzerSuspenseAudio.volume = 0.65;
    }
    if (!buzzerVictoryAudio) {
      buzzerVictoryAudio = new Audio(BUZZER_VICTORY_AUDIO_URL);
      buzzerVictoryAudio.preload = 'auto';
      buzzerVictoryAudio.loop = false;
      buzzerVictoryAudio.volume = 0.96;
    }
  }

  function stopBuzzerChrono() {
    if (buzzerChronoInterval) {
      clearInterval(buzzerChronoInterval);
      buzzerChronoInterval = null;
    }
  }

  function stopBuzzerAudio() {
    if (buzzerSuspenseAudio) {
      try { buzzerSuspenseAudio.pause(); buzzerSuspenseAudio.currentTime = 0; } catch (_) {}
    }
    if (buzzerVictoryAudio) {
      try { buzzerVictoryAudio.pause(); buzzerVictoryAudio.currentTime = 0; } catch (_) {}
    }
  }

  function formatChronoMs(ms) {
    const safe = Math.max(0, ms);
    const mins = Math.floor(safe / 60000);
    const secs = Math.floor((safe % 60000) / 1000);
    const tenths = Math.floor((safe % 1000) / 100);
    return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
  }

  function enterBuzzerIdlePhase() {
    ensureCeremonyAudios();
    stopFireworks();
    stopConfetti();
    stopBuzzerChrono();
    stopBuzzerAudio();
    if (introAudio) { try { introAudio.pause(); introAudio.currentTime = 0; } catch (_) {} }
    if (resultsAudio) { try { resultsAudio.pause(); } catch (_) {} }
    if (window.__gatesAudio && window.__gatesAudio.pauseAllMusic) {
      window.__gatesAudio.pauseAllMusic();
    }

    bonusPhase = 'buzzer_idle';
    buzzerStartTs = 0;
    buzzerAccumMs = 0;
    buzzerPaused = false;
    buzzerHitTs = 0;
    buzzerElapsedStr = '00:00.0';
    render();
  }

  function startBuzzerSuspensePhase() {
    ensureCeremonyAudios();
    stopFireworks();
    stopConfetti();
    stopBuzzerChrono();
    stopBuzzerAudio();
    if (introAudio) { try { introAudio.pause(); introAudio.currentTime = 0; } catch (_) {} }
    if (resultsAudio) { try { resultsAudio.pause(); } catch (_) {} }
    if (window.__gatesAudio && window.__gatesAudio.pauseAllMusic) {
      window.__gatesAudio.pauseAllMusic();
    }

    bonusPhase = 'buzzer_ready';
    buzzerPaused = false;
    buzzerAccumMs = 0;
    buzzerStartTs = performance.now();
    buzzerHitTs = 0;
    buzzerElapsedStr = '00:00.0';
    ceremonyMusicActive = true;
    try {
      if (document.activeElement && typeof document.activeElement.blur === 'function') {
        document.activeElement.blur();
      }
    } catch (_) {}

    buzzerSuspenseAudio.muted = ceremonyMusicMuted;
    buzzerSuspenseAudio.volume = 0.65;
    buzzerSuspenseAudio.loop = true;
    try { buzzerSuspenseAudio.currentTime = 0; } catch (_) {}
    buzzerSuspenseAudio.play().catch(() => {});

    render();

    buzzerChronoInterval = setInterval(() => {
      if (!isOpen() || !isBonusSlide() || bonusPhase !== 'buzzer_ready') {
        stopBuzzerChrono();
        return;
      }
      if (buzzerPaused) return;
      const txt = formatChronoMs(buzzerAccumMs + (performance.now() - buzzerStartTs));
      buzzerElapsedStr = txt;
      const el = document.getElementById('cer-buzzer-chrono');
      if (el) el.textContent = txt;
    }, 80);
  }

  function toggleBuzzerPause() {
    if (!isOpen() || !isBonusSlide() || bonusPhase !== 'buzzer_ready') return;
    if (!buzzerPaused) {
      buzzerPaused = true;
      buzzerAccumMs += performance.now() - buzzerStartTs;
      buzzerElapsedStr = formatChronoMs(buzzerAccumMs);
      if (buzzerSuspenseAudio) {
        try { buzzerSuspenseAudio.pause(); } catch (_) {}
      }
    } else {
      buzzerPaused = false;
      buzzerStartTs = performance.now();
      if (buzzerSuspenseAudio) {
        buzzerSuspenseAudio.muted = ceremonyMusicMuted;
        buzzerSuspenseAudio.play().catch(() => {});
      }
      try {
        if (document.activeElement && typeof document.activeElement.blur === 'function') {
          document.activeElement.blur();
        }
      } catch (_) {}
    }
    render();
  }

  function triggerLiveBuzzerHit() {
    if (!isOpen() || !isBonusSlide() || bonusPhase !== 'buzzer_ready' || buzzerPaused) return;
    ensureCeremonyAudios();
    stopBuzzerChrono();
    buzzerHitTs = Date.now();
    buzzerElapsedStr = formatChronoMs(buzzerAccumMs + (performance.now() - buzzerStartTs));

    // Coupe instantanément la musique de suspense
    if (buzzerSuspenseAudio) {
      try { buzzerSuspenseAudio.pause(); buzzerSuspenseAudio.currentTime = 0; } catch (_) {}
    }

    // Lance immédiatement le Golden Buzzer + musique de victoire (0 ms de silence en tête)
    buzzerVictoryAudio.muted = ceremonyMusicMuted;
    buzzerVictoryAudio.volume = 0.96;
    try { buzzerVictoryAudio.currentTime = 0; } catch (_) {}
    buzzerVictoryAudio.play().catch(() => {});

    // Sub-punch subtil pour l'impact physique du buzzer
    if (window.__gatesAudio && window.__gatesAudio.playTransitionBoomSfx) {
      window.__gatesAudio.playTransitionBoomSfx();
    }

    bonusPhase = 'buzzer_hit';
    render();

    // Flash lumineux doré/rouge + Feux d'artifice plein écran 60 fps !
    const overlay = ensureOverlay();
    const postFlash = document.createElement('div');
    postFlash.className = 'fin-golden-flash is-decaying';
    overlay.appendChild(postFlash);
    setTimeout(() => postFlash.remove(), 800);

    setTimeout(() => {
      if (isOpen() && isBonusSlide() && bonusPhase === 'buzzer_hit') {
        launchGoldenFireworks();
      }
    }, 40);
  }

  function stopFireworks() {
    if (fireworksRaf) {
      cancelAnimationFrame(fireworksRaf);
      fireworksRaf = null;
    }
    fireworksRockets = [];
    fireworksSparks = [];
    if (confettiCanvas) {
      const ctx = confettiCanvas.getContext('2d');
      if (ctx) ctx.clearRect(0, 0, confettiCanvas.width, confettiCanvas.height);
    }
  }

  function launchGoldenFireworks() {
    if (!confettiCanvas) return;
    stopConfetti();
    stopFireworks();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    confettiCanvas.width = w * dpr;
    confettiCanvas.height = h * dpr;
    const ctx = confettiCanvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const palettes = [
      ['#FFF6D6', '#FFD166', '#F5B700', '#FF9F1C'],
      ['#FF6B00', '#FFD166', '#FFFFFF', '#FF3B5C'],
      ['#00F59B', '#B9FBC0', '#FFD166', '#FFFFFF'],
      ['#FFF3CC', '#D4AF37', '#FF8C24', '#FFFFFF']
    ];

    const spawnBurst = (bx, by, big = false) => {
      const pal = palettes[Math.floor(Math.random() * palettes.length)];
      const count = big ? 76 : 52;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const spd = (big ? 2.8 : 2.1) + Math.random() * (big ? 5.8 : 4.4);
        fireworksSparks.push({
          x: bx,
          y: by,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd,
          alpha: 1,
          decay: 0.011 + Math.random() * 0.012,
          size: 2.2 + Math.random() * 2.8,
          color: pal[i % pal.length]
        });
      }
    };

    const spawnRocket = () => {
      const x = w * (0.14 + Math.random() * 0.72);
      const targetY = h * (0.14 + Math.random() * 0.36);
      fireworksRockets.push({
        x,
        y: h + 16,
        vx: (Math.random() - 0.5) * 1.8,
        vy: -(11.5 + Math.random() * 4.5),
        targetY,
        color: '#FFF3CC'
      });
    };

    // Salve d'ouverture immédiate spectaculaire (3 gros feux d'artifice)
    spawnBurst(w * 0.26, h * 0.28, true);
    spawnBurst(w * 0.74, h * 0.26, true);
    spawnBurst(w * 0.50, h * 0.20, true);

    const startTime = performance.now();
    let lastSpawn = startTime;

    const tick = (now) => {
      const elapsed = now - startTime;
      // Traînée douce semi-transparente pour l'effet lumineux de feux d'artifice
      ctx.globalCompositeOperation = 'destination-out';
      ctx.fillStyle = 'rgba(0, 0, 0, 0.22)';
      ctx.fillRect(0, 0, w, h);
      ctx.globalCompositeOperation = 'lighter';

      if (elapsed < 17000 && now - lastSpawn > 460) {
        lastSpawn = now;
        spawnRocket();
        if (Math.random() < 0.45) spawnRocket();
      }

      // Mise à jour des fusées montantes
      for (let i = fireworksRockets.length - 1; i >= 0; i--) {
        const r = fireworksRockets[i];
        r.x += r.vx;
        r.y += r.vy;
        r.vy += 0.12;
        ctx.beginPath();
        ctx.arc(r.x, r.y, 3.2, 0, Math.PI * 2);
        ctx.fillStyle = r.color;
        ctx.fill();
        if (r.y <= r.targetY || r.vy >= -1.2) {
          spawnBurst(r.x, r.y, Math.random() < 0.45);
          fireworksRockets.splice(i, 1);
        }
      }

      // Mise à jour des étincelles
      for (let i = fireworksSparks.length - 1; i >= 0; i--) {
        const s = fireworksSparks[i];
        s.x += s.vx;
        s.y += s.vy;
        s.vx *= 0.982;
        s.vy = s.vy * 0.982 + 0.065;
        s.alpha -= s.decay;
        if (s.alpha <= 0.02) {
          fireworksSparks.splice(i, 1);
          continue;
        }
        ctx.globalAlpha = Math.max(0, s.alpha);
        ctx.beginPath();
        ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
        ctx.fillStyle = s.color;
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.globalCompositeOperation = 'source-over';

      if (elapsed < 19500 || fireworksRockets.length > 0 || fireworksSparks.length > 0) {
        fireworksRaf = requestAnimationFrame(tick);
      } else {
        stopFireworks();
      }
    };

    fireworksRaf = requestAnimationFrame(tick);
  }

  function stopIntroTimers() {
    if (introRaf) {
      cancelAnimationFrame(introRaf);
      introRaf = null;
    }
    if (introSilenceTimer) {
      clearTimeout(introSilenceTimer);
      introSilenceTimer = null;
    }
    if (introFadeTimer) {
      clearTimeout(introFadeTimer);
      introFadeTimer = null;
    }
  }

  function stopResultsFade() {
    if (resultsFadeRaf) {
      cancelAnimationFrame(resultsFadeRaf);
      resultsFadeRaf = null;
    }
  }

  function stopAllCeremonyAudio() {
    stopIntroTimers();
    stopResultsFade();
    stopBuzzerChrono();
    stopBuzzerAudio();
    stopFireworks();
    ceremonyMusicActive = false;
    if (introAudio) {
      try { introAudio.pause(); introAudio.currentTime = 0; } catch (_) {}
    }
    if (resultsAudio) {
      try { resultsAudio.pause(); resultsAudio.currentTime = 0; resultsAudio.volume = 0; } catch (_) {}
    }
  }

  function startResultsBackgroundMusic() {
    ensureCeremonyAudios();
    ceremonyMusicActive = true;
    stopResultsFade();
    if (window.__gatesAudio && window.__gatesAudio.pauseAllMusic) {
      window.__gatesAudio.pauseAllMusic();
    }
    resultsAudio.muted = ceremonyMusicMuted;
    resultsAudio.loop = true;
    try { resultsAudio.currentTime = 0; } catch (_) {}
    resultsAudio.volume = 0.02;
    resultsAudio.play().catch(() => {});

    const startTs = performance.now();
    const fadeDur = 1800;
    const step = (now) => {
      if (!ceremonyMusicActive || !resultsAudio) return;
      const t = Math.min(1, (now - startTs) / fadeDur);
      const target = ceremonyMusicMuted ? 0 : CEREMONY_RESULTS_TARGET_VOL;
      resultsAudio.volume = Math.max(0, Math.min(1, target * t));
      if (t < 1) {
        resultsFadeRaf = requestAnimationFrame(step);
      } else {
        resultsFadeRaf = null;
      }
    };
    resultsFadeRaf = requestAnimationFrame(step);
  }

  function toggleCeremonyMusic() {
    ceremonyMusicMuted = !ceremonyMusicMuted;
    if (resultsAudio) {
      resultsAudio.muted = ceremonyMusicMuted;
      if (!ceremonyMusicMuted && ceremonyMusicActive) {
        resultsAudio.volume = CEREMONY_RESULTS_TARGET_VOL;
        if (resultsAudio.paused) resultsAudio.play().catch(() => {});
      }
    }
    if (introAudio) {
      introAudio.muted = ceremonyMusicMuted;
    }
    if (buzzerSuspenseAudio) {
      buzzerSuspenseAudio.muted = ceremonyMusicMuted;
    }
    if (buzzerVictoryAudio) {
      buzzerVictoryAudio.muted = ceremonyMusicMuted;
    }
    const btn = document.getElementById('btn-cer-music');
    if (btn) {
      btn.textContent = ceremonyMusicMuted ? '🔇 Musique Off' : '🔊 Musique On';
    }
    if (showToast) {
      showToast(ceremonyMusicMuted ? '🔇 Musique cérémonie coupée' : '🔊 Musique cérémonie activée');
    }
  }

  function getActiveVotes() {
    if (isDemoMode) {
      if (!demoVotes) demoVotes = generateDemoVotes();
      return demoVotes;
    }
    return liveVotes;
  }

  function applyBonusToResults(baseResults) {
    if (!bonusAwardedKeys.length || !baseResults || !Array.isArray(baseResults.ranking)) {
      return baseResults;
    }
    const bonusSet = new Set(bonusAwardedKeys);
    const updatedRanking = baseResults.ranking
      .map((entry) => {
        if (!bonusSet.has(entry.key)) return { ...entry, hasOrientationBonus: false };
        return {
          ...entry,
          trophies: (entry.trophies || 0) + 1,
          hasOrientationBonus: true,
          wonTitles: [...(entry.wonTitles || []), '🧭 Course d’Orientation (Bonus Duo)']
        };
      })
      .sort((a, b) => b.trophies - a.trophies || b.rawVotes - a.rawVotes || a.name.localeCompare(b.name, 'fr'));

    const maxTrophies = updatedRanking.length ? updatedRanking[0].trophies : 0;
    const updatedGateOr = maxTrophies > 0
      ? updatedRanking.filter((r) => r.trophies === maxTrophies)
      : [];

    return {
      ...baseResults,
      ranking: updatedRanking,
      podium: updatedRanking.slice(0, 3),
      gateOr: updatedGateOr
    };
  }

  function recomputeResults() {
    const base = computeCeremonyResults(getActiveVotes());
    cachedResults = applyBonusToResults(base);
    return cachedResults;
  }

  async function probeQuestionImage(qId) {
    if (!qId || NO_ILLUSTRATION_QUESTION_IDS.has(qId)) return null;
    if (probedQuestionImgs.has(qId)) return probedQuestionImgs.get(qId);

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
   * Prépare la séquence progressive de la Finale (du #10 au #3, puis Top 2 Face-à-Face, puis Sacre #1).
   */
  function buildFinaleSequence(results) {
    const ranked = assignRanksWithTies(results.ranking || [], (r) => r.trophies);
    if (!ranked.length) {
      return { ranked: [], elimGroups: [], finalists: [] };
    }

    // Les 2 grands finalistes (ou tous les ex æquo #1 s'il y en a > 2)
    const top1Group = ranked.filter((r) => r.rank === 1);
    const finalistCount = Math.min(ranked.length, Math.max(2, top1Group.length));
    const finalists = ranked.slice(0, finalistCount);
    const eliminated = ranked.slice(finalistCount);

    // Regroupe les éliminés par rang identique, du dernier (#10) jusqu'au #3
    const groupsAsc = [];
    for (let i = eliminated.length - 1; i >= 0; i--) {
      const entry = eliminated[i];
      const prev = groupsAsc[groupsAsc.length - 1];
      if (prev && prev.rank === entry.rank) {
        prev.members.unshift(entry);
      } else {
        groupsAsc.push({
          rank: entry.rank,
          isTiedRank: entry.isTiedRank,
          members: [entry]
        });
      }
    }

    return { ranked, elimGroups: groupsAsc, finalists };
  }

  /**
   * Construit la liste complète (100 %) des candidats/options d'une question,
   * y compris ceux à 0 voix, triés par voix décroissantes (gauche → droite).
   */
  function buildCompleteQuestionItems(q, catResult) {
    const countByVal = new Map();
    (catResult.breakdown || []).forEach((b) => {
      countByVal.set(String(b.value), b.count);
    });

    let allItems = [];
    if (q.type === 'choices' || q.type === 'duos') {
      allItems = (q.choices || []).map((ch, idx) => ({
        value: idx,
        label: ch.label || '',
        sub: ch.sub || '',
        score: countByVal.get(String(idx)) || 0,
        origIdx: idx
      }));
    } else {
      const allowed = Array.isArray(q.nominees) && q.nominees.length ? q.nominees : null;
      allItems = NOMINEES
        .map((n, idx) => ({ n, idx }))
        .filter(({ n }) => !allowed || allowed.includes(n.key))
        .map(({ n, idx }) => ({
          value: idx,
          label: n.name,
          sub: '',
          score: countByVal.get(String(idx)) || countByVal.get(n.key) || 0,
          origIdx: idx
        }));
    }

    allItems.sort((a, b) => b.score - a.score || a.origIdx - b.origIdx);
    return allItems;
  }

  /**
   * Construit le graphique en barres verticales décroissant (gauche → droite)
   * incluant 100 % des nominés (même ceux à 0 voix avec barre minimale de base).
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
      const isZero = item.score === 0;
      const ratio = isZero ? 0 : Math.max(0.1, item.score / maxVal);
      const targetHeightPct = isZero ? 0 : Math.round(ratio * 100);
      const isWinner = !isZero && item.rank === 1;

      let tierClass = 'tier-rest';
      if (isZero) tierClass = 'tier-zero';
      else if (item.rank === 1) tierClass = 'tier-gold';
      else if (item.rank === 2) tierClass = 'tier-copper';
      else if (item.rank === 3) tierClass = 'tier-bronze';

      // Timings d'animation :
      // - Simultané à vitesse constante : les 0 voix apparaissent discrètement au sol,
      //   les barres > 0 montent ensemble à la même vitesse jusqu'au sommet du #1.
      let durationMs = isZero ? 360 : Math.round(700 + ratio * 1650);
      let delayMs = 120;
      if (animMode === 'staggered') {
        const revIdx = totalCols - 1 - idx;
        durationMs = isZero ? 320 : (isWinner ? 1350 : 820);
        delayMs = isZero ? 80 : (140 + revIdx * 180);
      }
      const scoreRevealDelayMs = isZero ? 220 : (delayMs + Math.round(durationMs * 0.88));

      const rankLabel = item.isTiedRank ? `#${item.rank} EX ÆQUO` : `#${item.rank}`;
      const displayLabel = isFinale ? formatDisplayName(item.label) : item.label;

      return `
        <div
          class="cer-bar-col ${tierClass} ${isWinner ? 'is-winner' : ''} ${isZero ? 'is-zero' : ''} ${totalCols >= 8 ? 'is-dense' : ''}"
          style="--target-h: ${targetHeightPct}%; --bar-dur: ${durationMs}ms; --bar-delay: ${delayMs}ms; --score-delay: ${scoreRevealDelayMs}ms;"
        >
          <div class="cer-bar-stage">
            <div class="cer-bar-stack ${isZero ? 'is-zero-stack' : ''}">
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

    const finaleIdx = getFinaleIndex();
    return `
      ${groups}
      <optgroup label="${isDemoMode ? 'Épreuve Physique Live (Simulation)' : 'Avant la Finale'}">
        <option value="${BONUS_INDEX}" ${currentIndex === BONUS_INDEX ? 'selected' : ''}>
          ${isDemoMode
            ? '🧭 ÉPREUVE BONUS — COURSE D’ORIENTATION (+1 PT DUO)'
            : '✨ ÉPREUVE SURPRISE — AVANT LA FINALE'}
        </option>
      </optgroup>
      <optgroup label="Grande Finale">
        <option value="${finaleIdx}" ${currentIndex === finaleIdx ? 'selected' : ''}>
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
    if (flashTimer) {
      clearTimeout(flashTimer);
      flashTimer = null;
    }
    if (swapTimer) {
      clearTimeout(swapTimer);
      swapTimer = null;
    }
    isStageTransitioning = false;
  }

  /**
   * Transition fluide en fondu (fade-out doux -> swap -> fade-in progressif)
   * entre deux écrans / questions de la Cérémonie.
   */
  function transitionStageSwap(updateFn, { targetSelector = '.cer-stage', durationOut = 260, afterRender = null } = {}) {
    if (isStageTransitioning) return;
    const targetEl = overlayEl?.querySelector(targetSelector);
    if (!targetEl || !isOpen()) {
      updateFn();
      render();
      if (afterRender) afterRender();
      return;
    }

    isStageTransitioning = true;
    targetEl.classList.remove('is-transitioning-in');
    targetEl.classList.add('is-transitioning-out');

    swapTimer = setTimeout(() => {
      swapTimer = null;
      if (!isOpen()) {
        isStageTransitioning = false;
        return;
      }
      updateFn();
      render();
      const nextTarget = overlayEl?.querySelector(targetSelector) || overlayEl?.querySelector('.cer-stage');
      if (nextTarget) {
        nextTarget.classList.add('is-transitioning-in');
        void nextTarget.offsetWidth;
        requestAnimationFrame(() => {
          nextTarget.classList.remove('is-transitioning-in');
        });
      }
      isStageTransitioning = false;
      if (afterRender) afterRender();
    }, durationOut);
  }

  function triggerRevealAnimation() {
    if (isBonusSlide()) {
      if (bonusPhase === 'select' && bonusSelectedKeys.length === 2) {
        confirmOrientationBonus();
      } else if (bonusPhase === 'awarded') {
        goToSlide(getFinaleIndex());
      }
      return;
    }
    if (isFinaleSlide()) {
      advanceFinaleStep();
      return;
    }
    if (stagePhase !== 'suspense') return;
    clearCountdown();
    stagePhase = 'countdown';
    render();

    // Courte montée de tension dramatique (1.45s) avant le déploiement des barres
    countdownTimer = setTimeout(() => {
      stagePhase = 'revealed';
      render();
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const chart = overlayEl?.querySelector('.cer-chart-wrap');
          if (chart) chart.classList.add('is-animated');
        });
      });
    }, 1450);
  }

  function triggerGoldenFlashToCrown(crownStep) {
    clearCountdown();
    const overlay = ensureOverlay();

    let flashEl = overlay.querySelector('.fin-golden-flash');
    if (!flashEl) {
      flashEl = document.createElement('div');
      flashEl.className = 'fin-golden-flash';
      overlay.appendChild(flashEl);
    }
    flashEl.classList.remove('is-flashing', 'is-decaying');
    void flashEl.offsetWidth;
    flashEl.classList.add('is-flashing');

    if (window.__gatesAudio && window.__gatesAudio.playTransitionBoomSfx) {
      window.__gatesAudio.playTransitionBoomSfx();
    }

    flashTimer = setTimeout(() => {
      stagePhase = 'revealed';
      finaleStep = crownStep;
      render();
      const curOverlay = ensureOverlay();
      const postFlash = document.createElement('div');
      postFlash.className = 'fin-golden-flash is-decaying';
      curOverlay.appendChild(postFlash);
      setTimeout(() => postFlash.remove(), 950);

      setTimeout(() => {
        if (isOpen() && isFinaleSlide() && finaleStep === crownStep) {
          launchGoldenConfetti();
        }
      }, 80);
    }, 240);
  }

  function advanceFinaleStep() {
    const results = cachedResults || recomputeResults();
    if (results.totalVoters === 0) return;
    const seq = buildFinaleSequence(results);
    const faceOffStep = seq.elimGroups.length;
    const envelopeSealedStep = faceOffStep + 1;
    const envelopeOpenStep = faceOffStep + 2;
    const crownStep = faceOffStep + 3;

    // 1. Face-à-Face -> Fondu doux -> Temps 1 : Enveloppe Scellée
    if (finaleStep === faceOffStep) {
      if (stagePhase === 'countdown') return;
      clearCountdown();
      stagePhase = 'countdown';
      const stageEl = overlayEl?.querySelector('.fin-stage.is-faceoff');
      if (stageEl) stageEl.classList.add('is-fading-out');
      if (window.__gatesAudio && window.__gatesAudio.playSelectSfx) {
        window.__gatesAudio.playSelectSfx();
      }
      countdownTimer = setTimeout(() => {
        stagePhase = 'revealed';
        finaleStep = envelopeSealedStep;
        render();
      }, 420);
      return;
    }

    // 2. Temps 1 (Enveloppe Scellée) -> Temps 2 (Ouverture rabat + carte + suspense 2.5s -> Flash doré)
    if (finaleStep === envelopeSealedStep) {
      clearCountdown();
      stagePhase = 'revealed';
      finaleStep = envelopeOpenStep;
      render();
      if (window.__gatesAudio && window.__gatesAudio.playConfirmSfx) {
        window.__gatesAudio.playConfirmSfx();
      }
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          const envWrap = overlayEl?.querySelector('.fin-oscar-envelope');
          if (envWrap) envWrap.classList.add('is-opening');
        });
      });
      // Ouverture du rabat (~0.7s) + glissement carte + 2.5s de suspense -> Flash doré + Confettis + Temps 3
      countdownTimer = setTimeout(() => {
        if (isOpen() && isFinaleSlide() && finaleStep === envelopeOpenStep) {
          triggerGoldenFlashToCrown(crownStep);
        }
      }, 3300);
      return;
    }

    // 3. Clic / Espace pendant le Temps 2 -> déclenche immédiatement le Flash doré + Temps 3
    if (finaleStep === envelopeOpenStep) {
      triggerGoldenFlashToCrown(crownStep);
      return;
    }

    if (stagePhase === 'countdown') return;

    if (finaleStep < 0) {
      transitionStageSwap(() => {
        finaleStep = 0;
        finaleSubPhase = 'mystery';
        stagePhase = 'revealed';
      });
      return;
    }

    if (finaleStep < faceOffStep) {
      if (finaleSubPhase === 'mystery') {
        finaleSubPhase = 'revealed';
        stagePhase = 'revealed';
        render();
      } else {
        transitionStageSwap(() => {
          finaleStep += 1;
          finaleSubPhase = 'mystery';
          stagePhase = 'revealed';
        });
      }
      return;
    }
  }

  function replayBarsAnimation() {
    if (isFinaleSlide() || (isBonusSlide() && bonusPhase === 'awarded')) {
      launchGoldenConfetti();
      return;
    }
    if (isBonusSlide()) return;
    if (stagePhase !== 'revealed') return;
    stopConfetti();
    const chart = overlayEl?.querySelector('.cer-chart-wrap');
    if (!chart) return;
    chart.classList.remove('is-animated');
    void chart.offsetWidth;
    requestAnimationFrame(() => {
      chart.classList.add('is-animated');
    });
  }

  function confirmOrientationBonus() {
    if (bonusSelectedKeys.length !== 2 || isStageTransitioning) return;
    if (window.__gatesAudio && window.__gatesAudio.playConfirmSfx) {
      window.__gatesAudio.playConfirmSfx();
    }
    transitionStageSwap(() => {
      bonusAwardedKeys = [...bonusSelectedKeys];
      bonusPhase = 'awarded';
      recomputeResults();
    }, {
      durationOut: 280,
      afterRender: () => {
        setTimeout(() => {
          if (isOpen() && isBonusSlide() && bonusPhase === 'awarded') {
            launchGoldenConfetti();
          }
        }, 120);
        const names = bonusAwardedKeys
          .map((k) => {
            const nom = NOMINEES.find((n) => n.key === k);
            return nom ? formatDisplayName(nom.name) : k;
          })
          .join(' & ');
        if (showToast) {
          showToast(`🧭 +1 trophée bonus attribué à ${names}${isDemoMode ? ' (Simulation)' : ''}`);
        }
      }
    });
  }

  function goToSlide(targetIdx) {
    if (isStageTransitioning) return;
    clearCountdown();
    stopConfetti();
    stopFireworks();
    stopBuzzerChrono();
    stopBuzzerAudio();
    transitionStageSwap(() => {
      currentIndex = Math.max(0, Math.min(getFinaleIndex(), targetIdx));
      stagePhase = 'suspense';
      finaleStep = -1;
      finaleSubPhase = 'mystery';
      if (isBonusSlide()) {
        if (resultsAudio) { try { resultsAudio.pause(); } catch (_) {} }
        if (bonusAwardedKeys.length === 2) {
          bonusPhase = 'awarded';
        } else {
          bonusPhase = 'buzzer_idle';
          buzzerStartTs = 0;
          buzzerAccumMs = 0;
          buzzerPaused = false;
          buzzerHitTs = 0;
          buzzerElapsedStr = '00:00.0';
        }
      } else if (isFinaleSlide() && ceremonyMusicActive && resultsAudio && !ceremonyMusicMuted && resultsAudio.paused) {
        resultsAudio.volume = CEREMONY_RESULTS_TARGET_VOL;
        resultsAudio.play().catch(() => {});
      }
    });
  }

  function handleNextAction() {
    if (introPhase !== 'none') {
      if (introPhase === 'yohann') {
        finishIntroToQuestion1();
      }
      return;
    }
    if (isBonusSlide()) {
      if (bonusPhase === 'buzzer_idle') {
        startBuzzerSuspensePhase();
        return;
      }
      if (bonusPhase === 'buzzer_ready') {
        if (!buzzerPaused) triggerLiveBuzzerHit();
        return;
      }
      if (bonusPhase === 'buzzer_hit') {
        // Protection anti-double-appui (2s) pour éviter qu'une équipe qui martèle Espace saute les feux d'artifice
        if (Date.now() - buzzerHitTs < 2000) return;
        stopFireworks();
        transitionStageSwap(() => {
          bonusPhase = 'select';
        });
        return;
      }
      if (bonusPhase === 'select') {
        if (bonusSelectedKeys.length === 2) {
          confirmOrientationBonus();
        } else if (showToast) {
          showToast('Sélectionnez les 2 gagnants du duo (ou cliquez sur « Passer sans bonus »)');
        }
      } else {
        goToSlide(getFinaleIndex());
      }
      return;
    }
    if (isFinaleSlide()) {
      advanceFinaleStep();
      return;
    }
    if (stagePhase === 'suspense') {
      triggerRevealAnimation();
    } else if (stagePhase === 'revealed' && currentIndex < getFinaleIndex()) {
      goToSlide(currentIndex + 1);
    }
  }

  function handlePrevAction() {
    if (isStageTransitioning) return;
    if (isBonusSlide() && bonusPhase === 'awarded') {
      stopConfetti();
      transitionStageSwap(() => {
        bonusPhase = 'select';
      });
      return;
    }
    if (isFinaleSlide() && finaleStep >= 0) {
      clearCountdown();
      stopConfetti();
      const results = cachedResults || recomputeResults();
      const seq = buildFinaleSequence(results);
      const faceOffStep = seq.elimGroups.length;

      if (finaleStep < faceOffStep && finaleSubPhase === 'revealed') {
        transitionStageSwap(() => {
          finaleSubPhase = 'mystery';
        });
        return;
      }
      transitionStageSwap(() => {
        finaleStep -= 1;
        finaleSubPhase = finaleStep >= 0 && finaleStep < faceOffStep ? 'revealed' : 'mystery';
        stagePhase = finaleStep < 0 ? 'suspense' : 'revealed';
      });
      return;
    }
    if (currentIndex > 0) {
      goToSlide(currentIndex - 1);
    }
  }

  function renderFinaleMysteryCard(rank, isTiedRank) {
    const rankBadge = isTiedRank ? `#${rank} EX ÆQUO` : `#${rank}`;
    return `
      <div class="fin-card is-mystery-card">
        <div class="fin-rank-badge">${rankBadge}</div>
        <div class="fin-portrait is-mystery-portrait">
          <span class="fin-mystery-q" aria-hidden="true">?</span>
          <div class="fin-portrait-ring"></div>
        </div>
        <h3 class="fin-card-name is-mystery-name">???</h3>
        <p class="fin-card-score is-mystery">En attente de révélation</p>
      </div>
    `;
  }

  function renderFinalePortraitCard(entry, photoUrls, { mode = 'elim', hiddenScore = false, animateReveal = false } = {}) {
    const nomIdx = entry.index;
    const photo = nomIdx >= 0 && photoUrls ? photoUrls[nomIdx] : null;
    const initial = getInitial(entry.name);
    const rankBadge = hiddenScore
      ? '?'
      : (entry.rank === 1
        ? (entry.isTiedRank ? '👑 #1 EX ÆQUO · GÂTÉ D’OR' : '👑 #1 · LE GÂTÉ D’OR 2026')
        : (entry.rank === 2
          ? '🥈 #2'
          : (entry.rank === 3
            ? (entry.isTiedRank ? '🥉 #3 EX ÆQUO' : '🥉 #3')
            : (entry.isTiedRank ? `#${entry.rank} EX ÆQUO` : `#${entry.rank}`))));

    return `
      <div class="fin-card is-${mode} ${animateReveal ? 'is-flip-reveal' : ''} ${entry.rank === 1 && !hiddenScore ? 'is-champion' : ''} ${entry.rank === 2 && !hiddenScore ? 'is-runnerup' : ''}">
        <div class="fin-rank-badge ${hiddenScore ? 'is-mystery' : ''}">${rankBadge}</div>
        <div class="fin-portrait ${photo ? 'has-photo' : ''}">
          ${photo ? `<img src="${photo}" alt="${escapeHtml(entry.name)}" />` : ''}
          <span class="fin-portrait-mono">${escapeHtml(initial)}</span>
          <div class="fin-portrait-ring"></div>
        </div>
        <h3 class="fin-card-name">${escapeHtml(entry.name)}</h3>
        ${hiddenScore
          ? '<p class="fin-card-score is-mystery">Finaliste en lice</p>'
          : `<p class="fin-card-score"><strong>${entry.trophies}</strong> trophée${entry.trophies > 1 ? 's' : ''}</p>
             ${entry.hasOrientationBonus ? '<span class="fin-bonus-pill">🧭 dont +1 Course d’orientation</span>' : ''}`}
      </div>
    `;
  }

  function renderOscarEnvelopeHtml(isOpeningPhase = false) {
    return `
      <div class="fin-envelope-stage">
        <div class="fin-env-halo" aria-hidden="true"></div>
        <div
          id="btn-fin-envelope"
          class="fin-oscar-envelope ${isOpeningPhase ? 'is-open-phase' : 'is-sealed-phase'}"
          role="button"
          tabindex="0"
          aria-label="${isOpeningPhase ? 'Révéler le vainqueur' : 'Cliquer sur l’enveloppe pour ouvrir le verdict'}"
        >
          <div class="fin-env-beam" aria-hidden="true"></div>
          <div class="fin-env-back"></div>

          <div class="fin-env-flap-wrap">
            <svg class="fin-env-flap-svg" viewBox="0 0 560 210" preserveAspectRatio="none" aria-hidden="true">
              <defs>
                <linearGradient id="cerFlapGrad" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#1e1b17" />
                  <stop offset="50%" stop-color="#0f0d0b" />
                  <stop offset="100%" stop-color="#1c1813" />
                </linearGradient>
                <linearGradient id="cerGoldLine" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stop-color="#8c6226" />
                  <stop offset="50%" stop-color="#f3e3bc" />
                  <stop offset="100%" stop-color="#8c6226" />
                </linearGradient>
              </defs>
              <polygon points="2,2 558,2 280,204" fill="url(#cerFlapGrad)" stroke="url(#cerGoldLine)" stroke-width="2.4" />
            </svg>
          </div>

          <div class="fin-env-card-clip">
            <div class="fin-env-card">
              <div class="fin-env-card-inner">
                <p class="fin-env-card-kicker">★ GÂTÉS AWARDS · ÉDITION 4 ★</p>
                <span class="fin-env-card-rule" aria-hidden="true"></span>
                <p class="fin-env-card-title">LE GÂTÉ D’OR 2026<br />EST…</p>
                <span class="fin-env-card-mystery" aria-hidden="true">? · ? · ? · ?</span>
              </div>
            </div>
          </div>

          <div class="fin-env-front" aria-hidden="true">
            <svg viewBox="0 0 560 360" preserveAspectRatio="none">
              <defs>
                <linearGradient id="cerFrontSide" x1="0" y1="0" x2="1" y2="1">
                  <stop offset="0%" stop-color="#161412" />
                  <stop offset="100%" stop-color="#090808" />
                </linearGradient>
                <linearGradient id="cerFrontBot" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stop-color="#1b1814" />
                  <stop offset="100%" stop-color="#070606" />
                </linearGradient>
                <linearGradient id="cerTrimGold" x1="0" y1="0" x2="1" y2="0">
                  <stop offset="0%" stop-color="#8c6226" />
                  <stop offset="50%" stop-color="#f3e3bc" />
                  <stop offset="100%" stop-color="#8c6226" />
                </linearGradient>
              </defs>
              <polygon points="0,0 280,200 0,360" fill="url(#cerFrontSide)" />
              <polygon points="560,0 280,200 560,360" fill="url(#cerFrontSide)" />
              <polygon points="0,360 280,174 560,360" fill="url(#cerFrontBot)" stroke="url(#cerTrimGold)" stroke-width="2" />
              <path d="M 2,0 L 2,348 Q 2,358 12,358 L 548,358 Q 558,358 558,348 L 558,0" fill="none" stroke="url(#cerTrimGold)" stroke-width="2.4" />
              <line x1="2" y1="2" x2="280" y2="200" stroke="url(#cerTrimGold)" stroke-width="1.6" opacity="0.65" />
              <line x1="558" y1="2" x2="280" y2="200" stroke="url(#cerTrimGold)" stroke-width="1.6" opacity="0.65" />
            </svg>
          </div>

          <div class="fin-env-seal" aria-hidden="true">
            <div class="fin-env-seal-ring">
              <span class="fin-env-seal-top">GÂTÉS</span>
              <span class="fin-env-seal-year">2026</span>
            </div>
          </div>
        </div>

        <p class="fin-env-caption">
          ${isOpeningPhase
            ? 'RÉVÉLATION DU GÂTÉ D’OR 2026…'
            : 'CLIQUEZ SUR L’ENVELOPPE POUR OUVRIR LE VERDICT'}
        </p>
      </div>
    `;
  }

  function renderTop3PodiumPanel(rankedList, photoUrls) {
    const top3 = rankedList.slice(0, 3);
    const medals = ['🥇', '🥈', '🥉'];
    const tierClasses = ['is-p1', 'is-p2', 'is-p3'];
    return `
      <aside class="fin-podium-panel" aria-label="Podium officiel Top 3">
        <p class="fin-podium-kicker">PODIUM OFFICIEL</p>
        <h3 class="fin-podium-title">TOP 3 · 2026</h3>
        <div class="fin-podium-list">
          ${top3.map((entry, idx) => {
            const nomIdx = NOMINEES.findIndex((n) => n.key === entry.key);
            const photo = nomIdx >= 0 && photoUrls ? photoUrls[nomIdx] : null;
            const medal = medals[idx] || `#${entry.rank}`;
            const tierCls = tierClasses[idx] || '';
            const trophyTxt = `${entry.trophies} trophée${entry.trophies > 1 ? 's' : ''}`;
            return `
              <div class="fin-podium-item ${tierCls}" style="animation-delay:${180 + idx * 140}ms">
                <span class="fin-podium-medal" aria-hidden="true">${medal}</span>
                <div class="fin-podium-avatar ${photo ? 'has-photo' : ''}">
                  ${photo ? `<img src="${photo}" alt="${escapeHtml(entry.name)}" />` : ''}
                  <span>${escapeHtml(getInitial(entry.name))}</span>
                </div>
                <div class="fin-podium-info">
                  <span class="fin-podium-rank-lbl">#${entry.rank}</span>
                  <strong class="fin-podium-name">${escapeHtml(formatDisplayName(entry.name))}</strong>
                  <span class="fin-podium-trophies">${trophyTxt}${entry.hasOrientationBonus ? ' · +1 🧭' : ''}</span>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </aside>
    `;
  }

  function renderFinaleRecapStrip(entries, photoUrls, { fullFinal = false, customLabel = '' } = {}) {
    if (!entries.length) return '';
    return `
      <div class="fin-strip-wrap ${fullFinal ? 'is-full' : ''}">
        <span class="fin-strip-lbl">${customLabel || (fullFinal ? 'Classement final (#1 à #10)' : 'Déjà révélés')}</span>
        <div class="fin-strip-list">
          ${entries.map((e) => {
            const photo = e.index >= 0 && photoUrls ? photoUrls[e.index] : null;
            const rankTxt = e.isTiedRank ? `#${e.rank}=` : `#${e.rank}`;
            return `
              <div class="fin-strip-chip ${e.rank === 1 ? 'is-champion' : ''}">
                <span class="fin-strip-rank">${e.rank === 1 ? '👑 #1' : rankTxt}</span>
                <span class="fin-strip-avatar ${photo ? 'has-photo' : ''}">
                  ${photo ? `<img src="${photo}" alt="${escapeHtml(e.name)}" />` : ''}
                  <span>${escapeHtml(getInitial(e.name))}</span>
                </span>
                <span class="fin-strip-meta">
                  <strong>${escapeHtml(formatDisplayName(e.name))}</strong>
                  <small>${e.trophies} tr.</small>
                </span>
              </div>
            `;
          }).join('')}
        </div>
      </div>
    `;
  }

  function renderOrientationBonusStage(photoUrls) {
    if (bonusPhase === 'buzzer_idle' || bonusPhase === 'buzzer_ready' || bonusPhase === 'buzzer_hit') {
      const isIdle = bonusPhase === 'buzzer_idle';
      const isHit = bonusPhase === 'buzzer_hit';
      const isReady = bonusPhase === 'buzzer_ready';

      return `
        <div class="cer-buzzer-stage ${isHit ? 'is-hit' : (isIdle ? 'is-idle' : 'is-ready')} ${buzzerPaused ? 'is-paused' : ''}">
          <div class="cer-bonus-head">
            <span class="cer-bonus-sim-tag">${isDemoMode
              ? '🧪 MODE DÉMO · BUZZER COURSE D’ORIENTATION (TEST ADMIN)'
              : '★ ÉPREUVE SURPRISE EN DIRECT · COURSE D’ORIENTATION ★'}</span>
            <p class="cer-kicker">${isHit
              ? 'FIN DE LA COURSE · BUZZER DÉCLENCHÉ !'
              : (isIdle
                ? 'ÉPREUVE PHYSIQUE EN DUO · +1 TROPHÉE CHACUN AVANT LA FINALE'
                : (buzzerPaused
                  ? 'ÉPREUVE EN PAUSE · CHRONO SUSPENDU'
                  : 'ÉPREUVE EN COURS · PREMIER ARRIVÉ = +1 TROPHÉE DUO'))}</p>
            <h1 class="cer-buzzer-title ${isHit ? 'is-hit' : ''}">
              ${isHit
                ? '🚨 BUZZÉ ! <em>C’EST GAGNÉ !</em>'
                : (isIdle
                  ? 'PRÊTS POUR LA <em>COURSE</em> ?'
                  : (buzzerPaused ? 'ÉPREUVE EN <em>PAUSE</em>' : 'COUREZ <em>BUZZER</em> !'))}
            </h1>
            <p class="cer-bonus-sub">
              ${isHit
                ? 'Feux d’artifice en cours — cliquez ci-dessous pour désigner le duo gagnant et attribuer leur +1 trophée !'
                : (isIdle
                  ? 'Appuyez sur <strong>▶ PLAY</strong> quand tout le monde est prêt pour lancer la musique de suspense, le chrono et armer le buzzer.'
                  : 'Dès que votre puzzle est validé, courez vers l’ordinateur et appuyez sur <strong>ESPACE</strong> !')}
            </p>
          </div>

          <div class="cer-buzzer-arena">
            <div class="cer-buzzer-chrono-row">
              <div class="cer-buzzer-chrono-pill ${isHit ? 'is-frozen' : ''} ${isIdle || buzzerPaused ? 'is-idle' : ''}">
                <span class="cer-buzzer-chrono-dot" aria-hidden="true"></span>
                <span id="cer-buzzer-chrono" class="cer-buzzer-chrono-val">${escapeHtml(buzzerElapsedStr)}</span>
              </div>

              ${isReady ? `
                <div class="cer-buzzer-ctrl-group">
                  <button type="button" id="btn-buzzer-pause" class="btn-gold-sm cer-buzzer-ctrl-btn">
                    ${buzzerPaused ? '▶ Reprendre' : '⏸ Pause'}
                  </button>
                  <button type="button" id="btn-buzzer-stop" class="btn-muted-sm cer-buzzer-ctrl-btn">
                    ⏹ Stop
                  </button>
                </div>
              ` : ''}
            </div>

            <div class="cer-buzzer-wrap ${isHit ? 'is-pressed' : ''} ${isIdle || buzzerPaused ? 'is-standby' : ''}">
              <span class="cer-buzzer-wave cer-buzzer-wave-1" aria-hidden="true"></span>
              <span class="cer-buzzer-wave cer-buzzer-wave-2" aria-hidden="true"></span>
              <button
                type="button"
                id="btn-live-buzzer"
                class="cer-buzzer-btn ${isHit ? 'is-pressed' : ''} ${isIdle || buzzerPaused ? 'is-standby' : ''}"
                aria-label="${isIdle ? 'Buzzer en attente du départ' : 'Appuyer sur le buzzer'}"
                ${isHit || isIdle || buzzerPaused ? 'disabled' : ''}
              >
                <span class="cer-buzzer-base"></span>
                <span class="cer-buzzer-rim"></span>
                <span class="cer-buzzer-dome">
                  <span class="cer-buzzer-gloss"></span>
                  <span class="cer-buzzer-label">${isHit ? 'BUZZÉ !' : (isIdle ? 'PRÊT' : (buzzerPaused ? 'PAUSE' : 'BUZZER'))}</span>
                </span>
              </button>
            </div>

            ${isIdle ? `
              <div class="cer-buzzer-hit-actions">
                <button type="button" id="btn-buzzer-play" class="cer-reveal-btn is-finale">
                  <span>▶ LANCER L’ÉPREUVE (TOP DÉPART)</span>
                </button>
              </div>
              <button type="button" id="btn-buzzer-skip-to-select" class="btn-muted-sm" style="margin-top:2px;">
                Passer directement au choix du duo →
              </button>
            ` : isHit ? `
              <div class="cer-buzzer-hit-actions">
                <button type="button" id="btn-buzzer-reset" class="btn-muted-sm">↺ Réinitialiser le buzzer</button>
                <button type="button" id="btn-buzzer-to-select" class="cer-reveal-btn is-finale">
                  <span>🏆 ATTRIBUER LE +1 POINT AU DUO VAINQUEUR →</span>
                </button>
              </div>
            ` : `
              <div class="cer-buzzer-ready-hint">
                <span class="cer-spacebar-key">ESPACE</span>
                <span class="cer-spacebar-txt">${buzzerPaused ? 'Cliquez sur ▶ Reprendre pour réarmer la barre Espace' : 'Appuyez sur la barre Espace ou cliquez sur le buzzer rouge'}</span>
              </div>
              <button type="button" id="btn-buzzer-skip-to-select" class="btn-muted-sm" style="margin-top:2px;">
                Passer directement au choix du duo →
              </button>
            `}
          </div>
        </div>
      `;
    }

    const eligible = ORIENTEERING_PARTICIPANTS
      .map((key) => {
        const idx = NOMINEES.findIndex((n) => n.key === key);
        return idx >= 0 ? { nom: NOMINEES[idx], idx } : null;
      })
      .filter(Boolean);

    if (bonusPhase === 'awarded' && bonusAwardedKeys.length === 2) {
      const winners = bonusAwardedKeys
        .map((key) => {
          const idx = NOMINEES.findIndex((n) => n.key === key);
          return idx >= 0 ? { nom: NOMINEES[idx], idx } : null;
        })
        .filter(Boolean);

      return `
        <div class="cer-bonus-stage is-awarded">
          <div class="cer-bonus-head">
            <span class="cer-bonus-sim-tag">${isDemoMode
              ? '🧪 SIMULATION · ÉPREUVE BONUS VALIDÉE'
              : '★ ÉPREUVE BONUS VALIDÉE · +1 TROPHÉE CHACUN ★'}</span>
            <p class="cer-kicker">ÉPREUVE PHYSIQUE · COURSE D’ORIENTATION</p>
            <h1 class="cer-bonus-title">VAINQUEURS DU <em>DUO BONUS</em></h1>
            <p class="cer-bonus-sub">+1 trophée décisif vient d’être ajouté au classement général pour chacun des deux vainqueurs !</p>
          </div>

          <div class="cer-bonus-winners-row">
            ${winners.map(({ nom, idx }) => {
              const photo = photoUrls ? photoUrls[idx] : null;
              return `
                <article class="cer-bonus-winner-card">
                  <span class="cer-bonus-plus-badge">🧭 +1 TROPHÉE</span>
                  <div class="cer-bonus-winner-portrait ${photo ? 'has-photo' : ''}">
                    ${photo ? `<img src="${photo}" alt="${escapeHtml(nom.name)}" />` : ''}
                    <span class="cer-bonus-mono">${escapeHtml(getInitial(nom.name))}</span>
                    <span class="fin-portrait-ring"></span>
                  </div>
                  <h2 class="cer-bonus-winner-name">${escapeHtml(nom.name)}</h2>
                  <p class="cer-bonus-winner-note">Point crédité pour le Gâté d’Or 2026</p>
                </article>
              `;
            }).join('<span class="cer-bonus-amp" aria-hidden="true">&amp;</span>')}
          </div>

          <div class="cer-bonus-actions">
            <button type="button" id="btn-bonus-edit" class="btn-muted-sm">↺ Modifier le duo</button>
            <button type="button" id="btn-bonus-to-finale" class="cer-reveal-btn is-finale">
              <span>👑 PASSER À LA FINALE — LE GÂTÉ D’OR 2026 →</span>
            </button>
          </div>
        </div>
      `;
    }

    const selCount = bonusSelectedKeys.length;
    const isReady = selCount === 2;

    return `
      <div class="cer-bonus-stage is-selecting">
        <div class="cer-bonus-head">
          <span class="cer-bonus-sim-tag">${isDemoMode
            ? '🧪 MODE SIMULATION · APERÇU ORGANISATEUR (AUCUN IMPACT SUR LES VRAIS VOTES)'
            : '★ ÉPREUVE SURPRISE EN DIRECT · AVANT LE SACRE ★'}</span>
          <p class="cer-kicker">ULTIME ÉPREUVE AVANT LA FINALE · COURSE D’ORIENTATION</p>
          <h1 class="cer-bonus-title">QUI A REMPORTÉ LA <em>COURSE D’ORIENTATION</em> ?</h1>
          <p class="cer-bonus-sub">
            Sélectionnez le <strong>duo vainqueur</strong> parmi les 6 participants (Maxime organisateur hors épreuve) pour leur attribuer <strong>+1 trophée chacun</strong> avant le verdict final.
          </p>
        </div>

        <div class="cer-bonus-grid">
          ${eligible.map(({ nom, idx }) => {
            const photo = photoUrls ? photoUrls[idx] : null;
            const isSel = bonusSelectedKeys.includes(nom.key);
            return `
              <button
                type="button"
                class="cer-bonus-card ${photo ? 'has-photo' : ''} ${isSel ? 'is-selected' : ''}"
                data-bonus-key="${escapeHtml(nom.key)}"
                aria-pressed="${isSel ? 'true' : 'false'}"
              >
                <span class="cer-bonus-card-check">${isSel ? '✓ +1 PT' : 'DUO'}</span>
                <div class="cer-bonus-card-portrait ${photo ? 'has-photo' : ''}">
                  ${photo ? `<img src="${photo}" alt="${escapeHtml(nom.name)}" />` : ''}
                  <span class="cer-bonus-mono">${escapeHtml(getInitial(nom.name))}</span>
                </div>
                <span class="cer-bonus-card-name">${escapeHtml(nom.name)}</span>
              </button>
            `;
          }).join('')}
        </div>

        <div class="cer-bonus-footer-cta">
          <span class="cer-bonus-counter ${isReady ? 'is-ready' : ''}">
            ${isReady
              ? `✦ Duo sélectionné (${selCount}/2) : ${bonusSelectedKeys.map((k) => {
                  const n = NOMINEES.find((x) => x.key === k);
                  return n ? formatDisplayName(n.name) : k;
                }).join(' & ')}`
              : `Sélectionnez exactement 2 gagnants (${selCount} / 2)`}
          </span>
          <div class="cer-bonus-actions">
            <button type="button" id="btn-bonus-skip" class="btn-muted-sm">Passer sans bonus →</button>
            <button
              type="button"
              id="btn-bonus-confirm"
              class="cer-reveal-btn ${isReady ? 'is-finale' : 'is-disabled'}"
              ${isReady ? '' : 'disabled aria-disabled="true"'}
            >
              <span>✨ VALIDER LE DUO VAINQUEUR (+1 PT CHACUN)</span>
            </button>
          </div>
        </div>
      </div>
    `;
  }

  function startCeremonyIntroSequence() {
    stopIntroTimers();
    stopResultsFade();
    ensureCeremonyAudios();
    if (window.__gatesAudio && window.__gatesAudio.pauseAllMusic) {
      window.__gatesAudio.pauseAllMusic();
    }
    if (resultsAudio) {
      try { resultsAudio.pause(); resultsAudio.currentTime = 0; resultsAudio.volume = 0; } catch (_) {}
    }
    ceremonyMusicActive = false;
    introPhase = 'montage';
    render();

    introAudio.muted = ceremonyMusicMuted;
    introAudio.volume = 0.92;
    try { introAudio.currentTime = 0; } catch (_) {}
    introFallbackStartTs = performance.now();
    introAudio.play().catch(() => {});

    let lastCueIdx = -1;
    let lastCaptionStage = -1;
    let boomFired = false;

    const tickIntro = () => {
      if (!isOpen() || introPhase !== 'montage') return;
      const elapsed = (!introAudio.paused && introAudio.currentTime > 0)
        ? introAudio.currentTime
        : (performance.now() - introFallbackStartTs) / 1000;

      // 2. Titres monumentaux synchronisés sur la montée musicale
      const captionStage = elapsed < 3.7 ? 0 : (elapsed < 8.0 ? 1 : 2);
      const hideBgPhotos = captionStage >= 2;
      const bgDeck = overlayEl?.querySelector('.cer-intro-bg-deck');
      if (bgDeck) bgDeck.classList.toggle('is-hidden-photos', hideBgPhotos);

      // 1. Changement de photo nominé calé exactement sur les beats (uniquement avant "RÉPONSE TOUT DE SUITE.")
      if (!hideBgPhotos) {
        let cueIdx = 0;
        for (let i = INTRO_BEAT_CUES.length - 1; i >= 0; i--) {
          if (elapsed >= INTRO_BEAT_CUES[i]) {
            cueIdx = i;
            break;
          }
        }
        if (cueIdx !== lastCueIdx) {
          lastCueIdx = cueIdx;
          const nomIdx = cueIdx % NOMINEES.length;
          const slides = overlayEl?.querySelectorAll('.cer-intro-bg-slide');
          if (slides && slides.length) {
            slides.forEach((el, idx) => {
              el.classList.toggle('is-active', idx === nomIdx);
            });
          }
          const stage = overlayEl?.querySelector('.cer-intro-stage');
          if (stage) {
            stage.classList.remove('is-beat-hit');
            void stage.offsetWidth;
            stage.classList.add('is-beat-hit');
          }
        }
      }

      if (captionStage !== lastCaptionStage) {
        lastCaptionStage = captionStage;
        const captions = overlayEl?.querySelectorAll('.cer-intro-caption');
        if (captions && captions.length) {
          captions.forEach((el, idx) => {
            el.classList.toggle('is-active', idx === captionStage);
          });
        }
      }

      // 3. BOOM + Coupure nette + Silence dramatique à 12.2s
      if (elapsed >= INTRO_BOOM_TIME_SEC && !boomFired) {
        boomFired = true;
        triggerIntroBoomAndSilence();
        return;
      }

      introRaf = requestAnimationFrame(tickIntro);
    };

    introRaf = requestAnimationFrame(tickIntro);
  }

  function triggerIntroBoomAndSilence() {
    stopIntroTimers();
    const overlay = ensureOverlay();

    // Flash doré + impact sub-bass Boom
    let flashEl = overlay.querySelector('.fin-golden-flash');
    if (!flashEl) {
      flashEl = document.createElement('div');
      flashEl.className = 'fin-golden-flash';
      overlay.appendChild(flashEl);
    }
    flashEl.classList.remove('is-flashing', 'is-decaying');
    void flashEl.offsetWidth;
    flashEl.classList.add('is-flashing');

    if (window.__gatesAudio && window.__gatesAudio.playTransitionBoomSfx) {
      window.__gatesAudio.playTransitionBoomSfx();
    }

    // Coupe nettement la musique d'intro juste après le choc orchestral pour un silence absolu
    introFadeTimer = setTimeout(() => {
      if (introAudio) {
        try { introAudio.pause(); introAudio.currentTime = 0; } catch (_) {}
      }
      introPhase = 'silence';
      render();
      const curOverlay = ensureOverlay();
      const postFlash = document.createElement('div');
      postFlash.className = 'fin-golden-flash is-decaying';
      curOverlay.appendChild(postFlash);
      setTimeout(() => postFlash.remove(), 650);

      // Après 1.45s de silence noir -> Apparition progressive de YOHANN + démarrage musique des résultats
      introSilenceTimer = setTimeout(() => {
        if (!isOpen() || introPhase !== 'silence') return;
        introPhase = 'yohann';
        startResultsBackgroundMusic();
        render();
      }, INTRO_SILENCE_MS);
    }, 220);
  }

  function finishIntroToQuestion1() {
    if (isStageTransitioning) return;
    stopIntroTimers();
    if (introAudio) {
      try { introAudio.pause(); introAudio.currentTime = 0; } catch (_) {}
    }
    if (!ceremonyMusicActive) {
      startResultsBackgroundMusic();
    }
    if (window.__gatesAudio && window.__gatesAudio.playConfirmSfx) {
      window.__gatesAudio.playConfirmSfx();
    }

    const introStage = overlayEl?.querySelector('.cer-intro-stage');
    if (!introStage) {
      introPhase = 'none';
      currentIndex = 0;
      stagePhase = 'suspense';
      render();
      return;
    }

    isStageTransitioning = true;
    introStage.classList.add('is-fading-out');
    swapTimer = setTimeout(() => {
      swapTimer = null;
      if (!isOpen()) {
        isStageTransitioning = false;
        return;
      }
      introPhase = 'none';
      currentIndex = 0;
      stagePhase = 'suspense';
      render();
      const shell = overlayEl?.querySelector('.cer-shell');
      if (shell) {
        shell.classList.add('is-shell-fading-in');
        void shell.offsetWidth;
        requestAnimationFrame(() => {
          shell.classList.remove('is-shell-fading-in');
        });
      }
      isStageTransitioning = false;
    }, 520);
  }

  function renderCeremonyIntroOverlay(photoUrls) {
    const yohannIdx = NOMINEES.findIndex((n) => n.key === 'yohann');
    const yohannPhoto = getSafeNomineePhoto(yohannIdx, photoUrls);

    if (introPhase === 'silence') {
      return `
        <div class="cer-intro-stage is-silence">
          ${isDemoMode ? `
            <div class="cer-intro-topbar">
              <span class="cer-bonus-sim-tag">🧪 MODE SIMULATION · INTRO CÉRÉMONIE</span>
              <button type="button" id="btn-cer-close" class="btn-proof-close">✕ Quitter</button>
            </div>
          ` : ''}
        </div>
      `;
    }

    if (introPhase === 'yohann') {
      return `
        <div class="cer-intro-stage is-yohann">
          <div class="cer-yohann-bg-wrap" aria-hidden="true">
            <div class="cer-yohann-aura"></div>
            ${yohannPhoto ? `<img class="cer-yohann-bg-img" src="${yohannPhoto}" alt="Yohann" />` : ''}
            <div class="cer-yohann-vignette"></div>
          </div>

          <div class="cer-intro-topbar">
            ${isDemoMode
              ? '<span class="cer-bonus-sim-tag">🧪 MODE SIMULATION · OUVERTURE PAR LE TENANT DU TITRE</span>'
              : '<span></span>'}
            <div class="cer-intro-top-btns">
              ${isDemoMode ? '<button type="button" id="btn-intro-replay" class="btn-muted-sm">↺ Revoir l’intro</button>' : ''}
              <button type="button" id="btn-cer-music" class="btn-muted-sm">${ceremonyMusicMuted ? '🔇 Musique Off' : '🔊 Musique On'}</button>
              <button type="button" id="btn-cer-close" class="btn-proof-close">✕ Quitter</button>
            </div>
          </div>

          <div class="cer-yohann-foreground">
            <h1 class="cer-yohann-title">YOHANN</h1>
            <p class="cer-yohann-desc">
              Tu as l’honneur d’ouvrir le résultat de la <strong>toute première question</strong>.
            </p>
            <button type="button" id="btn-yohann-start-q1" class="cer-reveal-btn is-finale cer-yohann-cta">
              <span>✨ OUVRIR LA QUESTION 1 / ${totalQuestions} →</span>
            </button>
          </div>
        </div>
      `;
    }

    // Phase 1 : Montage rythmé (0s -> 8.0s) avec défilement des nominés (Lauriane à la place de Maris)
    const laurianeIdx = NOMINEES.findIndex((n) => n.key === 'laurianne');
    const bgSlidesHtml = NOMINEES.map((nom, idx) => {
      const targetIdx = nom.key === 'maris' && laurianeIdx >= 0 ? laurianeIdx : idx;
      const targetNom = NOMINEES[targetIdx] || nom;
      const photo = getSafeNomineePhoto(targetIdx, photoUrls);
      return `
        <div class="cer-intro-bg-slide ${idx === 0 ? 'is-active' : ''}" data-intro-nom="${escapeHtml(targetNom.key)}">
          ${photo ? `<img src="${photo}" alt="${escapeHtml(targetNom.name)}" />` : ''}
        </div>
      `;
    }).join('');

    return `
      <div class="cer-intro-stage is-montage">
        <div class="cer-intro-bg-deck" aria-hidden="true">
          ${bgSlidesHtml}
          <div class="cer-intro-bg-veil"></div>
          <div class="cer-intro-beat-flash"></div>
        </div>

        <div class="cer-intro-topbar">
          ${isDemoMode
            ? '<span class="cer-bonus-sim-tag">🧪 MODE SIMULATION · INTRO CÉRÉMONIE</span>'
            : '<span></span>'}
          <div class="cer-intro-top-btns">
            <button type="button" id="btn-cer-music" class="btn-muted-sm">${ceremonyMusicMuted ? '🔇 Musique Off' : '🔊 Musique On'}</button>
            ${isDemoMode ? '<button type="button" id="btn-intro-skip" class="btn-muted-sm">Passer vers Yohann →</button>' : ''}
            <button type="button" id="btn-cer-close" class="btn-proof-close">✕ Quitter</button>
          </div>
        </div>

        <div class="cer-intro-captions">
          <div class="cer-intro-caption is-active" data-cap="0">
            <p class="cer-intro-kicker">LES GÂTÉS AWARDS · ÉDITION 4</p>
            <h1 class="cer-intro-headline">CETTE ANNÉE…</h1>
          </div>
          <div class="cer-intro-caption" data-cap="1">
            <p class="cer-intro-kicker">10 PRÉTENDANTS · 1 COURONNE</p>
            <h1 class="cer-intro-headline">QUI VA GAGNER<br /><em>LES GÂTÉS AWARDS 2026</em> ?</h1>
          </div>
          <div class="cer-intro-caption" data-cap="2">
            <p class="cer-intro-kicker">LES VOTES SONT SCELLÉS</p>
            <h1 class="cer-intro-headline is-final-hit">RÉPONSE<br /><em>TOUT DE SUITE.</em></h1>
          </div>
        </div>
      </div>
    `;
  }

  function render() {
    const overlay = ensureOverlay();
    const photoUrls = getNomineePhotoUrls ? getNomineePhotoUrls() : [];

    // Écran Intro Cinématique + Apparition Yohann (Simulation uniquement pour l'instant)
    if (introPhase !== 'none') {
      overlay.innerHTML = `
        <canvas id="cer-confetti-canvas" class="cer-confetti-canvas" aria-hidden="true"></canvas>
        ${renderCeremonyIntroOverlay(photoUrls)}
      `;
      confettiCanvas = document.getElementById('cer-confetti-canvas');
      document.getElementById('btn-cer-close')?.addEventListener('click', close);
      document.getElementById('btn-cer-music')?.addEventListener('click', toggleCeremonyMusic);
      document.getElementById('btn-intro-skip')?.addEventListener('click', () => {
        if (isStageTransitioning) return;
        stopIntroTimers();
        if (introAudio) {
          try { introAudio.pause(); introAudio.currentTime = 0; } catch (_) {}
        }
        const introStage = overlayEl?.querySelector('.cer-intro-stage');
        if (introStage) {
          isStageTransitioning = true;
          introStage.classList.add('is-fading-out');
          swapTimer = setTimeout(() => {
            swapTimer = null;
            isStageTransitioning = false;
            if (!isOpen()) return;
            introPhase = 'yohann';
            startResultsBackgroundMusic();
            render();
          }, 380);
        } else {
          introPhase = 'yohann';
          startResultsBackgroundMusic();
          render();
        }
      });
      document.getElementById('btn-intro-replay')?.addEventListener('click', startCeremonyIntroSequence);
      document.getElementById('btn-yohann-start-q1')?.addEventListener('click', finishIntroToQuestion1);
      return;
    }

    const results = cachedResults || recomputeResults();
    const isBonus = isBonusSlide();
    const isFinale = isFinaleSlide();
    const q = !isFinale && !isBonus ? VOTE_QUESTIONS[currentIndex] : null;
    const catResult = !isFinale && !isBonus ? results.categories[currentIndex] : null;
    const qImgUrl = q && probedQuestionImgs.has(q.id) ? probedQuestionImgs.get(q.id) : null;

    let stageBodyHtml = '';
    let finaleNextBtnLabel = '';
    let finaleIsCrowned = false;

    /* ===================== ÉPREUVE BONUS (SIMULATION) ===================== */
    if (isBonus) {
      stageBodyHtml = renderOrientationBonusStage(photoUrls);
    } else if (isFinale) {
      const seq = buildFinaleSequence(results);
      const faceOffStep = seq.elimGroups.length;
      const envelopeSealedStep = faceOffStep + 1;
      const envelopeOpenStep = faceOffStep + 2;
      const crownStep = faceOffStep + 3;

      if (results.totalVoters === 0) {
        stageBodyHtml = `
          <div class="cer-no-votes">
            <p class="cer-no-votes-ico">👑</p>
            <p class="cer-no-votes-title">Aucun vote enregistré pour calculer le Gâté d’Or 2026</p>
            <p class="cer-no-votes-sub">Activez le <strong>Mode Démo (votes simulés)</strong> pour tester la séquence complète du #10 au #1 dès maintenant.</p>
            <button type="button" class="btn-passer-vote" id="btn-cer-enable-demo-inline">
              <span>🎭 Tester en Mode Démo (votes simulés)</span>
            </button>
          </div>
        `;
      } else if (finaleStep < 0) {
        const firstRank = seq.elimGroups[0] ? seq.elimGroups[0].rank : 1;
        finaleNextBtnLabel = seq.elimGroups.length
          ? `✨ Révéler le #${firstRank} →`
          : '👑 Révéler le Gâté d’Or 2026';

        stageBodyHtml = `
          <div class="cer-suspense-stage is-finale">
            <div class="cer-finale-emblem" aria-hidden="true">👑</div>
            <p class="cer-kicker">GRANDE FINALE · ÉDITION 4 · ${totalQuestions} AWARDS DÉCERNÉS</p>
            <h1 class="cer-main-title is-finale">LE GÂTÉ D’OR <em>2026</em></h1>
            <p class="cer-main-desc">
              Révélation progressive du classement général du #10 jusqu’au face-à-face final et au sacre du Grand Gâté d’Or 2026.
            </p>
            <button type="button" id="btn-cer-reveal" class="cer-reveal-btn is-finale">
              <span>${finaleNextBtnLabel}</span>
            </button>
            <p class="cer-kbd-hint">Appuyez sur <kbd>Espace</kbd> ou <kbd>→</kbd> pour révéler chaque rang</p>
          </div>
        `;
      } else if (finaleStep < faceOffStep) {
        // ÉTAPE 1 : Remontée du classement du #10 jusqu'au #3 en 2 temps (Carte Mystère -> Révélation)
        const curGroup = seq.elimGroups[finaleStep];
        const isMystery = finaleSubPhase === 'mystery';
        const revealedElims = seq.elimGroups
          .slice(0, isMystery ? finaleStep : finaleStep + 1)
          .flatMap((g) => g.members)
          .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'fr'));

        const nextGroup = seq.elimGroups[finaleStep + 1];
        if (isMystery) {
          finaleNextBtnLabel = `✨ RÉVÉLER LE #${curGroup.rank}`;
        } else {
          finaleNextBtnLabel = nextGroup
            ? `PASSER AU #${nextGroup.rank} →`
            : '🔥 FACE-À-FACE FINAL (TOP 2) →';
        }

        const headingRank = curGroup.isTiedRank
          ? `RANG #${curGroup.rank} EX ÆQUO`
          : `RANG #${curGroup.rank}`;

        stageBodyHtml = `
          <div class="fin-stage ${isMystery ? 'is-mystery-step' : 'is-revealed-step'}">
            <div class="fin-stage-head">
              <p class="cer-kicker">CLASSEMENT GÉNÉRAL · GÂTÉ D’OR 2026</p>
              <h2 class="fin-stage-title">${headingRank}</h2>
            </div>

            <div class="fin-cards-center ${curGroup.members.length > 1 ? 'is-multi' : ''}">
              ${isMystery
                ? curGroup.members.map(() => renderFinaleMysteryCard(curGroup.rank, curGroup.isTiedRank)).join('')
                : curGroup.members.map((m) => renderFinalePortraitCard(m, photoUrls, { mode: 'elim', hiddenScore: false, animateReveal: true })).join('')}
            </div>

            ${isMystery ? `
              <div class="fin-faceoff-cta">
                <button type="button" id="btn-cer-reveal" class="cer-reveal-btn">
                  <span>✨ RÉVÉLER LE #${curGroup.rank}</span>
                </button>
              </div>
            ` : ''}

            ${renderFinaleRecapStrip(revealedElims, photoUrls, { fullFinal: false })}
          </div>
        `;
      } else if (finaleStep === faceOffStep) {
        // ÉTAPE 2 : Face-à-Face Final des 2 meilleurs (sans scores ni #1/#2)
        const revealedElims = seq.elimGroups
          .flatMap((g) => g.members)
          .sort((a, b) => a.rank - b.rank || a.name.localeCompare(b.name, 'fr'));

        // Ordre alphabétique neutre pour ne pas spoiler qui est #1 avant le clic !
        const mysteryFinalists = [...seq.finalists].sort((a, b) => a.name.localeCompare(b.name, 'fr'));
        finaleNextBtnLabel = '👑 RÉVÉLER LE GÂTÉ D’OR 2026';

        stageBodyHtml = `
          <div class="fin-stage is-faceoff">
            <div class="fin-stage-head">
              <p class="cer-kicker">ULTIME SUSPENSE · PLUS QUE ${mysteryFinalists.length} EN LICE</p>
              <h2 class="fin-stage-title is-hot">🔥 LES 2 GRANDS FINALISTES DU GÂTÉ D’OR 2026</h2>
            </div>

            <div class="fin-faceoff-row">
              ${mysteryFinalists.map((m, i) => `
                ${i > 0 ? '<span class="fin-vs-badge" aria-hidden="true">VS</span>' : ''}
                ${renderFinalePortraitCard(m, photoUrls, { mode: 'finalist', hiddenScore: true })}
              `).join('')}
            </div>

            <div class="fin-faceoff-cta">
              <button type="button" id="btn-cer-reveal" class="cer-reveal-btn is-finale">
                <span>👑 RÉVÉLER LE GÂTÉ D’OR 2026</span>
              </button>
            </div>

            ${renderFinaleRecapStrip(revealedElims, photoUrls, { fullFinal: false })}
          </div>
        `;
      } else if (finaleStep === envelopeSealedStep) {
        // TEMPS 1 : Enveloppe noire mate & cachet de cire doré GÂTÉS 2026 (cliquable)
        finaleNextBtnLabel = '✉️ OUVRIR L’ENVELOPPE';
        stageBodyHtml = renderOscarEnvelopeHtml(false);
      } else if (finaleStep === envelopeOpenStep) {
        // TEMPS 2 : Ouverture du rabat + faisceau doré + carte « LE GÂTÉ D'OR 2026 EST... »
        finaleNextBtnLabel = '👑 DÉVOILER LE VAINQUEUR';
        stageBodyHtml = renderOscarEnvelopeHtml(true);
      } else {
        // TEMPS 3 : LE SACRE FINAL — Vainqueur au centre + Podium Top 3 à droite + frise #4 à #10 en bas
        finaleIsCrowned = true;
        const champions = seq.finalists.filter((f) => f.rank === 1);
        const restStrip = seq.ranked.slice(3);

        stageBodyHtml = `
          <div class="fin-stage is-crowned is-crowned-oscar">
            <div class="fin-oscar-layout">
              <div class="fin-oscar-spacer" aria-hidden="true"></div>

              <div class="fin-oscar-center">
                ${champions.map((c) => {
                  const nomIdx = NOMINEES.findIndex((n) => n.key === c.key);
                  const photo = nomIdx >= 0 && photoUrls ? photoUrls[nomIdx] : null;
                  const trophyTxt = `${c.trophies} trophée${c.trophies > 1 ? 's' : ''}`;
                  return `
                    <article class="fin-hero-winner">
                      <div class="fin-hero-crown" aria-hidden="true">👑</div>
                      <span class="fin-hero-badge">GÂTÉ D’OR 2026</span>
                      <div class="fin-hero-portrait ${photo ? 'has-photo' : ''}">
                        ${photo ? `<img src="${photo}" alt="${escapeHtml(c.name)}" />` : ''}
                        <span class="fin-portrait-mono">${escapeHtml(getInitial(c.name))}</span>
                        <span class="fin-portrait-ring"></span>
                      </div>
                      <h2 class="fin-hero-name">${escapeHtml(c.name)}</h2>
                      <p class="fin-hero-trophies">${trophyTxt}</p>
                      ${c.hasOrientationBonus ? '<span class="fin-bonus-pill is-hero">🧭 dont +1 Course d’orientation</span>' : ''}
                    </article>
                  `;
                }).join('')}
              </div>

              <div class="fin-oscar-right">
                ${renderTop3PodiumPanel(seq.ranked, photoUrls)}
              </div>
            </div>

            ${renderFinaleRecapStrip(restStrip, photoUrls, {
              fullFinal: true,
              customLabel: 'Classement #4 à #10 · Gâtés Awards 2026'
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
        // Affiche 100 % des nominés de la question, y compris ceux à 0 voix (triés décroissant gauche → droite)
        const chartItems = buildCompleteQuestionItems(q, catResult);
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
            ${ceremonyMusicActive ? `
              <button type="button" id="btn-cer-music" class="btn-muted-sm" title="Couper ou réactiver la musique de fond des résultats">
                ${ceremonyMusicMuted ? '🔇 Musique Off' : '🔊 Musique On'}
              </button>
            ` : ''}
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
            ${!isFinale && !isBonus && stagePhase === 'revealed' ? `
              <button type="button" id="btn-cer-replay" class="btn-muted-sm">↺ Rejouer l’animation</button>
            ` : ''}
            <span class="cer-progress-mini">
              ${isFinale
                ? '🏆 FINALE · GÂTÉ D’OR 2026'
                : (isBonus
                  ? '🧭 ÉPREUVE BONUS · COURSE D’ORIENTATION'
                  : `Slide ${currentIndex + 1} / ${totalQuestions}`)}
            </span>
          </div>

          ${isBonus ? (
            bonusPhase === 'buzzer_idle' ? `
              <button type="button" id="btn-cer-footer-action" class="btn-passer-vote cer-next-btn">
                <span>▶ Lancer l’épreuve (Play)</span>
              </button>
            ` : bonusPhase === 'buzzer_ready' ? `
              <button type="button" id="btn-cer-footer-action" class="btn-passer-vote cer-next-btn" ${buzzerPaused ? 'disabled style="opacity:0.45;"' : ''}>
                <span>🔴 Déclencher le Buzzer (Espace)</span>
              </button>
            ` : bonusPhase === 'buzzer_hit' ? `
              <button type="button" id="btn-cer-footer-action" class="btn-passer-vote cer-next-btn">
                <span>🏆 Choisir le duo vainqueur →</span>
              </button>
            ` : bonusPhase === 'awarded' ? `
              <button type="button" id="btn-cer-footer-action" class="btn-passer-vote cer-next-btn">
                <span>🏆 Finale : Le Gâté d’Or →</span>
              </button>
            ` : `
              <button type="button" id="btn-cer-footer-action" class="btn-passer-vote cer-next-btn" ${bonusSelectedKeys.length === 2 ? '' : 'disabled style="opacity:0.45;"'}>
                <span>✨ Valider le duo (${bonusSelectedKeys.length}/2)</span>
              </button>
            `
          ) : isFinale ? (
            finaleIsCrowned ? `
              <button type="button" id="btn-cer-footer-confetti" class="btn-passer-vote cer-next-btn">
                <span>✨ Relancer les confettis</span>
              </button>
            ` : (finaleNextBtnLabel ? `
              <button type="button" id="btn-cer-footer-action" class="btn-passer-vote cer-next-btn">
                <span>${finaleNextBtnLabel}</span>
              </button>
            ` : '<span></span>')
          ) : (stagePhase === 'suspense' ? `
            <button type="button" id="btn-cer-footer-action" class="btn-passer-vote cer-next-btn">
              <span>✨ Révéler les résultats</span>
            </button>
          ` : `
            <button type="button" id="btn-cer-footer-action" class="btn-passer-vote cer-next-btn">
              <span>${currentIndex === totalQuestions - 1
                ? '🏆 Finale : Le Gâté d’Or →'
                : 'Question suivante →'}</span>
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
    const nextQ = !isFinale && !isBonus ? VOTE_QUESTIONS[currentIndex + 1] : null;
    if (nextQ && !probedQuestionImgs.has(nextQ.id)) {
      probeQuestionImage(nextQ.id);
    }

    // Bindings Épreuve Bonus (Play / Pause / Stop / Buzzer + Sélection Duo)
    if (isBonus) {
      document.getElementById('btn-buzzer-play')?.addEventListener('click', startBuzzerSuspensePhase);
      document.getElementById('btn-buzzer-pause')?.addEventListener('click', toggleBuzzerPause);
      document.getElementById('btn-buzzer-stop')?.addEventListener('click', enterBuzzerIdlePhase);
      document.getElementById('btn-live-buzzer')?.addEventListener('click', triggerLiveBuzzerHit);
      document.getElementById('btn-buzzer-reset')?.addEventListener('click', enterBuzzerIdlePhase);
      document.getElementById('btn-buzzer-skip-to-select')?.addEventListener('click', () => {
        stopBuzzerChrono();
        stopBuzzerAudio();
        stopFireworks();
        transitionStageSwap(() => {
          bonusPhase = 'select';
        });
      });
      document.getElementById('btn-buzzer-to-select')?.addEventListener('click', () => {
        stopFireworks();
        transitionStageSwap(() => {
          bonusPhase = 'select';
        });
      });
      overlay.querySelectorAll('.cer-bonus-card[data-bonus-key]').forEach((btn) => {
        btn.addEventListener('click', () => {
          const key = btn.dataset.bonusKey;
          if (!key) return;
          if (bonusSelectedKeys.includes(key)) {
            bonusSelectedKeys = bonusSelectedKeys.filter((k) => k !== key);
          } else if (bonusSelectedKeys.length < 2) {
            bonusSelectedKeys = [...bonusSelectedKeys, key];
          } else {
            if (showToast) showToast('2 gagnants maximum — cliquez sur un participant déjà sélectionné pour changer');
            return;
          }
          if (window.__gatesAudio && window.__gatesAudio.playSelectSfx) {
            window.__gatesAudio.playSelectSfx();
          }
          render();
        });
      });
      document.getElementById('btn-bonus-confirm')?.addEventListener('click', confirmOrientationBonus);
      document.getElementById('btn-bonus-skip')?.addEventListener('click', () => {
        bonusSelectedKeys = [];
        bonusAwardedKeys = [];
        recomputeResults();
        goToSlide(getFinaleIndex());
      });
      document.getElementById('btn-bonus-edit')?.addEventListener('click', () => {
        stopConfetti();
        bonusPhase = 'select';
        render();
      });
      document.getElementById('btn-bonus-to-finale')?.addEventListener('click', () => {
        goToSlide(getFinaleIndex());
      });
    }

    // Bindings
    document.getElementById('btn-cer-close')?.addEventListener('click', close);
    document.getElementById('btn-cer-music')?.addEventListener('click', toggleCeremonyMusic);
    document.getElementById('btn-cer-reveal')?.addEventListener('click', triggerRevealAnimation);
    const finEnvBtn = document.getElementById('btn-fin-envelope');
    if (finEnvBtn) {
      finEnvBtn.addEventListener('click', advanceFinaleStep);
      finEnvBtn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          advanceFinaleStep();
        }
      });
    }
    document.getElementById('btn-cer-prev')?.addEventListener('click', handlePrevAction);
    document.getElementById('btn-cer-footer-action')?.addEventListener('click', handleNextAction);
    document.getElementById('btn-cer-replay')?.addEventListener('click', replayBarsAnimation);
    document.getElementById('btn-cer-footer-confetti')?.addEventListener('click', launchGoldenConfetti);

    const toggleDemo = () => {
      if (isDemoMode && !isAdminAuthenticated()) {
        if (showToast) showToast('🔒 Les vrais résultats sont réservés à l’organisateur.');
        return;
      }
      isDemoMode = !isDemoMode;
      bonusSelectedKeys = [];
      bonusAwardedKeys = [];
      bonusPhase = 'select';
      if (currentIndex > getFinaleIndex()) {
        currentIndex = getFinaleIndex();
      }
      recomputeResults();
      stagePhase = 'suspense';
      finaleStep = -1;
      finaleSubPhase = 'mystery';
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

  function isAdminAuthenticated() {
    try {
      return sessionStorage.getItem('gates_awards_2026_admin_auth_v1') === '1';
    } catch (_) {
      return false;
    }
  }

  async function open({ demo = false, startIndex = 0, startAtFinale = false, startAtBonus = false, startAtBuzzer = false, startWithIntro = false } = {}) {
    const wantsDemo = Boolean(demo);
    // La Cérémonie (réelle comme simulation Démo) est strictement réservée à l'Organisateur connecté (?admin=1)
    if (!isAdminAuthenticated()) {
      if (showToast) showToast('🔒 La Cérémonie officielle est verrouillée jusqu’au jour J.');
      return;
    }
    clearCountdown();
    stopConfetti();
    stopAllCeremonyAudio();
    isDemoMode = wantsDemo;
    introPhase = 'none';
    bonusSelectedKeys = [];
    bonusAwardedKeys = [];
    bonusPhase = 'select';
    const finaleIdx = getFinaleIndex();
    const openBuzzerDemo = Boolean(wantsDemo && startAtBuzzer);
    currentIndex = (startAtBonus || openBuzzerDemo)
      ? BONUS_INDEX
      : (startAtFinale
        ? finaleIdx
        : Math.max(0, Math.min(finaleIdx, startIndex)));
    stagePhase = 'suspense';
    finaleStep = -1;
    finaleSubPhase = 'mystery';

    liveVotes = wantsDemo ? [] : await fetchAllVotes();
    recomputeResults();

    const overlay = ensureOverlay();
    overlay.classList.add('open');
    overlay.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');

    // Mode Test Buzzer Live (démarre en veille avec bouton ▶ Play)
    if (openBuzzerDemo) {
      enterBuzzerIdlePhase();
      return;
    }

    // Intro cinématique + Apparition Yohann (active en Mode Direct comme en Simulation)
    if (startWithIntro) {
      startCeremonyIntroSequence();
      return;
    }
    render();
  }

  function close() {
    clearCountdown();
    stopConfetti();
    stopAllCeremonyAudio();
    introPhase = 'none';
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
      // En veille (avant Play), on bloque Espace pour éviter tout déclenchement accidentel pendant l'explication des règles !
      if (isBonusSlide() && bonusPhase === 'buzzer_idle' && (e.key === ' ' || e.code === 'Space')) {
        e.preventDefault();
        return;
      }
      // Priorité absolue à la barre ESPACE pendant la course (même si un bouton/select avait le focus)
      if (isBonusSlide() && bonusPhase === 'buzzer_ready' && !buzzerPaused && (e.key === ' ' || e.code === 'Space')) {
        e.preventDefault();
        e.stopImmediatePropagation();
        triggerLiveBuzzerHit();
        return;
      }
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

    // Accès direct via ?ceremonie=1 ou ?ceremonie=demo strictement réservé à l'Admin connecté
    try {
      const params = new URLSearchParams(window.location.search);
      const cerParam = params.get('ceremonie');
      if (cerParam === 'demo' || cerParam === '1' || cerParam === 'true') {
        if (isAdminAuthenticated()) {
          setTimeout(() => open({ demo: cerParam === 'demo' }), 350);
        } else {
          if (showToast) showToast('🔒 La Cérémonie est verrouillée jusqu’au jour J.');
        }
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
