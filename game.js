import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

/* =====================================
   YELLOW NIGHTMARE — CONFIGURATION
===================================== */

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x17150d);
scene.fog = new THREE.FogExp2(0x77704b, 0.035);

const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  150
);

camera.position.set(0, 1.7, 5);

const renderer = new THREE.WebGLRenderer({
  antialias: true
});

renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.1;

document.getElementById("game").prepend(renderer.domElement);

/* =====================================
   VARIABLES
===================================== */

let currentLevel = 0;
let gameStarted = false;
let gameOver = false;
let victory = false;

let yaw = 0;
let pitch = 0;

let moveForward = false;
let moveBackward = false;
let moveLeft = false;
let moveRight = false;
let running = false;

let velocityY = 0;
let canJump = true;

let monster;
let monsterSpeed = 1.35;
let monsterActive = false;

const clock = new THREE.Clock();
const colliders = [];
const worldObjects = [];
const keys = {};

const messageElement = document.getElementById("message");
const levelElement = document.getElementById("level");
const statusElement = document.getElementById("status");
const startMenu = document.getElementById("start");

/* =====================================
   TEXTURE GENERATOR
===================================== */

function makeTexture(type, baseColor, options = {}) {
  const size = options.size || 512;
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");

  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  if (type === "wallpaper") {
    // Papier peint jaune légèrement usé
    for (let i = 0; i < 9000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const alpha = Math.random() * 0.13;

      ctx.fillStyle = Math.random() > 0.5
        ? `rgba(255,245,170,${alpha})`
        : `rgba(75,55,15,${alpha})`;

      ctx.fillRect(x, y, 1 + Math.random() * 3, 1 + Math.random() * 3);
    }

    // Légères bandes verticales du papier peint
    for (let x = 0; x < size; x += 64) {
      ctx.fillStyle = "rgba(90,65,20,0.07)";
      ctx.fillRect(x, 0, 3, size);
    }

    // Traces et taches
    for (let i = 0; i < 45; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const radius = 5 + Math.random() * 35;

      const gradient = ctx.createRadialGradient(
        x, y, 1, x, y, radius
      );

      gradient.addColorStop(0, "rgba(95,65,20,0.15)");
      gradient.addColorStop(1, "rgba(95,65,20,0)");

      ctx.fillStyle = gradient;
      ctx.fillRect(x - radius, y - radius, radius * 2, radius * 2);
    }

    // Fines rayures
    for (let i = 0; i < 28; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;

      ctx.strokeStyle = "rgba(70,50,15,0.12)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.random() * 12, y + 15 + Math.random() * 35);
      ctx.stroke();
    }
  }

  if (type === "carpet") {
    // Moquette beige
    for (let i = 0; i < 30000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;

      ctx.fillStyle = Math.random() > 0.5
        ? "rgba(255,255,220,0.10)"
        : "rgba(40,30,10,0.10)";

      ctx.fillRect(x, y, 1, 2 + Math.random() * 3);
    }

    // Motifs de moquette
    for (let y = 0; y < size; y += 16) {
      ctx.fillStyle = "rgba(100,75,35,0.035)";
      ctx.fillRect(0, y, size, 1);
    }

    // Taches
    for (let i = 0; i < 30; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;
      const radius = 5 + Math.random() * 30;

      ctx.fillStyle = `rgba(80,60,30,${Math.random() * 0.09})`;
      ctx.beginPath();
      ctx.ellipse(x, y, radius, radius * 0.5, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  if (type === "concrete") {
    // Béton du parking
    for (let i = 0; i < 18000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;

      const shade = Math.random() > 0.5 ? 255 : 0;
      const alpha = Math.random() * 0.13;

      ctx.fillStyle = `rgba(${shade},${shade},${shade},${alpha})`;
      ctx.fillRect(x, y, 1 + Math.random() * 4, 1 + Math.random() * 3);
    }

    // Marques et fissures décoratives
    for (let i = 0; i < 45; i++) {
      let x = Math.random() * size;
      let y = Math.random() * size;

      ctx.strokeStyle = "rgba(20,20,20,0.18)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(x, y);

      for (let j = 0; j < 5; j++) {
        x += Math.random() * 18 - 9;
        y += Math.random() * 18;
        ctx.lineTo(x, y);
      }

      ctx.stroke();
    }
  }

  if (type === "ceiling") {
    // Plafond légèrement jauni
    for (let i = 0; i < 7000; i++) {
      const x = Math.random() * size;
      const y = Math.random() * size;

      ctx.fillStyle = Math.random() > 0.5
        ? "rgba(255,255,255,0.08)"
        : "rgba(70,55,20,0.07)";

      ctx.fillRect(x, y, 2, 2);
    }
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  return texture;
}

/* =====================================
   MATERIALS
===================================== */

const wallpaperTexture = makeTexture("wallpaper", "#c8b45b");
wallpaperTexture.repeat.set(2, 1);

const carpetTexture = makeTexture("carpet", "#8d825e");
carpetTexture.repeat.set(5, 5);

const concreteTexture = makeTexture("concrete", "#55534e");
concreteTexture.repeat.set(4, 4);

const ceilingTexture = makeTexture("ceiling", "#a99c69");
ceilingTexture.repeat.set(3, 3);

const wallMaterial = new THREE.MeshStandardMaterial({
  map: wallpaperTexture,
  roughness: 0.95
});

const carpetMaterial = new THREE.MeshStandardMaterial({
  map: carpetTexture,
  roughness: 1
});

const concreteMaterial = new THREE.MeshStandardMaterial({
  map: concreteTexture,
  roughness: 1
});

const ceilingMaterial = new THREE.MeshStandardMaterial({
  map: ceilingTexture,
  roughness: 0.95
});

/* =====================================
   LIGHTING
===================================== */

scene.add(new THREE.AmbientLight(0xffffff, 0.45));

const mainLight = new THREE.PointLight(0xffe6a1, 1.8, 35);
mainLight.position.set(0, 3.5, 0);
mainLight.castShadow = true;
scene.add(mainLight);

/* =====================================
   WORLD HELPERS
===================================== */

function addObject(object) {
  scene.add(object);
  worldObjects.push(object);
  return object;
}

function clearWorld() {
  for (const object of worldObjects) {
    scene.remove(object);
  }

  worldObjects.length = 0;
  colliders.length = 0;

  if (monster) {
    scene.remove(monster);
    monster = null;
  }

  monsterActive = false;
}

function createBox(
  x, y, z,
  width, height, depth,
  material,
  solid = false
) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const mesh = new THREE.Mesh(geometry, material);

  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;

  addObject(mesh);

  if (solid) {
    colliders.push({
      minX: x - width / 2,
      maxX: x + width / 2,
      minZ: z - depth / 2,
      maxZ: z + depth / 2
    });
  }

  return mesh;
}

function createFloor(material, size = 40) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    material
  );

  floor.rotation.x = -Math.PI / 2;
  floor.position.y = 0;
  floor.receiveShadow = true;

  addObject(floor);
}

function createCeiling(material, size = 40) {
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    material
  );

  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 4;
  addObject(ceiling);
}

function createWall(x, z, width, height = 4, depth = 0.35) {
  return createBox(
    x, height / 2, z,
    width, height, depth,
    wallMaterial,
    true
  );
}

/* =====================================
   FLUORESCENT LIGHTS
===================================== */

function createFluorescent(x, z, color = 0xfff1b8) {
  const lampMaterial = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    emissive: color,
    emissiveIntensity: 2
  });

  const lamp = createBox(
    x, 3.94, z,
    2.2, 0.06, 0.45,
    lampMaterial
  );

  const light = new THREE.PointLight(color, 1.5, 13);
  light.position.set(x, 3.5, z);
  addObject(light);

  // Légère variation d'intensité
  light.userData.baseIntensity = 1.5;
  light.userData.flicker = Math.random() * 10;

  return light;
}

/* =====================================
   BACKROOMS
===================================== */

function createBackrooms() {
  clearWorld();

  currentLevel = 0;
  scene.background = new THREE.Color(0x8e813d);
  scene.fog = new THREE.FogExp2(0xaaa05f, 0.035);

  createFloor(carpetMaterial, 40);
  createCeiling(ceilingMaterial, 40);

  // Couloirs et murs extérieurs
  createWall(0, -16, 11);
  createWall(-14, -16, 12);
  createWall(14, -16, 12);

  createWall(0, 16, 28);
  createWall(-14, 0, 0.35);
  createWall(14, 0, 0.35);

  // Murs intérieurs pour former un labyrinthe
  createWall(-7, -9, 0.35, 4, 9);
  createWall(5, -8, 0.35, 4, 10);
  createWall(-3, 0, 9, 4, 0.35);
  createWall(9, 4, 0.35, 4, 8);
  createWall(-9, 7, 7, 4, 0.35);
  createWall(1, 10, 8, 4, 0.35);

  // Éclairage
  createFluorescent(-5, -5);
  createFluorescent(7, -5);
  createFluorescent(-5, 7);
  createFluorescent(7, 11);
  createFluorescent(0, -13);

  createExit(0, -15.5);

  createMonster();

  camera.position.set(0, 1.7, 5);
  yaw = 0;
  pitch = 0;

  levelElement.textContent = "ZONE : BACKROOMS";
  statusElement.textContent = "OBJECTIF : TROUVER LA SORTIE";
}

/* =====================================
   PARKING
===================================== */

function createParking() {
  clearWorld();

  currentLevel = 1;
  scene.background = new THREE.Color(0x24272b);
  scene.fog = new THREE.FogExp2(0x45484b, 0.025);

  const parkingFloor = concreteMaterial;

  createFloor(parkingFloor, 50);
  createCeiling(concreteMaterial, 50);

  // Murs du parking
  createBox(0, 2, -22, 44, 4, 0.5, concreteMaterial, true);
  createBox(0, 2, 22, 44, 4, 0.5, concreteMaterial, true);
  createBox(-22, 2, 0, 0.5, 4, 44, concreteMaterial, true);
  createBox(22, 2, 0, 0.5, 4, 44, concreteMaterial, true);

  // Poteaux en béton
  for (let x = -16; x <= 16; x += 8) {
    for (let z = -14; z <= 14; z += 8) {
      createBox(
        x, 2, z,
        0.7, 4, 0.7,
        concreteMaterial,
        true
      );
    }
  }

  // Bandes jaunes au sol
  const lineMaterial = new THREE.MeshStandardMaterial({
    color: 0xe4c13b,
    roughness: 0.8
  });

  for (let x = -16; x <= 16; x += 4) {
    createBox(
      x, 0.025, 0,
      0.09, 0.025, 5,
      lineMaterial
    );
  }

  // Places de parking
  for (let z = -12; z <= 12; z += 8) {
    for (let x = -12; x <= 12; x += 8) {
      createBox(
        x + 2, 0.03, z,
        0.08, 0.03, 5,
        lineMaterial
      );
    }
  }

  // Lampes blanches
  for (let x = -15; x <= 15; x += 10) {
    for (let z = -15; z <= 15; z += 10) {
      const light = new THREE.PointLight(0xdce9ff, 1.8, 15);
      light.position.set(x, 3.5, z);
      addObject(light);

      const lamp = new THREE.Mesh(
        new THREE.BoxGeometry(2, 0.07, 0.5),
        new THREE.MeshStandardMaterial({
          color: 0xffffff,
          emissive: 0xdce9ff,
          emissiveIntensity: 2
        })
      );

      lamp.position.set(x, 3.95, z);
      addObject(lamp);
    }
  }

  createCars();
  createExit(0, -21.5);

  camera.position.set(0, 1.7, 16);
  yaw = Math.PI;

  levelElement.textContent = "ZONE : PARKING SOUTERRAIN";
  statusElement.textContent = "OBJECTIF : TROUVER LA SORTIE";
}

/* =====================================
   CARS
===================================== */

function createCars() {
  const carColors = [
    0x343b46,
    0x77716b,
    0x282c30,
    0x66523e
  ];

  const positions = [
    [-12, -9],
    [5, -9],
    [-5, 8],
    [13, 9]
  ];

  positions.forEach((position, index) => {
    const group = new THREE.Group();

    const color = carColors[index];

    const body = new THREE.Mesh(
      new THREE.BoxGeometry(3.2, 0.8, 5.2),
      new THREE.MeshStandardMaterial({
        color,
        metalness: 0.45,
        roughness: 0.5
      })
    );

    body.position.y = 0.8;
    body.castShadow = true;
    body.receiveShadow = true;
    group.add(body);

    const cabin = new THREE.Mesh(
      new THREE.BoxGeometry(2.4, 0.75, 2.6),
      new THREE.MeshStandardMaterial({
        color: 0x202c36,
        metalness: 0.25,
        roughness: 0.35
      })
    );

    cabin.position.set(0, 1.5, -0.15);
    group.add(cabin);

    const tireMaterial = new THREE.MeshStandardMaterial({
      color: 0x111111,
      roughness: 1
    });

    for (const x of [-1.65, 1.65]) {
      for (const z of [-1.7, 1.7]) {
        const tire = new THREE.Mesh(
          new THREE.CylinderGeometry(0.42, 0.42, 0.22, 16),
          tireMaterial
        );

        tire.rotation.z = Math.PI / 2;
        tire.position.set(x, 0.42, z);
        group.add(tire);
      }
    }

    group.position.set(position[0], 0, position[1]);
    group.rotation.y = Math.PI / 2;

    addObject(group);

    colliders.push({
      minX: position[0] - 2,
      maxX: position[0] + 2,
      minZ: position[1] - 3,
      maxZ: position[1] + 3
    });
  });
}

/* =====================================
   EXIT DOOR
===================================== */

function createExit(x, z) {
  const frameMaterial = new THREE.MeshStandardMaterial({
    color: 0x29251b,
    roughness: 0.9
  });

  const doorMaterial = new THREE.MeshStandardMaterial({
    color: 0x66542d,
    roughness: 0.8,
    metalness: 0.1
  });

  createBox(x - 1.7, 1.7, z, 0.25, 3.4, 0.3, frameMaterial);
  createBox(x + 1.7, 1.7, z, 0.25, 3.4, 0.3, frameMaterial);
  createBox(x, 3.35, z, 3.6, 0.2, 0.3, frameMaterial);

  const door = createBox(
    x, 1.6, z - 0.05,
    3.1, 3.1, 0.2,
    doorMaterial
  );

  door.userData.isExit = true;

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.4, 0.08),
    new THREE.MeshStandardMaterial({
      color: 0x176c39,
      emissive: 0x0b401c,
      emissiveIntensity: 1.5
    })
  );

  sign.position.set(x, 3.65, z - 0.25);
  addObject(sign);
}

/* =====================================
   MONSTER
===================================== */

function createMonster() {
  monster = new THREE.Group();

  const darkMaterial = new THREE.MeshStandardMaterial({
    color: 0x11100f,
    roughness: 0.95
  });

  const body = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, 1.8, 0.6),
    darkMaterial
  );

  body.position.y = 1.3;
  monster.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.42, 16, 16),
    darkMaterial
  );

  head.position.y = 2.5;
  monster.add(head);

  const eyeMaterial = new THREE.MeshBasicMaterial({
    color: 0xff1717
  });

  for (const x of [-0.16, 0.16]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      eyeMaterial
    );

    eye.position.set(x, 2.55, -0.37);
    monster.add(eye);
  }

  for (const x of [-0.55, 0.55]) {
    const arm = new THREE.Mesh(
      new THREE.BoxGeometry(0.22, 1.4, 0.22),
      darkMaterial
    );

    arm.position.set(x, 1.25, 0);
    monster.add(arm);
  }

  monster.position.set(8, 0, -8);
  scene.add(monster);

  monsterActive = true;
}

/* =====================================
   PLAYER COLLISIONS
===================================== */

function isBlocked(x, z) {
  const radius = 0.35;

  for (const wall of colliders) {
    if (
      x + radius > wall.minX &&
      x - radius < wall.maxX &&
      z + radius > wall.minZ &&
      z - radius < wall.maxZ
    ) {
      return true;
    }
  }

  return false;
}

/* =====================================
   PLAYER MOVEMENT
===================================== */

function updateMovement(delta) {
  if (!gameStarted || gameOver || victory) return;

  const speed = running ? 6.5 : 3.6;

  const direction = new THREE.Vector3();

  if (moveForward) direction.z -= 1;
  if (moveBackward) direction.z += 1;
  if (moveLeft) direction.x -= 1;
  if (moveRight) direction.x += 1;

  direction.normalize();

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

  movement.addScaledVector(forward, -direction.z);
  movement.addScaledVector(right, direction.x);
  movement.normalize();

  const nextX = camera.position.x + movement.x * speed * delta;
  const nextZ = camera.position.z + movement.z * speed * delta;

  if (!isBlocked(nextX, camera.position.z)) {
    camera.position.x = nextX;
  }

  if (!isBlocked(camera.position.x, nextZ)) {
    camera.position.z = nextZ;
  }

  // Gravité
  velocityY -= 15 * delta;
  camera.position.y += velocityY * delta;

  if (camera.position.y < 1.7) {
    camera.position.y = 1.7;
    velocityY = 0;
    canJump = true;
  }

  camera.rotation.order = "YXZ";
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
}

/* =====================================
   MONSTER MOVEMENT
===================================== */

function updateMonster(delta) {
  if (!monster || !monsterActive || currentLevel !== 0) return;
  if (gameOver || victory) return;

  const dx = camera.position.x - monster.position.x;
  const dz = camera.position.z - monster.position.z;

  const distance = Math.sqrt(dx * dx + dz * dz);

  if (distance > 0.1) {
    monster.position.x += (dx / distance) * monsterSpeed * delta;
    monster.position.z += (dz / distance) * monsterSpeed * delta;
  }

  monster.lookAt(camera.position.x, 0, camera.position.z);

  // Petite animation de déplacement
  monster.position.y = Math.abs(Math.sin(clock.elapsedTime * 5)) * 0.07;

  if (distance < 1.3) {
    endGame();
  }
}

/* =====================================
   EXIT INTERACTION
===================================== */

function interact() {
  if (!gameStarted || gameOver || victory) return;

  const exitZ = currentLevel === 0 ? -15.5 : -21.5;
  const distance = camera.position.distanceTo(
    new THREE.Vector3(0, 1.7, exitZ)
  );

  if (distance < 4) {
    if (currentLevel === 0) {
      createParking();
      messageElement.textContent = "TU AS TROUVÉ LE PARKING...";
      setTimeout(() => {
        messageElement.textContent = "";
      }, 2500);
    } else {
      winGame();
    }
  } else {
    messageElement.textContent = "APPROCHE-TOI DE LA SORTIE";
    setTimeout(() => {
      messageElement.textContent = "";
    }, 1500);
  }
}

/* =====================================
   GAME STATES
===================================== */

function endGame() {
  gameOver = true;
  gameStarted = false;

  document.exitPointerLock?.();

  messageElement.textContent = "LE MONSTRE T'A TROUVÉ...";
  statusElement.textContent = "PARTIE TERMINÉE";

  setTimeout(() => {
    startMenu.style.display = "flex";
    startMenu.querySelector("h1").innerHTML =
      "GAME<br><span>OVER</span>";

    document.querySelector(".description").textContent =
      "Tu t'es perdu dans les Backrooms. Réessaie de trouver la sortie.";

    document.getElementById("play-button").textContent =
      "RECOMMENCER";
  }, 800);
}

function winGame() {
  victory = true;
  gameStarted = false;

  document.exitPointerLock?.();

  startMenu.style.display = "flex";
  startMenu.querySelector("h1").innerHTML =
    "YOU<br><span>ESCAPED</span>";

  document.querySelector(".description").textContent =
    "Tu as réussi à trouver la sortie. Mais es-tu vraiment sorti ?";

  document.getElementById("play-button").textContent =
    "REJOUER";
}

function restartGame() {
  gameOver = false;
  victory = false;

  messageElement.textContent = "";

  startMenu.querySelector("h1").innerHTML =
    "YELLOW<br><span>NIGHTMARE</span>";

  document.querySelector(".description").textContent =
    "Tu es perdu dans un endroit qui ne devrait pas exister. Explore les couloirs, trouve la sortie et reste vigilant.";

  document.getElementById("play-button").textContent =
    "ENTRER DANS LE CAUCHEMAR";

  createBackrooms();
  startGame();
}

/* =====================================
   SOUND — AMBIANCE GÉNÉRÉE
===================================== */

let audioContext;
let musicStarted = false;

function startAmbientSound() {
  if (musicStarted) return;

  try {
    audioContext = new (
      window.AudioContext || window.webkitAudioContext
    )();

    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const filter = audioContext.createBiquadFilter();

    oscillator.type = "sawtooth";
    oscillator.frequency.value = 48;

    filter.type = "lowpass";
    filter.frequency.value = 120;

    gain.gain.value = 0.035;

    oscillator.connect(filter);
    filter.connect(gain);
    gain.connect(audioContext.destination);

    oscillator.start();

    const pulse = audioContext.createOscillator();
    const pulseGain = audioContext.createGain();

    pulse.type = "sine";
    pulse.frequency.value = 0.6;
    pulseGain.gain.value = 0.012;

    pulse.connect(pulseGain);
    pulseGain.connect(audioContext.destination);
    pulse.start();

    musicStarted = true;
  } catch (error) {
    console.warn("Audio indisponible :", error);
  }
}

/* =====================================
   START GAME
===================================== */

window.startGame = function () {
  if (gameOver || victory) {
    restartGame();
    return;
  }

  startAmbientSound();

  gameStarted = true;
  startMenu.style.display = "none";

  renderer.domElement.requestPointerLock?.();
};

/* =====================================
   KEYBOARD
===================================== */

document.addEventListener("keydown", (event) => {
  keys[event.code] = true;

  if (event.code === "KeyW" || event.code === "KeyZ") moveForward = true;
  if (event.code === "KeyS") moveBackward = true;
  if (event.code === "KeyA" || event.code === "KeyQ") moveLeft = true;
  if (event.code === "KeyD") moveRight = true;

  if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
    running = true;
  }

  if (event.code === "KeyE") interact();

  if (event.code === "Space" && canJump && gameStarted) {
    velocityY = 5;
    canJump = false;
  }
});

document.addEventListener("keyup", (event) => {
  keys[event.code] = false;

  if (event.code === "KeyW" || event.code === "KeyZ") moveForward = false;
  if (event.code === "KeyS") moveBackward = false;
  if (event.code === "KeyA" || event.code === "KeyQ") moveLeft = false;
  if (event.code === "KeyD") moveRight = false;

  if (event.code === "ShiftLeft" || event.code === "ShiftRight") {
    running = false;
  }
});

/* =====================================
   MOUSE LOOK
===================================== */

document.addEventListener("mousemove", (event) => {
  if (!gameStarted || document.pointerLockElement !== renderer.domElement) {
    return;
  }

  yaw -= event.movementX * 0.002;
  pitch -= event.movementY * 0.002;

  pitch = Math.max(-1.45, Math.min(1.45, pitch));
});

document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement !== renderer.domElement && gameStarted) {
    gameStarted = false;
    startMenu.style.display = "flex";
  }
});

/* =====================================
   LIGHT FLICKER
===================================== */

function updateLights() {
  for (const object of worldObjects) {
    if (object.isPointLight && object.userData.baseIntensity) {
      const flicker =
        Math.sin(clock.elapsedTime * 8 + object.userData.flicker) > 0.97
          ? 0.25
          : 1;

      object.intensity = object.userData.baseIntensity * flicker;
    }
  }
}

/* =====================================
   ANIMATION LOOP
===================================== */

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.05);

  updateMovement(delta);
  updateMonster(delta);
  updateLights();

  renderer.render(scene, camera);
}

/* =====================================
   WINDOW RESIZE
===================================== */

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);
});

/* =====================================
   INITIALIZATION
===================================== */

createBackrooms();
animate();
