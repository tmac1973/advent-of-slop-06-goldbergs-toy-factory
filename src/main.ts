import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import * as CANNON from 'cannon-es';
import {
  CELL,
  DECK_THICK,
  LEVEL_H,
  MARBLE_RADIUS,
  MAX_LEVELS,
  PIECE_CATALOG,
  PIECE_DEF_MAP,
  cellKey,
  gridToWorld,
  inBounds,
  rotToDir,
  rotToRight,
  rotToYaw,
  worldToGridXZ,
} from './grid';
import type { PieceType, PlacedPiece, Rotation } from './grid';
import { createWorkshopMaterials } from './textures';
import { buildWorkshopArena } from './workshop';
import {
  GRAVITY_Y,
  SEESAW_FLIGHT_TIME,
  SEESAW_FWD_SPEED,
  SEESAW_LAUNCH_Z,
  SEESAW_UP_SPEED,
  SPRING_FWD_SPEED,
  SPRING_UP_SPEED,
  buildGhostVisual,
  instantiatePiece,
  resetPieceRuntime,
  toggleBumperSpin,
  updatePieceRuntime,
} from './pieces';
import type { PieceRuntime } from './pieces';
import { LEVELS, createPlacedPiece } from './levels';
import type { LevelCategory, LevelDef } from './levels';
import { createParticleSystems } from './particles';
import { WorkshopAudio } from './audio';
import { deleteSavedMachine, listSavedMachines, saveMachineToStorage } from './storage';
import type { SavedMachine } from './storage';

// ============================================================================
// STYLES & DOM LAYOUT
// ============================================================================
const style = document.createElement('style');
style.textContent = `
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  html, body, #app {
    width: 100%;
    height: 100%;
    overflow: hidden;
    background: #120f15;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    color: #f6e6c8;
    user-select: none;
  }
  canvas { display: block; width: 100%; height: 100%; cursor: crosshair; }

  .ui-panel {
    background: rgba(20, 15, 13, 0.82);
    border: 1px solid rgba(226, 174, 74, 0.36);
    backdrop-filter: blur(8px);
    box-shadow: 0 8px 24px rgba(0, 0, 0, 0.48);
  }

  /* Top-left Level Bar */
  .top-left {
    position: fixed;
    top: 0.7rem;
    left: 0.75rem;
    z-index: 20;
    display: flex;
    flex-direction: column;
    gap: 0.35rem;
    max-width: calc(100vw - 360px);
  }
  .brand-row {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    flex-wrap: wrap;
  }
  .brand-title {
    font-family: Georgia, serif;
    font-size: 0.95rem;
    font-weight: 700;
    color: #f3c460;
    letter-spacing: 0.04em;
    padding: 0.3rem 0.65rem;
    border-radius: 8px;
  }
  .mode-tabs {
    display: flex;
    gap: 0.28rem;
  }
  .mode-btn {
    border: 1px solid rgba(226, 174, 74, 0.34);
    background: rgba(24, 17, 14, 0.82);
    color: #e4cfa9;
    padding: 0.28rem 0.62rem;
    border-radius: 7px;
    font-size: 0.74rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;
  }
  .mode-btn:hover { border-color: #f3c460; color: #fff4dd; }
  .mode-btn.active {
    background: linear-gradient(180deg, #27b46a, #177b47);
    color: #071f12;
    border-color: #79f7b5;
  }
  .level-tabs {
    display: flex;
    gap: 0.3rem;
    flex-wrap: wrap;
  }
  .tab-btn {
    border: 1px solid rgba(226, 174, 74, 0.3);
    background: rgba(24, 17, 14, 0.78);
    color: #e6d3b1;
    padding: 0.3rem 0.62rem;
    border-radius: 7px;
    font-size: 0.75rem;
    font-weight: 600;
    cursor: pointer;
    transition: all 0.15s ease;
  }
  .tab-btn:hover { border-color: #f3c460; color: #fff4dd; }
  .tab-btn.active {
    background: linear-gradient(180deg, #d69d36, #9e6b1d);
    color: #16100a;
    border-color: #ffde8a;
  }
  .level-tagline {
    font-size: 0.76rem;
    color: rgba(242, 224, 190, 0.86);
    text-shadow: 0 1px 6px rgba(0, 0, 0, 0.9);
    padding-left: 0.2rem;
  }

  /* Left Vertical Floor Selector */
  .floor-rail {
    position: fixed;
    left: 0.75rem;
    top: 50%;
    transform: translateY(-50%);
    z-index: 20;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.25rem;
    padding: 0.45rem 0.38rem;
    border-radius: 11px;
  }
  .floor-label {
    font-size: 0.62rem;
    text-transform: uppercase;
    letter-spacing: 0.12em;
    color: #d9ac55;
    margin-bottom: 0.1rem;
  }
  .floor-btn {
    width: 2.35rem;
    height: 1.75rem;
    border-radius: 6px;
    border: 1px solid rgba(226, 174, 74, 0.26);
    background: rgba(34, 24, 19, 0.75);
    color: #dcc6a0;
    font-size: 0.74rem;
    font-weight: 700;
    cursor: pointer;
    transition: all 0.15s ease;
  }
  .floor-btn:hover { border-color: #f4c868; color: #fff; }
  .floor-btn.active {
    background: linear-gradient(180deg, #e5b24c, #aa7422);
    color: #171009;
    border-color: #ffe399;
    box-shadow: 0 0 12px rgba(240, 186, 72, 0.45);
  }
  .floor-keys {
    font-size: 0.6rem;
    color: rgba(220, 198, 160, 0.65);
    margin-top: 0.1rem;
  }

  /* Right Action Cluster (compact 2-col tool grid neatly under the top-right Advent Badge) */
  .right-actions {
    position: fixed;
    top: 2.55rem;
    right: 0.75rem;
    z-index: 20;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.32rem;
    width: 196px;
  }
  .action-btn {
    border: 1px solid rgba(226, 174, 74, 0.36);
    background: rgba(24, 18, 15, 0.84);
    color: #f4e2c2;
    padding: 0.38rem 0.48rem;
    border-radius: 7px;
    font-size: 0.7rem;
    font-weight: 600;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.25rem;
    transition: all 0.15s ease;
    white-space: nowrap;
  }
  .action-btn:hover { border-color: #f6c968; background: rgba(45, 32, 22, 0.9); }
  .action-btn:disabled { opacity: 0.38; cursor: not-allowed; }
  .action-btn.primary {
    grid-column: 1 / -1;
    background: linear-gradient(180deg, #27b46a, #177b47);
    border-color: #6ef5ae;
    color: #071f12;
    font-weight: 800;
    font-size: 0.82rem;
    padding: 0.52rem 0.7rem;
    box-shadow: 0 4px 16px rgba(34, 190, 108, 0.35);
  }
  .action-btn.primary:hover { filter: brightness(1.08); }
  .action-btn.running {
    background: linear-gradient(180deg, #d84b3a, #96261b);
    border-color: #ff9c8e;
    color: #fff3f0;
  }
  .action-btn.toggled {
    background: rgba(226, 171, 62, 0.25);
    border-color: #ffd573;
    color: #ffe8ad;
  }
  .kbd {
    font-size: 0.64rem;
    padding: 0.08rem 0.32rem;
    border-radius: 4px;
    background: rgba(0, 0, 0, 0.35);
    border: 1px solid rgba(255, 255, 255, 0.18);
    color: inherit;
    opacity: 0.85;
  }

  /* Bottom Piece Palette Dock */
  .palette-wrap {
    position: fixed;
    left: 50%;
    bottom: 0.65rem;
    transform: translateX(-50%);
    z-index: 20;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.3rem;
    max-width: calc(100vw - 1.5rem);
  }
  .palette-info {
    font-size: 0.72rem;
    color: rgba(244, 224, 185, 0.88);
    background: rgba(16, 12, 10, 0.76);
    padding: 0.22rem 0.7rem;
    border-radius: 999px;
    border: 1px solid rgba(226, 174, 74, 0.25);
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
    max-width: 92vw;
  }
  .palette-dock {
    display: flex;
    align-items: stretch;
    gap: 0.32rem;
    padding: 0.38rem 0.45rem;
    border-radius: 12px;
    overflow-x: auto;
    max-width: 96vw;
  }
  .piece-btn {
    position: relative;
    flex: 0 0 auto;
    min-width: 58px;
    padding: 0.32rem 0.34rem;
    border-radius: 8px;
    border: 1px solid rgba(226, 174, 74, 0.26);
    background: rgba(34, 25, 20, 0.85);
    color: #ebd7b3;
    cursor: pointer;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 0.12rem;
    transition: all 0.14s ease;
  }
  .piece-btn.relay {
    border-color: rgba(235, 134, 68, 0.58);
    background: rgba(52, 27, 18, 0.88);
    padding-top: 0.55rem;
  }
  .piece-btn.relay::after {
    content: 'RELAY';
    position: absolute;
    top: 2px;
    left: 50%;
    transform: translateX(-50%);
    font-size: 0.42rem;
    font-weight: 800;
    letter-spacing: 0.06em;
    padding: 0.03rem 0.24rem;
    border-radius: 3px;
    background: #c9582b;
    color: #fff2e6;
  }
  .piece-btn:hover {
    border-color: #f6c968;
    transform: translateY(-2px);
    background: rgba(54, 38, 26, 0.92);
  }
  .piece-btn.active {
    background: linear-gradient(180deg, #e5b24c, #a46e1e);
    color: #160f09;
    border-color: #ffe8a3;
    box-shadow: 0 0 14px rgba(238, 182, 68, 0.42);
  }
  .piece-btn:disabled {
    opacity: 0.36;
    cursor: not-allowed;
    transform: none;
  }
  .piece-icon {
    font-size: 1.0rem;
    line-height: 1.1;
    font-weight: 700;
  }
  .piece-name {
    font-size: 0.6rem;
    font-weight: 700;
    white-space: nowrap;
  }

  /* Victory & Status Banner */
  .banner {
    position: fixed;
    top: 6.4rem;
    left: 50%;
    transform: translateX(-50%);
    z-index: 30;
    padding: 0.75rem 1.25rem;
    border-radius: 12px;
    display: none;
    align-items: center;
    gap: 0.85rem;
  }
  .banner.show { display: flex; }
  .banner.victory {
    background: rgba(16, 42, 27, 0.92);
    border: 1px solid #62f2a2;
    box-shadow: 0 10px 32px rgba(0, 0, 0, 0.55);
  }
  .banner.warn {
    background: rgba(48, 22, 18, 0.9);
    border: 1px solid #f08a65;
  }
  .banner-text {
    display: flex;
    flex-direction: column;
    gap: 0.12rem;
  }
  .banner-title { font-family: Georgia, serif; font-size: 1rem; font-weight: 700; color: #ffe38f; }
  .banner-sub { font-size: 0.75rem; color: #e2d5be; }

  /* Save / Load Browser Storage Modal */
  .modal-backdrop {
    position: fixed;
    inset: 0;
    z-index: 40;
    background: rgba(8, 6, 10, 0.62);
    backdrop-filter: blur(4px);
    display: none;
    align-items: center;
    justify-content: center;
    padding: 1rem;
  }
  .modal-backdrop.open { display: flex; }
  .modal-card {
    width: min(430px, 94vw);
    max-height: 78vh;
    border-radius: 13px;
    padding: 1rem 1.1rem;
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
  }
  .modal-head {
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .modal-title {
    font-family: Georgia, serif;
    font-size: 1.02rem;
    font-weight: 700;
    color: #f3c460;
  }
  .modal-close {
    border: 1px solid rgba(226, 174, 74, 0.35);
    background: rgba(32, 22, 18, 0.85);
    color: #f4e2c2;
    width: 1.75rem;
    height: 1.75rem;
    border-radius: 6px;
    cursor: pointer;
    font-size: 0.85rem;
  }
  .modal-close:hover { border-color: #f6c968; }
  .save-form {
    display: flex;
    gap: 0.45rem;
  }
  .save-input {
    flex: 1;
    min-width: 0;
    padding: 0.48rem 0.65rem;
    border-radius: 7px;
    border: 1px solid rgba(226, 174, 74, 0.42);
    background: rgba(12, 9, 8, 0.9);
    color: #fff2d6;
    font-size: 0.8rem;
    outline: none;
  }
  .save-input:focus { border-color: #ffd573; }
  .saves-list {
    display: flex;
    flex-direction: column;
    gap: 0.4rem;
    overflow-y: auto;
    max-height: 44vh;
    padding-right: 0.15rem;
  }
  .save-row {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    padding: 0.48rem 0.62rem;
    border-radius: 8px;
    border: 1px solid rgba(226, 174, 74, 0.24);
    background: rgba(34, 24, 19, 0.78);
  }
  .save-meta {
    display: flex;
    flex-direction: column;
    gap: 0.1rem;
    min-width: 0;
  }
  .save-name {
    font-size: 0.8rem;
    font-weight: 700;
    color: #ffe8ba;
    white-space: nowrap;
    overflow: hidden;
    text-overflow: ellipsis;
  }
  .save-sub {
    font-size: 0.68rem;
    color: rgba(226, 206, 170, 0.72);
  }
  .save-row-actions {
    display: flex;
    gap: 0.3rem;
    flex: none;
  }
  .saves-empty {
    font-size: 0.78rem;
    color: rgba(226, 206, 170, 0.68);
    text-align: center;
    padding: 0.8rem 0.5rem;
  }
  .toast-msg {
    position: fixed;
    left: 50%;
    bottom: 6.1rem;
    transform: translateX(-50%);
    z-index: 45;
    padding: 0.4rem 0.85rem;
    border-radius: 999px;
    background: rgba(16, 42, 27, 0.92);
    border: 1px solid #62f2a2;
    color: #eafff2;
    font-size: 0.75rem;
    font-weight: 600;
    pointer-events: none;
    opacity: 0;
    transition: opacity 0.25s ease;
  }
  .toast-msg.show { opacity: 1; }
`;
document.head.appendChild(style);

const app = document.querySelector<HTMLElement>('#app');
if (!app) throw new Error('Missing #app in index.html');
app.textContent = '';

// ============================================================================
// THREE.JS RENDERER, SCENE, LIGHTING & ORBIT CONTROLS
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
renderer.toneMappingExposure = 1.15;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x141219);
scene.fog = new THREE.FogExp2(0x141219, 0.014);

const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.52;

// Warm toy-workshop illumination + cool blue moonlight fill
scene.add(new THREE.HemisphereLight(0x9ec0f5, 0x5c361d, 0.95));

const keyLight = new THREE.DirectionalLight(0xffe1b0, 1.9);
keyLight.position.set(12, 22, 14);
keyLight.castShadow = true;
keyLight.shadow.mapSize.set(2048, 2048);
keyLight.shadow.camera.near = 2;
keyLight.shadow.camera.far = 52;
keyLight.shadow.camera.left = -14;
keyLight.shadow.camera.right = 14;
keyLight.shadow.camera.top = 14;
keyLight.shadow.camera.bottom = -14;
keyLight.shadow.bias = -0.0005;
scene.add(keyLight);

const rimLight = new THREE.DirectionalLight(0x7ca7eb, 0.95);
rimLight.position.set(-14, 14, -12);
scene.add(rimLight);

const warmGlow = new THREE.PointLight(0xffa43c, 28, 30, 1.4);
warmGlow.position.set(0, 8, 0);
scene.add(warmGlow);

const camera = new THREE.PerspectiveCamera(44, window.innerWidth / window.innerHeight, 0.15, 120);
camera.position.set(13.5, 13.5, 15.5);

const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.maxPolarAngle = Math.PI * 0.475;
controls.minDistance = 4.5;
controls.maxDistance = 30;
controls.target.set(0, 1.4, 0);
controls.mouseButtons = {
  LEFT: THREE.MOUSE.ROTATE,
  MIDDLE: THREE.MOUSE.ROTATE,
  RIGHT: THREE.MOUSE.PAN,
};
// Prevent browser middle-click autoscroll icon so middle-mouse drag smoothly rotates the 3D scene
renderer.domElement.addEventListener('mousedown', (e) => {
  if (e.button === 1) e.preventDefault();
});

// ============================================================================
// CORE ENGINE OBJECTS (WORKSHOP, PHYSICS, PARTICLES, AUDIO, MARBLE)
// ============================================================================
const mats = createWorkshopMaterials();
const workshop = buildWorkshopArena(mats);
scene.add(workshop.group);

const particles = createParticleSystems();
scene.add(particles.group);

const audio = new WorkshopAudio();

const world = new CANNON.World({
  gravity: new CANNON.Vec3(0, GRAVITY_Y, 0),
});
world.broadphase = new CANNON.SAPBroadphase(world);
world.allowSleep = false;

const marblePhysMat = new CANNON.Material('marble');
const trackPhysMat = new CANNON.Material('track');
const bouncyPhysMat = new CANNON.Material('bouncy');
const dominoPhysMat = new CANNON.Material('domino');

world.addContactMaterial(
  new CANNON.ContactMaterial(marblePhysMat, trackPhysMat, {
    friction: 0.18,
    restitution: 0.22,
  }),
);
world.addContactMaterial(
  new CANNON.ContactMaterial(marblePhysMat, bouncyPhysMat, {
    friction: 0.08,
    restitution: 0.85,
  }),
);
world.addContactMaterial(
  new CANNON.ContactMaterial(marblePhysMat, dominoPhysMat, {
    friction: 0.06,
    restitution: 0.02,
  }),
);
world.addContactMaterial(
  new CANNON.ContactMaterial(dominoPhysMat, trackPhysMat, {
    friction: 0.5,
    restitution: 0.08,
  }),
);

// Solid workbench tabletop floor collider (so marbles falling off low tracks bounce on the table first!)
const tableBody = new CANNON.Body({
  mass: 0,
  material: trackPhysMat,
  position: new CANNON.Vec3(0, -0.275, 0),
});
tableBody.addShape(new CANNON.Box(new CANNON.Vec3(8.5, 0.275, 8.5)));
world.addBody(tableBody);

// The Crimson-and-Brass Clockwork Toy Marble
const marbleGroup = new THREE.Group();
const marbleSphere = new THREE.Mesh(
  new THREE.SphereGeometry(MARBLE_RADIUS, 26, 22),
  mats.crimsonEnamel,
);
marbleSphere.castShadow = true;
marbleGroup.add(marbleSphere);

const marbleBand = new THREE.Mesh(
  new THREE.TorusGeometry(MARBLE_RADIUS + 0.005, 0.025, 8, 24),
  mats.brightBrass,
);
marbleBand.rotation.x = Math.PI / 2;
marbleGroup.add(marbleBand);

const marbleBand2 = new THREE.Mesh(
  new THREE.TorusGeometry(MARBLE_RADIUS + 0.005, 0.02, 8, 24),
  mats.brass,
);
marbleGroup.add(marbleBand2);

const marbleLight = new THREE.PointLight(0xffcb66, 5.5, 5.5, 1.8);
marbleLight.position.set(0, 0.35, 0);
marbleGroup.add(marbleLight);
marbleGroup.visible = false;
scene.add(marbleGroup);

const marbleBody = new CANNON.Body({
  mass: 1.4,
  material: marblePhysMat,
  shape: new CANNON.Sphere(MARBLE_RADIUS),
  linearDamping: 0.03,
  angularDamping: 0.05,
});
marbleBody.type = CANNON.Body.KINEMATIC;
marbleBody.position.set(0, -20, 0);
world.addBody(marbleBody);

// Container for all placed piece 3D groups + spent relay marbles
const piecesGroup = new THREE.Group();
scene.add(piecesGroup);

const spentMarblesGroup = new THREE.Group();
scene.add(spentMarblesGroup);

function spawnSpentMarbleAt(pos: THREE.Vector3, quat: THREE.Quaternion): THREE.Group {
  const clone = new THREE.Group();
  clone.position.copy(pos);
  clone.quaternion.copy(quat);
  const s = new THREE.Mesh(new THREE.SphereGeometry(MARBLE_RADIUS, 20, 16), mats.crimsonEnamel);
  s.castShadow = true;
  clone.add(s);
  const b = new THREE.Mesh(
    new THREE.TorusGeometry(MARBLE_RADIUS + 0.005, 0.024, 8, 20),
    mats.brightBrass,
  );
  b.rotation.x = Math.PI / 2;
  clone.add(b);
  spentMarblesGroup.add(clone);
  return clone;
}

// ============================================================================
// GAME & EDITOR STATE
// ============================================================================
type SimMode = 'build' | 'running' | 'victory' | 'failed';

interface KinematicRide {
  kind: 'lift' | 'corkscrew' | 'domino_relay' | 'pendulum_relay' | 'seesaw_relay' | 'pulley_relay';
  rt: PieceRuntime;
  elapsed: number;
  duration: number;
  parkedMarble?: THREE.Group;
}

let simMode: SimMode = 'build';
let currentLevel: LevelDef = LEVELS[0]!;
let activeFloor = 1; // 0..5 (displayed Floor 1..6)
let selectedTool: PieceType | 'erase' | 'move' = 'straight';
let selectedRot: Rotation = 3; // Facing +X by default
let selectedSpinDir: 1 | -1 = -1; // Cog 90° spin: -1 = CCW, +1 = CW
let followCam = true;
let simTime = 0;
let airborneUntil = 0;
let activeRide: KinematicRide | null = null;
let hoverCell: { gx: number; gz: number } | null = null;
let ghostObj: THREE.Group | null = null;
let ghostKey = '';

// Currently lifted piece while using the Move tool (M)
let movingPiece: {
  original: PlacedPiece;
  snapshotBeforeLift: PlacedPiece[];
} | null = null;

// Undo history stack (stores board snapshots before each edit)
const MAX_UNDO = 60;
const undoStack: PlacedPiece[][] = [];

function snapshotBoard(): PlacedPiece[] {
  return Array.from(placedMap.values()).map((rt) => ({ ...rt.placed }));
}

function pushUndoSnapshot(snap?: PlacedPiece[]): void {
  undoStack.push(snap ?? snapshotBoard());
  if (undoStack.length > MAX_UNDO) undoStack.shift();
  updateUndoBtn();
}

function restoreBoardSnapshot(snap: PlacedPiece[]): void {
  clearAllPieces();
  for (const p of snap) {
    placePieceOnBoard({ ...p });
  }
}

const placedMap = new Map<string, PieceRuntime>();
const bumperBodyMap = new Map<number, PieceRuntime>();

function getOccupiedCells(type: PieceType, gx: number, gy: number, gz: number): Array<[number, number, number]> {
  const def = PIECE_DEF_MAP.get(type);
  const span = def ? def.verticalSpan : 1;
  const cells: Array<[number, number, number]> = [];
  for (let dy = 0; dy < span; dy++) {
    cells.push([gx, gy + dy, gz]);
  }
  return cells;
}

function findPieceOccupying(gx: number, gy: number, gz: number): PieceRuntime | null {
  for (const rt of placedMap.values()) {
    const cells = getOccupiedCells(rt.placed.type, rt.placed.gx, rt.placed.gy, rt.placed.gz);
    for (const [cx, cy, cz] of cells) {
      if (cx === gx && cy === gy && cz === gz) return rt;
    }
  }
  return null;
}

function canPlaceAt(type: PieceType, gx: number, gy: number, gz: number): boolean {
  const def = PIECE_DEF_MAP.get(type);
  if (!def) return false;
  if (def.unique && !currentLevel.allowMoveEndpoints) return false;

  const cells = getOccupiedCells(type, gx, gy, gz);
  for (const [cx, cy, cz] of cells) {
    if (!inBounds(cx, cy, cz)) return false;
    const occ = findPieceOccupying(cx, cy, cz);
    if (occ) {
      // Allow replacing the same unique endpoint if endpoints are movable
      if (!(def.unique && occ.placed.type === type && !occ.placed.locked)) {
        return false;
      }
    }
  }
  return true;
}

function removePieceRuntime(rt: PieceRuntime): void {
  piecesGroup.remove(rt.group);
  for (const b of rt.bodies) {
    world.removeBody(b);
  }
  if (rt.bumperBodyId !== undefined) {
    bumperBodyMap.delete(rt.bumperBodyId);
  }
  placedMap.delete(cellKey(rt.placed.gx, rt.placed.gy, rt.placed.gz));
}

function placePieceOnBoard(placed: PlacedPiece): PieceRuntime {
  const def = PIECE_DEF_MAP.get(placed.type);
  if (def?.unique) {
    for (const existing of placedMap.values()) {
      if (existing.placed.type === placed.type) {
        removePieceRuntime(existing);
      }
    }
  }
  const rt = instantiatePiece(placed, world, mats, {
    track: trackPhysMat,
    bouncy: bouncyPhysMat,
    domino: dominoPhysMat,
  });
  piecesGroup.add(rt.group);
  placedMap.set(cellKey(placed.gx, placed.gy, placed.gz), rt);
  if (rt.bumperBodyId !== undefined) {
    bumperBodyMap.set(rt.bumperBodyId, rt);
  }
  return rt;
}

function clearNonLockedPieces(): void {
  for (const rt of Array.from(placedMap.values())) {
    if (!rt.placed.locked) removePieceRuntime(rt);
  }
}

function clearAllPieces(): void {
  for (const rt of Array.from(placedMap.values())) {
    removePieceRuntime(rt);
  }
}

// ============================================================================
// BUILD HUD CONTROLS
// ============================================================================
const topLeft = document.createElement('div');
topLeft.className = 'top-left';
topLeft.innerHTML = `
  <div class="brand-row">
    <div class="ui-panel brand-title">Goldberg’s Toy Factory</div>
    <div class="mode-tabs" id="mode-tabs"></div>
  </div>
  <div class="level-tabs" id="level-tabs"></div>
  <div class="level-tagline" id="level-tagline"></div>
`;
app.appendChild(topLeft);

const modeTabsEl = topLeft.querySelector<HTMLElement>('#mode-tabs')!;
const levelTabsEl = topLeft.querySelector<HTMLElement>('#level-tabs')!;
const taglineEl = topLeft.querySelector<HTMLElement>('#level-tagline')!;

// Left Vertical Floor Selector (Floor 6 down to Floor 1)
const floorRail = document.createElement('div');
floorRail.className = 'ui-panel floor-rail';
floorRail.innerHTML = `<div class="floor-label">Floor</div>`;
const floorButtons: HTMLButtonElement[] = [];
for (let fl = MAX_LEVELS - 1; fl >= 0; fl--) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'floor-btn';
  btn.textContent = `F${fl + 1}`;
  btn.title = `Build on Floor ${fl + 1} (Q / E)`;
  btn.addEventListener('click', () => {
    audio.unlock();
    setActiveFloor(fl);
    audio.playTick(560 + fl * 90);
  });
  floorRail.appendChild(btn);
  floorButtons[fl] = btn;
}
const floorHint = document.createElement('div');
floorHint.className = 'floor-keys';
floorHint.textContent = '1–6 · Q/E';
floorRail.appendChild(floorHint);
app.appendChild(floorRail);

// Right Action Buttons (compact 2-col layout under Release)
const rightActions = document.createElement('div');
rightActions.className = 'right-actions';

const runBtn = document.createElement('button');
runBtn.type = 'button';
runBtn.className = 'action-btn primary';
runBtn.innerHTML = `<span>▶ Release</span><span class="kbd">Space</span>`;

const rotBtn = document.createElement('button');
rotBtn.type = 'button';
rotBtn.className = 'action-btn';
rotBtn.title = 'Rotate piece 90° clockwise (R)';
rotBtn.innerHTML = `<span>↻ Rotate</span><span class="kbd">R</span>`;

const moveBtn = document.createElement('button');
moveBtn.type = 'button';
moveBtn.className = 'action-btn';
moveBtn.title = 'Pick up and relocate any placed piece, including Start & Goal (M)';
moveBtn.innerHTML = `<span>✥ Move</span><span class="kbd">M</span>`;

const eraseBtn = document.createElement('button');
eraseBtn.type = 'button';
eraseBtn.className = 'action-btn';
eraseBtn.title = 'Erase pieces (X or Right-Click)';
eraseBtn.innerHTML = `<span>✕ Erase</span><span class="kbd">X</span>`;

const undoBtn = document.createElement('button');
undoBtn.type = 'button';
undoBtn.className = 'action-btn';
undoBtn.title = 'Undo last edit (Ctrl+Z)';
undoBtn.innerHTML = `<span>↶ Undo</span><span class="kbd">^Z</span>`;
undoBtn.disabled = true;

const flipBtn = document.createElement('button');
flipBtn.type = 'button';
flipBtn.className = 'action-btn';
flipBtn.title = 'Reverse Cog 90° spin direction (or hover a placed Cog and press F)';
flipBtn.innerHTML = `<span>⇄ Spin</span><span class="kbd">CCW</span>`;

const clearBtn = document.createElement('button');
clearBtn.type = 'button';
clearBtn.className = 'action-btn';
clearBtn.title = 'Clear removable tracks (keeps Start & Goal)';
clearBtn.innerHTML = `<span>↺ Clear</span>`;

const followBtn = document.createElement('button');
followBtn.type = 'button';
followBtn.className = 'action-btn toggled';
followBtn.title = 'Toggle 3rd-person marble Follow Cam';
followBtn.innerHTML = `<span>🎥 Cam</span><span class="kbd">On</span>`;

const muteBtn = document.createElement('button');
muteBtn.type = 'button';
muteBtn.className = 'action-btn';
muteBtn.title = 'Toggle sound effects';
muteBtn.innerHTML = `<span>🔊 SFX</span><span class="kbd">On</span>`;

const saveBtn = document.createElement('button');
saveBtn.type = 'button';
saveBtn.className = 'action-btn';
saveBtn.title = 'Save current machine to browser storage';
saveBtn.innerHTML = `<span>💾 Save</span>`;

const loadBtn = document.createElement('button');
loadBtn.type = 'button';
loadBtn.className = 'action-btn';
loadBtn.title = 'Load a saved machine from browser storage';
loadBtn.innerHTML = `<span>📂 Load</span><span class="kbd">0</span>`;

rightActions.append(
  runBtn,
  rotBtn,
  moveBtn,
  eraseBtn,
  undoBtn,
  flipBtn,
  clearBtn,
  followBtn,
  muteBtn,
  saveBtn,
  loadBtn,
);
app.appendChild(rightActions);

// Bottom Piece Palette Dock
const paletteWrap = document.createElement('div');
paletteWrap.className = 'palette-wrap';
const paletteInfoEl = document.createElement('div');
paletteInfoEl.className = 'palette-info';
const paletteDock = document.createElement('div');
paletteDock.className = 'ui-panel palette-dock';
paletteWrap.append(paletteInfoEl, paletteDock);
app.appendChild(paletteWrap);

const pieceButtons = new Map<PieceType, HTMLButtonElement>();
for (const def of PIECE_CATALOG) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = def.isRelay ? 'piece-btn relay' : 'piece-btn';
  btn.innerHTML = `<span class="piece-icon">${def.badge}</span><span class="piece-name">${def.shortName}</span>`;
  btn.title = `${def.name}: ${def.hint}`;
  btn.addEventListener('click', () => {
    audio.unlock();
    selectTool(def.type);
    audio.playTick(760);
  });
  paletteDock.appendChild(btn);
  pieceButtons.set(def.type, btn);
}

// Victory / Status Banner
const bannerEl = document.createElement('div');
bannerEl.className = 'banner';
bannerEl.innerHTML = `
  <div class="banner-text">
    <div class="banner-title" id="banner-title"></div>
    <div class="banner-sub" id="banner-sub"></div>
  </div>
  <button type="button" class="action-btn primary" id="banner-next" style="width:auto">Next Level →</button>
  <button type="button" class="action-btn" id="banner-edit" style="width:auto">Back to Build</button>
`;
app.appendChild(bannerEl);
const bannerTitleEl = bannerEl.querySelector<HTMLElement>('#banner-title')!;
const bannerSubEl = bannerEl.querySelector<HTMLElement>('#banner-sub')!;
const bannerNextBtn = bannerEl.querySelector<HTMLButtonElement>('#banner-next')!;
const bannerEditBtn = bannerEl.querySelector<HTMLButtonElement>('#banner-edit')!;

// Save / Load Modal & Toast
const toastEl = document.createElement('div');
toastEl.className = 'toast-msg';
app.appendChild(toastEl);
let toastTimer: number | undefined;
function showToast(msg: string): void {
  toastEl.textContent = msg;
  toastEl.classList.add('show');
  if (toastTimer !== undefined) window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => toastEl.classList.remove('show'), 2600);
}

const modalBackdrop = document.createElement('div');
modalBackdrop.className = 'modal-backdrop';
modalBackdrop.innerHTML = `
  <div class="ui-panel modal-card" role="dialog" aria-modal="true" aria-label="Save or Load Machine">
    <div class="modal-head">
      <div class="modal-title" id="modal-title">Saved Machines</div>
      <button type="button" class="modal-close" id="modal-close" aria-label="Close">✕</button>
    </div>
    <form class="save-form" id="save-form">
      <input class="save-input" id="save-name-input" type="text" maxlength="40" placeholder="Machine name..." />
      <button type="submit" class="action-btn primary" style="grid-column:auto;padding:0.42rem 0.78rem;font-size:0.76rem">Save</button>
    </form>
    <div class="saves-list" id="saves-list"></div>
  </div>
`;
app.appendChild(modalBackdrop);
const modalTitleEl = modalBackdrop.querySelector<HTMLElement>('#modal-title')!;
const modalCloseBtn = modalBackdrop.querySelector<HTMLButtonElement>('#modal-close')!;
const saveFormEl = modalBackdrop.querySelector<HTMLFormElement>('#save-form')!;
const saveInputEl = modalBackdrop.querySelector<HTMLInputElement>('#save-name-input')!;
const savesListEl = modalBackdrop.querySelector<HTMLElement>('#saves-list')!;
let lastSavedName = '';

function updateLoadBadge(): void {
  const count = listSavedMachines().length;
  loadBtn.innerHTML = `<span>📂 Load</span><span class="kbd">${count}</span>`;
}

function closeStorageModal(): void {
  modalBackdrop.classList.remove('open');
}

function loadSavedMachineEntry(entry: SavedMachine): void {
  if (movingPiece) cancelActiveMove();
  stopSimulation();
  pushUndoSnapshot();
  clearAllPieces();
  for (const p of entry.pieces) {
    placePieceOnBoard(createPlacedPiece(p.type, p.gx, p.gy, p.gz, p.rot, false, p.spinDir));
  }
  lastSavedName = entry.name;
  setActiveFloor(entry.activeFloor);
  taglineEl.textContent = `Loaded saved machine “${entry.name}” (${entry.pieces.length} pieces) — edit freely or press Release!`;
  closeStorageModal();
  audio.playPlace();
  showToast(`Loaded “${entry.name}” (${entry.pieces.length} pieces)`);
}

function renderSavesList(): void {
  const saves = listSavedMachines();
  updateLoadBadge();
  savesListEl.innerHTML = '';
  if (saves.length === 0) {
    const empty = document.createElement('div');
    empty.className = 'saves-empty';
    empty.textContent = 'No machines saved in this browser yet. Enter a name above and click Save!';
    savesListEl.appendChild(empty);
    return;
  }
  for (const entry of saves) {
    const row = document.createElement('div');
    row.className = 'save-row';

    const meta = document.createElement('div');
    meta.className = 'save-meta';
    const nameEl = document.createElement('div');
    nameEl.className = 'save-name';
    nameEl.textContent = entry.name;
    const subEl = document.createElement('div');
    subEl.className = 'save-sub';
    const when = new Date(entry.savedAt).toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
    });
    subEl.textContent = `${entry.pieces.length} pieces · ${when}`;
    meta.append(nameEl, subEl);

    const actions = document.createElement('div');
    actions.className = 'save-row-actions';

    const loadItemBtn = document.createElement('button');
    loadItemBtn.type = 'button';
    loadItemBtn.className = 'action-btn toggled';
    loadItemBtn.textContent = 'Load';
    loadItemBtn.addEventListener('click', () => {
      audio.unlock();
      loadSavedMachineEntry(entry);
    });

    const delItemBtn = document.createElement('button');
    delItemBtn.type = 'button';
    delItemBtn.className = 'action-btn';
    delItemBtn.title = `Delete ${entry.name}`;
    delItemBtn.textContent = '✕';
    delItemBtn.addEventListener('click', () => {
      audio.unlock();
      deleteSavedMachine(entry.id);
      audio.playRemove();
      renderSavesList();
    });

    actions.append(loadItemBtn, delItemBtn);
    row.append(meta, actions);
    savesListEl.appendChild(row);
  }
}

function openStorageModal(mode: 'save' | 'load'): void {
  if (movingPiece) cancelActiveMove();
  if (simMode !== 'build') stopSimulation();
  audio.unlock();
  modalTitleEl.textContent = mode === 'save' ? 'Save Machine to Browser' : 'Load Saved Machine';
  const saves = listSavedMachines();
  saveInputEl.value = lastSavedName || `My Machine ${saves.length + 1}`;
  renderSavesList();
  modalBackdrop.classList.add('open');
  if (mode === 'save') {
    saveInputEl.focus();
    saveInputEl.select();
  }
}

modalCloseBtn.addEventListener('click', closeStorageModal);
saveInputEl.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') closeStorageModal();
});
modalBackdrop.addEventListener('click', (e) => {
  if (e.target === modalBackdrop) closeStorageModal();
});
saveFormEl.addEventListener('submit', (e) => {
  e.preventDefault();
  audio.unlock();
  const saved = saveMachineToStorage(saveInputEl.value, snapshotBoard(), activeFloor);
  if (saved) {
    lastSavedName = saved.name;
    audio.playPlace();
    renderSavesList();
    showToast(`Saved “${saved.name}” (${saved.pieces.length} pieces)`);
    closeStorageModal();
  } else {
    showToast('Could not write to browser storage');
  }
});
saveBtn.addEventListener('click', () => openStorageModal('save'));
loadBtn.addEventListener('click', () => openStorageModal('load'));
updateLoadBadge();

function hideBanner(): void {
  bannerEl.className = 'banner';
}

function showVictoryBanner(): void {
  bannerEl.className = 'banner victory show';
  bannerTitleEl.textContent = '★ Toy Delivered!';
  bannerSubEl.textContent = `Completed ${currentLevel.name} with ${placedMap.size} contraption pieces.`;
  const catLevels = LEVELS.filter((l) => l.category === currentLevel.category);
  const idx = catLevels.findIndex((l) => l.id === currentLevel.id);
  const hasNext = idx >= 0 && idx < catLevels.length - 1;
  bannerNextBtn.style.display = hasNext ? 'inline-flex' : 'none';
  bannerNextBtn.textContent =
    currentLevel.category === 'prebuilt' ? 'Next Machine →' : 'Next Level →';
}

function showFailedBanner(msg: string): void {
  bannerEl.className = 'banner warn show';
  bannerTitleEl.textContent = 'Marble Lost!';
  bannerSubEl.textContent = msg;
  bannerNextBtn.style.display = 'none';
}

// ============================================================================
// UI SYNC & GHOST PREVIEW
// ============================================================================
function updateUndoBtn(): void {
  undoBtn.disabled = simMode !== 'build' || undoStack.length === 0;
}

function cancelActiveMove(): void {
  if (!movingPiece) return;
  placePieceOnBoard({ ...movingPiece.original });
  movingPiece = null;
  refreshGhost();
  updatePaletteInfo();
}

function performUndo(): void {
  if (simMode !== 'build') return;
  if (movingPiece) {
    cancelActiveMove();
    audio.playTick(540);
    return;
  }
  const prev = undoStack.pop();
  if (!prev) return;
  audio.unlock();
  restoreBoardSnapshot(prev);
  audio.playRemove();
  updateUndoBtn();
  refreshGhost();
  updatePaletteInfo();
}

function updatePaletteInfo(): void {
  const isBuild = simMode === 'build';
  paletteDock.style.opacity = isBuild ? '1' : '0.42';
  paletteDock.style.pointerEvents = isBuild ? 'auto' : 'none';
  floorRail.style.opacity = isBuild ? '1' : '0.45';
  floorRail.style.pointerEvents = isBuild ? 'auto' : 'none';
  rotBtn.disabled = !isBuild;
  moveBtn.disabled = !isBuild;
  flipBtn.disabled = !isBuild;
  eraseBtn.disabled = !isBuild;
  updateUndoBtn();

  if (simMode === 'running') {
    paletteInfoEl.textContent =
      'Simulation running — Middle/Left-Drag: Orbit · Scroll: Zoom · Space: Build Mode';
    return;
  }
  if (movingPiece) {
    const def = PIECE_DEF_MAP.get(movingPiece.original.type);
    paletteInfoEl.textContent = `Moving ${def?.name ?? 'piece'} — Click a cell to place · 1–6: Floor · R: Rotate · Esc/Right-Click: Cancel`;
    return;
  }
  if (selectedTool === 'move') {
    paletteInfoEl.textContent =
      'Move Tool — Click any placed piece (including Start & Goal!) to pick up and relocate · Middle-Drag: Orbit';
    return;
  }
  if (selectedTool === 'erase') {
    paletteInfoEl.textContent =
      'Eraser active — Click any piece to remove · Ctrl+Z: Undo · Middle-Drag: Orbit · Right-Drag: Pan';
    return;
  }
  const def = PIECE_DEF_MAP.get(selectedTool);
  const label = def ? `${def.name} — ${def.hint}` : '';
  paletteInfoEl.textContent = `${label} · [1–6: Floor · R: Rotate · M: Move · Ctrl+Z: Undo · Mid-Drag: Orbit]`;
}

function selectTool(tool: PieceType | 'erase' | 'move'): void {
  if (movingPiece) cancelActiveMove();
  selectedTool = tool;
  for (const [type, btn] of pieceButtons) {
    btn.classList.toggle('active', tool === type);
    const def = PIECE_DEF_MAP.get(type);
    btn.disabled = Boolean(def?.unique && !currentLevel.allowMoveEndpoints);
  }
  eraseBtn.classList.toggle('toggled', tool === 'erase');
  moveBtn.classList.toggle('toggled', tool === 'move');
  updateFlipBtnLabel();
  refreshGhost();
  updatePaletteInfo();
}

function setActiveFloor(gy: number): void {
  activeFloor = THREE.MathUtils.clamp(gy, 0, MAX_LEVELS - 1);
  workshop.setActiveFloor(activeFloor, simMode === 'build');
  for (let i = 0; i < MAX_LEVELS; i++) {
    floorButtons[i]?.classList.toggle('active', i === activeFloor);
  }
  refreshGhost();
}

function refreshGhost(): void {
  if (ghostObj) {
    scene.remove(ghostObj);
    ghostObj = null;
  }
  ghostKey = '';
  if (simMode !== 'build' || !hoverCell) return;

  const ghostType: PieceType | null = movingPiece
    ? movingPiece.original.type
    : selectedTool !== 'erase' && selectedTool !== 'move'
      ? selectedTool
      : null;
  if (!ghostType) return;

  const valid = canPlaceAt(ghostType, hoverCell.gx, activeFloor, hoverCell.gz);
  ghostKey = `${ghostType}_${hoverCell.gx}_${activeFloor}_${hoverCell.gz}_${selectedRot}_${selectedSpinDir}_${valid}`;
  ghostObj = buildGhostVisual(ghostType, mats, valid, selectedSpinDir);
  ghostObj.position.copy(gridToWorld(hoverCell.gx, activeFloor, hoverCell.gz));
  ghostObj.rotation.y = rotToYaw(selectedRot);
  scene.add(ghostObj);
}

let activeCategory: LevelCategory = 'prebuilt';

function renderLevelTabs(): void {
  for (const btn of Array.from(modeTabsEl.querySelectorAll<HTMLButtonElement>('.mode-btn'))) {
    btn.classList.toggle('active', btn.dataset['cat'] === activeCategory);
  }
  levelTabsEl.innerHTML = '';
  const items = LEVELS.filter((l) => l.category === activeCategory);
  if (items.length <= 1) {
    levelTabsEl.style.display = 'none';
    return;
  }
  levelTabsEl.style.display = 'flex';
  for (const lvl of items) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'tab-btn';
    btn.dataset['levelId'] = lvl.id;
    btn.textContent = lvl.name;
    btn.classList.toggle('active', lvl.id === currentLevel.id);
    btn.addEventListener('click', () => {
      audio.unlock();
      loadLevel(lvl);
      audio.playTick(680);
    });
    levelTabsEl.appendChild(btn);
  }
}

function loadLevel(level: LevelDef): void {
  if (movingPiece) movingPiece = null;
  undoStack.length = 0;
  stopSimulation();
  currentLevel = level;
  activeCategory = level.category;
  clearAllPieces();
  for (const p of level.pieces) {
    placePieceOnBoard(
      createPlacedPiece(p.type, p.gx, p.gy, p.gz, p.rot, Boolean(p.locked), p.spinDir),
    );
  }
  taglineEl.textContent = level.tagline;
  renderLevelTabs();

  // Ensure selected tool isn't locked endpoint
  if (selectedTool !== 'erase' && selectedTool !== 'move') {
    const def = PIECE_DEF_MAP.get(selectedTool);
    if (def?.unique && !level.allowMoveEndpoints) selectedTool = 'straight';
  }
  setActiveFloor(level.defaultFloor);
  selectTool(selectedTool);
  updateUndoBtn();
  hideBanner();

  // Smoothly frame the workbench nicely
  controls.target.set(0, 1.5, 0);
}

// Build Mode Category Buttons (Pre-Built Machines | Build Puzzles | Free Sandbox)
const MODE_CATEGORIES: Array<{ cat: LevelCategory; label: string }> = [
  { cat: 'prebuilt', label: '▶ Pre-Built (4)' },
  { cat: 'puzzle', label: '🔧 Puzzles (4)' },
  { cat: 'sandbox', label: '✦ Sandbox' },
];
for (const m of MODE_CATEGORIES) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'mode-btn';
  btn.dataset['cat'] = m.cat;
  btn.textContent = m.label;
  btn.addEventListener('click', () => {
    audio.unlock();
    const first = LEVELS.find((l) => l.category === m.cat);
    if (first) loadLevel(first);
    audio.playTick(720);
  });
  modeTabsEl.appendChild(btn);
}

// ============================================================================
// SIMULATION ENGINE (RELEASE / RESET / REAL PHYSICS + VERTICAL CONTRAPTIONS)
// ============================================================================
function startSimulation(): void {
  if (movingPiece) cancelActiveMove();
  audio.unlock();
  let startPiece: PieceRuntime | null = null;
  for (const rt of placedMap.values()) {
    resetPieceRuntime(rt);
    if (rt.placed.type === 'start') startPiece = rt;
  }
  if (!startPiece) {
    showFailedBanner('Place a Start Hopper piece on the grid first!');
    return;
  }

  hideBanner();
  spentMarblesGroup.clear();
  simMode = 'running';
  activeRide = null;
  airborneUntil = 0;
  workshop.setActiveFloor(activeFloor, false);
  refreshGhost();

  // Spawn marble cleanly inside Start Hopper facing its exit
  const startOrigin = gridToWorld(startPiece.placed.gx, startPiece.placed.gy, startPiece.placed.gz);
  const fwd = rotToDir(startPiece.placed.rot);
  const spawnPos = new THREE.Vector3(
    startOrigin.x - fwd.dx * 0.12,
    startOrigin.y + DECK_THICK + MARBLE_RADIUS + 0.05,
    startOrigin.z - fwd.dz * 0.12,
  );

  marbleBody.type = CANNON.Body.DYNAMIC;
  marbleBody.position.set(spawnPos.x, spawnPos.y, spawnPos.z);
  marbleBody.velocity.set(fwd.dx * 4.0, 0, fwd.dz * 4.0);
  marbleBody.angularVelocity.set(0, 0, 0);
  marbleBody.quaternion.set(0, 0, 0, 1);
  marbleBody.wakeUp();

  marbleGroup.position.copy(spawnPos);
  marbleGroup.visible = true;

  particles.emitSparks(spawnPos, 14, 0x52f29c, 3.6);
  audio.playRelease();

  runBtn.classList.add('running');
  runBtn.innerHTML = `<span>■ Reset</span><span class="kbd">Space</span>`;
  updatePaletteInfo();
}

function stopSimulation(): void {
  simMode = 'build';
  activeRide = null;
  airborneUntil = 0;
  spentMarblesGroup.clear();
  marbleBody.type = CANNON.Body.KINEMATIC;
  marbleBody.velocity.set(0, 0, 0);
  marbleBody.angularVelocity.set(0, 0, 0);
  marbleBody.position.set(0, -20, 0);
  marbleGroup.visible = false;

  for (const rt of placedMap.values()) {
    resetPieceRuntime(rt);
  }
  workshop.setActiveFloor(activeFloor, true);
  refreshGhost();
  hideBanner();

  runBtn.classList.remove('running');
  runBtn.innerHTML = `<span>▶ Release</span><span class="kbd">Space</span>`;
  updatePaletteInfo();
}

// (Bumper deflection is handled cleanly in evaluateContraptionTriggers outside world.step()
// so cannon-es solver impulses never overwrite our crisp 90-degree exit launch!)

const tmpWorldPos = new THREE.Vector3();
const tmpLocalPos = new THREE.Vector3();

function evaluateContraptionTriggers(dt: number): void {
  if (simMode !== 'running') return;

  // Handle active kinematic vertical rides (Steam Lift ↑2 or Corkscrew Drop ↓2)
  if (activeRide) {
    activeRide.elapsed += dt;
    const u = THREE.MathUtils.clamp(activeRide.elapsed / activeRide.duration, 0, 1);
    const { rt, kind } = activeRide;
    const origin = gridToWorld(rt.placed.gx, rt.placed.gy, rt.placed.gz);
    const yaw = rotToYaw(rt.placed.rot);
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const fwd = rotToDir(rt.placed.rot);

    if (kind === 'lift') {
      const eased = u * u * (3 - 2 * u);
      const yLocal = THREE.MathUtils.lerp(
        DECK_THICK + MARBLE_RADIUS + 0.04,
        2 * LEVEL_H + DECK_THICK + MARBLE_RADIUS + 0.05,
        eased,
      );
      if (rt.liftPlatform) {
        rt.liftPlatform.position.y = yLocal - MARBLE_RADIUS - 0.02;
      }
      tmpLocalPos.set(0, yLocal, u > 0.85 ? ((u - 0.85) / 0.15) * 0.45 : 0);
      tmpWorldPos.copy(tmpLocalPos).applyQuaternion(q).add(origin);
      marbleBody.position.set(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z);

      if (Math.random() < 0.35) {
        particles.emitSteam(
          new THREE.Vector3(origin.x, tmpWorldPos.y - 0.3, origin.z),
          1,
          { tint: 0xdff6ff, speed: 0.9, scale: 0.75, opacity: 0.38 },
        );
      }

      if (u >= 1) {
        marbleBody.type = CANNON.Body.DYNAMIC;
        marbleBody.velocity.set(fwd.dx * 4.5, 0.1, fwd.dz * 4.5);
        marbleBody.angularVelocity.set(0, 0, 0);
        marbleBody.wakeUp();
        particles.emitSparks(tmpWorldPos, 10, 0x62e2ff, 3.6);
        activeRide = null;
      }
    } else if (kind === 'corkscrew') {
      // Corkscrew Drop: 1.5 smooth helical turns down 2 floors!
      const angle = -Math.PI / 2 + u * Math.PI * 3;
      const helixR = 0.54;
      const topY = 2 * LEVEL_H + DECK_THICK + MARBLE_RADIUS + 0.03;
      const botY = DECK_THICK + MARBLE_RADIUS + 0.03;
      tmpLocalPos.set(
        Math.cos(angle) * helixR,
        THREE.MathUtils.lerp(topY, botY, u),
        Math.sin(angle) * helixR,
      );
      tmpWorldPos.copy(tmpLocalPos).applyQuaternion(q).add(origin);
      marbleBody.position.set(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z);
      marbleGroup.rotation.y += dt * 12;

      if (Math.random() < 0.4) {
        particles.emitSparks(tmpWorldPos, 1, 0xffd26a, 2.2);
      }

      if (u >= 1) {
        tmpLocalPos.set(0, botY + 0.02, 0.65);
        tmpWorldPos.copy(tmpLocalPos).applyQuaternion(q).add(origin);
        marbleBody.type = CANNON.Body.DYNAMIC;
        marbleBody.position.set(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z);
        marbleBody.velocity.set(fwd.dx * 4.8, 0, fwd.dz * 4.8);
        marbleBody.angularVelocity.set(0, 0, 0);
        marbleBody.wakeUp();
        particles.emitSparks(tmpWorldPos, 12, 0xffcf55, 3.8);
        activeRide = null;
      }
    } else if (kind === 'domino_relay') {
      // Domino Relay: incoming marble stopped at entry; 3 copper dominoes cascade & launch waiting exit Relay Marble!
      const doms = rt.dominoes ?? [];
      for (let i = 0; i < doms.length; i++) {
        const d = doms[i];
        if (!d || d.fallen) continue;
        const triggerU = i * 0.28;
        const up = d.body.quaternion.vmult(new CANNON.Vec3(0, 1, 0));
        if (u >= triggerU || up.y < 0.88) {
          d.fallen = true;
          d.body.velocity.set(fwd.dx * 1.15, 0.15, fwd.dz * 1.15);
          d.body.angularVelocity.set(fwd.dz * 7.5, 0, -fwd.dx * 7.5);
          audio.playDomino(i);
          particles.emitSparks(
            new THREE.Vector3(d.body.position.x, d.body.position.y + 0.2, d.body.position.z),
            6,
            0xffc857,
            2.6,
          );
        }
      }

      // Smoothly move camera focus across the falling domino wave toward the waiting Relay Marble
      tmpLocalPos.set(0, DECK_THICK + MARBLE_RADIUS + 0.04, THREE.MathUtils.lerp(-0.62, 0.78, u));
      tmpWorldPos.copy(tmpLocalPos).applyQuaternion(q).add(origin);
      marbleBody.position.set(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z);

      if (u >= 1) {
        if (rt.relayMarble) rt.relayMarble.visible = false;
        rt.relayState = 'launched';
        tmpLocalPos.set(0, DECK_THICK + MARBLE_RADIUS + 0.02, 0.82);
        tmpWorldPos.copy(tmpLocalPos).applyQuaternion(q).add(origin);
        marbleGroup.visible = true;
        marbleBody.type = CANNON.Body.DYNAMIC;
        marbleBody.position.set(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z);
        marbleBody.velocity.set(fwd.dx * 4.9, 0.08, fwd.dz * 4.9);
        marbleBody.angularVelocity.set(0, 0, 0);
        marbleBody.wakeUp();
        particles.emitSparks(tmpWorldPos, 14, 0xffd564, 4.0);
        audio.playDomino(3);
        activeRide = null;
      }
    } else if (kind === 'pendulum_relay') {
      // Cocked brass hammer swings down and CLANGS into the waiting far-end Relay Marble!
      const swing = u * u;
      if (rt.hammerPivot) {
        rt.hammerPivot.rotation.x = THREE.MathUtils.lerp(1.08, -0.24, swing);
      }
      tmpLocalPos.set(0, DECK_THICK + MARBLE_RADIUS + 0.15, THREE.MathUtils.lerp(-0.4, 0.66, u));
      tmpWorldPos.copy(tmpLocalPos).applyQuaternion(q).add(origin);
      marbleBody.position.set(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z);

      if (u >= 1) {
        if (rt.relayMarble) rt.relayMarble.visible = false;
        rt.relayState = 'launched';
        tmpLocalPos.set(0, DECK_THICK + MARBLE_RADIUS + 0.03, 0.72);
        tmpWorldPos.copy(tmpLocalPos).applyQuaternion(q).add(origin);
        marbleGroup.visible = true;
        marbleBody.type = CANNON.Body.DYNAMIC;
        marbleBody.position.set(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z);
        marbleBody.velocity.set(fwd.dx * 7.6, 0.1, fwd.dz * 7.6);
        marbleBody.angularVelocity.set(0, 0, 0);
        marbleBody.wakeUp();
        particles.emitSparks(tmpWorldPos, 20, 0xffd75e, 5.2);
        audio.playHammerStrike();
        activeRide = null;
      }
    } else if (kind === 'seesaw_relay') {
      // Teeter-totter snaps up, parking near marble in the lowered cup and catapulting far Relay Marble UP +1 floor!
      const flip = u * u * (3 - 2 * u);
      const tilt = THREE.MathUtils.lerp(-0.26, 0.34, flip);
      if (rt.seesawPivot) {
        rt.seesawPivot.rotation.x = tilt;
      }
      if (activeRide.parkedMarble) {
        // Keep parked incoming marble nestled smoothly inside the dipping near (-Z) cup!
        const cupY = DECK_THICK + 0.36 + 0.12 + MARBLE_RADIUS - Math.sin(tilt) * 0.64;
        tmpLocalPos.set(0, cupY, -0.64);
        tmpWorldPos.copy(tmpLocalPos).applyQuaternion(q).add(origin);
        activeRide.parkedMarble.position.copy(tmpWorldPos);
      }
      tmpLocalPos.set(0, DECK_THICK + MARBLE_RADIUS + 0.25, THREE.MathUtils.lerp(-0.4, SEESAW_LAUNCH_Z, u));
      tmpWorldPos.copy(tmpLocalPos).applyQuaternion(q).add(origin);
      marbleBody.position.set(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z);

      if (u >= 1) {
        if (rt.relayMarble) rt.relayMarble.visible = false;
        rt.relayState = 'launched';
        tmpLocalPos.set(0, DECK_THICK + MARBLE_RADIUS + 0.08, SEESAW_LAUNCH_Z);
        tmpWorldPos.copy(tmpLocalPos).applyQuaternion(q).add(origin);
        marbleGroup.visible = true;
        marbleBody.type = CANNON.Body.DYNAMIC;
        marbleBody.position.set(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z);
        marbleBody.velocity.set(
          fwd.dx * SEESAW_FWD_SPEED,
          SEESAW_UP_SPEED,
          fwd.dz * SEESAW_FWD_SPEED,
        );
        marbleBody.angularVelocity.set(0, 0, 0);
        marbleBody.wakeUp();
        airborneUntil = simTime + SEESAW_FLIGHT_TIME;
        particles.emitSparks(tmpWorldPos, 20, 0xffbe55, 5.0);
        particles.emitSteam(tmpWorldPos, 5, { speed: 1.1, scale: 0.7, opacity: 0.35 });
        audio.playSeesawFlip();
        activeRide = null;
      }
    } else if (kind === 'pulley_relay') {
      // Weighted bottom catch bucket drops, spinning overhead brass pulley wheel to yank open upper gate (+2 floors)!
      const eased = u * u * (3 - 2 * u);
      const bucketY = THREE.MathUtils.lerp(DECK_THICK + 0.28, DECK_THICK + 0.04, eased);
      if (rt.pulleyBucket) rt.pulleyBucket.position.y = bucketY;
      if (rt.pulleyWheel) rt.pulleyWheel.rotation.z = eased * Math.PI * 3.5;
      if (rt.pulleyGate) {
        const gateU = THREE.MathUtils.clamp((u - 0.35) / 0.55, 0, 1);
        rt.pulleyGate.rotation.x = -gateU * 1.48;
      }
      if (activeRide.parkedMarble) {
        tmpLocalPos.set(0, bucketY + 0.05, -0.18);
        tmpWorldPos.copy(tmpLocalPos).applyQuaternion(q).add(origin);
        activeRide.parkedMarble.position.copy(tmpWorldPos);
      }

      // Smoothly glide Follow Cam straight UP the pulley cable to the upper waiting marble!
      tmpLocalPos.set(
        0,
        THREE.MathUtils.lerp(DECK_THICK + 0.4, 2 * LEVEL_H + DECK_THICK + MARBLE_RADIUS, eased),
        THREE.MathUtils.lerp(-0.18, 0.25, eased),
      );
      tmpWorldPos.copy(tmpLocalPos).applyQuaternion(q).add(origin);
      marbleBody.position.set(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z);

      if (u >= 1) {
        if (rt.relayMarble) rt.relayMarble.visible = false;
        rt.relayState = 'launched';
        tmpLocalPos.set(0, 2 * LEVEL_H + DECK_THICK + MARBLE_RADIUS + 0.03, 0.38);
        tmpWorldPos.copy(tmpLocalPos).applyQuaternion(q).add(origin);
        marbleGroup.visible = true;
        marbleBody.type = CANNON.Body.DYNAMIC;
        marbleBody.position.set(tmpWorldPos.x, tmpWorldPos.y, tmpWorldPos.z);
        marbleBody.velocity.set(fwd.dx * 4.8, 0.08, fwd.dz * 4.8);
        marbleBody.angularVelocity.set(0, 0, 0);
        marbleBody.wakeUp();
        particles.emitSparks(tmpWorldPos, 16, 0xffd564, 4.2);
        activeRide = null;
      }
    }
    return;
  }

  // Dynamic marble position
  const mx = marbleBody.position.x;
  const my = marbleBody.position.y;
  const mz = marbleBody.position.z;

  // Disable air damping during calibrated spring jumps so landing is pinpoint accurate!
  marbleBody.linearDamping = simTime < airborneUntil ? 0.0 : 0.03;

  // Check fall off workbench
  if (my < -2.6) {
    simMode = 'failed';
    showFailedBanner('Your marble tumbled off the workbench. Tweak your tracks or press Space!');
    return;
  }

  // Gentle anti-stall momentum assist on flat/gentle tracks (not while airborne)
  const hSpeed = Math.hypot(marbleBody.velocity.x, marbleBody.velocity.z);
  if (simTime >= airborneUntil && hSpeed > 0.35 && hSpeed < 2.5 && Math.abs(marbleBody.velocity.y) < 0.8) {
    const boost = 1.15 * dt;
    marbleBody.velocity.x += (marbleBody.velocity.x / hSpeed) * boost;
    marbleBody.velocity.z += (marbleBody.velocity.z / hSpeed) * boost;
  }

  // Check every placed contraption piece for marble interaction
  for (const rt of placedMap.values()) {
    const p = rt.placed;
    const origin = gridToWorld(p.gx, p.gy, p.gz);
    const dx = mx - origin.x;
    const dz = mz - origin.z;
    if (Math.abs(dx) > 1.15 || Math.abs(dz) > 1.15) continue;

    const dy = my - origin.y;
    const fwd = rotToDir(p.rot);
    const invYaw = -rotToYaw(p.rot);
    const cosI = Math.cos(invYaw);
    const sinI = Math.sin(invYaw);
    const localX = dx * cosI + dz * sinI;
    const localZ = -dx * sinI + dz * cosI;

    // 1. GOAL TOY BOX — Victory!
    if (p.type === 'goal' && Math.hypot(dx, dz) < 0.92 && dy > -0.15 && dy < 1.35) {
      simMode = 'victory';
      rt.bellVel = 6.2;
      marbleBody.velocity.scale(0.25, marbleBody.velocity);
      particles.emitVictoryBurst(new THREE.Vector3(origin.x, origin.y + 0.8, origin.z));
      audio.playVictoryBell();
      showVictoryBanner();
      return;
    }

    // 1b. SPINNING COG BUMPER (45° Pinball Deflector — sweeps marble in the user-chosen spin direction!)
    if (
      p.type === 'bumper' &&
      dy > 0 &&
      dy < 0.9 &&
      Math.hypot(dx, dz) < 0.56 &&
      simTime - rt.lastTriggerTime > 0.45
    ) {
      rt.lastTriggerTime = simTime;
      rt.bumperGlow = 1.0;
      const right = rotToRight(p.rot); // local +X (CW exit)
      // spinDir = -1 (CCW) sweeps toward -Z local (-fwd); spinDir = +1 (CW) sweeps toward +X local (+right)
      const exitDir = rt.spinDir === -1 ? { dx: -fwd.dx, dz: -fwd.dz } : right;
      const speed = Math.max(5.8, Math.hypot(marbleBody.velocity.x, marbleBody.velocity.z));

      marbleBody.position.set(
        origin.x + exitDir.dx * 0.34,
        origin.y + DECK_THICK + MARBLE_RADIUS + 0.03,
        origin.z + exitDir.dz * 0.34,
      );
      marbleBody.velocity.set(exitDir.dx * speed, 0.08, exitDir.dz * speed);
      marbleBody.angularVelocity.set(0, 0, 0);
      particles.emitSparks(new THREE.Vector3(origin.x, origin.y + 0.45, origin.z), 16, 0xffd564, 4.5);
      audio.playBumperPing();
    }

    // 2. XYLOPHONE CHIMES
    if (p.type === 'xylophone' && rt.xyloBars && dy > 0 && dy < 0.85) {
      for (let i = 0; i < rt.xyloBars.length; i++) {
        const bar = rt.xyloBars[i];
        if (!bar || bar.triggered) continue;
        if (Math.abs(localZ - bar.localZ) < 0.24 && Math.abs(localX) < 0.55) {
          bar.triggered = true;
          bar.dip = -0.065;
          bar.glow = 1.0;
          particles.emitSparks(new THREE.Vector3(mx, my - 0.15, mz), 6, 0xffd766, 3.0);
          audio.playChime(i + p.gy * 2);
        }
      }
    }

    // 3. STEAM BOOSTER
    if (
      p.type === 'booster' &&
      dy > 0 &&
      dy < 0.85 &&
      Math.hypot(dx, dz) < 0.62 &&
      simTime - rt.lastTriggerTime > 0.55
    ) {
      rt.lastTriggerTime = simTime;
      const targetSpeed = 8.0;
      marbleBody.velocity.set(fwd.dx * targetSpeed, 0.08, fwd.dz * targetSpeed);
      particles.emitSteam(new THREE.Vector3(origin.x, origin.y + 0.35, origin.z), 8, {
        tint: 0xdff6ff,
        speed: 1.5,
        scale: 0.9,
        opacity: 0.45,
      });
      particles.emitSparks(new THREE.Vector3(mx, my, mz), 14, 0x62e2ff, 4.4);
      audio.playSteamHiss(0.38, 2100, 0.22);
    }

    // 4. SPRING TRAMPOLINE (Verticality UP +1 floor, +2 tiles forward!)
    if (
      p.type === 'spring' &&
      dy > 0 &&
      dy < 0.95 &&
      Math.hypot(localX, localZ - 0.06) < 0.56 &&
      simTime - rt.lastTriggerTime > 0.65
    ) {
      rt.lastTriggerTime = simTime;
      rt.springAnim = 1.0;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotToYaw(p.rot));
      const launchPos = new THREE.Vector3(0, DECK_THICK + MARBLE_RADIUS + 0.12, 0.05)
        .applyQuaternion(q)
        .add(origin);
      marbleBody.position.set(launchPos.x, launchPos.y, launchPos.z);
      marbleBody.velocity.set(
        fwd.dx * SPRING_FWD_SPEED,
        SPRING_UP_SPEED,
        fwd.dz * SPRING_FWD_SPEED,
      );
      airborneUntil = simTime + 0.72;
      particles.emitSparks(launchPos, 18, 0xffd25c, 4.8);
      particles.emitSteam(launchPos, 5, { speed: 1.2, scale: 0.75, opacity: 0.38 });
      audio.playSpringBoing();
    }

    // 5. STEAM LIFT (Verticality UP +2 floors!)
    if (
      p.type === 'lift' &&
      dy > 0 &&
      dy < 0.85 &&
      Math.hypot(dx, dz) < 0.68 &&
      simTime - rt.lastTriggerTime > 1.2
    ) {
      rt.lastTriggerTime = simTime;
      marbleBody.type = CANNON.Body.KINEMATIC;
      marbleBody.velocity.set(0, 0, 0);
      marbleBody.angularVelocity.set(0, 0, 0);
      activeRide = { kind: 'lift', rt, elapsed: 0, duration: 0.72 };
      particles.emitSteam(new THREE.Vector3(origin.x, origin.y + 0.3, origin.z), 10, {
        tint: 0xdff6ff,
        speed: 1.4,
        scale: 0.95,
        opacity: 0.48,
      });
      audio.playLiftUp();
      return;
    }

    // 6. CORKSCREW DROP (Verticality DOWN -2 floors!)
    if (
      p.type === 'corkscrew' &&
      Math.abs(dy - (2 * LEVEL_H + DECK_THICK + MARBLE_RADIUS)) < 0.78 &&
      Math.hypot(dx, dz) < 0.98 &&
      simTime - rt.lastTriggerTime > 1.2
    ) {
      rt.lastTriggerTime = simTime;
      marbleBody.type = CANNON.Body.KINEMATIC;
      marbleBody.velocity.set(0, 0, 0);
      marbleBody.angularVelocity.set(0, 0, 0);
      activeRide = { kind: 'corkscrew', rt, elapsed: 0, duration: 0.88 };
      particles.emitSparks(new THREE.Vector3(mx, my, mz), 12, 0xffcf55, 3.6);
      audio.playCorkscrew();
      return;
    }

    // 7. DOMINO RELAY BRIDGE — parks incoming marble, cascades dominoes, launches waiting far-end Relay Marble!
    if (
      p.type === 'domino' &&
      rt.dominoes &&
      rt.relayState === 'ready' &&
      dy > 0 &&
      dy < 0.9 &&
      localZ > -0.95 &&
      localZ < 0.2 &&
      Math.abs(localX) < 0.55
    ) {
      rt.relayState = 'cascading';
      const parkPos = new THREE.Vector3(mx, my, mz);
      const parkQuat = new THREE.Quaternion(
        marbleBody.quaternion.x,
        marbleBody.quaternion.y,
        marbleBody.quaternion.z,
        marbleBody.quaternion.w,
      );
      spawnSpentMarbleAt(parkPos, parkQuat);

      marbleGroup.visible = false;
      marbleBody.type = CANNON.Body.KINEMATIC;
      marbleBody.velocity.set(0, 0, 0);
      marbleBody.angularVelocity.set(0, 0, 0);
      activeRide = { kind: 'domino_relay', rt, elapsed: 0, duration: 0.44 };
      return;
    }

    // 8. PENDULUM HAMMER RELAY — parks incoming marble at latch, drops brass mallet, blasts waiting marble!
    if (
      p.type === 'pendulum' &&
      rt.relayState === 'ready' &&
      dy > 0 &&
      dy < 0.9 &&
      localZ > -0.95 &&
      localZ < 0.15 &&
      Math.abs(localX) < 0.55
    ) {
      rt.relayState = 'cascading';
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotToYaw(p.rot));
      const latchWorld = new THREE.Vector3(0, DECK_THICK + MARBLE_RADIUS + 0.04, -0.58)
        .applyQuaternion(q)
        .add(origin);
      spawnSpentMarbleAt(latchWorld, new THREE.Quaternion());
      audio.playTick(920);

      marbleGroup.visible = false;
      marbleBody.type = CANNON.Body.KINEMATIC;
      marbleBody.velocity.set(0, 0, 0);
      marbleBody.angularVelocity.set(0, 0, 0);
      activeRide = { kind: 'pendulum_relay', rt, elapsed: 0, duration: 0.34 };
      return;
    }

    // 9. SEESAW CATAPULT RELAY — incoming marble tips seesaw to launch waiting marble UP +1 floor & +2 tiles forward!
    if (
      p.type === 'seesaw' &&
      rt.relayState === 'ready' &&
      dy > 0 &&
      dy < 0.95 &&
      localZ > -0.95 &&
      localZ < 0.1 &&
      Math.abs(localX) < 0.55
    ) {
      rt.relayState = 'cascading';
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotToYaw(p.rot));
      const cupWorld = new THREE.Vector3(0, DECK_THICK + 0.52 + MARBLE_RADIUS, -0.64)
        .applyQuaternion(q)
        .add(origin);
      const parked = spawnSpentMarbleAt(cupWorld, new THREE.Quaternion());

      marbleGroup.visible = false;
      marbleBody.type = CANNON.Body.KINEMATIC;
      marbleBody.velocity.set(0, 0, 0);
      marbleBody.angularVelocity.set(0, 0, 0);
      activeRide = { kind: 'seesaw_relay', rt, elapsed: 0, duration: 0.24, parkedMarble: parked };
      return;
    }

    // 10. PULLEY DROP RELAY — drops into bottom catch bucket, spins wheel, opens upper gate (+2 floors) to launch waiting marble!
    if (
      p.type === 'pulley' &&
      rt.relayState === 'ready' &&
      dy > 0 &&
      dy < 0.9 &&
      Math.hypot(dx, dz) < 0.68
    ) {
      rt.relayState = 'cascading';
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), rotToYaw(p.rot));
      const bucketWorld = new THREE.Vector3(0, DECK_THICK + 0.33, -0.18)
        .applyQuaternion(q)
        .add(origin);
      const parked = spawnSpentMarbleAt(bucketWorld, new THREE.Quaternion());
      audio.playPulleyDrop();

      marbleGroup.visible = false;
      marbleBody.type = CANNON.Body.KINEMATIC;
      marbleBody.velocity.set(0, 0, 0);
      marbleBody.angularVelocity.set(0, 0, 0);
      activeRide = { kind: 'pulley_relay', rt, elapsed: 0, duration: 0.62, parkedMarble: parked };
      return;
    }
  }
}

// ============================================================================
// POINTER & KEYBOARD INPUT (CLICK TO PLACE, DRAG TO ORBIT, RIGHT-DRAG TO PAN)
// ============================================================================
const raycaster = new THREE.Raycaster();
const pointerNDC = new THREE.Vector2();
let downPos = { x: 0, y: 0, button: -1 };

function updateHoverFromEvent(e: PointerEvent): void {
  const rect = renderer.domElement.getBoundingClientRect();
  pointerNDC.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
  pointerNDC.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

  if (simMode !== 'build') {
    if (hoverCell) {
      hoverCell = null;
      refreshGhost();
    }
    return;
  }

  raycaster.setFromCamera(pointerNDC, camera);
  const hits = raycaster.intersectObject(workshop.buildPlaneMesh, false);
  if (hits.length > 0 && hits[0]) {
    const pt = hits[0].point;
    const cell = worldToGridXZ(pt.x, pt.z);
    if (cell) {
      if (!hoverCell || hoverCell.gx !== cell.gx || hoverCell.gz !== cell.gz) {
        hoverCell = cell;
        refreshGhost();
      }
      return;
    }
  }
  if (hoverCell) {
    hoverCell = null;
    refreshGhost();
  }
}

function findPieceAtPointer(): PieceRuntime | null {
  raycaster.setFromCamera(pointerNDC, camera);
  const pieceHits = raycaster.intersectObjects(piecesGroup.children, true);
  for (const h of pieceHits) {
    let cur: THREE.Object3D | null = h.object;
    while (cur && cur.parent !== piecesGroup) cur = cur.parent;
    const pid = cur?.userData['pieceId'];
    if (typeof pid === 'string') {
      for (const rt of placedMap.values()) {
        if (rt.placed.id === pid) return rt;
      }
    }
  }
  if (hoverCell) {
    return findPieceOccupying(hoverCell.gx, activeFloor, hoverCell.gz);
  }
  return null;
}

function updateFlipBtnLabel(): void {
  const dirLabel = selectedSpinDir === -1 ? 'CCW' : 'CW';
  flipBtn.innerHTML = `<span>⇄ Spin</span><span class="kbd">${dirLabel}</span>`;
  flipBtn.classList.toggle(
    'toggled',
    selectedTool === 'bumper' || movingPiece?.original.type === 'bumper',
  );
}

function handleFlipSpin(): void {
  if (simMode !== 'build') return;
  audio.unlock();
  // If pointer is over an already-placed Cog 90° piece (and not carrying a piece), flip its spin live in-place!
  if (!movingPiece) {
    const hit = findPieceAtPointer();
    if (hit && hit.placed.type === 'bumper') {
      pushUndoSnapshot();
      const next = toggleBumperSpin(hit);
      selectedSpinDir = next;
      updateFlipBtnLabel();
      const pos = gridToWorld(hit.placed.gx, hit.placed.gy, hit.placed.gz);
      particles.emitSparks(pos.add(new THREE.Vector3(0, 0.45, 0)), 10, 0xffd56a, 2.8);
      audio.playTick(next === -1 ? 820 : 660);
      return;
    }
  }
  // Otherwise flip the placement spin direction for the next/carried Cog 90°
  selectedSpinDir = selectedSpinDir === -1 ? 1 : -1;
  updateFlipBtnLabel();
  audio.playTick(selectedSpinDir === -1 ? 820 : 660);
  refreshGhost();
}

function tryEraseAtPointer(): void {
  const occ = findPieceAtPointer();
  if (occ && !occ.placed.locked) {
    pushUndoSnapshot();
    removePieceRuntime(occ);
    audio.playRemove();
    refreshGhost();
  }
}

renderer.domElement.addEventListener('pointermove', (e) => {
  updateHoverFromEvent(e);
});

renderer.domElement.addEventListener('pointerdown', (e) => {
  audio.unlock();
  downPos = { x: e.clientX, y: e.clientY, button: e.button };
  updateHoverFromEvent(e);
});

renderer.domElement.addEventListener('pointerup', (e) => {
  const dist = Math.hypot(e.clientX - downPos.x, e.clientY - downPos.y);
  if (dist > 6 || simMode !== 'build') return; // Dragged camera -> don't place/erase!

  updateHoverFromEvent(e);

  if (e.button === 2) {
    // If holding a piece with Move tool, quick right-click cancels the move cleanly!
    if (movingPiece) {
      cancelActiveMove();
      audio.playTick(540);
      return;
    }
    // Otherwise quick right-click tap -> erase hovered piece!
    tryEraseAtPointer();
    return;
  }

  if (e.button === 0) {
    // 1. Dropping a currently lifted piece from the Move tool!
    if (movingPiece) {
      if (!hoverCell) return;
      const orig = movingPiece.original;
      if (canPlaceAt(orig.type, hoverCell.gx, activeFloor, hoverCell.gz)) {
        const snap = movingPiece.snapshotBeforeLift;
        movingPiece = null;
        pushUndoSnapshot(snap);
        placePieceOnBoard(
          createPlacedPiece(
            orig.type,
            hoverCell.gx,
            activeFloor,
            hoverCell.gz,
            selectedRot,
            Boolean(orig.locked),
            orig.type === 'bumper' ? selectedSpinDir : undefined,
          ),
        );
        particles.emitSparks(
          gridToWorld(hoverCell.gx, activeFloor, hoverCell.gz).add(new THREE.Vector3(0, 0.35, 0)),
          10,
          0x62f2a2,
          2.8,
        );
        audio.playPlace();
        refreshGhost();
        updatePaletteInfo();
      } else {
        audio.playTick(240);
      }
      return;
    }

    // 2. Picking up any placed piece (including Start & Goal!) with Move tool
    if (selectedTool === 'move') {
      const hit = findPieceAtPointer();
      if (hit) {
        const snap = snapshotBoard();
        const orig = { ...hit.placed };
        removePieceRuntime(hit);
        selectedRot = orig.rot;
        if (orig.type === 'bumper' && orig.spinDir) {
          selectedSpinDir = orig.spinDir;
          updateFlipBtnLabel();
        }
        movingPiece = { original: orig, snapshotBeforeLift: snap };
        setActiveFloor(orig.gy);
        audio.playTick(760);
        updatePaletteInfo();
        refreshGhost();
      }
      return;
    }

    if (selectedTool === 'erase') {
      tryEraseAtPointer();
      return;
    }

    // Left-clicking an existing Cog 90° while Cog 90° is selected reverses its spin in-place!
    if (selectedTool === 'bumper') {
      const hit = findPieceAtPointer();
      if (hit && hit.placed.type === 'bumper') {
        pushUndoSnapshot();
        const next = toggleBumperSpin(hit);
        selectedSpinDir = next;
        updateFlipBtnLabel();
        const pos = gridToWorld(hit.placed.gx, hit.placed.gy, hit.placed.gz);
        particles.emitSparks(pos.add(new THREE.Vector3(0, 0.45, 0)), 10, 0xffd56a, 2.8);
        audio.playTick(next === -1 ? 820 : 660);
        return;
      }
    }

    if (!hoverCell) return;
    if (canPlaceAt(selectedTool, hoverCell.gx, activeFloor, hoverCell.gz)) {
      pushUndoSnapshot();
      placePieceOnBoard(
        createPlacedPiece(
          selectedTool,
          hoverCell.gx,
          activeFloor,
          hoverCell.gz,
          selectedRot,
          false,
          selectedTool === 'bumper' ? selectedSpinDir : undefined,
        ),
      );
      particles.emitSparks(
        gridToWorld(hoverCell.gx, activeFloor, hoverCell.gz).add(new THREE.Vector3(0, 0.35, 0)),
        8,
        0xffd56a,
        2.4,
      );
      audio.playPlace();
      refreshGhost();
    } else {
      audio.playTick(240);
    }
  }
});

renderer.domElement.addEventListener('contextmenu', (e) => e.preventDefault());

// Button wiring
runBtn.addEventListener('click', () => {
  if (simMode === 'build') startSimulation();
  else stopSimulation();
});
rotBtn.addEventListener('click', () => {
  audio.unlock();
  selectedRot = ((selectedRot + 1) % 4) as Rotation;
  audio.playTick(840);
  refreshGhost();
});
moveBtn.addEventListener('click', () => {
  audio.unlock();
  selectTool(selectedTool === 'move' ? 'straight' : 'move');
  audio.playTick(700);
});
undoBtn.addEventListener('click', () => {
  performUndo();
});
flipBtn.addEventListener('click', () => {
  handleFlipSpin();
});
eraseBtn.addEventListener('click', () => {
  audio.unlock();
  selectTool(selectedTool === 'erase' ? 'straight' : 'erase');
  audio.playTick(620);
});
followBtn.addEventListener('click', () => {
  audio.unlock();
  followCam = !followCam;
  followBtn.classList.toggle('toggled', followCam);
  followBtn.innerHTML = `<span>🎥 Cam</span><span class="kbd">${followCam ? 'On' : 'Off'}</span>`;
  audio.playTick(720);
});
clearBtn.addEventListener('click', () => {
  audio.unlock();
  if (movingPiece) cancelActiveMove();
  stopSimulation();
  // Keep Start & Goal intact while clearing all other pieces (and record Undo snapshot!)
  const hasRemovable = Array.from(placedMap.values()).some(
    (rt) => rt.placed.type !== 'start' && rt.placed.type !== 'goal',
  );
  if (hasRemovable) {
    pushUndoSnapshot();
    for (const rt of Array.from(placedMap.values())) {
      if (rt.placed.type !== 'start' && rt.placed.type !== 'goal') {
        removePieceRuntime(rt);
      }
    }
    audio.playRemove();
    refreshGhost();
  }
});
muteBtn.addEventListener('click', () => {
  const isMuted = audio.toggleMute();
  muteBtn.innerHTML = `<span>${isMuted ? '🔇' : '🔊'} SFX</span><span class="kbd">${isMuted ? 'Off' : 'On'}</span>`;
});
bannerEditBtn.addEventListener('click', () => stopSimulation());
bannerNextBtn.addEventListener('click', () => {
  const catLevels = LEVELS.filter((l) => l.category === currentLevel.category);
  const idx = catLevels.findIndex((l) => l.id === currentLevel.id);
  const next = catLevels[idx + 1];
  if (next) loadLevel(next);
});

// Keyboard Shortcuts + Smooth WASD Camera Movement
const heldKeys = new Set<string>();
window.addEventListener('keydown', (e) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  const key = e.key.toLowerCase();
  heldKeys.add(key);

  if (key === 'escape' && modalBackdrop.classList.contains('open')) {
    closeStorageModal();
    return;
  }
  if ((e.ctrlKey || e.metaKey) && key === 'z' && simMode === 'build') {
    e.preventDefault();
    performUndo();
  } else if (key === 'escape' && movingPiece) {
    cancelActiveMove();
    audio.playTick(540);
  } else if (key === ' ') {
    e.preventDefault();
    if (simMode === 'build') startSimulation();
    else stopSimulation();
  } else if (key === 'r' && simMode === 'build') {
    audio.unlock();
    selectedRot = ((selectedRot + 1) % 4) as Rotation;
    audio.playTick(840);
    refreshGhost();
  } else if (key === 'm' && simMode === 'build') {
    audio.unlock();
    selectTool(selectedTool === 'move' ? 'straight' : 'move');
    audio.playTick(700);
  } else if (key === 'f' && simMode === 'build') {
    handleFlipSpin();
  } else if (key === 'e' && simMode === 'build') {
    audio.unlock();
    setActiveFloor(activeFloor + 1);
    audio.playTick(620 + activeFloor * 80);
  } else if (key === 'q' && simMode === 'build') {
    audio.unlock();
    setActiveFloor(activeFloor - 1);
    audio.playTick(540 + activeFloor * 80);
  } else if (key === 'x' && simMode === 'build') {
    audio.unlock();
    selectTool(selectedTool === 'erase' ? 'straight' : 'erase');
    audio.playTick(600);
  } else if (key >= '1' && key <= String(MAX_LEVELS) && simMode === 'build') {
    // Number keys 1-6 switch directly to Floor 1-6!
    audio.unlock();
    const targetFloor = Number(key) - 1;
    setActiveFloor(targetFloor);
    audio.playTick(560 + targetFloor * 90);
  }
});
window.addEventListener('keyup', (e) => {
  heldKeys.delete(e.key.toLowerCase());
});

// Load default Level 1!
loadLevel(LEVELS[0]!);

// ============================================================================
// MAIN RENDER & PHYSICS LOOP
// ============================================================================
const FIXED_DT = 1 / 60;
let accumulator = 0;
let lastTime = performance.now();
const camForward = new THREE.Vector3();
const camRight = new THREE.Vector3();
const panDelta = new THREE.Vector3();
const desiredTarget = new THREE.Vector3();

function animate(now: number): void {
  requestAnimationFrame(animate);
  const dt = Math.min((now - lastTime) / 1000, 0.05);
  lastTime = now;
  simTime += dt;

  // WASD / Arrow camera pan (movable camera!)
  panDelta.set(0, 0, 0);
  camera.getWorldDirection(camForward);
  camForward.y = 0;
  if (camForward.lengthSq() > 0.001) camForward.normalize();
  camRight.crossVectors(camForward, camera.up).normalize();

  const panSpeed = 10.5 * dt;
  if (heldKeys.has('w') || heldKeys.has('arrowup')) panDelta.addScaledVector(camForward, panSpeed);
  if (heldKeys.has('s') || heldKeys.has('arrowdown')) panDelta.addScaledVector(camForward, -panSpeed);
  if (heldKeys.has('d') || heldKeys.has('arrowright')) panDelta.addScaledVector(camRight, panSpeed);
  if (heldKeys.has('a') || heldKeys.has('arrowleft')) panDelta.addScaledVector(camRight, -panSpeed);
  if (panDelta.lengthSq() > 0) {
    camera.position.add(panDelta);
    controls.target.add(panDelta);
  }

  // Step real 3D physics during simulation!
  if (simMode === 'running' || simMode === 'victory') {
    accumulator += dt;
    let steps = 0;
    while (accumulator >= FIXED_DT && steps < 4) {
      if (simMode === 'running') {
        evaluateContraptionTriggers(FIXED_DT);
      }
      world.step(FIXED_DT);
      accumulator -= FIXED_DT;
      steps++;
    }

    marbleGroup.position.set(marbleBody.position.x, marbleBody.position.y, marbleBody.position.z);
    if (!activeRide) {
      marbleGroup.quaternion.set(
        marbleBody.quaternion.x,
        marbleBody.quaternion.y,
        marbleBody.quaternion.z,
        marbleBody.quaternion.w,
      );
    }

    // 3rd-Person Follow Camera (keeps OrbitControls 100% rotatable & zoomable while tracking marble!)
    if (followCam && (simMode === 'running' || simMode === 'victory')) {
      desiredTarget.copy(marbleGroup.position);
      desiredTarget.y = Math.max(0.5, desiredTarget.y + 0.2);
      const alpha = 1 - Math.exp(-5.0 * dt);
      const prevTarget = controls.target.clone();
      controls.target.lerp(desiredTarget, alpha);
      // Carry camera along smoothly with the target delta so user orbit angle & zoom are preserved!
      const moveDelta = controls.target.clone().sub(prevTarget);
      camera.position.add(moveDelta);
    }
  }

  // Update animations
  workshop.update(dt, simTime);
  for (const rt of placedMap.values()) {
    updatePieceRuntime(rt, dt, simTime);
  }
  particles.update(dt, simTime);
  controls.update();

  // Keep ghostKey referenced cleanly
  void ghostKey;

  renderer.render(scene, camera);
}

requestAnimationFrame(animate);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});
