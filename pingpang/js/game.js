'use strict';

/* ===================== 对局状态 ===================== */
const game = {
  state: 'title',          // title | playing | paused | point | end
  phase: 'serve',          // serve | toss | rally
  sPlayer: 0,
  sCom: 0,
  server: 1,               // 1 = 玩家发球, -1 = 电脑发球
  gamesPlayed: 0,
  target: 11,
  aimRow: 1,
  aimCol: 1,
  serveTimer: 0,
  stateTimer: 0,
  tossed: false,
  prevState: 'playing'
};

const pointer = { x: 0, y: 0 };
let ballAccum = 0;

/* ===================== 发球轮换（对照 PlayGame.cpp GetService） ===================== */
function computeServer(s1, s2, mode, games) {
  let ret;
  if (mode === 5) {
    ret = ((s1 + s2) & 1) ? -1 : 1;
  } else if (mode === 11) {
    if (s1 > 9 && s2 > 9) ret = ((s1 + s2) & 1) ? -1 : 1;
    else ret = ((s1 + s2) % 4 >= 2) ? -1 : 1;
  } else {
    if (s1 > 19 && s2 > 19) ret = ((s1 + s2) & 1) ? -1 : 1;
    else ret = ((s1 + s2) % 10 >= 5) ? -1 : 1;
  }
  if (games % 2) ret = -ret;
  return ret;
}

function isMatchEnd() {
  const a = game.sPlayer, b = game.sCom, t = game.target;
  if (t === 5) return a >= 5 || b >= 5;
  return (a >= t || b >= t) && Math.abs(a - b) >= 2;
}

function modeLabel(t) {
  return t === 5 ? '5 分制 · 每球换发'
    : t === 11 ? '11 分制 · 每 2 球换发'
    : '21 分制 · 每 5 球换发';
}

/* ===================== HUD ===================== */
function refreshHUD() {
  const sp = $('score-player'), sc = $('score-com');
  if (sp) sp.textContent = game.sPlayer;
  if (sc) sc.textContent = game.sCom;
  const tp = $('tag-player'), tc = $('tag-com'), mi = $('match-info'), sb = $('serve-badge');
  if (tp) {
    tp.textContent = '你';
    tp.classList.toggle('serving', game.server === 1);
  }
  if (tc) {
    tc.textContent = 'COM';
    tc.classList.toggle('serving', game.server === -1);
  }
  if (mi) mi.textContent = modeLabel(game.target);
  if (sb) {
    sb.textContent = game.state === 'playing' ? (game.server === 1 ? '你发球' : '电脑发球') : '';
    sb.classList.toggle('hidden', game.state !== 'playing');
  }
}

function updateAimUI() {
  if (typeof document === 'undefined') return;
  document.querySelectorAll('#aim-grid [data-row]').forEach((el) => {
    el.classList.toggle('active',
      Number(el.dataset.row) === game.aimRow && Number(el.dataset.col) === game.aimCol);
  });
}

function setAim(row, col) {
  game.aimRow = clamp(row, 0, 2);
  game.aimCol = clamp(col, 0, 2);
  updateAimUI();
}

/* ===================== 对局流程 ===================== */
function startMatch() {
  game.target = Number(settings.matchTarget) || 11;
  game.sPlayer = 0;
  game.sCom = 0;
  game.gamesPlayed = 0;
  game.server = computeServer(0, 0, game.target, 0);
  player.pos.set(0, 0, 2.2);
  com.pos.set(0, 0, -2.2);
  player.vel.set(0, 0, 0);
  com.vel.set(0, 0, 0);
  game.state = 'playing';
  if (typeof hideEndScreen === 'function') hideEndScreen();
  startServe();
}

function startServe() {
  game.server = computeServer(game.sPlayer, game.sCom, game.target, game.gamesPlayed);
  game.state = 'playing';
  game.phase = 'serve';
  game.tossed = false;
  game.serveTimer = 0;
  game.stateTimer = 0;
  ball.alive = false;
  ball.held = true;
  ball.lastHitter = null;
  ball.bounces = 0;
  ball.legalBounce = false;
  ball.isServe = false;
  ball.serveOwn = false;
  ball.serveB = null;
  ball.spin = 0;
  ball.shotId = 0;
  com.missShotId = -1;
  com.forcedMissId = -1;
  ball.vel.set(0, 0, 0);
  player.swing.active = false;
  com.swing.active = false;
  player.holdPose = false;
  com.holdPose = false;
  com.aiTimer = 0;
  com.aiTarget = { x: 0, z: -2.05 };
  refreshHUD();
}

function tossServe(model) {
  if (game.phase !== 'serve') return;
  game.phase = 'toss';
  game.tossed = true;
  const tp = model.tossPos();
  ball.held = false;
  ball.alive = true;
  ball.pos.set(tp.x, tp.y + 0.36, tp.z);
  ball.prev.copy(ball.pos);
  ball.vel.set(0, 3.4, 0);
  ball.lastHitter = null;
  ball.bounces = 0;
  ball.legalBounce = false;
  ball.isServe = false;
  ball.serveOwn = false;
  ball.serveB = null;
  ball.spin = 0;
  game.tossTimer = 0;
  model.holdPose = false;
  model.tossPose = 0.55;
  if (typeof Sfx !== 'undefined' && Sfx.serve) Sfx.serve();
}

function missedToss() {
  if (game.state !== 'playing' || !game.server) return;
  ball.alive = false;
  ball.held = false;
  ball.spin = 0;
  ball.lastHitter = null;
  pointTo(-game.server, '发球失误：未击中球');
}

function pointTo(side, msg) {
  if (game.state !== 'playing' || !side) return;
  ball.alive = false;
  ball.held = false;
  if (side === 1) game.sPlayer++; else game.sCom++;
  game.state = 'point';
  game.stateTimer = 1.7;
  refreshHUD();
  crowdCheer = 1;
  if (typeof Sfx !== 'undefined') {
    if (Sfx.point) Sfx.point(side === 1);
    if (Sfx.cheer) Sfx.cheer(side === 1 ? 0.9 : 0.55);
  }
  if (typeof showFlash === 'function') {
    showFlash(side === 1 ? '你得一分！' : '电脑得分',
      `${game.sPlayer} : ${game.sCom}${msg ? ' · ' + msg : ''}`);
  }
}

function endMatch() {
  game.state = 'end';
  ball.alive = false;
  ball.held = false;
  refreshHUD();
  const won = game.sPlayer > game.sCom;
  if (typeof showEndScreen === 'function') {
    showEndScreen(won, `${game.sPlayer} : ${game.sCom}`, game.target);
  }
}

function toTitle() {
  game.state = 'title';
  game.phase = 'serve';
  ball.alive = false;
  ball.held = false;
  player.swing.active = false;
  com.swing.active = false;
  player.holdPose = false;
  com.holdPose = false;
  if (typeof showTitleScreen === 'function') showTitleScreen();
}

function pauseGame() {
  if (game.state !== 'playing' && game.state !== 'point') return false;
  game.prevState = game.state;
  game.state = 'paused';
  return true;
}

function resumeGame() {
  if (game.state === 'paused') game.state = game.prevState || 'playing';
}

/* ===================== 击球 ===================== */
function playerTarget() {
  // 九宫格落点比原作少，实际回球在标记点附近随机偏移，模拟原作更密的落点网格
  const z = clamp(-AIM_DEPTHS[game.aimRow] + rand(-0.12, 0.12), -1.28, -0.35);
  const x = clamp(AIM_XS[game.aimCol] + rand(-0.09, 0.09), -0.66, 0.66);
  return new THREE.Vector3(x, TABLE.TOP + 0.02, z);
}

function comTarget(diff) {
  if (diff.punish) {
    let x = -(player.pos.x + player.vel.x * 0.5);
    if (Math.random() < 0.25) x = -x;
    x = clamp(x + rand(-0.06, 0.06), -0.66, 0.66);
    return new THREE.Vector3(x, TABLE.TOP + 0.02, 0.85 + rand(-0.3, 0.3));
  }
  const x = clamp(pick(AIM_XS) * (diff.aimWidth != null ? diff.aimWidth : 1) +
    rand(-1, 1) * diff.aimErr * 2.0 * (diff.aimWidth != null ? diff.aimWidth : 1), -0.7, 0.7);
  const z = clamp(0.45 + Math.random() * 0.75, 0.35, 1.25);
  return new THREE.Vector3(x, TABLE.TOP + 0.02, z);
}

function computeShotVelocity(from, target, speed, spin) {
  const g = GRAV + (spin || 0) * 5;
  const dx = target.x - from.x;
  const dz = target.z - from.z;
  const dy = target.y - from.y;
  const dist = Math.max(0.4, Math.hypot(dx, dz));
  let T = clamp(dist / speed, 0.34, 1.35);
  let vy = 0;
  for (let i = 0; i < 7; i++) {
    vy = (dy + 0.5 * g * T * T) / T;
    const vz = dz / T;
    if (Math.abs(vz) < 1e-4) break;
    const tNet = Math.abs(from.z) / Math.abs(vz);
    const xNet = from.x + (dx / T) * tNet;
    const yNet = from.y + vy * tNet - 0.5 * g * tNet * tNet;
    if (Math.abs(xNet) > TABLE.W / 2 + 0.14 || yNet > TABLE.NET_TOP + 0.05) break;
    T = Math.min(1.6, T * 1.1);
  }
  return { x: dx / T, y: vy, z: dz / T };
}

function computeServeVelocity(from, target, power, model) {
  const sign = from.z >= 0 ? 1 : -1;
  const az = sign * clamp(Math.abs(from.z) - 0.55, 0.5, 1.18);
  const ax = clamp(from.x * 0.45 + (target.x - from.x) * 0.12 + rand(-0.1, 0.1), -0.6, 0.6);
  const ay = TABLE.TOP + BALL_R;
  const dx = ax - from.x;
  const dz = az - from.z;
  const d1 = Math.max(0.1, Math.hypot(dx, dz));
  // 用中等飞行时间解出抛物线，保证球准确落到本方台面后再弹起
  const T1 = clamp(0.24 + d1 * 0.1, 0.28, 0.6);
  const vh = d1 / T1;
  const vy = (ay - from.y) / T1 + 0.5 * GRAV * T1;
  return { x: dx / d1 * vh, y: vy, z: dz / d1 * vh };
}

function redirectServe() {
  const B = ball.serveB;
  if (!B) return;
  const dx = B.x - ball.pos.x;
  const dz = B.z - ball.pos.z;
  const dist = Math.max(0.3, Math.hypot(dx, dz));
  const ux = dx / dist;
  const uz = dz / dist;
  // 低弧线过网：只取刚好能擦网而过的高度
  let vy2 = 1.5;
  let vh = 2;
  for (let i = 0; i < 16; i++) {
    const t2 = 2 * vy2 / GRAV;
    vh = dist / t2;
    const tNet = Math.abs(ball.pos.z) / Math.max(0.001, Math.abs(uz) * vh);
    const yNet = ball.pos.y + vy2 * tNet - 0.5 * GRAV * tNet * tNet;
    if (yNet > TABLE.NET_TOP + 0.04) break;
    vy2 *= 1.055;
  }
  ball.vel.set(ux * vh, vy2, uz * vh);
}

/* 预判球到达击球者身前时的状态，用于自动选择击球方式 */
function predictArrival(side) {
  const p = ball.pos.clone();
  const v = ball.vel.clone();
  const spin = ball.spin || 0;
  const g = GRAV + spin * 5;
  const planeZ = side > 0 ? player.pos.z - 0.55 : com.pos.z + 0.55;
  const dt = 1 / 120;
  for (let t = 0; t < 1.2; t += dt) {
    v.y -= g * dt;
    p.addScaledVector(v, dt);
    if (v.y < 0 && p.y <= TABLE.TOP + BALL_R &&
        Math.abs(p.x) <= TABLE.W / 2 + 0.05 &&
        Math.abs(p.z) <= TABLE.L / 2 + 0.05) {
      p.y = TABLE.TOP + BALL_R;
      v.y = -v.y * 0.72;
      v.x *= 0.985;
      v.z *= 0.985;
    }
    if (side * p.z >= side * planeZ && side * v.z >= 0) break;
    if (p.y <= 0.05 && v.y < 0) break;
  }
  return p;
}

function classifyStroke(p) {
  const inTable = Math.abs(p.x) <= TABLE.W / 2 + 0.12 && Math.abs(p.z) <= TABLE.L / 2 + 0.12;
  // 按真实技术分级：过网以上中等高度拉弧圈，肩以上高球才扣杀
  if (p.y > TABLE.TOP + 0.55) return 'smash';
  if (p.y > TABLE.NET_TOP + 0.06) return 'loop';
  if (inTable) return 'cut';
  return 'drive';
}

function chooseStroke(hitterSide) {
  if (game.phase !== 'rally' || !ball.alive || ball.isServe) return 'normal';
  if (ball.lastHitter === hitterSide) return 'normal';
  return classifyStroke(predictArrival(hitterSide));
}

const STROKE_SPIN = { drive: 0.9, loop: 1.35, cut: -0.8, smash: 0.25, block: 0.2, normal: 0.2 };

function shotSpeed(stroke, power, bonus) {
  const b = bonus || 0;
  if (stroke === 'smash') return 8.4 + power * 0.8 + b;
  if (stroke === 'loop') return 6.3 + power * 0.9 + b;
  if (stroke === 'cut') return 4.5 + power * 0.5 + b * 0.4;
  if (stroke === 'drive') return 5.9 + power * 1.0 + b;
  return 5.0 + power * 1.2 + b;
}

function executeHit(model, side, power, isServe) {
  // 发球必须在台面以上击球，避免从台面下打出无法先落本方台面的球
  if (isServe) {
    if (ball.pos.y < TABLE.TOP + BALL_R + 0.06) return;
    if (side > 0 ? ball.pos.z <= 0 : ball.pos.z >= 0) return;
  }
  const diff = DIFFICULTIES[settings.difficulty] || DIFFICULTIES.normal;
  const target = model.isCom ? comTarget(diff) : playerTarget();
  const stroke = isServe ? 'normal' : (model.swing.stroke || 'normal');
  if (!isServe) {
    if (stroke === 'cut') {
      target.z *= 0.78;
      target.x = clamp(target.x * 0.82, -0.66, 0.66);
    } else if (stroke === 'drive') {
      target.z *= 1.04;
    }
  }
  const from = ball.pos.clone();
  const spin = isServe ? 0 : (STROKE_SPIN[stroke] || 0.2);
  if (!isServe) ball.shotId = (ball.shotId || 0) + 1;
  let v;
  if (isServe) {
    v = computeServeVelocity(from, target, power, model);
    ball.isServe = true;
    ball.serveB = { x: target.x, z: target.z };
  } else {
    const speed = shotSpeed(stroke, power, model.isCom ? (diff.hitBonus || 0) : 0) *
      (model.isCom ? (diff.shotScale || 1) : 1);
    v = computeShotVelocity(from, target, speed, spin);
    ball.isServe = false;
    ball.serveB = null;
  }
  ball.vel.set(v.x, v.y, v.z);
  ball.spin = spin;
  ball.lastHitter = side;
  ball.bounces = 0;
  ball.legalBounce = false;
  ball.serveOwn = false;
  if (isServe) game.phase = 'rally';
  spawnImpact(from);
  if (typeof Sfx !== 'undefined' && Sfx.hit) Sfx.hit(power);
}

function attemptPlayerHit() {
  if (!player.swing.active || player.swing.hitDone) return;
  const s = player.swing.t;
  if (s < 0.08 || s > 0.38 || !ball.alive) return;
  if (game.phase === 'toss') {
    if (game.server !== 1 || ball.lastHitter) return;
  } else if (game.phase !== 'rally') return;
  if (ball.pos.z <= 0) return;
  if (ball.isServe) return;
  // 规则：必须等球在本方台面弹起后才能回击
  if (game.phase === 'rally' && !ball.legalBounce) return;
  const hp = player.handPos();
  if (Math.hypot(ball.pos.x - hp.x, ball.pos.z - hp.z) > 1.224) return;
  if (ball.pos.y > 2.4 || ball.pos.y < 0.2) return;
  if (game.phase === 'rally' && ball.lastHitter === 1) return;
  player.swing.hitDone = true;
  executeHit(player, 1, player.swing.power, game.phase === 'toss');
}

function attemptComHit() {
  if (!com.swing.active || com.swing.hitDone || !ball.alive) return;
  const s = com.swing.t;
  if (s < 0.08 || s > 0.38) return;
  if (game.phase !== 'rally') return;
  if (ball.pos.z >= 0) return;
  if (ball.isServe) return;
  // 规则：必须等球在本方台面弹起后才能回击
  if (!ball.legalBounce) return;
  const hp = com.handPos();
  if (Math.hypot(ball.pos.x - hp.x, ball.pos.z - hp.z) > 1.02) return;
  if (ball.pos.y > 2.4 || ball.pos.y < 0.2) return;
  if (ball.lastHitter === -1) return;
  // 本次来球已判定为接球失误：挥拍也故意打空
  if (com.forcedMissId === ball.shotId) return;
  com.swing.hitDone = true;
  executeHit(com, -1, com.swing.power, false);
}

/* ===================== 触球判定 ===================== */
function stepBall(dt) {
  if (!ball.alive) return;
  ball.prev.copy(ball.pos);
  const spin = ball.spin || 0;
  ball.vel.y -= (GRAV + spin * 5) * dt;
  ball.pos.addScaledVector(ball.vel, dt);

  // 球网
  if (ball.prev.z * ball.pos.z < 0) {
    if (Math.abs(ball.pos.x) < TABLE.W / 2 + 0.14 &&
        ball.pos.y < TABLE.NET_TOP + BALL_R * 0.6 &&
        ball.pos.y > TABLE.TOP - 0.1) {
      ball.pos.z = ball.prev.z > 0 ? 0.02 : -0.02;
      ball.vel.z *= -0.22;
      ball.vel.x *= 0.5;
      ball.vel.y *= 0.35;
      ball.spin *= 0.5;
      if (typeof Sfx !== 'undefined' && Sfx.net) Sfx.net();
    }
  }

  // 台面
  if (ball.vel.y < 0 && ball.prev.y >= TABLE.TOP && ball.pos.y <= TABLE.TOP) {
    if (Math.abs(ball.pos.x) <= TABLE.W / 2 + 0.05 &&
        Math.abs(ball.pos.z) <= TABLE.L / 2 + 0.05) {
      ball.pos.y = TABLE.TOP + BALL_R;
      ball.vel.y = -ball.vel.y * 0.72 + spin * 0.12;
      ball.vel.x *= 0.985;
      ball.vel.z *= 0.985;
      const hs = Math.hypot(ball.vel.x, ball.vel.z);
      if (hs > 1e-4 && Math.abs(spin) > 0.02) {
        ball.vel.x += ball.vel.x / hs * spin * 0.35;
        ball.vel.z += ball.vel.z / hs * spin * 0.35;
      }
      ball.spin = spin * 0.75;
      onTableBounce();
      if (!ball.alive) return;
    }
  }

  // 落地
  if (ball.pos.y <= BALL_R && ball.vel.y < 0) {
    if (game.phase === 'toss') { missedToss(); return; }
    if (game.phase === 'rally') resolveDeadBall();
    return;
  }

  // 出场地
  if (Math.abs(ball.pos.x) > 9.2 || Math.abs(ball.pos.z) > 9.2 || ball.pos.y > 14) {
    if (game.phase === 'toss') missedToss();
    else if (game.phase === 'rally') resolveDeadBall();
  }
}

function onTableBounce() {
  if (typeof Sfx !== 'undefined' && Sfx.bounce) Sfx.bounce();
  // 抛球后未击中、球碰到台面：本次发球作废，立即重新抛球
  if (game.phase === 'toss') {
    missedToss();
    return;
  }
  if (game.phase !== 'rally' || !ball.lastHitter) return;
  const side = ball.pos.z >= 0 ? 1 : -1;
  if (ball.isServe) {
    if (ball.bounces === 0) {
      if (side === ball.lastHitter) {
        ball.bounces = 1;
        ball.serveOwn = true;
        redirectServe();
      } else {
        pointTo(-ball.lastHitter, '发球失误：未先落本方台面');
      }
    } else if (side === -ball.lastHitter) {
      ball.isServe = false;
      ball.serveOwn = false;
      ball.bounces = 1;
      ball.legalBounce = true;
    } else {
      pointTo(-ball.lastHitter, '发球失误：第二跳未过网');
    }
    return;
  }
  if (ball.bounces === 0) {
    if (side === -ball.lastHitter) {
      ball.bounces = 1;
      ball.legalBounce = true;
    } else {
      pointTo(-ball.lastHitter, '球落在自己半场');
    }
  } else {
    pointTo(ball.lastHitter, ball.lastHitter === 1 ? '对手没有接到球' : '你没有接到球');
  }
}

function resolveDeadBall() {
  if (!ball.lastHitter) return;
  if (ball.isServe) {
    pointTo(-ball.lastHitter, '发球失误');
  } else if (ball.bounces === 0) {
    pointTo(-ball.lastHitter, '球出界');
  } else if (ball.legalBounce) {
    pointTo(ball.lastHitter, ball.lastHitter === 1 ? '对手没有接到球' : '你没有接到球');
  } else {
    pointTo(-ball.lastHitter, '球落在自己半场');
  }
}

/* ===================== 移动 ===================== */
function moveTowards(m, tx, tz, speed, dt) {
  tx = clamp(tx, -PLAYER_BOUNDS.X, PLAYER_BOUNDS.X);
  const zmin = m.side > 0 ? PLAYER_BOUNDS.Z_MIN : -PLAYER_BOUNDS.Z_MAX;
  const zmax = m.side > 0 ? PLAYER_BOUNDS.Z_MAX : -PLAYER_BOUNDS.Z_MIN;
  tz = clamp(tz, zmin, zmax);
  const dx = tx - m.pos.x, dz = tz - m.pos.z;
  const d = Math.hypot(dx, dz);
  if (d < 0.002) {
    m.vel.set(0, 0, 0);
    return;
  }
  const step = Math.min(d, speed * dt);
  const ux = dx / d, uz = dz / d;
  m.pos.x += ux * step;
  m.pos.z += uz * step;
  m.vel.set(ux * step / Math.max(dt, 1e-4), 0, uz * step / Math.max(dt, 1e-4));
}

function updatePlayerMove(dt) {
  const nx = clamp((pointer.x / Math.max(1, window.innerWidth) - 0.5) * 2, -1, 1);
  const ny = clamp((pointer.y / Math.max(1, window.innerHeight) - 0.5) * 2, 0, 1);
  const tx = nx * PLAYER_BOUNDS.X;
  const tz = PLAYER_BOUNDS.Z_MIN + ny * (PLAYER_BOUNDS.Z_MAX - PLAYER_BOUNDS.Z_MIN);
  moveTowards(player, tx, tz, 4.7 * (settings.sensitivity || 1), dt);
}

function predictCross(side, planeZ) {
  const p = ball.pos.clone();
  const v = ball.vel.clone();
  const g = GRAV + (ball.spin || 0) * 5;
  const dt = 1 / 120;
  for (let t = 0; t < 3.5; t += dt) {
    const prevZ = p.z;
    v.y -= g * dt;
    p.addScaledVector(v, dt);
    if (side * prevZ < side * planeZ && side * p.z >= side * planeZ) {
      return { x: p.x, t };
    }
    if (p.y < 0 && v.y < 0) break;
  }
  return { x: ball.pos.x, t: 0 };
}

function updateAI(dt) {
  const diff = DIFFICULTIES[settings.difficulty] || DIFFICULTIES.normal;
  const react = diff.reaction != null ? diff.reaction : 0.12;
  const speed = diff.speed || 3;
  com.aiTimer = (com.aiTimer || 0) - dt;

  if (com.aiTimer <= 0) {
    com.aiTimer = Math.max(0.03, react);
    let tx = 0, tz = -2.05;
    if (ball.alive && game.phase === 'rally' && ball.lastHitter === 1) {
      const pred = predictCross(-1, -1.75);
      tx = pred.x;
      if (ball.pos.z < 0 && ball.pos.y < TABLE.TOP + 0.4 && Math.abs(ball.vel.z) < 1.5) {
        tx = ball.pos.x;
        tz = clamp(ball.pos.z + 0.7, -3.3, -1.6);
      }
    }
    com.aiTarget = { x: tx, z: tz };
  }

  moveTowards(com, com.aiTarget.x, com.aiTarget.z, speed * 0.9, dt);

  // 每次接对方来球前按难度掷一次失误判定
  if (game.phase === 'rally' && ball.alive && ball.lastHitter === 1 && !ball.isServe) {
    if (com.missShotId !== ball.shotId) {
      com.missShotId = ball.shotId;
      com.forcedMissId = Math.random() < (diff.missRate || 0) ? ball.shotId : -1;
    }
  }

  if (game.phase === 'rally' && ball.alive && ball.lastHitter === 1 && !ball.isServe && ball.legalBounce) {
    const hp = com.handPos();
    const d = Math.hypot(ball.pos.x - hp.x, ball.pos.z - hp.z);
    if (com.forcedMissId === ball.shotId) {
      // 失误球：等球贴近才慌乱挥拍，这一拍必然打空
      if (!com.swing.active && ball.pos.z < 0 && (d < 0.75 || ball.pos.y < TABLE.TOP + 0.3)) {
        com.startSwing(pick([1, 2, 2, 3]), chooseStroke(-1));
      }
    } else if (ball.pos.z < 0 && d < 1.0 && ball.pos.y < 2.35 && ball.pos.y > 0.25 && !com.swing.active) {
      com.startSwing(pick([1, 2, 2, 3]), chooseStroke(-1));
    }
  }

  if (game.phase === 'toss' && game.server === -1 && ball.alive && !ball.lastHitter) {
    if (ball.vel.y < 0 && ball.pos.y < 1.95 && ball.pos.y > 1.4) {
      executeHit(com, -1, pick([1, 2, 2, 3]), true);
    }
  }
}

/* ===================== 输入入口 ===================== */
function startPlayerSwing(power) {
  player.startSwing(power, chooseStroke(1));
  if (typeof Sfx !== 'undefined' && Sfx.ui) Sfx.ui();
}

function handleMouseDown(button) {
  if (game.state !== 'playing') return;
  const power = button === 1 ? 2 : button === 2 ? 3 : 1;
  if (game.phase === 'serve' && game.server === 1 && !game.tossed) {
    tossServe(player);
    return;
  }
  if (player.swing.active) return;
  startPlayerSwing(power);
}

function swingPower(p) {
  if (game.state !== 'playing') return;
  if (game.phase === 'serve' && game.server === 1 && !game.tossed) {
    tossServe(player);
    return;
  }
  if (player.swing.active) return;
  startPlayerSwing(p);
}

/* ===================== 相机 ===================== */
const camPos = new THREE.Vector3();
const camLook = new THREE.Vector3();
let camInit = false;

function updateCamera(dt) {
  const k = camInit ? 1 - Math.exp(-dt * 4.2) : 1;
  camInit = true;
  if (game.state === 'title') {
    const t = performance.now() * 0.00012;
    camPos.set(Math.sin(t) * 4.6, 2.4, Math.cos(t) * 4.6);
    camLook.set(0, 0.85, 0);
  } else if (settings.camera === 'broadcast') {
    camPos.set(0, 2.9, 4.8);
    camLook.set(clamp(player.pos.x * 0.2, -0.5, 0.5), 0.62, 0);
  } else {
    camPos.set(player.pos.x * 0.55, 1.85, player.pos.z + 2.35);
    camLook.set(player.pos.x * 0.28, 0.88, -0.55);
  }
  camera.position.lerp(camPos, k);
  camera.lookAt(camLook);
}

/* ===================== 主循环 ===================== */
function placeHeldBall() {
  const m = game.server === 1 ? player : com;
  const other = game.server === 1 ? com : player;
  m.holdPose = true;
  other.holdPose = false;
  const tp = m.tossPos();
  ball.pos.set(tp.x, tp.y + 0.3 + Math.sin(performance.now() * 0.004) * 0.012, tp.z + (m.side > 0 ? -0.04 : 0.04));
}

function tickGame(dt) {
  updateCrowd(dt);
  updateEffects(dt);

  if (game.state === 'playing') {
    if (game.phase === 'serve') {
      game.serveTimer += dt;
      if (game.server === -1 && !game.tossed && game.serveTimer > 0.9) tossServe(com);
    } else if (game.phase === 'toss') {
      game.tossTimer = (game.tossTimer || 0) + dt;
      if (game.tossTimer > 2.4) missedToss();
    }
    updatePlayerMove(dt);
    updateAI(dt);
    if (ball.held && game.phase === 'serve') placeHeldBall();

    ballAccum += dt;
    let guard = 0;
    while (ballAccum >= PHYS_STEP && guard < 60) {
      ballAccum -= PHYS_STEP;
      guard++;
      if (ball.alive) stepBall(PHYS_STEP);
      if (game.state !== 'playing') break;
    }
    if (game.state === 'playing') {
      attemptPlayerHit();
      attemptComHit();
    }
  } else if (game.state === 'point') {
    ballAccum = 0;
    player.vel.set(0, 0, 0);
    com.vel.set(0, 0, 0);
    game.stateTimer -= dt;
    if (game.stateTimer <= 0) {
      if (isMatchEnd()) endMatch();
      else startServe();
    }
  } else {
    ballAccum = 0;
    player.vel.set(0, 0, 0);
    com.vel.set(0, 0, 0);
  }

  player.update(dt);
  com.update(dt);
  updateCamera(dt);
  updateBallVisual(dt);
  updateAimMarker(AIM_XS[game.aimCol], -AIM_DEPTHS[game.aimRow],
    game.state === 'playing', performance.now() * 0.001);
}

/* ===================== 事件 ===================== */
window.addEventListener('mousemove', (e) => {
  pointer.x = e.clientX;
  pointer.y = e.clientY;
});

window.addEventListener('mousedown', (e) => {
  if (game.state !== 'playing') return;
  if (e.target && e.target.closest &&
      e.target.closest('button,input,select,textarea,label,a,.screen,.panel')) return;
  e.preventDefault();
  handleMouseDown(e.button);
});

window.addEventListener('contextmenu', (e) => {
  if (e.target && e.target.closest && e.target.closest('input,textarea')) return;
  e.preventDefault();
});

pointer.x = window.innerWidth / 2;
pointer.y = window.innerHeight * 0.72;

refreshHUD();
updateAimUI();
