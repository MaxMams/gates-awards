/* =========================================================================
   CONTRÔLEUR AUDIO & SFX — MACHINE À ÉTATS STRICTE ('CINEMA' | 'MENU' | 'VOTE')
   Gâtés Awards 2026 :
   • Aucun drone synthétique ni filtre passe-bas sur les musiques
   • Sortie HD immédiate (volume = 1.0, muted = false, playbackRate = 1.0)
   • Impact Boom Cinématique (Web Audio API) à la transition Cinématique -> Menu
   • Auto-ducking fluide (0.05) pour Mateo 2023 & Yohann 2025
   • Bruitages UI (survol, sélection cartes, validation, scellement)
   • Bouton flottant 🔊 / 🔇 + pause automatique onglet arrière-plan
   ========================================================================= */

const CINEMA_TRACK_URL = './assets/audio/cinema.mp3';
const MENU_TRACK_URL = './assets/audio/menu.mp3';

const CINEMA_TARGET_VOL = 1.0;
const MENU_TARGET_VOL = 0.60;
const DUCKED_VOL = 0.05;

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);

export function createAudioEngine({ btnAudio, audioLabel, showToast } = {}) {
  let ctx = null;
  let muted = false;
  let audioUnlocked = false;
  let activeScene = null; // null | 'CINEMA' | 'MENU' | 'VOTE'
  let ducked = false;
  let wasPlayingBeforeHide = false;
  let cinemaFadeRaf = null;
  let menuFadeRaf = null;
  let lastHoverAt = 0;

  // Deux pistes HTML5 Audio dédiées, sans aucun BiquadFilter ni traitement dégradant
  const cinemaAudio = new Audio(CINEMA_TRACK_URL);
  cinemaAudio.preload = 'auto';
  cinemaAudio.loop = false;
  cinemaAudio.playbackRate = 1.0;
  cinemaAudio.muted = false;
  cinemaAudio.volume = CINEMA_TARGET_VOL;

  const menuAudio = new Audio(MENU_TRACK_URL);
  menuAudio.preload = 'auto';
  menuAudio.loop = true;
  menuAudio.playbackRate = 1.0;
  menuAudio.muted = false;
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

  function getTargetVol(track) {
    if (muted) return 0;
    if (ducked) return DUCKED_VOL;
    return track === 'CINEMA' ? CINEMA_TARGET_VOL : MENU_TARGET_VOL;
  }

  function cancelCinemaFade() {
    if (cinemaFadeRaf) {
      cancelAnimationFrame(cinemaFadeRaf);
      cinemaFadeRaf = null;
    }
  }

  function cancelMenuFade() {
    if (menuFadeRaf) {
      cancelAnimationFrame(menuFadeRaf);
      menuFadeRaf = null;
    }
  }

  /**
   * Rampe de volume sûre (t et volume strictement bornés dans [0, 1])
   */
  function animateVolume(audioEl, fromVol, toVol, durationMs, which, onDone) {
    const startVol = clamp01(fromVol);
    const endVol = clamp01(toVol);
    const dur = Math.max(80, durationMs);
    const startTs = performance.now();

    if (which === 'cinema') cancelCinemaFade();
    else cancelMenuFade();

    const step = (now) => {
      const t = clamp01((now - startTs) / dur);
      const ease = 0.5 - 0.5 * Math.cos(Math.PI * t);
      audioEl.volume = clamp01(startVol + (endVol - startVol) * ease);

      if (t < 1) {
        const id = requestAnimationFrame(step);
        if (which === 'cinema') cinemaFadeRaf = id;
        else menuFadeRaf = id;
      } else {
        if (which === 'cinema') cinemaFadeRaf = null;
        else menuFadeRaf = null;
        audioEl.volume = endVol;
        if (onDone) onDone();
      }
    };

    const id = requestAnimationFrame(step);
    if (which === 'cinema') cinemaFadeRaf = id;
    else menuFadeRaf = id;
  }

  function updateUI(viewportWidth = window.innerWidth) {
    const isAudible = !muted && (audioUnlocked || activeScene !== null);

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

  /* =========================================================================
     MACHINE À ÉTATS STRICTE : setAudioScene('CINEMA' | 'MENU' | 'VOTE')
     ========================================================================= */

  function setAudioScene(scene, options = {}) {
    const targetScene = String(scene || '').toUpperCase();
    if (!['CINEMA', 'MENU', 'VOTE'].includes(targetScene)) return;

    const forceRestart = Boolean(options && options.restart);
    const prevScene = activeScene;

    // Évite de relancer inutilement si déjà exactement sur la bonne scène en cours de lecture
    if (prevScene === targetScene && !forceRestart) {
      if (targetScene === 'CINEMA' && !muted && cinemaAudio.paused && audioUnlocked) {
        cinemaAudio.muted = false;
        cinemaAudio.playbackRate = 1.0;
        cinemaAudio.volume = getTargetVol('CINEMA');
        cinemaAudio.play().catch(() => {});
      } else if (targetScene === 'MENU' && !muted && menuAudio.paused && audioUnlocked) {
        menuAudio.loop = true;
        menuAudio.muted = false;
        menuAudio.playbackRate = 1.0;
        menuAudio.volume = getTargetVol('MENU');
        menuAudio.play().catch(() => {});
      }
      return;
    }

    audioUnlocked = true;
    ensureAudioContext();
    activeScene = targetScene;

    /* --- ÉTAT 1 : 'CINEMA' --- */
    if (targetScene === 'CINEMA') {
      // Arrête immédiatement menu.mp3
      cancelMenuFade();
      try {
        menuAudio.pause();
        menuAudio.currentTime = 0;
        menuAudio.volume = 0;
      } catch (_) {}

      cancelCinemaFade();
      cinemaAudio.muted = false;
      cinemaAudio.playbackRate = 1.0;
      cinemaAudio.loop = false;

      if (muted) {
        try { cinemaAudio.pause(); } catch (_) {}
        cinemaAudio.volume = 0;
        updateUI();
        return;
      }

      // Démarre cinema.mp3 en qualité HD immédiate à plein volume (1.0) — aucun filtre ni rampe cassée
      try {
        cinemaAudio.currentTime = 0;
      } catch (_) {}
      cinemaAudio.volume = getTargetVol('CINEMA');
      const p = cinemaAudio.play();
      if (p && p.catch) p.catch(() => {});

      updateUI();
      return;
    }

    /* --- ÉTAT 2 : 'MENU' --- */
    if (targetScene === 'MENU') {
      // Arrête proprement cinema.mp3 (fade-out rapide 0.4s puis pause & reset)
      if (!cinemaAudio.paused && cinemaAudio.volume > 0.005) {
        animateVolume(cinemaAudio, cinemaAudio.volume, 0, 400, 'cinema', () => {
          if (activeScene !== 'CINEMA') {
            try {
              cinemaAudio.pause();
              cinemaAudio.currentTime = 0;
              cinemaAudio.volume = 0;
            } catch (_) {}
          }
        });
      } else {
        cancelCinemaFade();
        try {
          cinemaAudio.pause();
          cinemaAudio.currentTime = 0;
          cinemaAudio.volume = 0;
        } catch (_) {}
      }

      if (muted) {
        try { menuAudio.pause(); } catch (_) {}
        menuAudio.volume = 0;
        updateUI();
        return;
      }

      // Relance menu.mp3 en boucle infinie avec fade-in doux 0.8s (même s'il avait été coupé pendant le vote)
      menuAudio.loop = true;
      menuAudio.muted = false;
      menuAudio.playbackRate = 1.0;

      const wasPaused = menuAudio.paused;
      if (wasPaused) {
        menuAudio.volume = 0;
        const p = menuAudio.play();
        if (p && p.catch) p.catch(() => {});
      }

      const targetVol = getTargetVol('MENU');
      animateVolume(menuAudio, wasPaused ? 0 : menuAudio.volume, targetVol, 800, 'menu');
      updateUI();
      return;
    }

    /* --- ÉTAT 3 : 'VOTE' --- */
    if (targetScene === 'VOTE') {
      // Coupe cinema.mp3 et menu.mp3 proprement (fade-out 0.6s puis pause) tout en gardant les SFX UI actifs
      if (!cinemaAudio.paused && cinemaAudio.volume > 0.005) {
        animateVolume(cinemaAudio, cinemaAudio.volume, 0, 600, 'cinema', () => {
          if (activeScene === 'VOTE') {
            try {
              cinemaAudio.pause();
              cinemaAudio.currentTime = 0;
              cinemaAudio.volume = 0;
            } catch (_) {}
          }
        });
      } else {
        cancelCinemaFade();
        try {
          cinemaAudio.pause();
          cinemaAudio.currentTime = 0;
          cinemaAudio.volume = 0;
        } catch (_) {}
      }

      if (!menuAudio.paused && menuAudio.volume > 0.005) {
        animateVolume(menuAudio, menuAudio.volume, 0, 600, 'menu', () => {
          if (activeScene === 'VOTE') {
            try {
              menuAudio.pause();
              menuAudio.currentTime = 0;
              menuAudio.volume = 0;
            } catch (_) {}
          }
        });
      } else {
        cancelMenuFade();
        try {
          menuAudio.pause();
          menuAudio.currentTime = 0;
          menuAudio.volume = 0;
        } catch (_) {}
      }

      updateUI();
    }
  }

  /* --- Auto-ducking doux pour les vidéos d'archives (Mateo 2023 & Yohann 2025) --- */

  function setDucked(shouldDuck) {
    const next = Boolean(shouldDuck);
    if (next === ducked) return;
    ducked = next;

    if (muted || activeScene === 'VOTE' || activeScene === null) return;

    if (activeScene === 'CINEMA' && !cinemaAudio.paused) {
      animateVolume(cinemaAudio, cinemaAudio.volume, getTargetVol('CINEMA'), next ? 360 : 620, 'cinema');
    } else if (activeScene === 'MENU' && !menuAudio.paused) {
      animateVolume(menuAudio, menuAudio.volume, getTargetVol('MENU'), next ? 360 : 620, 'menu');
    }
  }

  /* --- Fin naturelle de cinema.mp3 & Gestion onglet arrière-plan --- */

  cinemaAudio.addEventListener('ended', () => {
    if (activeScene === 'CINEMA') {
      setAudioScene('MENU');
    }
  });

  function pauseAllMusic() {
    cancelCinemaFade();
    cancelMenuFade();
    try { cinemaAudio.pause(); } catch (_) {}
    try { menuAudio.pause(); } catch (_) {}
  }

  function resumeCurrentScene() {
    if (muted || !audioUnlocked) return;
    if (activeScene === 'CINEMA') {
      cinemaAudio.muted = false;
      cinemaAudio.playbackRate = 1.0;
      cinemaAudio.volume = getTargetVol('CINEMA');
      cinemaAudio.play().catch(() => {});
    } else if (activeScene === 'MENU') {
      menuAudio.loop = true;
      menuAudio.muted = false;
      menuAudio.playbackRate = 1.0;
      menuAudio.volume = getTargetVol('MENU');
      menuAudio.play().catch(() => {});
    }
  }

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      wasPlayingBeforeHide = !muted && (!cinemaAudio.paused || !menuAudio.paused);
      if (wasPlayingBeforeHide) pauseAllMusic();
    } else if (wasPlayingBeforeHide && !muted) {
      wasPlayingBeforeHide = false;
      resumeCurrentScene();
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
      resumeCurrentScene();
      playSelectSfx();
      if (showToast) showToast('🔊 Son activé');
    }
    window.dispatchEvent(new CustomEvent('gates-audio-mute-change', { detail: { muted } }));
    updateUI();
  }

  /* =========================================================================
     BRUITAGES CINÉMATOGRAPHIQUES & UI (WEB AUDIO API — SORTIE CRISTALLINE)
     ========================================================================= */

  function canPlaySfx() {
    if (muted) return false;
    const ac = ensureAudioContext();
    return Boolean(ac && ac.state === 'running');
  }

  /**
   * Impact / Explosion dorée cinématographique (transition Cinématique -> Menu)
   * Sub-bass drop profond + souffle scintillant doré + accord harmonique chaleureux
   */
  function playTransitionBoomSfx() {
    if (muted) return;
    const ac = ensureAudioContext();
    if (!ac) return;
    if (ac.state === 'suspended') {
      ac.resume().catch(() => {});
    }

    const now = ac.currentTime;

    // 1. Sub-bass drop profond (135Hz -> 32Hz)
    const sub = ac.createOscillator();
    const subGain = ac.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(135, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 1.35);
    subGain.gain.setValueAtTime(0.0001, now);
    subGain.gain.linearRampToValueAtTime(0.42, now + 0.022);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.55);
    sub.connect(subGain);
    subGain.connect(ac.destination);
    sub.start(now);
    sub.stop(now + 1.6);

    // 2. Impact transitoire chaud (punch médium-grave)
    const punchOsc = ac.createOscillator();
    const punchGain = ac.createGain();
    punchOsc.type = 'triangle';
    punchOsc.frequency.setValueAtTime(220, now);
    punchOsc.frequency.exponentialRampToValueAtTime(55, now + 0.28);
    punchGain.gain.setValueAtTime(0.0001, now);
    punchGain.gain.linearRampToValueAtTime(0.22, now + 0.012);
    punchGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.34);
    punchOsc.connect(punchGain);
    punchGain.connect(ac.destination);
    punchOsc.start(now);
    punchOsc.stop(now + 0.38);

    // 3. Souffle scintillant doré (bruit blanc filtré passe-haut)
    try {
      const sampleRate = ac.sampleRate || 44100;
      const noiseLen = Math.floor(sampleRate * 1.25);
      const noiseBuf = ac.createBuffer(1, noiseLen, sampleRate);
      const data = noiseBuf.getChannelData(0);
      for (let i = 0; i < noiseLen; i++) {
        data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.42));
      }
      const noiseSrc = ac.createBufferSource();
      noiseSrc.buffer = noiseBuf;
      const hp = ac.createBiquadFilter();
      hp.type = 'highpass';
      hp.frequency.setValueAtTime(1400, now);
      hp.frequency.exponentialRampToValueAtTime(4200, now + 1.1);
      const noiseGain = ac.createGain();
      noiseGain.gain.setValueAtTime(0.0001, now);
      noiseGain.gain.linearRampToValueAtTime(0.11, now + 0.045);
      noiseGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.2);
      noiseSrc.connect(hp);
      hp.connect(noiseGain);
      noiseGain.connect(ac.destination);
      noiseSrc.start(now);
      noiseSrc.stop(now + 1.25);
    } catch (_) {}

    // 4. Éclat doré harmonique (La3, Mi4, La4, Do#5, Mi5)
    [220, 329.63, 440, 554.37, 659.25].forEach((freq, i) => {
      const t0 = now + 0.03 + i * 0.024;
      const o = ac.createOscillator();
      const g = ac.createGain();
      o.type = i % 2 === 0 ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(freq, t0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.linearRampToValueAtTime(0.048 / (1 + i * 0.16), t0 + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + 1.75);
      o.connect(g);
      g.connect(ac.destination);
      o.start(t0);
      o.stop(t0 + 1.82);
    });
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

    osc.type = 'sine';
    osc.frequency.setValueAtTime(1180, now);
    osc.frequency.exponentialRampToValueAtTime(1520, now + 0.042);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.02, now + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

    osc.connect(gain);
    gain.connect(ac.destination);

    osc.start(now);
    osc.stop(now + 0.065);
  }

  function playSelectSfx() {
    audioUnlocked = true;
    if (muted) return;
    const ac = ensureAudioContext();
    if (!ac) return;
    if (ac.state === 'suspended') ac.resume().catch(() => {});

    const now = ac.currentTime;
    [783.99, 1174.66].forEach((freq, i) => {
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
    if (ac.state === 'suspended') ac.resume().catch(() => {});

    const now = ac.currentTime;
    [587.33, 880.0, 1174.66].forEach((freq, i) => {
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
    if (ac.state === 'suspended') ac.resume().catch(() => {});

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

    [
      { freq: 523.25, gain: 0.075, dur: 1.35 },
      { freq: 783.99, gain: 0.052, dur: 1.15 },
      { freq: 1046.5, gain: 0.044, dur: 1.0 },
      { freq: 1318.51, gain: 0.026, dur: 0.85 }
    ].forEach((p, idx) => {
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

  function playChapterSwell() {
    // Volontairement muet pendant la cinématique pour ne pas altérer la pureté de cinema.mp3
  }

  function setFilterCutoff() {
    // Aucun filtre passe-bas : sortie audio pure HD
  }

  if (btnAudio) {
    btnAudio.addEventListener('click', toggle);
  }
  ensureFloatingButton();

  return {
    toggle,
    setAudioScene,
    startCinemaMusic: () => setAudioScene('CINEMA', { restart: true }),
    transitionToMenuMusic: () => setAudioScene('MENU'),
    ensureMenuMusic: () => setAudioScene('MENU'),
    stopMenuMusic: () => setAudioScene('VOTE'),
    setDucked,
    pauseAllMusic,
    playTransitionBoomSfx,
    playBoomBassDrop: playTransitionBoomSfx,
    playHoverSfx,
    playSelectSfx,
    playConfirmSfx,
    playSealSfx,
    playChapterSwell,
    setFilterCutoff,
    updateLabel: updateUI,
    isEnabled: () => !muted,
    isMuted: () => muted,
    isUnlocked: () => audioUnlocked,
    getScene: () => activeScene,
    getCurrentTrack: () => activeScene || 'none',
    isDucked: () => ducked,
    _debugAudioState: () => ({
      scene: activeScene,
      muted,
      ducked,
      cinemaPaused: cinemaAudio.paused,
      cinemaVol: Number(cinemaAudio.volume.toFixed(3)),
      cinemaMuted: cinemaAudio.muted,
      cinemaRate: cinemaAudio.playbackRate,
      menuPaused: menuAudio.paused,
      menuVol: Number(menuAudio.volume.toFixed(3)),
      menuLoop: menuAudio.loop
    })
  };
}
