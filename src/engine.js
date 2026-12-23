'use strict';
/* =========================================================
   게임 파티! — 엔진: 유틸 · 난수 · 사운드 · UI · 매치 러너
   ========================================================= */
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
function el(tag, cls, html) { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; }
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fmt = n => Math.round(n).toLocaleString('ko-KR');
const pct = p => Math.round(p * 100) + '%';
const QS = new URLSearchParams(location.search);
const TURBO = QS.has('turbo');
const sleep = ms => new Promise(r => setTimeout(r, ms));
function img(code, cls = '') { return `<img class="emo ${cls}" src="${IMG[code] || IMG['2753']}" alt="" draggable="false">`; }

/* ---------- 난수: OS 암호학적 난수 + 편향 없는 정수 추출 ---------- */
const RNG = (() => {
  const N = 512, buf = new Uint32Array(N); let pos = N;
  const hasCrypto = typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function';
  function refill() {
    if (hasCrypto) crypto.getRandomValues(buf);
    else for (let i = 0; i < N; i++) buf[i] = (Math.random() * 4294967296) >>> 0;
    pos = 0;
  }
  function u32() { if (pos >= N) refill(); return buf[pos++]; }
  // 0..n-1 균등 (거부 샘플링으로 모듈로 편향 제거)
  function int(n) {
    if (n <= 1) return 0;
    const lim = 4294967296 - (4294967296 % n);
    let x; do { x = u32(); } while (x >= lim);
    return x % n;
  }
  const float = () => u32() / 4294967296;
  const pick = a => a[int(a.length)];
  // 피셔-예이츠 셔플
  function shuffle(a) { for (let i = a.length - 1; i > 0; i--) { const j = int(i + 1); const t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  const chance = p => float() < p;
  const range = (a, b) => a + float() * (b - a);
  return { u32, int, float, pick, shuffle, chance, range, hasCrypto };
})();
window.RNG = RNG;

/* ---------- 한국어 조사 ---------- */
function hasBatchim(w) {
  w = String(w).trim(); if (!w) return false;
  const ch = w[w.length - 1], c = ch.charCodeAt(0);
  if (c >= 0xAC00 && c <= 0xD7A3) return (c - 0xAC00) % 28 !== 0;
  if (/[0-9]/.test(ch)) return '013678'.includes(ch);
  if (/[a-zA-Z]/.test(ch)) return 'lmnrLMNR'.includes(ch);
  return false;
}
function isRieul(w) { const c = w.charCodeAt(w.length - 1); if (c >= 0xAC00 && c <= 0xD7A3) return (c - 0xAC00) % 28 === 8; return /[178lLrR]$/.test(w); }
const JOSA = [['이', '가'], ['은', '는'], ['을', '를'], ['과', '와'], ['아', '야'], ['이었', '였'], ['이라', '라'], ['이여', '여'], ['으로', '로'], ['이랑', '랑'], ['이다', '다']];
function josa(word, j) {
  for (const [a, b] of JOSA) if (j === a || j === b) {
    if (a === '으로') return word + (hasBatchim(word) && !isRieul(word) ? '으로' : '로');
    return word + (hasBatchim(word) ? a : b);
  }
  return word + j;
}
function fill(tpl, vars) { return String(tpl).replace(/\{(\w+)(?::([^}]+))?\}/g, (m, k, j) => { if (vars[k] == null) return m; const v = String(vars[k]); return j ? josa(v, j) : v; }); }

/* ---------- 저장 ---------- */
const Save = {
  key: 'gameparty.save.v1', d: null,
  def() { return { coins: 1000, name: '플레이어', av: '1f60e', sound: true, bgm: true, bgmMine: false, diff: 1, speed: 1, shake: true, stats: {}, story: null, endings: {}, seenHelp: {} }; },
  load() { let s = null; try { s = JSON.parse(localStorage.getItem(this.key) || 'null'); } catch (e) { } this.d = Object.assign(this.def(), s || {}); if (!this.d.stats) this.d.stats = {}; if (!this.d.endings) this.d.endings = {}; },
  save() { try { localStorage.setItem(this.key, JSON.stringify(this.d)); } catch (e) { } },
  stat(id, win) { const s = this.d.stats[id] || (this.d.stats[id] = { w: 0, l: 0 }); win ? s.w++ : s.l++; this.save(); },
  addCoins(n) { this.d.coins = Math.max(0, Math.round(this.d.coins + n)); this.save(); $$('.coin b').forEach(b => b.textContent = fmt(this.d.coins)); },
};

/* ---------- 사운드 (WebAudio 합성, 파일 없음) ---------- */
const Sound = {
  ctx: null, out: null, nbuf: null, last: 0, voices: 0,
  init() {
    if (this.ctx) { if (this.ctx.state !== 'running') { try { this.ctx.resume(); } catch (e) { } } return; }
    try { const AC = window.AudioContext || window.webkitAudioContext; if (AC) this.ctx = new AC(); } catch (e) { }
    if (!this.ctx) return;
    const c = this.ctx;
    // 출력 버스: 살짝 눌러 주는 컴프레서 + 아주 짧은 울림(나무 상자 안 같은 공간감)
    const comp = c.createDynamicsCompressor(); comp.threshold.value = -20; comp.knee.value = 12; comp.ratio.value = 3; comp.attack.value = .002; comp.release.value = .12;
    comp.connect(c.destination);
    const dry = c.createGain(); dry.gain.value = 1; dry.connect(comp);
    const wet = c.createGain(); wet.gain.value = .16; wet.connect(comp);
    const d1 = c.createDelay(.1), d2 = c.createDelay(.1), lp = c.createBiquadFilter(), fb = c.createGain();
    d1.delayTime.value = .019; d2.delayTime.value = .031; lp.type = 'lowpass'; lp.frequency.value = 2600; fb.gain.value = .32;
    dry.connect(d1); d1.connect(lp); lp.connect(d2); d2.connect(fb); fb.connect(d1); lp.connect(wet); d2.connect(wet);
    this.out = dry;
    const len = Math.floor(c.sampleRate * .25); this.nbuf = c.createBuffer(1, len, c.sampleRate);
    const ch = this.nbuf.getChannelData(0); for (let i = 0; i < len; i++) ch[i] = Math.random() * 2 - 1;
  },
  ok() { return Save.d.sound && !TURBO && this.ctx && this.out; },
  tone(f, d, type = 'sine', v = .12, t0 = 0, f2 = null) {
    const c = this.ctx, t = c.currentTime + t0, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + 0.012); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + d + 0.03);
  },
  noise(d, v = .2, freq = 2500, t0 = 0, type = 'bandpass', q = .9) {
    const c = this.ctx, t = c.currentTime + t0;
    const s = c.createBufferSource(); s.buffer = this.nbuf; const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q;
    const g = c.createGain(); g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * .2); s.stop(t + d + .02);
  },
  /** 짧게 울리고 사라지는 공명 (주사위·컵·나무의 '똑' 소리) */
  ping(t, f, v, tau, out) {
    const c = this.ctx, o = c.createOscillator(), g = c.createGain();
    o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(f * .985, t + tau * 4);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + .0025); g.gain.setTargetAtTime(0, t + .0025, tau);
    o.connect(g).connect(out); o.start(t); o.stop(t + tau * 7 + .01);
  },
  /** 주사위 충돌음. kind: dd 주사위끼리 · dc 컵 안쪽 · df 펠트 바닥 · dw 나무 테두리, v: 세기 0~1 */
  dice(kind, v = .5, t0 = 0) {
    if (!this.ok()) return;
    const c = this.ctx, now = c.currentTime;
    if (now - this.last < .016 && t0 === 0) return; // 한꺼번에 몰리면 소리가 지저분해짐
    if (this.voices > 14) return;
    this.last = now; this.voices++; setTimeout(() => this.voices--, 140);
    const t = now + t0 + Math.random() * .004, r = () => .92 + Math.random() * .16;
    v = clamp(v, 0, 1);
    const bus = c.createGain(), tone = c.createBiquadFilter(); tone.type = 'lowpass';
    bus.connect(tone).connect(this.out);
    try {
      // 소리 결: 실제 주사위 트레이 녹음처럼 120~300Hz 몸통 + 1~1.6kHz 나무 울림, 4kHz 위는 거의 없게 (쨍그랑 X)
      if (kind === 'dd') { // 주사위끼리 '딱' — 높지 않게, 짧게
        const f = (1450 + 260 * v) * r(); tone.frequency.value = 3200;
        bus.gain.value = .05 + .15 * v;
        this.ping(t, f, 1, .011, bus); this.ping(t, f * 1.52, .3, .008, bus); this.ping(t, 280 * r(), .45, .02, bus);
        this.noise(.006, .07 * v + .02, 1700, t - now, 'bandpass', 1.1);
      } else if (kind === 'dc') { // 가죽 컵 안에서 '달각' — 펠트에 먹혀 뭉툭하게
        const f = (1150 + 220 * v) * r(); tone.frequency.value = 2200;
        bus.gain.value = .06 + .15 * v;
        this.ping(t, f, .55, .012, bus); this.ping(t, 210 * r(), 1, .022, bus);
        this.noise(.007, .08 * v + .02, 1300, t - now, 'bandpass', .9);
      } else if (kind === 'dw') { // 테두리 '똑'
        const f = (1050 + 200 * v) * r(); tone.frequency.value = 2800;
        bus.gain.value = .05 + .14 * v;
        this.ping(t, f, 1, .02, bus); this.ping(t, f * 1.6, .25, .01, bus); this.ping(t, 240 * r(), .6, .03, bus);
      } else { // 펠트 바닥 '툭' — 낮은 몸통 + 판이 살짝 울림
        const f = (1080 + 120 * v) * r(); tone.frequency.value = 2400;
        bus.gain.value = .07 + .19 * v;
        this.ping(t, 170 * r(), 1, .03, bus); this.ping(t, f, .38, .028, bus); this.ping(t, f * .74, .2, .02, bus);
        this.noise(.01, .08 * v + .02, 700, t - now, 'lowpass', .7);
      }
    } catch (e) { }
    setTimeout(() => { try { bus.disconnect(); } catch (e) { } }, 400);
  },
  hit(v, kind = 'df') { this.dice(kind, v); },
  play(n) {
    if (!Save.d.sound || TURBO) return; this.init(); if (!this.ok()) return;
    try {
      switch (n) {
        case 'click': this.tone(560, .06, 'sine', .07); break;
        case 'card': this.noise(.07, .35, 3200); break;
        case 'flip': this.noise(.05, .3, 4200); this.tone(900, .05, 'triangle', .04, .02); break;
        case 'shuffle': for (let i = 0; i < 8; i++) this.noise(.05, .25, 2400 + i * 160, i * .055); break;
        case 'chip': this.tone(2200, .05, 'triangle', .07); this.tone(2900, .07, 'triangle', .05, .045); break;
        case 'coin': [988, 1319].forEach((f, i) => this.tone(f, .12, 'square', .045, i * .08)); break;
        case 'good': [660, 880].forEach((f, i) => this.tone(f, .12, 'triangle', .1, i * .07)); break;
        case 'bad': this.tone(230, .25, 'sawtooth', .05, 0, 140); break;
        case 'win': [523, 659, 784, 1047].forEach((f, i) => this.tone(f, .2, 'triangle', .11, i * .1)); break;
        case 'lose': [392, 330, 262].forEach((f, i) => this.tone(f, .26, 'triangle', .1, i * .15)); break;
        case 'pop': this.tone(300, .09, 'sine', .12, 0, 760); break;
        case 'turn': this.tone(740, .08, 'sine', .06); this.tone(990, .1, 'sine', .05, .07); break;
        case 'rattle': this.dice('dc', .35 + Math.random() * .3); this.dice('dd', .3 + Math.random() * .3, .03 + Math.random() * .03); break;
        case 'throw': this.noise(.16, .045, 700, 0, 'lowpass', .7); break;
        case 'keep': this.ping(this.ctx.currentTime, 1046, .09, .05, this.out); this.ping(this.ctx.currentTime + .05, 1568, .07, .06, this.out); break;
        case 'unkeep': this.ping(this.ctx.currentTime, 784, .08, .05, this.out); break;
        case 'score': [784, 988, 1175].forEach((f, i) => this.tone(f, .1, 'triangle', .08, i * .06)); break;
        case 'yacht': [523, 659, 784, 1047, 1319].forEach((f, i) => this.tone(f, .18, 'square', .06, i * .08)); break;
      }
    } catch (e) { }
  },
};

/* ---------- UI 공통 ---------- */
/* ---------- 배경음악: 앱이 직접 합성하는 오리지널 곡 (또는 사용자가 고른 내 기기 파일) ----------
   hold() 하면 그 자리에서 멈추고, resume() 하면 멈춘 자리부터 이어서 나온다 (야추: 던지는 순간 ~ 눈 확정). */
const BGM_SONG = (() => {
  // 120 BPM · 8마디 · 8분음표 64칸. 화음은 F장조 진행, 멜로디는 이 앱을 위해 새로 쓴 것
  const CH = { F: [53, 57, 60, 64], Dm: [50, 53, 57, 60], Gm: [55, 58, 62, 65], C7: [52, 55, 58, 60], Bb: [53, 57, 58, 62], F6: [53, 57, 60, 62] };
  const bars = [['F', 41], ['Dm', 38], ['Gm', 43], ['C7', 36], ['F', 41], ['Bb', 46], ['Gm', 43, 'C7', 36], ['F6', 41]];
  const mel = [[72, 0, 69, 72, 74, 72, 69, 0], [65, 0, 69, 74, 72, 0, 69, 0], [70, 0, 74, 70, 67, 0, 70, 72], [76, 0, 74, 72, 70, 0, 67, 0],
    [72, 0, 69, 72, 77, 76, 74, 0], [74, 0, 70, 74, 77, 0, 74, 0], [70, 72, 74, 70, 76, 0, 72, 0], [77, 0, 74, 0, 72, 0, 0, 0]];
  const mel2 = [[0, 0, 0, 0, 77, 76, 74, 72], [74, 0, 0, 0, 72, 74, 72, 69], [70, 0, 67, 0, 70, 72, 74, 0], [72, 0, 0, 0, 70, 69, 67, 0],
    [72, 0, 69, 72, 77, 76, 74, 0], [74, 0, 70, 74, 77, 0, 79, 0], [77, 76, 74, 72, 70, 0, 72, 0], [69, 0, 65, 0, 0, 0, 0, 0]];
  return { CH, bars, mel, mel2, bpm: 120 };
})();
const BGM = {
  on: false, want: null, held: false, step: 0, next: 0, timer: 0, holdT: 0, gain: null, buf: null, bufKey: '', src: null, off: 0, t0: 0, vol: .7,
  enabled() { return Save.d.bgm !== false && !TURBO; },
  ctx() { Sound.init(); const c = Sound.ctx; if (!c || !Sound.out) return null; if (!this.gain) { this.gain = c.createGain(); this.gain.gain.value = 0; this.gain.connect(Sound.out); } return c; },
  fade(v, s) { const c = Sound.ctx, g = this.gain.gain; g.cancelScheduledValues(c.currentTime); g.setValueAtTime(g.value, c.currentTime); g.linearRampToValueAtTime(v, c.currentTime + s); },
  /** 게임 화면에서 매번 불러도 됨 (이미 나오고 있으면 그대로) */
  play(id) {
    if (this.on && this.want === id) return;
    this.stop(); if (!this.enabled() || !this.ctx()) return;
    this.want = id; this.on = true; this.held = false; this.step = 0; this.off = 0;
    this.loadMine().then(() => { if (this.on && this.want === id && !this.held) this.start(); });
  },
  start() {
    const c = Sound.ctx; this.fade(this.vol, .25);
    if (this.useMine()) return this.startBuf();
    this.next = c.currentTime + .06; clearInterval(this.timer); this.timer = setInterval(() => this.tick(), 25);
  },
  stop() {
    clearInterval(this.timer); clearTimeout(this.holdT); this.timer = 0; this.on = false; this.want = null; this.held = false;
    if (this.gain && Sound.ctx) this.fade(0, .2);
    if (this.src) { try { this.src.stop(Sound.ctx.currentTime + .25); } catch (e) { } this.src = null; }
  },
  /** 잠깐 끊기 (멈춘 자리 기억) */
  hold() {
    if (!this.on || this.held) return; this.held = true;
    clearInterval(this.timer); this.timer = 0; if (this.gain) this.fade(0, .05);
    if (this.src) { this.off = (Sound.ctx.currentTime - this.t0) % this.buf.duration; try { this.src.stop(Sound.ctx.currentTime + .06); } catch (e) { } this.src = null; }
    clearTimeout(this.holdT); this.holdT = setTimeout(() => this.resume(), 8000); // 혹시 확정 신호를 놓쳐도 다시 나오게
  },
  /** 끊긴 자리부터 이어서 */
  resume() {
    clearTimeout(this.holdT); if (!this.on || !this.held) return; this.held = false;
    if (!this.enabled() || !this.ctx()) return; this.start();
  },
  tick() {
    const c = Sound.ctx, sd = 30 / BGM_SONG.bpm; // 8분음표 길이
    if (this.next < c.currentTime - .1) this.next = c.currentTime + .05; // 화면이 멈췄다 돌아오면 밀린 음은 건너뜀
    while (this.next < c.currentTime + .12) { this.note(this.step, this.next, sd); this.step = (this.step + 1) % 128; this.next += sd; }
  },
  osc(type, f, t, d, v, f2) {
    const c = Sound.ctx, o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.setValueAtTime(f, t); if (f2) o.frequency.exponentialRampToValueAtTime(f2, t + d * .6);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(v, t + .008); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    o.connect(g).connect(this.gain); o.start(t); o.stop(t + d + .02);
  },
  noise(t, d, v, type, f) {
    const c = Sound.ctx, s = c.createBufferSource(), fl = c.createBiquadFilter(), g = c.createGain();
    s.buffer = Sound.nbuf; fl.type = type; fl.frequency.value = f; fl.Q.value = 1.2;
    g.gain.setValueAtTime(v, t); g.gain.exponentialRampToValueAtTime(0.0001, t + d);
    s.connect(fl).connect(g).connect(this.gain); s.start(t, Math.random() * .2); s.stop(t + d + .02);
  },
  note(s, t, sd) {
    const S = BGM_SONG, hz = m => 440 * Math.pow(2, (m - 69) / 12), pass = s >> 6, k = s & 63, bar = k >> 3, e = k & 7;
    const B = S.bars[bar], half = e >= 4 && B.length > 2, chord = S.CH[half ? B[2] : B[0]], root = half ? B[3] : B[1];
    const tt = t + (e & 1 ? sd * .18 : 0); // 살짝 스윙
    if (e === 0 || e === 4) this.osc('sine', 120, t, .16, .26, 48); // 킥
    if (e === 2 || e === 6) this.noise(t, .06, .07, 'bandpass', 1900); // 스냅
    this.noise(tt, .03, e & 1 ? .022 : .012, 'highpass', 7000); // 셰이커
    if (!(e & 1)) { const bm = [root, root + 7, root + 12, root + 7][e >> 1]; this.osc('triangle', hz(bm), t, sd * 1.7, .2); }
    if (e === 1 || e === 5 || (e === 7 && bar % 2)) chord.forEach((m, i) => this.osc(i % 2 ? 'triangle' : 'sine', hz(m), tt, e === 7 ? .16 : .3, .045));
    const mm = (pass ? S.mel2 : S.mel)[bar][e];
    if (mm) { this.osc('sine', hz(mm), tt, .38, .19); this.osc('triangle', hz(mm) * 2, tt, .12, .03); this.osc('sine', hz(mm) * 4, tt, .06, .025); } // 마림바 느낌
  },
  /* 내 기기 음악 파일 (IndexedDB에만 저장, 앱·서버로 안 나감) */
  useMine() { return !!(Save.d.bgmMine && this.buf); },
  startBuf() {
    const c = Sound.ctx, src = c.createBufferSource(); src.buffer = this.buf; src.loop = true; src.connect(this.gain);
    const off = this.off % this.buf.duration; src.start(c.currentTime + .02, off); this.t0 = c.currentTime + .02 - off; this.src = src;
  },
  db() { return new Promise((res, rej) => { if (!window.indexedDB) return rej(new Error('no idb')); const r = indexedDB.open('gameparty', 1); r.onupgradeneeded = () => r.result.createObjectStore('kv'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); }); },
  async idb(op, k, v) {
    const db = await this.db();
    return new Promise(res => { const tx = db.transaction('kv', op === 'get' ? 'readonly' : 'readwrite'), st = tx.objectStore('kv'), q = op === 'get' ? st.get(k) : op === 'del' ? st.delete(k) : st.put(v, k); q.onsuccess = () => res(q.result); q.onerror = () => res(null); });
  },
  async loadMine() {
    if (!Save.d.bgmMine) return;
    try {
      const r = await this.idb('get', 'bgm'); if (!r || !r.data) { this.buf = null; return; }
      if (this.bufKey === r.name + r.size && this.buf) return;
      this.buf = await new Promise((ok, no) => Sound.ctx.decodeAudioData(r.data.slice(0), ok, no)); this.bufKey = r.name + r.size;
    } catch (e) { this.buf = null; }
  },
  async saveMine(file) {
    const data = await file.arrayBuffer(); this.ctx();
    await new Promise((ok, no) => Sound.ctx.decodeAudioData(data.slice(0), ok, no)); // 재생되는 파일인지 먼저 확인
    await this.idb('put', 'bgm', { name: file.name, size: file.size, data }); this.buf = null; this.bufKey = '';
  },
  async clearMine() { try { await this.idb('del', 'bgm'); } catch (e) { } this.buf = null; this.bufKey = ''; },
};
if (typeof document !== 'undefined' && document.addEventListener) document.addEventListener('visibilitychange', () => { if (!BGM.on) return; if (document.hidden) { BGM.hold(); clearTimeout(BGM.holdT); } else BGM.resume(); });

const UI = {
  _modal: null, _all: new Set(),
  toast(msg, ms = 1700) {
    const t = el('div', 'toast', msg); document.body.appendChild(t);
    requestAnimationFrame(() => t.classList.add('on'));
    setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, TURBO ? 200 : ms);
  },
  /** over: 지금 창을 닫지 않고 그 위에 띄움(나가기 확인 등) · back: 뒤로가기(안드로이드)를 누르면 이 값으로 닫음 */
  modal({ title = '', icon = '', html = '', buttons = [{ label: '확인', v: true, cls: 'yellow' }], dismiss = null, cls = '', onOpen = null, sticky = false, over = false, back } = {}) {
    if (!over) {
      if (this._modal && this._modal.sticky && !sticky) return Promise.resolve(dismiss); // 결과 창은 늦게 눌린 다른 창이 덮어 닫지 못하게
      if (this._modal) this._modal.done(this._modal.dismiss);
    }
    const prev = over ? this._modal : null;
    return new Promise(res => {
      const wrap = el('div', 'modal-wrap');
      wrap.innerHTML = `<div class="modal ${cls}">${icon ? `<div class="m-icon">${img(icon)}</div>` : ''}${title ? `<h2>${title}</h2>` : ''}<div class="m-body">${html}</div><div class="m-btns"></div></div>`;
      const bx = $('.m-btns', wrap);
      const m = { wrap, dismiss, sticky, back, done: null };
      m.done = v => { if (m.closed) return; m.closed = true; this._all.delete(m); if (this._modal === m) this._modal = prev && !prev.closed ? prev : null; wrap.classList.add('out'); setTimeout(() => wrap.remove(), 180); res(v); };
      buttons.forEach(b => { const e = el('button', 'btn ' + (b.cls || 'white'), b.label); e.onclick = () => { Sound.play('click'); m.done(typeof b.v === 'function' ? b.v(wrap) : b.v); }; bx.appendChild(e); });
      if (dismiss !== null) wrap.addEventListener('click', e => { if (e.target === wrap) m.done(dismiss); });
      document.body.appendChild(wrap); this._modal = m; this._all.add(m);
      if (onOpen) onOpen(wrap);
    });
  },
  closeModal() { if (this._modal && this._modal.dismiss !== null) { this._modal.done(this._modal.dismiss); return true; } return !!this._modal; },
  /** 열린 창을 모두 닫음 (게임에서 나갈 때: 차례 넘기기 가리개·점수 기록 창 등이 남지 않게) */
  closeAll() { [...this._all].forEach(m => m.done(m.back !== undefined ? m.back : m.dismiss)); },
  bubble(target, text, ms = 1700) {
    if (!target || !text || target.isConnected === false) return;
    const b = el('div', 'bubble', esc(text)); document.body.appendChild(b);
    const r = target.getBoundingClientRect(), bw = b.offsetWidth, bh = b.offsetHeight;
    const ap = getComputedStyle($('#app')), sl = parseFloat(ap.paddingLeft) || 0, sr = parseFloat(ap.paddingRight) || 0; // 가로 화면 노치 쪽 피하기
    let x = clamp(r.left + r.width / 2 - bw / 2, 6 + sl, innerWidth - bw - 6 - sr), y = r.top - bh - 4;
    if (y < 56) { y = r.bottom + 4; b.classList.add('below'); }
    b.style.left = x + 'px'; b.style.top = y + 'px';
    setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 250); }, TURBO ? 150 : ms);
  },
  float(target, text, cls = '') {
    if (!target) return; const r = target.getBoundingClientRect();
    const f = el('div', 'floaty ' + cls, esc(text)); f.style.left = (r.left + r.width / 2) + 'px'; f.style.top = (r.top + r.height * .35) + 'px';
    document.body.appendChild(f); setTimeout(() => f.remove(), 1200);
  },
  banner(text, cls = '') {
    const b = el('div', 'banner ' + cls, `<span>${esc(text)}</span>`); document.body.appendChild(b);
    setTimeout(() => { b.classList.add('out'); setTimeout(() => b.remove(), 300); }, TURBO ? 150 : 1300);
  },
  /** 화면 가득 특수 효과: 큰 글씨 + 빛줄기 + 이모지 폭죽 + 화면 흔들림 (야추·고도리·역만 등) */
  fx(kind, text, emo) {
    const big = ['yacht', 'godori', 'ogwang', 'yakuman', 'bomb', 'chongtong'].includes(kind), mid = ['dan', 'gwang', 'mo'].includes(kind);
    const o = el('div', `fx-burst ${kind}${big ? ' big' : mid ? ' mid' : ''}`, `<div class="fx-rays"></div><div class="fx-ring"></div><div class="fx-txt">${esc(text)}</div>`);
    const n = big ? 22 : mid ? 14 : 8;
    for (let i = 0; i < n; i++) {
      const p = el('i', 'fx-p', emo ? img(emo) : ''), a = Math.random() * Math.PI * 2, d = (big ? 160 : 110) + Math.random() * (big ? 240 : 140);
      p.style.setProperty('--dx', (Math.cos(a) * d).toFixed(0) + 'px'); p.style.setProperty('--dy', (Math.sin(a) * d).toFixed(0) + 'px');
      p.style.setProperty('--r', ((Math.random() - .5) * 540).toFixed(0) + 'deg'); p.style.animationDelay = (Math.random() * .18).toFixed(2) + 's';
      o.appendChild(p);
    }
    document.body.appendChild(o);
    if (big || mid) { document.body.classList.remove('fx-shake'); void document.body.offsetWidth; document.body.classList.add('fx-shake'); setTimeout(() => document.body.classList.remove('fx-shake'), 520); }
    Sound.play(big ? 'yacht' : mid ? 'score' : 'good'); if (big) this.confetti();
    if (navigator.vibrate && big) try { navigator.vibrate([40, 40, 80]); } catch (x) { }
    setTimeout(() => o.remove(), big ? 2300 : mid ? 1800 : 1300);
  },
  confetti() {
    const box = el('div', 'confetti'), colors = ['#ffd166', '#ef476f', '#06d6a0', '#3a86ff', '#8338ec', '#fb8500'];
    for (let i = 0; i < 70; i++) {
      const p = el('i'); p.style.left = Math.random() * 100 + '%'; p.style.background = colors[i % colors.length];
      p.style.animationDelay = (Math.random() * .6) + 's'; p.style.animationDuration = (1.8 + Math.random() * 1.4) + 's';
      p.style.setProperty('--r', (Math.random() * 720 - 360) + 'deg'); box.appendChild(p);
    }
    document.body.appendChild(box); setTimeout(() => box.remove(), 4000);
  },
};


/* ---------- 매치 러너 (상태 기계 + 화면) ---------- */
const ABORT = { abort: true };
let CUR = null; // 현재 화면의 매치/클라이언트
function speedF() { return TURBO ? 0.02 : (Save.d.speed === 2 ? 0.55 : 1); }

class Match {
  constructor(gid, players, opts = {}) {
    this.G = GAMES[gid]; this.gid = gid; this.players = players; this.opts = opts;
    this.S = this.G.setup(players, opts); this.alive = true; this.waiter = null; this.prompt = null; this.net = opts.net || null;
    this.local = players.map((p, i) => p.kind === 'local' ? i : -1).filter(i => i >= 0);
    this.viewSeat = this.local.length ? this.local[0] : 0;
    this.ui = { me: this.viewSeat, prev: new Map(), local: {}, send: a => this.submit(this.viewSeat, a), submitAs: (seat, a) => this.submit(seat, a), rerender: () => this.render(null), onUi: (n, t) => { if (this.G.onUi) this.G.onUi(n, t, this.ui, this.lastView); } };
    this.timers = [];
  }
  kill() {
    if (!this.alive) return; this.alive = false; this.timers.forEach(clearTimeout); const w = this.waiter; this.waiter = null; if (w) { w.timers.forEach(clearTimeout); w.rej(ABORT); }
    if (this.waits) { this.waits.forEach(r => r(ABORT)); this.waits.clear(); } // 연출을 기다리던 중에 나가도 run()이 멈춰 있지 않게
    if (this.curtainM) this.curtainM.done(null);
  }
  wait(ms) {
    return new Promise((res, rej) => {
      if (!this.alive) return rej(ABORT);
      const ws = this.waits || (this.waits = new Set()); ws.add(rej);
      const t = setTimeout(() => { ws.delete(rej); this.alive ? res() : rej(ABORT); }, ms * speedF()); this.timers.push(t);
    });
  }
  promptFor(seat) {
    const pr = this.prompt; if (!pr) return null;
    if (pr.seat === seat || (pr.race && pr.race.seats.includes(seat))) return { type: pr.type, opts: pr.opts || {}, race: !!pr.race };
    return null;
  }
  makeView(seat) {
    const V = this.G.view(this.S, seat);
    V.me = seat; V.P = this.players.map(p => ({ name: p.name, av: p.av, kind: p.kind, drop: !!p.dropped }));
    V.prompt = this.promptFor(seat); V.wait = this.prompt && !V.prompt ? (this.prompt.seat ?? -1) : -1;
    V.easy = this.opts.easy ?? (Save.d.diff === 0); V.mode = this.opts.mode || '';
    if (this.opts.dxm && this.players[seat] && this.players[seat].kind === 'local' && this.G.dxm) {
      try { V.dxm = this.G.dxm(this.S, seat, V.prompt ? this.prompt : null); } catch (e) { console.error(e); }
    }
    return V;
  }
  render(ev) {
    const V = this.makeView(this.viewSeat); this.lastView = V; this.ui.me = this.viewSeat;
    drawTable(this.G, V, this.ui, ev ? filterEv(ev, this.viewSeat) : null);
    if (this.net && ev !== undefined) this.net.push(this, ev || []);
  }
  think(pr) { return (this.G.think ? this.G.think(pr, this.S) : 900) * (0.8 + RNG.float() * 0.5); }
  setCover(on) { this.covered = on; const t = $('#table'), b = $('#bar'); if (t) t.classList.toggle('covered', on); if (b) b.classList.toggle('covered', on); }
  async curtain(seat) {
    const p = this.players[seat];
    while (this.alive) { // 가리개에서도 나갈 수 있게 (전에는 화면을 다 덮어 뒤로 버튼을 못 눌렀음)
      const pr = UI.modal({ icon: p.av, title: `${esc(p.name)} 차례예요`, html: '<p>다른 사람은 화면을 보지 마세요!<br>기기를 넘겨받았으면 눌러 주세요.</p>', buttons: [{ label: '나가기', v: 'leave', cls: 'white' }, { label: '준비됐어요', v: true, cls: 'yellow' }], cls: 'curtain', back: 'leave' });
      this.curtainM = UI._modal; const v = await pr; this.curtainM = null;
      if (v === 'leave' && this.alive && typeof App !== 'undefined' && App.back) { await App.back(); continue; }
      return;
    }
  }
  async run() {
    const G = this.G, S = this.S;
    this.render([]);
    let ev0 = S._ev || []; S._ev = null; if (ev0.length) this.render(ev0);
    while (this.alive) {
      const pr = G.next(S);
      if (!pr) break;
      this.prompt = pr;
      // 한 기기에서 여러 명(핫시트): 가리개 + 차례 넘기기
      if (this.local.length > 1) {
        if (pr.seat != null && this.local.includes(pr.seat)) {
          if (G.hidden && pr.seat !== this.viewSeat) {
            this.prompt = null; this.setCover(true); await this.curtain(pr.seat); if (!this.alive) throw ABORT;
            this.ui.prev = new Map(); this.ui.local = {};
          }
          this.viewSeat = pr.seat; this.prompt = pr; this.setCover(false);
        } else if (pr.race) this.setCover(false);
        else if (G.hidden && this.lastLocal) this.setCover(true);
      }
      this.render(undefined);
      if (this.net) this.net.push(this, []);
      if (this.promptFor(this.viewSeat) && !pr.race && !pr.quiet) Sound.play('turn');
      const ev = await this.collect(pr);
      this.prompt = null;
      if (this.opts.onState) this.opts.onState(S);
      this.lastLocal = pr.seat != null && this.local.includes(pr.seat);
      this.render(ev);
      const p = S._pause || 0; S._pause = 0;
      if (p) await this.wait(p);
    }
    if (!this.alive) throw ABORT;
    this.prompt = null; this.render(null);
    return G.result(S);
  }
  collect(pr) {
    return new Promise((res, rej) => {
      const w = { pr, res, rej, timers: [] }; this.waiter = w;
      const T = (fn, ms) => w.timers.push(setTimeout(fn, ms * speedF()));
      if (pr.auto != null) T(() => this.submit(-1, { t: 'auto' }), pr.auto);
      if (pr.race && pr.race.timeout) T(() => this.submit(-1, { t: 'timeout' }), pr.race.timeout);
      const seats = pr.race ? pr.race.seats : (pr.seat != null ? [pr.seat] : []);
      for (const s of seats) {
        const P = this.players[s];
        if (P.kind === 'ai' || P.dropped) {
          const d = G_aiDelay(this, s, pr); if (d == null) continue;
          T(() => { if (this.waiter !== w) return; let a = null; try { a = this.G.ai(this.S, s, pr, P.level ?? 1); } catch (e) { console.error(e); } if (a && !this.submit(s, a)) console.warn('AI invalid', this.gid, a); }, d);
        }
      }
    });
  }
  /** 차례와 상관없이 할 수 있는 행동 (예: 보드게임 집 짓기·저당). 기다리는 프롬프트는 그대로 둠 */
  side(seat, a) {
    if (!this.G.side || !this.alive || seat < 0) return false;
    let ev; try { ev = this.G.side(this.S, seat, a); } catch (e) { console.error(e); return false; }
    if (ev === false) return false;
    // 이 행동으로 기다리던 차례가 바뀌었으면(거래 제안·경매·빚 등) 그 프롬프트를 끝내고 새로 물어봄
    const w = this.waiter, np = this.G.next(this.S), op = w && w.pr;
    const same = !!np && !!op && np.type === op.type && np.seat === op.seat && !np.race === !op.race;
    if (w && !same) { this.waiter = null; w.timers.forEach(clearTimeout); w.res(ev || []); return true; }
    this.render(ev || []); return true;
  }
  submit(seat, a) {
    const w = this.waiter; if (!w || !this.alive) return false;
    if (seat >= 0) { const seats = w.pr.race ? w.pr.race.seats : [w.pr.seat]; if (!seats.includes(seat)) return this.side(seat, a); }
    let ev; try { ev = this.G.act(this.S, seat, a, w.pr); } catch (e) { console.error(e); return false; }
    if (ev === false) return false;
    this.waiter = null; w.timers.forEach(clearTimeout); w.res(ev || []); return true;
  }
}
function G_aiDelay(m, s, pr) {
  if (m.G.aiDelay) { const d = m.G.aiDelay(m.S, s, pr, m.players[s].level ?? 1); if (d !== undefined) return d; }
  let base = m.think(pr);
  // 사람 플레이어가 모두 빠진 뒤엔 빠르게
  if (m.G.humansDone && m.G.humansDone(m.S)) base = 180;
  return base;
}
function filterEv(ev, seat) { const out = []; for (const e of ev) { if (e.t === 'private') { if (e.s === seat) out.push(e.e); } else out.push(e); } return out; }

/** 테이블 화면 그리기 (로컬/원격 공용) */
/** 다시 그리기: 통째로 바꾸되, data-keep 표시가 있는 요소는 같은 노드를 그대로 다시 씀
 *  (말이 (0,0)에서 다시 날아오거나 카드·창의 등장 애니메이션이 매번 다시 재생되는 것을 막음)
 *  data-keep-style: 인라인 style은 새 값만 덮어씀 (JS가 넣은 transform·크기는 유지)
 *  data-live 자식(3D 캔버스 등)은 떼지 않고 그대로 둠 · data-scroll: 스크롤 위치 유지 */
/** 다시 쓴 노드는 문서에서 잠깐 떼었다 붙이는 동안 CSS 애니메이션이 처음부터 다시 돌아서(창이 깜빡임), 돌던 자리로 되돌리고 이미 끝난 건 끝난 채로 둠 */
const animKey = a => a.animationName + (a.effect.pseudoElement || '');
function animRun(root) { if (!document.getAnimations) return null; const m = new Map(); for (const a of document.getAnimations()) { const t = a.animationName && a.effect && a.effect.target; if (!t || !root.contains(t)) continue; if (!m.has(t)) m.set(t, {}); m.get(t)[animKey(a)] = a.currentTime; } return m; }
function animKeep(root, kept, run) {
  for (const a of document.getAnimations()) {
    const t = a.animationName && a.effect && a.effect.target; if (!t || !root.contains(t)) continue; const k = t.closest('[data-keep]'), q = kept.get(k); if (!q || (t !== k && !q.same)) continue; // 새로 생긴 노드는 그대로 재생
    const r = run.get(t), at = r ? r[animKey(a)] : null; try { if (at != null) a.currentTime = at; else if (t !== k || q.was.includes(a.animationName)) a.finish(); } catch (e) { }
  }
}
const keyHash = s => { let h = 5381; for (let i = 0; i < s.length; i++) h = (h * 33 ^ s.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
function setKeep(root, html) {
  const old = new Map();
  root.querySelectorAll('[data-keep]').forEach(e => { if (!old.has(e.dataset.keep)) old.set(e.dataset.keep, e); });
  const scr = new Map(); root.querySelectorAll('[data-scroll]').forEach(e => { if (e.scrollTop) scr.set(e.dataset.scroll, e.scrollTop); });
  const live = [...root.querySelectorAll('[data-live]')].map(e => [e, e.parentNode]), kept = new Map(), was = new Map(), run = animRun(root);
  if (run) old.forEach(o => { if (o.hasAttribute('class')) was.set(o, getComputedStyle(o).animationName); });
  live.forEach(([e]) => e.remove()); // 3D 캔버스는 지워지는 옛 노드와 같이 버려지지 않게 먼저 빼 둠 (아래에서 같은 틀로 바로 돌려놓음)
  root.innerHTML = html;
  if (old.size) root.querySelectorAll('[data-keep]').forEach(n => {
    const o = old.get(n.dataset.keep); if (!o || !n.isConnected) return; old.delete(n.dataset.keep);
    for (const a of [...o.attributes]) if (a.name !== 'style' && !n.hasAttribute(a.name)) o.removeAttribute(a.name);
    for (const a of [...n.attributes]) if (a.name !== 'style' && o.getAttribute(a.name) !== a.value) o.setAttribute(a.name, a.value);
    if ('keepStyle' in n.dataset) { const ns = n.style; for (let i = 0; i < ns.length; i++) o.style.setProperty(ns[i], ns.getPropertyValue(ns[i])); }
    else if (o.getAttribute('style') !== n.getAttribute('style')) { if (n.hasAttribute('style')) o.setAttribute('style', n.getAttribute('style')); else o.removeAttribute('style'); }
    const lv = [...o.children].filter(c => c.hasAttribute('data-live'));
    const cur = [...o.childNodes].filter(c => !(c.nodeType === 1 && c.hasAttribute('data-live')));
    const same = cur.length === n.childNodes.length && cur.every((c, i) => c.isEqualNode(n.childNodes[i]));
    if (!same) o.replaceChildren(...lv, ...n.childNodes);
    n.replaceWith(o); kept.set(o, { same, was: (was.get(o) || '').split(', ') });
  });
  live.forEach(([e, par]) => { // 원래 있던 틀(같은 data-keep)로 돌려놓음. 틀이 없어졌으면 다음 attach가 알아서 붙임
    if (e.isConnected) return;
    const k = par && par.dataset && par.dataset.keep, host = k ? root.querySelector(`[data-keep="${CSS.escape(k)}"]`) : null;
    if (host) host.insertBefore(e, host.firstChild);
  });
  root.querySelectorAll('[data-scroll]').forEach(e => { const v = scr.get(e.dataset.scroll); if (v) e.scrollTop = v; });
  if (kept.size && run) animKeep(root, kept, run);
}
function drawTable(G, V, ui, ev) {
  const root = $('#table'), bar = $('#bar'); if (!root) return;
  const out = G.render(V, ui);
  setKeep(root, out.table); bar.innerHTML = out.bar ? `<div class="bar-in">${out.bar}</div>` : '';
  bar.classList.toggle('empty', !out.bar);
  if (G.afterRender) { try { G.afterRender(V, ui, ev); } catch (e) { console.error(e); } }
  if (ev && ev.length) showEvents(ev, V);
}
function seatNode(s) { return s === 'center' ? $('#table .fx-center') : $(`#table [data-seat="${s}"]`); }
function showEvents(ev, V) {
  let delay = 0;
  for (const e of ev) {
    switch (e.t) {
      case 'say': { setTimeout(() => UI.bubble(seatNode(e.s), e.x), delay); delay += 120; break; } // 화면이 다시 그려졌을 수 있어서 띄울 때 자리를 찾음
      case 'sfx': Sound.play(e.n); break;
      case 'float': UI.float(seatNode(e.s) || $('#table'), e.x, e.c || ''); break;
      case 'toast': UI.toast(e.x); break;
      case 'banner': UI.banner(e.x, e.c || ''); break;
      case 'fx': UI.fx(e.k, e.x, e.e); break;
    }
  }
}
/** 좌석 박스 */
function seatBox(V, i, o = {}) {
  const p = V.P[i]; const cls = ['seat']; if (o.turn) cls.push('turn'); if (o.cls) cls.push(o.cls); if (o.dim) cls.push('dim');
  const tag = p.kind === 'ai' || p.drop ? '<i class="tag ai">AI</i>' : p.kind === 'remote' ? '<i class="tag net">온라인</i>' : (V.mode === 'online' ? '<i class="tag host">방장</i>' : '');
  return `<div class="${cls.join(' ')}" data-seat="${i}"><div class="av">${img(p.av)}${o.badge || ''}</div><div class="nm">${esc(p.name)}${i === V.me ? '' : tag}</div>${o.info ? `<div class="info">${o.info}</div>` : ''}</div>`;
}
/** 나를 기준으로 다른 좌석 순서 */
function others(V, n) { const a = []; for (let k = 1; k < n; k++) a.push((V.me + k) % n); return a; }
function btn(label, act, cls = 'white', o = {}) {
  const dis = o.disabled ? ' disabled' : '';
  const at = act ? ` data-act='${JSON.stringify(act)}'` : o.ui ? ` data-ui="${o.ui}"` : '';
  return `<button class="btn ${cls}${o.big ? ' big' : ''}"${at}${dis}><span>${label}</span>${o.sub ? `<small>${o.sub}</small>` : ''}</button>`;
}
function waitMsg(V) { if (V.wait >= 0 && V.P[V.wait]) return `${esc(V.P[V.wait].name)}의 차례…`; return ''; }

/** 화면 이벤트 위임 (한 번만 등록) */
function bindTableClicks() {
  document.addEventListener('click', e => {
    const t = e.target.closest('#table [data-act], #bar [data-act], #table [data-ui], #bar [data-ui]');
    if (!t || t.disabled || !CUR || !CUR.ui) return;
    if (t.dataset.act) { const now = performance.now(); if (now - (bindTableClicks.last || 0) < 350) return; bindTableClicks.last = now; Sound.play('click'); CUR.ui.send(JSON.parse(t.dataset.act)); }
    else CUR.ui.onUi(t.dataset.ui, t);
  });
}

/* 카드·패 id는 무작위 — id만 보고 어떤 패인지 알 수 없음 */
const cardId = () => RNG.u32().toString(36) + RNG.u32().toString(36).slice(0, 4);

/* ---------- 게임 목록 (각 게임 파일이 채움) ---------- */
const GAMES = {};
const isHuman = p => p.kind !== 'ai';
