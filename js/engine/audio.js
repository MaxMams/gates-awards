/* =========================================================================
   MOTEUR AUDIO — SYNTHÉTISEUR WEB AUDIO API (AMBIANCE, SWELLS, BASS DROP)
   ========================================================================= */

export function createAudioEngine({ btnAudio, audioLabel, showToast }) {
  const sound = {
    enabled: false,
    ctx: null,
    master: null,
    filter: null,
    osc1: null,
    osc2: null
  };

  function initAudioContext() {
    if (sound.ctx) return;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      if (showToast) showToast('Audio non supporté par ce navigateur');
      return;
    }

    const ctx = new AudioCtx();
    const master = ctx.createGain();
    master.gain.value = 0.0001;

    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 240;
    filter.Q.value = 1.4;

    const osc1 = ctx.createOscillator();
    osc1.type = 'sine';
    osc1.frequency.value = 55;

    const osc2 = ctx.createOscillator();
    osc2.type = 'triangle';
    osc2.frequency.value = 82.41;

    const g2 = ctx.createGain();
    g2.gain.value = 0.35;

    osc1.connect(filter);
    osc2.connect(g2);
    g2.connect(filter);
    filter.connect(master);
    master.connect(ctx.destination);

    osc1.start();
    osc2.start();

    sound.ctx = ctx;
    sound.master = master;
    sound.filter = filter;
    sound.osc1 = osc1;
    sound.osc2 = osc2;
  }

  function updateLabel(viewportWidth = window.innerWidth) {
    if (!audioLabel) return;
    if (viewportWidth <= 480) {
      audioLabel.textContent = sound.enabled ? 'Son On' : 'Son Off';
    } else {
      audioLabel.textContent = sound.enabled ? 'Son : On' : 'Son : Off';
    }
  }

  function playChapterSwell(pitchMult = 1) {
    if (!sound.enabled || !sound.ctx) return;
    const now = sound.ctx.currentTime;
    const osc = sound.ctx.createOscillator();
    const gain = sound.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(165 * pitchMult, now);
    osc.frequency.exponentialRampToValueAtTime(220 * pitchMult, now + 0.45);
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.08, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.75);
    osc.connect(gain);
    gain.connect(sound.ctx.destination);
    osc.start(now);
    osc.stop(now + 0.8);
  }

  function playBoomBassDrop() {
    if (!sound.enabled || !sound.ctx) return;
    const now = sound.ctx.currentTime;

    const sub = sound.ctx.createOscillator();
    const subGain = sound.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(125, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 1.15);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.38, now + 0.03);
    subGain.gain.exponentialRampToValueAtTime(0.0001, now + 1.5);
    sub.connect(subGain);
    subGain.connect(sound.ctx.destination);
    sub.start(now);
    sub.stop(now + 1.55);

    [220, 277.18, 329.63, 440].forEach((freq, i) => {
      const o = sound.ctx.createOscillator();
      const g = sound.ctx.createGain();
      o.type = 'triangle';
      o.frequency.setValueAtTime(freq, now + 0.04 + i * 0.025);
      g.gain.setValueAtTime(0.0001, now + 0.04);
      g.gain.linearRampToValueAtTime(0.055, now + 0.14);
      g.gain.exponentialRampToValueAtTime(0.0001, now + 1.85);
      o.connect(g);
      g.connect(sound.ctx.destination);
      o.start(now + 0.04);
      o.stop(now + 1.9);
    });
  }

  function setFilterCutoff(freq) {
    if (!sound.enabled || !sound.filter || !sound.ctx) return;
    sound.filter.frequency.setTargetAtTime(freq, sound.ctx.currentTime, 0.08);
  }

  function toggle() {
    initAudioContext();
    if (!sound.ctx) return;
    if (sound.ctx.state === 'suspended') {
      sound.ctx.resume().catch(() => {});
    }
    sound.enabled = !sound.enabled;
    const now = sound.ctx.currentTime;
    sound.master.gain.cancelScheduledValues(now);
    sound.master.gain.setTargetAtTime(sound.enabled ? 0.14 : 0.0001, now, 0.18);

    if (btnAudio) {
      btnAudio.classList.toggle('is-active', sound.enabled);
      btnAudio.setAttribute('aria-pressed', String(sound.enabled));
    }
    updateLabel();
    if (sound.enabled) playChapterSwell(1.0);
  }

  if (btnAudio) {
    btnAudio.addEventListener('click', toggle);
  }

  return {
    toggle,
    playChapterSwell,
    playBoomBassDrop,
    setFilterCutoff,
    updateLabel,
    isEnabled: () => sound.enabled
  };
}
