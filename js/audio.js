/* =========================================================================
   CONTRÔLEUR AUDIO & SFX — LES GÂTÉS AWARDS 2026
   • Musique 1 : ./assets/audio/cinema.mp3 (Mode Cinéma 0:10 -> 0:55, vol 1.0)
   • Musique 2 : ./assets/audio/menu.mp3 (Boucle Menu, vol 0.60, crossfade 1.5s)
   • Auto-ducking doux (vol 0.05) quand Mateo 2023 ou Yohann 2025 parle
   • Coupure propre (fade-out 0.8s + pause + reset) dès le passage au vote
   • Bruitages UI (Web Audio API) : survol/sélection cartes, validation, scellement
   • Bouton flottant discret 🔊 / 🔇 + pause automatique onglet arrière-plan
   ========================================================================= */

const CINEMA_TRACK_URL = './assets/audio/cinema.mp3';
const MENU_TRACK_URL = './assets/audio/menu.mp3';

const CINEMA_TARGET_VOL = 1.0;
const MENU_TARGET_VOL = 0.60;
const DUCKED_VOL = 0.05;

export function createAudioEngine({ btnAudio, audioLabel, showToast } = {}) {
  let ctx = null;
  let muted = false;
  let audioUnlocked = false;
  let currentTrack = 'none'; // 'none' | 'cinema' | 'menu'
  let ducked = false;
  let wasPlayingBeforeHide = false;
  let fadeRaf = null;
  let duckRaf = null;
  let lastHoverAt = 0;

  // Pistes HTML5 Audio préchargées proprement
  const cinemaAudio = new Audio(CINEMA_TRACK_URL);
  cinemaAudio.preload = 'auto';
  cinemaAudio.loop = false;
  cinemaAudio.volume = 0;

  const menuAudio = new Audio(MENU_TRACK_URL);
  menuAudio.preload = 'auto';
  menuAudio.loop = true;
  menuAudio.volume = 0;

  let floatingBtn = null;

  function getTargetVolFor(track) {
    if (muted) return 0;
    if (ducked) return DUCKED_VOL;
    if (track === 'cinema') return CINEMA_TARGET_VOL;
    if (track === 'menu') return MENU_TARGET_VOL;
    return 0;
  }

  function ensureAudioContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        ctx = new AudioCtx();
      }
    }
    if (ctx && ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    return ctx;
  }

  function cancelFade() {
    if (fadeRaf) {
      cancelAnimationFrame(fadeRaf);
      fadeRaf = null;
    }
  }

  function cancelDuck() {
    if (duckRaf) {
      cancelAnimationFrame(duckRaf);
      duckRaf = null;
    }
  }

  function updateUI(viewportWidth = window.innerWidth) {
    const isAudible = !muted && (audioUnlocked || currentTrack !== 'none');

    if (audioLabel) {
      if (viewportWidth <= 480) {
        audioLabel.textContent = muted ? 'Son Off' : (isAudible ? 'Son On' : 'Son');
      } else {
        audioLabel.textContent = muted ? 'Son : Off' : (isAudible ? 'Son : On' : 'Son : Prêt');
      }
    }

    if (btnAudio) {
      btnAudio.classList.toggle('is-active', !muted && isAudible);
      btnAudio.setAttribute('aria-pressed', String(!muted));
    }

    if (floatingBtn) {
      floatingBtn.classList.toggle('is-muted', muted);
      floatingBtn.classList.toggle('is-active', !muted && isAudible);
      floatingBtn.setAttribute('aria-pressed', String(!muted));
      floatingBtn.setAttribute('aria-label', muted ? 'Réactiver le son' : 'Couper le son');
      floatingBtn.title = muted ? 'Réactiver le son' : 'Couper le son';
      const ico = floatingBtn.querySelector('.floating-audio-ico');
      if (ico) ico.textContent = muted ? '🔇' : '🔊';
    }
  }

  function ensureFloatingButton() {
    if (floatingBtn) return floatingBtn;
    const existing = document.getElementById('btn-floating-audio');
    if (existing) {
      floatingBtn = existing;
    } else {
      floatingBtn = document.createElement('button');
      floatingBtn.type = 'button';
      floatingBtn.id = 'btn-floating-audio';
      floatingBtn.className = 'floating-audio-btn';
      floatingBtn.innerHTML = '<span class="floating-audio-ico" aria-hidden="true">🔊</span>';
      document.body.appendChild(floatingBtn);
    }
    floatingBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      toggle();
    });
    updateUI();
    return floatingBtn;
  }

  /* --- Auto-ducking doux pour les vidéos d'archives (Mateo 2023 & Yohann 2025) --- */

  function setDucked(shouldDuck) {
    const next = Boolean(shouldDuck);
    if (next === ducked) return;
    ducked = next;

    if (muted || currentTrack === 'none' || fadeRaf) return;
    const activeEl = currentTrack === 'cinema' ? cinemaAudio : menuAudio;
    if (!activeEl || activeEl.paused) return;

    cancelDuck();
    const fromVol = activeEl.volume;
    const toVol = getTargetVolFor(currentTrack);
    const startTs = performance.now();
    const duration = next ? 420 : 680;

    const step = (now) => {
      if (muted || fadeRaf || currentTrack === 'none') {
        duckRaf = null;
        return;
      }
      const t = Math.min(1, (now - startTs) / duration);
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * t);
      activeEl.volume = Math.max(0, Math.min(1, fromVol + (toVol - fromVol) * ease));
      if (t < 1) {
        duckRaf = requestAnimationFrame(step);
      } else {
        duckRaf = null;
        activeEl.volume = toVol;
      }
    };
    duckRaf = requestAnimationFrame(step);
  }

  /* --- Gestion des musiques (Cinéma + Crossfade Menu + Stop sur Vote) --- */

  function startCinemaMusic() {
    audioUnlocked = true;
    ensureAudioContext();
    cancelFade();
    cancelDuck();
    currentTrack = 'cinema';

    try {
      menuAudio.pause();
      menuAudio.volume = 0;
    } catch (_) {}

    if (muted) {
      updateUI();
      return;
    }

    try {
      cinemaAudio.currentTime = 0;
      cinemaAudio.volume = 0.01;
      const playPromise = cinemaAudio.play();
      if (playPromise && playPromise.catch) {
        playPromise.catch(() => {});
      }
    } catch (_) {}

    const startTs = performance.now();
    const fadeInMs = 550;
    const step = (now) => {
      if (muted || currentTrack !== 'cinema') return;
      const target = getTargetVolFor('cinema');
      const t = Math.min(1, (now - startTs) / fadeInMs);
      cinemaAudio.volume = Math.min(1, t * target);
      if (t < 1) {
        fadeRaf = requestAnimationFrame(step);
      } else {
        fadeRaf = null;
        cinemaAudio.volume = getTargetVolFor('cinema');
      }
    };
    fadeRaf = requestAnimationFrame(step);
    updateUI();
  }

  function transitionToMenuMusic(crossfadeMs = 1500) {
    audioUnlocked = true;
    ensureAudioContext();
    cancelFade();
    cancelDuck();

    const wasCinemaPlaying = !cinemaAudio.paused && cinemaAudio.volume > 0.005;
    currentTrack = 'menu';

    if (muted) {
      try {
        cinemaAudio.pause();
        cinemaAudio.volume = 0;
      } catch (_) {}
      updateUI();
      return;
    }

    try {
      menuAudio.loop = true;
      if (menuAudio.paused) {
        menuAudio.volume = 0.001;
        const p = menuAudio.play();
        if (p && p.catch) p.catch(() => {});
      }
    } catch (_) {}

    const startCinemaVol = wasCinemaPlaying ? cinemaAudio.volume : 0;
    const startMenuVol = menuAudio.volume;
    const startTs = performance.now();
    const duration = Math.max(250, crossfadeMs);

    const step = (now) => {
      if (muted || currentTrack !== 'menu') return;
      const t = Math.min(1, (now - startTs) / duration);
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * t);
      const targetMenu = getTargetVolFor('menu');

      if (wasCinemaPlaying) {
        cinemaAudio.volume = Math.max(0, startCinemaVol * (1 - ease));
      }
      menuAudio.volume = Math.min(1, startMenuVol + (targetMenu - startMenuVol) * ease);

      if (t < 1) {
        fadeRaf = requestAnimationFrame(step);
      } else {
        fadeRaf = null;
        try {
          cinemaAudio.pause();
          cinemaAudio.currentTime = 0;
          cinemaAudio.volume = 0;
        } catch (_) {}
        menuAudio.volume = getTargetVolFor('menu');
      }
    };

    fadeRaf = requestAnimationFrame(step);
    updateUI();
  }

  function ensureMenuMusic() {
    if (currentTrack === 'menu' && !menuAudio.paused) {
      if (!muted) menuAudio.volume = getTargetVolFor('menu');
      updateUI();
      return;
    }
    transitionToMenuMusic(900);
  }

  /**
   * Arrête proprement la musique de fond (fade-out 0.8s puis pause + remise à zéro)
   * utilisé notamment dès l'entrée dans le questionnaire de vote.
   */
  function stopMenuMusic(fadeOutMs = 800) {
    cancelFade();
    cancelDuck();
    currentTrack = 'none';

    const startMenuVol = menuAudio.paused ? 0 : menuAudio.volume;
    const startCinemaVol = cinemaAudio.paused ? 0 : cinemaAudio.volume;

    if (startMenuVol <= 0.002 && startCinemaVol <= 0.002) {
      try {
        menuAudio.pause();
        menuAudio.currentTime = 0;
        menuAudio.volume = 0;
        cinemaAudio.pause();
        cinemaAudio.currentTime = 0;
        cinemaAudio.volume = 0;
      } catch (_) {}
      updateUI();
      return;
    }

    const startTs = performance.now();
    const duration = Math.max(150, fadeOutMs);

    const step = (now) => {
      if (currentTrack !== 'none') {
        fadeRaf = null;
        return;
      }
      const t = Math.min(1, (now - startTs) / duration);
      const ease = 1 - (0.5 - 0.5 * Math.cos(Math.PI * t));
      if (startMenuVol > 0) menuAudio.volume = Math.max(0, startMenuVol * ease);
      if (startCinemaVol > 0) cinemaAudio.volume = Math.max(0, startCinemaVol * ease);

      if (t < 1) {
        fadeRaf = requestAnimationFrame(step);
      } else {
        fadeRaf = null;
        try {
          menuAudio.pause();
          menuAudio.currentTime = 0;
          menuAudio.volume = 0;
          cinemaAudio.pause();
          cinemaAudio.currentTime = 0;
          cinemaAudio.volume = 0;
        } catch (_) {}
        updateUI();
      }
    };

    fadeRaf = requestAnimationFrame(step);
  }

  function pauseAllMusic() {
    cancelFade();
    cancelDuck();
    try { cinemaAudio.pause(); } catch (_) {}
    try { menuAudio.pause(); } catch (_) {}
  }

  function resumeCurrentTrack() {
    if (muted || !audioUnlocked) return;
    if (currentTrack === 'cinema') {
      cinemaAudio.volume = getTargetVolFor('cinema');
      cinemaAudio.play().catch(() => {});
    } else if (currentTrack === 'menu') {
      menuAudio.loop = true;
      menuAudio.volume = getTargetVolFor('menu');
      menuAudio.play().catch(() => {});
    }
  }

  // Si la piste cinéma arrive naturellement à sa fin (45s), enchaîne sur menu.mp3 en fondu
  cinemaAudio.addEventListener('ended', () => {
    if (currentTrack === 'cinema') {
      transitionToMenuMusic(1200);
    }
  });

  // Pause propre quand l'onglet passe en arrière-plan
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      wasPlayingBeforeHide = !muted && (!cinemaAudio.paused || !menuAudio.paused);
      if (wasPlayingBeforeHide) {
        pauseAllMusic();
      }
    } else if (wasPlayingBeforeHide && !muted) {
      wasPlayingBeforeHide = false;
      resumeCurrentTrack();
    }
  });

  function toggle() {
    audioUnlocked = true;
    ensureAudioContext();
    muted = !muted;

    if (muted) {
      pauseAllMusic();
      if (showToast) showToast('🔇 Son coupé');
    } else {
      resumeCurrentTrack();
      playSelectSfx();
      if (showToast) showToast('🔊 Son activé');
    }
    window.dispatchEvent(new CustomEvent('gates-audio-mute-change', { detail: { muted } }));
    updateUI();
  }

  /* --- Bruitages UI (SFX) Web Audio API — Enveloppes douces sans grésillement --- */

  function canPlaySfx() {
    if (muted) return false;
    const ac = ensureAudioContext();
    return Boolean(ac && ac.state === 'running');
  }

  function playHoverSfx() {
    const nowMs = performance.now();
    if (nowMs - lastHoverAt < 75) return;
    lastHoverAt = nowMs;
    if (!canPlaySfx()) return;

    const ac = ctx;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    const filter = ac.createBiquadFilter();

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2800, now);

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(1520, now + 0.042);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.022, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(filter);
    filter.connect(gain);
    gain.connect(ac.destination);

    osc.start(now);
    osc.stop(now + 0.065);
  }

  function playSelectSfx() {
    audioUnlocked = true;
    if (muted) return;
    const ac = ensureAudioContext();
    if (!ac) return;
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }

    const now = ac.currentTime;
    const notes = [783.99, 1174.66]; // Sol5 -> Ré6 (carillon doré cristallin)
    notes.forEach((freq, i) => {
      const t0 = now + i * 0.032;
      const osc = ac.createOscillator();
      const gain = ac.createGain();

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(i === 0 ? 0.052 : 0.036, t0 + 0.012);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.21);

      osc.connect(gain);
      gain.connect(ac.destination);

      osc.start(t0);
      osc.stop(t0 + 0.23);
    });
  }

  function playConfirmSfx() {
    audioUnlocked = true;
    if (muted) return;
    const ac = ensureAudioContext();
    if (!ac) return;
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }

    const now = ac.currentTime;
    const notes = [587.33, 880.0, 1174.66];
    notes.forEach((freq, i) => {
      const t0 = now + i * 0.045;
      const osc = ac.createOscillator();
      const gain = ac.createGain();

      osc.type = i === 2 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, t0);

      gain.gain.setValueAtTime(0.0001, t0);
      gain.gain.linearRampToValueAtTime(i === 2 ? 0.042 : 0.058, t0 + 0.014);
      gain.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.26);

      osc.connect(gain);
      gain.connect(ac.destination);

      osc.start(t0);
      osc.stop(t0 + 0.28);
    });
  }

  function playSealSfx() {
    audioUnlocked = true;
    if (muted) return;
    const ac = ensureAudioContext();
    if (!ac) return;
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }

    const now = ac.currentTime;

    const thump = ac.createOscillator();
    const thumpGain = ac.createGain();
    thump.type = 'sine';
    thump.frequency.setValueAtTime(118, now);
    thump.frequency.exponentialRampToValueAtTime(42, now + 0.34);
    thumpGain.gain.setValueAtTime(0.0001, now);
    thumpGain.gain.linearRampToValueAtTime(0.22, now + 0.016);
    thumpGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.45);
    thump.connect(thumpGain);
    thumpGain.connect(ac.destination);
    thump.start(now);
    thump.stop(now + 0.48);

    const partials = [
      { freq: 523.25, gain: 0.075, dur: 1.35 },
      { freq: 783.99, gain: 0.052, dur: 1.15 },
      { freq: 1046.5, gain: 0.044, dur: 1.0 },
      { freq: 1318.51, gain: 0.026, dur: 0.85 }
    ];
    partials.forEach((p, idx) => {
      const t0 = now + 0.03 + idx * 0.02;
      const osc = ac.createOscillator();
      const g = ac.createGain();
      osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(p.freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(p.gain, t0 + 0.018);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + p.dur);
      osc.connect(g);
      g.connect(ac.destination);
      osc.start(t0);
      osc.stop(t0 + p.dur + 0.05);
    });
  }

  function playChapterSwell(pitchMult = 1) {
    if (!canPlaySfx()) return;
    const ac = ctx;
    const now = ac.currentTime;
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(180 * pitchMult, now);
    osc.frequency.exponentialRampToValueAtTime(240 * pitchMult, now + 0.35);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.028, now + 0.06);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.55);
    osc.connect(gain);
    gain.connect(ac.destination);
    osc.start(now);
    osc.stop(now + 0.6);
  }

  function playBoomBassDrop() {
    if (!canPlaySfx()) return;
    const ac = ctx;
    const now = ac.currentTime;
    const sub = ac.createOscillator();
    const subGain = ac.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(112, now);
    sub.frequency.exponentialRampToValueAtTime(36, now + 0.9);
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.18, now + 0.025);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.15);
    sub.connect(subGain);
    subGain.connect(ac.destination);
    sub.start(now);
    sub.stop(now + 1.2);
  }

  function setFilterCutoff() {}

  if (btnAudio) {
    btnAudio.addEventListener('click', toggle);
  }
  ensureFloatingButton();

  return {
    toggle,
    startCinemaMusic,
    transitionToMenuMusic,
    ensureMenuMusic,
    stopMenuMusic,
    setDucked,
    pauseAllMusic,
    playHoverSfx,
    playSelectSfx,
    playConfirmSfx,
    playSealSfx,
    playChapterSwell,
    playBoomBassDrop,
    setFilterCutoff,
    updateLabel: updateUI,
    isEnabled: () => !muted,
    isMuted: () => muted,
    getCurrentTrack: () => currentTrack,
    isDucked: () => ducked
  };
}
