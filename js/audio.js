// Âm thanh tự tổng hợp bằng WebAudio, không cần file.
let ctx = null, master = null, musicGain = null, muted = localStorage.getItem('sbu.mute') === '1';
function ac() {
  if (!ctx) {
    const C = window.AudioContext || window.webkitAudioContext; if (!C) return null;
    ctx = new C(); master = ctx.createGain(); master.gain.value = muted ? 0 : 0.5; master.connect(ctx.destination);
    musicGain = ctx.createGain(); musicGain.gain.value = 0.16; musicGain.connect(master);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
}
addEventListener('pointerdown', ac, { once: true });
addEventListener('keydown', ac, { once: true });

export const isMuted = () => muted;
export function setMuted(v) { muted = v; localStorage.setItem('sbu.mute', v ? '1' : '0'); if (master) master.gain.value = v ? 0 : 0.5; }

function tone(f, dur, { type = 'sine', vol = 0.3, slide = 0, delay = 0, out } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay, o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t);
  if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(30, f + slide), t + dur);
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(out || master); o.start(t); o.stop(t + dur + 0.05);
}
function noise(dur, { vol = 0.2, freq = 1200, q = 1, delay = 0, type = 'bandpass' } = {}) {
  const c = ac(); if (!c) return;
  const t = c.currentTime + delay, n = Math.floor(c.sampleRate * dur), b = c.createBuffer(1, n, c.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain();
  s.buffer = b; f.type = type; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t);
}

export const SFX = {
  step() { noise(0.05, { vol: 0.04, freq: 900 }); },
  ui() { tone(660, 0.08, { type: 'triangle', vol: 0.15 }); },
  tick() { tone(880, 0.05, { type: 'square', vol: 0.05 }); },
  pick() { [784, 988, 1319].forEach((f, i) => tone(f, 0.18, { type: 'triangle', vol: 0.18, delay: i * 0.06 })); },
  feather() { tone(1175, 0.12, { type: 'sine', vol: 0.15 }); tone(1568, 0.2, { type: 'sine', vol: 0.12, delay: 0.07 }); },
  lever() { noise(0.12, { vol: 0.2, freq: 400 }); tone(220, 0.2, { type: 'square', vol: 0.06, slide: -80 }); },
  open() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.3, { type: 'triangle', vol: 0.15, delay: i * 0.09 })); },
  wrong() { tone(180, 0.25, { type: 'sawtooth', vol: 0.08 }); tone(150, 0.3, { type: 'sawtooth', vol: 0.08, delay: 0.12 }); },
  bump() { tone(110, 0.12, { type: 'sine', vol: 0.25, slide: -40 }); },
  fall() { tone(600, 0.8, { type: 'sine', vol: 0.15, slide: -520 }); },
  mark() { tone(523, 0.1, { type: 'triangle', vol: 0.12 }); tone(784, 0.12, { type: 'triangle', vol: 0.1, delay: 0.06 }); },
  flare() { noise(0.6, { vol: 0.15, freq: 2500, q: 0.5 }); tone(300, 0.5, { slide: 900, vol: 0.06 }); tone(1568, 0.6, { type: 'triangle', vol: 0.1, delay: 0.5 }); },
  heart() { tone(988, 0.12, { type: 'sine', vol: 0.12 }); tone(1319, 0.2, { type: 'sine', vol: 0.12, delay: 0.1 }); },
  meet() { [523, 659, 784, 1047, 784, 1047, 1319].forEach((f, i) => tone(f, 0.5, { type: 'triangle', vol: 0.14, delay: i * 0.13 })); },
  burner() { noise(0.25, { vol: 0.1, freq: 300, q: 0.7, type: 'lowpass' }); },
  hit() { noise(0.4, { vol: 0.35, freq: 200, type: 'lowpass' }); tone(90, 0.4, { vol: 0.2, slide: -40 }); },
  thunder() { noise(1.4, { vol: 0.25, freq: 120, type: 'lowpass' }); },
  hook() { tone(400, 0.15, { type: 'square', vol: 0.05, slide: 400 }); },
  win() { [523, 659, 784, 1047, 1319, 1568].forEach((f, i) => tone(f, 0.6, { type: 'triangle', vol: 0.15, delay: i * 0.15 })); },
};

// Nhạc hộp lặp lại nhẹ nhàng. day=giọng sáng, night=giọng trầm, sky=bay
let musicT = 0, musicOn = false, mood = 'day';
const SCALE = { day: [523, 587, 659, 784, 880, 1047], night: [440, 523, 587, 659, 784, 880], sky: [392, 440, 523, 587, 659, 784] };
export function music(m) {
  mood = m; if (musicOn) return; musicOn = true;
  let i = 0;
  const step = () => {
    if (!musicOn) return;
    const c = ac();
    if (c && !muted) {
      const s = SCALE[mood] || SCALE.day, pat = [0, 2, 4, 2, 5, 4, 2, 1, 0, 3, 4, 3, 2, 1, 2, 0];
      const f = s[pat[i % pat.length]] * (mood === 'night' ? 0.5 : 1);
      tone(f, 1.2, { type: 'sine', vol: 0.5, out: musicGain });
      if (i % 4 === 0) tone(f / 2, 2, { type: 'triangle', vol: 0.35, out: musicGain });
      i++;
    }
    musicT = setTimeout(step, 520);
  };
  step();
}
export function stopMusic() { musicOn = false; clearTimeout(musicT); }
