import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {
  CELL,
  DECK_THICK,
  LEVEL_H,
  MARBLE_RADIUS,
  gridToWorld,
  rotToYaw,
} from './grid';
import type { PieceType, PlacedPiece, Rotation } from './grid';
import type { WorkshopMaterials } from './textures';
import { createGearMesh } from './workshop';

export const CHANNEL_HALF_W = 0.52;
export const GRAVITY_Y = -15.0;

/** Calibrated Spring Trampoline jump physics (lands +2 cells forward, +1 floor up). */
export const SPRING_FLIGHT_TIME = 0.72;
export const SPRING_FWD_SPEED = (2 * CELL) / SPRING_FLIGHT_TIME; // ~5.56 m/s
export const SPRING_UP_SPEED =
  (LEVEL_H + 0.5 * Math.abs(GRAVITY_Y) * SPRING_FLIGHT_TIME * SPRING_FLIGHT_TIME) /
  SPRING_FLIGHT_TIME; // ~6.65 m/s

/** Calibrated Seesaw Catapult Relay launch physics (from local z=+0.55 to +2 cells forward, +1 floor up). */
export const SEESAW_LAUNCH_Z = 0.55;
export const SEESAW_FLIGHT_TIME = 0.68;
export const SEESAW_FWD_SPEED = (2 * CELL - SEESAW_LAUNCH_Z) / SEESAW_FLIGHT_TIME; // ~5.07 m/s
export const SEESAW_UP_SPEED =
  (LEVEL_H + 0.5 * Math.abs(GRAVITY_Y) * SEESAW_FLIGHT_TIME * SEESAW_FLIGHT_TIME) /
  SEESAW_FLIGHT_TIME; // ~6.42 m/s

export interface XylophoneBarAnim {
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  localZ: number;
  baseY: number;
  dip: number;
  glow: number;
  triggered: boolean;
}

export interface DominoSubBody {
  body: CANNON.Body;
  mesh: THREE.Mesh;
  initPos: CANNON.Vec3;
  initQuat: CANNON.Quaternion;
  fallen: boolean;
}

export interface PieceRuntime {
  placed: PlacedPiece;
  group: THREE.Group;
  bodies: CANNON.Body[];
  // Optional animated sub-parts
  xyloBars?: XylophoneBarAnim[];
  dominoes?: DominoSubBody[];
  relayMarble?: THREE.Object3D;
  relayState?: 'ready' | 'cascading' | 'launched';
  relayTimer?: number;
  hammerPivot?: THREE.Object3D;
  seesawPivot?: THREE.Object3D;
  pulleyWheel?: THREE.Object3D;
  pulleyBucket?: THREE.Object3D;
  pulleyGate?: THREE.Object3D;
  springPad?: THREE.Object3D;
  springAnim?: number;
  liftPlatform?: THREE.Object3D;
  bumperCog?: THREE.Object3D;
  bumperCapMat?: THREE.MeshStandardMaterial;
  bumperArrow?: THREE.Object3D;
  bumperGlow?: number;
  bumperBodyId?: number;
  spinDir: 1 | -1;
  bellPivot?: THREE.Object3D;
  bellAngle?: number;
  bellVel?: number;
  chevronMat?: THREE.MeshStandardMaterial;
  lastTriggerTime: number;
}

/** Helper to transform a local box collider into world space and add it to the cannon-es world. */
function addLocalBoxBody(
  world: CANNON.World,
  origin: THREE.Vector3,
  yaw: number,
  localPos: THREE.Vector3,
  halfExtents: THREE.Vector3,
  mat: CANNON.Material,
  localEuler?: THREE.Euler,
): CANNON.Body {
  const pieceQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
  const worldPos = localPos.clone().applyQuaternion(pieceQuat).add(origin);
  const finalQuat = pieceQuat.clone();
  if (localEuler) {
    finalQuat.multiply(new THREE.Quaternion().setFromEuler(localEuler));
  }
  const body = new CANNON.Body({
    mass: 0,
    material: mat,
    position: new CANNON.Vec3(worldPos.x, worldPos.y, worldPos.z),
    quaternion: new CANNON.Quaternion(finalQuat.x, finalQuat.y, finalQuat.z, finalQuat.w),
  });
  body.addShape(new CANNON.Box(new CANNON.Vec3(halfExtents.x, halfExtents.y, halfExtents.z)));
  world.addBody(body);
  return body;
}

/** Builds a clean straight brass-railed wood trough visual. */
function buildStraightVisual(
  parent: THREE.Group,
  mats: WorkshopMaterials,
  length = CELL,
  zOffset = 0,
  deckMat?: THREE.Material,
): void {
  const deck = new THREE.Mesh(
    new THREE.BoxGeometry(1.24, DECK_THICK, length + 0.02),
    deckMat ?? mats.darkWood,
  );
  deck.position.set(0, DECK_THICK * 0.5, zOffset);
  deck.castShadow = true;
  deck.receiveShadow = true;
  parent.add(deck);

  for (const side of [-1, 1] as const) {
    const railX = side * (CHANNEL_HALF_W + 0.06);
    const lowerRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.055, 0.055, length + 0.04, 8),
      mats.brightBrass,
    );
    lowerRail.rotation.x = Math.PI / 2;
    lowerRail.position.set(railX, DECK_THICK + 0.14, zOffset);
    lowerRail.castShadow = true;
    parent.add(lowerRail);

    const upperRail = new THREE.Mesh(
      new THREE.CylinderGeometry(0.042, 0.042, length + 0.04, 8),
      mats.copper,
    );
    upperRail.rotation.x = Math.PI / 2;
    upperRail.position.set(railX, DECK_THICK + 0.34, zOffset);
    parent.add(upperRail);

    // End stanchion posts
    for (const pz of [-length * 0.42, length * 0.42]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.42, 6), mats.brass);
      post.position.set(railX, DECK_THICK + 0.18, zOffset + pz);
      parent.add(post);
    }
  }
}

/** Adds subtle glowing directional chevron arrow on a piece's deck (helps build clarity!). */
function buildFlowChevron(
  parent: THREE.Group,
  mat: THREE.Material,
  y: number,
  z = 0,
  scale = 1,
): THREE.Mesh {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0.24 * scale);
  shape.lineTo(0.22 * scale, -0.14 * scale);
  shape.lineTo(0.1 * scale, -0.14 * scale);
  shape.lineTo(0, 0.05 * scale);
  shape.lineTo(-0.1 * scale, -0.14 * scale);
  shape.lineTo(-0.22 * scale, -0.14 * scale);
  shape.closePath();

  const mesh = new THREE.Mesh(new THREE.ShapeGeometry(shape), mat);
  mesh.rotation.x = Math.PI / 2;
  mesh.position.set(0, y, z);
  parent.add(mesh);
  return mesh;
}

/** Builds the 3D visual mesh for any piece type (used for both placed pieces and build-mode ghost!). */
export function buildPieceVisual(
  type: PieceType,
  mats: WorkshopMaterials,
  isGhost = false,
  spinDir: 1 | -1 = -1,
): {
  group: THREE.Group;
  xyloBars?: XylophoneBarAnim[];
  springPad?: THREE.Object3D;
  liftPlatform?: THREE.Object3D;
  bumperCog?: THREE.Object3D;
  bumperCapMat?: THREE.MeshStandardMaterial;
  bumperArrow?: THREE.Object3D;
  bellPivot?: THREE.Object3D;
  chevronMat?: THREE.MeshStandardMaterial;
  dominoPlaceholders?: THREE.Mesh[];
  relayMarble?: THREE.Object3D;
  hammerPivot?: THREE.Object3D;
  seesawPivot?: THREE.Object3D;
  pulleyWheel?: THREE.Object3D;
  pulleyBucket?: THREE.Object3D;
  pulleyGate?: THREE.Object3D;
} {
  const group = new THREE.Group();

  if (type === 'start') {
    // Open front brass trough + ornate cuckoo-style hopper housing at rear
    buildStraightVisual(group, mats, 1.55, 0.22);

    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.65, 0.14), mats.darkWood);
    backPlate.position.set(0, DECK_THICK + 0.3, -0.58);
    group.add(backPlate);

    // Ornate emerald-lit hopper funnel above rear
    const hopperBody = new THREE.Mesh(
      new THREE.CylinderGeometry(0.56, 0.36, 0.72, 16),
      mats.copper,
    );
    hopperBody.position.set(0, 1.05, -0.22);
    hopperBody.castShadow = true;
    group.add(hopperBody);

    const hopperRim = new THREE.Mesh(new THREE.TorusGeometry(0.56, 0.07, 8, 20), mats.brightBrass);
    hopperRim.rotation.x = Math.PI / 2;
    hopperRim.position.set(0, 1.4, -0.22);
    group.add(hopperRim);

    const startRing = new THREE.Mesh(new THREE.TorusGeometry(0.45, 0.055, 8, 20), mats.emeraldGlow);
    startRing.position.set(0, 0.62, 0.62);
    group.add(startRing);

    // Two slender brass side pillars supporting the hopper
    for (const sx of [-0.56, 0.56]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.065, 0.9, 8), mats.brass);
      leg.position.set(sx, 0.55, -0.22);
      group.add(leg);
    }

    buildFlowChevron(group, mats.emeraldGlow, DECK_THICK + 0.015, 0.45, 1.15);
    return { group };
  }

  if (type === 'goal') {
    // Velvet-lined brass-bound Toy Delivery Box + tall bronze victory bell arch!
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.62, DECK_THICK + 0.04, 1.62), mats.darkWood);
    base.position.y = (DECK_THICK + 0.04) * 0.5;
    base.castShadow = true;
    base.receiveShadow = true;
    group.add(base);

    const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.06, 1.38), mats.velvet);
    cushion.position.y = DECK_THICK + 0.06;
    group.add(cushion);

    // Low brass box walls on 3 sides (open on -Z entry, plus low enough for top jumps!)
    const backW = new THREE.Mesh(new THREE.BoxGeometry(1.62, 0.46, 0.14), mats.darkWood);
    backW.position.set(0, 0.36, 0.74);
    group.add(backW);
    for (const sx of [-0.74, 0.74]) {
      const sideW = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.46, 1.5), mats.darkWood);
      sideW.position.set(sx, 0.36, 0.04);
      group.add(sideW);
    }
    const brassFrame = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.08, 1.68), mats.brightBrass);
    brassFrame.position.y = 0.08;
    group.add(brassFrame);

    // Glowing golden goal entry ring
    const goalArch = new THREE.Mesh(
      new THREE.TorusGeometry(0.62, 0.065, 8, 20, Math.PI),
      mats.amberGlow,
    );
    goalArch.position.set(0, 0.46, -0.68);
    group.add(goalArch);

    // Tall Bronze Belfry Frame & Swinging Victory Bell
    for (const sx of [-0.72, 0.72]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(0.12, 1.75, 0.14), mats.castIron);
      leg.position.set(sx, 1.05, 0.2);
      group.add(leg);
    }
    const topBar = new THREE.Mesh(new THREE.BoxGeometry(1.66, 0.14, 0.24), mats.brightBrass);
    topBar.position.set(0, 1.92, 0.2);
    group.add(topBar);

    const bellPivot = new THREE.Group();
    bellPivot.position.set(0, 1.85, 0.2);
    const bellProfile = [
      new THREE.Vector2(0.0, 0.0),
      new THREE.Vector2(0.15, -0.05),
      new THREE.Vector2(0.24, -0.25),
      new THREE.Vector2(0.32, -0.58),
      new THREE.Vector2(0.46, -0.82),
      new THREE.Vector2(0.41, -0.85),
    ];
    const bellMesh = new THREE.Mesh(new THREE.LatheGeometry(bellProfile, 20), mats.brightBrass);
    bellMesh.castShadow = true;
    bellPivot.add(bellMesh);
    const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 10), mats.copper);
    clapper.position.y = -0.86;
    bellPivot.add(clapper);
    group.add(bellPivot);

    return { group, bellPivot };
  }

  if (type === 'straight') {
    buildStraightVisual(group, mats, CELL, 0);
    return { group };
  }

  if (type === 'ramp') {
    // Slopes down from (z = -1, y = LEVEL_H + DECK_THICK) to (z = +1, y = DECK_THICK)
    const slopeLen = Math.hypot(CELL, LEVEL_H) + 0.08;
    const pitch = Math.atan2(LEVEL_H, CELL); // Positive rotation around X tilts +Z downward!
    const rampRig = new THREE.Group();
    rampRig.position.set(0, LEVEL_H * 0.5, 0);
    rampRig.rotation.x = pitch;
    buildStraightVisual(rampRig, mats, slopeLen, 0);
    buildFlowChevron(rampRig, mats.amberGlow, DECK_THICK + 0.018, 0, 0.95);
    group.add(rampRig);

    // Side triangular timber truss supports so the ramp looks grounded on its floor
    for (const sx of [-0.54, 0.54]) {
      const rearPost = new THREE.Mesh(new THREE.BoxGeometry(0.1, LEVEL_H, 0.14), mats.castIron);
      rearPost.position.set(sx, LEVEL_H * 0.5, -0.86);
      group.add(rearPost);
    }
    return { group };
  }

  if (type === 'curve') {
    // Connects -Z face (0, y, -1) smoothly to +X face (+1, y, 0) around pivot corner (+1, y, -1)
    const deck = new THREE.Mesh(
      new THREE.BoxGeometry(1.96, DECK_THICK, 1.96),
      mats.darkWood,
    );
    deck.position.set(0, DECK_THICK * 0.5, 0);
    deck.castShadow = true;
    deck.receiveShadow = true;
    group.add(deck);

    // Smooth outer curved brass guardrails (radius = 1.0 + 0.56 = 1.56 around (+1, -1))
    const outerPtsLow: THREE.Vector3[] = [];
    const outerPtsHigh: THREE.Vector3[] = [];
    const innerPts: THREE.Vector3[] = [];
    const rOut = 1.0 + CHANNEL_HALF_W + 0.06;
    const rIn = 1.0 - CHANNEL_HALF_W - 0.06;
    const steps = 16;
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI - (i / steps) * (Math.PI / 2); // pi -> pi/2
      const ox = 1.0 + Math.cos(a) * rOut;
      const oz = -1.0 + Math.sin(a) * rOut;
      outerPtsLow.push(new THREE.Vector3(ox, DECK_THICK + 0.15, oz));
      outerPtsHigh.push(new THREE.Vector3(ox, DECK_THICK + 0.38, oz));

      const ix = 1.0 + Math.cos(a) * rIn;
      const iz = -1.0 + Math.sin(a) * rIn;
      innerPts.push(new THREE.Vector3(ix, DECK_THICK + 0.18, iz));
    }

    const outCurveLow = new THREE.CatmullRomCurve3(outerPtsLow);
    const outCurveHigh = new THREE.CatmullRomCurve3(outerPtsHigh);
    const inCurve = new THREE.CatmullRomCurve3(innerPts);

    group.add(new THREE.Mesh(new THREE.TubeGeometry(outCurveLow, 20, 0.06, 8, false), mats.brightBrass));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(outCurveHigh, 20, 0.048, 8, false), mats.copper));
    group.add(new THREE.Mesh(new THREE.TubeGeometry(inCurve, 12, 0.06, 8, false), mats.brightBrass));

    // Brass corner posts along outer arc
    for (const frac of [0.08, 0.5, 0.92]) {
      const pt = outCurveLow.getPoint(frac);
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.45, 6), mats.brass);
      post.position.set(pt.x, DECK_THICK + 0.2, pt.z);
      group.add(post);
    }

    // Subtle decorative curved inlay stripe on deck
    const centerPts: THREE.Vector3[] = [];
    for (let i = 0; i <= 10; i++) {
      const a = Math.PI - (i / 10) * (Math.PI / 2);
      centerPts.push(new THREE.Vector3(1.0 + Math.cos(a) * 1.0, DECK_THICK + 0.015, -1.0 + Math.sin(a) * 1.0));
    }
    const inlay = new THREE.Mesh(
      new THREE.TubeGeometry(new THREE.CatmullRomCurve3(centerPts), 14, 0.03, 6, false),
      mats.amberGlow,
    );
    group.add(inlay);
    return { group };
  }

  if (type === 'xylophone') {
    buildStraightVisual(group, mats, CELL, 0, mats.castIron);
    const xyloBars: XylophoneBarAnim[] = [];
    const zs = [-0.62, -0.21, 0.21, 0.62];
    for (let i = 0; i < zs.length; i++) {
      const z = zs[i] ?? 0;
      const barMat = new THREE.MeshStandardMaterial({
        color: i % 2 === 0 ? 0xf2c24f : 0xe08444,
        emissive: 0xff941a,
        emissiveIntensity: 0.14,
        metalness: 0.86,
        roughness: 0.22,
      });
      const barW = 1.08 - i * 0.08;
      const bar = new THREE.Mesh(new THREE.BoxGeometry(barW, 0.08, 0.26), barMat);
      const baseY = DECK_THICK + 0.03;
      bar.position.set(0, baseY, z);
      bar.castShadow = true;
      group.add(bar);
      xyloBars.push({
        mesh: bar,
        mat: barMat,
        localZ: z,
        baseY,
        dip: 0,
        glow: 0,
        triggered: false,
      });
    }
    return { group, xyloBars };
  }

  if (type === 'booster') {
    buildStraightVisual(group, mats, CELL, 0, mats.castIron);
    const chevronMat = new THREE.MeshStandardMaterial({
      color: 0x62e2ff,
      emissive: 0x1da8e0,
      emissiveIntensity: 1.5,
      roughness: 0.2,
    });
    for (const cz of [-0.52, 0.0, 0.52]) {
      buildFlowChevron(group, chevronMat, DECK_THICK + 0.018, cz, 1.05);
    }
    // Side copper pressurized steam canisters
    for (const sx of [-0.78, 0.78]) {
      const tank = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 1.15, 10), mats.copper);
      tank.rotation.x = Math.PI / 2;
      tank.position.set(sx, 0.28, 0);
      group.add(tank);
      const cap = new THREE.Mesh(new THREE.SphereGeometry(0.14, 8, 8), mats.brightBrass);
      cap.position.set(sx, 0.28, 0.58);
      group.add(cap);
    }
    return { group, chevronMat };
  }

  if (type === 'spring') {
    // Open front launch tray with coiled brass spring & copper trampoline drumhead
    buildStraightVisual(group, mats, 1.6, -0.2);

    const springPad = new THREE.Group();
    springPad.position.set(0, DECK_THICK + 0.06, 0.08);

    // Coiled brass spring torus stack
    for (let k = 0; k < 3; k++) {
      const coil = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.035, 6, 16), mats.brightBrass);
      coil.rotation.x = Math.PI / 2;
      coil.position.y = 0.04 + k * 0.06;
      springPad.add(coil);
    }

    const drum = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.48, 0.1, 18), mats.crimsonEnamel);
    drum.position.y = 0.22;
    drum.castShadow = true;
    springPad.add(drum);

    const drumRim = new THREE.Mesh(new THREE.TorusGeometry(0.47, 0.045, 8, 18), mats.amberGlow);
    drumRim.rotation.x = Math.PI / 2;
    drumRim.position.y = 0.26;
    springPad.add(drumRim);

    group.add(springPad);

    // Subtle dotted ballistic preview arc (always shown on ghost, subtle on placed piece!)
    const arcPts: THREE.Vector3[] = [];
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * SPRING_FLIGHT_TIME;
      const y = DECK_THICK + MARBLE_RADIUS + SPRING_UP_SPEED * t + 0.5 * GRAVITY_Y * t * t;
      const z = 0.05 + SPRING_FWD_SPEED * t;
      arcPts.push(new THREE.Vector3(0, y, z));
    }
    const arcGeo = new THREE.BufferGeometry().setFromPoints(arcPts);
    const arcLine = new THREE.Line(
      arcGeo,
      new THREE.LineDashedMaterial({
        color: 0xffd26a,
        dashSize: 0.22,
        gapSize: 0.16,
        transparent: true,
        opacity: isGhost ? 0.92 : 0.28,
      }),
    );
    arcLine.computeLineDistances();
    group.add(arcLine);

    return { group, springPad };
  }

  if (type === 'lift') {
    // Vertical Brass Steam Lift Elevator: enters at floor gy (-Z), lifts UP 2 floors to exit at gy + 2 (+Z)!
    const shaftTopY = 2 * LEVEL_H;
    const totalH = shaftTopY + 0.95;

    // Bottom entry floor tray
    const botDeck = new THREE.Mesh(new THREE.BoxGeometry(1.26, DECK_THICK, 1.55), mats.darkWood);
    botDeck.position.set(0, DECK_THICK * 0.5, -0.22);
    group.add(botDeck);

    // Top exit chute at gy + 2 facing +Z
    const topDeck = new THREE.Mesh(new THREE.BoxGeometry(1.26, DECK_THICK, 1.1), mats.darkWood);
    topDeck.position.set(0, shaftTopY + DECK_THICK * 0.5, 0.45);
    group.add(topDeck);

    for (const sx of [-0.58, 0.58]) {
      const exitRail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.05, 8), mats.brightBrass);
      exitRail.rotation.x = Math.PI / 2;
      exitRail.position.set(sx, shaftTopY + DECK_THICK + 0.16, 0.48);
      group.add(exitRail);
    }

    // 4 vertical brass elevator cage rails
    for (const sx of [-0.58, 0.58]) {
      for (const sz of [-0.58, 0.58]) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, totalH, 8), mats.brightBrass);
        post.position.set(sx, totalH * 0.5, sz);
        post.castShadow = true;
        group.add(post);
      }
    }

    // Translucent glass steam cylinder shaft
    const glassShaft = new THREE.Mesh(
      new THREE.CylinderGeometry(0.62, 0.62, shaftTopY + 0.4, 16, 1, true),
      mats.glassTube,
    );
    glassShaft.position.y = (shaftTopY + 0.4) * 0.5 + 0.1;
    group.add(glassShaft);

    // Glowing cyan pressure collar rings
    for (const ry of [0.22, shaftTopY + 0.2]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.64, 0.05, 8, 20), mats.cyanGlow);
      ring.rotation.x = Math.PI / 2;
      ring.position.y = ry;
      group.add(ring);
    }

    // Top brass crown cap
    const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.72, 0.25, 12), mats.copper);
    crown.position.y = totalH;
    group.add(crown);

    // Animated brass elevator piston platform inside
    const liftPlatform = new THREE.Group();
    liftPlatform.position.y = DECK_THICK + 0.02;
    const platDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.48, 0.1, 16), mats.brightBrass);
    liftPlatform.add(platDisc);
    const platRim = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.04, 6, 16), mats.amberGlow);
    platRim.rotation.x = Math.PI / 2;
    liftPlatform.add(platRim);
    group.add(liftPlatform);

    buildFlowChevron(group, mats.cyanGlow, shaftTopY + DECK_THICK + 0.02, 0.58, 0.95);
    return { group, liftPlatform };
  }

  if (type === 'corkscrew') {
    // Helical Brass Drop Chute: enters at gy + 2 (-Z), spirals 1.5 turns down to exit at gy (+Z)!
    const topY = 2 * LEVEL_H + DECK_THICK;
    const botY = DECK_THICK;

    // Central copper spiral column
    const coreCol = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.24, topY + 0.55, 12),
      mats.copper,
    );
    coreCol.position.y = (topY + 0.55) * 0.5;
    coreCol.castShadow = true;
    group.add(coreCol);

    // Top entry lip at gy + 2 (-Z) & bottom exit lip at gy (+Z)
    const topLip = new THREE.Mesh(new THREE.BoxGeometry(1.16, DECK_THICK, 0.85), mats.darkWood);
    topLip.position.set(0, topY - DECK_THICK * 0.5, -0.58);
    group.add(topLip);
    const botLip = new THREE.Mesh(new THREE.BoxGeometry(1.16, DECK_THICK, 0.85), mats.darkWood);
    botLip.position.set(0, botY - DECK_THICK * 0.5, 0.58);
    group.add(botLip);

    // Twin gleaming brass helical track rails wrapping 1.5 full turns (3*PI)
    const railInner: THREE.Vector3[] = [];
    const railOuter: THREE.Vector3[] = [];
    const railFloor: THREE.Vector3[] = [];
    const segs = 44;
    const helixR = 0.54;
    for (let i = 0; i <= segs; i++) {
      const u = i / segs;
      const angle = -Math.PI / 2 + u * Math.PI * 3; // starts at -Z (0, -r), ends at +Z (0, +r)!
      const y = THREE.MathUtils.lerp(topY, botY, u);
      const cx = Math.cos(angle);
      const cz = Math.sin(angle);
      railFloor.push(new THREE.Vector3(cx * helixR, y, cz * helixR));
      railOuter.push(new THREE.Vector3(cx * (helixR + 0.24), y + 0.16, cz * (helixR + 0.24)));
      railInner.push(new THREE.Vector3(cx * (helixR - 0.18), y + 0.08, cz * (helixR - 0.18)));
    }

    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railFloor), 48, 0.11, 8, false),
        mats.brass,
      ),
    );
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railOuter), 48, 0.055, 8, false),
        mats.brightBrass,
      ),
    );
    group.add(
      new THREE.Mesh(
        new THREE.TubeGeometry(new THREE.CatmullRomCurve3(railInner), 48, 0.042, 6, false),
        mats.copper,
      ),
    );

    // Glowing entry ring at top mouth
    const topRing = new THREE.Mesh(new THREE.TorusGeometry(0.46, 0.045, 8, 18), mats.amberGlow);
    topRing.position.set(0, topY + 0.36, -0.78);
    group.add(topRing);

    buildFlowChevron(group, mats.amberGlow, botY + 0.02, 0.65, 0.9);
    return { group };
  }

  if (type === 'domino') {
    buildStraightVisual(group, mats, CELL, 0);
    const dominoPlaceholders: THREE.Mesh[] = [];
    const domZs = [-0.52, -0.08, 0.36];
    for (let i = 0; i < domZs.length; i++) {
      const z = domZs[i] ?? 0;
      const dom = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.72, 0.13),
        i % 2 === 0 ? mats.copper : mats.crimsonEnamel,
      );
      dom.position.set(0, DECK_THICK + 0.36, z);
      dom.castShadow = true;
      const band = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.08, 0.15), mats.brightBrass);
      dom.add(band);
      group.add(dom);
      dominoPlaceholders.push(dom);
    }

    // Small brass tee cradle + waiting Relay Marble at the far (+Z) exit!
    const tee = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 6, 16), mats.brightBrass);
    tee.rotation.x = Math.PI / 2;
    tee.position.set(0, DECK_THICK + 0.02, 0.78);
    group.add(tee);

    const relayMarble = new THREE.Group();
    relayMarble.position.set(0, DECK_THICK + MARBLE_RADIUS + 0.01, 0.78);
    const rSphere = new THREE.Mesh(
      new THREE.SphereGeometry(MARBLE_RADIUS, 20, 16),
      mats.crimsonEnamel,
    );
    rSphere.castShadow = true;
    relayMarble.add(rSphere);
    const rBand = new THREE.Mesh(
      new THREE.TorusGeometry(MARBLE_RADIUS + 0.005, 0.024, 8, 20),
      mats.brightBrass,
    );
    rBand.rotation.x = Math.PI / 2;
    relayMarble.add(rBand);
    group.add(relayMarble);

    return { group, dominoPlaceholders, relayMarble };
  }

  if (type === 'pendulum') {
    // Pendulum Hammer Relay: trip-latch at -Z drops a cocked brass mallet to blast the waiting marble at +Z!
    buildStraightVisual(group, mats, CELL, 0, mats.castIron);

    // Glowing copper trip-latch pedal near entry (-Z)
    const latch = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.08, 0.34), mats.amberGlow);
    latch.position.set(0, DECK_THICK + 0.04, -0.58);
    group.add(latch);

    // Tall iron & brass hammer gantry straddling the track
    for (const sx of [-0.68, 0.68]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.14, 1.65, 0.18), mats.castIron);
      post.position.set(sx, 0.88, 0.16);
      post.castShadow = true;
      group.add(post);
    }
    const crossBar = new THREE.Mesh(new THREE.BoxGeometry(1.56, 0.14, 0.22), mats.brightBrass);
    crossBar.position.set(0, 1.68, 0.16);
    group.add(crossBar);

    // Cocked Brass Pendulum Mallet (pivots around X: +1.08 cocked back -> -0.28 strikes +Z marble!)
    const hammerPivot = new THREE.Group();
    hammerPivot.position.set(0, 1.62, 0.16);
    hammerPivot.rotation.x = 1.08;

    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.18, 8), mats.brass);
    arm.position.y = -0.59;
    hammerPivot.add(arm);

    const malletHead = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.56, 14), mats.copper);
    malletHead.rotation.x = Math.PI / 2;
    malletHead.position.y = -1.16;
    malletHead.castShadow = true;
    hammerPivot.add(malletHead);

    const malletFace = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.04, 8, 16), mats.brightBrass);
    malletFace.position.set(0, -1.16, 0.26);
    hammerPivot.add(malletFace);
    group.add(hammerPivot);

    // Brass anvil tee + waiting Relay Marble at +Z
    const tee = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.035, 6, 16), mats.brightBrass);
    tee.rotation.x = Math.PI / 2;
    tee.position.set(0, DECK_THICK + 0.02, 0.66);
    group.add(tee);

    const relayMarble = new THREE.Group();
    relayMarble.position.set(0, DECK_THICK + MARBLE_RADIUS + 0.01, 0.66);
    const rSphere = new THREE.Mesh(
      new THREE.SphereGeometry(MARBLE_RADIUS, 20, 16),
      mats.crimsonEnamel,
    );
    rSphere.castShadow = true;
    relayMarble.add(rSphere);
    const rBand = new THREE.Mesh(
      new THREE.TorusGeometry(MARBLE_RADIUS + 0.005, 0.024, 8, 20),
      mats.brightBrass,
    );
    rBand.rotation.x = Math.PI / 2;
    relayMarble.add(rBand);
    group.add(relayMarble);

    buildFlowChevron(group, mats.amberGlow, DECK_THICK + 0.018, 0.1, 0.9);
    return { group, hammerPivot, relayMarble };
  }

  if (type === 'seesaw') {
    // Seesaw Catapult Relay: incoming marble drops into near (-Z) cup, flipping far (+Z) Relay Marble UP +1 floor & +2 tiles forward!
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.32, DECK_THICK, 1.88), mats.castIron);
    base.position.y = DECK_THICK * 0.5;
    base.receiveShadow = true;
    group.add(base);

    // Central brass A-frame fulcrum
    const fulcrum = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.26, 0.42, 8), mats.brightBrass);
    fulcrum.position.set(0, DECK_THICK + 0.21, 0);
    group.add(fulcrum);

    // Pivoting mahogany & brass teeter-totter beam (starts tilted: -Z high, +Z low)
    const seesawPivot = new THREE.Group();
    seesawPivot.position.set(0, DECK_THICK + 0.36, 0);
    seesawPivot.rotation.x = -0.26;

    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.1, 1.66), mats.darkWood);
    beam.castShadow = true;
    seesawPivot.add(beam);

    const trim = new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.05, 1.7), mats.brightBrass);
    seesawPivot.add(trim);

    // Near (-Z) catch cup & far (+Z) launch cup
    for (const [cz, cupMat] of [
      [-0.64, mats.copper],
      [SEESAW_LAUNCH_Z, mats.amberGlow],
    ] as const) {
      const cup = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.055, 8, 16), cupMat);
      cup.rotation.x = Math.PI / 2;
      cup.position.set(0, 0.1, cz);
      seesawPivot.add(cup);
    }

    // Waiting Relay Marble nestled in the far (+Z) catapult cup!
    const relayMarble = new THREE.Group();
    relayMarble.position.set(0, 0.08 + MARBLE_RADIUS, SEESAW_LAUNCH_Z);
    const rSphere = new THREE.Mesh(
      new THREE.SphereGeometry(MARBLE_RADIUS, 20, 16),
      mats.crimsonEnamel,
    );
    rSphere.castShadow = true;
    relayMarble.add(rSphere);
    const rBand = new THREE.Mesh(
      new THREE.TorusGeometry(MARBLE_RADIUS + 0.005, 0.024, 8, 20),
      mats.brightBrass,
    );
    rBand.rotation.x = Math.PI / 2;
    relayMarble.add(rBand);
    seesawPivot.add(relayMarble);

    group.add(seesawPivot);

    // Dotted calibrated ballistic trajectory preview arc!
    const arcPts: THREE.Vector3[] = [];
    const steps = 18;
    for (let i = 0; i <= steps; i++) {
      const t = (i / steps) * SEESAW_FLIGHT_TIME;
      const y = DECK_THICK + MARBLE_RADIUS + 0.25 + SEESAW_UP_SPEED * t + 0.5 * GRAVITY_Y * t * t;
      const z = SEESAW_LAUNCH_Z + SEESAW_FWD_SPEED * t;
      arcPts.push(new THREE.Vector3(0, y, z));
    }
    const arcLine = new THREE.Line(
      new THREE.BufferGeometry().setFromPoints(arcPts),
      new THREE.LineDashedMaterial({
        color: 0xffb84d,
        dashSize: 0.2,
        gapSize: 0.15,
        transparent: true,
        opacity: isGhost ? 0.95 : 0.34,
      }),
    );
    arcLine.computeLineDistances();
    group.add(arcLine);

    return { group, seesawPivot, relayMarble };
  }

  if (type === 'pulley') {
    // Pulley Drop Relay: bottom catch bucket drops on marble weight, spinning overhead brass pulley wheel
    // to yank open an upper release gate 2 floors UP (gy + 2) and launch a waiting Relay Marble!
    const topY = 2 * LEVEL_H;
    const frameH = topY + 1.35;

    // Bottom entry trough & upper exit launch deck
    const botDeck = new THREE.Mesh(new THREE.BoxGeometry(1.26, DECK_THICK, 1.5), mats.darkWood);
    botDeck.position.set(0, DECK_THICK * 0.5, -0.25);
    group.add(botDeck);

    const topDeck = new THREE.Mesh(new THREE.BoxGeometry(1.26, DECK_THICK, 1.35), mats.darkWood);
    topDeck.position.set(0, topY + DECK_THICK * 0.5, 0.32);
    topDeck.castShadow = true;
    group.add(topDeck);

    for (const sx of [-0.58, 0.58]) {
      const topRail = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.35, 8), mats.brightBrass);
      topRail.rotation.x = Math.PI / 2;
      topRail.position.set(sx, topY + DECK_THICK + 0.16, 0.32);
      group.add(topRail);

      // Tall crane side uprights
      const upright = new THREE.Mesh(new THREE.BoxGeometry(0.14, frameH, 0.16), mats.castIron);
      upright.position.set(sx * 1.15, frameH * 0.5, 0);
      upright.castShadow = true;
      group.add(upright);
    }

    const crownBeam = new THREE.Mesh(new THREE.BoxGeometry(1.55, 0.16, 0.24), mats.brass);
    crownBeam.position.set(0, frameH, 0);
    group.add(crownBeam);

    // Overhead spoked brass Pulley Wheel
    const pulleyWheel = createGearMesh(0.46, 14, 0.14, mats.brightBrass, 5);
    pulleyWheel.rotation.y = Math.PI / 2;
    pulleyWheel.position.set(0, frameH - 0.08, 0);
    group.add(pulleyWheel);

    // Taut vertical copper pulley cable from wheel down to bucket
    const cable = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, topY + 0.85, 6), mats.copper);
    cable.position.set(0, (topY + 0.85) * 0.5 + 0.35, -0.18);
    group.add(cable);

    // Bottom hanging Copper Catch Bucket (drops downward when incoming marble lands inside!)
    const pulleyBucket = new THREE.Group();
    pulleyBucket.position.set(0, DECK_THICK + 0.28, -0.18);
    const bucketCup = new THREE.Mesh(
      new THREE.CylinderGeometry(0.44, 0.34, 0.36, 14, 1, true),
      mats.copper,
    );
    pulleyBucket.add(bucketCup);
    const bucketRim = new THREE.Mesh(new THREE.TorusGeometry(0.44, 0.045, 8, 16), mats.amberGlow);
    bucketRim.rotation.x = Math.PI / 2;
    bucketRim.position.y = 0.18;
    pulleyBucket.add(bucketRim);
    group.add(pulleyBucket);

    // Upper Hinged Brass Release Gate at gy + 2 (swings upward when cable pulls!)
    const pulleyGate = new THREE.Group();
    pulleyGate.position.set(0, topY + DECK_THICK + 0.42, 0.62);
    const gateBar = new THREE.Mesh(new THREE.BoxGeometry(1.06, 0.38, 0.08), mats.brightBrass);
    gateBar.position.y = -0.18;
    pulleyGate.add(gateBar);
    group.add(pulleyGate);

    // Waiting Relay Marble perched behind the upper gate at gy + 2!
    const relayMarble = new THREE.Group();
    relayMarble.position.set(0, topY + DECK_THICK + MARBLE_RADIUS + 0.01, 0.22);
    const rSphere = new THREE.Mesh(
      new THREE.SphereGeometry(MARBLE_RADIUS, 20, 16),
      mats.crimsonEnamel,
    );
    rSphere.castShadow = true;
    relayMarble.add(rSphere);
    const rBand = new THREE.Mesh(
      new THREE.TorusGeometry(MARBLE_RADIUS + 0.005, 0.024, 8, 20),
      mats.brightBrass,
    );
    rBand.rotation.x = Math.PI / 2;
    relayMarble.add(rBand);
    group.add(relayMarble);

    buildFlowChevron(group, mats.amberGlow, topY + DECK_THICK + 0.02, 0.72, 0.95);
    return { group, pulleyWheel, pulleyBucket, pulleyGate, relayMarble };
  }

  // 'bumper' — 45° Spinning Cog Deflector (reflects -Z <-> +X cleanly!)
  const deck = new THREE.Mesh(new THREE.BoxGeometry(1.96, DECK_THICK, 1.96), mats.darkWood);
  deck.position.y = DECK_THICK * 0.5;
  deck.castShadow = true;
  deck.receiveShadow = true;
  group.add(deck);

  // 45° Diagonal Brass Backing Wall cleanly behind the spinning cog on the marble-facing side
  const diagWall = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.52, 0.14), mats.castIron);
  diagWall.position.set(-0.44, DECK_THICK + 0.24, 0.44);
  diagWall.rotation.y = -Math.PI / 4;
  diagWall.castShadow = true;
  group.add(diagWall);

  const diagTrim = new THREE.Mesh(new THREE.BoxGeometry(2.14, 0.1, 0.18), mats.brightBrass);
  diagTrim.position.set(-0.44, DECK_THICK + 0.48, 0.44);
  diagTrim.rotation.y = -Math.PI / 4;
  group.add(diagTrim);

  // Spinning Brass Cog Bumper cleanly mounted on the marble-facing side (sweeps marble toward exit!)
  const cogHolder = new THREE.Group();
  cogHolder.position.set(-0.22, DECK_THICK + 0.22, 0.22);
  const bumperCog = createGearMesh(0.36, 10, 0.18, mats.brightBrass, 0);
  bumperCog.rotation.x = Math.PI / 2;
  cogHolder.add(bumperCog);

  const bumperCapMat = new THREE.MeshStandardMaterial({
    color: 0xffcf5c,
    emissive: 0xff8c1a,
    emissiveIntensity: 0.4,
    metalness: 0.65,
    roughness: 0.2,
  });
  const cap = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 10), bumperCapMat);
  cap.position.y = 0.24;
  cogHolder.add(cap);
  group.add(cogHolder);

  // Small inner corner guide post at (+0.72, -0.72)
  const innerPost = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.16, 0.46, 10), mats.copper);
  innerPost.position.set(0.72, DECK_THICK + 0.23, -0.72);
  group.add(innerPost);

  // Glowing directional sweep arrow on deck showing which way the cog spins & sweeps!
  // spinDir = -1 (CCW from above) sweeps +X -> -Z; spinDir = +1 (CW) sweeps -Z -> +X
  const bumperArrow = new THREE.Group();
  const arrowMesh = buildFlowChevron(bumperArrow, mats.amberGlow, DECK_THICK + 0.02, 0, 1.05);
  arrowMesh.position.set(0, DECK_THICK + 0.02, 0);
  applyBumperArrowPose(bumperArrow, spinDir);
  group.add(bumperArrow);

  return { group, bumperCog, bumperCapMat, bumperArrow };
}

function applyBumperArrowPose(arrow: THREE.Object3D, spinDir: 1 | -1): void {
  if (spinDir === -1) {
    // CCW: sweeps from +X toward -Z (exit -Z)
    arrow.position.set(0.06, 0, -0.58);
    arrow.rotation.y = Math.PI;
  } else {
    // CW: sweeps from -Z toward +X (exit +X)
    arrow.position.set(0.58, 0, -0.06);
    arrow.rotation.y = Math.PI / 2;
  }
}

/** Reverses a placed Cog 90° piece's spin direction live in-place. */
export function toggleBumperSpin(rt: PieceRuntime): 1 | -1 {
  const next: 1 | -1 = rt.spinDir === -1 ? 1 : -1;
  rt.spinDir = next;
  rt.placed.spinDir = next;
  if (rt.bumperArrow) applyBumperArrowPose(rt.bumperArrow, next);
  return next;
}

/**
 * Adds slender brass corner scaffolding struts underneath any piece placed above Floor 1 (gy > 0).
 * Positioned at (±0.88, *, ±0.88) so they NEVER block marble channels directly underneath!
 */
function addAutoStilts(parent: THREE.Group, gy: number, mats: WorkshopMaterials): void {
  if (gy <= 0) return;
  const h = gy * LEVEL_H;
  for (const sx of [-0.88, 0.88]) {
    for (const sz of [-0.88, 0.88]) {
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.048, h, 8), mats.brass);
      leg.position.set(sx, -h * 0.5, sz);
      leg.castShadow = true;
      parent.add(leg);

      // Small iron foot flange resting on workbench
      const foot = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.11, 0.06, 8), mats.castIron);
      foot.position.set(sx, -h + 0.03, sz);
      parent.add(foot);
    }
  }
  // Subtle horizontal cross-collar just beneath the deck
  for (const sz of [-0.88, 0.88]) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(1.76, 0.06, 0.06), mats.castIron);
    tie.position.set(0, -0.06, sz);
    parent.add(tie);
  }
}

export interface PiecePhysicsMats {
  track: CANNON.Material;
  bouncy: CANNON.Material;
  domino: CANNON.Material;
}

/** Instantiates a placed piece's 3D meshes + automatic elevated stilts + aligned cannon-es physics bodies. */
export function instantiatePiece(
  placed: PlacedPiece,
  world: CANNON.World,
  mats: WorkshopMaterials,
  physMats: PiecePhysicsMats,
): PieceRuntime {
  const origin = gridToWorld(placed.gx, placed.gy, placed.gz);
  const yaw = rotToYaw(placed.rot);
  const spinDir: 1 | -1 = placed.spinDir ?? -1;

  const built = buildPieceVisual(placed.type, mats, false, spinDir);
  const root = new THREE.Group();
  root.position.copy(origin);
  root.userData['pieceId'] = placed.id;

  // Rotated piece content
  const rotGroup = built.group;
  rotGroup.rotation.y = yaw;
  root.add(rotGroup);

  // Automatic brass scaffolding stilts down to workbench (unrotated so corners align cleanly with grid!)
  addAutoStilts(root, placed.gy, mats);

  // Subtle brass lock corner rivets on puzzle-locked Start/Goal pieces
  if (placed.locked) {
    const lockRing = new THREE.Mesh(
      new THREE.RingGeometry(0.84, 0.94, 4),
      new THREE.MeshBasicMaterial({
        color: 0xffd26a,
        side: THREE.DoubleSide,
        transparent: true,
        opacity: 0.45,
      }),
    );
    lockRing.rotation.x = -Math.PI / 2;
    lockRing.rotation.z = Math.PI / 4;
    lockRing.position.y = 0.025;
    root.add(lockRing);
  }

  const bodies: CANNON.Body[] = [];
  const runtime: PieceRuntime = {
    placed,
    group: root,
    bodies,
    xyloBars: built.xyloBars,
    relayMarble: built.relayMarble,
    relayState: 'ready',
    relayTimer: 0,
    hammerPivot: built.hammerPivot,
    seesawPivot: built.seesawPivot,
    pulleyWheel: built.pulleyWheel,
    pulleyBucket: built.pulleyBucket,
    pulleyGate: built.pulleyGate,
    springPad: built.springPad,
    springAnim: 0,
    liftPlatform: built.liftPlatform,
    bumperCog: built.bumperCog,
    bumperCapMat: built.bumperCapMat,
    bumperArrow: built.bumperArrow,
    bumperGlow: 0,
    spinDir,
    bellPivot: built.bellPivot,
    bellAngle: 0,
    bellVel: 0,
    chevronMat: built.chevronMat,
    lastTriggerTime: -10,
  };

  const wallH = 0.48;
  const wallT = 0.14;
  const wallX = CHANNEL_HALF_W + wallT * 0.5;

  const addStraightChannelColliders = (len = CELL, zOff = 0): void => {
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, DECK_THICK * 0.5, zOff),
        new THREE.Vector3(0.68, DECK_THICK * 0.5, len * 0.5 + 0.03),
        physMats.track,
      ),
    );
    for (const sx of [-wallX, wallX]) {
      bodies.push(
        addLocalBoxBody(
          world,
          origin,
          yaw,
          new THREE.Vector3(sx, DECK_THICK + wallH * 0.5 - 0.05, zOff),
          new THREE.Vector3(wallT * 0.5, wallH * 0.5, len * 0.5 + 0.03),
          physMats.track,
        ),
      );
    }
  };

  if (placed.type === 'start') {
    addStraightChannelColliders(1.6, 0.2);
    // Backstop behind spawn
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, DECK_THICK + 0.35, -0.62),
        new THREE.Vector3(0.7, 0.38, 0.1),
        physMats.track,
      ),
    );
  } else if (placed.type === 'goal') {
    // Solid floor catch tray + 3 walls so marble settles happily in the velvet Toy Box
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, DECK_THICK * 0.5, 0),
        new THREE.Vector3(0.84, DECK_THICK * 0.5 + 0.02, 0.84),
        physMats.track,
      ),
    );
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, 0.42, 0.78),
        new THREE.Vector3(0.84, 0.42, 0.12),
        physMats.track,
      ),
    );
    for (const sx of [-0.78, 0.78]) {
      bodies.push(
        addLocalBoxBody(
          world,
          origin,
          yaw,
          new THREE.Vector3(sx, 0.42, 0.05),
          new THREE.Vector3(0.12, 0.42, 0.78),
          physMats.track,
        ),
      );
    }
  } else if (
    placed.type === 'straight' ||
    placed.type === 'xylophone' ||
    placed.type === 'booster'
  ) {
    addStraightChannelColliders(CELL, 0);
  } else if (placed.type === 'spring') {
    addStraightChannelColliders(1.65, -0.18);
  } else if (placed.type === 'ramp') {
    const slopeLen = Math.hypot(CELL, LEVEL_H) + 0.14;
    const pitch = Math.atan2(LEVEL_H, CELL);
    const slopeEuler = new THREE.Euler(pitch, 0, 0);

    // Sloped floor bed
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, LEVEL_H * 0.5 + DECK_THICK * 0.5, 0),
        new THREE.Vector3(0.68, DECK_THICK * 0.5, slopeLen * 0.5),
        physMats.track,
        slopeEuler,
      ),
    );
    // Sloped side guardrails
    for (const sx of [-wallX, wallX]) {
      bodies.push(
        addLocalBoxBody(
          world,
          origin,
          yaw,
          new THREE.Vector3(sx, LEVEL_H * 0.5 + DECK_THICK + wallH * 0.45, 0),
          new THREE.Vector3(wallT * 0.5, wallH * 0.55, slopeLen * 0.5),
          physMats.track,
          slopeEuler,
        ),
      );
    }
  } else if (placed.type === 'curve') {
    // Full flat floor deck
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, DECK_THICK * 0.5, 0),
        new THREE.Vector3(1.02, DECK_THICK * 0.5, 1.02),
        physMats.track,
      ),
    );
    // 6 smooth curved outer retaining wall segments around corner (+1, -1)
    const rOut = 1.0 + CHANNEL_HALF_W + 0.12;
    const segs = 6;
    const arcChord = (Math.PI * 0.5 * rOut) / segs;
    for (let i = 0; i < segs; i++) {
      const a = Math.PI - ((i + 0.5) / segs) * (Math.PI / 2);
      const wx = 1.0 + Math.cos(a) * rOut;
      const wz = -1.0 + Math.sin(a) * rOut;
      // Tangent angle of circle in XZ
      const tangAngle = Math.atan2(-Math.cos(a), Math.sin(a));
      bodies.push(
        addLocalBoxBody(
          world,
          origin,
          yaw,
          new THREE.Vector3(wx, DECK_THICK + 0.3, wz),
          new THREE.Vector3(0.11, 0.34, arcChord * 0.62),
          physMats.track,
          new THREE.Euler(0, tangAngle, 0),
        ),
      );
    }
    // Inner corner bumper box at (+1, -1)
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0.82, DECK_THICK + 0.28, -0.82),
        new THREE.Vector3(0.32, 0.3, 0.32),
        physMats.track,
        new THREE.Euler(0, Math.PI / 4, 0),
      ),
    );
  } else if (placed.type === 'lift') {
    // Bottom catch deck & backstop + top exit deck at gy + 2
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, DECK_THICK * 0.5, -0.2),
        new THREE.Vector3(0.68, DECK_THICK * 0.5, 0.85),
        physMats.track,
      ),
    );
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, 0.42, 0.52),
        new THREE.Vector3(0.65, 0.4, 0.1),
        physMats.track,
      ),
    );
    // Top exit trough at gy + 2
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, 2 * LEVEL_H + DECK_THICK * 0.5, 0.48),
        new THREE.Vector3(0.68, DECK_THICK * 0.5, 0.56),
        physMats.track,
      ),
    );
  } else if (placed.type === 'corkscrew') {
    // Top entry lip at gy + 2 & bottom exit lip at gy
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, 2 * LEVEL_H + DECK_THICK * 0.5, -0.55),
        new THREE.Vector3(0.62, DECK_THICK * 0.5, 0.48),
        physMats.track,
      ),
    );
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, DECK_THICK * 0.5, 0.55),
        new THREE.Vector3(0.62, DECK_THICK * 0.5, 0.48),
        physMats.track,
      ),
    );
  } else if (placed.type === 'domino') {
    addStraightChannelColliders(CELL, 0);
    // Real dynamic cannon-es physics dominoes!
    const dominoes: DominoSubBody[] = [];
    const pieceQuat = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw);
    const meshes = built.dominoPlaceholders ?? [];
    for (let i = 0; i < meshes.length; i++) {
      const m = meshes[i];
      if (!m) continue;
      // Reparent domino mesh directly to root (unrotated) so we sync world pos/quat cleanly
      const localPos = m.position.clone();
      rotGroup.remove(m);
      const worldPos = localPos.applyQuaternion(pieceQuat).add(origin);
      // Keep mesh in world space by offsetting relative to root.position (= origin)
      const initPos = new CANNON.Vec3(worldPos.x, worldPos.y, worldPos.z);
      const initQuat = new CANNON.Quaternion(pieceQuat.x, pieceQuat.y, pieceQuat.z, pieceQuat.w);

      const dBody = new CANNON.Body({
        mass: 0.14,
        material: physMats.domino,
        position: initPos.clone(),
        quaternion: initQuat.clone(),
        linearDamping: 0.12,
        angularDamping: 0.14,
      });
      dBody.addShape(new CANNON.Box(new CANNON.Vec3(0.23, 0.36, 0.065)));
      world.addBody(dBody);
      bodies.push(dBody);

      m.position.copy(worldPos).sub(origin);
      m.quaternion.copy(pieceQuat);
      root.add(m);
      dominoes.push({ body: dBody, mesh: m, initPos, initQuat, fallen: false });
    }
    runtime.dominoes = dominoes;
  } else if (placed.type === 'pendulum' || placed.type === 'seesaw') {
    addStraightChannelColliders(CELL, 0);
  } else if (placed.type === 'pulley') {
    // Bottom bucket floor & backstop + upper launch deck at gy + 2
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, DECK_THICK * 0.5, -0.25),
        new THREE.Vector3(0.68, DECK_THICK * 0.5, 0.8),
        physMats.track,
      ),
    );
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, 0.42, 0.48),
        new THREE.Vector3(0.65, 0.4, 0.1),
        physMats.track,
      ),
    );
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, 2 * LEVEL_H + DECK_THICK * 0.5, 0.32),
        new THREE.Vector3(0.68, DECK_THICK * 0.5, 0.68),
        physMats.track,
      ),
    );
  } else if (placed.type === 'bumper') {
    // Flat floor deck
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0, DECK_THICK * 0.5, 0),
        new THREE.Vector3(1.02, DECK_THICK * 0.5, 1.02),
        physMats.track,
      ),
    );
    // Bouncy 45° diagonal reflector wall (-Z <-> +X) cleanly behind the spinning cog
    const wallBody = addLocalBoxBody(
      world,
      origin,
      yaw,
      new THREE.Vector3(-0.44, DECK_THICK + 0.32, 0.44),
      new THREE.Vector3(1.12, 0.36, 0.1),
      physMats.bouncy,
      new THREE.Euler(0, -Math.PI / 4, 0),
    );
    bodies.push(wallBody);
    runtime.bumperBodyId = wallBody.id;

    // Inner corner post collider
    bodies.push(
      addLocalBoxBody(
        world,
        origin,
        yaw,
        new THREE.Vector3(0.75, DECK_THICK + 0.26, -0.75),
        new THREE.Vector3(0.22, 0.28, 0.22),
        physMats.track,
      ),
    );
  }

  return runtime;
}

/** Resets transient per-run animations & real physics dominoes on a piece. */
export function resetPieceRuntime(rt: PieceRuntime): void {
  rt.lastTriggerTime = -10;
  rt.springAnim = 0;
  rt.bumperGlow = 0;
  rt.bellAngle = 0;
  rt.bellVel = 0;
  if (rt.liftPlatform) rt.liftPlatform.position.y = DECK_THICK + 0.02;
  if (rt.springPad) rt.springPad.position.y = DECK_THICK + 0.06;
  if (rt.xyloBars) {
    for (const bar of rt.xyloBars) {
      bar.triggered = false;
      bar.dip = 0;
      bar.glow = 0;
      bar.mesh.position.y = bar.baseY;
      bar.mat.emissiveIntensity = 0.14;
    }
  }
  rt.relayState = 'ready';
  rt.relayTimer = 0;
  if (rt.relayMarble) rt.relayMarble.visible = true;
  if (rt.hammerPivot) rt.hammerPivot.rotation.x = 1.08;
  if (rt.seesawPivot) rt.seesawPivot.rotation.x = -0.26;
  if (rt.pulleyWheel) rt.pulleyWheel.rotation.z = 0;
  if (rt.pulleyBucket) rt.pulleyBucket.position.y = DECK_THICK + 0.28;
  if (rt.pulleyGate) rt.pulleyGate.rotation.x = 0;
  if (rt.dominoes) {
    const origin = gridToWorld(rt.placed.gx, rt.placed.gy, rt.placed.gz);
    for (const d of rt.dominoes) {
      d.body.position.copy(d.initPos);
      d.body.quaternion.copy(d.initQuat);
      d.body.velocity.set(0, 0, 0);
      d.body.angularVelocity.set(0, 0, 0);
      d.body.collisionResponse = true;
      d.body.wakeUp();
      d.fallen = false;
      d.mesh.position.set(d.initPos.x - origin.x, d.initPos.y - origin.y, d.initPos.z - origin.z);
      d.mesh.quaternion.set(d.initQuat.x, d.initQuat.y, d.initQuat.z, d.initQuat.w);
    }
  }
}

/** Animates a placed piece every frame (spinning cogs, xylophone glow, bell swing, domino sync). */
export function updatePieceRuntime(rt: PieceRuntime, dt: number, time: number): void {
  if (rt.bumperCog) {
    // spinDir = -1 spins CCW from above (sweeping +X -> -Z); +1 spins CW (sweeping -Z -> +X)
    rt.bumperCog.rotation.z += rt.spinDir * dt * 3.2;
  }
  if (rt.bumperCapMat && rt.bumperGlow !== undefined) {
    rt.bumperGlow = Math.max(0, rt.bumperGlow - dt * 2.8);
    rt.bumperCapMat.emissiveIntensity = 0.4 + rt.bumperGlow * 2.8;
  }
  if (rt.chevronMat) {
    rt.chevronMat.emissiveIntensity = 1.2 + Math.sin(time * 6.5) * 0.45;
  }
  if (rt.springPad && rt.springAnim !== undefined) {
    if (rt.springAnim > 0) {
      rt.springAnim = Math.max(0, rt.springAnim - dt * 3.5);
      const kick = Math.sin(rt.springAnim * Math.PI * 3) * 0.16 * rt.springAnim;
      rt.springPad.position.y = DECK_THICK + 0.06 + kick;
    } else {
      rt.springPad.position.y = DECK_THICK + 0.06;
    }
  }
  if (rt.xyloBars) {
    for (const bar of rt.xyloBars) {
      bar.dip = THREE.MathUtils.lerp(bar.dip, 0, Math.min(1, dt * 11));
      bar.mesh.position.y = bar.baseY + bar.dip;
      bar.glow = Math.max(0, bar.glow - dt * 2.2);
      bar.mat.emissiveIntensity = 0.14 + bar.glow * 2.6;
    }
  }
  if (rt.bellPivot && rt.bellAngle !== undefined && rt.bellVel !== undefined) {
    const acc = -18 * rt.bellAngle - 1.6 * rt.bellVel;
    rt.bellVel += acc * dt;
    rt.bellAngle += rt.bellVel * dt;
    rt.bellPivot.rotation.x = rt.bellAngle;
  }
  if (rt.dominoes) {
    const origin = gridToWorld(rt.placed.gx, rt.placed.gy, rt.placed.gz);
    for (const d of rt.dominoes) {
      d.mesh.position.set(
        d.body.position.x - origin.x,
        d.body.position.y - origin.y,
        d.body.position.z - origin.z,
      );
      d.mesh.quaternion.set(
        d.body.quaternion.x,
        d.body.quaternion.y,
        d.body.quaternion.z,
        d.body.quaternion.w,
      );
    }
  }
}

/** Creates a translucent 3D placement ghost preview with flow highlight. */
export function buildGhostVisual(
  type: PieceType,
  mats: WorkshopMaterials,
  valid: boolean,
  spinDir: 1 | -1 = -1,
): THREE.Group {
  const built = buildPieceVisual(type, mats, true, spinDir);
  const ghostMat = valid ? mats.ghostValid : mats.ghostInvalid;
  built.group.traverse((obj) => {
    if (obj instanceof THREE.Mesh) {
      obj.material = ghostMat;
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });
  return built.group;
}
