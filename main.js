import * as THREE from 'three';

/* ============================================================
   ЗВУК (Web Audio API)
   ============================================================ */
let audioCtx = null;
function initAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {}
  }
}
function beep(freq, dur, type = 'sine', vol = 0.15) {
  if (!audioCtx) return;
  const osc = audioCtx.createOscillator();
  const gain = audioCtx.createGain();
  osc.type = type;
  osc.frequency.value = freq;
  gain.gain.setValueAtTime(vol, audioCtx.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + dur);
  osc.connect(gain).connect(audioCtx.destination);
  osc.start();
  osc.stop(audioCtx.currentTime + dur);
}
function sfxCollect() { beep(880, 0.15, 'sine', 0.2); setTimeout(() => beep(1320, 0.15, 'sine', 0.15), 80); }
function sfxJump()    { beep(440, 0.12, 'triangle', 0.12); }
function sfxHit()     { beep(160, 0.2, 'sawtooth', 0.15); }
function sfxDoor()    { beep(220, 0.3, 'square', 0.1); setTimeout(() => beep(330, 0.3, 'square', 0.1), 150); }

/* ============================================================
   СЦЕНА
   ============================================================ */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020205);
scene.fog = new THREE.Fog(0x020205, 8, 30);

const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 200);

const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

/* ============================================================
   СВЕТ
   ============================================================ */
scene.add(new THREE.AmbientLight(0x0a0a12, 1.0));

const playerLight = new THREE.PointLight(0xffb340, 40, 26, 1.6);
playerLight.castShadow = true;
playerLight.shadow.mapSize.set(1024, 1024);
playerLight.shadow.bias = -0.001;
scene.add(playerLight);

const groundGlow = new THREE.PointLight(0xffc866, 10, 6, 2.0);
scene.add(groundGlow);

/* ============================================================
   КОМНАТА
   ============================================================ */
const ROOM = 20;
const WALL_H = 10;

const floorMat = new THREE.MeshStandardMaterial({ color: 0x3a3a44, roughness: 0.95, metalness: 0.05 });
const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

const ceiling = new THREE.Mesh(
  new THREE.PlaneGeometry(ROOM, ROOM),
  new THREE.MeshStandardMaterial({ color: 0x16161e, side: THREE.DoubleSide, roughness: 1 })
);
ceiling.rotation.x = Math.PI / 2;
ceiling.position.y = WALL_H;
scene.add(ceiling);

const wallMat = new THREE.MeshStandardMaterial({ color: 0x4a4a58, roughness: 0.9, side: THREE.DoubleSide });
function makeWall(w, h, x, y, z, rotY) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
  m.position.set(x, y, z);
  m.rotation.y = rotY;
  m.receiveShadow = true;
  scene.add(m);
}
makeWall(ROOM, WALL_H, 0, WALL_H / 2, -ROOM / 2, 0);
makeWall(ROOM, WALL_H, 0, WALL_H / 2,  ROOM / 2, Math.PI);
makeWall(ROOM, WALL_H, -ROOM / 2, WALL_H / 2, 0, Math.PI / 2);
makeWall(ROOM, WALL_H,  ROOM / 2, WALL_H / 2, 0, -Math.PI / 2);

/* ============================================================
   КНОПКА И СЕКРЕТНАЯ ДВЕРЬ
   ============================================================ */
const exitButton = new THREE.Mesh(
  new THREE.BoxGeometry(1.0, 1.0, 0.12),
  new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0x660000, emissiveIntensity: 1 })
);
exitButton.position.set(5, 1.6, -ROOM / 2 + 0.07);
exitButton.castShadow = true;
scene.add(exitButton);

const door = new THREE.Mesh(
  new THREE.BoxGeometry(2.4, 3.2, 0.2),
  new THREE.MeshStandardMaterial({ color: 0x223344, emissive: 0x001122, metalness: 0.6, roughness: 0.3 })
);
door.position.set(5, 1.6, -ROOM / 2 + 0.11);
scene.add(door);
let doorOpen = false;

const secretRoom = new THREE.Group();
const secretBack = new THREE.Mesh(
  new THREE.PlaneGeometry(3, 3.5),
  new THREE.MeshStandardMaterial({ color: 0x1a2a3a, side: THREE.DoubleSide })
);
secretBack.position.set(5, 1.75, -ROOM / 2 - 3);
secretBack.rotation.y = Math.PI;
secretRoom.add(secretBack);
for (const s of [-1, 1]) {
  const side = new THREE.Mesh(
    new THREE.PlaneGeometry(3, 3.5),
    new THREE.MeshStandardMaterial({ color: 0x1a2a3a, side: THREE.DoubleSide })
  );
  side.position.set(5 + s * 1.5, 1.75, -ROOM / 2 - 1.5);
  side.rotation.y = Math.PI / 2;
  secretRoom.add(side);
}
const secretFloor = new THREE.Mesh(
  new THREE.PlaneGeometry(3, 3),
  new THREE.MeshStandardMaterial({ color: 0x223344 })
);
secretFloor.rotation.x = -Math.PI / 2;
secretFloor.position.set(5, 0.01, -ROOM / 2 - 1.5);
secretRoom.add(secretFloor);
scene.add(secretRoom);

/* ============================================================
   ПЛАТФОРМЫ
   ============================================================ */
const platforms = [];
function addBox(x, y, z, w, h, d, color = 0x6a7a8a) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    new THREE.MeshStandardMaterial({ color, roughness: 0.7, metalness: 0.15, emissive: 0x111820, emissiveIntensity: 0.4 })
  );
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
  platforms.push({
    min: new THREE.Vector3(x - w / 2, y - h / 2, z - d / 2),
    max: new THREE.Vector3(x + w / 2, y + h / 2, z + d / 2)
  });
  return mesh;
}

const stepColors = [0x7a8aa0, 0x6a90a8, 0x5a9cb8, 0x4aa8c8, 0x3ab4d8, 0x2ac0e8, 0x1acce8, 0x0ad8e8];
addBox(-4, 0.6, 4, 2.4, 1.2, 2.4, stepColors[0]);
addBox(-1.5, 1.8, 5, 2.2, 1.2, 2.2, stepColors[1]);
addBox(1.5, 3.0, 4, 2.2, 1.2, 2.2, stepColors[2]);
addBox(4, 4.2, 2, 2.2, 1.2, 2.2, stepColors[3]);
addBox(4.5, 5.4, -1.5, 2.2, 1.2, 2.2, stepColors[4]);
addBox(2.5, 6.6, -4, 2.2, 1.2, 2.2, stepColors[5]);
addBox(-1, 7.8, -4.5, 2.2, 1.2, 2.2, stepColors[6]);
addBox(-4.5, 9.0, -2, 2.4, 1.2, 2.4, stepColors[7]);

/* ============================================================
   СФЕРЫ (сбор)
   ============================================================ */
const orbs = [];
function spawnOrb(x, y, z, value = 10, color = 0x33aaff) {
  const mesh = new THREE.Mesh(
    new THREE.SphereGeometry(0.25, 16, 16),
    new THREE.MeshStandardMaterial({ color, emissive: color, emissiveIntensity: 1.5, roughness: 0.2 })
  );
  mesh.position.set(x, y, z);
  scene.add(mesh);
  orbs.push({ mesh, value, baseY: y, time: Math.random() * 6, collected: false });
  return mesh;
}
spawnOrb(0, 1.2, 0, 10, 0x33aaff);
spawnOrb(-4, 1.8, 4, 10, 0x33aaff);
spawnOrb(4, 5.0, 2, 20, 0x66ff66);
spawnOrb(-1, 8.5, -4.5, 30, 0xffaa33);
spawnOrb(5, 1.6, -ROOM / 2 - 1.5, 50, 0xffffff); // в секретной комнате

/* ============================================================
   ВРАГИ-ПАТРУЛЬНЫЕ
   ============================================================ */
const enemies = [];
function spawnEnemy(x, z, axis, min, max, speed = 1.5) {
  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 0.9, 0.9),
    new THREE.MeshStandardMaterial({ color: 0xff3355, emissive: 0x660011, emissiveIntensity: 0.8, roughness: 0.5 })
  );
  mesh.position.set(x, 0.45, z);
  mesh.castShadow = true;
  scene.add(mesh);
  enemies.push({ mesh, axis, min, max, speed, dir: 1 });
}
spawnEnemy(-6, 0, 'x', -6, 6, 1.6);
spawnEnemy(3, 6, 'z', -6, 6, 1.4);
spawnEnemy(-3, -6, 'x', -8, 8, 2.0);

/* ============================================================
   ИГРОК
   ============================================================ */
const PLAYER = {
  pos: new THREE.Vector3(0, 1.7, 6),
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  onGround: true,
  radius: 0.4,
  eye: 1.7,
  height: 1.7,
  score: 0,
  invuln: 0
};
const GRAVITY = 28, JUMP = 9, SPEED = 5.5;

/* ============================================================
   УПРАВЛЕНИЕ
   ============================================================ */
let dragging = false;
renderer.domElement.addEventListener('mousedown', () => dragging = true);
window.addEventListener('mouseup', () => dragging = false);
window.addEventListener('mousemove', e => {
  if (!dragging) return;
  PLAYER.yaw   -= e.movementX * 0.002;
  PLAYER.pitch -= e.movementY * 0.002;
  PLAYER.pitch = Math.max(-1.5, Math.min(1.5, PLAYER.pitch));
});

const lookZone = document.getElementById('lookZone');
let lookTouch = null;
function applyLook(dx, dy) {
  PLAYER.yaw   -= dx * 0.005;
  PLAYER.pitch -= dy * 0.005;
  PLAYER.pitch = Math.max(-1.5, Math.min(1.5, PLAYER.pitch));
}
lookZone.addEventListener('touchstart', e => {
  for (const t of e.changedTouches) {
    if (!lookTouch) lookTouch = { id: t.identifier, x: t.clientX, y: t.clientY };
  }
  e.preventDefault();
}, { passive: false });
lookZone.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    if (lookTouch && t.identifier === lookTouch.id) {
      applyLook(t.clientX - lookTouch.x, t.clientY - lookTouch.y);
      lookTouch.x = t.clientX;
      lookTouch.y = t.clientY;
    }
  }
  e.preventDefault();
}, { passive: false });
lookZone.addEventListener('touchend', e => {
  for (const t of e.changedTouches) {
    if (lookTouch && t.identifier === lookTouch.id) lookTouch = null;
  }
  e.preventDefault();
}, { passive: false });
lookZone.addEventListener('touchcancel', () => { lookTouch = null; });

const joyBase = document.getElementById('joystickBase');
const joyKnob = document.getElementById('joystickKnob');
const JOY_MAX = 50;
const joyVec = { x: 0, y: 0 };
let joyId = null;
function joyStart(e) {
  if (joyId !== null) return;
  joyId = e.changedTouches[0].identifier;
  joyUpdate(e);
  e.preventDefault();
}
function joyUpdate(e) {
  if (joyId === null) return;
  let touch = null;
  for (const t of e.changedTouches) if (t.identifier === joyId) { touch = t; break; }
  if (!touch) return;
  const rect = joyBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
  let dx = touch.clientX - cx, dy = touch.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > JOY_MAX) { dx = dx / dist * JOY_MAX; dy = dy / dist * JOY_MAX; }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;
  joyVec.x = dx / JOY_MAX;
  joyVec.y = dy / JOY_MAX;
  e.preventDefault();
}
function joyEnd(e) {
  if (joyId === null) return;
  for (const t of e.changedTouches) {
    if (t.identifier === joyId) {
      joyId = null;
      joyVec.x = joyVec.y = 0;
      joyKnob.style.transform = 'translate(0, 0)';
    }
  }
}
joyBase.addEventListener('touchstart', joyStart, { passive: false });
joyBase.addEventListener('touchmove', joyUpdate, { passive: false });
joyBase.addEventListener('touchend', joyEnd, { passive: false });
joyBase.addEventListener('touchcancel', joyEnd, { passive: false });

const mobileKeys = { jump: false };
const jumpBtn = document.getElementById('btnJump');
jumpBtn.addEventListener('touchstart', e => { e.preventDefault(); mobileKeys.jump = true; initAudio(); }, { passive: false });
jumpBtn.addEventListener('touchend', e => { e.preventDefault(); mobileKeys.jump = false; }, { passive: false });
jumpBtn.addEventListener('touchcancel', e => { e.preventDefault(); mobileKeys.jump = false; }, { passive: false });

const keys = {};
window.addEventListener('keydown', e => {
  if (!keys[e.code] && e.code === 'Space') initAudio();
  keys[e.code] = true;
  if (e.code === 'KeyC') cycleFlameColor();
});
window.addEventListener('keyup', e => keys[e.code] = false);

/* ============================================================
   ЦВЕТ ФАКТЕЛА
   ============================================================ */
const flameColors = [0xffb340, 0x33ccff, 0x66ff66, 0xff33cc, 0xaa66ff, 0xffffff];
let flameIdx = 0;
function cycleFlameColor() {
  flameIdx = (flameIdx + 1) % flameColors.length;
  const c = flameColors[flameIdx];
  playerLight.color.setHex(c);
  groundGlow.color.setHex(c);
  document.getElementById('colorBtn').style.borderColor = '#' + c.toString(16).padStart(6, '0');
  beep(660, 0.1, 'sine', 0.1);
}
document.getElementById('colorBtn').addEventListener('click', cycleFlameColor);

/* ============================================================
   HUD
   ============================================================ */
const scoreEl = document.getElementById('score');
function addScore(v) {
  PLAYER.score += v;
  scoreEl.textContent = `Очки: ${PLAYER.score}`;
  scoreEl.style.transform = 'scale(1.3)';
  setTimeout(() => scoreEl.style.transform = 'scale(1)', 150);
}

/* ============================================================
   МИНИ-КАРТА
   ============================================================ */
const minimapCanvas = document.getElementById('minimap');
const mapCtx = minimapCanvas.getContext('2d');
function drawMinimap() {
  const W = minimapCanvas.width, H = minimapCanvas.height;
  mapCtx.clearRect(0, 0, W, H);
  mapCtx.fillStyle = 'rgba(0,0,0,0.4)';
  mapCtx.beginPath(); mapCtx.arc(W / 2, H / 2, W / 2, 0, Math.PI * 2); mapCtx.fill();

  const scale = W / ROOM;
  const toMap = (x, z) => [W / 2 + x * scale, H / 2 + z * scale];

  // Сферы
  mapCtx.fillStyle = '#33aaff';
  for (const o of orbs) {
    if (o.collected) continue;
    const [mx, my] = toMap(o.mesh.position.x, o.mesh.position.z);
    mapCtx.beginPath(); mapCtx.arc(mx, my, 2.5, 0, Math.PI * 2); mapCtx.fill();
  }
  // Враги
  mapCtx.fillStyle = '#ff3355';
  for (const e of enemies) {
    const [mx, my] = toMap(e.mesh.position.x, e.mesh.position.z);
    mapCtx.beginPath(); mapCtx.arc(mx, my, 3, 0, Math.PI * 2); mapCtx.fill();
  }
  // Игрок
  const [px, py] = toMap(PLAYER.pos.x, PLAYER.pos.z);
  mapCtx.fillStyle = '#ffdd66';
  mapCtx.beginPath(); mapCtx.arc(px, py, 4, 0, Math.PI * 2); mapCtx.fill();
  // Направление
  mapCtx.strokeStyle = '#ffdd66';
  mapCtx.lineWidth = 2;
  mapCtx.beginPath(); mapCtx.moveTo(px, py);
  mapCtx.lineTo(px - Math.sin(PLAYER.yaw) * 12, py - Math.cos(PLAYER.yaw) * 12);
  mapCtx.stroke();
}

/* ============================================================
   КОЛЛИЗИИ
   ============================================================ */
function resolveCollisions(pos, prevY) {
  const r = PLAYER.radius, h = PLAYER.height;
  const lim = ROOM / 2 - r;
  pos.x = Math.max(-lim, Math.min(lim, pos.x));
  pos.z = Math.max(-lim, Math.min(lim, pos.z));

  const topLimit = WALL_H - h + 0.5;
  if (pos.y > topLimit) { pos.y = topLimit; PLAYER.vel.y = Math.min(0, PLAYER.vel.y); }
  if (pos.y < PLAYER.eye) { pos.y = PLAYER.eye; PLAYER.vel.y = 0; PLAYER.onGround = true; }

  for (const box of platforms) {
    const pMinY = pos.y - PLAYER.eye + 0.1;
    const pMaxY = pos.y + 0.1;
    const oX = pos.x + r > box.min.x && pos.x - r < box.max.x;
    const oZ = pos.z + r > box.min.z && pos.z - r < box.max.z;
    if (!oX || !oZ) continue;

    if (PLAYER.vel.y <= 0 && prevY - PLAYER.eye >= box.max.y - 0.05 && pos.y - PLAYER.eye < box.max.y) {
      pos.y = box.max.y + PLAYER.eye;
      PLAYER.vel.y = 0;
      PLAYER.onGround = true;
      continue;
    }
    if (pMaxY > box.min.y + 0.2 && pMinY < box.max.y - 0.05) {
      const dxL = Math.abs(pos.x - r - box.max.x);
      const dxR = Math.abs(pos.x + r - box.min.x);
      const dzL = Math.abs(pos.z - r - box.max.z);
      const dzR = Math.abs(pos.z + r - box.min.z);
      const m = Math.min(dxL, dxR, dzL, dzR);
      if (m === dxL) pos.x = box.max.x + r;
      else if (m === dxR) pos.x = box.min.x - r;
      else if (m === dzL) pos.z = box.max.z + r;
      else if (m === dzR) pos.z = box.min.z - r;
    }
  }
}

/* ============================================================
   КНОПКА ВЫХОДА В 3D
   ============================================================ */
const raycaster = new THREE.Raycaster();
const centerVec = new THREE.Vector2(0, 0);

function checkExit() {
  raycaster.setFromCamera(centerVec, camera);
  const hits = raycaster.intersectObject(exitButton);
  if (hits.length > 0 && hits[0].distance < 5) {
    if (!doorOpen) {
      doorOpen = true;
      sfxDoor();
      exitButton.material.emissive.setHex(0x00ff00);
      exitButton.material.emissiveIntensity = 2;
      // Анимация открытия двери
      const start = performance.now();
      const tick = () => {
        const t = Math.min(1, (performance.now() - start) / 800);
        door.position.y = 1.6 + t * 3.2;
        door.rotation.y = t * Math.PI / 2;
        door.material.opacity = 1 - t * 0.3;
        door.material.transparent = true;
        if (t < 1) requestAnimationFrame(tick);
      };
      tick();
    }
  }
}

document.getElementById('exitBtn').addEventListener('click', () => {
  document.body.innerHTML =
    '<div style="color:#fff;font:24px system-ui;display:flex;align-items:center;justify-content:center;height:100vh;background:#000;text-align:center;padding:20px">Спасибо за игру! Можете закрыть вкладку.</div>';
  window.close();
});

renderer.domElement.addEventListener('click', () => { initAudio(); checkExit(); });

/* ============================================================
   ПОЛНОЭКРАН + ГОРИЗОНТАЛЬНАЯ ОРИЕНТАЦИЯ
   ============================================================ */
const fullBtn = document.getElementById('fullscreenBtn');
async function enterFullscreenLandscape() {
  try {
    if (!document.fullscreenElement) await document.documentElement.requestFullscreen();
    if (screen.orientation?.lock) await screen.orientation.lock('landscape').catch(() => {});
  } catch (_) {}
}
fullBtn.addEventListener('click', async () => {
  if (!document.fullscreenElement) await enterFullscreenLandscape();
  else document.exitFullscreen?.();
});
if ('ontouchstart' in window) {
  const reqFS = () => { enterFullscreenLandscape(); document.removeEventListener('touchstart', reqFS); };
  document.addEventListener('touchstart', reqFS, { once: true });
}

/* ============================================================
   ЧАСТИЦЫ ПРИ СБОРЕ
   ============================================================ */
const particles = [];
function burstParticles(pos, color) {
  for (let i = 0; i < 12; i++) {
    const geo = new THREE.SphereGeometry(0.06, 6, 6);
    const mat = new THREE.MeshBasicMaterial({ color, transparent: true });
    const p = new THREE.Mesh(geo, mat);
    p.position.copy(pos);
    const vel = new THREE.Vector3(
      (Math.random() - 0.5) * 4,
      Math.random() * 4 + 1,
      (Math.random() - 0.5) * 4
    );
    scene.add(p);
    particles.push({ mesh: p, vel, life: 1 });
  }
}

/* ============================================================
   ЦИКЛ
   ============================================================ */
const clock = new THREE.Clock();
const tmpForward = new THREE.Vector3();
const tmpRight = new THREE.Vector3();
const tmpMove = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const now = performance.now() * 0.001;

  // Направления
  tmpForward.set(-Math.sin(PLAYER.yaw), 0, -Math.cos(PLAYER.yaw));
  tmpRight.set(Math.cos(PLAYER.yaw), 0, -Math.sin(PLAYER.yaw));
  tmpMove.set(0, 0, 0);

  if (keys['KeyW']) tmpMove.add(tmpForward);
  if (keys['KeyS']) tmpMove.sub(tmpForward);
  if (keys['KeyD']) tmpMove.add(tmpRight);
  if (keys['KeyA']) tmpMove.sub(tmpRight);

  if (joyVec.x !== 0 || joyVec.y !== 0) {
    tmpMove.addScaledVector(tmpRight, joyVec.x);
    tmpMove.addScaledVector(tmpForward, -joyVec.y);
  }

  if (tmpMove.lengthSq() > 0) tmpMove.normalize().multiplyScalar(SPEED);

  PLAYER.vel.x = tmpMove.x;
  PLAYER.vel.z = tmpMove.z;

  // Прыжок
  if ((keys['Space'] || mobileKeys.jump) && PLAYER.onGround) {
    PLAYER.vel.y = JUMP;
    PLAYER.onGround = false;
    sfxJump();
  }

  PLAYER.vel.y -= GRAVITY * dt;

  const prevY = PLAYER.pos.y;
  PLAYER.pos.x += PLAYER.vel.x * dt;
  PLAYER.pos.y += PLAYER.vel.y * dt;
  PLAYER.pos.z += PLAYER.vel.z * dt;

  PLAYER.onGround = false;
  resolveCollisions(PLAYER.pos, prevY);
  if (PLAYER.pos.y <= PLAYER.eye + 0.001) PLAYER.onGround = true;

  // Неуязвимость после удара
  if (PLAYER.invuln > 0) PLAYER.invuln -= dt;

  // Камера
  camera.position.copy(PLAYER.pos);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = PLAYER.yaw;
  camera.rotation.x = PLAYER.pitch;

  // Факел
  const flicker = 0.92 + Math.sin(now * 12) * 0.05 + Math.sin(now * 7.3) * 0.03;
  playerLight.position.copy(PLAYER.pos);
  playerLight.position.y += 0.3;
  playerLight.intensity = 40 * flicker;
  groundGlow.position.set(PLAYER.pos.x, 0.4, PLAYER.pos.z);
  groundGlow.intensity = 10 * flicker;

  // Сферы: парение + сбор
  for (const o of orbs) {
    if (o.collected) continue;
    o.time += dt;
    o.mesh.position.y = o.baseY + Math.sin(o.time * 2) * 0.15;
    o.mesh.rotation.y += dt * 2;

    if (PLAYER.pos.distanceTo(o.mesh.position) < 1.0) {
      o.collected = true;
      scene.remove(o.mesh);
      addScore(o.value);
      sfxCollect();
      burstParticles(o.mesh.position, o.mesh.material.color.getHex());
    }
  }

  // Враги: патруль + удар
  for (const e of enemies) {
    if (e.axis === 'x') {
      e.mesh.position.x += e.speed * e.dir * dt;
      if (e.mesh.position.x > e.max) { e.mesh.position.x = e.max; e.dir = -1; }
      if (e.mesh.position.x < e.min) { e.mesh.position.x = e.min; e.dir = 1; }
    } else {
      e.mesh.position.z += e.speed * e.dir * dt;
      if (e.mesh.position.z > e.max) { e.mesh.position.z = e.max; e.dir = -1; }
      if (e.mesh.position.z < e.min) { e.mesh.position.z = e.min; e.dir = 1; }
    }
    e.mesh.rotation.y += dt * 1.5;

    // Проверка удара
    if (PLAYER.invuln <= 0) {
      const dx = PLAYER.pos.x - e.mesh.position.x;
      const dz = PLAYER.pos.z - e.mesh.position.z;
      const dy = PLAYER.pos.y - e.mesh.position.y;
      if (dx * dx + dz * dz < 1.0 && Math.abs(dy) < 1.2) {
        // Отбрасывание
        const len = Math.hypot(dx, dz) || 1;
        PLAYER.vel.x = (dx / len) * 12;
        PLAYER.vel.z = (dz / len) * 12;
        PLAYER.vel.y = 6;
        PLAYER.invuln = 1.0;
        addScore(-5);
        sfxHit();
        // Вспышка экрана
        renderer.domElement.style.filter = 'brightness(2) hue-rotate(0deg)';
        setTimeout(() => renderer.domElement.style.filter = '', 120);
      }
    }
  }

  // Частицы
  for (let i = particles.length - 1; i >= 0; i--) {
    const p = particles[i];
    p.life -= dt * 1.8;
    p.vel.y -= 12 * dt;
    p.mesh.position.addScaledVector(p.vel, dt);
    p.mesh.material.opacity = Math.max(0, p.life);
    p.mesh.scale.setScalar(Math.max(0.1, p.life));
    if (p.life <= 0) {
      scene.remove(p.mesh);
      p.mesh.geometry.dispose();
      p.mesh.material.dispose();
      particles.splice(i, 1);
    }
  }

  // Дверь (лёгкое покачивание, пока закрыта)
  if (!doorOpen) {
    door.material.emissiveIntensity = 0.5 + Math.sin(now * 2) * 0.3;
  }

  // Кнопка выхода пульсирует
  exitButton.material.emissiveIntensity = doorOpen ? 2 : (1 + Math.sin(now * 4) * 0.5);

  // Мини-карта
  drawMinimap();

  renderer.render(scene, camera);
}
animate();

/* ============================================================
   RESIZE
   ============================================================ */
window.addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
});
window.addEventListener('orientationchange', () => {
  setTimeout(() => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  }, 200);
});
