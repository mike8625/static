'use strict';

/* ===================== 全局提示 ===================== */
let toastTimer = 0;
function toast(msg) {
  const t = $('toast');
  if (!t) return;
  t.textContent = msg;
  t.classList.add('show');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove('show'), 2300);
}

let flashTimer = 0;
function showFlash(main, sub) {
  const f = $('flash');
  if (!f) return;
  $('flash-main').textContent = main;
  $('flash-sub').textContent = sub || '';
  f.classList.add('show');
  f.classList.toggle('excite', main.indexOf('你') === 0 && main.indexOf('得') > -1);
  clearTimeout(flashTimer);
  flashTimer = setTimeout(() => {
    f.classList.remove('show');
    f.classList.remove('excite');
  }, 1500);
}

/* ===================== 屏幕切换 ===================== */
function showTitleScreen() {
  ['hud', 'pause-screen', 'end-screen', 'settings-screen', 'howto-screen'].forEach((id) => {
    const el = $(id);
    if (el) el.classList.add('hidden');
  });
  $('title-screen').classList.remove('hidden');
  document.body.classList.remove('in-game');
  refreshFullscreenLabels();
}

function showEndScreen(won, score, target) {
  const title = $('end-title');
  title.textContent = won ? '你赢了！' : '电脑获胜';
  title.classList.toggle('lose', !won);
  $('end-score').innerHTML = `${score}<div class="end-sub">${modeLabel(target)}</div>`;
  $('hud').classList.add('hidden');
  $('end-screen').classList.remove('hidden');
}

function hideEndScreen() {
  $('end-screen').classList.add('hidden');
}

/* ===================== 全屏 ===================== */
// F11 原生全屏不会设置 fullscreenElement，用窗口尺寸是否铺满屏幕来辅助判断
function isFullscreenShown() {
  if (document.fullscreenElement) return true;
  const sw = (window.screen && window.screen.width) || 0;
  const sh = (window.screen && window.screen.height) || 0;
  if (!sw || !sh) return false;
  return Math.abs(window.innerWidth - sw) <= 4 && Math.abs(window.innerHeight - sh) <= 4;
}

function toggleFullscreen() {
  const d = document;
  if (d.fullscreenElement) {
    const fn = d.exitFullscreen || d.webkitExitFullscreen;
    if (fn) {
      const p = fn.call(d);
      if (p && p.catch) p.catch(() => {});
    }
  } else if (isFullscreenShown()) {
    // F11 是浏览器级全屏，网页无权退出，只能提示用户再按一次 F11
    toast('这是浏览器 F11 全屏，网页无权退出：请再按一次 F11 恢复窗口');
  } else {
    const el = d.documentElement;
    const fn = el.requestFullscreen || el.webkitRequestFullscreen;
    if (fn) {
      const p = fn.call(el);
      if (p && p.catch) p.catch(() => toast('当前环境不允许全屏'));
    }
  }
}

function refreshFullscreenLabels() {
  const label = isFullscreenShown() ? '窗口' : '全屏';
  ['btn-fullscreen-title', 'btn-fullscreen-pause'].forEach((id) => {
    const b = $(id);
    if (b) b.textContent = label;
  });
}

/* ===================== 暂停 / 说明 / 设置 ===================== */
function openPause() {
  if (pauseGame()) $('pause-screen').classList.remove('hidden');
}

function closePause() {
  $('pause-screen').classList.add('hidden');
  resumeGame();
  refreshHUD();
}

function openSettings() {
  $('settings-screen').classList.remove('hidden');
}

function closeSettings() {
  $('settings-screen').classList.add('hidden');
}

let howtoOrigin = 'title';
function openHowto(origin) {
  howtoOrigin = origin;
  $('howto-screen').classList.remove('hidden');
}

function closeHowto() {
  $('howto-screen').classList.add('hidden');
}

function handleEsc() {
  if (!$('settings-screen').classList.contains('hidden')) { closeSettings(); return; }
  if (!$('howto-screen').classList.contains('hidden')) { closeHowto(); return; }
  if (game.state === 'paused') { closePause(); return; }
  if (game.state === 'playing' || game.state === 'point') openPause();
}

function beginMatch() {
  Sfx.ensure();
  if (settings.autoFullscreen && !isFullscreenShown()) toggleFullscreen();
  ['title-screen', 'end-screen', 'pause-screen', 'settings-screen', 'howto-screen'].forEach((id) => {
    const el = $(id);
    if (el) el.classList.add('hidden');
  });
  $('hud').classList.remove('hidden');
  document.body.classList.add('in-game');
  startMatch();
}

/* ===================== 配色工具 ===================== */
function hslToHex(h, s, l) {
  s /= 100; l /= 100;
  const k = (n) => (n + h / 30) % 12;
  const a = s * Math.min(l, 1 - l);
  const f = (n) => l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)));
  const to = (x) => Math.round(255 * x).toString(16).padStart(2, '0');
  return '#' + to(f(0)) + to(f(8)) + to(f(4));
}

/* ===================== 皮肤 ===================== */
function applySkins() {
  player.applySkin(settings.skinPlayer);
  com.applySkin(settings.skinCom);
  syncFaceNotes();
}

function applyRenderMode() {
  player.applyDisplayMode(settings.renderMode);
  com.applyDisplayMode('normal');
}

function applyBallColor() {
  setBallColor(settings.ballColor);
}

function applyAimPanel() {
  const p = $('aim-panel');
  if (!p) return;
  const mode = settings.aimPanel || 'dim';
  p.classList.toggle('aim-dim', mode === 'dim');
  p.classList.toggle('aim-hide', mode === 'hide');
}

function skinMatchesPreset(skin, p) {
  return ['shirt', 'shorts', 'skin', 'hair'].every(
    (k) => String(skin[k]).toLowerCase() === p[k].toLowerCase()
  );
}

function buildSkinChips(containerId, skinKey) {
  const box = $(containerId);
  if (!box) return;
  box.innerHTML = '';
  SKIN_PRESETS.forEach((p) => {
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.dataset.preset = p.id;
    chip.innerHTML = `<span class="dot" style="background:${p.shirt}"></span>${p.name}`;
    chip.addEventListener('click', () => {
      const skin = settings[skinKey];
      skin.shirt = p.shirt;
      skin.shorts = p.shorts;
      skin.skin = p.skin;
      skin.hair = p.hair;
      skin.face = p.face;
      skin.faceImage = null;
      skin.preset = p.id;
      applySkins();
      syncSkinInputs();
      syncSkinChips();
      saveSoon();
    });
    box.appendChild(chip);
  });
}

function syncSkinChips() {
  [['skin-chips-player', 'skinPlayer'], ['skin-chips-com', 'skinCom']].forEach(([id, key]) => {
    const box = $(id);
    if (!box) return;
    box.querySelectorAll('.chip').forEach((ch) => {
      const p = SKIN_PRESETS.find((x) => x.id === ch.dataset.preset);
      ch.classList.toggle('active', !!p && skinMatchesPreset(settings[key], p));
    });
  });
}

function syncSkinInputs() {
  const p = settings.skinPlayer, c = settings.skinCom;
  $('player-shirt').value = p.shirt;
  $('player-shorts').value = p.shorts;
  $('player-skin').value = p.skin;
  $('player-hair').value = p.hair;
  $('player-face').value = p.face;
  $('com-shirt').value = c.shirt;
  $('com-shorts').value = c.shorts;
  $('com-skin').value = c.skin;
  $('com-hair').value = c.hair;
  $('com-face').value = c.face;
}

function syncFaceNotes() {
  const note = (skin) => skin.faceImage ? '已使用上传照片（覆盖脸型）' : '使用内置脸型';
  const pn = $('player-face-note'), cn = $('com-face-note');
  if (pn) pn.textContent = note(settings.skinPlayer);
  if (cn) cn.textContent = note(settings.skinCom);
}

function randomSkinFor(key) {
  const s = settings[key];
  s.shirt = hslToHex(Math.random() * 360, rand(55, 82), rand(34, 55));
  s.shorts = hslToHex(Math.random() * 360, rand(12, 45), rand(8, 20));
  s.skin = pick(['#fabc89', '#f6c39a', '#e8b98a', '#c98d5f', '#9c6b45', '#ffd9c0']);
  s.hair = pick(['#2a1305', '#1b0f08', '#141414', '#5a3a22', '#d9b06b', '#3d2b1f']);
  s.face = pick(FACE_STYLES).id;
  s.faceImage = null;
  s.preset = 'custom';
  applySkins();
  syncSkinInputs();
  syncSkinChips();
  saveSoon();
}

/* ===================== 场馆 ===================== */
function buildVenueChips() {
  const box = $('venue-chips');
  if (!box) return;
  box.innerHTML = '';
  Object.keys(VENUES).forEach((key) => {
    const v = VENUES[key];
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'chip';
    chip.dataset.venue = key;
    chip.innerHTML = `<span class="dot" style="background:${v.accent}"></span>${v.name}`;
    chip.addEventListener('click', () => {
      settings.venue = key;
      buildArena();
      syncVenueChips();
      syncArenaInputs();
      saveSoon();
    });
    box.appendChild(chip);
  });
}

function syncVenueChips() {
  const box = $('venue-chips');
  if (!box) return;
  box.querySelectorAll('.chip').forEach((ch) => {
    ch.classList.toggle('active', ch.dataset.venue === settings.venue);
  });
}

function updateWallNote() {
  const n = $('wall-note');
  if (!n) return;
  n.textContent = settings.wallImage
    ? '已使用自定义墙面图（保存在浏览器本地）。点击“清除墙面图”可恢复场馆默认墙面。'
    : '挡板与观众会随场馆主题变化，可单独改挡板颜色或上传整张墙面贴图。';
}

let arenaTimer = 0;
function scheduleArenaRebuild(delay) {
  clearTimeout(arenaTimer);
  arenaTimer = setTimeout(() => buildArena(), delay || 180);
}

/* ===================== 设置同步 ===================== */
function syncArenaInputs() {
  const v = VENUES[settings.venue] || VENUES.classic;
  $('barrier-color').value = settings.barrierColor || v.barrierColor;
  $('crowd-enabled').value = settings.crowd ? '1' : '0';
  $('crowd-density').value = String(settings.crowdDensity);
  $('crowd-density').title = `观众密度：${settings.crowdDensity}`;
  $('ball-color').value = settings.ballColor;
}

function syncSettingsUI() {
  syncSkinInputs();
  syncSkinChips();
  syncFaceNotes();
  syncVenueChips();
  syncArenaInputs();
  $('render-mode').value = settings.renderMode;
  $('difficulty').value = settings.difficulty;
  $('match-target').value = String(settings.matchTarget);
  $('camera-mode').value = settings.camera;
  $('sensitivity').value = String(settings.sensitivity);
  $('volume').value = String(settings.volume);
  $('auto-fullscreen').value = settings.autoFullscreen ? '1' : '0';
  $('trail-enabled').value = settings.trail ? '1' : '0';
  $('aim-panel-mode').value = settings.aimPanel || 'dim';
  updateWallNote();
}

function resetSettings() {
  settings = JSON.parse(JSON.stringify(DEFAULTS));
  saveSettings();
  syncSettingsUI();
  applySkins();
  applyRenderMode();
  applyBallColor();
  applyAimPanel();
  buildArena();
  Sfx.setVolume(settings.volume);
  refreshHUD();
  toast('已恢复默认设置');
}

/* ===================== 图片读取 ===================== */
function readImageFile(file, maxW, maxH, cb) {
  if (!file || !/^image\//.test(file.type)) { toast('请选择图片文件'); return; }
  const reader = new FileReader();
  reader.onload = () => {
    const img = new Image();
    img.onload = () => {
      const s = Math.min(1, maxW / img.width, maxH / img.height);
      const w = Math.max(1, Math.round(img.width * s));
      const h = Math.max(1, Math.round(img.height * s));
      const c = makeCanvas(w, h);
      c.getContext('2d').drawImage(img, 0, 0, w, h);
      cb(c.toDataURL('image/jpeg', 0.88));
    };
    img.onerror = () => toast('图片解析失败');
    img.src = reader.result;
  };
  reader.onerror = () => toast('文件读取失败');
  reader.readAsDataURL(file);
}

/* ===================== 控件绑定 ===================== */
function bindSettingsEvents() {
  [['player', 'skinPlayer'], ['com', 'skinCom']].forEach(([pref, key]) => {
    ['shirt', 'shorts', 'skin', 'hair'].forEach((field) => {
      $(`${pref}-${field}`).addEventListener('input', (e) => {
        settings[key][field] = e.target.value;
        settings[key].preset = 'custom';
        applySkins();
        syncSkinChips();
        saveSoon();
      });
    });
    $(`${pref}-face`).addEventListener('change', (e) => {
      settings[key].face = e.target.value;
      applySkins();
      saveSoon();
    });
    $(`${pref}-facefile`).addEventListener('change', (e) => {
      const f = e.target.files && e.target.files[0];
      if (f) {
        readImageFile(f, 320, 320, (url) => {
          settings[key].faceImage = url;
          applySkins();
          saveSettings();
          toast('已应用自定义脸图');
        });
      }
      e.target.value = '';
    });
    $(`${pref}-facereset`).addEventListener('click', () => {
      settings[key].faceImage = null;
      applySkins();
      saveSoon();
      toast('已清除照片');
    });
    $(`${pref}-random`).addEventListener('click', () => randomSkinFor(key));
  });

  $('render-mode').addEventListener('change', (e) => {
    settings.renderMode = e.target.value;
    applyRenderMode();
    saveSoon();
  });

  $('barrier-color').addEventListener('input', (e) => {
    settings.barrierColor = e.target.value;
    scheduleArenaRebuild(180);
    saveSoon();
  });

  $('ball-color').addEventListener('change', (e) => {
    settings.ballColor = e.target.value;
    applyBallColor();
    saveSoon();
  });

  $('crowd-enabled').addEventListener('change', (e) => {
    settings.crowd = e.target.value === '1';
    buildArena();
    saveSoon();
  });

  $('crowd-density').addEventListener('input', (e) => {
    settings.crowdDensity = Number(e.target.value);
    e.target.title = `观众密度：${settings.crowdDensity}`;
    scheduleArenaRebuild(220);
    saveSoon();
  });

  $('wall-upload').addEventListener('change', (e) => {
    const f = e.target.files && e.target.files[0];
    if (f) {
      readImageFile(f, 1366, 900, (url) => {
        settings.wallImage = url;
        buildArena();
        updateWallNote();
        saveSettings();
        toast('墙面图已应用');
      });
    }
    e.target.value = '';
  });

  $('wall-reset').addEventListener('click', () => {
    settings.wallImage = null;
    buildArena();
    updateWallNote();
    saveSoon();
    toast('已恢复默认墙面');
  });

  $('difficulty').addEventListener('change', (e) => {
    settings.difficulty = e.target.value;
    saveSoon();
  });

  $('match-target').addEventListener('change', (e) => {
    settings.matchTarget = Number(e.target.value);
    saveSoon();
    if (game.state !== 'title' && game.state !== 'end') {
      toast('分数设置将在下一局开始时生效');
    }
  });

  $('camera-mode').addEventListener('change', (e) => {
    settings.camera = e.target.value;
    saveSoon();
  });

  $('sensitivity').addEventListener('input', (e) => {
    settings.sensitivity = Number(e.target.value);
    saveSoon();
  });

  $('volume').addEventListener('input', (e) => {
    settings.volume = Number(e.target.value);
    Sfx.setVolume(settings.volume);
    saveSoon();
  });

  $('auto-fullscreen').addEventListener('change', (e) => {
    settings.autoFullscreen = e.target.value === '1';
    saveSoon();
  });

  $('trail-enabled').addEventListener('change', (e) => {
    settings.trail = e.target.value === '1';
    saveSoon();
  });

  $('aim-panel-mode').addEventListener('change', (e) => {
    settings.aimPanel = e.target.value;
    applyAimPanel();
    saveSoon();
  });

  $('settings-reset').addEventListener('click', resetSettings);
}

function bindButtons() {
  $('btn-start').addEventListener('click', beginMatch);
  $('btn-howto').addEventListener('click', () => openHowto('title'));
  $('btn-settings-title').addEventListener('click', openSettings);
  ['btn-fullscreen-title', 'btn-fullscreen-pause'].forEach((id) => {
    $(id).addEventListener('click', toggleFullscreen);
  });

  $('howto-x').addEventListener('click', closeHowto);
  $('btn-resume').addEventListener('click', closePause);
  $('btn-howto-pause').addEventListener('click', () => openHowto('pause'));

  $('btn-restart').addEventListener('click', () => {
    $('pause-screen').classList.add('hidden');
    startMatch();
  });
  $('btn-quit-title').addEventListener('click', () => {
    $('pause-screen').classList.add('hidden');
    toTitle();
  });

  $('btn-again').addEventListener('click', () => {
    hideEndScreen();
    $('hud').classList.remove('hidden');
    startMatch();
  });
  $('btn-end-title').addEventListener('click', () => {
    hideEndScreen();
    toTitle();
  });

  $('settings-x').addEventListener('click', closeSettings);
  $('settings-close').addEventListener('click', closeSettings);
}

/* ===================== 键盘 ===================== */
const AIM_KEYS = {
  q: [0, 0], w: [0, 1], e: [0, 2],
  a: [1, 0], s: [1, 1], d: [1, 2],
  z: [2, 0], x: [2, 1], c: [2, 2]
};

function bindKeyboard() {
  document.addEventListener('keydown', (e) => {
    const tag = (e.target && e.target.tagName) || '';
    if (/INPUT|SELECT|TEXTAREA/.test(tag)) return;
    const k = e.key.toLowerCase();

    if (k === 'escape') {
      e.preventDefault();
      handleEsc();
      return;
    }
    if (game.state !== 'playing') return;
    if (AIM_KEYS[k]) {
      setAim(AIM_KEYS[k][0], AIM_KEYS[k][1]);
      return;
    }
    if (k === 'j') swingPower(1);
    else if (k === 'k') swingPower(2);
    else if (k === 'l') swingPower(3);
  });
}

/* ===================== 启动 ===================== */
let lastFrame = 0;
function loop(now) {
  const dt = Math.min((now - lastFrame) / 1000, 0.05);
  lastFrame = now;
  tickGame(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(loop);
}

function boot() {
  resizeRenderer();
  window.addEventListener('resize', () => {
    resizeRenderer();
    refreshFullscreenLabels();
  });
  document.addEventListener('fullscreenchange', refreshFullscreenLabels);
  document.addEventListener('webkitfullscreenchange', refreshFullscreenLabels);

  ['player-face', 'com-face'].forEach((id) => {
    $(id).innerHTML = FACE_STYLES.map((f) => `<option value="${f.id}">${f.name}</option>`).join('');
  });

  buildSkinChips('skin-chips-player', 'skinPlayer');
  buildSkinChips('skin-chips-com', 'skinCom');
  buildVenueChips();
  bindSettingsEvents();
  bindButtons();
  bindKeyboard();

  syncSettingsUI();
  applySkins();
  applyRenderMode();
  applyBallColor();
  applyAimPanel();
  Sfx.setVolume(settings.volume);
  buildArena();

  showTitleScreen();
  refreshHUD();
  updateAimUI();

  lastFrame = performance.now();
  requestAnimationFrame(loop);
}

boot();
