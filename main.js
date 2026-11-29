import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x050508);

const camera = new THREE.PerspectiveCamera(75, innerWidth/innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// ===== ОСВЕЩЕНИЕ =====
scene.add(new THREE.AmbientLight(0x101018, 0.3));

const playerLight = new THREE.PointLight(0x33ccff, 25, 18, 1.8);
playerLight.position.set(0, 1.7, 5);
scene.add(playerLight);

const lightOrb = new THREE.Mesh(
  new THREE.SphereGeometry(0.12, 16, 16),
  new THREE.MeshBasicMaterial({ color: 0x33ccff })
);
scene.add(lightOrb);

// ===== КОМНАТА =====
const ROOM = 20, WALL_H = 4;
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(ROOM, ROOM),
  new THREE.MeshStandardMaterial({ color: 0x444450, roughness: 0.9 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const ceiling = new THREE.Mesh(
  new THREE.PlaneGeometry(ROOM, ROOM),
  new THREE.MeshStandardMaterial({ color: 0x222228, side: THREE.DoubleSide })
);
ceiling.rotation.x = Math.PI / 2;
ceiling.position.y = WALL_H;
scene.add(ceiling);

const wallMat = new THREE.MeshStandardMaterial({ color: 0x555566, side: THREE.DoubleSide, roughness: 0.8 });
function makeWall(w, h, pos, rotY) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
  m.position.copy(pos);
  m.rotation.y = rotY;
  scene.add(m);
}
makeWall(ROOM, WALL_H, new THREE.Vector3(0, WALL_H/2, -ROOM/2), 0);
makeWall(ROOM, WALL_H, new THREE.Vector3(0, WALL_H/2,  ROOM/2), Math.PI);
makeWall(ROOM, WALL_H, new THREE.Vector3(-ROOM/2, WALL_H/2, 0), Math.PI/2);
makeWall(ROOM, WALL_H, new THREE.Vector3( ROOM/2, WALL_H/2, 0), -Math.PI/2);

const exitButton = new THREE.Mesh(
  new THREE.BoxGeometry(1.2, 1.2, 0.1),
  new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0x660000 })
);
exitButton.position.set(0, 1.6, -ROOM/2 + 0.06);
scene.add(exitButton);

// ===== ИГРОК =====
const player = {
  pos: new THREE.Vector3(0, 1.7, 5),
  vel: new THREE.Vector3(),
  yaw: 0, pitch: 0,
  onGround: true,
  radius: 0.4,
  eye: 1.7
};
const GRAVITY = 25, JUMP = 8, SPEED = 5;

// ===== МЫШЬ (ПК) =====
let dragging = false;
renderer.domElement.addEventListener('mousedown', () => dragging = true);
addEventListener('mouseup', () => dragging = false);
addEventListener('mousemove', e => {
  if (!dragging) return;
  player.yaw   -= e.movementX * 0.002;
  player.pitch -= e.movementY * 0.002;
  player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch));
});

// ===== ТАЧ-ОБЗОР (правая зона) =====
const lookZone = document.getElementById('lookZone');
let lookTouch = null;

function applyLookDelta(dx, dy) {
  player.yaw   -= dx * 0.005;
  player.pitch -= dy * 0.005;
  player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch));
}

lookZone.addEventListener('touchstart', e => {
  for (const t of e.changedTouches) {
    if (lookTouch === null) {
      lookTouch = { id: t.identifier, x: t.clientX, y: t.clientY };
    }
  }
  e.preventDefault();
}, { passive: false });

lookZone.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    if (lookTouch && t.identifier === lookTouch.id) {
      applyLookDelta(t.clientX - lookTouch.x, t.clientY - lookTouch.y);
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

// ===== ДЖОЙСТИК =====
const joyBase = document.getElementById('joystickBase');
const joyKnob = document.getElementById('joystickKnob');
const joyMaxDist = 50; // максимум смещения кнопки от центра
const joyVec = { x: 0, y: 0 }; // -1..1
let joyTouchId = null;

function joyStart(e) {
  const t = e.changedTouches[0];
  if (joyTouchId !== null) return;
  joyTouchId = t.identifier;
  joyMove(e);
  e.preventDefault();
}

function joyMove(e) {
  if (joyTouchId === null) return;
  let touch = null;
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) { touch = t; break; }
  }
  if (!touch) return;

  const rect = joyBase.getBoundingClientRect();
  const cx = rect.left + rect.width / 2;
  const cy = rect.top + rect.height / 2;

  let dx = touch.clientX - cx;
  let dy = touch.clientY - cy;
  const dist = Math.hypot(dx, dy);
  if (dist > joyMaxDist) {
    dx = (dx / dist) * joyMaxDist;
    dy = (dy / dist) * joyMaxDist;
  }
  joyKnob.style.transform = `translate(${dx}px, ${dy}px)`;

  joyVec.x = dx / joyMaxDist;   // вправо +, влево -
  joyVec.y = dy / joyMaxDist;   // вниз +, вверх -

  e.preventDefault();
}

function joyEnd(e) {
  if (joyTouchId === null) return;
  for (const t of e.changedTouches) {
    if (t.identifier === joyTouchId) {
      joyTouchId = null;
      joyVec.x = 0;
      joyVec.y = 0;
      joyKnob.style.transform = 'translate(0, 0)';
    }
  }
}

joyBase.addEventListener('touchstart', joyStart, { passive: false });
joyBase.addEventListener('touchmove',  joyMove,  { passive: false });
joyBase.addEventListener('touchend',   joyEnd,   { passive: false });
joyBase.addEventListener('touchcancel',joyEnd,   { passive: false });

// ===== ПРЫЖОК =====
const mobileKeys = { jump: false };
const jumpBtn = document.getElementById('btnJump');
jumpBtn.addEventListener('touchstart', e => { e.preventDefault(); mobileKeys.jump = true; }, { passive: false });
jumpBtn.addEventListener('touchend',   e => { e.preventDefault(); mobileKeys.jump = false; }, { passive: false });
jumpBtn.addEventListener('touchcancel',e => { e.preventDefault(); mobileKeys.jump = false; }, { passive: false });

// ===== КЛАВИАТУРА =====
const keys = {};
addEventListener('keydown', e => keys[e.code] = true);
addEventListener('keyup',   e => keys[e.code] = false);

// ===== КНОПКА ВЫХОДА В 3D =====
const raycaster = new THREE.Raycaster();
const centerVec = new THREE.Vector2(0, 0);
let exitTaps = 0;

function checkExit() {
  raycaster.setFromCamera(centerVec, camera);
  const hits = raycaster.intersectObject(exitButton);
  if (hits.length > 0 && hits[0].distance < 4) {
    exitTaps++;
    exitButton.material.emissive.setHex(0xff0000);
    setTimeout(() => exitButton.material.emissive.setHex(0x660000), 150);
    if (exitTaps >= 2) {
      document.body.innerHTML =
        '<div style="color:#fff;font:24px sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;background:#000;text-align:center;padding:20px">Спасибо за игру! Можете закрыть вкладку.</div>';
      window.close();
    }
  }
}

document.getElementById('exitBtn').addEventListener('click', () => {
  document.body.innerHTML =
    '<div style="color:#fff;font:24px sans-serif;display:flex;align-items:center;justify-content:center;height:100vh;background:#000;text-align:center;padding:20px">Спасибо за игру! Можете закрыть вкладку.</div>';
  window.close();
});

renderer.domElement.addEventListener('click', checkExit);

// ===== ПОЛНОЭКРАН + ГОРИЗОНТАЛЬНАЯ ОРИЕНТАЦИЯ =====
const fullBtn = document.getElementById('fullscreenBtn');

async function enterFullscreenLandscape() {
  try {
    if (!document.fullscreenElement) {
      await document.documentElement.requestFullscreen();
    }
    if (screen.orientation?.lock) {
      await screen.orientation.lock('landscape').catch(() => {});
    }
  } catch (e) { /* не поддерживается */ }
}

fullBtn.addEventListener('click', async () => {
  if (!document.fullscreenElement) {
    await enterFullscreenLandscape();
  } else {
    document.exitFullscreen?.();
  }
});

if ('ontouchstart' in window) {
  const reqFS = () => {
    enterFullscreenLandscape();
    document.removeEventListener('touchstart', reqFS);
  };
  document.addEventListener('touchstart', reqFS, { once: true });
}

// ===== ЦИКЛ =====
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right   = new THREE.Vector3( Math.cos(player.yaw), 0, -Math.sin(player.yaw));

  // Ввод с клавиатуры
  const move = new THREE.Vector3();
  if (keys['KeyW']) move.add(forward);
  if (keys['KeyS']) move.sub(forward);
  if (keys['KeyD']) move.add(right);
  if (keys['KeyA']) move.sub(right);

  // Ввод с джойстика (Y вверх = -1, значит вперёд = -joyVec.y)
  if (joyVec.x !== 0 || joyVec.y !== 0) {
    move.addScaledVector(right,  joyVec.x);
    move.addScaledVector(forward, -joyVec.y);
  }

  if (move.lengthSq() > 0) move.normalize().multiplyScalar(SPEED);

  player.vel.x = move.x;
  player.vel.z = move.z;

  if ((keys['Space'] || mobileKeys.jump) && player.onGround) {
    player.vel.y = JUMP;
    player.onGround = false;
  }

  player.vel.y -= GRAVITY * dt;
  player.pos.addScaledVector(player.vel, dt);

  if (player.pos.y < player.eye) {
    player.pos.y = player.eye;
    player.vel.y = 0;
    player.onGround = true;
  }

  const lim = ROOM/2 - player.radius;
  player.pos.x = Math.max(-lim, Math.min(lim, player.pos.x));
  player.pos.z = Math.max(-lim, Math.min(lim, player.pos.z));
  player.pos.y = Math.min(WALL_H - player.radius, player.pos.y);

  camera.position.copy(player.pos);
  camera.rotation.order = 'YXZ';
  camera.rotation.y = player.yaw;
  camera.rotation.x = player.pitch;

  // Свет следует за игроком
  playerLight.position.copy(player.pos);
  const t = performance.now() * 0.001;
  const hue = (Math.sin(t * 0.3) * 0.5 + 0.5) * 0.15 + 0.5;
  const color = new THREE.Color().setHSL(hue, 0.8, 0.6);
  playerLight.color.copy(color);
  lightOrb.material.color.copy(color);
  lightOrb.position.copy(player.pos);
  lightOrb.position.y -= 0.3;

  renderer.render(scene, camera);
}
animate();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
