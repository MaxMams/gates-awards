/* =========================================================================
   UI CARROUSEL 3D — CARROUSEL INTERACTIF & FICHE SPLIT DOSSIER NOMINÉ
   ========================================================================= */

import { NOMINEES } from '../data/nominees.js';
import { savePhotoToDB, restoreNomineePhotos } from '../engine/storage.js';

const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

export function createCarousel({ openModal, showToast, isAct4Interactive, onPhotoUpdated, audio }) {
  const carouselStage = document.getElementById('nominee-carousel');
  const carActiveName = document.getElementById('car-active-name');
  const carActiveSub = document.getElementById('car-active-sub');
  const btnCarPrev = document.getElementById('btn-car-prev');
  const btnCarNext = document.getElementById('btn-car-next');
  const btnLoadPhotos = document.getElementById('btn-load-photos');
  const hiddenPhotoInput = document.getElementById('hidden-photo-input');
  const hiddenSinglePhotoInput = document.getElementById('hidden-single-photo-input');
  const btnDossierPrev = document.getElementById('btn-dossier-prev');
  const btnDossierNext = document.getElementById('btn-dossier-next');
  const btnDossierPhoto = document.getElementById('btn-dossier-photo');

  let activeDossierIdx = 0;
  let carouselIdx = 0;
  const nomineePhotoUrls = new Array(NOMINEES.length).fill(null);
  let carouselCards = [];

  function updatePhotosCountUI() {
    const loaded = nomineePhotoUrls.filter(Boolean).length;
    if (btnLoadPhotos) {
      btnLoadPhotos.textContent = `Mes photos (${loaded}/${NOMINEES.length})`;
    }
  }

  function applyPhotoToNominee(idx, url) {
    if (idx < 0 || idx >= NOMINEES.length) return;
    if (
      nomineePhotoUrls[idx] &&
      nomineePhotoUrls[idx].startsWith('blob:') &&
      nomineePhotoUrls[idx] !== url
    ) {
      URL.revokeObjectURL(nomineePhotoUrls[idx]);
    }
    nomineePhotoUrls[idx] = url;
    const card = carouselCards[idx];
    if (card) {
      const img = card.querySelector('.nom-card-photo');
      if (img) img.src = url;
      card.classList.add('has-photo');
    }
    updatePhotosCountUI();
    if (onPhotoUpdated) onPhotoUpdated(idx, url);
  }

  async function handleBatchPhotos(fileList) {
    const files = Array.from(fileList || []).filter((f) => f.type.startsWith('image/'));
    if (!files.length) return;
    const used = new Set();
    const unmatched = [];

    for (const file of files) {
      const low = (file.name || '').toLowerCase();
      let targetIdx = -1;
      for (let i = 0; i < NOMINEES.length; i++) {
        if (!used.has(i) && low.includes(NOMINEES[i].key)) {
          targetIdx = i;
          break;
        }
      }
      if (targetIdx !== -1) {
        used.add(targetIdx);
        applyPhotoToNominee(targetIdx, URL.createObjectURL(file));
        await savePhotoToDB(NOMINEES[targetIdx].key, file);
      } else {
        unmatched.push(file);
      }
    }

    let cursor = 0;
    for (const file of unmatched) {
      while (cursor < NOMINEES.length && used.has(cursor)) cursor++;
      if (cursor >= NOMINEES.length) break;
      used.add(cursor);
      applyPhotoToNominee(cursor, URL.createObjectURL(file));
      await savePhotoToDB(NOMINEES[cursor].key, file);
      cursor++;
    }

    showToast(`${files.length} photo${files.length > 1 ? 's' : ''} sauvegardée${files.length > 1 ? 's' : ''}`);
  }

  function updateLayout(viewportWidth = window.innerWidth) {
    if (!carouselCards.length) return;
    const total = NOMINEES.length;
    const phone = viewportWidth <= 600;
    const compact = viewportWidth < 680;
    const xStep = phone
      ? Math.round(viewportWidth * (viewportWidth < 380 ? 0.30 : 0.32))
      : compact
        ? 132
        : Math.min(205, viewportWidth * 0.145);

    carouselCards.forEach((card, i) => {
      let diff = i - carouselIdx;
      if (diff > total / 2) diff -= total;
      if (diff < -total / 2) diff += total;

      const abs = Math.abs(diff);
      const visible = abs <= (compact ? 2 : 3);
      const tx = diff * xStep;
      const tz = -abs * (phone ? 84 : compact ? 95 : 130);
      const rotY = clamp(-diff * (phone ? 16 : 18), -40, 40);
      const scale = abs === 0 ? 1 : Math.max(0.68, 1 - abs * 0.12);
      const opacity = !visible ? 0 : abs === 0 ? 1 : abs === 1 ? 0.84 : abs === 2 ? 0.50 : 0.24;

      card.style.transform = `translate3d(calc(-50% + ${tx.toFixed(1)}px), -50%, ${tz.toFixed(1)}px) rotateY(${rotY.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
      card.style.opacity = opacity.toFixed(3);
      card.style.zIndex = String(20 - abs);
      card.style.pointerEvents = visible ? '' : 'none';
      card.classList.toggle('is-active', abs === 0);
    });

    const cur = NOMINEES[carouselIdx];
    if (cur && carActiveName && carActiveSub) {
      carActiveName.textContent = cur.name;
      carActiveSub.textContent = cur.captionSub || cur.status;
    }
  }

  function step(delta) {
    carouselIdx = (carouselIdx + delta + NOMINEES.length) % NOMINEES.length;
    if (audio && audio.playSelectSfx) audio.playSelectSfx();
    updateLayout();
  }

  function openDossier(idx) {
    activeDossierIdx = (idx + NOMINEES.length) % NOMINEES.length;
    carouselIdx = activeDossierIdx;
    updateLayout();
    const n = NOMINEES[activeDossierIdx];

    const visualEl = document.getElementById('dossier-visual');
    const portraitEl = document.getElementById('dossier-portrait');
    const portraitImg = document.getElementById('dossier-portrait-img');
    const portraitMono = document.getElementById('dossier-portrait-monogram');
    const portraitMark = document.getElementById('dossier-portrait-mark');
    const portraitBadge = document.getElementById('dossier-portrait-badge');

    portraitEl.classList.remove('is-reigning', 'is-champion', 'has-photo');
    if (n.role === 'reigning') portraitEl.classList.add('is-reigning');
    else if (n.role === 'champion') portraitEl.classList.add('is-champion');

    portraitMono.textContent = n.name.charAt(0);
    portraitMark.textContent = n.role === 'reigning' ? '👑 01' : n.role === 'champion' ? `★ ${n.no}` : n.no;
    portraitBadge.textContent = n.role === 'reigning' ? 'TENANT 2025' : n.role === 'champion' ? 'CHAMPION' : 'NOMINÉ 2026';

    const photoUrl = nomineePhotoUrls[activeDossierIdx];
    if (photoUrl) {
      portraitImg.src = photoUrl;
      portraitImg.alt = n.name;
      portraitEl.classList.add('has-photo');
    } else {
      portraitImg.removeAttribute('src');
    }

    document.getElementById('dossier-no').textContent = n.status.toUpperCase();
    document.getElementById('dossier-name').textContent = n.name;
    document.getElementById('dossier-status').textContent = n.status;
    document.getElementById('dossier-mood').textContent = n.mood;
    document.getElementById('dossier-work').textContent = n.work;

    const bioEl = document.getElementById('dossier-bio');
    bioEl.innerHTML = '';
    n.bio.forEach((line, lineIdx) => {
      const p = document.createElement('p');
      p.className = 'dossier-reveal';
      p.style.transitionDelay = `${180 + lineIdx * 85}ms`;
      p.textContent = line;
      bioEl.appendChild(p);
    });

    const reveals = Array.from(document.querySelectorAll('#modal-dossier .dossier-reveal'));
    visualEl.classList.remove('anim-in');
    reveals.forEach((el) => {
      el.classList.remove('anim-in');
      if (el.dataset.stagger !== undefined) {
        el.style.transitionDelay = `${70 + Number(el.dataset.stagger) * 75}ms`;
      }
    });

    openModal('modal-dossier');

    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        visualEl.classList.add('anim-in');
        reveals.forEach((el) => el.classList.add('anim-in'));
      });
    });
  }

  function isDossierOpen() {
    const el = document.getElementById('modal-dossier');
    return Boolean(el && el.classList.contains('open'));
  }

  function stepDossier(delta) {
    if (audio && audio.playSelectSfx) audio.playSelectSfx();
    openDossier(activeDossierIdx + delta);
  }

  function buildCarousel() {
    if (!carouselStage) return;
    carouselStage.innerHTML = '';
    carouselCards = [];

    let dragStartX = 0;
    let dragStartY = 0;
    let dragging = false;
    let draggedEnough = false;

    NOMINEES.forEach((n, i) => {
      const card = document.createElement('div');
      card.className = 'nom-card';
      if (n.role === 'reigning') card.classList.add('is-reigning');
      else if (n.role === 'champion') card.classList.add('is-champion');

      const mark = n.role === 'reigning' ? '👑 01' : n.role === 'champion' ? `★ ${n.no}` : n.no;
      const badge = n.role === 'reigning' ? 'TENANT 2025' : n.role === 'champion' ? 'CHAMPION' : 'NOMINÉ';

      card.innerHTML = `
        <img class="nom-card-photo" alt="${n.name}" />
        <div class="nom-card-placeholder">
          <div class="nom-monogram">${n.name.charAt(0)}</div>
        </div>
        <div class="nom-card-grad"></div>
        <div class="nom-card-inner-frame"></div>
        <div class="nom-card-top">
          <span>${mark}</span>
          <span class="nom-card-badge">${badge}</span>
        </div>
        <div class="nom-card-bottom">
          <p class="nom-card-name">${n.name}</p>
          <p class="nom-card-role">${n.status}</p>
        </div>
      `;

      card.addEventListener('mouseenter', () => {
        if (!isAct4Interactive()) return;
        if (audio && audio.playHoverSfx) audio.playHoverSfx();
      });

      card.addEventListener('click', () => {
        if (!isAct4Interactive() || draggedEnough) return;
        if (audio && audio.playSelectSfx) audio.playSelectSfx();
        if (i === carouselIdx) {
          openDossier(i);
        } else {
          carouselIdx = i;
          updateLayout();
        }
      });

      carouselStage.appendChild(card);
      carouselCards.push(card);
    });

    carouselStage.addEventListener('pointerdown', (e) => {
      if (!isAct4Interactive()) return;
      dragging = true;
      draggedEnough = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
    });

    window.addEventListener('pointermove', (e) => {
      if (!dragging) return;
      const dx = e.clientX - dragStartX;
      const dy = e.clientY - dragStartY;
      const swipeStep = window.innerWidth <= 600 ? 28 : 38;
      if (Math.abs(dx) > swipeStep && Math.abs(dx) > Math.abs(dy)) {
        draggedEnough = true;
        step(dx < 0 ? 1 : -1);
        dragStartX = e.clientX;
        dragStartY = e.clientY;
      }
    });

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      setTimeout(() => { draggedEnough = false; }, 60);
    };

    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);

    updateLayout();
  }

  function init() {
    buildCarousel();

    if (btnCarPrev) btnCarPrev.addEventListener('click', () => step(-1));
    if (btnCarNext) btnCarNext.addEventListener('click', () => step(1));

    if (btnLoadPhotos && hiddenPhotoInput) {
      btnLoadPhotos.addEventListener('click', () => {
        hiddenPhotoInput.value = '';
        hiddenPhotoInput.click();
      });
      hiddenPhotoInput.addEventListener('change', (e) => {
        if (e.target.files && e.target.files.length) handleBatchPhotos(e.target.files);
      });
    }

    if (btnDossierPrev) btnDossierPrev.addEventListener('click', () => stepDossier(-1));
    if (btnDossierNext) btnDossierNext.addEventListener('click', () => stepDossier(1));

    if (btnDossierPhoto && hiddenSinglePhotoInput) {
      btnDossierPhoto.addEventListener('click', () => {
        hiddenSinglePhotoInput.value = '';
        hiddenSinglePhotoInput.click();
      });
      hiddenSinglePhotoInput.addEventListener('change', async (e) => {
        const file = e.target.files && e.target.files[0];
        if (!file) return;
        const url = URL.createObjectURL(file);
        applyPhotoToNominee(activeDossierIdx, url);
        await savePhotoToDB(NOMINEES[activeDossierIdx].key, file);

        const portraitEl = document.getElementById('dossier-portrait');
        const portraitImg = document.getElementById('dossier-portrait-img');
        if (portraitEl && portraitImg) {
          portraitImg.src = url;
          portraitEl.classList.add('has-photo');
        }
        showToast(`Photo de ${NOMINEES[activeDossierIdx].name} enregistrée`);
      });
    }

    restoreNomineePhotos(applyPhotoToNominee);
  }

  return {
    init,
    updateLayout,
    step,
    openDossier,
    isDossierOpen,
    stepDossier,
    getPhotoUrls: () => nomineePhotoUrls
  };
}
