
import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js';

// ==========================================
//          YELLOW NIGHTMARE
// ==========================================

// SCENE
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x17160d);
scene.fog = new THREE.Fog(0x17160d, 5, 38);

const camera = new THREE.PerspectiveCamera(
  75, window.innerWidth / window.innerHeight, 0.1, 1000
);

camera.position.set(0, 1.7, 12);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
document.body.appendChild(renderer.domElement);

// GROUPES
const world = new THREE.Group();
const monster = new THREE.Group();

scene.add(world);
scene.add(monster);

// VARIABLES
let level = 0;
let gameStarted = false;
let gameOver = false;
let victory = false;

let yaw = 0;
let pitch = 0;

let keys = {};
let colliders = [];

let exitDoor;
let monsterSpeed = 1.5;

const clock = new THREE.Clock();

const yellowWall = new THREE.MeshStandardMaterial({
  color: 0xd6c45b,
  roughness: 1
});

const yellowFloor = new THREE.MeshStandardMaterial({
  color: 0x77705a,
  roughness: 1
});

const concrete = new THREE.MeshStandardMaterial({
  color: 0x55575b,
  roughness: 1
});

const blackMaterial = new THREE.MeshStandardMaterial({
  color: 0x111111
});

// ==========================================
// MUSIQUE STRESSANTE
// ==========================================

let audioContext;
let musicStarted = false;
let musicMaster;
let drone1;
let drone2;
let highNote;

function startMusic() {

  if (musicStarted) {
    audioContext.resume();
    return;
  }

  audioContext = new (
    window.AudioContext || window.webkitAudioContext
  )();

  musicStarted = true;

  musicMaster = audioContext.createGain();
  musicMaster.gain.value = 0.045;
  musicMaster.connect(audioContext.destination);

  // BOURDONNEMENT GRAVE
  drone1 = audioContext.createOscillator();
  drone2 = audioContext.createOscillator();

  drone1.type = "sawtooth";
  drone2.type = "sine";

  drone1.frequency.value = 55;
  drone2.frequency.value = 58.27;

  const filter = audioContext.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = 180;

  const droneVolume = audioContext.createGain();
  droneVolume.gain.value = 0.5;

  drone1.connect(filter);
  drone2.connect(filter);
  filter.connect(droneVolume);
  droneVolume.connect(musicMaster);

  drone1.start();
  drone2.start();

  // PULSATIONS
  const pulse = audioContext.createOscillator();
  const pulseVolume = audioContext.createGain();

  pulse.type = "sine";
  pulse.frequency.value = 42;

  pulseVolume.gain.value = 0.012;

  const pulseLfo = audioContext.createOscillator();
  const pulseLfoGain = audioContext.createGain();

  pulseLfo.frequency.value = 1.2;
  pulseLfoGain.gain.value = 0.01;

  pulseLfo.connect(pulseLfoGain);
  pulseLfoGain.connect(pulseVolume.gain);

  pulse.connect(pulseVolume);
  pulseVolume.connect(musicMaster);

  pulse.start();
  pulseLfo.start();

  // NOTE AIGUË INQUIÉTANTE
  highNote = audioContext.createOscillator();
  const highVolume = audioContext.createGain();

  highNote.type = "sine";
  highNote.frequency.value = 220;
  highVolume.gain.value = 0.025;

  highNote.connect(highVolume);
  highVolume.connect(musicMaster);

  highNote.start();
}

// MUSIQUE DU PARKING
function setParkingMusic() {

  if (!musicStarted) return;

  drone1.frequency.setTargetAtTime(
    40, audioContext.currentTime, 2
  );

  drone2.frequency.setTargetAtTime(
    43, audioContext.currentTime, 2
  );

  highNote.frequency.setTargetAtTime(
    110, audioContext.currentTime, 2
  );
}

// ==========================================
// COLLISIONS
// ==========================================

function addCollider(x, z, w, d) {
  colliders.push({ x, z, w, d });
}

function createWall(x, y, z, w, h, d, material = yellowWall) {

  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, h, d),
    material
  );

  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  world.add(mesh);

  addCollider(x, z, w, d);

  return mesh;
}

// ==========================================
// SOL ET PLAFOND
// ==========================================

function createFloor(x, z, w, d, material = yellowFloor) {

  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.2, d),
    material
  );

  mesh.position.set(x, -0.1, z);
  mesh.receiveShadow = true;

  world.add(mesh);
}

function createCeiling(x, z, w, d, material = yellowWall) {

  const mesh = new THREE.Mesh(
    new THREE.BoxGeometry(w, 0.2, d),
    material
  );

  mesh.position.set(x, 4, z);
  world.add(mesh);
}

// ==========================================
// LUMIÈRES
// ==========================================

function createLight(x, z, intensity = 1.8) {

  const light = new THREE.PointLight(
    0xffe6a0,
    intensity,
    13
  );

  light.position.set(x, 3.5, z);
  world.add(light);

  const lamp = new THREE.Mesh(
    new THREE.BoxGeometry(1.5, 0.08, 0.4),
    new THREE.MeshBasicMaterial({ color: 0xffffcc })
  );

  lamp.position.set(x, 3.85, z);
  world.add(lamp);

}

// ==========================================
// PORTE DE SORTIE
// ==========================================

function createExit(x, z) {

  const frame = new THREE.Mesh(
    new THREE.BoxGeometry(3, 3.3, 0.35),
    new THREE.MeshStandardMaterial({ color: 0x292929 })
  );

  frame.position.set(x, 1.65, z);
  world.add(frame);

  exitDoor = new THREE.Mesh(
    new THREE.BoxGeometry(2.5, 3, 0.25),
    new THREE.MeshStandardMaterial({
      color: 0x16a34a,
      emissive: 0x073b14
    })
  );

  exitDoor.position.set(x, 1.5, z);
  world.add(exitDoor);

  const glow = new THREE.PointLight(0x00ff44, 2, 7);
  glow.position.set(x, 2, z - 1);
  world.add(glow);
}

// ==========================================
// MONSTRE
// ==========================================

function createMonster(x, z) {

  monster.clear();

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.38, 1.1, 4, 8),
    blackMaterial
  );

  body.position.y = 1.1;
  monster.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.4, 16, 16),
    blackMaterial
  );

  head.position.y = 2;
  monster.add(head);

  // YEUX ROUGES
  const eyeMaterial = new THREE.MeshBasicMaterial({
    color: 0xff0000
  });

  for (const xEye of [-0.16, 0.16]) {

    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.075, 12, 12),
      eyeMaterial
    );

    eye.position.set(xEye, 2.05, 0.35);
    monster.add(eye);
  }

  monster.position.set(x, 0, z);
}

// ==========================================
// NIVEAU 0 : BACKROOMS
// ==========================================

function createBackrooms() {

  scene.background = new THREE.Color(0x17160d);
  scene.fog = new THREE.Fog(0x17160d, 5, 38);

  createFloor(0, 0, 32, 32);
  createCeiling(0, 0, 32, 32);

  // MURS EXTÉRIEURS
  createWall(-8.5, 2, -16, 15, 4, 0.3);
  createWall(8.5, 2, -16, 15, 4, 0.3);

  createWall(-16, 2, 0, 0.3, 4, 32);
  createWall(16, 2, 0, 0.3, 4, 32);
  createWall(0, 2, 16, 32, 4, 0.3);

  // CLOISONS
  createWall(-8, 2, -7, 0.3, 4, 10);
  createWall(-4, 2, -11, 8, 4, 0.3);

  createWall(5, 2, -5, 0.3, 4, 12);
  createWall(10, 2, 2, 10, 4, 0.3);

  createWall(-9, 2, 5, 10, 4, 0.3);
  createWall(-12, 2, 9, 0.3, 4, 7);

  createWall(1, 2, 7, 0.3, 4, 8);

  // LUMIÈRES
  for (let x = -12; x <= 12; x += 6) {
    for (let z = -12; z <= 12; z += 8) {
      createLight(x, z, 1.6);
    }
  }

  createExit(0, -15.7);

  createMonster(-12, -12);

  monsterSpeed = 1.5;

  camera.position.set(0, 1.7, 12);
}

// ==========================================
// VOITURES
// ==========================================

function createCar(x, z, color) {

  const car = new THREE.Group();

  const carMaterial = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.5,
    roughness: 0.5
  });

  const base = new THREE.Mesh(
    new THREE.BoxGeometry(2.2, 0.7, 4),
    carMaterial
  );

  base.position.y = 0.65;
  car.add(base);

  const top = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.7, 2),
    new THREE.MeshStandardMaterial({ color: 0x252525 })
  );

  top.position.set(0, 1.3, -0.2);
  car.add(top);

  // ROUES
  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: 0x080808
  });

  for (const wx of [-1, 1]) {
    for (const wz of [-1.2, 1.2]) {

      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.35, 0.35, 0.2, 12),
        wheelMaterial
      );

      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.35, wz);
      car.add(wheel);
    }
  }

  car.position.set(x, 0, z);
  world.add(car);

  addCollider(x, z, 2.5, 4.3);
}

// ==========================================
// NIVEAU 1 : PARKING
// ==========================================

function createParking() {

  scene.background = new THREE.Color(0x08090c);
  scene.fog = new THREE.Fog(0x08090c, 8, 45);

  createFloor(0, 0, 44, 44, concrete);
  createCeiling(0, 0, 44, 44, concrete);

  // MURS
  createWall(-22, 2.5, 0, 0.5, 5, 44, concrete);
  createWall(22, 2.5, 0, 0.5, 5, 44, concrete);

  createWall(-11, 2.5, -22, 22, 5, 0.5, concrete);
  createWall(11, 2.5, -22, 22, 5, 0.5, concrete);

  createWall(0, 2.5, 22, 44, 5, 0.5, concrete);

  // PILIERS
  for (let x = -16; x <= 16; x += 8) {
    for (let z = -14; z <= 14; z += 14) {

      const pillar = new THREE.Mesh(
        new THREE.BoxGeometry(0.8, 5, 0.8),
        concrete
      );

      pillar.position.set(x, 2.5, z);
      world.add(pillar);

      addCollider(x, z, 0.9, 0.9);
    }
  }

  // VOITURES
  createCar(-6, -6, 0x333b55);
  createCar(4, -9, 0x663333);
  createCar(11, 3, 0x444444);
  createCar(-10, 9, 0x555522);
  createCar(5, 11, 0x222222);

  // LUMIÈRES
  for (let x = -16; x <= 16; x += 8) {
    createLight(x, 0, 2);
  }

  // SORTIE
  createExit(0, -21.7);

  // MONSTRE
  createMonster(12, -12);

  monsterSpeed = 2;

  camera.position.set(0, 1.7, 17);

  // MUSIQUE PLUS GRAVE
  setParkingMusic();
}

// ==========================================
// CHARGEMENT DES NIVEAUX
// ==========================================

function loadLevel(number) {

  world.clear();
  monster.clear();

  colliders = [];

  level = number;

  if (level === 0) {

    createBackrooms();

    document.getElementById('level').textContent =
      'Niveau 0 - Backrooms';

  } else if (level === 1) {

    createParking();

    document.getElementById('level').textContent =
      'Niveau 1 - Parking';
  }

  document.getElementById('status').textContent =
    'Trouve la sortie...';

  document.getElementById('message').textContent = '';
}

// ==========================================
// DÉMARRER LE JEU
// ==========================================

function startGame() {

  if (gameOver || victory) {
    restartGame();
    return;
  }

  startMusic();

  renderer.domElement.requestPointerLock();
}

window.startGame = startGame;

document.addEventListener('pointerlockchange', () => {

  gameStarted =
    document.pointerLockElement === renderer.domElement;

});

// ==========================================
// SOURIS
// ==========================================

document.addEventListener('mousemove', (event) => {

  if (!gameStarted) return;

  yaw -= event.movementX * 0.002;
  pitch -= event.movementY * 0.002;

  pitch = THREE.MathUtils.clamp(pitch, -1.3, 1.3);
});

// ==========================================
// CLAVIER
// ==========================================

document.addEventListener('keydown', (event) => {

  const key = event.key.toLowerCase();

  keys[key] = true;

  if (key === 'e' && !event.repeat) {
    checkExit();
  }

  if (key === 'r' && (gameOver || victory)) {
    restartGame();
  }
});

document.addEventListener('keyup', (event) => {
  keys[event.key.toLowerCase()] = false;
});

// ==========================================
// COLLISIONS
// ==========================================

function canMove(x, z) {

  const radius = 0.35;

  for (const c of colliders) {

    if (
      Math.abs(x - c.x) < c.w / 2 + radius &&
      Math.abs(z - c.z) < c.d / 2 + radius
    ) {
      return false;
    }
  }

  return true;
}

// ==========================================
// SORTIES
// ==========================================

function checkExit() {

  if (!exitDoor || !gameStarted) return;

  const distance = camera.position.distanceTo(
    exitDoor.position
  );

  if (distance < 3.5) {

    if (level === 0) {

      document.getElementById('message').textContent =
        'NOUVEAU NIVEAU...';

      loadLevel(1);

    } else {

      victory = true;
      gameStarted = false;

      document.exitPointerLock();

      document.getElementById('message').innerHTML =
        'TU AS SURVÉCU !<br>YELLOW NIGHTMARE';

      document.getElementById('status').textContent =
        'VICTOIRE ! Appuie sur R pour recommencer';
    }

  } else {

    document.getElementById('message').textContent =
      'RAPPROCHE-TOI DE LA PORTE';

    setTimeout(() => {

      if (!gameOver && !victory) {
        document.getElementById('message').textContent = '';
      }

    }, 1200);
  }
}

// ==========================================
// DÉPLACEMENT DU JOUEUR
// ==========================================

function movePlayer(dt) {

  const speed = 5 * dt;

  const forward = new THREE.Vector3(
    -Math.sin(yaw),
    0,
    -Math.cos(yaw)
  );

  const right = new THREE.Vector3(
    Math.cos(yaw),
    0,
    -Math.sin(yaw)
  );

  const movement = new THREE.Vector3();

  if (keys['z'] || keys['w']) movement.add(forward);
  if (keys['s']) movement.sub(forward);
  if (keys['d']) movement.add(right);
  if (keys['q'] || keys['a']) movement.sub(right);

  if (movement.lengthSq() > 0) {

    movement.normalize().multiplyScalar(speed);

    const newX = camera.position.x + movement.x;

    if (canMove(newX, camera.position.z)) {
      camera.position.x = newX;
    }

    const newZ = camera.position.z + movement.z;

    if (canMove(camera.position.x, newZ)) {
      camera.position.z = newZ;
    }
  }

  camera.position.y = 1.7;

  camera.rotation.order = 'YXZ';
  camera.rotation.set(pitch, yaw, 0);
}

// ==========================================
// IA DU MONSTRE
// ==========================================

function updateMonster(dt) {

  const direction = new THREE.Vector3(
    camera.position.x - monster.position.x,
    0,
    camera.position.z - monster.position.z
  );

  const distance = direction.length();

  if (distance > 0.1) {

    direction.normalize();

    monster.position.addScaledVector(
      direction,
      monsterSpeed * dt
    );

    monster.rotation.y = Math.atan2(
      direction.x,
      direction.z
    );
  }

  // PETIT MOUVEMENT DU MONSTRE
  monster.position.y =
    Math.sin(performance.now() * 0.005) * 0.08;

  // DÉFAITE
  if (distance < 1.25) {

    gameOver = true;
    gameStarted = false;

    document.exitPointerLock();

    document.getElementById('message').innerHTML =
      'GAME OVER<br>LE MONSTRE T’A ATTRAPÉ';

    document.getElementById('status').textContent =
      'Appuie sur R pour recommencer';
  }
}

// ==========================================
// RECOMMENCER
// ==========================================

function restartGame() {

  gameOver = false;
  victory = false;
  gameStarted = false;

  yaw = 0;
  pitch = 0;
  keys = {};

  loadLevel(0);

  document.getElementById('start').style.display = 'none';

  startGame();
}

// ==========================================
// ANIMATION
// ==========================================

function animate() {

  requestAnimationFrame(animate);

  const dt = Math.min(clock.getDelta(), 0.05);

  if (gameStarted && !gameOver && !victory) {

    movePlayer(dt);
    updateMonster(dt);
  }

  renderer.render(scene, camera);
}

// ==========================================
// REDIMENSIONNEMENT
// ==========================================

window.addEventListener('resize', () => {

  camera.aspect =
    window.innerWidth / window.innerHeight;

  camera.updateProjectionMatrix();

  renderer.setSize(
    window.innerWidth,
    window.innerHeight
  );
});

// ==========================================
// LANCEMENT
// ==========================================

loadLevel(0);
animate();
