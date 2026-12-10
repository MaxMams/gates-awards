/* =========================================================================
   POINT D'ENTRÉE — GÂTÉS AWARDS 2026 · ÉDITION 4 (ES MODULES)
   ========================================================================= */

import { createWebGLEngine } from './engine/webgl.js';
import { createAudioEngine } from './audio.js';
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
  window.__gatesAudio = audio;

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
    audio,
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
    onLaunchCeremony: ({ demo = false, startAtFinale = false } = {}) => {
      if (admin) admin.closeAdminDashboard();
      if (ceremony) ceremony.open({ demo, startAtFinale });
    },
    onLaunchDemoVote: () => {
      if (admin) admin.closeAdminDashboard();
      if (timeline && timeline.isScrollLocked && timeline.isScrollLocked()) {
        timeline.skipIntroToHub();
      }
      if (vote) vote.open({ demo: true, skipIntro: true });
    }
  });

  vote = createVoteManager({
    getNomineePhotoUrls: () => carousel.getPhotoUrls(),
    showToast,
    audio,
    onVoteSubmitted: () => admin && admin.refreshAdminData(),
    onOpenPublicResults: () => {
      if (vote) vote.close();
      if (admin) admin.openPublicResults();
    },
    onLaunchDemoCeremony: ({ startAtFinale = true } = {}) => {
      if (vote) vote.close();
      if (ceremony) ceremony.open({ demo: true, startAtFinale });
    },
    onAutoResumeDraft: () => {
      if (timeline && timeline.prepareForVoteResume) {
        timeline.prepareForVoteResume();
      }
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

  // Modale Mode Démo complet (Vote bac à sable + Cérémonie / Finale simulée)
  const openDemoLauncher = () => {
    audio.playSelectSfx();
    modals.openModal('modal-demo-launcher');
  };

  document.getElementById('btn-nav-demo')?.addEventListener('click', openDemoLauncher);
  document.getElementById('btn-hub-demo')?.addEventListener('click', openDemoLauncher);

  document.getElementById('btn-demo-launch-vote')?.addEventListener('click', () => {
    audio.playConfirmSfx();
    modals.closeModal('modal-demo-launcher');
    if (timeline && timeline.isScrollLocked()) {
      timeline.skipIntroToHub();
    }
    audio.setAudioScene('VOTE');
    vote.open({ demo: true, skipIntro: true });
  });

  document.getElementById('btn-demo-launch-ceremony')?.addEventListener('click', () => {
    audio.playConfirmSfx();
    modals.closeModal('modal-demo-launcher');
    if (timeline && timeline.isScrollLocked()) {
      timeline.skipIntroToHub();
    }
    ceremony.open({ demo: true, startAtFinale: false });
  });

  document.getElementById('btn-demo-launch-finale')?.addEventListener('click', () => {
    audio.playConfirmSfx();
    modals.closeModal('modal-demo-launcher');
    if (timeline && timeline.isScrollLocked()) {
      timeline.skipIntroToHub();
    }
    ceremony.open({ demo: true, startAtFinale: true });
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
