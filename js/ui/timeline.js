/* =========================================================================
   UI TIMELINE — SCROLL 740vh, MODE CINÉMA OBLIGATOIRE AU 1ER LANCEMENT
   Verrouillage scroll -> Clic 🎬 Mode Cinéma -> Crossfade vers Musique Menu
   ========================================================================= */

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (e0, e1, x) => {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
};

const TARGET_DATE = new Date('2026-12-31T23:59:59+01:00').getTime();
const CINEMA_DONE_SESSION_KEY = 'gates_awards_2026_cinema_done_v1';

const BRIDGE_WINDOWS = [
  { start: 0.115, peakIn: 0.140, peakOut: 0.190, end: 0.215 },
  { start: 0.210, peakIn: 0.235, peakOut: 0.285, end: 0.310 }
];

const ARCHIVE_WINDOWS = [
  { year: '2023', start: 0.305, peakIn: 0.335, peakOut: 0.420, end: 0.450 },
  { year: '2024', start: 0.445, peakIn: 0.475, peakOut: 0.560, end: 0.590 },
  { year: '2025', start: 0.585, peakIn: 0.615, peakOut: 0.700, end: 0.730 }
];

const TENSION_WINDOWS = [
  { start: 0.730, peakIn: 0.742, peakOut: 0.768, end: 0.778 },
  { start: 0.774, peakIn: 0.786, peakOut: 0.812, end: 0.822 },
  { start: 0.818, peakIn: 0.830, peakOut: 0.848, end: 0.858 }
];

function envelope(p, w) {
  if (p <= w.start || p >= w.end) return 0;
  if (p < w.peakIn) return smoothstep(w.start, w.peakIn, p);
  if (p > w.peakOut) return 1 - smoothstep(w.peakOut, w.end, p);
  return 1;
}

export function createTimeline({ webgl, audio, modals, carousel, vote, showToast }) {
  const act1El = document.getElementById('act1');
  const act1BridgeEl = document.getElementById('act1-bridge');
  const bridgePhrases = Array.from(document.querySelectorAll('#act1-bridge .tension-phrase'));
  const act2El = document.getElementById('act2');
  const act3El = document.getElementById('act3');
  const act4El = document.getElementById('act4');
  const archiveSlides = Array.from(document.querySelectorAll('.archive-slide'));
  const tensionPhrases = Array.from(document.querySelectorAll('#act3 .tension-phrase'));

  const chapterPills = Array.from(document.querySelectorAll('.chapter-pill'));
  const railTicks = Array.from(document.querySelectorAll('.rail-tick'));
  const railFill = document.getElementById('rail-fill');

  const btnBrand = document.getElementById('btn-brand');
  const btnHeroCinema = document.getElementById('btn-hero-cinema');
  const btnSkipIntro = document.getElementById('btn-skip-intro');
  const btnFloatingSkipCinema = document.getElementById('btn-floating-skip-cinema');
  const btnNavCinema = document.getElementById('btn-nav-cinema');
  const navCinemaIcon = document.getElementById('nav-cinema-icon');
  const navCinemaLabel = document.getElementById('nav-cinema-label');
  const btnReplayIntro = document.getElementById('btn-replay-intro');

  const prefersReduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  let targetProgress = 0;
  let curProgress = 0;
  let prevProgress = 0;
  let cinemaPlaying = false;
  let hubMode = false;
  let scrollLocked = false;
  let scrollLockListenersBound = false;
  let menuMusicTriggered = false;
  let lastCinemaScrollY = 0;
  let lastCinemaScrollAt = 0;
  let boomArmed = true;
  let boomVal = 0;
  let lastChapterIdx = 0;
  let lastTime = performance.now();
  let archiveVideosUnlocked = false;
  const archiveIntersecting = new Map();

  // Écouteurs nommés de verrouillage scroll (ajoutés uniquement pendant le verrouillage, retirés via removeEventListener dès déverrouillage)
  const LOCK_ALLOW_SELECTOR = '.vote-overlay.open, .admin-overlay.open, .cer-overlay.open, .ceremony-overlay.open, .modal-backdrop.open';

  function onLockedWheel(e) {
    if (!scrollLocked || hubMode) return;
    if (e.target && e.target.closest && e.target.closest(LOCK_ALLOW_SELECTOR)) return;
    e.preventDefault();
  }

  function onLockedTouchMove(e) {
    if (!scrollLocked || hubMode) return;
    if (e.target && e.target.closest && e.target.closest(LOCK_ALLOW_SELECTOR)) return;
    e.preventDefault();
  }

  function onLockedKeyDown(e) {
    if (!scrollLocked) return;
    if (document.querySelector(LOCK_ALLOW_SELECTOR)) return;
    if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Space', ' ', 'Home', 'End'].includes(e.key)) {
      e.preventDefault();
    }
  }

  function attachScrollLockListeners() {
    if (scrollLockListenersBound) return;
    scrollLockListenersBound = true;
    window.addEventListener('wheel', onLockedWheel, { passive: false });
    window.addEventListener('touchmove', onLockedTouchMove, { passive: false });
    window.addEventListener('keydown', onLockedKeyDown);
  }

  function detachScrollLockListeners() {
    if (!scrollLockListenersBound) return;
    scrollLockListenersBound = false;
    window.removeEventListener('wheel', onLockedWheel, { passive: false });
    window.removeEventListener('touchmove', onLockedTouchMove, { passive: false });
    window.removeEventListener('keydown', onLockedKeyDown);
  }

  /**
   * Pré-déverrouille les vidéos d'archives (Mateo 2023, Mathias 2024, Yohann 2025)
   * et les pistes audio dans le geste utilisateur (clic "Lancer le Mode Cinéma") pour iOS Safari.
   */
  function unlockArchiveVideosOnGesture() {
    if (audio && audio.unlockOnUserGesture) {
      audio.unlockOnUserGesture();
    }
    if (archiveVideosUnlocked) return;
    archiveVideosUnlocked = true;

    archiveSlides.forEach((slide) => {
      const vid = slide.querySelector('.archive-video');
      if (!vid) return;
      vid.playsInline = true;
      vid.setAttribute('playsinline', '');
      vid.setAttribute('webkit-playsinline', '');
      if (!vid.getAttribute('src')) return;

      vid.muted = true;
      try {
        const p = vid.play();
        if (p && typeof p.then === 'function') {
          p.then(() => {
            if (vid.dataset.wantPlay !== '1') {
              vid.pause();
              try { vid.currentTime = 0; } catch (_) {}
            }
          }).catch(() => {});
        } else if (vid.dataset.wantPlay !== '1') {
          vid.pause();
          try { vid.currentTime = 0; } catch (_) {}
        }
      } catch (_) {}
    });
  }

  function hasCompletedCinemaSession() {
    try {
      return sessionStorage.getItem(CINEMA_DONE_SESSION_KEY) === '1';
    } catch (_) {
      return false;
    }
  }

  function markCinemaSessionDone() {
    try {
      sessionStorage.setItem(CINEMA_DONE_SESSION_KEY, '1');
    } catch (_) {}
  }

  function hasDevBypassParam() {
    try {
      const params = new URLSearchParams(window.location.search);
      const isAdminAuth = sessionStorage.getItem('gates_awards_2026_admin_auth_v1') === '1';
      return params.get('admin') === '1' || Boolean(params.get('voter')) || (isAdminAuth && params.get('demo') === '1');
    } catch (_) {
      return false;
    }
  }

  function lockScroll() {
    scrollLocked = true;
    document.documentElement.classList.add('cinema-scroll-locked');
    document.body.classList.add('cinema-scroll-locked');
    document.documentElement.style.overflowY = 'hidden';
    document.body.style.overflowY = 'hidden';
    attachScrollLockListeners();
    window.scrollTo({ top: 0, behavior: 'auto' });
  }

  function unlockScroll(syncToCurrentProgress = false) {
    scrollLocked = false;
    // Supprime définitivement les écouteurs touchmove / wheel / keydown de verrouillage
    detachScrollLockListeners();
    document.documentElement.classList.remove('cinema-scroll-locked');
    document.body.classList.remove('cinema-scroll-locked');
    // Nettoie tout modal-open résiduel si aucun overlay n'est réellement ouvert
    if (!document.querySelector(LOCK_ALLOW_SELECTOR)) {
      document.body.classList.remove('modal-open');
    }
    // Restaure explicitement un scroll tactile 100 % fluide sur iOS / Android
    document.documentElement.style.overflowY = '';
    document.body.style.overflowY = '';
    document.documentElement.style.height = '';
    document.body.style.height = '';
    document.documentElement.style.touchAction = 'pan-y';
    document.body.style.touchAction = 'pan-y';

    if (syncToCurrentProgress) {
      requestAnimationFrame(() => {
        const y = Math.round(clamp(targetProgress, 0, 1) * getMaxScroll());
        lastCinemaScrollY = y;
        lastCinemaScrollAt = performance.now();
        window.scrollTo({ top: y, behavior: 'auto' });
      });
    }
  }

  function getMaxScroll() {
    const track = document.getElementById('scroll-track');
    const total = track ? track.offsetHeight : document.documentElement.scrollHeight;
    return Math.max(1, total - window.innerHeight);
  }

  function syncScrollTarget() {
    if (scrollLocked || hubMode) return;
    targetProgress = clamp(window.scrollY / getMaxScroll(), 0, 1);
  }

  function hasSavedVoteDraft() {
    try {
      const isAdminAuth = sessionStorage.getItem('gates_awards_2026_admin_auth_v1') === '1';
      if (isAdminAuth) {
        const demoRaw = sessionStorage.getItem('gates_2026_demo_vote_draft');
        if (demoRaw) {
          const d = JSON.parse(demoRaw);
          if (d && d.mode === 'demo') return true;
        }
      }
    } catch (_) {}
    try {
      const raw = localStorage.getItem('gates_2026_vote_draft');
      if (!raw) return false;
      const parsed = JSON.parse(raw);
      return Boolean(parsed && parsed.voter && parsed.voter.id);
    } catch (_) {
      return false;
    }
  }

  function updateFloatingSkipVisibility() {
    if (!btnFloatingSkipCinema) return;
    const show = Boolean(cinemaPlaying && !hubMode && curProgress < 0.88);
    btnFloatingSkipCinema.classList.toggle('is-hidden', !show);
  }

  /**
   * Passe définitivement en mode Accueil III. 2026 verrouillé en haut de page :
   * masque I. OUVERTURE et II. 2023-2025 du flux vertical (display: none),
   * force opacité 100 % nette sur III. 2026 et empêche toute remontée accidentelle par scroll.
   */
  function enterHubMode({ scrollToTop = true } = {}) {
    hubMode = true;
    cinemaPlaying = false;
    updateFloatingSkipVisibility();
    if (btnNavCinema) btnNavCinema.classList.remove('is-active');
    if (navCinemaIcon) navCinemaIcon.textContent = '▶';
    if (navCinemaLabel) navCinemaLabel.textContent = 'Cinéma';

    // Stoppe proprement toutes les vidéos d'archives & relâche le ducking audio
    archiveSlides.forEach((slide) => {
      const vid = slide.querySelector('.archive-video');
      if (vid) {
        vid.dataset.wantPlay = '';
        vid.dataset.mutedFallback = '';
        vid.muted = true;
        if (!vid.paused) vid.pause();
      }
    });
    if (audio && audio.setDucked) audio.setDucked(false);

    unlockScroll(false);
    document.documentElement.classList.add('hub-mode');
    document.body.classList.add('hub-mode');

    targetProgress = 1;
    curProgress = 1;
    prevProgress = 1;
    boomArmed = false;

    if (act4El) {
      act4El.style.opacity = '1';
      act4El.style.visibility = 'visible';
      act4El.style.transform = 'none';
      act4El.classList.add('interactive');
    }
    document.documentElement.style.setProperty('--letterbox-h', '11.9px');
    if (railFill) railFill.style.height = '100%';
    chapterPills.forEach((pill, i) => pill.classList.toggle('active', i === 2));
    railTicks.forEach((t, i) => t.classList.toggle('active', i === 4));

    if (scrollToTop) {
      const act4Scroll = document.querySelector('.act4-scroll');
      if (act4Scroll) act4Scroll.scrollTop = 0;
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      window.scrollTo({ top: 0, behavior: 'auto' });
    }
  }

  /**
   * Réaffiche temporairement les sections I et II lorsqu'on clique explicitement
   * sur ▶ CINÉMA ou sur les onglets I. OUVERTURE / II. 2023-2025.
   */
  function exitHubMode() {
    if (!hubMode) return;
    hubMode = false;
    document.documentElement.classList.remove('hub-mode');
    document.body.classList.remove('hub-mode');
  }

  function completeCinemaExperience() {
    markCinemaSessionDone();
    enterHubMode({ scrollToTop: true });

    if (audio && audio.setAudioScene) {
      menuMusicTriggered = true;
      audio.setAudioScene('MENU');
    }
  }

  function stopCinemaMode(notify = false) {
    if (!cinemaPlaying) return;
    // Pendant le 1er visionnage obligatoire, on empêche l'interruption accidentelle
    if (scrollLocked) return;
    cinemaPlaying = false;
    updateFloatingSkipVisibility();
    if (btnNavCinema) btnNavCinema.classList.remove('is-active');
    if (navCinemaIcon) navCinemaIcon.textContent = '▶';
    if (navCinemaLabel) navCinemaLabel.textContent = 'Cinéma';
    if (notify) showToast('Mode Cinéma en pause');
  }

  function startCinemaMode() {
    // Déverrouillage iOS Safari synchrone dans le geste utilisateur (vidéos Mateo/Yohann + pistes audio + AudioContext)
    unlockArchiveVideosOnGesture();
    const wasInHub = hubMode;
    exitHubMode();

    menuMusicTriggered = false;
    if (wasInHub || curProgress > 0.90 || scrollLocked) {
      curProgress = 0;
      targetProgress = 0;
      prevProgress = 0;
      boomArmed = true;
      lastCinemaScrollY = 0;
      lastCinemaScrollAt = performance.now();
      if (!scrollLocked) window.scrollTo({ top: 0, behavior: 'auto' });
    } else {
      lastCinemaScrollY = Math.round(window.scrollY);
      lastCinemaScrollAt = performance.now();
    }
    cinemaPlaying = true;
    updateFloatingSkipVisibility();
    if (btnNavCinema) btnNavCinema.classList.add('is-active');
    if (navCinemaIcon) navCinemaIcon.textContent = '❚❚';
    if (navCinemaLabel) navCinemaLabel.textContent = 'En cours';

    if (audio && audio.setAudioScene) {
      audio.setAudioScene('CINEMA', { restart: true });
    }
    showToast('🎬 Mode Cinéma lancé');
  }

  function skipIntroToHub() {
    unlockArchiveVideosOnGesture();
    markCinemaSessionDone();
    enterHubMode({ scrollToTop: true });
    if (audio && audio.setAudioScene) {
      menuMusicTriggered = true;
      audio.setAudioScene('MENU');
    }
  }

  function prepareForVoteResume() {
    markCinemaSessionDone();
    enterHubMode({ scrollToTop: false });
  }

  function jumpToProgress(p) {
    if (scrollLocked) {
      showToast('🎬 Lancez le Mode Cinéma pour entrer dans la cérémonie');
      return;
    }
    const target = clamp(p, 0, 1);
    // Retour ou clic sur III. 2026 -> verrouille directement en haut de l'accueil III. 2026
    if (target >= 0.90) {
      stopCinemaMode(false);
      enterHubMode({ scrollToTop: true });
      if (audio && audio.setAudioScene) {
        audio.setAudioScene('MENU');
      }
      return;
    }

    // Clic explicite sur I. OUVERTURE / II. 2023-2025 -> réaffiche temporairement I et II et relance la musique Cinématique
    const wasInHub = hubMode;
    exitHubMode();
    stopCinemaMode(false);
    targetProgress = target;
    if (audio && audio.setAudioScene) {
      audio.setAudioScene('CINEMA', { restart: true });
    }
    if (wasInHub) {
      curProgress = target;
      prevProgress = target;
      updateScene(curProgress);
      const y = Math.round(target * getMaxScroll());
      window.scrollTo({ top: y, behavior: 'auto' });
    } else {
      window.scrollTo({ top: target * getMaxScroll(), behavior: 'smooth' });
    }
  }

  function replayIntro() {
    startCinemaMode();
  }

  function updateCountdown() {
    const diff = Math.max(0, TARGET_DATE - Date.now());
    const d = Math.floor(diff / 86400000);
    const h = Math.floor((diff % 86400000) / 3600000);
    const m = Math.floor((diff % 3600000) / 60000);
    const s = Math.floor((diff % 60000) / 1000);
    const cdDays = document.getElementById('cd-days');
    const cdHours = document.getElementById('cd-hours');
    const cdMins = document.getElementById('cd-mins');
    const cdSecs = document.getElementById('cd-secs');
    if (cdDays) cdDays.textContent = String(d).padStart(2, '0');
    if (cdHours) cdHours.textContent = String(h).padStart(2, '0');
    if (cdMins) cdMins.textContent = String(m).padStart(2, '0');
    if (cdSecs) cdSecs.textContent = String(s).padStart(2, '0');
  }

  function updateScene(p) {
    // En mode Accueil verrouillé (III. 2026), aucun calcul de fondu/opacité lié au scroll : netteté 100 % fixe
    if (hubMode) {
      if (act4El) {
        act4El.style.opacity = '1';
        act4El.style.visibility = 'visible';
        act4El.style.transform = 'none';
        act4El.classList.add('interactive');
      }
      return 0;
    }

    const videoState = modals.getVideoState();

    // 1. Acte I — Ouverture
    const a1 = 1 - smoothstep(0.055, 0.115, p);
    act1El.style.opacity = a1.toFixed(4);
    act1El.style.visibility = a1 > 0.001 ? 'visible' : 'hidden';
    act1El.style.transform = `translate3d(0, ${(-p * 320).toFixed(1)}px, 0) scale(${(1 - (1 - a1) * 0.04).toFixed(4)})`;
    act1El.classList.toggle('interactive', a1 > 0.35);

    // 2. Transition en 2 temps — Introduction Rétrospective
    let bridgeMax = 0;
    BRIDGE_WINDOWS.forEach((w, idx) => {
      const el = bridgePhrases[idx];
      if (!el) return;
      const v = envelope(p, w);
      if (v > bridgeMax) bridgeMax = v;
      const localT = clamp((p - w.start) / (w.end - w.start), 0, 1);
      const yOff = (0.5 - localT) * 28;
      const sc = 0.96 + v * 0.04;
      el.style.opacity = v.toFixed(4);
      el.style.transform = `translate(-50%, calc(-50% + ${yOff.toFixed(1)}px)) scale(${sc.toFixed(4)})`;
    });
    act1BridgeEl.style.opacity = bridgeMax > 0.001 ? '1' : '0';
    act1BridgeEl.style.visibility = bridgeMax > 0.001 ? 'visible' : 'hidden';

    // 3. Acte II — La Mémoire des Champions (2023 Mateo SON, 2024 Mathias MUET, 2025 Yohann SON)
    let act2Max = 0;
    let talkingArchiveActive = false;
    const globalMuted = Boolean(audio && audio.isMuted && audio.isMuted());
    const overlayBlocking = Boolean((vote && vote.isOpen && vote.isOpen()) || (modals && modals.isLightboxOpen && modals.isLightboxOpen()));

    ARCHIVE_WINDOWS.forEach((w, idx) => {
      const slide = archiveSlides[idx];
      if (!slide) return;
      const v = envelope(p, w);
      if (v > act2Max) act2Max = v;
      const localT = clamp((p - w.start) / (w.end - w.start), 0, 1);
      const yShift = (0.5 - localT) * 46;
      slide.style.opacity = v.toFixed(4);
      slide.style.visibility = v > 0.001 ? 'visible' : 'hidden';
      slide.style.transform = `translate3d(0, ${yShift.toFixed(1)}px, 0)`;
      slide.classList.toggle('interactive', v > 0.45);

      const vid = slide.querySelector('.archive-video');
      const hasMedia = Boolean(vid && ((videoState[w.year] && videoState[w.year].loaded) || vid.getAttribute('src')));
      if (hasMedia) {
        const ioOk = !archiveIntersecting.has(w.year) || archiveIntersecting.get(w.year);
        const isVisible = v > 0.28 && ioOk && !overlayBlocking;
        // Règles exactes : Mateo (2023) & Yohann (2025) SON ACTIVÉ quand visible ; Mathias (2024) TOUJOURS MUET
        const shouldHaveSound = isVisible && (w.year === '2023' || w.year === '2025') && !globalMuted;

        if (isVisible) {
          vid.dataset.wantPlay = '1';
          if (shouldHaveSound) {
            talkingArchiveActive = true;
          }
          // Ne pas forcer muted=false à chaque frame si le navigateur a dû basculer en fallback muet sur cette lecture
          if (vid.dataset.mutedFallback !== '1') {
            vid.muted = !shouldHaveSound;
          }
          if (shouldHaveSound && vid.dataset.mutedFallback !== '1') {
            try { vid.volume = 1.0; } catch (_) {}
          }
          if (vid.paused && vid.dataset.playPending !== '1') {
            vid.dataset.playPending = '1';
            vid.muted = !shouldHaveSound;
            const playPromise = vid.play();
            if (playPromise && typeof playPromise.then === 'function') {
              playPromise.then(() => {
                vid.dataset.playPending = '';
                vid.dataset.mutedFallback = '';
                if (vid.dataset.wantPlay !== '1') {
                  vid.muted = true;
                  vid.pause();
                }
              }).catch(() => {
                vid.dataset.playPending = '';
                if (vid.dataset.wantPlay !== '1') return;
                // Fallback muet uniquement si Safari refuse malgré le déverrouillage (évite le gel d'image)
                vid.dataset.mutedFallback = '1';
                vid.muted = true;
                vid.play().catch(() => {});
              });
            } else {
              vid.dataset.playPending = '';
            }
          }
        } else {
          vid.dataset.wantPlay = '';
          vid.dataset.mutedFallback = '';
          vid.muted = true;
          if (!vid.paused) vid.pause();
        }
      }
    });

    if (audio && audio.setDucked) {
      audio.setDucked(talkingArchiveActive);
    }

    act2El.style.opacity = act2Max > 0.001 ? '1' : '0';
    act2El.style.visibility = act2Max > 0.001 ? 'visible' : 'hidden';
    act2El.classList.toggle('interactive', act2Max > 0.45);

    // 4. Acte III — Montée en tension
    let tensionMax = 0;
    TENSION_WINDOWS.forEach((w, idx) => {
      const el = tensionPhrases[idx];
      if (!el) return;
      const v = envelope(p, w);
      if (v > tensionMax) tensionMax = v;
      const localT = clamp((p - w.start) / (w.end - w.start), 0, 1);
      const sc = 0.94 + localT * 0.12;
      el.style.opacity = v.toFixed(4);
      el.style.transform = `translate(-50%, -50%) scale(${sc.toFixed(4)})`;
    });
    act3El.style.opacity = tensionMax > 0.001 ? '1' : '0';
    act3El.style.visibility = tensionMax > 0.001 ? 'visible' : 'hidden';

    const uTension = smoothstep(0.725, 0.775, p) * (1 - smoothstep(0.848, 0.875, p));

    // Onde de choc BOOM 2026 + impact doré cinématographique -> relais musique Menu
    if (p >= 0.855 && boomArmed) {
      boomArmed = false;
      boomVal = 1.0;
      webgl.triggerDustBurst();
      if (audio && audio.playTransitionBoomSfx) {
        audio.playTransitionBoomSfx();
      }
      if (audio && audio.setAudioScene && !overlayBlocking) {
        menuMusicTriggered = true;
        audio.setAudioScene('MENU');
      }
    } else if (p < 0.78) {
      boomArmed = true;
    }

    // Synchronisation automatique par Scroll (aller-retour Cinématique <-> Menu) :
    // • Retour vers I. OUVERTURE / II. 2023-2025 (p < 0.80) -> pause+reset menu.mp3, relance cinema.mp3 depuis 0
    // • Descente sur III. 2026 (p >= 0.84) -> pause+reset cinema.mp3, relance menu.mp3 en boucle
    if (!scrollLocked && !overlayBlocking && audio && audio.isUnlocked && audio.isUnlocked() && audio.setAudioScene) {
      const curScene = audio.getScene ? audio.getScene() : null;
      if (curScene !== 'VOTE') {
        if (p >= 0.84 && curScene !== 'MENU') {
          audio.setAudioScene('MENU');
        } else if (p < 0.80 && curScene !== 'CINEMA') {
          audio.setAudioScene('CINEMA', { restart: true });
        }
      }
    }

    // 5. Acte IV — BOOM : La Cérémonie 2026
    const a4 = smoothstep(0.858, 0.915, p);
    act4El.style.opacity = a4.toFixed(4);
    act4El.style.visibility = a4 > 0.001 ? 'visible' : 'hidden';
    act4El.style.transform = `scale(${(0.95 + a4 * 0.05).toFixed(4)})`;
    act4El.classList.toggle('interactive', a4 > 0.5);

    // Bandes cinémascope dynamiques
    const lb = lerp(22, 34, smoothstep(0.28, 0.75, p)) * (1 - smoothstep(0.86, 0.94, p) * 0.65);
    document.documentElement.style.setProperty('--letterbox-h', `${lb.toFixed(1)}px`);

    // Rail vertical & chapitres
    if (railFill) railFill.style.height = `${(p * 100).toFixed(2)}%`;

    const chapIdx = p < 0.305 ? 0 : p < 0.855 ? 1 : 2;
    if (chapIdx !== lastChapterIdx) {
      lastChapterIdx = chapIdx;
      if (chapIdx === 1) audio.playChapterSwell(1.12);
    }
    chapterPills.forEach((pill, i) => pill.classList.toggle('active', i === chapIdx));

    const tickIdx = p < 0.305 ? 0 : p < 0.445 ? 1 : p < 0.585 ? 2 : p < 0.855 ? 3 : 4;
    railTicks.forEach((t, i) => t.classList.toggle('active', i === tickIdx));

    audio.setFilterCutoff(190 + p * 360 + uTension * 420 + boomVal * 900);

    return uTension;
  }

  function resize() {
    const W = window.innerWidth;
    const H = window.innerHeight;
    webgl.resize(W, H);
    carousel.updateLayout(W);
    audio.updateLabel(W);
    modals.updateVideosCountUI(W);
  }

  function tick(nowMs) {
    const dt = clamp((nowMs - lastTime) * 0.001, 0.001, 0.05);
    lastTime = nowMs;
    const nowSec = nowMs * 0.001;

    // Mise en veille du fond WebGL/particules quand votes ou lightbox couvrent l'écran
    if (vote.isOpen() || modals.isLightboxOpen()) {
      // Coupe immédiatement les vidéos d'archives si une modale / espace vote est ouvert
      archiveSlides.forEach((slide) => {
        const vid = slide.querySelector('.archive-video');
        if (vid && !vid.paused) {
          vid.muted = true;
          vid.pause();
        }
      });
      if (audio && audio.setDucked) audio.setDucked(false);
      requestAnimationFrame(tick);
      return;
    }

    if (cinemaPlaying) {
      let speed = 0.044;
      if (curProgress < 0.115) speed = 0.050;
      else if (curProgress < 0.310) speed = 0.026;
      else if (curProgress < 0.732) speed = 0.021;
      else if (curProgress < 0.855) speed = 0.0105;
      else speed = 0.068;

      targetProgress = clamp(targetProgress + speed * dt, 0, 1);

      if (!scrollLocked) {
        const desiredY = Math.round(targetProgress * getMaxScroll());
        if (desiredY !== lastCinemaScrollY) {
          lastCinemaScrollY = desiredY;
          lastCinemaScrollAt = nowMs;
          window.scrollTo({ top: desiredY, behavior: 'auto' });
        }
      }

      if (targetProgress >= 0.992) {
        completeCinemaExperience();
      } else {
        updateFloatingSkipVisibility();
      }
    }

    const smoothRate = prefersReduced ? 40 : 8.5;
    prevProgress = curProgress;
    curProgress += (targetProgress - curProgress) * (1 - Math.exp(-smoothRate * dt));
    if (Math.abs(targetProgress - curProgress) < 0.00005) curProgress = targetProgress;
    const scrollVel = (curProgress - prevProgress) / dt;

    if (boomVal > 0.0005) boomVal *= Math.exp(-2.3 * dt);
    else boomVal = 0;

    const uTension = updateScene(curProgress);
    const retroDim = smoothstep(0.26, 0.34, curProgress) * (1 - smoothstep(0.70, 0.76, curProgress));

    webgl.render({
      dt,
      nowSec,
      progress: curProgress,
      boom: boomVal,
      tension: uTension,
      scrollVel,
      retroDim
    });

    requestAnimationFrame(tick);
  }

  function init() {
    // 1. Bouton discret "Passer la cinématique →" toujours disponible sur l'intro et pendant la lecture cinématique
    if (btnSkipIntro) {
      btnSkipIntro.classList.remove('is-hidden');
      btnSkipIntro.addEventListener('click', skipIntroToHub);
    }
    if (btnFloatingSkipCinema) {
      btnFloatingSkipCinema.addEventListener('click', skipIntroToHub);
    }

    // Si lien direct ?voter=... / ?admin=1 / ?ceremonie=... ou brouillon de vote existant : ne pas rebloquer le scroll sur l'intro
    const params = new URLSearchParams(window.location.search);
    const isDirectBypass =
      params.get('admin') === '1' ||
      Boolean(params.get('voter')) ||
      Boolean(params.get('ceremonie')) ||
      hasSavedVoteDraft();

    if (!hasCompletedCinemaSession() && !isDirectBypass) {
      lockScroll();
    } else {
      if (isDirectBypass) markCinemaSessionDone();
      enterHubMode({ scrollToTop: !hasSavedVoteDraft() });
    }

    window.addEventListener('scroll', () => {
      if (hubMode) return;
      if (scrollLocked) {
        if (window.scrollY !== 0) window.scrollTo({ top: 0, behavior: 'auto' });
        return;
      }
      if (cinemaPlaying) {
        const now = performance.now();
        if (now - lastCinemaScrollAt > 250 && Math.abs(window.scrollY - lastCinemaScrollY) > 90) {
          stopCinemaMode(false);
          syncScrollTarget();
        }
        return;
      }
      syncScrollTarget();
    }, { passive: true });

    // Écouteurs 100 % passifs (ne bloquent jamais le scroll tactile mobile) pour mettre en pause le Mode Cinéma si l'utilisateur reprend la main après déverrouillage
    window.addEventListener('wheel', () => {
      if (!scrollLocked && cinemaPlaying) stopCinemaMode(false);
    }, { passive: true });

    window.addEventListener('touchstart', () => {
      if (!scrollLocked && cinemaPlaying) stopCinemaMode(false);
    }, { passive: true });

    if (btnBrand) btnBrand.addEventListener('click', () => jumpToProgress(0));
    if (btnReplayIntro) btnReplayIntro.addEventListener('click', replayIntro);
    if (btnHeroCinema) btnHeroCinema.addEventListener('click', startCinemaMode);
    if (btnNavCinema) {
      btnNavCinema.addEventListener('click', () => {
        if (cinemaPlaying && !scrollLocked) stopCinemaMode(true);
        else startCinemaMode();
      });
    }

    chapterPills.forEach((pill) => {
      pill.addEventListener('click', () => jumpToProgress(parseFloat(pill.dataset.jump || '0')));
    });

    railTicks.forEach((tickBtn) => {
      tickBtn.addEventListener('click', () => jumpToProgress(parseFloat(tickBtn.dataset.jump || '0')));
    });

    resize();
    updateCountdown();
    setInterval(updateCountdown, 1000);
    if (!scrollLocked && !hubMode) syncScrollTarget();
    curProgress = targetProgress;
    prevProgress = curProgress;
    updateScene(curProgress);

    window.addEventListener('gates-audio-mute-change', () => {
      archiveSlides.forEach((slide) => {
        const vid = slide.querySelector('.archive-video');
        if (vid) vid.dataset.mutedFallback = '';
      });
      updateScene(curProgress);
    });

    if (typeof IntersectionObserver !== 'undefined') {
      const archiveObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          const yr = entry.target.dataset.videoYear;
          if (yr) archiveIntersecting.set(yr, entry.isIntersecting);
        });
        updateScene(curProgress);
      }, { threshold: 0.1 });

      archiveSlides.forEach((slide) => {
        const vid = slide.querySelector('.archive-video');
        if (vid) archiveObserver.observe(vid);
      });
    }

    window.addEventListener('resize', resize, { passive: true });
    requestAnimationFrame(tick);
  }

  return {
    init,
    jumpToProgress,
    startCinemaMode,
    stopCinemaMode,
    skipIntroToHub,
    prepareForVoteResume,
    unlockScroll,
    replayIntro,
    isScrollLocked: () => scrollLocked,
    getProgress: () => curProgress,
    isAct4Interactive: () => Boolean(act4El && act4El.classList.contains('interactive'))
  };
}
