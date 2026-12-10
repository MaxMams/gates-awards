/* =========================================================================
   UI MODALES — GESTIONNAIRE VIDÉOS, LIGHTBOX 9:16, PORTAIL, CLAVIER & TOAST
   ========================================================================= */

import { ARCHIVE_YEARS, ARCHIVE_TITLES, PORTALS } from '../data/nominees.js';
import {
  saveClipToDB,
  deleteClipFromDB,
  restoreVideosAndProbeLocal
} from '../engine/storage.js';

let toastTimer = 0;

export function showToast(msg) {
  const toastEl = document.getElementById('toast');
  if (!toastEl) return;
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.remove('show'), 3200);
}

export function createModalsManager({
  onReplayIntro,
  isVoteOpen,
  closeVote,
  isDossierOpen,
  stepDossier,
  stepCarousel,
  getProgress
}) {
  const videosCountLabel = document.getElementById('videos-count-label');
  const btnOpenVideos = document.getElementById('btn-open-videos');
  const btnHubVideos = document.getElementById('btn-hub-videos');
  const hiddenVideoInput = document.getElementById('hidden-video-input');
  const chkTrim2025 = document.getElementById('chk-trim-2025');
  const lightboxVideo = document.getElementById('lightbox-video');
  const lightboxTitle = document.getElementById('lightbox-title');
  const btnPortalReplay = document.getElementById('btn-portal-replay');

  const videoState = {
    '2023': { loaded: false, url: null, name: '' },
    '2024': { loaded: false, url: null, name: '' },
    '2025': { loaded: false, url: null, name: '' }
  };

  let pendingUploadYear = '2023';
  let trim2025Enabled = true;
  let lightboxYear = null;

  function enforceYohannTrim(videoEl) {
    if (!trim2025Enabled || !videoEl) return;
    if (videoEl.currentTime >= 7.0) videoEl.currentTime = 0;
  }

  function updateVideosCountUI(viewportWidth = window.innerWidth) {
    const count = ARCHIVE_YEARS.filter((y) => videoState[y].loaded).length;
    if (videosCountLabel) {
      videosCountLabel.textContent = viewportWidth <= 480
        ? `Vidéos ${count}/3`
        : `Mes vidéos (${count}/3)`;
    }
  }

  function applyVideoToYear(year, url, name, isBlob = false) {
    const st = videoState[year];
    if (!st) return;
    if (st.url && st.url.startsWith('blob:') && st.url !== url) {
      URL.revokeObjectURL(st.url);
    }
    st.loaded = true;
    st.url = url;
    st.name = name || `Clip ${year}`;

    const frame = document.querySelector(`.cinema-frame[data-drop-year="${year}"]`);
    const vid = document.querySelector(`.archive-video[data-video-year="${year}"]`);
    if (vid) {
      vid.playsInline = true;
      vid.setAttribute('playsinline', '');
      vid.setAttribute('webkit-playsinline', '');
      const currentAttrSrc = vid.getAttribute('src');
      if (currentAttrSrc !== url) {
        vid.src = url;
        vid.muted = true;
        vid.load();
      }
      if (year === '2025' && !vid.dataset.trimBound) {
        vid.dataset.trimBound = '1';
        vid.addEventListener('timeupdate', () => enforceYohannTrim(vid));
      }
    }
    if (frame) frame.classList.add('has-video');

    const statusEl = document.getElementById(`vm-status-${year}`);
    const clearBtn = document.getElementById(`vm-clear-${year}`);
    if (statusEl) {
      statusEl.textContent = `${st.name}${isBlob ? ' · Sauvegardé' : ' · Local'}`;
      statusEl.classList.add('loaded');
    }
    if (clearBtn) clearBtn.classList.remove('is-hidden');
    updateVideosCountUI();
  }

  async function clearYearVideo(year) {
    const st = videoState[year];
    if (!st) return;
    if (st.url && st.url.startsWith('blob:')) URL.revokeObjectURL(st.url);
    st.loaded = false;
    st.url = null;
    st.name = '';

    const frame = document.querySelector(`.cinema-frame[data-drop-year="${year}"]`);
    const vid = document.querySelector(`.archive-video[data-video-year="${year}"]`);
    if (vid) {
      vid.pause();
      vid.removeAttribute('src');
      vid.load();
    }
    if (frame) frame.classList.remove('has-video');

    const statusEl = document.getElementById(`vm-status-${year}`);
    const clearBtn = document.getElementById(`vm-clear-${year}`);
    if (statusEl) {
      statusEl.textContent = 'En attente de clip (.mp4 / .mov)';
      statusEl.classList.remove('loaded');
    }
    if (clearBtn) clearBtn.classList.add('is-hidden');

    await deleteClipFromDB(year);
    updateVideosCountUI();
    showToast(`Clip ${year} retiré`);
  }

  async function handleVideoFileForYear(year, file) {
    if (!file) return;
    const url = URL.createObjectURL(file);
    applyVideoToYear(year, url, file.name || `Clip ${year}`, true);
    await saveClipToDB(year, file);
    showToast(`Clip ${year} chargé et sauvegardé`);
  }

  function openModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.add('open');
    el.setAttribute('aria-hidden', 'false');
    document.body.classList.add('modal-open');
  }

  function closeModal(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove('open');
    el.setAttribute('aria-hidden', 'true');
    if (id === 'modal-lightbox' && lightboxVideo) {
      lightboxVideo.pause();
      lightboxVideo.removeAttribute('src');
      lightboxVideo.load();
      lightboxYear = null;
    }
    const voteCurrentlyOpen = isVoteOpen ? isVoteOpen() : false;
    if (!document.querySelector('.modal-backdrop.open') && !voteCurrentlyOpen) {
      document.body.classList.remove('modal-open');
    }
  }

  function openLightbox(year) {
    const st = videoState[year];
    if (!st || !st.loaded || !st.url || !lightboxVideo) return;
    lightboxYear = year;
    if (lightboxTitle) lightboxTitle.textContent = ARCHIVE_TITLES[year] || `ARCHIVE ${year}`;
    lightboxVideo.src = st.url;
    lightboxVideo.muted = false;
    lightboxVideo.play().catch(() => {});
    openModal('modal-lightbox');
  }

  function openPortal(key) {
    const portal = PORTALS[key];
    if (!portal) return;
    const eyebrowEl = document.getElementById('portal-modal-eyebrow');
    const titleEl = document.getElementById('portal-modal-title');
    const bodyEl = document.getElementById('portal-modal-body');

    if (eyebrowEl) eyebrowEl.textContent = portal.eyebrow;
    if (titleEl) titleEl.textContent = portal.title;
    if (bodyEl) {
      bodyEl.innerHTML = '';
      portal.lines.forEach((line) => {
        const p = document.createElement('p');
        p.textContent = line;
        bodyEl.appendChild(p);
      });
    }
    openModal('modal-portal');
  }

  function isLightboxOpen() {
    const el = document.getElementById('modal-lightbox');
    return Boolean(el && el.classList.contains('open'));
  }

  function init() {
    if (lightboxVideo) {
      lightboxVideo.addEventListener('timeupdate', () => {
        if (lightboxYear === '2025') enforceYohannTrim(lightboxVideo);
      });
    }

    document.querySelectorAll('[data-close-modal]').forEach((btn) => {
      btn.addEventListener('click', () => closeModal(btn.dataset.closeModal));
    });

    document.querySelectorAll('.modal-backdrop').forEach((bd) => {
      bd.addEventListener('click', (e) => {
        if (e.target === bd) closeModal(bd.id);
      });
    });

    document.querySelectorAll('[data-portal]').forEach((btn) => {
      btn.addEventListener('click', () => openPortal(btn.dataset.portal));
    });

    if (btnPortalReplay) {
      btnPortalReplay.addEventListener('click', () => {
        closeModal('modal-portal');
        if (onReplayIntro) onReplayIntro();
      });
    }

    if (btnOpenVideos) btnOpenVideos.addEventListener('click', () => openModal('modal-videos'));
    if (btnHubVideos) btnHubVideos.addEventListener('click', () => openModal('modal-videos'));

    document.querySelectorAll('[data-upload-year]').forEach((btn) => {
      btn.addEventListener('click', () => {
        pendingUploadYear = btn.dataset.uploadYear;
        if (hiddenVideoInput) {
          hiddenVideoInput.value = '';
          hiddenVideoInput.click();
        }
      });
    });

    if (hiddenVideoInput) {
      hiddenVideoInput.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) handleVideoFileForYear(pendingUploadYear, file);
      });
    }

    document.querySelectorAll('[data-clear-year]').forEach((btn) => {
      btn.addEventListener('click', () => clearYearVideo(btn.dataset.clearYear));
    });

    if (chkTrim2025) {
      chkTrim2025.addEventListener('change', () => {
        trim2025Enabled = chkTrim2025.checked;
        showToast(trim2025Enabled ? 'Découpe auto 0:07 activée' : 'Clip 2025 en version intégrale');
      });
    }

    document.querySelectorAll('[data-mute-year]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const year = btn.dataset.muteYear;
        const vid = document.querySelector(`.archive-video[data-video-year="${year}"]`);
        if (!vid) return;
        vid.muted = !vid.muted;
        btn.textContent = vid.muted ? '🔇 Muet' : '🔊 Son';
      });
    });

    document.querySelectorAll('[data-expand-year]').forEach((btn) => {
      btn.addEventListener('click', () => openLightbox(btn.dataset.expandYear));
    });

    document.querySelectorAll('[data-drop-year], [data-vm-year]').forEach((zone) => {
      const year = zone.dataset.dropYear || zone.dataset.vmYear;
      zone.addEventListener('dragover', (e) => {
        e.preventDefault();
        zone.classList.add('drag-over');
      });
      zone.addEventListener('dragleave', () => zone.classList.remove('drag-over'));
      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        zone.classList.remove('drag-over');
        const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) handleVideoFileForYear(year, file);
      });
    });

    // Raccourcis clavier globaux (Échap, Flèches Gauche/Droite)
    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const openModals = Array.from(document.querySelectorAll('.modal-backdrop.open'));
        if (openModals.length) {
          openModals.forEach((m) => closeModal(m.id));
          return;
        }
        if (isVoteOpen && isVoteOpen() && closeVote) closeVote();
        return;
      }

      if (isDossierOpen && isDossierOpen()) {
        if (e.key === 'ArrowLeft' && stepDossier) stepDossier(-1);
        if (e.key === 'ArrowRight' && stepDossier) stepDossier(1);
      } else if (getProgress && getProgress() >= 0.85 && !(isVoteOpen && isVoteOpen())) {
        if (e.key === 'ArrowLeft' && stepCarousel) stepCarousel(-1);
        if (e.key === 'ArrowRight' && stepCarousel) stepCarousel(1);
      }
    });

    restoreVideosAndProbeLocal(applyVideoToYear);
  }

  return {
    init,
    openModal,
    closeModal,
    openLightbox,
    isLightboxOpen,
    updateVideosCountUI,
    getVideoState: () => videoState
  };
}
