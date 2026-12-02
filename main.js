import * as THREE from 'three';

/* ============================================================
   ЗВУК
   ============================================================ */
let audioCtx = null;
function initAudio() {
  if (!audioCtx) {
    try { audioCtx = new (window.AudioContext || window.webkitAudioContext)(); } catch (_) {}
  }
}
function beep(freq, dur, type = 'sine', vol = 0.12) {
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
function sfxStep()  { beep(200, 0.05, 'triangle', 0.04); }
function sfxJump()  { beep(440, 0.12, 'triangle', 0.1); }
function sfxInteract() { beep(660, 0.1, 'sine', 0.12); }
function sfxDoor()  { beep(220, 0.25, 'square', 0.08); setTimeout(() => beep(330, 0.25, 'square', 0.08), 120); }

/* ============================================================
   СЦЕНА
   ============================================================ */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020210);

const camera = new THREE.PerspectiveCamera(72, innerWidth / innerHeight, 0.05, 500);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.0;
renderer.outputColorSpace = THREE.SRGBColorSpace;
document.body.appendChild(renderer.domElement);

/* ============================================================
   ОСВЕЩЕНИЕ КОСМОСА
   ============================================================ */
// Звёздное небо — большая сфера с точками
const starGeo = new THREE.BufferGeometry();
const starCount = 3000;
const starPos = new Float32Array(starCount * 3);
for (let i = 0; i < starCount * 3; i += 3) {
  const r = 200 + Math.random() * 150;
  const theta = Math.random() * Math.PI * 2;
  const phi = Math.acos(2 * Math.random() - 1);
  starPos[i] = r * Math.sin(phi) * Math.cos(theta);
  starPos[i+1] = r * Math.cos(phi);
  starPos[i+2] = r * Math.sin(phi) * Math.sin(theta);
}
starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false }));
scene.add(stars);

// Планета — большая сфера внизу
const planet = new THREE.Mesh(
  new THREE.SphereGeometry(80, 64, 64),
  new THREE.MeshStandardMaterial({
    color: 0x4a3a6a,
    roughness: 0.9,
    metalness: 0.05,
    emissive: 0x1a0a2a,
    emissiveIntensity: 0.3
  })
);
planet.position.set(0, -80, 0);
planet.receiveShadow = true;
scene.add(planet);

// Солнце (далёкий источник)
const sunLight = new THREE.DirectionalLight(0xffeecc, 2.5);
sunLight.position.set(100, 80, 50);
sunLight.castShadow = true;
sunLight.shadow.mapSize.set(2048, 2048);
sunLight.shadow.camera.left = -60;
sunLight.shadow.camera.right = 60;
sunLight.shadow.camera.top = 60;
sunLight.shadow.camera.bottom = -60;
sunLight.shadow.camera.far = 250;
sunLight.shadow.bias = -0.0005;
scene.add(sunLight);

const ambient = new THREE.AmbientLight(0x334466, 0.8);
scene.add(ambient);

/* ============================================================
   МАТЕРИАЛЫ
   ============================================================ */
const metalMat = new THREE.MeshStandardMaterial({ color: 0x8899aa, roughness: 0.35, metalness: 0.85 });
const darkMetalMat = new THREE.MeshStandardMaterial({ color: 0x223344, roughness: 0.4, metalness: 0.9 });
const panelMat = new THREE.MeshStandardMaterial({ color: 0x445566, roughness: 0.6, metalness: 0.6 });
const glowMat = new THREE.MeshStandardMaterial({ color: 0x66d9ff, emissive: 0x66d9ff, emissiveIntensity: 2, roughness: 0.2 });
const glassMat = new THREE.MeshStandardMaterial({ color: 0xaaddff, transparent: true, opacity: 0.15, roughness: 0.05, metalness: 0.1, side: THREE.DoubleSide });

/* ============================================================
   КОСМИЧЕСКИЙ КОРАБЛЬ
   ============================================================ */
const ship = new THREE.Group();
ship.position.set(0, 0, -20);
scene.add(ship);

// Корпус — большая капсула
const hullGeo = new THREE.CapsuleGeometry(6, 8, 16, 32);
const hull = new THREE.Mesh(hullGeo, metalMat);
hull.rotation.z = Math.PI / 2;
hull.castShadow = true;
hull.receiveShadow = true;
ship.add(hull);

// Нос
const nose = new THREE.Mesh(new THREE.ConeGeometry(5.5, 8, 32), metalMat);
nose.rotation.z = -Math.PI / 2;
nose.position.x = 12;
nose.castShadow = true;
ship.add(nose);

// Двигатели
for (const y of [-2, 2]) {
  const engine = new THREE.Mesh(new THREE.CylinderGeometry(2, 2.4, 3, 24), darkMetalMat);
  engine.rotation.z = Math.PI / 2;
  engine.position.set(-12, y, 0);
  engine.castShadow = true;
  ship.add(engine);
  const flame = new THREE.Mesh(new THREE.ConeGeometry(1.8, 3, 16), glowMat);
  flame.rotation.z = Math.PI / 2;
  flame.position.set(-14, y, 0);
  ship.add(flame);
}

// Крылья
for (const z of [-5, 5]) {
  const wing = new THREE.Mesh(new THREE.BoxGeometry(8, 0.3, 4), panelMat);
  wing.position.set(-2, 0, z);
  wing.castShadow = true;
  ship.add(wing);
}

// Окна
for (let i = 0; i < 4; i++) {
  const win = new THREE.Mesh(new THREE.CircleGeometry(0.6, 16), glowMat);
  win.position.set(-4 + i * 3, 4.5, 5.8);
  win.rotation.x = -0.3;
  ship.add(win);
}

/* ============================================================
   ИНТЕРЬЕР КОРАБЛЯ
   ============================================================ */
const shipInterior = new THREE.Group();
shipInterior.position.copy(ship.position);
scene.add(shipInterior);

// Пол кабины
const cabFloor = new THREE.Mesh(
  new THREE.CircleGeometry(5, 32),
  new THREE.MeshStandardMaterial({ color: 0x2a3a4a, roughness: 0.7, metalness: 0.5 })
);
cabFloor.rotation.x = -Math.PI / 2;
cabFloor.position.y = 0.05;
cabFloor.receiveShadow = true;
shipInterior.add(cabFloor);

// Стойки-перегородки
for (let i = 0; i < 8; i++) {
  const angle = (i / 8) * Math.PI * 2;
  const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4, 0.3), panelMat);
  pillar.position.set(Math.cos(angle) * 4.5, 2, Math.sin(angle) * 4.5);
  pillar.castShadow = true;
  shipInterior.add(pillar);
}

// Пульт управления в центре
const console_ = new THREE.Mesh(new THREE.BoxGeometry(2, 1.2, 1), darkMetalMat);
console_.position.set(0, 0.6, -1);
console_.castShadow = true;
shipInterior.add(console_);

const consoleScreen = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.7), glowMat);
consoleScreen.position.set(0, 1.1, -0.5);
consoleScreen.rotation.x = -0.5;
shipInterior.add(consoleScreen);

// Свет в кабине
const cabinLight = new THREE.PointLight(0x66d9ff, 8, 15, 1.5);
cabinLight.position.set(0, 3.5, 0);
shipInterior.add(cabinLight);

const cabinFloorLight = new THREE.PointLight(0x4488ff, 3, 8, 2);
cabinFloorLight.position.set(0, 0.3, 0);
shipInterior.add(cabinFloorLight);

// Выход-люк (в полу)
const hatch = new THREE.Mesh(new THREE.CylinderGeometry(1.2, 1.2, 0.1, 24), glowMat);
hatch.position.set(0, 0.1, 2);
shipInterior.add(hatch);
const hatchRing = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.08, 12, 32), metalMat);
hatchRing.rotation.x = Math.PI / 2;
hatchRing.position.set(0, 0.15, 2);
shipInterior.add(hatchRing);

/* ============================================================
   ПОВЕРХНОСТЬ ПЛАНЕТЫ
   ============================================================ */
const groundGroup = new THREE.Group();
scene.add(groundGroup);

// Основная поверхность — не идеальная плоскость
const groundGeo = new THREE.PlaneGeometry(120, 120, 32, 32);
const posAttr = groundGeo.attributes.position;
for (let i = 0; i < posAttr.count; i++) {
  const x = posAttr.getX(i), y = posAttr.getY(i);
  const h = Math.sin(x * 0.1) * 0.5 + Math.cos(y * 0.15) * 0.4 + Math.random() * 0.3;
  posAttr.setZ(i, h);
}
groundGeo.computeVertexNormals();
const groundMat = new THREE.MeshStandardMaterial({
  color: 0x6a5a8a,
  roughness: 0.95,
  metalness: 0.05,
  emissive: 0x1a0a2a,
  emissiveIntensity: 0.15
});
const ground = new THREE.Mesh(groundGeo, groundMat);
ground.rotation.x = -Math.PI / 2;
ground.position.y = -8;
ground.receiveShadow = true;
groundGroup.add(ground);

// Камни / скалы
const rockMat = new THREE.MeshStandardMaterial({ color: 0x5a4a6a, roughness: 0.95, metalness: 0.1 });
for (let i = 0; i < 20; i++) {
  const size = 1 + Math.random() * 3;
  const rock = new THREE.Mesh(new THREE.DodecahedronGeometry(size, 0), rockMat);
  const angle = Math.random() * Math.PI * 2;
  const dist = 12 + Math.random() * 40;
  rock.position.set(Math.cos(angle) * dist, -8 + size * 0.3, Math.sin(angle) * dist);
  rock.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
  rock.castShadow = true;
  rock.receiveShadow = true;
  groundGroup.add(rock);
}

// Кристаллы-светильники
const crystalMat = new THREE.MeshStandardMaterial({
  color: 0x66ffaa, emissive: 0x33ff88, emissiveIntensity: 2, roughness: 0.2, metalness: 0.3
});
for (let i = 0; i < 10; i++) {
  const angle = Math.random() * Math.PI * 2;
  const dist = 15 + Math.random() * 35;
  const crystal = new THREE.Mesh(new THREE.OctahedronGeometry(0.6 + Math.random() * 0.8, 0), crystalMat);
  crystal.position.set(Math.cos(angle) * dist, -7.5, Math.sin(angle) * dist);
  crystal.castShadow = true;
  groundGroup.add(crystal);

  const cLight = new THREE.PointLight(0x44ff88, 2, 8, 2);
  cLight.position.copy(crystal.position);
  cLight.position.y += 1;
  groundGroup.add(cLight);
}

// Атмосферный туман
scene.fog = new THREE.FogExp2(0x1a0a2a, 0.008);

/* ============================================================
   ИГРОК
   ============================================================ */
const PLAYER = {
  pos: new THREE.Vector3(0, 1.7, 0),
  vel: new THREE.Vector3(),
  yaw: 0,
  pitch: 0,
  onGround: true,
  radius: 0.4,
  eye: 1.7,
  height: 1.7,
  inShip: true,
  gravity: 25
};

/* ============================================================
   СОСТОЯНИЕ ИГРЫ
   ============================================================ */
let gameActive = false;
const platforms = [];
const interactables = [];

/* ============================================================
   УПРАВЛЕНИЕ
   ============================================================ */
let dragging = false;
renderer.domElement.addEventListener('mousedown', () => { if (gameActive) dragging = true; });
window.addEventListener('mouseup', () => dragging = false);
window.addEventListener('mousemove', e => {
  if (!dragging || !gameActive) return;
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
  if (!gameActive) return;
  keys[e.code] = true;
  if (e.code === 'Space') initAudio();
  if (e.code === 'KeyE' || e.code === 'KeyU') tryInteract();
});
window.addEventListener('keyup', e => keys[e.code] = false);

/* ============================================================
   КНОПКА ВЗАИМОДЕЙСТВИЯ (МОБИЛЬНАЯ)
   ============================================================ */
const interactBtn = document.getElementById('interactBtn');
interactBtn.addEventListener('touchstart', e => { e.preventDefault(); tryInteract(); }, { passive: false });

/* ============================================================
   СИСТЕМА ВЗАИМОДЕЙСТВИЯ
   ============================================================ */
const raycaster = new THREE.Raycaster();
const centerVec = new THREE.Vector2(0, 0);
const interactHint = document.getElementById('interactHint');
const interactText = document.getElementById('interactText');
const interactKeyEl = document.getElementById('interactKey');

let currentInteractable = null;

function registerInteractable(mesh, label, action, maxDist = 4) {
  interactables.push({ mesh, label, action, maxDist });
}

function updateInteractable() {
  if (!gameActive) return;
  raycaster.setFromCamera(centerVec, camera);
  raycaster.far = 5;

  let found = null;
  let foundDist = Infinity;

  for (const item of interactables) {
    const hits = raycaster.intersectObject(item.mesh, true);
    if (hits.length > 0 && hits[0].distance < item.maxDist && hits[0].distance < foundDist) {
      found = item;
      foundDist = hits[0].distance;
    }
  }

  currentInteractable = found;

  if (found) {
    interactHint.classList.remove('hidden');
    interactText.textContent = found.label;
    interactKeyEl.textContent = 'E';
    // На мобильных — показываем кнопку
    if ('ontouchstart' in window) {
      interactHint.classList.add('hidden');
      interactBtn.classList.remove('hidden');
    }
  } else {
    interactHint.classList.add('hidden');
    interactBtn.classList.add('hidden');
  }
}

function tryInteract() {
  if (!gameActive || !currentInteractable) return;
  initAudio();
  sfxInteract();
  currentInteractable.action();
}

/* ============================================================
   ДЕЙСТВИЯ ВЗАИМОДЕЙСТВИЯ
   ============================================================ */
// Выход из корабля / вход обратно
function toggleShipExit() {
  if (PLAYER.inShip) {
    // Выходим на поверхность
    PLAYER.inShip = false;
    PLAYER.pos.set(0, -7 + PLAYER.eye, 8);
    PLAYER.vel.set(0, 0, 0);
    PLAYER.gravity = 25;
    setObjective('Исследуйте поверхность планеты');
    sfxDoor();
    // Анимация люка
    hatch.scale.set(1.5, 1.5, 1.5);
    setTimeout(() => hatch.scale.set(1, 1, 1), 300);
  } else {
    // Возвращаемся в корабль
    PLAYER.inShip = true;
    PLAYER.pos.set(0, 1.7, 2);
    PLAYER.vel.set(0, 0, 0);
    PLAYER.gravity = 25;
    setObjective('Исследуйте космический корабль');
    sfxDoor();
  }
}

function setObjective(text) {
  document.getElementById('objective').textContent = text;
}

// Регистрируем интерактивные объекты
registerInteractable(hatch, 'Выйти из корабля', toggleShipExit, 3.5);
registerInteractable(consoleScreen, 'Активировать пульт', () => {
  setObjective('Пульт активирован. Найдите выход из корабля.');
  consoleScreen.material.emissiveIntensity = 4;
  setTimeout(() => consoleScreen.material.emissiveIntensity = 2, 500);
}, 3);

/* ============================================================
   КОЛЛИЗИИ
   ============================================================ */
function resolveCollisions(pos, prevY) {
  const r = PLAYER.radius;

  // В корабле — ограничиваем кабиной
  if (PLAYER.inShip) {
    const dx = pos.x - 0;
    const dz = pos.z - 0;
    const dist = Math.hypot(dx, dz);
    const maxDist = 4.0;
    if (dist > maxDist) {
      pos.x = (dx / dist) * maxDist;
      pos.z = (dz / dist) * maxDist;
    }
    if (pos.y < PLAYER.eye) { pos.y = PLAYER.eye; PLAYER.vel.y = 0; PLAYER.onGround = true; }
    if (pos.y > 4) { pos.y = 4; PLAYER.vel.y = Math.min(0, PLAYER.vel.y); }
  } else {
    // На поверхности — только пол
    const groundY = -8 + PLAYER.eye;
    if (pos.y < groundY) {
      pos.y = groundY;
      PLAYER.vel.y = 0;
      PLAYER.onGround = true;
    }
    // Ограничение мира
    const lim = 55;
    pos.x = Math.max(-lim, Math.min(lim, pos.x));
    pos.z = Math.max(-lim, Math.min(lim, pos.z));
  }
}

/* ============================================================
   ЗАПУСК ИГРЫ
   ============================================================ */
const menuEl = document.getElementById('menu');
const gameEl = document.getElementById('game');

document.getElementById('playBtn').addEventListener('click', () => {
  initAudio();
  menuEl.classList.add('hidden');
  gameEl.classList.remove('hidden');
  gameActive = true;

  // На телефоне — показать мобильное управление
  if ('ontouchstart' in window) {
    document.getElementById('mobileControls').classList.remove('hidden');
  }

  // Запрос полного экрана и горизонтальной ориентации
  enterFullscreenLandscape();
});

document.getElementById('exitBtn').addEventListener('click', () => {
  gameActive = false;
  gameEl.classList.add('hidden');
  menuEl.classList.remove('hidden');
  if (document.fullscreenElement) document.exitFullscreen?.();
});

/* ============================================================
   ПОЛНОЭКРАН + ГОРИЗОНТАЛЬНАЯ ОРИЕНТАЦИЯ
   ============================================================ */
const fullBtn = document.getElementById('fullscreenBtn');

async function enterFullscreenLandscape() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    }
    if (screen.orientation?.lock) {
      await screen.orientation.lock('landscape').catch(() => {});
    }
  } catch (_) {}
}

fullBtn.addEventListener('click', async () => {
  if (!document.fullscreenElement) await enterFullscreenLandscape();
  else document.exitFullscreen?.();
});

/* ============================================================
   ЦИКЛ
   ============================================================ */
const clock = new THREE.Clock();
const tmpForward = new THREE.Vector3();
const tmpRight = new THREE.Vector3();
const tmpMove = new THREE.Vector3();
let stepTimer = 0;

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);
  const now = performance.now() * 0.001;

  if (gameActive) {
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

    const speed = PLAYER.inShip ? 3.5 : 5.5;
    if (tmpMove.lengthSq() > 0) tmpMove.normalize().multiplyScalar(speed);

    PLAYER.vel.x = tmpMove.x;
    PLAYER.vel.z = tmpMove.z;

    // Прыжок
    if ((keys['Space'] || mobileKeys.jump) && PLAYER.onGround) {
      PLAYER.vel.y = PLAYER.inShip ? 5 : 8;
      PLAYER.onGround = false;
      sfxJump();
    }

    PLAYER.vel.y -= PLAYER.gravity * dt;

    const prevY = PLAYER.pos.y;
    PLAYER.pos.x += PLAYER.vel.x * dt;
    PLAYER.pos.y += PLAYER.vel.y * dt;
    PLAYER.pos.z += PLAYER.vel.z * dt;

    PLAYER.onGround = false;
    resolveCollisions(PLAYER.pos, prevY);

    // Шаги (звук)
    const horizSpeed = Math.hypot(PLAYER.vel.x, PLAYER.vel.z);
    if (horizSpeed > 0.5 && PLAYER.onGround) {
      stepTimer += dt;
      if (stepTimer > 0.35) { sfxStep(); stepTimer = 0; }
    }

    // Камера
    camera.position.copy(PLAYER.pos);
    camera.rotation.order = 'YXZ';
    camera.rotation.y = PLAYER.yaw;
    camera.rotation.x = PLAYER.pitch;

    // Звёзды вращаются медленно
    stars.rotation.y += dt * 0.005;

    // Пульт мерцает
    consoleScreen.material.emissiveIntensity = 1.5 + Math.sin(now * 3) * 0.8;

    // Люк пульсирует
    hatch.material.emissiveIntensity = 1.5 + Math.sin(now * 2.5) * 0.7;

    // Кристаллы пульсируют
    crystalMat.emissiveIntensity = 1.5 + Math.sin(now * 2) * 0.5;

    // Обновляем подсказку взаимодействия
    updateInteractable();
  }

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
