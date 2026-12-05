'use strict';

/* ===================== 基础常量 ===================== */
const TABLE = { W: 1.525, L: 2.74, TOP: 0.76, NET_H: 0.1525, NET_TOP: 0.76 + 0.1525 };
const BALL_R = 0.021;
const GRAV = 9.81;
const PHYS_STEP = 1 / 240;
const PLAYER_BOUNDS = { X: 2.7, Z_MIN: 1.55, Z_MAX: 3.5 };
const AIM_DEPTHS = [1.2, 0.85, 0.45];
const AIM_XS = [-0.55, 0, 0.55];
const KEY_SETTINGS = 'csmash-html-settings-v1';

const $ = (id) => document.getElementById(id);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const rand = (a, b) => a + Math.random() * (b - a);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];
const makeCanvas = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };

/* ===================== 皮肤预设 ===================== */
const SKIN_PRESETS = [
  { id: 'blue',    name: '蓝衣经典', shirt: '#03577d', shorts: '#000000', skin: '#fabc89', hair: '#2a1305', face: 'smile' },
  { id: 'red',     name: '赤焰',     shirt: '#c01f2e', shorts: '#161616', skin: '#f6c39a', hair: '#1b0f08', face: 'cool' },
  { id: 'green',   name: '松绿',     shirt: '#1e7a4f', shorts: '#0c1c14', skin: '#e8b98a', hair: '#241207', face: 'calm' },
  { id: 'black',   name: '黑金',     shirt: '#171a20', shorts: '#2b2b2b', skin: '#e8b98a', hair: '#0d0d0d', face: 'sunglass' },
  { id: 'pink',    name: '樱粉',     shirt: '#e88bb4', shorts: '#5d2b46', skin: '#ffd9c0', hair: '#5a2c1f', face: 'anime' },
  { id: 'violet',  name: '紫罗兰',   shirt: '#6b4bd6', shorts: '#141321', skin: '#f2c6a0', hair: '#241a33', face: 'wink' },
  { id: 'retro',   name: '复古红蓝', shirt: '#e12442', shorts: '#1d2f5e', skin: '#f3c9a0', hair: '#2a1305', face: 'smile' }
];

const FACE_STYLES = [
  { id: 'smile', name: '微笑' },
  { id: 'cool', name: '冷酷' },
  { id: 'anime', name: '动漫大眼' },
  { id: 'calm', name: '淡定' },
  { id: 'wink', name: '眨眼' },
  { id: 'sunglass', name: '墨镜' }
];

/* ===================== 场馆主题 ===================== */
const VENUES = {
  classic: {
    name: '经典体育馆',
    bg: '#081323', fogColor: '#081323', fogNear: 15, fogFar: 36,
    wallTop: '#0c2b4a', wallBottom: '#123e63', wallText: 'TABLE TENNIS OPEN', accent: '#3fa9f5', deco: 'panels',
    barrierColor: '#0b4f80', barrierText: 'TABLE TENNIS',
    floorType: 'wood', floorBase: '#5a4630', table: '#135a9e',
    crowdPalette: ['#e8eef7', '#9fb7d6', '#f2c14e', '#d95d5d', '#5dbb63', '#b28dd6'],
    stepColor: '#1b2733',
    hemiSky: '#cfe4ff', hemiGround: '#1a2636', hemiIntensity: 0.65,
    sunColor: '#ffffff', sunIntensity: 1.0, sunPos: [4.5, 9, 4]
  },
  dojo: {
    name: '和风道场',
    bg: '#140f0a', fogColor: '#140f0a', fogNear: 14, fogFar: 34,
    wallTop: '#3a2a18', wallBottom: '#241a10', wallText: '乒乓球道场', accent: '#d98e3b', deco: 'bamboo',
    barrierColor: '#5b3a1e', barrierText: 'TABLE TENNIS DOJO',
    floorType: 'tatami', floorBase: '#8a7a4d', table: '#1f6b4a',
    crowdPalette: ['#e7dcc8', '#c9b28e', '#a86b4c', '#7d8b6a', '#d9a05b', '#b7845e'],
    stepColor: '#2a2016',
    hemiSky: '#ffe6c2', hemiGround: '#221810', hemiIntensity: 0.55,
    sunColor: '#ffd9a0', sunIntensity: 0.9, sunPos: [3, 8, 3]
  },
  beach: {
    name: '海边沙滩',
    bg: '#5fa3c8', fogColor: '#7fb6d4', fogNear: 18, fogFar: 42,
    wallTop: '#2b6d8f', wallBottom: '#174e6e', wallText: 'SUMMER OPEN', accent: '#ffd166', deco: 'sun',
    barrierColor: '#0f6f8f', barrierText: 'BEACH CUP',
    floorType: 'sand', floorBase: '#c9a76b', table: '#0f5f86',
    crowdPalette: ['#f7f1e3', '#ffd166', '#7ad3d0', '#ff8b6b', '#8ed081', '#f5a3c7'],
    stepColor: '#8a6f47',
    hemiSky: '#dff4ff', hemiGround: '#8a6f47', hemiIntensity: 0.85,
    sunColor: '#fff3d0', sunIntensity: 1.05, sunPos: [5, 10, 2]
  },
  space: {
    name: '太空竞技场',
    bg: '#04060d', fogColor: '#04060d', fogNear: 13, fogFar: 34,
    wallTop: '#0a0f1e', wallBottom: '#05070f', wallText: 'ORBIT CUP', accent: '#8f6bff', deco: 'stars',
    barrierColor: '#1a1440', barrierText: 'SPACE TABLE TENNIS',
    floorType: 'metal', floorBase: '#151a22', table: '#2a3340',
    crowdPalette: ['#c9d4e8', '#8f9bb8', '#b39dff', '#7cd3ff', '#e8e8f0', '#9a88c9'],
    stepColor: '#0d1118',
    hemiSky: '#9fb4ff', hemiGround: '#05060a', hemiIntensity: 0.35,
    sunColor: '#dce6ff', sunIntensity: 1.15, sunPos: [4, 9, -3]
  },
  neon: {
    name: '霓虹赛博',
    bg: '#070312', fogColor: '#0a0418', fogNear: 12, fogFar: 34,
    wallTop: '#160a2e', wallBottom: '#0a0518', wallText: 'NEO SMASH', accent: '#ff4fd8', deco: 'grid',
    barrierColor: '#241040', barrierText: 'NEO SMASH ARENA',
    floorType: 'neon', floorBase: '#0a0715', table: '#1a2a4a',
    crowdPalette: ['#ff4fd8', '#43c0f2', '#b39dff', '#ffd166', '#e8e8f0', '#7cd3ff'],
    stepColor: '#120a22',
    hemiSky: '#c9b8ff', hemiGround: '#0a0514', hemiIntensity: 0.4,
    sunColor: '#ffd9ff', sunIntensity: 0.9, sunPos: [4, 8, 4]
  }
};

/* ===================== AI 等级（含原作 Tsuborish） ===================== */
const DIFFICULTIES = {
  easy:      { label: 'Easy',      speed: 2.35, reaction: 0.26, aimErr: 0.27, hitBonus: 0.0, shotScale: 0.54, aimWidth: 0.45, punish: false, missRate: 0.28 },
  normal:    { label: 'Normal',    speed: 2.9, reaction: 0.18, aimErr: 0.16, hitBonus: 0.5, shotScale: 0.656, aimWidth: 0.60, punish: false, missRate: 0.22 },
  hard:      { label: 'Hard',      speed: 3.6, reaction: 0.09, aimErr: 0.07, hitBonus: 1.0, shotScale: 0.720, aimWidth: 1.00, punish: false, missRate: 0.10 },
  tsuborish: { label: 'Tsuborish', speed: 4.2, reaction: 0.04, aimErr: 0.03, hitBonus: 1.3, shotScale: 0.800, aimWidth: 1.00, punish: true, missRate: 0.03 }
};

/* ===================== 默认设置 ===================== */
const DEFAULTS = {
  version: 2,
  skinPlayer: { preset: 'blue', shirt: '#03577d', shorts: '#000000', skin: '#fabc89', hair: '#2a1305', face: 'smile', faceImage: null },
  skinCom:    { preset: 'red',  shirt: '#c01f2e', shorts: '#161616', skin: '#f6c39a', hair: '#1b0f08', face: 'cool',  faceImage: null },
  venue: 'classic',
  wallImage: null,
  barrierColor: null,
  crowd: true,
  crowdDensity: 3,
  ballColor: '#f5f5f5',
  renderMode: 'normal',
  difficulty: 'normal',
  matchTarget: 11,
  sensitivity: 1,
  camera: 'follow',
  volume: 0.7,
  autoFullscreen: false,
  trail: true,
  aimPanel: 'dim'
};

function loadSettings() {
  const s = JSON.parse(JSON.stringify(DEFAULTS));
  try {
    const raw = localStorage.getItem(KEY_SETTINGS);
    if (!raw) return s;
    const o = JSON.parse(raw);
    for (const k of Object.keys(DEFAULTS)) {
      if (k === 'skinPlayer' || k === 'skinCom') {
        if (o[k] && typeof o[k] === 'object') Object.assign(s[k], o[k]);
      } else if (o[k] !== undefined) {
        s[k] = o[k];
      }
    }
    // 旧存档的默认分制是 21 分，迁移为新的默认 11 分制
    if (o.version === undefined) s.matchTarget = 11;
  } catch (e) { /* 忽略损坏的本地配置 */ }
  return s;
}

let settings = loadSettings();
let saveTimer = 0;
function saveSettings() {
  try { localStorage.setItem(KEY_SETTINGS, JSON.stringify(settings)); }
  catch (e) { if (typeof toast === 'function') toast('设置保存失败：本地存储空间不足'); }
}
function saveSoon() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(saveSettings, 250);
}

/* ===================== 音效（WebAudio 合成） ===================== */
const Sfx = {
  ctx: null, master: null, volume: settings.volume,
  ensure() {
    if (!this.ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      this.ctx = new AC();
      this.master = this.ctx.createGain();
      this.master.gain.value = this.volume;
      this.master.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') this.ctx.resume();
    return this.ctx;
  },
  setVolume(v) { this.volume = v; if (this.master) this.master.gain.value = v; },
  tone(freq, dur, type, gain, slide) {
    if (this.volume <= 0) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t0);
    if (slide) o.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t0 + dur);
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(gain || 0.15, t0 + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g).connect(this.master);
    o.start(t0);
    o.stop(t0 + dur + 0.05);
  },
  hit(power) {
    this.tone(300 + power * 90, 0.09, 'square', 0.16, -120);
    this.tone(900, 0.03, 'triangle', 0.09, -300);
  },
  bounce() { this.tone(520, 0.06, 'sine', 0.08, -200); },
  net() { this.tone(200, 0.08, 'sawtooth', 0.06, -60); },
  serve() { this.tone(660, 0.08, 'triangle', 0.1); },
  point(win) {
    if (win) {
      this.tone(660, 0.12, 'triangle', 0.15);
      setTimeout(() => this.tone(880, 0.18, 'triangle', 0.15), 110);
    } else {
      this.tone(330, 0.12, 'sine', 0.11);
      setTimeout(() => this.tone(247, 0.2, 'sine', 0.11), 110);
    }
  },
  cheer(strength) {
    if (this.volume <= 0) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const dur = 1.4;
    const buf = ctx.createBuffer(1, Math.floor(ctx.sampleRate * dur), ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < d.length; i++) {
      d[i] = (Math.random() * 2 - 1) * (0.4 + 0.6 * Math.sin((i / d.length) * Math.PI));
    }
    const src = ctx.createBufferSource();
    src.buffer = buf;
    const bp = ctx.createBiquadFilter();
    bp.type = 'bandpass'; bp.frequency.value = 900; bp.Q.value = 0.7;
    const g = ctx.createGain();
    const t0 = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.11 * (strength || 1), t0 + 0.15);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp).connect(g).connect(this.master);
    src.start();
  },
  ui() { this.tone(520, 0.05, 'triangle', 0.06); }
};
