// All sound is synthesised live with the Web Audio API: a felt piano, a music
// box, soft bells, a string pad and a crackling fire. Nothing is downloaded,
// so there is nothing copyrighted to play.
import { SONGS } from './songs.js';

const PC = { C: 0, 'C#': 1, Db: 1, D: 2, 'D#': 3, Eb: 3, E: 4, F: 5, 'F#': 6, Gb: 6, G: 7, 'G#': 8, Ab: 8, A: 9, 'A#': 10, Bb: 10, B: 11 };
const QUAL = { '': [0, 4, 7], m: [0, 3, 7], 7: [0, 4, 7, 10], m7: [0, 3, 7, 10], maj7: [0, 4, 7, 11], dim: [0, 3, 6], sus4: [0, 5, 7] };

export function noteToMidi(s) {
  const m = /^([A-G])([#b]?)(-?\d)$/.exec(s);
  if (!m) throw new Error(`Bad note ${s}`);
  return 12 * (Number(m[3]) + 1) + PC[m[1] + m[2]];
}
const mtof = (m) => 440 * Math.pow(2, (m - 69) / 12);

function parseMelody(str) {
  return str.replace(/\|/g, ' ').trim().split(/\s+/).map((tok) => {
    const [n, d] = tok.split(':');
    return { midi: n === 'R' ? null : noteToMidi(n), dur: parseFloat(d) };
  });
}
function parseChords(str, bpb) {
  const out = [];
  let t = 0;
  for (const bar of str.split('|')) {
    const toks = bar.trim().split(/\s+/);
    const even = bpb / toks.length;
    for (const tok of toks) {
      const [sym, d] = tok.split(':');
      const dur = d ? parseFloat(d) : even;
      out.push({ t, sym, dur });
      t += dur;
    }
  }
  return out;
}
function chordInfo(sym) {
  const m = /^([A-G][#b]?)(.*)$/.exec(sym);
  return { pc: PC[m[1]], ints: QUAL[m[2]] ?? QUAL[''] };
}
function voicing(sym, oct = 4) {
  const { pc, ints } = chordInfo(sym);
  const base = 12 * (oct + 1);
  let notes = ints.map((i) => base + ((pc + i) % 12));
  notes.sort((a, b) => a - b);
  // Keep the chord compact under the melody.
  return notes.map((n) => (n > base + 9 ? n - 12 : n)).sort((a, b) => a - b);
}

function mulberry(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Turns a chart into timed note events (in beats), then into seconds.
export function arrange(song, seed = 1) {
  const r = mulberry(seed);
  const bpb = song.bpb, pickup = song.pickup || 0;
  const mel = parseMelody(song.melody);
  const chords = parseChords(song.chords, bpb);
  const form = chords.reduce((s, c) => s + c.dur, 0);
  const melBeats = mel.reduce((s, n) => s + n.dur, 0) - pickup;
  if (Math.abs(melBeats - form) > 1e-6) console.warn(`${song.title}: melody ${melBeats} beats vs chords ${form}`);
  const ev = [];
  const intro = bpb * 2;
  const songOct = song.oct || 0;

  const accompany = (segs, base, style, velK = 1) => {
    for (const c of segs) {
      const s = base + c.t;
      const { pc, ints } = chordInfo(c.sym);
      let bass = 36 + pc; if (bass < 40) bass += 12;
      ev.push({ t: s, type: 'bass', midi: bass, dur: c.dur, vel: 0.5 * velK });
      let rA = 48 + pc; if (rA > 52) rA -= 12;
      const third = ints[1], fifth = ints[2], sev = ints[3];
      if (style === 'arp') {
        const pat = bpb === 3
          ? [null, rA + fifth, rA + 12, rA + 12 + third, rA + 12 + fifth, rA + 12 + third]
          : [null, rA + fifth, rA + 12, rA + 12 + third, rA + 12 + fifth, rA + 12 + (sev ?? 12), rA + 12 + third, rA + fifth];
        for (let k = 0; k * 0.5 < c.dur - 1e-6; k++) {
          const n = pat[k % pat.length];
          if (n == null) continue;
          ev.push({ t: s + k * 0.5, type: 'piano', midi: n, dur: Math.min(1.5, c.dur - k * 0.5 + 0.5), vel: (k % 2 ? 0.26 : 0.34) * velK });
        }
      } else if (style === 'block') {
        const v = voicing(c.sym, 4);
        const hits = bpb === 4 && c.dur >= 4 ? [0, 2] : [0];
        for (const h of hits) v.forEach((n, i) => ev.push({ t: s + h + 1 + i * 0.03, type: 'piano', midi: n - 12 + (n < 60 ? 12 : 0), dur: Math.min(2, c.dur - h), vel: 0.22 * velK }));
      } else if (style === 'waltz') {
        const v = voicing(c.sym, 4).map((n) => (n >= 67 ? n - 12 : n));
        for (let b = 1; b < c.dur - 1e-6; b++) v.forEach((n) => ev.push({ t: s + b, type: 'piano', midi: n, dur: 0.8, vel: 0.2 * velK }));
      }
    }
  };

  // Intro: two bars on the home chord.
  accompany([{ t: 0, sym: chords[0].sym, dur: bpb }, { t: bpb, sym: chords[0].sym, dur: bpb }], 0, 'arp', 0.85);
  ev.push({ t: 0, type: 'pad', midis: voicing(chords[0].sym, 4), dur: intro, vel: 0.45 });
  ev.push({ t: 0.02, type: 'bell', midi: voicing(chords[0].sym, 6)[2], vel: 0.35 });

  song.passes.forEach((p, pi) => {
    const base = intro + pi * form;
    let t = base - pickup;
    const lastPass = pi === song.passes.length - 1;
    mel.forEach((n, i) => {
      let dur = n.dur;
      if (i === mel.length - 1) dur = lastPass ? dur + bpb : Math.min(dur, base + form - pickup - t);
      if (n.midi !== null) {
        ev.push({ t, type: p.voice, midi: n.midi + 12 * (p.oct + songOct), dur: Math.max(0.25, dur * 0.96), vel: (p.vel ?? 0.78) * (0.92 + r() * 0.12), mel: true });
      }
      t += n.dur;
    });
    accompany(chords, base, p.acc);
    if (p.pad) chords.forEach((c) => ev.push({ t: base + c.t, type: 'pad', midis: voicing(c.sym, 4), dur: c.dur, vel: 0.42 }));
    if (p.bells) {
      chords.forEach((c, ci) => {
        if (c.t % (bpb * 2) === 0 && r() < 0.75) {
          const v = voicing(c.sym, 6);
          ev.push({ t: base + c.t + (ci % 2 ? 0.5 : 0), type: 'bell', midi: v[Math.floor(r() * v.length)], vel: 0.25 });
        }
      });
    }
    if (p.sleigh) for (let b = 1; b < form; b += 2) ev.push({ t: base + b, type: 'sleigh', vel: 0.35 + r() * 0.15 });
  });

  // Outro: a slow rolled tonic chord.
  const end = intro + song.passes.length * form;
  const last = chords[chords.length - 1].sym;
  const roll = [...voicing(last, 3), ...voicing(last, 4)];
  roll.forEach((n, i) => ev.push({ t: end + i * 0.22, type: 'piano', midi: n, dur: 6, vel: 0.3 }));
  ev.push({ t: end, type: 'pad', midis: voicing(last, 4), dur: bpb * 3, vel: 0.45 });
  ev.push({ t: end + roll.length * 0.22, type: 'bell', midi: voicing(last, 6)[0] + 12, vel: 0.3 });
  ev.push({ t: end, type: 'bass', midi: 36 + chordInfo(last).pc + (chordInfo(last).pc < 4 ? 12 : 0), dur: bpb * 3, vel: 0.45 });

  // Beats to seconds, with a gentle ritardando over the last bars.
  const spb = 60 / song.bpm;
  const ritStart = end - bpb * 2, ritLen = bpb * 5;
  const sec = (b) => b * spb + (b > ritStart ? spb * 0.6 * Math.pow(b - ritStart, 2) / ritLen : 0);
  for (const e of ev) {
    e.sec = Math.max(0, sec(e.t) + (r() - 0.5) * 0.014 - (e.mel ? 0.006 : 0));
    e.durSec = e.dur ? sec(e.t + e.dur) - sec(e.t) : 0;
  }
  ev.sort((a, b) => a.sec - b.sec);
  return { events: ev, duration: sec(end + bpb * 3) + 2 };
}

export class AudioEngine {
  constructor(ctx) {
    this.ctx = ctx || new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'playback' });
    const c = this.ctx;
    this.master = c.createGain();
    this.master.gain.value = 0.9;
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -16; comp.knee.value = 14; comp.ratio.value = 3; comp.attack.value = 0.012; comp.release.value = 0.35;
    comp.connect(this.master);
    this.master.connect(c.destination);

    this.music = c.createGain();
    this.music.gain.value = 0.8;
    const warm = c.createBiquadFilter();
    warm.type = 'lowpass'; warm.frequency.value = 7000; warm.Q.value = 0.4;
    this.music.connect(warm);
    const dry = c.createGain(); dry.gain.value = 0.85;
    warm.connect(dry); dry.connect(comp);
    const reverb = c.createConvolver();
    reverb.buffer = this.impulse(3.4);
    const wet = c.createGain(); wet.gain.value = 0.5;
    warm.connect(reverb); reverb.connect(wet); wet.connect(comp);

    this.fireBus = c.createGain();
    this.fireBus.gain.value = 0.85;
    this.fireBus.connect(comp);
    this.windBus = c.createGain();
    this.windBus.gain.value = 0.9;
    this.windBus.connect(comp);

    this.white = this.noiseBuffer(3, 'white');
    this.brown = this.noiseBuffer(4, 'brown');
    this.crackles = Array.from({ length: 18 }, (_, i) => this.crackleBuffer(i));
    const harm = [0, 1, 0.42, 0.2, 0.11, 0.06, 0.035, 0.02, 0.012];
    this.pianoWave = c.createPeriodicWave(new Float32Array(harm.length), new Float32Array(harm));
  }

  impulse(seconds) {
    const c = this.ctx, sr = c.sampleRate, len = Math.floor(sr * seconds);
    const buf = c.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const d = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const t = i / len;
        const a = 0.6 - 0.5 * t; // darker as it decays
        lp += a * (Math.random() * 2 - 1 - lp);
        const fadeIn = Math.min(1, i / (sr * 0.012));
        d[i] = lp * Math.pow(1 - t, 2.6) * fadeIn * 0.9;
      }
    }
    return buf;
  }

  noiseBuffer(seconds, kind) {
    const c = this.ctx, len = Math.floor(c.sampleRate * seconds);
    const buf = c.createBuffer(1, len, c.sampleRate);
    const d = buf.getChannelData(0);
    let last = 0;
    for (let i = 0; i < len; i++) {
      const w = Math.random() * 2 - 1;
      if (kind === 'brown') { last = (last + 0.02 * w) / 1.02; d[i] = last * 3.5; } else d[i] = w;
    }
    return buf;
  }

  crackleBuffer(i) {
    const c = this.ctx, sr = c.sampleRate;
    const len = Math.floor(sr * (0.004 + Math.random() * (i % 3 === 0 ? 0.06 : 0.02)));
    const buf = c.createBuffer(1, len, sr);
    const d = buf.getChannelData(0);
    const clicks = 1 + Math.floor(Math.random() * (i % 4 === 0 ? 6 : 2));
    for (let k = 0; k < clicks; k++) {
      const start = Math.floor(Math.random() * len * 0.7);
      const amp = 0.4 + Math.random() * 0.6;
      const dec = sr * (0.0008 + Math.random() * 0.004);
      for (let j = start; j < len; j++) d[j] += (Math.random() * 2 - 1) * amp * Math.exp(-(j - start) / dec);
    }
    return buf;
  }

  out(dest, pan) {
    const c = this.ctx;
    if (c.createStereoPanner && pan) {
      const p = c.createStereoPanner();
      p.pan.value = pan;
      p.connect(dest);
      return p;
    }
    return dest;
  }

  // ---------------------------------------------------------------- voices
  piano(t, midi, vel, dur, dest) {
    const c = this.ctx, f = mtof(midi);
    const o = c.createOscillator();
    o.setPeriodicWave(this.pianoWave);
    o.frequency.value = f;
    o.detune.value = (Math.random() - 0.5) * 5;
    const o2 = c.createOscillator();
    o2.type = 'sine'; o2.frequency.value = f * 1.002;
    const g2 = c.createGain(); g2.gain.value = 0.35;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.Q.value = 0.3;
    lp.frequency.setValueAtTime(Math.min(9000, f * (2.5 + vel * 6)), t);
    lp.frequency.exponentialRampToValueAtTime(Math.max(f * 1.3, 260), t + 1.6);
    const g = c.createGain();
    const peak = vel * 0.2 * (midi > 76 ? 0.8 : 1);
    const tau = Math.min(2.2, Math.max(0.55, 1.7 - (midi - 60) * 0.025));
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.005);
    g.gain.setTargetAtTime(peak * 0.42, t + 0.005, 0.16);
    const rel = t + Math.max(0.08, dur);
    if (rel > t + 0.35) g.gain.setTargetAtTime(0, t + 0.35, tau);
    g.gain.setTargetAtTime(0, rel, 0.14);
    o.connect(lp); o2.connect(g2); g2.connect(lp);
    lp.connect(g); g.connect(this.out(dest, (midi - 64) / 60));
    const stop = Math.min(rel + 0.9, t + 0.35 + tau * 6);
    o.start(t); o2.start(t); o.stop(stop); o2.stop(stop);
  }

  box(t, midi, vel, dur, dest) {
    const c = this.ctx, f = mtof(midi);
    const g = c.createGain();
    const peak = vel * 0.15;
    const tau = Math.max(0.35, 0.95 - (midi - 72) * 0.02);
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.002);
    g.gain.setTargetAtTime(0, t + 0.002, tau);
    g.connect(this.out(dest, (midi - 72) / 50));
    const parts = [[1, 1, 0], [4.02, 0.16, 0.08], [2.0, 0.07, 0.3], [6.9, 0.05, 0.04]];
    for (const [mult, amp, ptau] of parts) {
      const o = c.createOscillator();
      o.type = 'sine'; o.frequency.value = f * mult;
      const pg = c.createGain();
      pg.gain.setValueAtTime(amp, t);
      if (ptau) pg.gain.setTargetAtTime(0, t, ptau);
      o.connect(pg); pg.connect(g);
      o.start(t); o.stop(t + tau * 6);
    }
  }

  bell(t, midi, vel, dest) {
    const c = this.ctx, f = mtof(midi);
    const car = c.createOscillator(), mod = c.createOscillator();
    car.frequency.value = f; mod.frequency.value = f * 3.5;
    const mg = c.createGain();
    mg.gain.setValueAtTime(f * 1.6 * vel, t);
    mg.gain.setTargetAtTime(0, t, 0.35);
    mod.connect(mg); mg.connect(car.frequency);
    const g = c.createGain();
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(vel * 0.06, t + 0.004);
    g.gain.setTargetAtTime(0, t + 0.004, 1.3);
    car.connect(g); g.connect(this.out(dest, 0.25));
    car.start(t); mod.start(t); car.stop(t + 7); mod.stop(t + 7);
  }

  pad(t, midis, vel, dur, dest) {
    const c = this.ctx;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass'; lp.frequency.value = 950; lp.Q.value = 0.2;
    const g = c.createGain();
    const peak = vel * 0.018;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + Math.min(1.2, dur * 0.5));
    g.gain.setTargetAtTime(0, t + dur, 0.7);
    lp.connect(g); g.connect(dest);
    for (const m of midis) {
      for (const det of [-7, 6]) {
        const o = c.createOscillator();
        o.type = 'sawtooth'; o.frequency.value = mtof(m); o.detune.value = det;
        o.connect(lp);
        o.start(t); o.stop(t + dur + 4);
      }
    }
  }

  bass(t, midi, vel, dur, dest) {
    const c = this.ctx, f = mtof(midi);
    const o = c.createOscillator(); o.type = 'sine'; o.frequency.value = f;
    const o2 = c.createOscillator(); o2.type = 'triangle'; o2.frequency.value = f * 2;
    const g2 = c.createGain(); g2.gain.value = 0.12;
    const g = c.createGain();
    const peak = vel * 0.3;
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(peak, t + 0.012);
    g.gain.setTargetAtTime(peak * 0.35, t + 0.012, 0.6);
    g.gain.setTargetAtTime(0, t + Math.max(0.1, dur), 0.25);
    o.connect(g); o2.connect(g2); g2.connect(g); g.connect(dest);
    o.start(t); o2.start(t); o.stop(t + dur + 2); o2.stop(t + dur + 2);
  }

  sleigh(t, vel, dest) {
    const c = this.ctx;
    for (let k = 0; k < 4; k++) {
      const s = c.createBufferSource();
      s.buffer = this.white;
      const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 6000 + Math.random() * 2500; bp.Q.value = 2.5;
      const g = c.createGain();
      const tt = t + k * 0.022 + Math.random() * 0.01;
      g.gain.setValueAtTime(0, tt);
      g.gain.linearRampToValueAtTime(vel * 0.05, tt + 0.002);
      g.gain.setTargetAtTime(0, tt + 0.002, 0.035);
      s.connect(bp); bp.connect(g); g.connect(this.out(dest, -0.3));
      s.start(tt, Math.random() * 2); s.stop(tt + 0.3);
    }
  }

  playEvent(e, startAt, dest) {
    const t = Math.max(this.ctx.currentTime + 0.005, startAt + e.sec);
    switch (e.type) {
      case 'piano': return this.piano(t, e.midi, e.vel, e.durSec, dest);
      case 'box': return this.box(t, e.midi, e.vel, e.durSec, dest);
      case 'bell': return this.bell(t, e.midi, e.vel, dest);
      case 'pad': return this.pad(t, e.midis, e.vel, e.durSec, dest);
      case 'bass': return this.bass(t, e.midi, e.vel, e.durSec, dest);
      case 'sleigh': return this.sleigh(t, e.vel, dest);
      default: return undefined;
    }
  }

  // ---------------------------------------------------------------- fire & wind
  startAmbience() {
    if (this.ambStarted) return;
    this.ambStarted = true;
    const c = this.ctx;
    // Low roar of the flames.
    const roar = c.createBufferSource(); roar.buffer = this.brown; roar.loop = true;
    const rlp = c.createBiquadFilter(); rlp.type = 'lowpass'; rlp.frequency.value = 240;
    this.roarGain = c.createGain(); this.roarGain.gain.value = 0.2;
    roar.connect(rlp); rlp.connect(this.roarGain); this.roarGain.connect(this.fireBus);
    roar.start();
    // Soft hiss of burning wood.
    const hiss = c.createBufferSource(); hiss.buffer = this.white; hiss.loop = true;
    const hbp = c.createBiquadFilter(); hbp.type = 'bandpass'; hbp.frequency.value = 2200; hbp.Q.value = 0.6;
    const hg = c.createGain(); hg.gain.value = 0.006;
    hiss.connect(hbp); hbp.connect(hg); hg.connect(this.fireBus);
    hiss.start();
    // Wind outside, muffled by the glass.
    const wind = c.createBufferSource(); wind.buffer = this.brown; wind.loop = true; wind.playbackRate.value = 0.7;
    const wbp = c.createBiquadFilter(); wbp.type = 'bandpass'; wbp.frequency.value = 420; wbp.Q.value = 0.7;
    this.windGain = c.createGain(); this.windGain.gain.value = 0.05;
    wind.connect(wbp); wbp.connect(this.windGain); this.windGain.connect(this.windBus);
    wind.start();
    this.nextCrackle = c.currentTime + 0.1;
    this.nextSwell = c.currentTime;
  }

  scheduleAmbience(until) {
    const c = this.ctx;
    while (this.nextCrackle < until) {
      const t = this.nextCrackle;
      const cluster = Math.random() < 0.07 ? 2 + Math.floor(Math.random() * 5) : 1;
      for (let k = 0; k < cluster; k++) this.crackle(t + k * (0.02 + Math.random() * 0.06));
      this.nextCrackle += -Math.log(1 - Math.random()) / 5.5;
    }
    while (this.nextSwell < until) {
      const t = this.nextSwell;
      this.roarGain.gain.linearRampToValueAtTime(0.14 + Math.random() * 0.14, t + 1.5);
      this.windGain.gain.linearRampToValueAtTime(0.02 + Math.pow(Math.random(), 2) * 0.07, t + 2.5);
      this.nextSwell += 1.5;
    }
    void c;
  }

  crackle(t) {
    const c = this.ctx;
    const s = c.createBufferSource();
    s.buffer = this.crackles[Math.floor(Math.random() * this.crackles.length)];
    s.playbackRate.value = 0.6 + Math.random() * 0.9;
    const bp = c.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 700 + Math.random() * 4200; bp.Q.value = 0.7;
    const g = c.createGain();
    g.gain.value = 0.05 + Math.pow(Math.random(), 3) * 0.55;
    s.connect(bp); bp.connect(g); g.connect(this.out(this.fireBus, (Math.random() - 0.5) * 0.5));
    s.start(t);
  }
}

export class MusicPlayer {
  constructor(engine, songs = SONGS) {
    this.e = engine;
    this.songs = songs;
    this.index = 0;
    this.playing = false;
    this.cur = null;
    this.pausedAt = 0;
    this.onchange = () => {};
    this.cache = new Map();
  }

  arrangement(i) {
    if (!this.cache.has(i)) this.cache.set(i, arrange(this.songs[i], i * 31 + 7));
    return this.cache.get(i);
  }

  play(i = this.index, offset = 0) {
    this.stopCurrent();
    const c = this.e.ctx;
    this.index = (i + this.songs.length) % this.songs.length;
    const arr = this.arrangement(this.index);
    const bus = c.createGain();
    bus.connect(this.e.music);
    const startAt = c.currentTime + 0.12 - offset;
    let next = 0;
    while (next < arr.events.length && arr.events[next].sec < offset) next++;
    this.cur = { arr, bus, startAt, next };
    this.playing = true;
    this.pausedAt = 0;
    this.onchange(this.songs[this.index], true);
    this.tick();
  }

  tick() {
    const c = this.e.ctx;
    const look = typeof document !== 'undefined' && document.hidden ? 2.0 : 0.4;
    if (this.e.ambStarted) this.e.scheduleAmbience(c.currentTime + look);
    if (!this.playing || !this.cur) return;
    const cur = this.cur;
    const evs = cur.arr.events;
    while (cur.next < evs.length && cur.startAt + evs[cur.next].sec < c.currentTime + look) {
      this.e.playEvent(evs[cur.next], cur.startAt, cur.bus);
      cur.next++;
    }
    if (c.currentTime > cur.startAt + cur.arr.duration + 1.5) this.play(this.index + 1);
  }

  pause() {
    if (!this.cur) return;
    this.pausedAt = Math.max(0, this.e.ctx.currentTime - this.cur.startAt - 0.3);
    this.stopCurrent();
    this.playing = false;
    this.onchange(this.songs[this.index], false);
  }

  resume() { this.play(this.index, this.pausedAt); }

  next() { this.play(this.index + 1); }
  prev() {
    const c = this.e.ctx;
    if (this.cur && c.currentTime - this.cur.startAt > 4) this.play(this.index);
    else this.play(this.index - 1);
  }

  stopCurrent() {
    if (!this.cur) return;
    const c = this.e.ctx;
    const b = this.cur.bus;
    b.gain.setTargetAtTime(0, c.currentTime, 0.12);
    setTimeout(() => { try { b.disconnect(); } catch (err) { /* already gone */ } }, 2500);
    this.cur = null;
  }
}

// Render a stretch of a song (plus the fire) without a sound card, for testing.
export async function renderOffline(songIndex, seconds, sampleRate = 44100) {
  const arr = arrange(SONGS[songIndex], songIndex * 31 + 7);
  if (!seconds) seconds = arr.duration + 4; // whole song plus the reverb tail
  const off = new OfflineAudioContext(2, Math.floor(sampleRate * seconds), sampleRate);
  const engine = new AudioEngine(off);
  const bus = off.createGain();
  bus.connect(engine.music);
  for (const e of arr.events) if (e.sec < seconds) engine.playEvent(e, 0.1, bus);
  engine.startAmbience();
  engine.scheduleAmbience(seconds);
  const buf = await off.startRendering();
  return { buffer: buf, duration: arr.duration };
}
