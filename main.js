import * as THREE from 'three';

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x87ceeb);

const camera = new THREE.PerspectiveCamera(75, innerWidth/innerHeight, 0.1, 1000);
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(innerWidth, innerHeight);
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// Свет
scene.add(new THREE.AmbientLight(0xffffff, 0.7));
const dir = new THREE.DirectionalLight(0xffffff, 0.8);
dir.position.set(5, 10, 5);
scene.add(dir);

// Комната 20x20, высота 4
const ROOM = 20, WALL_H = 4;
const floor = new THREE.Mesh(
  new THREE.PlaneGeometry(ROOM, ROOM),
  new THREE.MeshStandardMaterial({ color: 0x999999 })
);
floor.rotation.x = -Math.PI / 2;
scene.add(floor);

const ceiling = new THREE.Mesh(
  new THREE.PlaneGeometry(ROOM, ROOM),
  new THREE.MeshStandardMaterial({ color: 0xdddddd, side: THREE.DoubleSide })
);
ceiling.rotation.x = Math.PI / 2;
ceiling.position.y = WALL_H;
scene.add(ceiling);

const wallMat = new THREE.MeshStandardMaterial({ color: 0x778899, side: THREE.DoubleSide });
function makeWall(w, h, pos, rotY) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), wallMat);
  m.position.copy(pos);
  m.rotation.y = rotY;
  scene.add(m);
  return m;
}
makeWall(ROOM, WALL_H, new THREE.Vector3(0, WALL_H/2, -ROOM/2), 0);
makeWall(ROOM, WALL_H, new THREE.Vector3(0, WALL_H/2,  ROOM/2), Math.PI);
makeWall(ROOM, WALL_H, new THREE.Vector3(-ROOM/2, WALL_H/2, 0), Math.PI/2);
makeWall(ROOM, WALL_H, new THREE.Vector3( ROOM/2, WALL_H/2, 0), -Math.PI/2);

// Кнопка «выхода» на дальней стене
const exitButton = new THREE.Mesh(
  new THREE.BoxGeometry(1.2, 1.2, 0.1),
  new THREE.MeshStandardMaterial({ color: 0xff3333, emissive: 0x440000 })
);
exitButton.position.set(0, 1.6, -ROOM/2 + 0.06);
scene.add(exitButton);

// Игрок
const player = {
  pos: new THREE.Vector3(0, 1.7, 5),
  vel: new THREE.Vector3(),
  yaw: 0, pitch: 0,
  onGround: true,
  radius: 0.4,
  eye: 1.7
};
const GRAVITY = 25, JUMP = 8, SPEED = 5;

// Управление мышью (зажать и вести)
let dragging = false;
renderer.domElement.addEventListener('mousedown', () => dragging = true);
addEventListener('mouseup', () => dragging = false);
addEventListener('mousemove', e => {
  if (!dragging) return;
  player.yaw   -= e.movementX * 0.002;
  player.pitch -= e.movementY * 0.002;
  player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch));
});

// Сенсорный обзор (любая половина экрана)
let touchLook = null;
renderer.domElement.addEventListener('touchstart', e => {
  for (const t of e.changedTouches) {
    if (!touchLook) {
      touchLook = { id: t.identifier, x: t.clientX, y: t.clientY };
    }
  }
}, { passive: true });
renderer.domElement.addEventListener('touchmove', e => {
  for (const t of e.changedTouches) {
    if (touchLook && t.identifier === touchLook.id) {
      player.yaw   -= (t.clientX - touchLook.x) * 0.005;
      player.pitch -= (t.clientY - touchLook.y) * 0.005;
      player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch));
      touchLook.x = t.clientX; touchLook.y = t.clientY;
    }
  }
}, { passive: true });
renderer.domElement.addEventListener('touchend', e => {
  for (const t of e.changedTouches)
    if (touchLook && t.identifier === touchLook.id) touchLook = null;
}, { passive: true });

// Кнопки на экране для телефона
const mobileKeys = { forward: false, back: false, left: false, right: false, jump: false };
function makeMobileBtn(label, key, bottom, right) {
  const b = document.createElement('button');
  b.textContent = label;
  Object.assign(b.style, {
    position: 'fixed', bottom, right, width: '60px', height: '60px',
    borderRadius: '50%', background: 'rgba(255,255,255,0.25)',
    border: '2px solid rgba(255,255,255,0.6)', color: '#fff',
    fontSize: '20px', pointerEvents: 'auto', zIndex: 10, touchAction: 'none'
  });
  b.addEventListener('touchstart', e => { e.preventDefault(); mobileKeys[key] = true; });
  b.addEventListener('touchend',   e => { e.preventDefault(); mobileKeys[key] = false; });
  document.body.appendChild(b);
  return b;
}
if ('ontouchstart' in window) {
  makeMobileBtn('▲', 'forward', '90px', '20px');
  makeMobileBtn('▼', 'back',    '20px', '20px');
  makeMobileBtn('◀', 'left',    '20px', '90px');
  makeMobileBtn('▶', 'right',   '20px', '160px');
  makeMobileBtn('⤒', 'jump',    '90px', '90px');
}

// Клавиатура
const keys = {};
addEventListener('keydown', e => keys[e.code] = true);
addEventListener('keyup',   e => keys[e.code] = false);

// Клик по кнопке-выходу в 3D
const raycaster = new THREE.Raycaster();
const center = new THREE.Vector2(0, 0);
let exitTaps = 0;

function checkExit() {
  raycaster.setFromCamera(center, camera);
  const hits = raycaster.intersectObject(exitButton);
  if (hits.length > 0 && hits[0].distance < 4) {
    exitTaps++;
    exitButton.material.emissive.setHex(0xff0000);
    setTimeout(() => exitButton.material.emissive.setHex(0x440000), 150);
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

// Клик/тап по 3D-кнопке
renderer.domElement.addEventListener('click', checkExit);
renderer.domElement.addEventListener('touchend', e => {
  if (e.changedTouches.length === 1 && !touchLook) checkExit();
});

// Полноэкранный режим
const fullBtn = document.getElementById('fullscreenBtn');
fullBtn.addEventListener('click', () => {
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().then(() => {
      screen.orientation?.lock?.('landscape').catch(() => {});
    }).catch(() => {});
  } else {
    document.exitFullscreen?.();
  }
});

// Однократный запрос полноэкрана при первом касании
let fsRequested = false;
const requestFS = () => {
  if (fsRequested) return;
  fsRequested = true;
  if (!document.fullscreenElement) {
    document.documentElement.requestFullscreen?.().catch(() => {});
    screen.orientation?.lock?.('landscape').catch(() => {});
  }
};
document.addEventListener('touchstart', requestFS, { once: true });

// Основной цикл
const clock = new THREE.Clock();

function animate() {
  requestAnimationFrame(animate);
  const dt = Math.min(clock.getDelta(), 0.05);

  const forward = new THREE.Vector3(-Math.sin(player.yaw), 0, -Math.cos(player.yaw));
  const right   = new THREE.Vector3( Math.cos(player.yaw), 0, -Math.sin(player.yaw));

  const move = new THREE.Vector3();
  if (keys['KeyW'] || mobileKeys.forward) move.add(forward);
  if (keys['KeyS'] || mobileKeys.back)    move.sub(forward);
  if (keys['KeyD'] || mobileKeys.right)   move.add(right);
  if (keys['KeyA'] || mobileKeys.left)    move.sub(right);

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

  renderer.render(scene, camera);
}
animate();

addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
