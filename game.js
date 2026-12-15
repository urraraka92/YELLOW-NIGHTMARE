
import * as THREE from "https://cdn.jsdelivr.net/npm/three@0.160.0/build/three.module.js";

// --------------------------------------------------
// CONFIGURATION
// --------------------------------------------------

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x17160d);
scene.fog = new THREE.FogExp2(0x17160d, 0.025);

const camera = new THREE.PerspectiveCamera(
  75,
  window.innerWidth / window.innerHeight,
  0.1,
  180
);

camera.position.set(0, 1.7, 5);

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
document.body.appendChild(renderer.domElement);

// --------------------------------------------------
// VARIABLES
// --------------------------------------------------

const clock = new THREE.Clock();
const colliders = [];
const world = new THREE.Group();
const monster = new THREE.Group();

scene.add(world);
scene.add(monster);

let yaw = 0;
let pitch = 0;
let level = 0;
let playing = false;
let gameEnded = false;
let messageTimer = null;

const keys = {};
const player = {
  x: 0,
  z: 5,
  height: 1.7,
  speed: 4.2,
  radius: 0.35
};

const levelText = document.getElementById("level");
const statusText = document.getElementById("status");
const messageElement = document.getElementById("message");
const startScreen = document.getElementById("start");

// --------------------------------------------------
// TEXTURES PROCÉDURALES
// --------------------------------------------------

function makeTexture(type, size = 512) {
  const canvas = document.createElement("canvas");
  canvas.width = size;
  canvas.height = size;

  const ctx = canvas.getContext("2d");
  const random = (min, max) => min + Math.random() * (max - min);

  if (type === "wall") {
    ctx.fillStyle = "#b9a64e";
    ctx.fillRect(0, 0, size, size);

    // Variations de couleur du papier peint
    for (let i = 0; i < 16000; i++) {
      const shade = Math.random() > 0.5 ? 255 : 25;
      const alpha = random(0.015, 0.12);
      ctx.fillStyle = `rgba(${shade},${shade},${shade * 0.5},${alpha})`;
      ctx.fillRect(random(0, size), random(0, size), random(1, 5), random(1, 5));
    }

    // Marques verticales
    for (let i = 0; i < 18; i++) {
      const x = random(0, size);
      ctx.strokeStyle = `rgba(70,55,20,${random(0.04, 0.16)})`;
      ctx.lineWidth = random(1, 5);
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x + random(-8, 8), size);
      ctx.stroke();
    }

    // Taches et auréoles
    for (let i = 0; i < 70; i++) {
      const x = random(0, size);
      const y = random(0, size);
      const r = random(5, 35);

      const gradient = ctx.createRadialGradient(x, y, 1, x, y, r);
      gradient.addColorStop(0, "rgba(75,52,16,0.22)");
      gradient.addColorStop(1, "rgba(75,52,16,0)");

      ctx.fillStyle = gradient;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  if (type === "carpet") {
    ctx.fillStyle = "#756b45";
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 42000; i++) {
      const v = Math.floor(random(35, 155));
      ctx.fillStyle = `rgba(${v},${v * 0.88},${v * 0.57},${random(0.08, 0.3)})`;
      ctx.fillRect(random(0, size), random(0, size), 2, 2);
    }

    for (let i = 0; i < 25; i++) {
      const x = random(0, size);
      const y = random(0, size);
      const r = random(8, 40);

      const gradient = ctx.createRadialGradient(x, y, 2, x, y, r);
      gradient.addColorStop(0, "rgba(30,25,12,0.3)");
      gradient.addColorStop(1, "rgba(30,25,12,0)");

      ctx.fillStyle = gradient;
      ctx.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }

  if (type === "concrete") {
    ctx.fillStyle = "#55534d";
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 20000; i++) {
      const v = Math.floor(random(45, 180));
      ctx.fillStyle = `rgba(${v},${v},${v},${random(0.03, 0.17)})`;
      ctx.fillRect(random(0, size), random(0, size), random(1, 4), random(1, 4));
    }

    // Fissures
    for (let i = 0; i < 24; i++) {
      let x = random(0, size);
      let y = random(0, size);

      ctx.strokeStyle = "rgba(15,15,15,0.42)";
      ctx.lineWidth = random(1, 2);
      ctx.beginPath();
      ctx.moveTo(x, y);

      for (let j = 0; j < 8; j++) {
        x += random(-18, 18);
        y += random(5, 22);
        ctx.lineTo(x, y);
      }

      ctx.stroke();
    }
  }

  if (type === "ceiling") {
    ctx.fillStyle = "#aaa68d";
    ctx.fillRect(0, 0, size, size);

    for (let i = 0; i < 18000; i++) {
      const v = Math.floor(random(90, 230));
      ctx.fillStyle = `rgba(${v},${v},${v},0.12)`;
      ctx.fillRect(random(0, size), random(0, size), 2, 2);
    }

    ctx.strokeStyle = "rgba(55,50,35,0.35)";
    ctx.lineWidth = 5;
    ctx.strokeRect(3, 3, size - 6, size - 6);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = renderer.capabilities.getMaxAnisotropy();

  return texture;
}

const wallTexture = makeTexture("wall");
const carpetTexture = makeTexture("carpet");
const concreteTexture = makeTexture("concrete");
const ceilingTexture = makeTexture("ceiling");

function materialWithTexture(texture, repeatX, repeatY, roughness = 1) {
  texture = texture.clone();
  texture.needsUpdate = true;
  texture.repeat.set(repeatX, repeatY);

  return new THREE.MeshStandardMaterial({
    map: texture,
    roughness,
    metalness: 0
  });
}

const wallMaterial = materialWithTexture(wallTexture, 2, 1);
const carpetMaterial = materialWithTexture(carpetTexture, 8, 8);
const concreteMaterial = materialWithTexture(concreteTexture, 8, 8);
const ceilingMaterial = materialWithTexture(ceilingTexture, 5, 5);

// --------------------------------------------------
// LUMIÈRES
// --------------------------------------------------

const ambient = new THREE.AmbientLight(0xffe6a3, 0.38);
scene.add(ambient);

const mainLight = new THREE.PointLight(0xffd77a, 1.2, 30);
mainLight.position.set(0, 4, 0);
scene.add(mainLight);

const flashlight = new THREE.SpotLight(
  0xffe6c0,
  0,
  18,
  Math.PI / 7,
  0.45,
  1.5
);

flashlight.position.set(0, 0, 0);
flashlight.target.position.set(0, 0, -1);
camera.add(flashlight);
camera.add(flashlight.target);
scene.add(camera);

// --------------------------------------------------
// OUTILS DE CRÉATION
// --------------------------------------------------

function addBox(parent, x, y, z, width, height, depth, material, solid = false) {
  const geometry = new THREE.BoxGeometry(width, height, depth);
  const mesh = new THREE.Mesh(geometry, material);

  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);

  if (solid) {
    colliders.push({
      x: x,
      z: z,
      width: width,
      depth: depth
    });
  }

  return mesh;
}

function addFloor(parent, material, size, y = 0) {
  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    material
  );

  floor.rotation.x = -Math.PI / 2;
  floor.position.y = y;
  floor.receiveShadow = true;
  parent.add(floor);

  return floor;
}

function addCeiling(parent, size, y = 4) {
  const ceiling = new THREE.Mesh(
    new THREE.PlaneGeometry(size, size),
    ceilingMaterial
  );

  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = y;
  parent.add(ceiling);

  return ceiling;
}

function addWall(parent, x, z, width, depth, height = 4) {
  return addBox(
    parent,
    x,
    height / 2,
    z,
    width,
    height,
    depth,
    wallMaterial,
    true
  );
}

function addFluorescent(parent, x, z, brightness = 1) {
  const fixture = new THREE.Mesh(
    new THREE.BoxGeometry(1.7, 0.08, 0.45),
    new THREE.MeshBasicMaterial({ color: 0xfff0b5 })
  );

  fixture.position.set(x, 3.92, z);
  parent.add(fixture);

  const light = new THREE.PointLight(0xffe5a5, brightness, 13);
  light.position.set(x, 3.6, z);
  parent.add(light);

  return light;
}

function clearLevel() {
  while (world.children.length) {
    const object = world.children[0];
    world.remove(object);
  }

  colliders.length = 0;
}

// --------------------------------------------------
// NIVEAU 1 : BACKROOMS
// --------------------------------------------------

function createBackrooms() {
  clearLevel();

  scene.background.set(0x24200f);
  scene.fog.color.set(0x24200f);
  scene.fog.density = 0.025;

  wallMaterial.color.set(0xffffff);
  carpetMaterial.color.set(0xffffff);

  addFloor(world, carpetMaterial, 42);
  addCeiling(world, 42, 4);

  // Murs extérieurs
  addWall(world, 0, -20, 40, 0.5);
  addWall(world, 0, 20, 40, 0.5);
  addWall(world, -20, 0, 0.5, 40);
  addWall(world, 20, 0, 0.5, 40);

  // Couloirs et cloisons
  addWall(world, -9, -11, 0.5, 18);
  addWall(world, 8, -8, 0.5, 20);
  addWall(world, -2, 1, 0.5, 12);
  addWall(world, 13, 5, 12, 0.5);
  addWall(world, -13, -2, 12, 0.5);
  addWall(world, -5, 12, 8, 0.5);
  addWall(world, 5, 14, 8, 0.5);
  addWall(world, 14, -13, 0.5, 9);

  // Quelques taches sombres au sol
  const stainMaterial = new THREE.MeshBasicMaterial({
    color: 0x332d18,
    transparent: true,
    opacity: 0.22
  });

  for (let i = 0; i < 18; i++) {
    const stain = new THREE.Mesh(
      new THREE.CircleGeometry(THREE.MathUtils.randFloat(0.2, 0.8), 18),
      stainMaterial
    );

    stain.rotation.x = -Math.PI / 2;
    stain.position.set(
      THREE.MathUtils.randFloat(-17, 17),
      0.015,
      THREE.MathUtils.randFloat(-17, 17)
    );

    world.add(stain);
  }

  // Lumières fluorescentes
  for (let x = -15; x <= 15; x += 7) {
    for (let z = -15; z <= 15; z += 8) {
      addFluorescent(world, x, z, 0.8);
    }
  }

  createExit(0, -18.8);

  player.x = 0;
  player.z = 5;

  levelText.textContent = "NIVEAU 1 — BACKROOMS";
  statusText.textContent = "EXPLORATION";
  showMessage("TROUVE LA SORTIE...");
}

// --------------------------------------------------
// NIVEAU 2 : PARKING
// --------------------------------------------------

function createParking() {
  clearLevel();

  scene.background.set(0x090b10);
  scene.fog.color.set(0x090b10);
  scene.fog.density = 0.018;

  addFloor(world, concreteMaterial, 48);
  addCeiling(world, 48, 5);

  const concreteWall = new THREE.MeshStandardMaterial({
    map: concreteTexture,
    color: 0x999999,
    roughness: 1
  });

  // Limites du parking
  addBox(world, 0, 2.5, -23, 48, 5, 0.5, concreteWall, true);
  addBox(world, 0, 2.5, 23, 48, 5, 0.5, concreteWall, true);
  addBox(world, -24, 2.5, 0, 0.5, 5, 46, concreteWall, true);
  addBox(world, 24, 2.5, 0, 0.5, 5, 46, concreteWall, true);

  // Poteaux de béton
  const pillarMaterial = new THREE.MeshStandardMaterial({
    color: 0x66645c,
    roughness: 0.95
  });

  for (let x = -18; x <= 18; x += 9) {
    for (let z = -15; z <= 15; z += 10) {
      addBox(world, x, 2.5, z, 0.8, 5, 0.8, pillarMaterial, true);
    }
  }

  // Places de parking
  const lineMaterial = new THREE.MeshBasicMaterial({
    color: 0xe6d7a2
  });

  for (let x = -18; x <= 18; x += 4) {
    const line = new THREE.Mesh(
      new THREE.PlaneGeometry(0.09, 5),
      lineMaterial
    );

    line.rotation.x = -Math.PI / 2;
    line.position.set(x, 0.025, -15);
    world.add(line);
  }

  // Voitures décoratives
  createCar(-12, -9, 0x202c3a);
  createCar(1, -12, 0x6a2520);
  createCar(14, -7, 0x252525);
  createCar(-14, 9, 0x8c8c82);
  createCar(10, 12, 0x252d35);

  // Éclairage du parking
  for (let x = -18; x <= 18; x += 9) {
    for (let z = -16; z <= 16; z += 12) {
      addParkingLight(x, z);
    }
  }

  createExit(0, -21.7);

  player.x = 0;
  player.z = 17;

  levelText.textContent = "NIVEAU 2 — PARKING";
  statusText.textContent = "ZONE DANGEREUSE";
  showMessage("LE PARKING... TROUVE UNE AUTRE SORTIE.");
}

function addParkingLight(x, z) {
  const bulb = new THREE.Mesh(
    new THREE.BoxGeometry(2, 0.08, 0.5),
    new THREE.MeshBasicMaterial({ color: 0xd5e0e8 })
  );

  bulb.position.set(x, 4.9, z);
  world.add(bulb);

  const light = new THREE.PointLight(0xb8c9e0, 1.4, 16);
  light.position.set(x, 4.5, z);
  world.add(light);
}

function createCar(x, z, color) {
  const car = new THREE.Group();

  const bodyMaterial = new THREE.MeshStandardMaterial({
    color,
    metalness: 0.45,
    roughness: 0.55
  });

  const glassMaterial = new THREE.MeshStandardMaterial({
    color: 0x111923,
    metalness: 0.3,
    roughness: 0.2
  });

  addBox(car, 0, 0.65, 0, 3.6, 0.9, 1.8, bodyMaterial);
  addBox(car, 0, 1.25, 0.1, 2.1, 0.7, 1.45, glassMaterial);

  const wheelMaterial = new THREE.MeshStandardMaterial({
    color: 0x111111,
    roughness: 1
  });

  for (const wx of [-1.15, 1.15]) {
    for (const wz of [-0.95, 0.95]) {
      const wheel = new THREE.Mesh(
        new THREE.CylinderGeometry(0.38, 0.38, 0.18, 16),
        wheelMaterial
      );

      wheel.rotation.z = Math.PI / 2;
      wheel.position.set(wx, 0.38, wz);
      car.add(wheel);
    }
  }

  car.position.set(x, 0, z);
  world.add(car);

  colliders.push({
    x,
    z,
    width: 3.8,
    depth: 2.2
  });
}

// --------------------------------------------------
// SORTIE ENTRE LES NIVEAUX
// --------------------------------------------------

function createExit(x, z) {
  const frameMaterial = new THREE.MeshStandardMaterial({
    color: 0x26231a,
    roughness: 0.8
  });

  const doorMaterial = new THREE.MeshStandardMaterial({
    color: 0x29251a,
    roughness: 0.7
  });

  addBox(world, x - 1.6, 1.6, z, 0.3, 3.2, 0.4, frameMaterial);
  addBox(world, x + 1.6, 1.6, z, 0.3, 3.2, 0.4, frameMaterial);
  addBox(world, x, 3.1, z, 3.5, 0.3, 0.4, frameMaterial);

  const door = addBox(
    world,
    x,
    1.5,
    z - 0.03,
    2.9,
    2.9,
    0.18,
    doorMaterial
  );

  door.material = doorMaterial;

  const signMaterial = new THREE.MeshBasicMaterial({
    color: 0xffdf55
  });

  const sign = new THREE.Mesh(
    new THREE.BoxGeometry(1.3, 0.3, 0.05),
    signMaterial
  );

  sign.position.set(x, 3.35, z - 0.25);
  world.add(sign);
}

// --------------------------------------------------
// MONSTRE
// --------------------------------------------------

const monsterMaterial = new THREE.MeshStandardMaterial({
  color: 0x090909,
  roughness: 0.95
});

const eyeMaterial = new THREE.MeshBasicMaterial({
  color: 0xff2020
});

function createMonster() {
  while (monster.children.length) {
    monster.remove(monster.children[0]);
  }

  const body = new THREE.Mesh(
    new THREE.CapsuleGeometry(0.48, 1.1, 4, 8),
    monsterMaterial
  );

  body.position.y = 1.3;
  monster.add(body);

  const head = new THREE.Mesh(
    new THREE.SphereGeometry(0.38, 12, 12),
    monsterMaterial
  );

  head.position.y = 2.3;
  monster.add(head);

  for (const x of [-0.14, 0.14]) {
    const eye = new THREE.Mesh(
      new THREE.SphereGeometry(0.055, 8, 8),
      eyeMaterial
    );

    eye.position.set(x, 2.35, -0.32);
    monster.add(eye);
  }

  monster.position.set(10, 0, -12);
}

createMonster();

// --------------------------------------------------
// MOUVEMENT ET COLLISIONS
// --------------------------------------------------

function collides(x, z) {
  for (const wall of colliders) {
    const closestX = THREE.MathUtils.clamp(
      x,
      wall.x - wall.width / 2,
      wall.x + wall.width / 2
    );

    const closestZ = THREE.MathUtils.clamp(
      z,
      wall.z - wall.depth / 2,
      wall.z + wall.depth / 2
    );

    const dx = x - closestX;
    const dz = z - closestZ;

    if (dx * dx + dz * dz < player.radius * player.radius) {
      return true;
    }
  }

  return false;
}

function movePlayer(delta) {
  if (!playing || gameEnded) return;

  let forward = 0;
  let side = 0;

  if (keys["z"] || keys["w"] || keys["arrowup"]) forward += 1;
  if (keys["s"] || keys["arrowdown"]) forward -= 1;
  if (keys["q"] || keys["a"] || keys["arrowleft"]) side -= 1;
  if (keys["d"] || keys["arrowright"]) side += 1;

  const running = keys["shift"];
  const speed = running ? 7 : player.speed;

  const length = Math.hypot(forward, side);

  if (length > 0) {
    forward /= length;
    side /= length;
  }

  const dx = (
    Math.sin(yaw) * forward +
    Math.cos(yaw) * side
  ) * speed * delta;

  const dz = (
    -Math.cos(yaw) * forward +
    Math.sin(yaw) * side
  ) * speed * delta;

  if (!collides(player.x + dx, player.z)) {
    player.x += dx;
  }

  if (!collides(player.x, player.z + dz)) {
    player.z += dz;
  }

  camera.position.set(player.x, player.height, player.z);

  if (running && length > 0) {
    statusText.textContent = "COURSE...";
  } else {
    statusText.textContent = level === 0 ? "EXPLORATION" : "ZONE DANGEREUSE";
  }
}

// --------------------------------------------------
// MONSTRE : POURSUITE
// --------------------------------------------------

function updateMonster(delta) {
  if (!playing || gameEnded) return;

  const dx = player.x - monster.position.x;
  const dz = player.z - monster.position.z;
  const distance = Math.hypot(dx, dz);

  if (distance > 0.01) {
    const speed = level === 0 ? 1.15 : 1.5;

    monster.position.x += (dx / distance) * speed * delta;
    monster.position.z += (dz / distance) * speed * delta;

    monster.rotation.y = Math.atan2(dx, dz);
  }

  monster.position.y = Math.sin(clock.elapsedTime * 4) * 0.05;

  if (distance < 1.25) {
    endGame();
  }
}

// --------------------------------------------------
// MUSIQUE D'AMBIANCE
// --------------------------------------------------

let audioContext = null;
let musicStarted = false;

function startMusic() {
  if (musicStarted) return;

  try {
    audioContext = new (window.AudioContext || window.webkitAudioContext)();

    const master = audioContext.createGain();
    master.gain.value = 0.12;
    master.connect(audioContext.destination);

    const oscillator = audioContext.createOscillator();
    const volume = audioContext.createGain();

    oscillator.type = "sawtooth";
    oscillator.frequency.value = 43;
    volume.gain.value = 0.08;

    oscillator.connect(volume);
    volume.connect(master);
    oscillator.start();

    const low = audioContext.createOscillator();
    const lowVolume = audioContext.createGain();

    low.type = "sine";
    low.frequency.value = 54;
    lowVolume.gain.value = 0.12;

    low.connect(lowVolume);
    lowVolume.connect(master);
    low.start();

    musicStarted = true;
  } catch (error) {
    console.warn("Audio indisponible :", error);
  }
}

// --------------------------------------------------
// INTERFACE ET ÉTATS DU JEU
// --------------------------------------------------

function showMessage(text) {
  messageElement.textContent = text;
  messageElement.style.opacity = "1";

  clearTimeout(messageTimer);

  messageTimer = setTimeout(() => {
    messageElement.style.opacity = "0";
  }, 3000);
}

function startGame() {
  if (gameEnded) {
    restartGame();
    return;
  }

  startMusic();
  startScreen.style.display = "none";
  playing = true;

  renderer.domElement.requestPointerLock?.();
}

function restartGame() {
  gameEnded = false;
  playing = true;

  if (level === 0) {
    createBackrooms();
  } else {
    createParking();
  }

  monster.position.set(10, 0, -12);
  camera.position.set(player.x, player.height, player.z);

  startScreen.style.display = "none";
  renderer.domElement.requestPointerLock?.();
}

function endGame() {
  if (gameEnded) return;

  gameEnded = true;
  playing = false;

  document.exitPointerLock?.();

  startScreen.style.display = "flex";
  document.querySelector(".subtitle").textContent = "TU N'AS PAS RÉUSSI À T'ÉCHAPPER";
  document.querySelector("h1").innerHTML = "GAME<br>OVER";
  document.querySelector(".description").textContent =
    "La créature t'a retrouvé. Essaie encore.";
  document.getElementById("play-button").textContent = "RÉESSAYER";

  showMessage("GAME OVER");
}

function nextLevel() {
  if (level === 0) {
    level = 1;
    createParking();
    monster.position.set(15, 0, -14);
    camera.position.set(player.x, player.height, player.z);
  } else {
    gameEnded = true;
    playing = false;

    document.exitPointerLock?.();

    startScreen.style.display = "flex";
    document.querySelector(".subtitle").textContent = "TU AS TROUVÉ LA SORTIE";
    document.querySelector("h1").innerHTML = "YOU<br>ESCAPED";
    document.querySelector(".description").textContent =
      "Tu as réussi à sortir... mais étais-tu vraiment seul ?";
    document.getElementById("play-button").textContent = "RECOMMENCER";

    showMessage("TU AS SURVÉCU !");
  }
}

// --------------------------------------------------
// CLAVIER ET SOURIS
// --------------------------------------------------

window.addEventListener("keydown", (event) => {
  keys[event.key.toLowerCase()] = true;
});

window.addEventListener("keyup", (event) => {
  keys[event.key.toLowerCase()] = false;
});

document.addEventListener("mousemove", (event) => {
  if (!playing || document.pointerLockElement !== renderer.domElement) return;

  yaw -= event.movementX * 0.002;
  pitch -= event.movementY * 0.002;

  pitch = THREE.MathUtils.clamp(pitch, -1.35, 1.35);

  camera.rotation.order = "YXZ";
  camera.rotation.y = yaw;
  camera.rotation.x = pitch;
});

document.addEventListener("pointerlockchange", () => {
  if (document.pointerLockElement !== renderer.domElement && playing) {
    playing = false;
    showMessage("CLIQUE SUR LE JEU POUR REPRENDRE");
  }
});

renderer.domElement.addEventListener("click", () => {
  if (!gameEnded && !playing) {
    startMusic();
    playing = true;
    renderer.domElement.requestPointerLock?.();
  }
});

// --------------------------------------------------
// PASSAGE À LA SORTIE
// --------------------------------------------------

function checkExit() {
  if (!playing || gameEnded) return;

  const exitZ = level === 0 ? -18.8 : -21.7;

  if (
    Math.abs(player.x) < 1.3 &&
    Math.abs(player.z - exitZ) < 1.4
  ) {
    nextLevel();
  }
}

// --------------------------------------------------
// BOUCLE PRINCIPALE
// --------------------------------------------------

function animate() {
  requestAnimationFrame(animate);

  const delta = Math.min(clock.getDelta(), 0.05);

  if (playing && !gameEnded) {
    movePlayer(delta);
    updateMonster(delta);
    checkExit();

    // Léger effet de lumière instable
    mainLight.intensity = 1.1 + Math.sin(clock.elapsedTime * 8) * 0.12;
  }

  renderer.render(scene, camera);
}

// --------------------------------------------------
// REDIMENSIONNEMENT
// --------------------------------------------------

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();

  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
});

// --------------------------------------------------
// DÉMARRAGE
// --------------------------------------------------

createBackrooms();
createMonster();
camera.position.set(player.x, player.height, player.z);
animate();

window.startGame = startGame;
