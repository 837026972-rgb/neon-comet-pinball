// Synthesized sound: every effect is an oscillator or filtered noise built
// with WebAudio, so the game ships no audio files. A quiet bass pulse loops
// under play. Everything is behind a mute toggle (M) and starts only after
// the first user gesture, as browsers require.

export function createAudio() {
  const audio = {
    ctx: null,
    master: null,
    muted: false,
    musicTimer: null,
    musicStep: 0,
    enabled: false,
  };

  /** Create the context on first gesture; safe to call repeatedly. */
  function ensure() {
    if (audio.ctx) {
      if (audio.ctx.state === 'suspended') audio.ctx.resume().catch(() => {});
      return true;
    }
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return false;
      audio.ctx = new Ctx();
      audio.master = audio.ctx.createGain();
      audio.master.gain.value = audio.muted ? 0 : 0.5;
      audio.master.connect(audio.ctx.destination);
      audio.enabled = true;
      return true;
    } catch {
      return false;
    }
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (!audio.ctx || audio.muted) return;
    try {
      const t0 = audio.ctx.currentTime;
      const osc = audio.ctx.createOscillator();
      const gain = audio.ctx.createGain();
      osc.type = type;
      osc.frequency.setValueAtTime(freq, t0);
      if (slideTo) osc.frequency.exponentialRampToValueAtTime(Math.max(20, slideTo), t0 + dur);
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      osc.connect(gain);
      gain.connect(audio.master);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
    } catch {
      // Sound is garnish: a failure here must never stop the game.
    }
  }

  function noise(dur, vol, filterFreq, slideTo) {
    if (!audio.ctx || audio.muted) return;
    try {
      const t0 = audio.ctx.currentTime;
      const len = Math.max(1, Math.floor(audio.ctx.sampleRate * dur));
      const buffer = audio.ctx.createBuffer(1, len, audio.ctx.sampleRate);
      const data = buffer.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
      const src = audio.ctx.createBufferSource();
      src.buffer = buffer;
      const filter = audio.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.setValueAtTime(filterFreq, t0);
      if (slideTo) filter.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
      filter.Q.value = 1.2;
      const gain = audio.ctx.createGain();
      gain.gain.setValueAtTime(vol, t0);
      gain.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
      src.connect(filter);
      filter.connect(gain);
      gain.connect(audio.master);
      src.start(t0);
    } catch {
      // See above.
    }
  }

  const sfx = {
    unlock() {
      ensure();
    },
    flipper() {
      tone(190, 0.05, 'square', 0.16, 120);
    },
    bumper() {
      tone(320, 0.14, 'sine', 0.32, 85);
      noise(0.05, 0.12, 1800);
    },
    sling() {
      tone(140, 0.07, 'sawtooth', 0.2, 90);
    },
    target() {
      tone(880, 0.09, 'triangle', 0.28, 880);
    },
    rollover() {
      tone(1320, 0.12, 'sine', 0.24, 1320);
      tone(1760, 0.14, 'sine', 0.14, 1760);
    },
    ramp() {
      noise(0.55, 0.2, 500, 3800);
    },
    launch() {
      tone(120, 0.3, 'sine', 0.3, 520);
    },
    drain() {
      tone(392, 0.16, 'triangle', 0.26, 392);
      setTimeout(() => tone(311, 0.16, 'triangle', 0.26, 311), 130);
      setTimeout(() => tone(233, 0.3, 'triangle', 0.26, 220), 260);
    },
    jackpot() {
      [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.22, 'triangle', 0.3, f), i * 95));
    },
    skill() {
      [784, 988, 1175].forEach((f, i) => setTimeout(() => tone(f, 0.16, 'sine', 0.26, f), i * 70));
    },
    multiball() {
      [392, 523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, 0.2, 'square', 0.16, f), i * 80));
    },
    tilt() {
      tone(110, 0.5, 'sawtooth', 0.3, 55);
    },
    gameOver() {
      [523, 440, 349, 262].forEach((f, i) => setTimeout(() => tone(f, 0.28, 'triangle', 0.26, f), i * 170));
    },
    start() {
      [262, 392, 523].forEach((f, i) => setTimeout(() => tone(f, 0.14, 'triangle', 0.24, f), i * 80));
    },
  };

  /** A quiet 8-step bass pulse, 112 BPM, under play. */
  const BASS_LINE = [55, 0, 55, 65.41, 0, 55, 82.41, 73.42];
  function musicTick() {
    if (!audio.ctx || audio.muted || !audio.enabled) return;
    const freq = BASS_LINE[audio.musicStep % BASS_LINE.length];
    if (freq) tone(freq, 0.24, 'triangle', 0.1, freq);
    audio.musicStep += 1;
  }
  function startMusic() {
    if (audio.musicTimer || !ensure()) return;
    audio.musicTimer = setInterval(musicTick, 268); // 8 steps at ~112 BPM
  }
  function stopMusic() {
    if (audio.musicTimer) {
      clearInterval(audio.musicTimer);
      audio.musicTimer = null;
    }
  }

  return {
    sfx,
    startMusic,
    stopMusic,
    toggleMute() {
      audio.muted = !audio.muted;
      if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.5;
      return audio.muted;
    },
    isMuted() {
      return audio.muted;
    },
  };
}
