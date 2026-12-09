// audio.js — every sound in Neon Harbor Pinball is synthesized with the
// Web Audio API. No audio files ship with the game, so nothing is fetched
// and the table stays silent until the player first interacts (browsers
// require a gesture before sound may start).

export function makeAudio() {
  const state = {
    ctx: null,
    master: null,
    muted: false,
    musicTimer: 0,
    musicStep: 0,
  };

  // Create the audio context on the first user gesture. Calling this from a
  // key or pointer handler is what lets the browser allow sound at all.
  function ensure() {
    if (state.ctx) {
      if (state.ctx.state === 'suspended') state.ctx.resume().catch(() => {});
      return state.ctx !== null;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return false;
      state.ctx = new AC();
      state.master = state.ctx.createGain();
      state.master.gain.value = state.muted ? 0 : 0.35;
      state.master.connect(state.ctx.destination);
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, duration, type, volume, slideTo) {
    if (!ensure() || state.muted || !state.ctx) return;
    const t0 = state.ctx.currentTime;
    const osc = state.ctx.createOscillator();
    const gain = state.ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, t0);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + duration);
    gain.gain.setValueAtTime(volume || 0.5, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    osc.connect(gain);
    gain.connect(state.master);
    osc.start(t0);
    osc.stop(t0 + duration + 0.02);
  }

  function noise(duration, volume, filterFreq) {
    if (!ensure() || state.muted || !state.ctx) return;
    const t0 = state.ctx.currentTime;
    const len = Math.max(1, Math.floor(state.ctx.sampleRate * duration));
    const buffer = state.ctx.createBuffer(1, len, state.ctx.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = state.ctx.createBufferSource();
    src.buffer = buffer;
    const filter = state.ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = filterFreq || 1200;
    const gain = state.ctx.createGain();
    gain.gain.setValueAtTime(volume || 0.4, t0);
    gain.gain.exponentialRampToValueAtTime(0.001, t0 + duration);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(state.master);
    src.start(t0);
  }

  return {
    state,
    ensure,
    setMuted(muted) {
      state.muted = muted;
      if (state.master) state.master.gain.value = muted ? 0 : 0.35;
    },
    flipper() {
      tone(180, 0.07, 'square', 0.25, 90);
      noise(0.05, 0.15, 900);
    },
    bumper() {
      tone(320, 0.16, 'sine', 0.6, 720);
      tone(640, 0.1, 'triangle', 0.25, 900);
    },
    slingshot() {
      tone(140, 0.08, 'sawtooth', 0.3, 220);
    },
    target() {
      tone(880, 0.09, 'triangle', 0.5, 1320);
    },
    rollover() {
      tone(660, 0.12, 'sine', 0.45, 990);
      tone(990, 0.14, 'sine', 0.3, 1320);
    },
    spinner() {
      tone(1200, 0.05, 'square', 0.18, 1600);
    },
    ramp() {
      tone(440, 0.35, 'sine', 0.4, 1320);
    },
    launch() {
      noise(0.25, 0.3, 2400);
      tone(220, 0.25, 'sawtooth', 0.2, 660);
    },
    drain() {
      tone(330, 0.5, 'sine', 0.4, 55);
    },
    multiball() {
      [523, 659, 784, 1047].forEach((f, i) => {
        setTimeout(() => tone(f, 0.22, 'triangle', 0.45), i * 90);
      });
    },
    gameOver() {
      [392, 330, 262, 196].forEach((f, i) => {
        setTimeout(() => tone(f, 0.3, 'triangle', 0.4), i * 160);
      });
    },
    // A quiet bass pulse under play: two notes alternating, one bar apart.
    // Called once a second from the game loop while a ball is in play.
    musicTick() {
      if (!ensure() || state.muted || !state.ctx) return;
      const notes = [110, 110, 130.8, 98];
      const f = notes[state.musicStep % notes.length];
      state.musicStep += 1;
      tone(f, 0.5, 'sine', 0.12);
      tone(f * 2, 0.3, 'sine', 0.05);
    },
  };
}
