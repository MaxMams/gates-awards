/* =========================================================================
   POINT D'ENTRÉE — GÂTÉS AWARDS 2026 · ÉDITION 4 (ES MODULES)
   ========================================================================= */

import { createWebGLEngine } from './engine/webgl.js';
import { createAudioEngine } from './engine/audio.js';
import { createModalsManager, showToast } from './ui/modals.js';
import { createCarousel } from './ui/carousel.js';
import { createVoteManager } from './ui/vote.js';
import { createAdminManager } from './ui/admin.js';
import { createCeremonyManager } from './ui/ceremony.js';
import { createTimeline } from './ui/timeline.js';

function bootstrap() {
  let timeline = null;
  let carousel = null;
  let vote = null;
  let admin = null;
  let ceremony = null;

  const webgl = createWebGLEngine({
    webglCanvas: document.getElementById('bg-webgl'),
    fallbackBg: document.getElementById('bg-fallback'),
    dustCanvas: document.getElementById('dust-canvas')
  });

  const audio = createAudioEngine({
    btnAudio: document.getElementById('btn-audio'),
    audioLabel: document.getElementById('audio-label'),
    showToast
  });

  const modals = createModalsManager({
    onReplayIntro: () => timeline && timeline.replayIntro(),
    isVoteOpen: () => Boolean(vote && vote.isOpen()),
    closeVote: () => vote && vote.close(),
    isDossierOpen: () => Boolean(carousel && carousel.isDossierOpen()),
    stepDossier: (delta) => carousel && carousel.stepDossier(delta),
    stepCarousel: (delta) => carousel && carousel.step(delta),
    getProgress: () => (timeline ? timeline.getProgress() : 0)
  });

  carousel = createCarousel({
    openModal: modals.openModal,
    showToast,
    isAct4Interactive: () => Boolean(timeline && timeline.isAct4Interactive()),
    onPhotoUpdated: () => vote && vote.refreshIfOpen()
  });

  ceremony = createCeremonyManager({
    getNomineePhotoUrls: () => carousel.getPhotoUrls(),
    showToast
  });

  admin = createAdminManager({
    getNomineePhotoUrls: () => carousel.getPhotoUrls(),
    showToast,
    onVoteChanged: () => vote && vote.syncSealedState(),
    onLaunchCeremony: ({ demo = false } = {}) => {
      if (admin) admin.closeAdminDashboard();
      if (ceremony) ceremony.open({ demo });
    }
  });

  vote = createVoteManager({
    getNomineePhotoUrls: () => carousel.getPhotoUrls(),
    showToast,
    onVoteSubmitted: () => admin && admin.refreshAdminData(),
    onOpenPublicResults: () => {
      if (vote) vote.close();
      if (admin) admin.openPublicResults();
    }
  });

  timeline = createTimeline({
    webgl,
    audio,
    modals,
    carousel,
    vote,
    showToast
  });

  document.getElementById('btn-launch-ceremony-hub')?.addEventListener('click', () => {
    ceremony.open({ demo: false });
  });

  modals.init();
  carousel.init();
  vote.init();
  admin.init();
  ceremony.init();
  timeline.init();
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', bootstrap);
} else {
  bootstrap();
}
