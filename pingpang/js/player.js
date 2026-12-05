'use strict';

/* ===================== 脸图纹理 ===================== */
const faceCache = new Map();

function drawFace(g, style) {
  g.clearRect(0, 0, 256, 256);
  const dark = '#3a2418';
  g.lineCap = 'round';

  const blush = (x, y) => {
    g.fillStyle = 'rgba(240,130,130,0.32)';
    g.beginPath(); g.ellipse(x, y, 17, 10, 0, 0, Math.PI * 2); g.fill();
  };

  if (style === 'cool') {
    g.strokeStyle = dark;
    g.lineWidth = 7;
    g.beginPath(); g.moveTo(70, 104); g.lineTo(104, 112); g.stroke();
    g.beginPath(); g.moveTo(152, 112); g.lineTo(186, 104); g.stroke();
    g.fillStyle = dark;
    g.save(); g.translate(92, 128); g.rotate(0.08);
    g.fillRect(-17, -5, 34, 10); g.restore();
    g.save(); g.translate(164, 128); g.rotate(-0.08);
    g.fillRect(-17, -5, 34, 10); g.restore();
    g.strokeStyle = dark; g.lineWidth = 5;
    g.beginPath(); g.moveTo(114, 172); g.lineTo(142, 168); g.stroke();
  } else if (style === 'anime') {
    [[92, 126], [164, 126]].forEach(([x, y], idx) => {
      g.fillStyle = '#2b1a10';
      g.beginPath(); g.ellipse(x, y, 19, 25, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#5a3a22';
      g.beginPath(); g.ellipse(x, y, 12, 17, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = '#ffffff';
      g.beginPath(); g.arc(x - 6, y - 9, 5.5, 0, Math.PI * 2); g.fill();
      g.beginPath(); g.arc(x + 7, y + 7, 2.6, 0, Math.PI * 2); g.fill();
    });
    blush(74, 158); blush(182, 158);
    g.strokeStyle = dark; g.lineWidth = 5;
    g.beginPath(); g.arc(128, 168, 12, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  } else if (style === 'calm') {
    g.fillStyle = dark;
    g.beginPath(); g.arc(92, 124, 7, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(164, 124, 7, 0, Math.PI * 2); g.fill();
    g.strokeStyle = dark; g.lineWidth = 4;
    g.beginPath(); g.moveTo(116, 170); g.lineTo(140, 170); g.stroke();
  } else if (style === 'wink') {
    g.fillStyle = dark;
    g.beginPath(); g.ellipse(92, 124, 13, 17, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(88, 118, 4, 0, Math.PI * 2); g.fill();
    g.strokeStyle = dark; g.lineWidth = 6;
    g.beginPath(); g.arc(164, 126, 15, 1.15 * Math.PI, 1.85 * Math.PI); g.stroke();
    blush(76, 152);
    g.strokeStyle = dark; g.lineWidth = 5;
    g.beginPath(); g.arc(128, 166, 13, 0.15 * Math.PI, 0.85 * Math.PI); g.stroke();
  } else if (style === 'sunglass') {
    g.fillStyle = '#111418';
    g.beginPath();
    if (g.roundRect) g.roundRect(62, 104, 132, 38, 14);
    else g.rect(62, 104, 132, 38);
    g.fill();
    g.fillStyle = 'rgba(255,255,255,0.28)';
    g.fillRect(72, 112, 34, 6);
    g.strokeStyle = dark; g.lineWidth = 5;
    g.beginPath(); g.moveTo(114, 172); g.lineTo(142, 166); g.stroke();
  } else { /* smile */
    g.fillStyle = dark;
    g.beginPath(); g.ellipse(92, 122, 14, 18, 0, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.ellipse(164, 122, 14, 18, 0, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#ffffff';
    g.beginPath(); g.arc(88, 116, 4.5, 0, Math.PI * 2); g.fill();
    g.beginPath(); g.arc(160, 116, 4.5, 0, Math.PI * 2); g.fill();
    blush(72, 154); blush(184, 154);
    g.strokeStyle = dark; g.lineWidth = 5;
    g.beginPath(); g.arc(128, 162, 16, 0.12 * Math.PI, 0.88 * Math.PI); g.stroke();
  }
}

function faceTextureFor(skin) {
  if (skin.faceImage) {
    const c = makeCanvas(256, 256);
    const g = c.getContext('2d');
    const tex = new THREE.CanvasTexture(c);
    const img = new Image();
    img.onload = () => {
      const s = Math.max(256 / img.width, 256 / img.height);
      const w = img.width * s, h = img.height * s;
      g.save();
      g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.closePath(); g.clip();
      g.drawImage(img, (256 - w) / 2, (256 - h) / 2, w, h);
      g.restore();
      g.strokeStyle = 'rgba(255,255,255,0.35)';
      g.lineWidth = 4;
      g.beginPath(); g.arc(128, 128, 118, 0, Math.PI * 2); g.stroke();
      tex.needsUpdate = true;
    };
    img.src = skin.faceImage;
    return tex;
  }
  const key = skin.face || 'smile';
  if (faceCache.has(key)) return faceCache.get(key);
  const c = makeCanvas(256, 256);
  drawFace(c.getContext('2d'), key);
  const tex = new THREE.CanvasTexture(c);
  tex.anisotropy = 4;
  faceCache.set(key, tex);
  return tex;
}

/* ===================== 挥拍动作（对照原作 Parts/Fdrive Fcut Fsmash 的关键帧节奏） ===================== */
/* 原作节奏：0-10 引拍，10-20 加速挥拍，20 触球，20-50 随挥；胸/髋先拧转再反向发力 */
const SWING_READY = {
  yaw: 0, upperYaw: 0, armRX: -0.05, armRZ: -0.14, elbowRX: 1.05,
  armLX: 0.12, armLZ: 0.14, elbowLX: 0.80
};

const SWING_POSES = {
  drive: {
    fore: {
      wind:   { yaw: -0.55, upperYaw: -0.30, armRX: -0.55, armRZ: 0.42, elbowRX: 1.55, armLX: 0.25, armLZ: 0.30, elbowLX: 1.05 },
      hit:    { yaw: -0.10, upperYaw: 0.00, armRX: 0.55, armRZ: 0.20, elbowRX: 1.05, armLX: 0.15, armLZ: 0.25, elbowLX: 0.95 },
      follow: { yaw: 0.50, upperYaw: 0.30, armRX: 1.55, armRZ: -0.22, elbowRX: 0.25, armLX: 0.05, armLZ: 0.18, elbowLX: 0.80 }
    },
    back: {
      wind:   { yaw: 0.45, upperYaw: 0.25, armRX: -0.25, armRZ: -0.90, elbowRX: 1.60, armLX: 0.10, armLZ: 0.18, elbowLX: 0.85 },
      hit:    { yaw: 0.05, upperYaw: 0.00, armRX: 0.55, armRZ: -0.45, elbowRX: 0.95, armLX: 0.20, armLZ: 0.22, elbowLX: 0.90 },
      follow: { yaw: -0.40, upperYaw: -0.25, armRX: 1.55, armRZ: 0.05, elbowRX: 0.30, armLX: 0.25, armLZ: 0.22, elbowLX: 0.85 }
    }
  },
  loop: {
    fore: {
      wind:   { yaw: -0.60, upperYaw: -0.50, armRX: -0.30, armRZ: 0.38, elbowRX: 1.70, armLX: 0.20, armLZ: 0.28, elbowLX: 1.00 },
      hit:    { yaw: -0.05, upperYaw: 0.02, armRX: 1.15, armRZ: 0.15, elbowRX: 0.60, armLX: 0.12, armLZ: 0.24, elbowLX: 0.90 },
      follow: { yaw: 0.45, upperYaw: 0.42, armRX: 2.10, armRZ: -0.10, elbowRX: 1.15, armLX: 0.02, armLZ: 0.18, elbowLX: 0.80 }
    },
    back: {
      wind:   { yaw: 0.55, upperYaw: 0.45, armRX: -0.15, armRZ: -0.85, elbowRX: 1.70, armLX: 0.08, armLZ: 0.18, elbowLX: 0.85 },
      hit:    { yaw: 0.02, upperYaw: 0.00, armRX: 1.00, armRZ: -0.35, elbowRX: 0.70, armLX: 0.15, armLZ: 0.22, elbowLX: 0.90 },
      follow: { yaw: -0.40, upperYaw: -0.35, armRX: 1.85, armRZ: 0.10, elbowRX: 1.20, armLX: 0.22, armLZ: 0.22, elbowLX: 0.85 }
    }
  },
  smash: {
    fore: {
      wind:   { yaw: -0.55, upperYaw: -0.45, armRX: 2.95, armRZ: 0.30, elbowRX: 1.45, armLX: 0.45, armLZ: 0.15, elbowLX: 1.20 },
      hit:    { yaw: -0.05, upperYaw: 0.05, armRX: 1.95, armRZ: 0.05, elbowRX: 0.45, armLX: 0.20, armLZ: 0.20, elbowLX: 0.90 },
      follow: { yaw: 0.50, upperYaw: 0.45, armRX: 0.55, armRZ: -0.35, elbowRX: 0.65, armLX: 0.05, armLZ: 0.20, elbowLX: 0.80 }
    },
    back: {
      wind:   { yaw: 0.50, upperYaw: 0.40, armRX: 2.85, armRZ: -0.75, elbowRX: 1.40, armLX: 0.15, armLZ: 0.20, elbowLX: 0.90 },
      hit:    { yaw: 0.05, upperYaw: 0.00, armRX: 1.90, armRZ: -0.20, elbowRX: 0.50, armLX: 0.20, armLZ: 0.22, elbowLX: 0.90 },
      follow: { yaw: -0.45, upperYaw: -0.40, armRX: 0.50, armRZ: 0.25, elbowRX: 0.70, armLX: 0.25, armLZ: 0.22, elbowLX: 0.85 }
    }
  },
  block: {
    fore: {
      wind:   { yaw: -0.15, upperYaw: -0.10, armRX: 0.35, armRZ: 0.15, elbowRX: 1.25, armLX: 0.15, armLZ: 0.18, elbowLX: 0.85 },
      hit:    { yaw: 0.05, upperYaw: 0.00, armRX: 0.80, armRZ: -0.02, elbowRX: 0.90, armLX: 0.15, armLZ: 0.20, elbowLX: 0.85 },
      follow: { yaw: 0.15, upperYaw: 0.10, armRX: 0.95, armRZ: -0.08, elbowRX: 0.80, armLX: 0.15, armLZ: 0.20, elbowLX: 0.85 }
    },
    back: {
      wind:   { yaw: 0.20, upperYaw: 0.10, armRX: 0.25, armRZ: -0.55, elbowRX: 1.35, armLX: 0.10, armLZ: 0.18, elbowLX: 0.85 },
      hit:    { yaw: 0.00, upperYaw: 0.00, armRX: 0.65, armRZ: -0.25, elbowRX: 0.95, armLX: 0.15, armLZ: 0.20, elbowLX: 0.85 },
      follow: { yaw: -0.15, upperYaw: -0.10, armRX: 0.50, armRZ: -0.10, elbowRX: 0.90, armLX: 0.20, armLZ: 0.20, elbowLX: 0.85 }
    }
  }
};

/* 双手握拍时左手跟随 */
const TWO_HAND_KEYS = {
  wind:   { armLX: 1.05, armLZ: 0.55, elbowLX: 1.55 },
  hit:    { armLX: 1.05, armLZ: 0.42, elbowLX: 1.20 },
  follow: { armLX: 0.90, armLZ: 0.25, elbowLX: 0.95 }
};

function smoothStep(x) {
  const k = clamp(x, 0, 1);
  return k * k * (3 - 2 * k);
}

function blendPose(a, b, k) {
  const out = {};
  for (const key in a) out[key] = lerp(a[key], b[key], k);
  return out;
}

function poseCurve(curve, u) {
  if (u < 0.24) return blendPose(SWING_READY, curve.wind, smoothStep(u / 0.24));
  if (u < 0.44) return blendPose(curve.wind, curve.hit, smoothStep((u - 0.24) / 0.20));
  if (u < 0.62) return blendPose(curve.hit, curve.follow, smoothStep((u - 0.44) / 0.18));
  return blendPose(curve.follow, SWING_READY, smoothStep((u - 0.62) / 0.38));
}

function twoHandLeft(u) {
  const readyL = { armLX: SWING_READY.armLX, armLZ: SWING_READY.armLZ, elbowLX: SWING_READY.elbowLX };
  if (u < 0.24) return blendPose(readyL, TWO_HAND_KEYS.wind, smoothStep(u / 0.24));
  if (u < 0.44) return blendPose(TWO_HAND_KEYS.wind, TWO_HAND_KEYS.hit, smoothStep((u - 0.24) / 0.20));
  if (u < 0.62) return blendPose(TWO_HAND_KEYS.hit, TWO_HAND_KEYS.follow, smoothStep((u - 0.44) / 0.18));
  return blendPose(TWO_HAND_KEYS.follow, readyL, smoothStep((u - 0.62) / 0.38));
}

/* ===================== 球员模型 ===================== */
class PlayerModel {
  constructor(side, isCom) {
    this.side = side;
    this.isCom = isCom;
    this.group = new THREE.Group();
    this.root = new THREE.Group();
    this.group.add(this.root);
    this.pos = new THREE.Vector3(0, 0, side > 0 ? 2.15 : -2.15);
    this.vel = new THREE.Vector3();
    this.walkPhase = rand(0, 6);
    this.tossPose = 0;
    this.displayMode = 'normal';
    this.swing = { active: false, t: 0, power: 1, stroke: 'normal', hitDone: false, duration: 0.55 };
    this.bodyParts = [];
    this.build();
    this.updateTransform();
  }

  build() {
    const mats = this.mats = {
      skin: new THREE.MeshStandardMaterial({ color: '#fabc89', roughness: 0.72 }),
      shirt: new THREE.MeshStandardMaterial({ color: '#03577d', roughness: 0.75 }),
      shorts: new THREE.MeshStandardMaterial({ color: '#000000', roughness: 0.8 }),
      hair: new THREE.MeshStandardMaterial({ color: '#2a1305', roughness: 0.66 }),
      shoe: new THREE.MeshStandardMaterial({ color: '#16181d', roughness: 0.85 }),
      racket: new THREE.MeshStandardMaterial({ color: '#d02a2a', roughness: 0.6 }),
      racketBack: new THREE.MeshStandardMaterial({ color: '#15181d', roughness: 0.65 }),
      handle: new THREE.MeshStandardMaterial({ color: '#2b1a12', roughness: 0.8 })
    };

    this.legL = this.makeLeg(-0.115);
    this.legR = this.makeLeg(0.115);

    const hips = new THREE.Mesh(new THREE.BoxGeometry(0.33, 0.16, 0.22), mats.shorts);
    hips.position.y = 0.74;
    hips.castShadow = true;
    this.root.add(hips);
    this.bodyParts.push(hips);

    this.upper = new THREE.Group();
    this.upper.position.y = 0.74;
    this.upper.rotation.x = -0.13;
    this.root.add(this.upper);

    this.torso = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.24), mats.shirt);
    this.torso.position.y = 0.23;
    this.torso.castShadow = true;
    this.upper.add(this.torso);
    this.bodyParts.push(this.torso);

    const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.09, 10), mats.skin);
    neck.position.y = 0.51;
    this.upper.add(neck);
    this.bodyParts.push(neck);

    this.headGroup = new THREE.Group();
    this.headGroup.position.y = 0.63;
    const skull = new THREE.Mesh(new THREE.SphereGeometry(0.115, 18, 14), mats.skin);
    skull.castShadow = true;
    this.headGroup.add(skull);
    const hair = new THREE.Mesh(
      new THREE.SphereGeometry(0.121, 18, 10, 0, Math.PI * 2, 0, Math.PI * 0.56),
      mats.hair
    );
    hair.position.y = 0.012;
    hair.castShadow = true;
    this.headGroup.add(hair);

    const faceMat = new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide });
    this.faceMesh = new THREE.Mesh(new THREE.CircleGeometry(0.094, 24), faceMat);
    this.faceMesh.position.set(0, -0.004, -0.118);
    this.faceMesh.rotation.y = Math.PI;
    this.headGroup.add(this.faceMesh);
    this.upper.add(this.headGroup);
    this.bodyParts.push(this.headGroup);

    this.armL = this.makeArm(-0.255, false);
    this.armR = this.makeArm(0.255, true);
    this.armL.rotation.x = 0.12; this.armL.rotation.z = 0.14;
    this.armR.rotation.x = -0.05; this.armR.rotation.z = -0.14;
  }

  makeLeg(x) {
    const hip = new THREE.Group();
    hip.position.set(x, 0.66, 0);
    hip.rotation.x = 0.46;
    const thigh = new THREE.Mesh(new THREE.BoxGeometry(0.135, 0.36, 0.16), this.mats.shorts);
    thigh.position.y = -0.18;
    thigh.castShadow = true;
    hip.add(thigh);
    const knee = new THREE.Group();
    knee.position.y = -0.35;
    knee.rotation.x = -0.92;
    hip.add(knee);
    const shin = new THREE.Mesh(new THREE.BoxGeometry(0.105, 0.34, 0.12), this.mats.skin);
    shin.position.y = -0.16;
    shin.castShadow = true;
    knee.add(shin);
    const shoe = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.07, 0.25), this.mats.shoe);
    shoe.position.set(0, -0.35, -0.06);
    shoe.rotation.x = 0.46;
    shoe.castShadow = true;
    knee.add(shoe);
    this.root.add(hip);
    this.bodyParts.push(hip);
    return hip;
  }

  makeArm(x, withRacket) {
    const shoulder = new THREE.Group();
    shoulder.position.set(x, 0.41, 0);
    const upper = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.32, 0.09), this.mats.shirt);
    upper.position.y = -0.15;
    upper.castShadow = true;
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.31;
    elbow.rotation.x = withRacket ? 1.05 : 0.8;
    shoulder.add(elbow);
    if (withRacket) this.elbowR = elbow; else this.elbowL = elbow;
    const fore = new THREE.Mesh(new THREE.BoxGeometry(0.075, 0.28, 0.075), this.mats.skin);
    fore.position.y = -0.13;
    fore.castShadow = true;
    elbow.add(fore);
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.045, 10, 8), this.mats.skin);
    hand.position.y = -0.28;
    elbow.add(hand);
    if (withRacket) {
      const racket = new THREE.Group();
      racket.position.set(0, -0.31, -0.03);
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.11, 0.022), this.mats.handle);
      handle.position.y = 0.03;
      racket.add(handle);
      const bladeMats = [this.mats.handle, this.mats.racket, this.mats.racketBack];
      const blade = new THREE.Mesh(new THREE.CylinderGeometry(0.086, 0.086, 0.009, 22), bladeMats);
      blade.rotation.x = Math.PI / 2;
      blade.position.y = -0.06;
      blade.castShadow = true;
      racket.add(blade);
      elbow.add(racket);
      this.racket = racket;
    }
    this.upper.add(shoulder);
    return shoulder;
  }

  applySkin(skin) {
    this.mats.shirt.color.set(skin.shirt);
    this.mats.shorts.color.set(skin.shorts);
    this.mats.skin.color.set(skin.skin);
    this.mats.hair.color.set(skin.hair);
    const tex = faceTextureFor(skin);
    this.faceMesh.material.map = tex;
    this.faceMesh.material.needsUpdate = true;
    this.applyDisplayMode(this.displayMode);
  }

  applyDisplayMode(mode) {
    this.displayMode = mode;
    const hideBody = mode === 'armonly';
    this.bodyParts.forEach((o) => { o.visible = !hideBody; });
    const wire = mode === 'wireframe';
    const trans = mode === 'transparent';
    Object.keys(this.mats).forEach((k) => {
      const m = this.mats[k];
      if ('wireframe' in m) m.wireframe = wire;
      m.transparent = trans;
      m.opacity = trans ? 0.42 : 1;
      m.depthWrite = !trans;
      m.needsUpdate = true;
    });
    this.faceMesh.visible = !hideBody && !wire;
    this.faceMesh.material.opacity = trans ? 0.5 : 1;
    this.faceMesh.material.needsUpdate = true;
  }

  updateTransform() {
    this.group.position.set(this.pos.x, 0, this.pos.z);
    this.group.rotation.y = this.side > 0 ? 0 : Math.PI;
  }

  startSwing(power, stroke) {
    if (this.swing.active) return;
    this.swing.active = true;
    this.swing.t = 0;
    this.swing.power = power;
    this.swing.stroke = stroke || 'normal';
    this.swing.hitDone = false;
  }

  handPos() {
    const s = this.side;
    return new THREE.Vector3(
      this.pos.x + (s > 0 ? 0.18 : -0.18),
      0.88,
      this.pos.z + (s > 0 ? -0.55 : 0.55)
    );
  }

  tossPos() {
    const s = this.side;
    return new THREE.Vector3(
      this.pos.x + (s > 0 ? -0.2 : 0.2),
      0.92,
      this.pos.z + (s > 0 ? -0.5 : 0.5)
    );
  }

  update(dt) {
    this.updateTransform();
    const t = performance.now() * 0.001;
    const speed = Math.hypot(this.vel.x, this.vel.z);
    this.walkPhase += dt * (3 + speed * 3.4);
    const walkAmp = clamp(speed * 0.1, 0, 0.34);
    this.legL.rotation.x = 0.46 + Math.sin(this.walkPhase) * walkAmp;
    this.legR.rotation.x = 0.46 - Math.sin(this.walkPhase) * walkAmp;
    this.root.position.y = Math.sin(t * 2.2 + (this.isCom ? 1.7 : 0)) * 0.012;
    this.root.rotation.y = 0;
    this.upper.rotation.y = 0;

    let armLX = 0.12 + Math.sin(t * 1.7 + 1) * 0.03;
    let armLZ = 0.14;
    let armRX = -0.05 + Math.sin(t * 1.6) * 0.03;
    let armRZ = -0.14;
    let elbowLX = 0.8;
    let elbowRX = 1.05;

    if (this.holdPose) {
      armLX = 1.2;
      armLZ = 0.04;
    }

    if (this.tossPose > 0) {
      this.tossPose = Math.max(0, this.tossPose - dt);
      const k = Math.sin((1 - this.tossPose / 0.55) * Math.PI);
      armLX = lerp(armLX, 2.2, clamp(k, 0, 1));
      armLZ = lerp(armLZ, 0.05, clamp(k, 0, 1));
    }

    if (this.swing.active) {
      this.swing.t += dt;
      const u = clamp(this.swing.t / this.swing.duration, 0, 1);
      const fore = this.swing.power === 3;
      const poses = SWING_POSES[this.swing.stroke] || SWING_POSES.block;
      const pose = poseCurve(fore ? poses.fore : poses.back, u);

      armRX = pose.armRX;
      armRZ = pose.armRZ;
      elbowRX = pose.elbowRX;
      armLX = pose.armLX;
      armLZ = pose.armLZ;
      elbowLX = pose.elbowLX;
      this.root.rotation.y = pose.yaw;
      this.upper.rotation.y = pose.upperYaw || 0;

      if (this.swing.power === 2) {
        const join = twoHandLeft(u);
        armLX = join.armLX;
        armLZ = join.armLZ;
        elbowLX = join.elbowLX;
      }

      if (u >= 1) this.swing.active = false;
    }

    this.armL.rotation.x = armLX;
    this.armL.rotation.z = armLZ;
    this.armR.rotation.x = armRX;
    this.armR.rotation.z = armRZ;
    this.elbowL.rotation.x = elbowLX;
    this.elbowR.rotation.x = elbowRX;
  }
}

/* ===================== 球 ===================== */
const ball = {
  pos: new THREE.Vector3(),
  prev: new THREE.Vector3(),
  vel: new THREE.Vector3(),
  alive: false,
  held: false,
  lastHitter: null,
  bounced: false,
  bounceSide: 0,
  bounces: 0,
  legalBounce: false,
  isServe: false,
  serveOwn: false,
  serveB: null,
  spin: 0
};

const ballMesh = new THREE.Mesh(
  new THREE.SphereGeometry(BALL_R * 1.12, 18, 14),
  new THREE.MeshStandardMaterial({ color: 0xf5f5f5, roughness: 0.35, metalness: 0.05, emissive: 0x222222 })
);
ballMesh.castShadow = true;
ballMesh.visible = false;
scene.add(ballMesh);

const ballShadow = new THREE.Mesh(
  new THREE.CircleGeometry(0.055, 20),
  new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false })
);
ballShadow.rotation.x = -Math.PI / 2;
ballShadow.visible = false;
scene.add(ballShadow);

const TRAIL_N = 26;
const trailPositions = new Float32Array(TRAIL_N * 3);
const trailGeo = new THREE.BufferGeometry();
trailGeo.setAttribute('position', new THREE.BufferAttribute(trailPositions, 3));
const trailMat = new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.35 });
const trail = new THREE.Line(trailGeo, trailMat);
trail.frustumCulled = false;
trail.visible = false;
scene.add(trail);

function setBallColor(color) {
  ballMesh.material.color.set(color);
  ballMesh.material.emissive.set(color);
  ballMesh.material.emissiveIntensity = 0.15;
  trailMat.color.set(color);
}

function updateBallVisual(dt) {
  const show = ball.alive || ball.held;
  ballMesh.visible = show;
  ballShadow.visible = show && ball.alive;
  if (show) {
    ballMesh.position.copy(ball.pos);
    const groundY = (Math.abs(ball.pos.x) < TABLE.W / 2 && Math.abs(ball.pos.z) < TABLE.L / 2)
      ? TABLE.TOP + 0.003 : 0.012;
    ballShadow.position.set(ball.pos.x, groundY, ball.pos.z);
    const k = clamp(1 - Math.max(0, ball.pos.y) * 0.12, 0.3, 1);
    ballShadow.scale.setScalar(k);
    ballShadow.material.opacity = 0.28 * k;
  }

  const trailOn = settings.trail && ball.alive;
  trail.visible = trailOn;
  if (trailOn) {
    for (let i = TRAIL_N - 1; i > 0; i--) {
      trailPositions[i * 3] = trailPositions[(i - 1) * 3];
      trailPositions[i * 3 + 1] = trailPositions[(i - 1) * 3 + 1];
      trailPositions[i * 3 + 2] = trailPositions[(i - 1) * 3 + 2];
    }
    trailPositions[0] = ball.pos.x;
    trailPositions[1] = ball.pos.y;
    trailPositions[2] = ball.pos.z;
    trailGeo.attributes.position.needsUpdate = true;
  }
}

/* ===================== 击球特效 ===================== */
const impactTexture = (() => {
  const c = makeCanvas(64, 64);
  const g = c.getContext('2d');
  g.strokeStyle = 'rgba(255,255,255,0.9)';
  g.lineWidth = 4;
  g.beginPath(); g.arc(32, 32, 22, 0, Math.PI * 2); g.stroke();
  g.strokeStyle = 'rgba(255,255,255,0.35)';
  g.lineWidth = 8;
  g.beginPath(); g.arc(32, 32, 12, 0, Math.PI * 2); g.stroke();
  return new THREE.CanvasTexture(c);
})();

const effects = [];

function spawnImpact(pos) {
  const mat = new THREE.SpriteMaterial({ map: impactTexture, transparent: true, opacity: 0.85, depthWrite: false });
  const sp = new THREE.Sprite(mat);
  sp.position.copy(pos);
  sp.scale.setScalar(0.14);
  scene.add(sp);
  effects.push({ sp, t: 0 });
}

function updateEffects(dt) {
  for (let i = effects.length - 1; i >= 0; i--) {
    const e = effects[i];
    e.t += dt;
    const k = e.t / 0.22;
    e.sp.scale.setScalar(0.14 + k * 0.5);
    e.sp.material.opacity = Math.max(0, 0.85 * (1 - k));
    if (k >= 1) {
      scene.remove(e.sp);
      e.sp.material.dispose();
      effects.splice(i, 1);
    }
  }
}

/* ===================== 球员实例 ===================== */
const player = new PlayerModel(1, false);
const com = new PlayerModel(-1, true);
scene.add(player.group);
scene.add(com.group);
