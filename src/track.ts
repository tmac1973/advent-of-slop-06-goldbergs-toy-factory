import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import type { SteampunkMaterials } from './textures';
import { createGearMesh } from './tower';

export const TOY_RADIUS = 0.44;
export const TRACK_Y_TOP = 25.2;
export const TRACK_Y_BOT = 2.0;
export const TRACK_THETA_TOTAL = 3.92 * Math.PI; // ~2 full spiral turns ending right next to the hoist elevator
export const TRACK_BASE_RADIUS = 6.5;

export interface TrackSample {
  s: number;
  theta: number;
  radius: number;
  width: number;
  pos: THREE.Vector3;
  tangent: THREE.Vector3;
  radialOut: THREE.Vector3;
  normalUp: THREE.Vector3;
}

export interface StageInfo {
  index: number;
  title: string;
  subtitle: string;
}

export interface DominoItem {
  body: CANNON.Body;
  mesh: THREE.Mesh;
  initPos: CANNON.Vec3;
  initQuat: CANNON.Quaternion;
  fallen: boolean;
  s: number;
}

export interface XylophoneBar {
  s: number;
  pos: THREE.Vector3;
  mesh: THREE.Mesh;
  mat: THREE.MeshStandardMaterial;
  basePos: THREE.Vector3;
  normalUp: THREE.Vector3;
  dip: number;
  dipVel: number;
  glow: number;
  triggered: boolean;
  noteIndex: number;
}

export interface PlinkoBumper {
  pos: THREE.Vector3;
  mesh: THREE.Object3D;
  capMat: THREE.MeshStandardMaterial;
  glow: number;
  body: CANNON.Body;
  spinSpeed: number;
  lastHitTime: number;
}

export interface SteamPressStation {
  s: number;
  pos: THREE.Vector3;
  pistonGroup: THREE.Group;
  pressAnim: number;
  triggered: boolean;
  stage: 'face' | 'key';
}

export interface TrackRig {
  group: THREE.Group;
  dominoes: DominoItem[];
  seesaw: {
    s: number;
    pos: THREE.Vector3;
    beamPivot: THREE.Group;
    gatePivot: THREE.Group;
    tilt: number;
    triggered: boolean;
  };
  drumPad: {
    s: number;
    pos: THREE.Vector3;
    mesh: THREE.Mesh;
    bounceAnim: number;
    triggered: boolean;
  };
  xylophoneBars: XylophoneBar[];
  cauldron: {
    s: number;
    pos: THREE.Vector3;
    paddle: THREE.Group;
    triggered: boolean;
  };
  plinkoBumpers: PlinkoBumper[];
  presses: SteamPressStation[];
  bell: {
    s: number;
    pos: THREE.Vector3;
    pivot: THREE.Group;
    angle: number;
    angularVel: number;
    triggered: boolean;
  };
  elevator: {
    group: THREE.Group;
    cage: THREE.Group;
    counterweight: THREE.Group;
    shaftPosXZ: THREE.Vector2;
    setProgress: (t: number) => void;
    getCageWorldPos: (out?: THREE.Vector3) => THREE.Vector3;
  };
  resetCycle: () => void;
  update: (time: number, dt: number) => void;
}

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = THREE.MathUtils.clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Smooth width envelope for wider stations (Domino Balcony & Plinko Gallery). */
export function getTrackWidth(s: number): number {
  let w = 1.32;
  // Domino Balcony widening: s in [0.11, 0.26]
  const dominoBump = smoothstep(0.105, 0.13, s) * (1 - smoothstep(0.245, 0.27, s));
  w += dominoBump * 1.15;
  // Plinko Cog-Bumper Gallery widening: s in [0.54, 0.72]
  const plinkoBump = smoothstep(0.535, 0.565, s) * (1 - smoothstep(0.70, 0.73, s));
  w += plinkoBump * 2.15;
  return w;
}

/** Slight organic radius breath for visual interest while staying clean of the tower core. */
export function getTrackRadius(s: number): number {
  const dominoOut = smoothstep(0.11, 0.135, s) * (1 - smoothstep(0.24, 0.27, s)) * 0.25;
  const plinkoOut = smoothstep(0.54, 0.57, s) * (1 - smoothstep(0.70, 0.73, s)) * 0.35;
  return TRACK_BASE_RADIUS + dominoOut + plinkoOut;
}

export function sampleTrackPosition(s: number, out = new THREE.Vector3()): THREE.Vector3 {
  const cs = THREE.MathUtils.clamp(s, 0, 1);
  const theta = cs * TRACK_THETA_TOTAL;
  const r = getTrackRadius(cs);
  // Subtle steeper drop through Plinko and final swoop for exciting pace
  const y = THREE.MathUtils.lerp(TRACK_Y_TOP, TRACK_Y_BOT, cs);
  out.set(Math.cos(theta) * r, y, Math.sin(theta) * r);
  return out;
}

export function sampleTrack(s: number): TrackSample {
  const cs = THREE.MathUtils.clamp(s, 0, 1);
  const eps = 0.0008;
  const pPrev = sampleTrackPosition(Math.max(0, cs - eps));
  const pNext = sampleTrackPosition(Math.min(1, cs + eps));
  const pos = sampleTrackPosition(cs);

  const tangent = pNext.clone().sub(pPrev).normalize();
  const theta = cs * TRACK_THETA_TOTAL;
  const rawRadial = new THREE.Vector3(Math.cos(theta), 0, Math.sin(theta));
  // Orthogonalize radialOut against tangent
  const radialOut = rawRadial.clone().addScaledVector(tangent, -rawRadial.dot(tangent)).normalize();
  // Right-handed frame: X = radialOut, Y = normalUp = Z x X, Z = tangent
  const normalUp = new THREE.Vector3().crossVectors(tangent, radialOut).normalize();

  return {
    s: cs,
    theta,
    radius: getTrackRadius(cs),
    width: getTrackWidth(cs),
    pos,
    tangent,
    radialOut,
    normalUp,
  };
}

/** Finds closest parametric track progress s near a hint (prevents cross-turn jumps). */
export function findClosestTrackS(pos: THREE.Vector3, hintS: number): number {
  const windowHalf = 0.06;
  const sMin = Math.max(0, hintS - windowHalf);
  const sMax = Math.min(1, hintS + windowHalf);
  let bestS = hintS;
  let bestD2 = Infinity;
  const tmp = new THREE.Vector3();

  const steps = 40;
  for (let i = 0; i <= steps; i++) {
    const s = sMin + ((sMax - sMin) * i) / steps;
    sampleTrackPosition(s, tmp);
    const d2 = tmp.distanceToSquared(pos);
    if (d2 < bestD2) {
      bestD2 = d2;
      bestS = s;
    }
  }
  return bestS;
}

export function getStageAtS(s: number, isElevator = false): StageInfo {
  if (isElevator) {
    return { index: 7, title: 'Counterweight Hoist', subtitle: 'Ascending to the Summit' };
  }
  if (s < 0.115) return { index: 0, title: 'Cuckoo Summit', subtitle: 'Brass Launch Chute' };
  if (s < 0.27) return { index: 1, title: 'Domino Balcony', subtitle: 'Counterweight Seesaw Gate' };
  if (s < 0.45) return { index: 2, title: 'Brass Xylophone', subtitle: 'Clockwork Chime Spiral' };
  if (s < 0.55) return { index: 3, title: 'Enamel Cauldron', subtitle: 'Alchemical Varnish Vat' };
  if (s < 0.725) return { index: 4, title: 'Plinko Cog Gallery', subtitle: 'Pendulum Pinball Run' };
  if (s < 0.89) return { index: 5, title: 'Steam-Press Tunnel', subtitle: 'Clockwork Toy Assembly' };
  return { index: 6, title: 'The Grand Bronze Bell', subtitle: 'Foundry Dispatch' };
}

function makeBasisQuaternion(radialOut: THREE.Vector3, normalUp: THREE.Vector3, tangent: THREE.Vector3): THREE.Quaternion {
  const m = new THREE.Matrix4().makeBasis(radialOut, normalUp, tangent);
  return new THREE.Quaternion().setFromRotationMatrix(m);
}

export interface PhysicsMaterials {
  track: CANNON.Material;
  bouncy: CANNON.Material;
  domino: CANNON.Material;
}

export function buildTrackAndPhysics(
  world: CANNON.World,
  mats: SteampunkMaterials,
  physMats: PhysicsMaterials,
): TrackRig {
  const group = new THREE.Group();

  // =========================================================================
  // 1. CONTINUOUS SPIRAL TRACK BED, GUARD RAILS & ALIGNED PHYSICS COLLIDERS
  // =========================================================================
  const SEGMENTS = 150;
  const floorThickness = 0.26;
  const railHeight = 0.62;
  const railThick = 0.14;

  const innerRailPts: THREE.Vector3[] = [];
  const outerRailPts: THREE.Vector3[] = [];
  const innerTopPts: THREE.Vector3[] = [];
  const outerTopPts: THREE.Vector3[] = [];

  for (let i = 0; i < SEGMENTS; i++) {
    const s0 = i / SEGMENTS;
    const s1 = (i + 1) / SEGMENTS;
    const sm = (s0 + s1) * 0.5;
    const p0 = sampleTrackPosition(s0);
    const p1 = sampleTrackPosition(s1);
    const sample = sampleTrack(sm);

    const segLen = p0.distanceTo(p1);
    const quat = makeBasisQuaternion(sample.radialOut, sample.normalUp, sample.tangent);
    const cQuat = new CANNON.Quaternion(quat.x, quat.y, quat.z, quat.w);

    const halfW = sample.width * 0.5;
    const isPlinko = sm >= 0.545 && sm <= 0.72;
    const isXylophone = sm >= 0.275 && sm <= 0.445;

    // Physics floor collider (slightly overlapped along Z for seamless rolling!)
    const floorCenter = sample.pos.clone().addScaledVector(sample.normalUp, -floorThickness * 0.5);
    const floorBody = new CANNON.Body({
      mass: 0,
      material: physMats.track,
      position: new CANNON.Vec3(floorCenter.x, floorCenter.y, floorCenter.z),
      quaternion: cQuat,
    });
    floorBody.addShape(
      new CANNON.Box(new CANNON.Vec3(halfW + 0.18, floorThickness * 0.5, segLen * 0.62)),
    );
    world.addBody(floorBody);

    // Side guardrail physics colliders (taller in Plinko)
    const wallH = isPlinko ? 1.65 : railHeight + 0.35;
    for (const side of [-1, 1] as const) {
      const wallPos = sample.pos
        .clone()
        .addScaledVector(sample.radialOut, side * (halfW + railThick * 0.5))
        .addScaledVector(sample.normalUp, wallH * 0.5 - 0.12);
      const wallBody = new CANNON.Body({
        mass: 0,
        material: physMats.track,
        position: new CANNON.Vec3(wallPos.x, wallPos.y, wallPos.z),
        quaternion: cQuat,
      });
      wallBody.addShape(
        new CANNON.Box(new CANNON.Vec3(railThick * 0.5 + 0.08, wallH * 0.5, segLen * 0.62)),
      );
      world.addBody(wallBody);
    }

    // Plinko glass roof collider so lively bounces never escape upward
    if (isPlinko) {
      const roofPos = sample.pos.clone().addScaledVector(sample.normalUp, 1.55);
      const roofBody = new CANNON.Body({
        mass: 0,
        material: physMats.track,
        position: new CANNON.Vec3(roofPos.x, roofPos.y, roofPos.z),
        quaternion: cQuat,
      });
      roofBody.addShape(new CANNON.Box(new CANNON.Vec3(halfW + 0.2, 0.12, segLen * 0.62)));
      world.addBody(roofBody);
    }

    // Visual track bed plank (skip solid deck in Xylophone so bars float visibly over brass rails!)
    if (!isXylophone) {
      const deckMat = isPlinko ? mats.darkWood : i % 2 === 0 ? mats.darkWood : mats.castIron;
      const deckMesh = new THREE.Mesh(
        new THREE.BoxGeometry(sample.width + 0.1, floorThickness * 0.72, segLen * 1.08),
        deckMat,
      );
      deckMesh.position.copy(floorCenter);
      deckMesh.quaternion.copy(quat);
      deckMesh.castShadow = true;
      deckMesh.receiveShadow = true;
      group.add(deckMesh);
    } else {
      // Twin iron under-stringers supporting xylophone
      for (const side of [-0.42, 0.42]) {
        const stringer = new THREE.Mesh(
          new THREE.BoxGeometry(0.14, 0.16, segLen * 1.08),
          mats.castIron,
        );
        stringer.position
          .copy(sample.pos)
          .addScaledVector(sample.radialOut, side * sample.width)
          .addScaledVector(sample.normalUp, -0.2);
        stringer.quaternion.copy(quat);
        group.add(stringer);
      }
    }

    // Collect smooth rail tube points
    innerRailPts.push(
      sample.pos
        .clone()
        .addScaledVector(sample.radialOut, -halfW)
        .addScaledVector(sample.normalUp, 0.22),
    );
    outerRailPts.push(
      sample.pos
        .clone()
        .addScaledVector(sample.radialOut, halfW)
        .addScaledVector(sample.normalUp, 0.22),
    );
    innerTopPts.push(
      sample.pos
        .clone()
        .addScaledVector(sample.radialOut, -halfW)
        .addScaledVector(sample.normalUp, 0.56),
    );
    outerTopPts.push(
      sample.pos
        .clone()
        .addScaledVector(sample.radialOut, halfW)
        .addScaledVector(sample.normalUp, 0.56),
    );

    // Ornate cast-iron cantilever support brackets bolted into the tower every 7 segments
    if (i % 7 === 0) {
      const bracketLen = sample.radius - 4.55;
      const strut = new THREE.Mesh(
        new THREE.BoxGeometry(bracketLen + 0.6, 0.18, 0.22),
        mats.castIron,
      );
      const midR = 4.55 + bracketLen * 0.5;
      strut.position.set(
        Math.cos(sample.theta) * midR,
        sample.pos.y - 0.34,
        Math.sin(sample.theta) * midR,
      );
      strut.rotation.y = -sample.theta;
      group.add(strut);

      // Diagonal gusset brace underneath
      const brace = new THREE.Mesh(new THREE.BoxGeometry(bracketLen * 1.15, 0.14, 0.16), mats.brass);
      brace.position.set(
        Math.cos(sample.theta) * (midR - 0.2),
        sample.pos.y - 1.05,
        Math.sin(sample.theta) * (midR - 0.2),
      );
      brace.rotation.y = -sample.theta;
      brace.rotation.z = 0.58;
      group.add(brace);

      // Brass rail stanchion posts
      for (const side of [-1, 1] as const) {
        const post = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.07, 0.72, 8), mats.brass);
        post.position
          .copy(sample.pos)
          .addScaledVector(sample.radialOut, side * halfW)
          .addScaledVector(sample.normalUp, 0.25);
        post.quaternion.copy(quat);
        group.add(post);
      }
    }

    // Translucent riveted glass side shields along Plinko Gallery
    if (isPlinko && i % 2 === 0) {
      const glassOuter = new THREE.Mesh(
        new THREE.BoxGeometry(0.06, 1.3, segLen * 2.1),
        mats.glassGuard,
      );
      glassOuter.position
        .copy(sample.pos)
        .addScaledVector(sample.radialOut, halfW + 0.04)
        .addScaledVector(sample.normalUp, 0.78);
      glassOuter.quaternion.copy(quat);
      group.add(glassOuter);

      if (i % 4 === 0) {
        const arch = new THREE.Mesh(
          new THREE.TorusGeometry(halfW + 0.08, 0.075, 8, 16, Math.PI),
          mats.brightBrass,
        );
        arch.position.copy(sample.pos).addScaledVector(sample.normalUp, 0.25);
        arch.quaternion.copy(quat);
        group.add(arch);
      }
    }
  }

  // Smooth continuous tubular brass guide rails!
  for (const [pts, r, mat] of [
    [innerRailPts, 0.075, mats.brightBrass],
    [outerRailPts, 0.075, mats.brightBrass],
    [innerTopPts, 0.055, mats.copper],
    [outerTopPts, 0.055, mats.copper],
  ] as const) {
    const curve = new THREE.CatmullRomCurve3(pts);
    const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 220, r, 8, false), mat);
    tube.castShadow = true;
    group.add(tube);
  }

  // Backstop plate at s = 0 so the resting toy core sits cleanly on the Cuckoo Summit cradle
  {
    const s0 = sampleTrack(0.0);
    const q0 = makeBasisQuaternion(s0.radialOut, s0.normalUp, s0.tangent);
    const backPos = s0.pos.clone().addScaledVector(s0.tangent, -0.58).addScaledVector(s0.normalUp, 0.45);
    const backBody = new CANNON.Body({
      mass: 0,
      material: physMats.track,
      position: new CANNON.Vec3(backPos.x, backPos.y, backPos.z),
      quaternion: new CANNON.Quaternion(q0.x, q0.y, q0.z, q0.w),
    });
    backBody.addShape(new CANNON.Box(new CANNON.Vec3(0.8, 0.6, 0.14)));
    world.addBody(backBody);

    const cradlePlate = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.65, 0.16), mats.brass);
    cradlePlate.position.copy(backPos);
    cradlePlate.quaternion.copy(q0);
    group.add(cradlePlate);
  }

  // End bumper wall right past the Grand Bronze Bell so finished toy drops cleanly
  {
    const sEnd = sampleTrack(1.0);
    const qEnd = makeBasisQuaternion(sEnd.radialOut, sEnd.normalUp, sEnd.tangent);
    const stopPos = sEnd.pos
      .clone()
      .addScaledVector(sEnd.tangent, 0.65)
      .addScaledVector(sEnd.normalUp, 0.5);
    const stopBody = new CANNON.Body({
      mass: 0,
      material: physMats.track,
      position: new CANNON.Vec3(stopPos.x, stopPos.y, stopPos.z),
      quaternion: new CANNON.Quaternion(qEnd.x, qEnd.y, qEnd.z, qEnd.w),
    });
    stopBody.addShape(new CANNON.Box(new CANNON.Vec3(1.1, 0.85, 0.18)));
    world.addBody(stopBody);
  }

  // =========================================================================
  // 2. STAGE II — REAL PHYSICS DOMINOES & STEAM SEESAW GATE
  // =========================================================================
  const dominoes: DominoItem[] = [];
  const dominoCount = 11;
  const domW = 0.56;
  const domH = 1.38;
  const domT = 0.18;

  for (let i = 0; i < dominoCount; i++) {
    const frac = i / (dominoCount - 1);
    const s = 0.136 + frac * 0.104;
    const sample = sampleTrack(s);
    const q = makeBasisQuaternion(sample.radialOut, sample.normalUp, sample.tangent);

    // Domino #0 steps slightly into the inner path so the rolling toy physically clips it;
    // subsequent dominoes cascade along the outer balcony lane right beside the ball!
    const lateralOffset = i === 0 ? 0.08 : i === 1 ? 0.34 : 0.56;
    const pos = sample.pos
      .clone()
      .addScaledVector(sample.radialOut, lateralOffset)
      .addScaledVector(sample.normalUp, domH * 0.5 + 0.02);

    const initPos = new CANNON.Vec3(pos.x, pos.y, pos.z);
    const initQuat = new CANNON.Quaternion(q.x, q.y, q.z, q.w);

    const body = new CANNON.Body({
      mass: 0.32,
      material: physMats.domino,
      position: initPos.clone(),
      quaternion: initQuat.clone(),
      linearDamping: 0.12,
      angularDamping: 0.15,
    });
    body.addShape(new CANNON.Box(new CANNON.Vec3(domW * 0.5, domH * 0.5, domT * 0.5)));
    world.addBody(body);

    // Ornate riveted copper & mahogany domino mesh
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(domW, domH, domT),
      i % 2 === 0 ? mats.copper : mats.darkWood,
    );
    mesh.castShadow = true;
    mesh.receiveShadow = true;

    // Brass trim bands & luminous dot pip
    const trim = new THREE.Mesh(new THREE.BoxGeometry(domW + 0.03, 0.1, domT + 0.03), mats.brightBrass);
    mesh.add(trim);
    const topPip = new THREE.Mesh(new THREE.SphereGeometry(0.08, 8, 8), mats.amberGlow);
    topPip.position.set(0, 0.35, -domT * 0.5);
    mesh.add(topPip);

    mesh.position.copy(pos);
    mesh.quaternion.copy(q);
    group.add(mesh);

    dominoes.push({ body, mesh, initPos, initQuat, fallen: false, s });
  }

  // Seesaw Lever & Semaphore Gate at end of Domino Balcony (s = 0.252)
  const seesawSample = sampleTrack(0.252);
  const seesawQuat = makeBasisQuaternion(
    seesawSample.radialOut,
    seesawSample.normalUp,
    seesawSample.tangent,
  );
  const seesawGroup = new THREE.Group();
  seesawGroup.position
    .copy(seesawSample.pos)
    .addScaledVector(seesawSample.radialOut, 0.65)
    .addScaledVector(seesawSample.normalUp, 0.5);
  seesawGroup.quaternion.copy(seesawQuat);

  const fulcrum = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.24, 0.9, 8), mats.castIron);
  fulcrum.position.y = -0.1;
  seesawGroup.add(fulcrum);

  const beamPivot = new THREE.Group();
  beamPivot.position.y = 0.35;
  const beamBar = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.14, 2.2), mats.brightBrass);
  beamPivot.add(beamBar);
  const cwWeight = new THREE.Mesh(new THREE.SphereGeometry(0.32, 12, 12), mats.copper);
  cwWeight.position.z = 1.05;
  beamPivot.add(cwWeight);
  const catchCup = new THREE.Mesh(new THREE.BoxGeometry(0.55, 0.16, 0.55), mats.brass);
  catchCup.position.z = -1.0;
  beamPivot.add(catchCup);
  seesawGroup.add(beamPivot);

  // Overhead Brass Semaphore Gate Arm that swings open when seesaw trips
  const gatePivot = new THREE.Group();
  gatePivot.position.set(-0.2, 1.3, 0.3);
  const gateArm = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.18, 0.14), mats.crimsonEnamel);
  gateArm.position.x = -0.9;
  gatePivot.add(gateArm);
  const gateLamp = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 10), mats.amberGlow);
  gateLamp.position.set(-1.85, 0, 0);
  gatePivot.add(gateLamp);
  seesawGroup.add(gatePivot);
  group.add(seesawGroup);

  // Bouncy Copper Drum Trampoline Pad right at s = 0.265
  const drumSample = sampleTrack(0.265);
  const drumQuat = makeBasisQuaternion(
    drumSample.radialOut,
    drumSample.normalUp,
    drumSample.tangent,
  );
  const drumMesh = new THREE.Mesh(
    new THREE.CylinderGeometry(0.62, 0.68, 0.24, 20),
    mats.copper,
  );
  drumMesh.position.copy(drumSample.pos).addScaledVector(drumSample.normalUp, 0.03);
  drumMesh.quaternion.copy(drumQuat);
  const drumRim = new THREE.Mesh(new THREE.TorusGeometry(0.63, 0.06, 8, 20), mats.brightBrass);
  drumRim.rotation.x = Math.PI / 2;
  drumRim.position.y = 0.1;
  drumMesh.add(drumRim);
  group.add(drumMesh);

  // =========================================================================
  // 3. STAGE III — CLOCKWORK XYLOPHONE CHIME SPIRAL (s: 0.28 -> 0.44)
  // =========================================================================
  const xylophoneBars: XylophoneBar[] = [];
  const xyloCount = 14;
  for (let i = 0; i < xyloCount; i++) {
    const frac = i / (xyloCount - 1);
    const s = 0.282 + frac * 0.158;
    const sample = sampleTrack(s);
    const q = makeBasisQuaternion(sample.radialOut, sample.normalUp, sample.tangent);

    const barWidth = 1.65 - frac * 0.36; // Tapered resonant bar lengths!
    const barMat = new THREE.MeshStandardMaterial({
      color: i % 2 === 0 ? 0xe8b94d : 0xd47d42,
      emissive: 0xff8c1a,
      emissiveIntensity: 0.08,
      metalness: 0.88,
      roughness: 0.22,
    });
    const barMesh = new THREE.Mesh(new THREE.BoxGeometry(barWidth, 0.14, 0.46), barMat);
    const basePos = sample.pos.clone().addScaledVector(sample.normalUp, -0.05);
    barMesh.position.copy(basePos);
    barMesh.quaternion.copy(q);
    barMesh.castShadow = true;
    barMesh.receiveShadow = true;
    group.add(barMesh);

    xylophoneBars.push({
      s,
      pos: sample.pos.clone(),
      mesh: barMesh,
      mat: barMat,
      basePos,
      normalUp: sample.normalUp.clone(),
      dip: 0,
      dipVel: 0,
      glow: 0,
      triggered: false,
      noteIndex: i,
    });
  }

  // =========================================================================
  // 4. STAGE IV — ALCHEMICAL CRIMSON ENAMEL CAULDRON (s = 0.495)
  // =========================================================================
  const caulSample = sampleTrack(0.495);
  const caulQuat = makeBasisQuaternion(
    caulSample.radialOut,
    caulSample.normalUp,
    caulSample.tangent,
  );
  const caulGroup = new THREE.Group();
  caulGroup.position.copy(caulSample.pos);
  caulGroup.quaternion.copy(caulQuat);

  // Ornate open-sided copper varnish archway & cauldron basin underneath track
  const vatBasin = new THREE.Mesh(
    new THREE.CylinderGeometry(1.15, 0.88, 1.05, 18, 1, false),
    mats.copper,
  );
  vatBasin.position.y = -0.78;
  vatBasin.castShadow = true;
  caulGroup.add(vatBasin);

  const vatRim = new THREE.Mesh(new THREE.TorusGeometry(1.16, 0.11, 10, 24), mats.brightBrass);
  vatRim.rotation.x = Math.PI / 2;
  vatRim.position.y = -0.26;
  caulGroup.add(vatRim);

  // Glowing crimson molten enamel surface shimmering inside the cauldron
  const enamelPoolMat = new THREE.MeshStandardMaterial({
    color: 0xd91c28,
    emissive: 0xa60c18,
    emissiveIntensity: 1.5,
    roughness: 0.12,
    metalness: 0.25,
  });
  const enamelPool = new THREE.Mesh(new THREE.CircleGeometry(1.06, 20), enamelPoolMat);
  enamelPool.rotation.x = -Math.PI / 2;
  enamelPool.position.y = -0.26;
  caulGroup.add(enamelPool);

  // Overhead brass enamel spray hood + spinning paddle wheel
  const hoodArch = new THREE.Mesh(
    new THREE.TorusGeometry(1.1, 0.16, 10, 18, Math.PI),
    mats.copper,
  );
  hoodArch.position.y = 0.35;
  caulGroup.add(hoodArch);

  const chimney = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.42, 1.3, 12), mats.brass);
  chimney.position.y = 1.95;
  caulGroup.add(chimney);

  const paddle = new THREE.Group();
  paddle.position.set(0, 1.02, 0);
  const axle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 1.9, 10), mats.brightBrass);
  axle.rotation.z = Math.PI / 2;
  paddle.add(axle);
  for (let p = 0; p < 6; p++) {
    const blade = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.08, 0.35), mats.brass);
    const a = (p / 6) * Math.PI * 2;
    blade.position.set(0, Math.sin(a) * 0.42, Math.cos(a) * 0.42);
    blade.rotation.x = -a;
    paddle.add(blade);
  }
  caulGroup.add(paddle);

  const caulLight = new THREE.PointLight(0xff3b2f, 22, 9, 1.6);
  caulLight.position.set(0, 0.8, 0);
  caulGroup.add(caulLight);

  group.add(caulGroup);

  // =========================================================================
  // 5. STAGE V — PLINKO COG-BUMPER GALLERY (s: 0.56 -> 0.705)
  // =========================================================================
  // Track half-width here is ~1.735; ball diameter is 0.88; bumper radius is 0.22.
  // Every bumper is spaced with >= 1.15 units clearance on BOTH sides so wedging is impossible!
  const plinkoBumpers: PlinkoBumper[] = [];
  const bumperLayout: Array<[number, number]> = [
    [0.572, 0.04],
    [0.59, -0.36],
    [0.608, 0.36],
    [0.626, -0.32],
    [0.644, 0.34],
    [0.662, -0.04],
    [0.68, -0.38],
    [0.696, 0.32],
  ];

  const bumperRadius = 0.22;
  const bumperHeight = 0.92;
  for (let i = 0; i < bumperLayout.length; i++) {
    const entry = bumperLayout[i];
    if (!entry) continue;
    const [bs, lat] = entry;
    const sample = sampleTrack(bs);
    const q = makeBasisQuaternion(sample.radialOut, sample.normalUp, sample.tangent);

    const pos = sample.pos
      .clone()
      .addScaledVector(sample.radialOut, lat)
      .addScaledVector(sample.normalUp, bumperHeight * 0.5);

    const body = new CANNON.Body({
      mass: 0,
      material: physMats.bouncy,
      position: new CANNON.Vec3(pos.x, pos.y, pos.z),
      quaternion: new CANNON.Quaternion(q.x, q.y, q.z, q.w),
    });
    body.addShape(new CANNON.Cylinder(bumperRadius, bumperRadius, bumperHeight, 12));
    world.addBody(body);

    const holder = new THREE.Group();
    holder.position.copy(pos);
    holder.quaternion.copy(q);

    // Spinning miniature brass gear bumper!
    const cog = createGearMesh(bumperRadius + 0.04, 10, 0.28, mats.brightBrass, 0);
    cog.rotation.x = Math.PI / 2;
    cog.position.y = -0.15;
    holder.add(cog);

    const post = new THREE.Mesh(
      new THREE.CylinderGeometry(bumperRadius * 0.62, bumperRadius * 0.72, bumperHeight, 12),
      mats.copper,
    );
    holder.add(post);

    const capMat = new THREE.MeshStandardMaterial({
      color: 0xffc85a,
      emissive: 0xff8c1a,
      emissiveIntensity: 0.25,
      metalness: 0.6,
      roughness: 0.22,
    });
    const cap = new THREE.Mesh(new THREE.SphereGeometry(bumperRadius * 0.78, 12, 10), capMat);
    cap.position.y = bumperHeight * 0.5;
    holder.add(cap);

    group.add(holder);

    plinkoBumpers.push({
      pos,
      mesh: cog,
      capMat,
      glow: 0,
      body,
      spinSpeed: (i % 2 === 0 ? 1 : -1) * (2.0 + (i % 3) * 0.6),
      lastHitTime: -10,
    });
  }

  // =========================================================================
  // 6. STAGE VI — STEAM-PRESS ASSEMBLY TUNNEL (s = 0.775 & s = 0.845)
  // =========================================================================
  const presses: SteamPressStation[] = [];
  const pressSpecs: Array<{ s: number; stage: 'face' | 'key' }> = [
    { s: 0.775, stage: 'face' },
    { s: 0.845, stage: 'key' },
  ];

  for (const spec of pressSpecs) {
    const sample = sampleTrack(spec.s);
    const q = makeBasisQuaternion(sample.radialOut, sample.normalUp, sample.tangent);

    const gantry = new THREE.Group();
    gantry.position.copy(sample.pos);
    gantry.quaternion.copy(q);

    // Heavy cast-iron side pillars + overhead boiler arch
    for (const side of [-0.95, 0.95]) {
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.28, 2.8, 0.45), mats.castIron);
      pillar.position.set(side, 1.3, 0);
      pillar.castShadow = true;
      gantry.add(pillar);

      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.14, 10, 10), mats.amberGlow);
      lamp.position.set(side * 0.78, 2.05, 0.28);
      gantry.add(lamp);
    }

    const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.5, 0.95), mats.copper);
    crossBeam.position.set(0, 2.75, 0);
    crossBeam.castShadow = true;
    gantry.add(crossBeam);

    const steamCylinder = new THREE.Mesh(
      new THREE.CylinderGeometry(0.45, 0.48, 1.2, 14),
      mats.brass,
    );
    steamCylinder.position.set(0, 3.45, 0);
    gantry.add(steamCylinder);

    // Reciprocating brass stamping piston head
    const pistonGroup = new THREE.Group();
    pistonGroup.position.set(0, 2.1, 0);
    const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 1.5, 10), mats.brightBrass);
    rod.position.y = 0.55;
    pistonGroup.add(rod);

    const stampHead = new THREE.Mesh(
      new THREE.CylinderGeometry(0.58, 0.64, 0.36, 16),
      spec.stage === 'face' ? mats.brightBrass : mats.copper,
    );
    stampHead.position.y = -0.15;
    pistonGroup.add(stampHead);

    const glowRing = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.06, 8, 20), mats.amberGlow);
    glowRing.rotation.x = Math.PI / 2;
    glowRing.position.y = -0.3;
    pistonGroup.add(glowRing);

    gantry.add(pistonGroup);
    group.add(gantry);

    presses.push({
      s: spec.s,
      pos: sample.pos.clone(),
      pistonGroup,
      pressAnim: 0,
      triggered: false,
      stage: spec.stage,
    });
  }

  // =========================================================================
  // 7. STAGE VII — THE GRAND BRONZE TOWER BELL (s = 0.985)
  // =========================================================================
  const bellSample = sampleTrack(0.985);
  const bellQuat = makeBasisQuaternion(
    bellSample.radialOut,
    bellSample.normalUp,
    bellSample.tangent,
  );
  const bellStand = new THREE.Group();
  bellStand.position.copy(bellSample.pos);
  bellStand.quaternion.copy(bellQuat);

  // Ornate twin-post bronze belfry frame straddling the track exit
  for (const side of [-1.25, 1.25]) {
    const leg = new THREE.Mesh(new THREE.BoxGeometry(0.28, 3.8, 0.34), mats.castIron);
    leg.position.set(side, 1.7, 0.25);
    leg.castShadow = true;
    bellStand.add(leg);
  }
  const belfryTop = new THREE.Mesh(new THREE.BoxGeometry(2.9, 0.36, 0.52), mats.darkWood);
  belfryTop.position.set(0, 3.6, 0.25);
  bellStand.add(belfryTop);

  // Swinging Bell Pivot
  const bellPivot = new THREE.Group();
  bellPivot.position.set(0, 3.35, 0.25);

  // Lathe-turned bronze bell profile
  const bellProfile = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.32, -0.08),
    new THREE.Vector2(0.55, -0.45),
    new THREE.Vector2(0.68, -1.2),
    new THREE.Vector2(0.98, -1.78),
    new THREE.Vector2(1.16, -2.02),
    new THREE.Vector2(1.04, -2.06),
  ];
  const bellGeo = new THREE.LatheGeometry(bellProfile, 28);
  const bellMat = new THREE.MeshStandardMaterial({
    color: 0xd8a346,
    metalness: 0.9,
    roughness: 0.24,
  });
  const bellMesh = new THREE.Mesh(bellGeo, bellMat);
  bellMesh.castShadow = true;
  bellPivot.add(bellMesh);

  // Decorative brass ribs on the bell
  const bellLip = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.08, 10, 28), mats.brightBrass);
  bellLip.rotation.x = Math.PI / 2;
  bellLip.position.y = -1.98;
  bellPivot.add(bellLip);

  // Suspended clapper hanging inside the bell right at toy impact height!
  const clapperStem = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 2.35, 8), mats.castIron);
  clapperStem.position.y = -1.25;
  bellPivot.add(clapperStem);
  const clapperBall = new THREE.Mesh(new THREE.SphereGeometry(0.24, 12, 12), mats.brightBrass);
  clapperBall.position.y = -2.42;
  bellPivot.add(clapperBall);

  bellStand.add(bellPivot);
  group.add(bellStand);

  // =========================================================================
  // 8. STAGE VIII — VERTICAL COUNTERWEIGHT BRASS HOIST ELEVATOR
  // =========================================================================
  // Positioned cleanly just outside the spiral at (r = 8.45, theta = -0.05*PI)
  const elevAngle = -0.05 * Math.PI;
  const elevR = 8.45;
  const elevX = Math.cos(elevAngle) * elevR;
  const elevZ = Math.sin(elevAngle) * elevR;
  const elevGroup = new THREE.Group();
  elevGroup.position.set(elevX, 0, elevZ);
  elevGroup.rotation.y = -elevAngle;

  const shaftHeight = 27.6;
  // Twin vertical brass guide rods + iron truss framing
  for (const gz of [-0.72, 0.72]) {
    const rod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.09, 0.09, shaftHeight, 10),
      mats.brightBrass,
    );
    rod.position.set(0, shaftHeight * 0.5 + 0.5, gz);
    elevGroup.add(rod);

    // Back iron rails for counterweight
    const cwRod = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.06, shaftHeight, 8),
      mats.castIron,
    );
    cwRod.position.set(0.82, shaftHeight * 0.5 + 0.5, gz * 0.6);
    elevGroup.add(cwRod);
  }

  // Horizontal truss ties anchoring hoist shaft back into the main tower
  for (let ty = 3; ty <= 27; ty += 6) {
    const tie = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.16, 0.22), mats.castIron);
    tie.position.set(-1.9, ty, 0);
    elevGroup.add(tie);
  }

  // Top pulley wheel housing
  const pulleyWheel = createGearMesh(0.88, 16, 0.22, mats.brightBrass, 5);
  pulleyWheel.position.set(0.35, shaftHeight + 0.55, 0);
  elevGroup.add(pulleyWheel);

  // Upper angled brass loading bridge from elevator (r=8.45) inward to Cuckoo Summit (r=6.5)
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.14, 1.0), mats.brass);
  bridge.position.set(-1.0, TRACK_Y_TOP + 0.25, 0.45);
  bridge.rotation.z = 0.22;
  elevGroup.add(bridge);

  // Lit Brass Filigree Elevator Cage
  const cage = new THREE.Group();
  const cageFloor = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.16, 1.35), mats.brass);
  cageFloor.position.y = -0.5;
  cage.add(cageFloor);

  const cageRoof = new THREE.Mesh(new THREE.ConeGeometry(0.95, 0.55, 4), mats.copper);
  cageRoof.rotation.y = Math.PI / 4;
  cageRoof.position.y = 1.02;
  cage.add(cageRoof);

  // 4 slender brass corner bars
  for (const cx of [-0.56, 0.56]) {
    for (const cz of [-0.58, 0.58]) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 1.3, 6), mats.brightBrass);
      bar.position.set(cx, 0.15, cz);
      cage.add(bar);
    }
  }
  const cageLantern = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), mats.amberGlow);
  cageLantern.position.y = 0.7;
  cage.add(cageLantern);
  const cageLight = new THREE.PointLight(0xffb44c, 18, 9, 1.5);
  cageLight.position.y = 0.4;
  cage.add(cageLight);

  // Hoist cable attached to cage top
  const hoistCable = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, shaftHeight, 6), mats.castIron);
  hoistCable.position.set(0, shaftHeight * 0.5 + 0.5, 0);
  elevGroup.add(hoistCable);

  elevGroup.add(cage);

  // Heavy Cast-Iron Counterweight (descends as cage ascends!)
  const counterweight = new THREE.Group();
  const cwBlock = new THREE.Mesh(new THREE.BoxGeometry(0.45, 1.8, 0.72), mats.castIron);
  counterweight.add(cwBlock);
  const cwBand = new THREE.Mesh(new THREE.BoxGeometry(0.49, 0.2, 0.76), mats.brass);
  counterweight.add(cwBand);
  counterweight.position.set(0.82, TRACK_Y_TOP, 0);
  elevGroup.add(counterweight);

  group.add(elevGroup);

  const setElevatorProgress = (t: number): void => {
    const ct = THREE.MathUtils.clamp(t, 0, 1);
    // Smooth ease in-out for mechanical elegance
    const eased = ct * ct * (3 - 2 * ct);
    const cageY = THREE.MathUtils.lerp(1.85, TRACK_Y_TOP + 0.5, eased);
    const cwY = THREE.MathUtils.lerp(TRACK_Y_TOP, 2.4, eased);
    cage.position.set(0, cageY, 0);
    counterweight.position.set(0.82, cwY, 0);
    pulleyWheel.rotation.z = -eased * Math.PI * 10;
  };
  setElevatorProgress(0);

  const getCageWorldPos = (out = new THREE.Vector3()): THREE.Vector3 => {
    cage.updateWorldMatrix(true, false);
    return cage.getWorldPosition(out);
  };

  // =========================================================================
  // RESET & ANIMATION UPDATE
  // =========================================================================
  const seesawState = {
    s: 0.252,
    pos: seesawSample.pos.clone(),
    beamPivot,
    gatePivot,
    tilt: 0,
    triggered: false,
  };

  const drumState = {
    s: 0.265,
    pos: drumSample.pos.clone(),
    mesh: drumMesh,
    bounceAnim: 0,
    triggered: false,
  };

  const cauldronState = {
    s: 0.495,
    pos: caulSample.pos.clone(),
    paddle,
    triggered: false,
  };

  const bellState = {
    s: 0.985,
    pos: bellSample.pos.clone(),
    pivot: bellPivot,
    angle: 0,
    angularVel: 0,
    triggered: false,
  };

  const resetCycle = (): void => {
    for (const d of dominoes) {
      d.body.position.copy(d.initPos);
      d.body.quaternion.copy(d.initQuat);
      d.body.velocity.set(0, 0, 0);
      d.body.angularVelocity.set(0, 0, 0);
      d.body.wakeUp();
      d.fallen = false;
    }
    seesawState.triggered = false;
    drumState.triggered = false;
    cauldronState.triggered = false;
    for (const bar of xylophoneBars) {
      bar.triggered = false;
    }
    for (const press of presses) {
      press.triggered = false;
    }
    bellState.triggered = false;
  };

  const update = (time: number, dt: number): void => {
    // Sync real physics dominoes to Three.js meshes
    for (const d of dominoes) {
      d.mesh.position.set(d.body.position.x, d.body.position.y, d.body.position.z);
      d.mesh.quaternion.set(
        d.body.quaternion.x,
        d.body.quaternion.y,
        d.body.quaternion.z,
        d.body.quaternion.w,
      );
    }

    // Seesaw smooth tilt & semaphore gate swing
    const targetTilt = seesawState.triggered ? 1 : 0;
    seesawState.tilt = THREE.MathUtils.lerp(seesawState.tilt, targetTilt, Math.min(1, dt * 6));
    seesawState.beamPivot.rotation.x = -0.22 + seesawState.tilt * 0.56;
    seesawState.gatePivot.rotation.z = seesawState.tilt * 1.15;

    // Drum pad spring rebound
    if (drumState.bounceAnim > 0) {
      drumState.bounceAnim = Math.max(0, drumState.bounceAnim - dt * 3.8);
      const s = 1 + Math.sin(drumState.bounceAnim * Math.PI * 3) * 0.18 * drumState.bounceAnim;
      drumState.mesh.scale.set(s, 1 / s, s);
    } else {
      drumState.mesh.scale.set(1, 1, 1);
    }

    // Xylophone damped spring dip + emissive glow decay
    for (const bar of xylophoneBars) {
      const springK = 140;
      const damp = 12;
      const acc = -springK * bar.dip - damp * bar.dipVel;
      bar.dipVel += acc * dt;
      bar.dip += bar.dipVel * dt;
      bar.mesh.position.copy(bar.basePos).addScaledVector(bar.normalUp, bar.dip);

      bar.glow = Math.max(0, bar.glow - dt * 1.9);
      bar.mat.emissiveIntensity = 0.08 + bar.glow * 2.4;
    }

    // Cauldron churn wheel
    cauldronState.paddle.rotation.x += dt * 2.6;
    enamelPoolMat.emissiveIntensity = 1.35 + Math.sin(time * 4.5) * 0.28;

    // Plinko spinning cog bumpers + glow decay (extruded gear lies in XY, so rotate Z!)
    for (const b of plinkoBumpers) {
      b.mesh.rotation.z += b.spinSpeed * dt;
      b.glow = Math.max(0, b.glow - dt * 2.5);
      b.capMat.emissiveIntensity = 0.25 + b.glow * 3.0;
    }

    // Steam press slamming piston animations
    for (const press of presses) {
      if (press.pressAnim > 0) {
        press.pressAnim = Math.max(0, press.pressAnim - dt * 1.6);
        // Fast punch down, smooth hydraulic retract
        const p = press.pressAnim;
        const stroke = p > 0.55 ? (1 - p) / 0.45 : p / 0.55;
        press.pistonGroup.position.y = 2.1 - stroke * 1.08;
      } else {
        press.pistonGroup.position.y = 2.1 + Math.sin(time * 2.2) * 0.04;
      }
    }

    // Grand Bronze Bell damped harmonic pendulum physics
    const bellAccel = -14.5 * bellState.angle - 1.35 * bellState.angularVel;
    bellState.angularVel += bellAccel * dt;
    bellState.angle += bellState.angularVel * dt;
    bellState.pivot.rotation.x = bellState.angle;
  };

  return {
    group,
    dominoes,
    seesaw: seesawState,
    drumPad: drumState,
    xylophoneBars,
    cauldron: cauldronState,
    plinkoBumpers,
    presses,
    bell: bellState,
    elevator: {
      group: elevGroup,
      cage,
      counterweight,
      shaftPosXZ: new THREE.Vector2(elevX, elevZ),
      setProgress: setElevatorProgress,
      getCageWorldPos,
    },
    resetCycle,
    update,
  };
}
