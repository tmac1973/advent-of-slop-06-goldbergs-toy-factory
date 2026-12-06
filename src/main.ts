import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as CANNON from 'cannon-es';
import { createSteampunkMaterials } from './textures';
import { buildSteampunkTower } from './tower';
import {
  TOY_RADIUS,
  buildTrackAndPhysics,
  findClosestTrackS,
  getStageAtS,
  sampleTrack,
} from './track';
import { createClockworkToy } from './toy';
import { createParticleSystems } from './particles';
import { ThirdPersonCamera } from './camera';
import type { CameraMode } from './camera';
import { SteampunkAudio } from './audio';

// ============================================================================
// MINIMAL ATMOSPHERIC DIORAMA STYLES & HUD (non-interactive kinetic showcase)
// ============================================================================
const styleEl = document.createElement('style');
styleEl.textContent = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body, #app {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #09080c;
    font-family: Georgia, "Times New Roman", serif;
    user-select: none;
  }
  canvas {
    display: block;
    width: 100%;
    height: 100%;
  }
  .hud-caption {
    position: fixed;
    left: 1.35rem;
    bottom: 1.25rem;
    z-index: 10;
    pointer-events: none;
    color: rgba(246, 224, 178, 0.88);
    text-shadow: 0 2px 12px rgba(0, 0, 0, 0.9);
    display: flex;
    flex-direction: column;
    gap: 0.18rem;
  }
  .hud-title {
    font-size: 0.72rem;
    letter-spacing: 0.22em;
    text-transform: uppercase;
    color: rgba(226, 171, 68, 0.82);
  }
  .hud-stage {
    font-size: 1.2rem;
    font-weight: 600;
    letter-spacing: 0.03em;
    transition: opacity 0.35s ease;
  }
  .hud-sub {
    font-size: 0.82rem;
    font-style: italic;
    color: rgba(218, 198, 162, 0.68);
  }
  .hud-audio {
    position: fixed;
    right: 1.35rem;
    bottom: 1.25rem;
    z-index: 10;
    display: inline-flex;
    align-items: center;
    gap: 0.45rem;
    padding: 0.42rem 0.78rem;
    border-radius: 999px;
    border: 1px solid rgba(226, 171, 68, 0.38);
    background: rgba(18, 13, 10, 0.62);
    backdrop-filter: blur(6px);
    color: rgba(244, 219, 168, 0.9);
    font: 500 0.75rem/1 system-ui, -apple-system, sans-serif;
    letter-spacing: 0.05em;
    cursor: pointer;
    transition: background 0.2s ease, border-color 0.2s ease, transform 0.15s ease;
  }
  .hud-audio:hover {
    background: rgba(42, 28, 16, 0.82);
    border-color: rgba(244, 196, 92, 0.75);
  }
  .hud-audio:active {
    transform: scale(0.96);
  }
  .hud-audio svg {
    width: 0.95rem;
    height: 0.95rem;
    fill: currentColor;
  }
`;
document.head.appendChild(styleEl);

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Missing #app in index.html');
app.textContent = '';

// Minimal atmospheric bottom-left stage caption
const captionEl = document.createElement('div');
captionEl.className = 'hud-caption';
captionEl.innerHTML = `
  <div class="hud-title">Goldberg’s Clockwork Toy Tower</div>
  <div class="hud-stage" id="hud-stage">Cuckoo Summit</div>
  <div class="hud-sub" id="hud-sub">Brass Launch Chute</div>
`;
app.appendChild(captionEl);
const stageTitleEl = captionEl.querySelector<HTMLElement>('#hud-stage');
const stageSubEl = captionEl.querySelector<HTMLElement>('#hud-sub');

// Discreet brass audio toggle pill
const audio = new SteampunkAudio();
const audioBtn = document.createElement('button');
audioBtn.type = 'button';
audioBtn.className = 'hud-audio';
audioBtn.setAttribute('aria-label', 'Toggle clockwork sound');
const ICON_MUTED = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M16.5 12c0-1.77-1.02-3.29-2.5-4.03v2.21l2.45 2.45c.03-.2.05-.41.05-.63zm2.5 0c0 .94-.2 1.82-.54 2.64l1.51 1.51A8.796 8.796 0 0 0 21 12c0-4.28-2.99-7.86-7-8.77v2.06c2.89.86 5 3.54 5 6.71zM4.27 3 3 4.27 7.73 9H3v6h4l5 5v-6.73l4.25 4.25c-.67.52-1.42.93-2.25 1.18v2.06a8.99 8.99 0 0 0 3.69-1.81L19.73 21 21 19.73l-9-9L4.27 3zM12 4 9.91 6.09 12 8.18V4z"/></svg><span>Sound Off</span>`;
const ICON_ON = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 9v6h4l5 5V4L7 9H3zm13.5 3c0-1.77-1.02-3.29-2.5-4.03v8.05c1.48-.73 2.5-2.25 2.5-4.02zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z"/></svg><span>Sound On</span>`;
audioBtn.innerHTML = ICON_MUTED;
app.appendChild(audioBtn);

const updateAudioBtn = (): void => {
  audioBtn.innerHTML = audio.isEnabled ? ICON_ON : ICON_MUTED;
};
audioBtn.addEventListener('click', (e) => {
  e.stopPropagation();
  audio.toggle();
  updateAudioBtn();
});

// ============================================================================
// THREE.JS RENDERER, SCENE, LIGHTING & ENVIRONMENT
// ============================================================================
const renderer = new THREE.WebGLRenderer({
  antialias: true,
  powerPreference: 'high-performance',
  preserveDrawingBuffer: true,
});
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.14;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x090a10);
scene.fog = new THREE.FogExp2(0x0b0b12, 0.022);

// Subtle PBR environment reflection map so brass & copper glint realistically
const pmrem = new THREE.PMREMGenerator(renderer);
const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environment = envTex;
scene.environmentIntensity = 0.42;

// Moody steampunk lighting: cool midnight-blue moonlight vs warm brass lantern glow
const hemiLight = new THREE.HemisphereLight(0x476599, 0x3b1f0d, 0.85);
scene.add(hemiLight);

const moonDirLight = new THREE.DirectionalLight(0x7ca7e8, 1.35);
moonDirLight.position.set(16, 36, 14);
moonDirLight.castShadow = true;
moonDirLight.shadow.mapSize.set(2048, 2048);
moonDirLight.shadow.camera.near = 4;
moonDirLight.shadow.camera.far = 70;
moonDirLight.shadow.camera.left = -16;
moonDirLight.shadow.camera.right = 16;
moonDirLight.shadow.camera.top = 24;
moonDirLight.shadow.camera.bottom = -18;
moonDirLight.shadow.bias = -0.0005;
scene.add(moonDirLight);

const warmRimLight = new THREE.DirectionalLight(0xffa042, 0.95);
warmRimLight.position.set(-14, 16, -15);
scene.add(warmRimLight);

// ============================================================================
// BUILD TOWER, PHYSICS WORLD, TRACK, TOY, PARTICLES & CAMERA
// ============================================================================
const mats = createSteampunkMaterials();
const tower = buildSteampunkTower(mats);
scene.add(tower.group);

const world = new CANNON.World({
  gravity: new CANNON.Vec3(0, -13.5, 0),
});
world.broadphase = new CANNON.SAPBroadphase(world);
world.allowSleep = false;

const toyPhysMat = new CANNON.Material('toy');
const trackPhysMat = new CANNON.Material('track');
const bouncyPhysMat = new CANNON.Material('bouncy');
const dominoPhysMat = new CANNON.Material('domino');

world.addContactMaterial(
  new CANNON.ContactMaterial(toyPhysMat, trackPhysMat, {
    friction: 0.22,
    restitution: 0.28,
  }),
);
world.addContactMaterial(
  new CANNON.ContactMaterial(toyPhysMat, bouncyPhysMat, {
    friction: 0.12,
    restitution: 0.78,
  }),
);
world.addContactMaterial(
  new CANNON.ContactMaterial(toyPhysMat, dominoPhysMat, {
    friction: 0.3,
    restitution: 0.25,
  }),
);
world.addContactMaterial(
  new CANNON.ContactMaterial(dominoPhysMat, trackPhysMat, {
    friction: 0.48,
    restitution: 0.08,
  }),
);
world.addContactMaterial(
  new CANNON.ContactMaterial(dominoPhysMat, dominoPhysMat, {
    friction: 0.28,
    restitution: 0.22,
  }),
);

const track = buildTrackAndPhysics(world, mats, {
  track: trackPhysMat,
  bouncy: bouncyPhysMat,
  domino: dominoPhysMat,
});
scene.add(track.group);

const toy = createClockworkToy(mats);
scene.add(toy.root);

const particles = createParticleSystems();
scene.add(particles.group);

const thirdPersonCam = new ThirdPersonCamera(window.innerWidth / window.innerHeight);

// Real rigid-body sphere for the active rolling Toy Core
const toyBody = new CANNON.Body({
  mass: 2.6,
  material: toyPhysMat,
  shape: new CANNON.Sphere(TOY_RADIUS),
  linearDamping: 0.06,
  angularDamping: 0.08,
});
world.addBody(toyBody);

// Map bumper body IDs for real cannon-es collision detection in Plinko gallery
const bumperByBodyId = new Map<number, (typeof track.plinkoBumpers)[number]>();
for (const b of track.plinkoBumpers) {
  bumperByBodyId.set(b.body.id, b);
}

let simTime = 0;
toyBody.addEventListener('collide', (ev: { body: CANNON.Body }) => {
  const bumper = bumperByBodyId.get(ev.body.id);
  if (!bumper) return;
  if (simTime - bumper.lastHitTime < 0.14) return;
  bumper.lastHitTime = simTime;
  bumper.glow = 1.0;

  // Lively pinball pop impulse away from bumper + forward bias along the track
  const away = new THREE.Vector3(
    toyBody.position.x - bumper.pos.x,
    0.18,
    toyBody.position.z - bumper.pos.z,
  ).normalize();
  const sNow = sampleTrack(currentS);
  toyBody.velocity.x += away.x * 1.65 + sNow.tangent.x * 1.35;
  toyBody.velocity.y += 0.55;
  toyBody.velocity.z += away.z * 1.65 + sNow.tangent.z * 1.35;

  particles.emitSparks(bumper.pos, 12, 0xffd15c, 4.4);
  audio.playPlinkoPing();
});

// Completed gift crates parading around the base turntable (keep up to 5)
const paradedCrates: THREE.Group[] = [];
const spawnTurntableGiftCrate = (): void => {
  const crate = toy.createFinishedMiniature();
  // Place on turntable ring directly beneath the Grand Bronze Bell exit
  const worldAngle = -0.06 * Math.PI - tower.turntable.rotation.y;
  const ringR = 6.35;
  crate.position.set(Math.cos(worldAngle) * ringR, 0.08, Math.sin(worldAngle) * ringR);
  crate.rotation.y = -worldAngle + Math.PI / 2;
  tower.turntable.add(crate);
  paradedCrates.push(crate);

  if (paradedCrates.length > 5) {
    const oldest = paradedCrates.shift();
    if (oldest) tower.turntable.remove(oldest);
  }
};

// Pre-populate 2 finished crates on the foundry turntable so the factory already feels alive!
for (let k = 0; k < 2; k++) {
  const crate = toy.createFinishedMiniature();
  const a = 1.2 + k * 1.9;
  crate.position.set(Math.cos(a) * 6.35, 0.08, Math.sin(a) * 6.35);
  crate.rotation.y = -a + Math.PI / 2;
  tower.turntable.add(crate);
  paradedCrates.push(crate);
}

// ============================================================================
// PERPETUAL CYCLE STATE MACHINE
// ============================================================================
type CyclePhase = 'cuckoo' | 'rolling' | 'bell_celebrate' | 'elevator';

let phase: CyclePhase = 'cuckoo';
let phaseTimer = 0;
let currentS = 0.008;
let stallTimer = 0;
let lastProgressS = 0.008;
let cuckooSang = false;
let crateSpawnedThisCycle = false;
let cycleResetDone = false;
let hoistClickTimer = 0;
let lastStageKey = '';

const startSample = sampleTrack(0.008);
const summitStartPos = startSample.pos
  .clone()
  .addScaledVector(startSample.normalUp, TOY_RADIUS + 0.02);

const placeToyAtSummit = (): void => {
  toy.setStage('raw');
  toyBody.type = CANNON.Body.KINEMATIC;
  toyBody.position.set(summitStartPos.x, summitStartPos.y, summitStartPos.z);
  toyBody.velocity.set(0, 0, 0);
  toyBody.angularVelocity.set(0, 0, 0);
  toyBody.quaternion.set(0, 0, 0, 1);
  currentS = 0.008;
  lastProgressS = 0.008;
  stallTimer = 0;
};

placeToyAtSummit();

const updateHudStage = (s: number, isElevator: boolean): void => {
  const info = getStageAtS(s, isElevator);
  const key = `${info.index}`;
  if (key === lastStageKey) return;
  lastStageKey = key;
  if (stageTitleEl) stageTitleEl.textContent = info.title;
  if (stageSubEl) stageSubEl.textContent = info.subtitle;
};
updateHudStage(0, false);

// ============================================================================
// SMART GUIDE RAILS & CONTRAPTION TRIGGERS
// ============================================================================
const toyPosV3 = new THREE.Vector3();
const toyVelV3 = new THREE.Vector3();
const toyQuat = new THREE.Quaternion();
const cagePosV3 = new THREE.Vector3();
const bellStartPos = new THREE.Vector3();
const bellCrateTargetPos = new THREE.Vector3();

function applySmartGuideRails(dt: number): void {
  toyPosV3.set(toyBody.position.x, toyBody.position.y, toyBody.position.z);
  toyVelV3.set(toyBody.velocity.x, toyBody.velocity.y, toyBody.velocity.z);

  const nextS = findClosestTrackS(toyPosV3, currentS);
  // Allow slight bounce-back in Plinko, otherwise keep monotonic progress
  const minAllow = currentS >= 0.54 && currentS <= 0.72 ? currentS - 0.012 : currentS - 0.002;
  currentS = Math.max(minAllow, nextS);

  const sample = sampleTrack(currentS);
  const rel = toyPosV3.clone().sub(sample.pos);
  const lat = rel.dot(sample.radialOut);
  const heightAbove = rel.dot(sample.normalUp);
  const fwdSpeed = toyVelV3.dot(sample.tangent);

  const isPlinko = currentS >= 0.545 && currentS <= 0.718;
  const isDominoLane = currentS >= 0.145 && currentS <= 0.255;

  // 1. Soft Lateral Guide Rails (keeps rolling crisp without wall wedging, leaves Plinko lively!)
  if (!isPlinko) {
    const targetLat = isDominoLane ? -0.3 : 0.0;
    const latError = lat - targetLat;
    const latVel = toyVelV3.dot(sample.radialOut);
    const kCenter = isDominoLane ? 22 : 16;
    const kDamp = 4.5;
    const latForce = -(latError * kCenter + latVel * kDamp);
    toyBody.force.x += sample.radialOut.x * latForce;
    toyBody.force.y += sample.radialOut.y * latForce;
    toyBody.force.z += sample.radialOut.z * latForce;
  }

  // 2. Anti-Stall Tangential Momentum Guard (guarantees perpetual smooth flow)
  const minFwd = isPlinko ? 2.6 : currentS > 0.9 ? 5.2 : 3.5;
  if (fwdSpeed < minFwd) {
    const boost = (minFwd - fwdSpeed) * 16.0;
    toyBody.force.x += sample.tangent.x * boost;
    toyBody.force.y += sample.tangent.y * boost;
    toyBody.force.z += sample.tangent.z * boost;
  }

  // 3. Gentle Top-Speed Regulator so 3rd-person camera framing stays cinematic
  const speed = toyVelV3.length();
  const maxSpeed = currentS > 0.9 ? 9.6 : 7.8;
  if (speed > maxSpeed) {
    const drag = (speed - maxSpeed) * 6.5;
    toyBody.force.x -= (toyVelV3.x / speed) * drag;
    toyBody.force.y -= (toyVelV3.y / speed) * drag;
    toyBody.force.z -= (toyVelV3.z / speed) * drag;
  }

  // 4. Smart Stall Watchdog (if ever momentarily caught on a peg/rail, gently hops free!)
  if (currentS > lastProgressS + 0.004) {
    lastProgressS = currentS;
    stallTimer = 0;
  } else {
    stallTimer += dt;
    if (stallTimer >= 0.75) {
      stallTimer = 0;
      const escapeS = Math.min(0.99, currentS + 0.012);
      const esc = sampleTrack(escapeS);
      const escLat = -Math.sign(lat || 1) * 0.25;
      const escPos = esc.pos
        .clone()
        .addScaledVector(esc.radialOut, escLat)
        .addScaledVector(esc.normalUp, TOY_RADIUS + 0.14);
      toyBody.position.set(escPos.x, escPos.y, escPos.z);
      toyBody.velocity.set(
        esc.tangent.x * 4.4 + esc.normalUp.x * 1.4,
        esc.tangent.y * 4.4 + esc.normalUp.y * 1.4,
        esc.tangent.z * 4.4 + esc.normalUp.z * 1.4,
      );
      currentS = escapeS;
      lastProgressS = escapeS;
      return;
    }
  }

  // 5. Safety Containment Net (catches any freak physics escape immediately)
  const maxLat = sample.width * 0.5 + 0.65;
  if (Math.abs(lat) > maxLat || heightAbove < -1.15 || heightAbove > 2.6) {
    const safeSample = sampleTrack(Math.min(0.99, currentS + 0.004));
    const safePos = safeSample.pos.clone().addScaledVector(safeSample.normalUp, TOY_RADIUS + 0.06);
    toyBody.position.set(safePos.x, safePos.y, safePos.z);
    toyBody.velocity.set(
      safeSample.tangent.x * 4.2,
      safeSample.tangent.y * 4.2,
      safeSample.tangent.z * 4.2,
    );
  }
}

function checkContraptionTriggers(): void {
  // --- Stage II: Real-Physics Domino Wave + Smart Backup ---
  const d0 = track.dominoes[0];
  if (d0 && !d0.fallen && currentS >= 0.132) {
    const s0 = sampleTrack(d0.s);
    // Crisp forward-outward impulse so the real domino cascade always launches cleanly!
    d0.body.velocity.x += s0.tangent.x * 3.8 + s0.radialOut.x * 0.8;
    d0.body.velocity.z += s0.tangent.z * 3.8 + s0.radialOut.z * 0.8;
    d0.body.angularVelocity.x += s0.radialOut.x * 4.5;
    d0.body.angularVelocity.z += s0.radialOut.z * 4.5;
  }

  for (let i = 0; i < track.dominoes.length; i++) {
    const dom = track.dominoes[i];
    if (!dom || dom.fallen) continue;
    const localUp = new CANNON.Vec3(0, 1, 0);
    const worldUp = dom.body.quaternion.vmult(localUp);
    if (worldUp.y < 0.84) {
      dom.fallen = true;
      audio.playDomino(i);
      particles.emitSparks(
        new THREE.Vector3(dom.body.position.x, dom.body.position.y + 0.3, dom.body.position.z),
        4,
        0xffc860,
        2.5,
      );
      // Gentle assist to next domino if spacing gap needs a whisper of help
      const nextDom = track.dominoes[i + 1];
      if (nextDom && !nextDom.fallen) {
        const sn = sampleTrack(nextDom.s);
        nextDom.body.velocity.x += sn.tangent.x * 1.4;
        nextDom.body.velocity.z += sn.tangent.z * 1.4;
      }
    }
  }

  // Seesaw Lever & Semaphore Gate trigger
  const lastDom = track.dominoes[track.dominoes.length - 1];
  if (!track.seesaw.triggered && ((lastDom && lastDom.fallen) || currentS >= 0.244)) {
    track.seesaw.triggered = true;
    particles.emitSteam(track.seesaw.pos, 10, { speed: 1.8, scale: 1.15, opacity: 0.45 });
    audio.playSteamHiss(0.45, 2000, 0.2);
  }

  // Copper Drum Trampoline bounce pad
  if (!track.drumPad.triggered && currentS >= track.drumPad.s - 0.004) {
    track.drumPad.triggered = true;
    track.drumPad.bounceAnim = 1.0;
    const ds = sampleTrack(track.drumPad.s);
    toyBody.velocity.x += ds.normalUp.x * 3.8 + ds.tangent.x * 1.4;
    toyBody.velocity.y += ds.normalUp.y * 3.8 + ds.tangent.y * 1.4;
    toyBody.velocity.z += ds.normalUp.z * 3.8 + ds.tangent.z * 1.4;
    particles.emitSparks(track.drumPad.pos, 14, 0xffaa44, 4.4);
    audio.playDrumBounce();
  }

  // --- Stage III: Brass Xylophone Chime Bars ---
  for (const bar of track.xylophoneBars) {
    if (!bar.triggered && currentS >= bar.s - 0.003) {
      bar.triggered = true;
      bar.dipVel = -2.4;
      bar.glow = 1.0;
      particles.emitSparks(bar.pos, 7, 0xffd766, 3.2);
      audio.playXylophone(bar.noteIndex);
    }
  }

  // --- Stage IV: Alchemical Crimson Enamel Cauldron ---
  if (!track.cauldron.triggered && currentS >= track.cauldron.s - 0.004) {
    track.cauldron.triggered = true;
    toy.setStage('lacquered');
    particles.emitSteam(track.cauldron.pos, 14, {
      tint: 0xffb3a7,
      speed: 2.0,
      scale: 1.35,
      opacity: 0.5,
    });
    particles.emitSparks(track.cauldron.pos, 22, 0xff5a36, 5.2);
    audio.playCauldronSplash();
  }

  // --- Stage VI: Steam-Press Assembly Tunnel ---
  for (const press of track.presses) {
    if (!press.triggered && currentS >= press.s - 0.004) {
      press.triggered = true;
      press.pressAnim = 1.0;
      if (press.stage === 'face') {
        toy.setStage('assembled');
      } else {
        toy.setStage('finished');
      }
      particles.emitSteam(press.pos, 16, { speed: 2.1, scale: 1.25, opacity: 0.52 });
      particles.emitSparks(press.pos, 18, 0xffcf55, 4.8);
      thirdPersonCam.addShake(0.42);
      audio.playSteamPress();
    }
  }

  // --- Stage VII: Grand Bronze Bell Strike ---
  if (!track.bell.triggered && currentS >= 0.972) {
    track.bell.triggered = true;
    track.bell.angularVel = 3.5;
    particles.emitSparks(
      track.bell.pos.clone().add(new THREE.Vector3(0, 1.1, 0)),
      34,
      0xffd86b,
      6.4,
    );
    particles.emitSteam(track.bell.pos, 18, {
      tint: 0xffe2be,
      speed: 2.3,
      scale: 1.45,
      opacity: 0.48,
    });
    thirdPersonCam.addShake(0.8);
    audio.playGrandBell();

    // Transition into bell celebration & gift crate delivery
    phase = 'bell_celebrate';
    phaseTimer = 0;
    crateSpawnedThisCycle = false;
    toyBody.type = CANNON.Body.KINEMATIC;
    toyBody.velocity.set(0, 0, 0);
    toyBody.angularVelocity.set(0, 0, 0);
    bellStartPos.set(toyBody.position.x, toyBody.position.y, toyBody.position.z);
    const crateAngle = -0.06 * Math.PI;
    bellCrateTargetPos.set(Math.cos(crateAngle) * 6.35, 1.08, Math.sin(crateAngle) * 6.35);
  }
}

// ============================================================================
// MAIN ANIMATION LOOP
// ============================================================================
const FIXED_DT = 1 / 60;
let accumulator = 0;
let lastFrameTime = performance.now();

function animate(now: number): void {
  requestAnimationFrame(animate);
  const rawDt = Math.min((now - lastFrameTime) / 1000, 0.05);
  lastFrameTime = now;
  simTime += rawDt;
  phaseTimer += rawDt;

  // Ambient ticking escapement
  audio.updateAmbience(rawDt);

  // --- State Machine ---
  let camMode: CameraMode = phase;
  let camTargetPos = toyPosV3;
  let elevatorProgress = 0;
  let forwardHint = new THREE.Vector3(0, 0, 1);

  if (phase === 'cuckoo') {
    // 0.0 -> 0.55s: open chalet doors & play cuckoo whistle
    // 0.55 -> 1.65s: cuckoo bobs enthusiastically & taps the wooden toy core
    // 1.65s: release toy into real physics!
    if (phaseTimer > 0.2 && !cuckooSang) {
      cuckooSang = true;
      audio.playCuckoo();
      particles.emitSteam(summitStartPos.clone().add(new THREE.Vector3(-0.7, 0.2, 0)), 6, {
        speed: 1.1,
        scale: 0.85,
        opacity: 0.35,
      });
    }
    if (phaseTimer < 1.55) {
      tower.cuckoo.openness = Math.min(1, tower.cuckoo.openness + rawDt * 2.8);
      tower.cuckoo.bobPhase += rawDt * 12.5;
    } else {
      // Launch into real cannon-es physics!
      toyBody.type = CANNON.Body.DYNAMIC;
      toyBody.wakeUp();
      const s0 = sampleTrack(0.008);
      toyBody.velocity.set(s0.tangent.x * 3.4, s0.tangent.y * 3.4, s0.tangent.z * 3.4);
      particles.emitSparks(summitStartPos, 10, 0xffd26a, 3.2);
      phase = 'rolling';
      phaseTimer = 0;
      cuckooSang = false;
    }

    toyPosV3.copy(summitStartPos);
    toyQuat.identity();
    forwardHint.copy(startSample.tangent);
    updateHudStage(0, false);
  } else if (phase === 'rolling') {
    // Smoothly close cuckoo chalet doors after launch
    tower.cuckoo.openness = Math.max(0, tower.cuckoo.openness - rawDt * 1.9);

    // Step fixed-timestep real physics + smart guide rails
    accumulator += rawDt;
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 4) {
      applySmartGuideRails(FIXED_DT);
      world.step(FIXED_DT);
      checkContraptionTriggers();
      accumulator -= FIXED_DT;
      steps++;
      if ((phase as CyclePhase) !== 'rolling') break;
    }

    toyPosV3.set(toyBody.position.x, toyBody.position.y, toyBody.position.z);
    toyQuat.set(
      toyBody.quaternion.x,
      toyBody.quaternion.y,
      toyBody.quaternion.z,
      toyBody.quaternion.w,
    );
    const sSample = sampleTrack(currentS);
    forwardHint.set(toyBody.velocity.x, toyBody.velocity.y, toyBody.velocity.z);
    if (forwardHint.lengthSq() < 0.2) forwardHint.copy(sSample.tangent);
    updateHudStage(currentS, false);
  } else if (phase === 'bell_celebrate') {
    // Smooth parabolic hop from bell impact into the velvet-lined gift crate on the turntable
    const dropDur = 1.1;
    const u = THREE.MathUtils.clamp(phaseTimer / dropDur, 0, 1);
    const arcY = Math.sin(u * Math.PI) * 1.15;
    toyPosV3.lerpVectors(bellStartPos, bellCrateTargetPos, u);
    toyPosV3.y += arcY;
    toyBody.position.set(toyPosV3.x, toyPosV3.y, toyPosV3.z);

    if (u >= 1 && !crateSpawnedThisCycle) {
      crateSpawnedThisCycle = true;
      spawnTurntableGiftCrate();
      particles.emitSparks(bellCrateTargetPos, 16, 0xffd26a, 3.6);
    }

    // Hold briefly to admire the bell & crate, then load a fresh wooden blank into the hoist!
    if (phaseTimer >= 2.2) {
      phase = 'elevator';
      phaseTimer = 0;
      cycleResetDone = false;
      hoistClickTimer = 0;
      toy.setStage('raw');
      track.elevator.setProgress(0);
    }

    forwardHint.set(1, 0, 0);
    updateHudStage(0.99, false);
  } else {
    // Stage VIII: Vertical Counterweight Brass Hoist Ascent (5.8s)
    const ascendDur = 5.8;
    const rawU = THREE.MathUtils.clamp(phaseTimer / ascendDur, 0, 1);
    elevatorProgress = rawU;
    track.elevator.setProgress(rawU);
    track.elevator.getCageWorldPos(cagePosV3);

    // Periodic brass ratchet clicks during hoist ascent
    hoistClickTimer += rawDt;
    if (hoistClickTimer >= 0.28 && rawU < 0.94) {
      hoistClickTimer = 0;
      audio.playHoistClick();
    }

    // Reset dominoes & triggers cleanly mid-ascent while tower gears take center stage
    if (rawU >= 0.45 && !cycleResetDone) {
      cycleResetDone = true;
      track.resetCycle();
    }

    // In the final 0.7s of ascent, roll the fresh raw wooden core across the loading bridge to summit!
    if (rawU < 0.88) {
      toyPosV3.copy(cagePosV3);
      toyPosV3.y -= 0.02;
    } else {
      const bridgeU = (rawU - 0.88) / 0.12;
      const eased = bridgeU * bridgeU * (3 - 2 * bridgeU);
      toyPosV3.lerpVectors(cagePosV3, summitStartPos, eased);
    }
    toyBody.position.set(toyPosV3.x, toyPosV3.y, toyPosV3.z);
    toyQuat.identity();
    camTargetPos = toyPosV3;
    forwardHint.copy(startSample.tangent);
    updateHudStage(0, true);

    if (phaseTimer >= ascendDur) {
      placeToyAtSummit();
      phase = 'cuckoo';
      phaseTimer = 0;
      cuckooSang = false;
    }
  }

  // Keep world stepping softly during non-rolling phases so any settling dominoes finish naturally
  if (phase !== 'rolling') {
    world.step(FIXED_DT, rawDt, 2);
  }

  // Update visual rigs
  toy.updateVisuals(toyPosV3, toyQuat, forwardHint, rawDt, simTime);
  tower.update(simTime, rawDt);
  track.update(simTime, rawDt);
  particles.update(rawDt, simTime, tower.steamVentPositions);
  thirdPersonCam.update(rawDt, simTime, camMode, camTargetPos, currentS, elevatorProgress);

  renderer.render(scene, thirdPersonCam.camera);
}

requestAnimationFrame(animate);

// Handle viewport resize cleanly
window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  thirdPersonCam.resize(w / h);
  renderer.setSize(w, h);
});
