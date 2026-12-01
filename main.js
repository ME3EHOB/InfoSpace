import * as THREE from 'three';

/* ============================================================
   СЦЕНА
   ============================================================ */
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x020205);
scene.fog = new THREE.Fog(0x020205, 8, 28);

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
   ОСВЕЩЕНИЕ
   ============================================================ */
scene.add(new THREE.AmbientLight(0x0a0a12, 1.0));

// Факел игрока — тёплый жёлтый
const playerLight = new THREE.PointLight(0xffb340, 40, 26, 1.6);
playerLight.castShadow = true;
playerLight.shadow.mapSize.set(1024, 1024);
playerLight.shadow.bias = -0.001;
scene.add(playerLight);

// Второй мягкий свет — только для «пятна» на земле
const groundGlow = new THREE.PointLight(0xffc866, 10, 6, 2.0);
scene.add(groundGlow);

/* ============================================================
   КОМНАТА (20 x 10 x 20)
   ============================================================ */
const ROOM = 20;
const WALL_H = 10;

// Пол
const floorMat = new THREE.MeshStandardMaterial({
  color: 0x3a3a44,
  roughness: 0.95,
  metalness: 0.05
});
const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM, ROOM), floorMat);
floor.rotation.x = -Math.PI / 2;
floor.receiveShadow = true;
scene.add(floor);

// Потолок
const ceiling = new THREE.Mesh(
  new THREE.PlaneGeometry(ROOM, ROOM),
  new THREE.MeshStandardMaterial({ color: 0x16161e, side: THREE.DoubleSide, roughness: 1 })
);
ceiling.rotation.x = Math.PI / 2;
ceiling.position.y = WALL_H;
scene.add(ceiling);

// Стены
const wallMat = new THREE.MeshStandardMaterial({
  color: 0x4a4a58,
  roughness: 0.9,
  side: THREE.DoubleSide
});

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
   КНОПКА ВЫХОДА НА СТЕНЕ
   ============================================================ */
const exitButton = new THREE.Mesh(
  new THREE.BoxGeometry(1.2, 1.2, 0.12),
  new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0x660000, emissiveIntensity: 1 })
);
exitButton.position.set(0, 1.6, -ROOM / 2 + 0.07);
exitButton.castShadow = true;
scene.add(exitButton);

/* ============================================================
   ПЛАТФОРМЫ-КУБЫ (лестница до потолка)
   ============================================================ */
const platforms = []; // AABB для коллизий

function addBox(x, y, z, w, h, d, color = 0x6a7a8a) {
  const geo = new THREE.BoxGeometry(w, h, d);
  const mat = new THREE.MeshStandardMaterial({
    color,
    roughness: 0.7,
    metalness: 0.15,
    emissive: 0x111820,
    emissiveIntensity: 0.4
  });
  const mesh = new THREE.Mesh(geo, mat);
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

// Винтовая лестница по кубам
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
  height: 1.7
};

const GRAVITY = 28;
const JUMP = 9;
const SPEED = 5.5;

/* ============================================================
   УПРАВЛЕНИЕ — МЫШЬ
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

/* ============================================================
   УПРАВЛЕНИЕ — ТАЧ (обзор справа)
   ============================================================ */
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

/* ============================================================
   ДЖОЙСТИК
   ============================================================ */
const joyBase = document.getElementById('joystickBase');
const joyKnob = document.getElementById('joystickKnob');
const JOY_MAX = 50;
const joyVec = { x: 0, y: 0 };
let joyId = null;

function joyStart(e) {
  if (joyId !== null) return;
  const t = e.changedTouches[0];
  joyId = t.identifier;
  joyUpdate(e);
  e.preventDefault();
}

function joyUpdate(e) {
  if (joyId === null) return;
  let touch = null;
  for (const t of e.changedTouches) {
    if (t.identifier === joyId) { touch = t; break; }
  }
  if (!touch) return;

  const rect = joyBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  let dx = touch.clientX - cx;
  let dy = touch.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > JOY_MAX) {
    dx = (dx / dist) * JOY_MAX;
    dy = (dy / dist) * JOY_MAX;
  }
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
      joyVec.x = 0;
      joyVec.y = 0;
      joyKnob.style.transform = 'translate(0, 0)';
    }
  }
}

joyBase.addEventListener('touchstart', joyStart, { passive: false });
joyBase.addEventListener('touchmove',  joyUpdate, { passive: false });
joyBase.addEventListener('touchend',   joyEnd,   { passive: false });
joyBase.addEventListener('touchcancel',joyEnd,   { passive: false });

/* ============================================================
   ПРЫЖОК
   ============================================================ */
const mobileKeys = { jump: false };
const jumpBtn = document.getElementById('btnJump');
jumpBtn.addEventListener('touchstart', e => { e.preventDefault(); mobileKeys.jump = true; }, { passive: false });
jumpBtn.addEventListener('touchend',   e => { e.preventDefault(); mobileKeys.jump = false; }, { passive: false });
jumpBtn.addEventListener('touchcancel',e => { e.preventDefault(); mobileKeys.jump = false; }, { passive: false });

/* ============================================================
   КЛАВИАТУРА
   ============================================================ */
const keys = {};
window.addEventListener('keydown', e => keys[e.code] = true);
window.addEventListener('keyup',   e => keys[e.code] = false);

/* ============================================================
   КНОПКА ВЫХОДА В 3D
   ============================================================ */
const raycaster = new THREE.Raycaster();
const centerVec = new THREE.Vector2(0, 0);
let exitTaps = 0;

function checkExit() {
  raycaster.setFromCamera(centerVec, camera);
  const hits = raycaster.intersectObject(exitButton);
  if (hits.length > 0 && hits[0].distance < 4) {
    exitTaps++;
    exitButton.material.emissive.setHex(0xff0000);
    exitButton.material.emissiveIntensity = 3;
    setTimeout(() => {
      exitButton.material.emissive.setHex(0x660000);
      exitButton.material.emissiveIntensity = 1;
    }, 150);
    if (exitTaps >= 2) showExit();
  }
}

document.getElementById('exitBtn').addEventListener('click', showExit);
renderer.domElement.addEventListener('click', checkExit);

function showExit() {
  document.body.innerHTML =
    '<div style="color:#fff;font:24px system-ui;display:flex;align-items:center;justify-content:center;height:100vh;background:#000;text-align:center;padding:20px">Спасибо за игру! Можете закрыть вкладку.</div>';
  window.close();
}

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
  } catch (_) { /* не поддерживается */ }
}

fullBtn.addEventListener('click', async () => {
  if (!document.fullscreenElement) await enterFullscreenLandscape();
  else document.exitFullscreen?.();
});

// Запрос fullscreen при первом касании на мобильных
if ('ontouchstart' in window) {
  const reqFS = () => {
    enterFullscreenLandscape();
    document.removeEventListener('touchstart', reqFS);
  };
  document.addEventListener('touchstart', reqFS, { once: true });
}

/* ============================================================
   ФИЗИКА — AABB КОЛЛИЗИИ
   ============================================================ */
function resolveCollisions(pos, prevY) {
  const r = PLAYER.radius;
  const h = PLAYER.height;

  // Стены комнаты
  const lim = ROOM / 2 - r;
  pos.x = Math.max(-lim, Math.min(lim, pos.x));
  pos.z = Math.max(-lim, Math.min(lim, pos.z));

  // Потолок
  const topLimit = WALL_H - h + 0.5;
  if (pos.y > topLimit) {
    pos.y = topLimit;
    PLAYER.vel.y = Math.min(0, PLAYER.vel.y);
  }

  // Пол
  if (pos.y < PLAYER.eye) {
    pos.y = PLAYER.eye;
    PLAYER.vel.y = 0;
    PLAYER.onGround = true;
  }

  // Кубы (AABB)
  PLAYER.onGround = pos.y <= PLAYER.eye + 0.001 || PLAYER.onGround;

  for (const box of platforms) {
    const pMinY = pos.y - PLAYER.eye + 0.1;
    const pMaxY = pos.y + 0.1;

    const overlapX = pos.x + r > box.min.x && pos.x - r < box.max.x;
    const overlapZ = pos.z + r > box.min.z && pos.z - r < box.max.z;
    if (!overlapX || !overlapZ) continue;

    // Приземление сверху
    if (PLAYER.vel.y <= 0 &&
        prevY - PLAYER.eye >= box.max.y - 0.05 &&
        pos.y - PLAYER.eye < box.max.y) {
      pos.y = box.max.y + PLAYER.eye;
      PLAYER.vel.y = 0;
      PLAYER.onGround = true;
      continue;
    }

    // Столкновение сбоку — отталкиваем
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
   ЦИКЛ
   ============================================================ */
const clock = new THREE.Clock();
const tmpForward = new THREE.Vector3();
const tmpRight = new THREE.Vector3();
const tmpMove = new THREE.Vector3();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  // Направления по горизонтали
  tmpForward.set(-Math.sin(PLAYER.yaw), 0, -Math.cos(PLAYER.yaw));
  tmpRight.set(Math.cos(PLAYER.yaw), 0, -Math.sin(PLAYER.yaw));

  tmpMove.set(0, 0, 0);

  // Клавиатура
  if (keys['KeyW']) tmpMove.add(tmpForward);
  if (keys['KeyS']) tmpMove.sub(tmpForward);
  if (keys['KeyD']) tmpMove.add(tmpRight);
  if (keys['KeyA']) tmpMove.sub(tmpRight);

  // Джойстик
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
  }

  // Гравитация
  PLAYER.vel.y -= GRAVITY * dt;

  // Движение
  const prevY = PLAYER.pos.y;
  PLAYER.pos.x += PLAYER.vel.x * dt;
  PLAYER.pos.y += PLAYER.vel.y * dt;
  PLAYER.pos.z += PLAYER.vel.z * dt;

  // Коллизии
  PLAYER.onGround = false;
  resolveCollisions(PLAYER.pos, prevY);

  // Если стоим на земле — фиксируем
  if (PLAYER.pos.y <= PLAYER.eye + 0.001) {
    PLAYER.onGround = true;
  }

  // Камера
  camera.position.copy(PLAYER.pos);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = PLAYER.yaw;
  camera.rotation.x = PLAYER.pitch;

  // Факел следует за игроком + лёгкое мерцание
  const t = performance.now() * 0.001;
  const flicker = 0.92 + Math.sin(t * 12) * 0.05 + Math.sin(t * 7.3) * 0.03;
  playerLight.position.copy(PLAYER.pos);
  playerLight.position.y += 0.3;
  playerLight.intensity = 40 * flicker;

  groundGlow.position.set(PLAYER.pos.x, 0.4, PLAYER.pos.z);
  groundGlow.intensity = 10 * flicker;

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

// Для iOS: ещё раз при смене ориентации
window.addEventListener('orientationchange', () => {
  setTimeout(() => {
    camera.aspect = innerWidth / innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight);
  }, 200);
});
