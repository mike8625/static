'use strict';

/* ===================== Three.js 基础 ===================== */
const canvas = $('game-canvas');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(58, 1, 0.08, 90);

const hemi = new THREE.HemisphereLight(0xcfe4ff, 0x1a2636, 0.65);
scene.add(hemi);

const sun = new THREE.DirectionalLight(0xffffff, 1.0);
sun.position.set(4.5, 9, 4);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
sun.shadow.camera.left = -11;
sun.shadow.camera.right = 11;
sun.shadow.camera.top = 11;
sun.shadow.camera.bottom = -11;
sun.shadow.camera.near = 1;
sun.shadow.camera.far = 30;
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
scene.add(sun);

const fill = new THREE.DirectionalLight(0x88aaff, 0.22);
fill.position.set(-6, 6, -6);
scene.add(fill);

let arenaGroup = null;
let crowdSprites = [];
let crowdTime = 0;
let crowdCheer = 0;
let currentWallMat = null;

function resizeRenderer() {
  const w = window.innerWidth, h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

function disposeGroup(group) {
  group.traverse((obj) => {
    if (obj.geometry) obj.geometry.dispose();
    if (obj.material) {
      const mats = Array.isArray(obj.material) ? obj.material : [obj.material];
      mats.forEach((m) => {
        if (m.map) m.map.dispose();
        m.dispose();
      });
    }
  });
}

function loadImageTexture(url, onLoad) {
  const img = new Image();
  img.onload = () => {
    const tex = new THREE.CanvasTexture(img);
    tex.anisotropy = 4;
    onLoad && onLoad(tex);
  };
  img.src = url;
}

/* ===================== 纹理生成 ===================== */
function makeFloorTexture(venue) {
  const c = makeCanvas(512, 512);
  const g = c.getContext('2d');
  const accent = venue.accent;
  g.fillStyle = venue.floorBase;
  g.fillRect(0, 0, 512, 512);

  if (venue.floorType === 'wood') {
    for (let y = 0; y < 512; y += 64) {
      const shade = 0.9 + 0.16 * Math.sin(y * 0.13);
      g.fillStyle = `rgba(${Math.floor(120 * shade)},${Math.floor(88 * shade)},${Math.floor(52 * shade)},0.55)`;
      g.fillRect(0, y, 512, 64);
      g.strokeStyle = 'rgba(20,12,6,0.55)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
      for (let i = 0; i < 3; i++) {
        const yy = y + 18 + i * 14;
        g.strokeStyle = 'rgba(60,38,20,0.22)';
        g.lineWidth = 1;
        g.beginPath(); g.moveTo(0, yy); g.lineTo(512, yy); g.stroke();
      }
      const ox = (y * 37) % 512;
      g.strokeStyle = 'rgba(20,12,6,0.4)';
      g.beginPath(); g.moveTo(ox, y); g.lineTo(ox, y + 64); g.stroke();
    }
  } else if (venue.floorType === 'tatami') {
    for (let y = 0; y < 512; y += 64) {
      g.fillStyle = (y / 64) % 2 ? '#877947' : '#7d7045';
      g.fillRect(0, y, 512, 64);
      g.strokeStyle = 'rgba(50,40,20,0.65)';
      g.lineWidth = 2;
      g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke();
    }
    g.strokeStyle = 'rgba(50,40,20,0.35)';
    g.lineWidth = 1;
    for (let x = 0; x < 512; x += 16) {
      g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke();
    }
  } else if (venue.floorType === 'sand') {
    g.fillStyle = '#c9a76b';
    g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      const x = Math.random() * 512, y = Math.random() * 512;
      g.fillStyle = Math.random() < 0.5 ? 'rgba(255,235,190,0.25)' : 'rgba(120,90,50,0.22)';
      g.fillRect(x, y, 2, 2);
    }
    g.strokeStyle = 'rgba(120,90,50,0.18)';
    g.lineWidth = 3;
    for (let y = 0; y < 512; y += 40) {
      g.beginPath();
      for (let x = 0; x <= 512; x += 32) {
        g.lineTo(x, y + Math.sin((x + y) * 0.02) * 6);
      }
      g.stroke();
    }
  } else if (venue.floorType === 'metal') {
    g.fillStyle = '#151a22';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = 'rgba(120,150,190,0.12)';
    g.lineWidth = 2;
    for (let x = 0; x < 512; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
    for (let y = 0; y < 512; y += 128) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    for (let x = 64; x < 512; x += 128) {
      for (let y = 64; y < 512; y += 128) {
        g.fillStyle = 'rgba(160,190,230,0.18)';
        g.beginPath(); g.arc(x, y, 2.2, 0, Math.PI * 2); g.fill();
      }
    }
    g.strokeStyle = accent + '33';
    g.lineWidth = 3;
    for (let y = 0; y < 512; y += 256) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  } else { /* neon */
    g.fillStyle = '#0a0715';
    g.fillRect(0, 0, 512, 512);
    g.strokeStyle = accent + '55';
    g.shadowColor = accent;
    g.shadowBlur = 10;
    g.lineWidth = 2;
    for (let x = 0; x <= 512; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
    for (let y = 0; y <= 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    g.shadowBlur = 0;
  }

  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

function makeWallTexture(venue) {
  const c = makeCanvas(1024, 512);
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 512);
  grd.addColorStop(0, venue.wallTop);
  grd.addColorStop(1, venue.wallBottom);
  g.fillStyle = grd;
  g.fillRect(0, 0, 1024, 512);

  if (venue.deco === 'stars') {
    for (let i = 0; i < 260; i++) {
      const x = Math.random() * 1024, y = Math.random() * 512;
      const a = Math.random() * 0.9;
      g.fillStyle = `rgba(210,225,255,${a})`;
      g.fillRect(x, y, Math.random() < 0.1 ? 3 : 1.6, Math.random() < 0.1 ? 3 : 1.6);
    }
    const neb = g.createRadialGradient(760, 180, 20, 760, 180, 260);
    neb.addColorStop(0, 'rgba(143,107,255,0.22)');
    neb.addColorStop(1, 'rgba(143,107,255,0)');
    g.fillStyle = neb;
    g.fillRect(0, 0, 1024, 512);
  } else if (venue.deco === 'sun') {
    const sunGrd = g.createRadialGradient(780, 150, 10, 780, 150, 150);
    sunGrd.addColorStop(0, 'rgba(255,240,190,0.9)');
    sunGrd.addColorStop(1, 'rgba(255,210,120,0)');
    g.fillStyle = sunGrd;
    g.fillRect(0, 0, 1024, 512);
    g.fillStyle = 'rgba(20,60,90,0.45)';
    g.fillRect(0, 320, 1024, 192);
  } else if (venue.deco === 'bamboo') {
    for (let x = 40; x < 1024; x += 120) {
      g.fillStyle = 'rgba(90,62,32,0.85)';
      g.fillRect(x, 0, 26, 512);
      g.fillStyle = 'rgba(150,110,60,0.35)';
      g.fillRect(x + 4, 0, 6, 512);
      g.strokeStyle = 'rgba(50,32,16,0.8)';
      g.lineWidth = 4;
      for (let y = 60; y < 512; y += 140) {
        g.beginPath(); g.moveTo(x - 2, y); g.lineTo(x + 28, y); g.stroke();
      }
    }
    g.fillStyle = 'rgba(30,20,10,0.25)';
    g.fillRect(0, 0, 1024, 512);
  } else if (venue.deco === 'grid') {
    g.strokeStyle = venue.accent + '44';
    g.shadowColor = venue.accent;
    g.shadowBlur = 12;
    g.lineWidth = 2;
    for (let x = 0; x <= 1024; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
    for (let y = 0; y <= 512; y += 64) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke(); }
    g.shadowBlur = 0;
  } else {
    g.strokeStyle = 'rgba(255,255,255,0.05)';
    g.lineWidth = 2;
    for (let x = 0; x <= 1024; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,0.05)';
    g.fillRect(0, 150, 1024, 130);
  }

  g.fillStyle = 'rgba(0,0,0,0.18)';
  g.fillRect(0, 0, 1024, 60);
  g.fillRect(0, 452, 1024, 60);

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = venue.accent;
  g.globalAlpha = 0.9;
  g.font = '900 96px "Segoe UI", "Microsoft YaHei", sans-serif';
  g.fillText(venue.wallText, 512, 240);
  g.globalAlpha = 0.55;
  g.fillStyle = '#ffffff';
  g.font = '600 26px "Segoe UI", "Microsoft YaHei", sans-serif';
  g.fillText('TABLE TENNIS · HTML EDITION', 512, 320);
  g.globalAlpha = 1;

  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

function makeBarrierTexture(baseColor, accent, text) {
  const c = makeCanvas(1024, 256);
  const g = c.getContext('2d');
  const grd = g.createLinearGradient(0, 0, 0, 256);
  grd.addColorStop(0, baseColor);
  grd.addColorStop(1, '#000000');
  g.fillStyle = grd;
  g.fillRect(0, 0, 1024, 256);

  g.save();
  g.globalAlpha = 0.09;
  g.strokeStyle = '#ffffff';
  g.lineWidth = 18;
  for (let x = -256; x < 1280; x += 72) {
    g.beginPath();
    g.moveTo(x, 256);
    g.lineTo(x + 128, 0);
    g.stroke();
  }
  g.restore();

  g.fillStyle = accent;
  g.fillRect(0, 0, 1024, 9);
  g.fillStyle = 'rgba(255,255,255,0.5)';
  g.fillRect(0, 247, 1024, 3);

  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillStyle = 'rgba(255,255,255,0.92)';
  g.font = '800 82px "Segoe UI", "Microsoft YaHei", sans-serif';
  g.fillText(text, 512, 130);
  g.fillStyle = accent;
  g.font = '700 22px "Segoe UI", sans-serif';
  g.fillText('TABLE TENNIS ARENA', 512, 206);

  const t = new THREE.CanvasTexture(c);
  t.anisotropy = 4;
  return t;
}

function makeNetTexture() {
  const c = makeCanvas(256, 64);
  const g = c.getContext('2d');
  g.clearRect(0, 0, 256, 64);
  g.strokeStyle = 'rgba(225,240,255,0.55)';
  g.lineWidth = 1.5;
  for (let x = 0; x <= 256; x += 10) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 64); g.stroke(); }
  for (let y = 0; y <= 64; y += 10) { g.beginPath(); g.moveTo(0, y); g.lineTo(256, y); g.stroke(); }
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(3, 1);
  return t;
}

/* ===================== 球台 ===================== */
function buildTable(venue) {
  const g = new THREE.Group();

  const topMat = new THREE.MeshStandardMaterial({ color: venue.table, roughness: 0.55, metalness: 0.08 });
  const top = new THREE.Mesh(new THREE.BoxGeometry(TABLE.W, 0.05, TABLE.L), topMat);
  top.position.y = TABLE.TOP - 0.025;
  top.castShadow = true;
  top.receiveShadow = true;
  g.add(top);

  const lineMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const lineH = 0.0035;
  const addLine = (w, l, x, z) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, lineH, l), lineMat);
    m.position.set(x, TABLE.TOP + 0.0005, z);
    g.add(m);
  };
  addLine(TABLE.W, 0.018, 0, TABLE.L / 2 - 0.012);
  addLine(TABLE.W, 0.018, 0, -TABLE.L / 2 + 0.012);
  addLine(0.018, TABLE.L, TABLE.W / 2 - 0.012, 0);
  addLine(0.018, TABLE.L, -TABLE.W / 2 + 0.012, 0);
  addLine(0.012, TABLE.L, 0, 0);

  const frameMat = new THREE.MeshStandardMaterial({ color: 0x0e1622, roughness: 0.7, metalness: 0.3 });
  const apron = new THREE.Mesh(new THREE.BoxGeometry(TABLE.W - 0.06, 0.1, TABLE.L - 0.06), frameMat);
  apron.position.y = TABLE.TOP - 0.1;
  apron.castShadow = true;
  g.add(apron);

  const legGeo = new THREE.BoxGeometry(0.055, 0.68, 0.055);
  const legMat = new THREE.MeshStandardMaterial({ color: 0x223044, roughness: 0.5, metalness: 0.5 });
  [[-0.6, -1.1], [0.6, -1.1], [-0.6, 1.1], [0.6, 1.1]].forEach(([x, z]) => {
    const leg = new THREE.Mesh(legGeo, legMat);
    leg.position.set(x, 0.34, z);
    leg.castShadow = true;
    g.add(leg);
  });

  const netW = TABLE.W + 0.28;
  const netMat = new THREE.MeshStandardMaterial({
    map: makeNetTexture(), transparent: true, opacity: 0.85,
    side: THREE.DoubleSide, depthWrite: false, roughness: 0.9
  });
  const net = new THREE.Mesh(new THREE.PlaneGeometry(netW, TABLE.NET_H), netMat);
  net.position.set(0, TABLE.TOP + TABLE.NET_H / 2, 0);
  g.add(net);

  const band = new THREE.Mesh(new THREE.BoxGeometry(netW, 0.014, 0.008), new THREE.MeshBasicMaterial({ color: 0xf2f6ff }));
  band.position.set(0, TABLE.TOP + TABLE.NET_H, 0);
  g.add(band);

  const postMat = new THREE.MeshStandardMaterial({ color: 0x10161f, roughness: 0.5, metalness: 0.4 });
  [-1, 1].forEach((s) => {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.013, 0.013, TABLE.NET_H + 0.02, 10), postMat);
    post.position.set(s * netW / 2, TABLE.TOP + (TABLE.NET_H + 0.02) / 2, 0);
    g.add(post);
  });

  return g;
}

/* ===================== 回球落点标记（对照 PlayerView::DrawTarget） ===================== */
let aimMarker = null;

function buildAimMarker() {
  const g = new THREE.Group();

  const triGeo = new THREE.BufferGeometry();
  triGeo.setAttribute('position', new THREE.Float32BufferAttribute([
    -0.12, 0, 0,
    0.12, 0, 0,
    0, 0.22, 0
  ], 3));
  triGeo.computeVertexNormals();
  const tri = new THREE.Mesh(triGeo, new THREE.MeshBasicMaterial({
    color: 0xff2f2f, transparent: true, opacity: 0.8,
    side: THREE.DoubleSide, depthWrite: false, depthTest: false
  }));
  tri.renderOrder = 6;
  g.add(tri);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.078, 0.098, 36),
    new THREE.MeshBasicMaterial({
      color: 0xff3b3b, transparent: true, opacity: 0.85,
      side: THREE.DoubleSide, depthWrite: false, depthTest: false
    })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.002;
  ring.renderOrder = 6;
  g.add(ring);

  g.visible = false;
  scene.add(g);
  aimMarker = g;
}

function updateAimMarker(x, z, visible, time) {
  if (!aimMarker) return;
  aimMarker.visible = visible;
  if (!visible) return;
  aimMarker.position.set(x, TABLE.TOP + 0.004, z);
  const pulse = 0.5 + 0.5 * Math.sin(time * 5);
  aimMarker.children[0].material.opacity = 0.55 + 0.3 * pulse;
  aimMarker.children[1].material.opacity = 0.55 + 0.4 * pulse;
  aimMarker.children[1].scale.setScalar(1 + 0.07 * pulse);
}

buildAimMarker();

/* ===================== 观众 ===================== */
function makeCrowdMaterials(venue) {
  const mats = [];
  for (let i = 0; i < 12; i++) {
    const c = makeCanvas(96, 128);
    const g = c.getContext('2d');
    g.clearRect(0, 0, 96, 128);
    const shirt = venue.crowdPalette[i % venue.crowdPalette.length];
    const skin = pick(['#f3c9a0', '#e8b98a', '#c98d5f', '#9c6b45', '#f7d7b8', '#e5b490']);
    g.fillStyle = shirt;
    g.beginPath();
    g.moveTo(10, 128);
    g.quadraticCurveTo(12, 76, 48, 68);
    g.quadraticCurveTo(84, 76, 86, 128);
    g.closePath();
    g.fill();
    g.fillStyle = skin;
    g.beginPath(); g.arc(48, 50, 20, 0, Math.PI * 2); g.fill();
    g.fillStyle = pick(['#2a1a12', '#141414', '#5a3a22', '#d9b06b']);
    g.beginPath(); g.arc(48, 42, 21, Math.PI * 1.02, Math.PI * 1.98); g.fill();
    g.fillStyle = 'rgba(40,28,22,0.75)';
    g.fillRect(40, 50, 4, 4);
    g.fillRect(54, 50, 4, 4);
    g.strokeStyle = 'rgba(40,28,22,0.5)';
    g.lineWidth = 2;
    g.beginPath(); g.arc(48, 58, 6, 0.2 * Math.PI, 0.8 * Math.PI); g.stroke();
    const tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 2;
    mats.push(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
  }
  return mats;
}

function buildCrowd(venue) {
  const group = new THREE.Group();
  crowdSprites = [];
  if (!settings.crowd) return group;

  const rows = clamp(settings.crowdDensity, 1, 4);
  const mats = makeCrowdMaterials(venue);
  const stepMat = new THREE.MeshStandardMaterial({ color: venue.stepColor, roughness: 0.9 });

  const sides = [
    { axis: 'x', baseZ: -8.2, baseX: 0, count: 26, spread: 14 },
    { axis: 'x', baseZ: 8.2, baseX: 0, count: 26, spread: 14 },
    { axis: 'z', baseX: -8.2, baseZ: 0, count: 22, spread: 13 },
    { axis: 'z', baseX: 8.2, baseZ: 0, count: 22, spread: 13 }
  ];

  sides.forEach((side) => {
    for (let r = 0; r < rows; r++) {
      const step = new THREE.Mesh(
        side.axis === 'x'
          ? new THREE.BoxGeometry(side.spread + 2, 0.5, 1.1)
          : new THREE.BoxGeometry(1.1, 0.5, side.spread + 2),
        stepMat
      );
      let sx = side.baseX, sz = side.baseZ;
      if (side.axis === 'x') sz += (side.baseZ > 0 ? 0.7 * r : -0.7 * r);
      else sx += (side.baseX > 0 ? 0.7 * r : -0.7 * r);
      step.position.set(sx, 0.25 + r * 0.42, sz);
      step.receiveShadow = true;
      group.add(step);

      const n = Math.round(side.count * (0.72 + 0.11 * r));
      for (let i = 0; i < n; i++) {
        const sp = new THREE.Sprite(pick(mats));
        const along = (i / Math.max(1, n - 1) - 0.5) * (side.spread - 1) + rand(-0.22, 0.22);
        let x, z;
        if (side.axis === 'x') {
          x = along;
          z = side.baseZ + (side.baseZ > 0 ? 0.15 + 0.7 * r : -0.15 - 0.7 * r);
        } else {
          z = along;
          x = side.baseX + (side.baseX > 0 ? -0.15 - 0.7 * r : 0.15 + 0.7 * r);
        }
        const y = 0.92 + r * 0.42;
        sp.position.set(x, y, z);
        const sc = rand(0.62, 0.84);
        sp.scale.set(sc, sc * 1.35, 1);
        sp.userData = { baseY: y, phase: rand(0, Math.PI * 2), amp: rand(0.015, 0.045) };
        group.add(sp);
        crowdSprites.push(sp);
      }
    }
  });

  return group;
}

function updateCrowd(dt) {
  if (!crowdSprites.length) return;
  crowdTime += dt;
  const boost = crowdCheer;
  for (let i = 0; i < crowdSprites.length; i++) {
    const sp = crowdSprites[i];
    const u = sp.userData;
    sp.position.y = u.baseY
      + Math.sin(crowdTime * 2.1 + u.phase) * u.amp * (1 + boost * 1.6)
      + (boost > 0 ? Math.max(0, Math.sin(crowdTime * 9 + u.phase)) * 0.07 * boost : 0);
  }
  if (crowdCheer > 0) crowdCheer = Math.max(0, crowdCheer - dt);
}

/* ===================== 场馆构建 ===================== */
function buildArena() {
  if (arenaGroup) {
    scene.remove(arenaGroup);
    disposeGroup(arenaGroup);
    arenaGroup = null;
  }
  const v = VENUES[settings.venue] || VENUES.classic;

  scene.background = new THREE.Color(v.bg);
  scene.fog = new THREE.Fog(new THREE.Color(v.fogColor), v.fogNear, v.fogFar);
  hemi.color.set(v.hemiSky);
  hemi.groundColor.set(v.hemiGround);
  hemi.intensity = v.hemiIntensity;
  sun.color.set(v.sunColor);
  sun.intensity = v.sunIntensity;
  sun.position.set(v.sunPos[0], v.sunPos[1], v.sunPos[2]);
  fill.color.set(v.accent);
  fill.intensity = 0.18;

  arenaGroup = new THREE.Group();
  scene.add(arenaGroup);

  const floorTex = makeFloorTexture(v);
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping;
  floorTex.repeat.set(7, 7);
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(42, 42),
    new THREE.MeshStandardMaterial({ map: floorTex, roughness: 0.92, metalness: 0.04 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  arenaGroup.add(floor);

  const wallMat = new THREE.MeshStandardMaterial({ map: makeWallTexture(v), roughness: 0.95 });
  currentWallMat = wallMat;
  const wallGeo = new THREE.PlaneGeometry(24, 7);
  const wallSpecs = [
    { p: [0, 3.2, -9.8], r: 0 },
    { p: [0, 3.2, 9.8], r: Math.PI },
    { p: [-9.8, 3.2, 0], r: Math.PI / 2 },
    { p: [9.8, 3.2, 0], r: -Math.PI / 2 }
  ];
  wallSpecs.forEach((s) => {
    const wall = new THREE.Mesh(wallGeo, wallMat);
    wall.position.set(s.p[0], s.p[1], s.p[2]);
    wall.rotation.y = s.r;
    wall.receiveShadow = true;
    arenaGroup.add(wall);
  });

  if (settings.wallImage) {
    const matRef = wallMat;
    loadImageTexture(settings.wallImage, (tex) => {
      if (currentWallMat === matRef) {
        matRef.map = tex;
        matRef.needsUpdate = true;
      }
    });
  }

  const barrierColor = settings.barrierColor || v.barrierColor;
  const barrierMat = new THREE.MeshStandardMaterial({
    map: makeBarrierTexture(barrierColor, v.accent, v.barrierText),
    roughness: 0.82,
    side: THREE.DoubleSide
  });
  const barrierGeo = new THREE.PlaneGeometry(13, 0.85);
  const barrierSpecs = [
    { p: [0, 0.46, -6.9], r: 0 },
    { p: [0, 0.46, 6.9], r: Math.PI },
    { p: [-5.6, 0.46, 0], r: Math.PI / 2 },
    { p: [5.6, 0.46, 0], r: -Math.PI / 2 }
  ];
  barrierSpecs.forEach((s) => {
    const b = new THREE.Mesh(barrierGeo, barrierMat);
    b.position.set(s.p[0], s.p[1], s.p[2]);
    b.rotation.y = s.r;
    arenaGroup.add(b);
    const rail = new THREE.Mesh(
      new THREE.BoxGeometry(13, 0.03, 0.05),
      new THREE.MeshStandardMaterial({ color: v.accent, roughness: 0.4, metalness: 0.4 })
    );
    rail.position.set(s.p[0], 0.9, s.p[2]);
    rail.rotation.y = s.r;
    arenaGroup.add(rail);
  });

  arenaGroup.add(buildTable(v));
  arenaGroup.add(buildCrowd(v));
}
