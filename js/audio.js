/* =========================================================================
   CONTRÔLEUR AUDIO & SFX — LES GÂTÉS AWARDS 2026
   • Musique 1 : ./assets/audio/cinema.mp3 (Mode Cinéma 0:10 -> 0:55)
   • Musique 2 : ./assets/audio/menu.mp3 (Boucle douce Menu & Votes, crossfade 1.5s)
   • Bruitages UI (Web Audio API) : survol/sélection, validation, scellement
   • Bouton flottant discret 🔊 / 🔇 + pause automatique onglet arrière-plan
   ========================================================================= */

const CINEMA_TRACK_URL = './assets/audio/cinema.mp3';
const MENU_TRACK_URL = './assets/audio/menu.mp3';

const CINEMA_TARGET_VOL = 0.72;
const MENU_TARGET_VOL = 0.35;

export function createAudioEngine({ btnAudio, audioLabel, showToast } = {}) {
  let ctx = null;
  let muted = false;
  let audioUnlocked = false;
  let currentTrack = 'none'; // 'none' | 'cinema' | 'menu'
  let wasPlayingBeforeHide = false;
  let fadeRaf = null;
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

  /* --- Gestion des musiques (Cinéma + Crossfade vers Menu en boucle) --- */

  function startCinemaMusic() {
    audioUnlocked = true;
    ensureAudioContext();
    cancelFade();
    currentTrack = 'cinema';

    // Stoppe proprement la musique menu si elle tournait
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

    // Doux fondu d'entrée 0.6s vers le volume cible
    const startTs = performance.now();
    const fadeInMs = 600;
    const step = (now) => {
      if (muted || currentTrack !== 'cinema') return;
      const t = Math.min(1, (now - startTs) / fadeInMs);
      cinemaAudio.volume = Math.min(1, t * CINEMA_TARGET_VOL);
      if (t < 1) {
        fadeRaf = requestAnimationFrame(step);
      } else {
        fadeRaf = null;
      }
    };
    fadeRaf = requestAnimationFrame(step);
    updateUI();
  }

  function transitionToMenuMusic(crossfadeMs = 1500) {
    audioUnlocked = true;
    ensureAudioContext();
    cancelFade();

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

    // Démarre menu.mp3 en boucle si pas déjà lancé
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
      // Courbe douce equal-power / sinusoïdale
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * t);

      if (wasCinemaPlaying) {
        cinemaAudio.volume = Math.max(0, startCinemaVol * (1 - ease));
      }
      menuAudio.volume = Math.min(1, startMenuVol + (MENU_TARGET_VOL - startMenuVol) * ease);

      if (t < 1) {
        fadeRaf = requestAnimationFrame(step);
      } else {
        fadeRaf = null;
        try {
          cinemaAudio.pause();
          cinemaAudio.currentTime = 0;
          cinemaAudio.volume = 0;
        } catch (_) {}
        menuAudio.volume = MENU_TARGET_VOL;
      }
    };

    fadeRaf = requestAnimationFrame(step);
    updateUI();
  }

  function ensureMenuMusic() {
    if (currentTrack === 'menu' && !menuAudio.paused) {
      if (!muted) menuAudio.volume = MENU_TARGET_VOL;
      updateUI();
      return;
    }
    transitionToMenuMusic(900);
  }

  function pauseAllMusic() {
    cancelFade();
    try { cinemaAudio.pause(); } catch (_) {}
    try { menuAudio.pause(); } catch (_) {}
  }

  function resumeCurrentTrack() {
    if (muted || !audioUnlocked) return;
    if (currentTrack === 'cinema') {
      cinemaAudio.volume = CINEMA_TARGET_VOL;
      cinemaAudio.play().catch(() => {});
    } else if (currentTrack === 'menu') {
      menuAudio.loop = true;
      menuAudio.volume = MENU_TARGET_VOL;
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
      if (currentTrack === 'none') {
        currentTrack = 'menu';
      }
      resumeCurrentTrack();
      playSelectSfx();
      if (showToast) showToast('🔊 Son activé');
    }
    updateUI();
  }

  /* --- Bruitages UI (SFX) Web Audio API — Enveloppes douces sans grésillement --- */

  function canPlaySfx() {
    if (muted) return false;
    const ac = ensureAudioContext();
    return Boolean(ac && ac.state === 'running');
  }

  /**
   * 1. Survol discret : tick cristallin ultra-léger
   */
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

  /**
   * 2. Sélection d'une carte / d'un membre : carillon doré cristallin doux
   */
  function playSelectSfx() {
    audioUnlocked = true;
    if (muted) return;
    const ac = ensureAudioContext();
    if (!ac) return;
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }

    const now = ac.currentTime;
    const notes = [783.99, 1174.66]; // Sol5 -> Ré6 (quinte lumineuse)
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

  /**
   * 3. Validation d'un vote / passage à la question suivante : confirmation nette et valorisante
   */
  function playConfirmSfx() {
    audioUnlocked = true;
    if (muted) return;
    const ac = ensureAudioContext();
    if (!ac) return;
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }

    const now = ac.currentTime;
    const notes = [587.33, 880.0, 1174.66]; // Ré5 -> La5 -> Ré6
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

  /**
   * 4. Scellement final du bulletin : impact solennel tampon + cloche dorée résonante
   */
  function playSealSfx() {
    audioUnlocked = true;
    if (muted) return;
    const ac = ensureAudioContext();
    if (!ac) return;
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }

    const now = ac.currentTime;

    // Impact grave feutré (tampon de cire)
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

    // Cloche dorée harmonique solennelle (Do5, Sol5, Do6, Mi6)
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

  /* --- Compatibilité douce avec les événements de timeline.js --- */

  function playChapterSwell(pitchMult = 1) {
    if (!canPlaySfx()) return;
    // Très subtil quand la musique Cinéma tourne déjà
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

  function setFilterCutoff() {
    // No-op conservé pour compatibilité API timeline.js
  }

  if (btnAudio) {
    btnAudio.addEventListener('click', toggle);
  }
  ensureFloatingButton();

  return {
    toggle,
    startCinemaMusic,
    transitionToMenuMusic,
    ensureMenuMusic,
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
    isMuted: () => muted
  };
}
