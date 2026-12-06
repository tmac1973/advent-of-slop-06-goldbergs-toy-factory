import * as THREE from 'three';
import type { SteampunkMaterials } from './textures';
import { TOY_RADIUS } from './track';
import { createGearMesh } from './tower';

export type ToyStage = 'raw' | 'lacquered' | 'assembled' | 'finished';

export interface ClockworkToyRig {
  root: THREE.Group;
  rollingCore: THREE.Group;
  gimbal: THREE.Group;
  stage: ToyStage;
  setStage: (stage: ToyStage) => void;
  updateVisuals: (
    pos: THREE.Vector3,
    physQuat: THREE.Quaternion,
    forwardDir: THREE.Vector3,
    dt: number,
    time: number,
  ) => void;
  createFinishedMiniature: () => THREE.Group;
}

function buildFaceAndHat(mats: SteampunkMaterials): THREE.Group {
  const faceGroup = new THREE.Group();

  // Steampunk brass aviator goggles
  for (const gx of [-0.17, 0.17]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.11, 0.032, 8, 16), mats.brightBrass);
    rim.position.set(gx, 0.11, TOY_RADIUS * 0.92);
    faceGroup.add(rim);

    const lens = new THREE.Mesh(new THREE.CircleGeometry(0.095, 14), mats.amberGlow);
    lens.position.set(gx, 0.11, TOY_RADIUS * 0.93);
    faceGroup.add(lens);
  }
  const bridge = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.04, 0.05), mats.brightBrass);
  bridge.position.set(0, 0.11, TOY_RADIUS * 0.95);
  faceGroup.add(bridge);

  // Cute copper nose rivet
  const nose = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.13, 8), mats.copper);
  nose.rotation.x = Math.PI / 2;
  nose.position.set(0, -0.02, TOY_RADIUS * 1.02);
  faceGroup.add(nose);

  // Miniature brass gear ears on left & right sides
  for (const side of [-1, 1] as const) {
    const ear = createGearMesh(0.16, 8, 0.06, mats.brightBrass, 0);
    ear.rotation.y = Math.PI / 2;
    ear.position.set(side * (TOY_RADIUS + 0.03), 0.06, 0.02);
    faceGroup.add(ear);
  }

  // Jaunty miniature Victorian stovepipe top hat!
  const hat = new THREE.Group();
  hat.position.set(0, TOY_RADIUS * 0.92, -0.02);
  hat.rotation.x = -0.14;
  hat.rotation.z = 0.08;

  const brim = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.34, 0.05, 18), mats.castIron);
  hat.add(brim);

  const crown = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.19, 0.34, 18), mats.castIron);
  crown.position.y = 0.18;
  hat.add(crown);

  const hatBand = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.2, 0.075, 18), mats.crimsonEnamel);
  hatBand.position.y = 0.08;
  hat.add(hatBand);

  const hatBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.08, 0.04), mats.brightBrass);
  hatBuckle.position.set(0, 0.08, 0.2);
  hat.add(hatBuckle);

  faceGroup.add(hat);
  return faceGroup;
}

function buildWindUpKey(mats: SteampunkMaterials): THREE.Group {
  const keyGroup = new THREE.Group();
  keyGroup.position.set(0, 0.05, -(TOY_RADIUS + 0.06));

  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.34, 8), mats.brightBrass);
  stem.rotation.x = Math.PI / 2;
  stem.position.z = -0.14;
  keyGroup.add(stem);

  // Twin golden bow loops
  for (const side of [-1, 1] as const) {
    const loop = new THREE.Mesh(new THREE.TorusGeometry(0.14, 0.036, 8, 16), mats.brightBrass);
    loop.position.set(side * 0.14, 0, -0.32);
    keyGroup.add(loop);
  }
  return keyGroup;
}

export function createClockworkToy(mats: SteampunkMaterials): ClockworkToyRig {
  const root = new THREE.Group();
  const rollingCore = new THREE.Group();
  const gimbal = new THREE.Group();
  root.add(rollingCore, gimbal);

  // Subtle warm beacon light attached to the active toy so it always pops against moody brass shadows!
  const toyGlow = new THREE.PointLight(0xffbb55, 6.5, 6.5, 1.8);
  toyGlow.position.set(0, 0.45, 0);
  root.add(toyGlow);

  // --- Core A: Raw Turned Maple Wood Sphere ---
  const rawGroup = new THREE.Group();
  const rawSphere = new THREE.Mesh(new THREE.SphereGeometry(TOY_RADIUS, 24, 20), mats.rawWood);
  rawSphere.castShadow = true;
  rawSphere.receiveShadow = true;
  rawGroup.add(rawSphere);
  const rawSeam = new THREE.Mesh(
    new THREE.TorusGeometry(TOY_RADIUS + 0.005, 0.022, 8, 28),
    mats.brass,
  );
  rawGroup.add(rawSeam);
  rollingCore.add(rawGroup);

  // --- Core B: Glossy Crimson Enamel & Riveted Brass Bands ---
  const lacqueredGroup = new THREE.Group();
  const crimsonSphere = new THREE.Mesh(
    new THREE.SphereGeometry(TOY_RADIUS, 26, 22),
    mats.crimsonEnamel,
  );
  crimsonSphere.castShadow = true;
  crimsonSphere.receiveShadow = true;
  lacqueredGroup.add(crimsonSphere);

  const eqBand = new THREE.Mesh(
    new THREE.TorusGeometry(TOY_RADIUS + 0.008, 0.032, 8, 28),
    mats.brightBrass,
  );
  eqBand.rotation.x = Math.PI / 2;
  lacqueredGroup.add(eqBand);

  const merBand = new THREE.Mesh(
    new THREE.TorusGeometry(TOY_RADIUS + 0.008, 0.024, 8, 28),
    mats.brass,
  );
  lacqueredGroup.add(merBand);

  // Brass rivets around equator
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const rivet = new THREE.Mesh(new THREE.SphereGeometry(0.032, 6, 6), mats.brightBrass);
    rivet.position.set(Math.cos(a) * (TOY_RADIUS + 0.015), 0, Math.sin(a) * (TOY_RADIUS + 0.015));
    lacqueredGroup.add(rivet);
  }
  lacqueredGroup.visible = false;
  rollingCore.add(lacqueredGroup);

  // --- Gimbal Attachment 1: Face & Top Hat ---
  const faceGroup = buildFaceAndHat(mats);
  faceGroup.visible = false;
  gimbal.add(faceGroup);

  // --- Gimbal Attachment 2: Spinning Golden Wind-Up Key ---
  const keyGroup = buildWindUpKey(mats);
  keyGroup.visible = false;
  gimbal.add(keyGroup);

  let currentStage: ToyStage = 'raw';
  let facePop = 0;
  let keyPop = 0;
  const smoothForward = new THREE.Vector3(0, 0, 1);

  const setStage = (next: ToyStage): void => {
    currentStage = next;
    const isPainted = next !== 'raw';
    rawGroup.visible = !isPainted;
    lacqueredGroup.visible = isPainted;

    const hasFace = next === 'assembled' || next === 'finished';
    if (hasFace && !faceGroup.visible) facePop = 0.01;
    faceGroup.visible = hasFace;
    if (!hasFace) facePop = 0;

    const hasKey = next === 'finished';
    if (hasKey && !keyGroup.visible) keyPop = 0.01;
    keyGroup.visible = hasKey;
    if (!hasKey) keyPop = 0;
  };

  const updateVisuals = (
    pos: THREE.Vector3,
    physQuat: THREE.Quaternion,
    forwardDir: THREE.Vector3,
    dt: number,
    time: number,
  ): void => {
    root.position.copy(pos);
    rollingCore.quaternion.copy(physQuat);

    // Smoothly align gimbal facing forward along motion direction with cheerful mechanical wobble
    if (forwardDir.lengthSq() > 0.001) {
      const horiz = new THREE.Vector3(forwardDir.x, 0, forwardDir.z);
      if (horiz.lengthSq() > 0.001) {
        horiz.normalize();
        smoothForward.lerp(horiz, Math.min(1, dt * 8)).normalize();
      }
    }
    const yaw = Math.atan2(smoothForward.x, smoothForward.z);
    gimbal.rotation.set(
      Math.sin(time * 9.0) * 0.06,
      yaw,
      Math.cos(time * 7.5) * 0.07,
    );

    // Pop-in spring scale animations on assembly press hits
    if (faceGroup.visible && facePop < 1) {
      facePop = Math.min(1, facePop + dt * 4.2);
      const s = 1 + Math.sin(facePop * Math.PI) * 0.35;
      faceGroup.scale.setScalar(facePop * s);
    } else if (faceGroup.visible) {
      faceGroup.scale.setScalar(1);
    }

    if (keyGroup.visible) {
      if (keyPop < 1) {
        keyPop = Math.min(1, keyPop + dt * 4.2);
        const s = 1 + Math.sin(keyPop * Math.PI) * 0.38;
        keyGroup.scale.setScalar(keyPop * s);
      } else {
        keyGroup.scale.setScalar(1);
      }
      // Energetic spinning wind-up key!
      keyGroup.rotation.z += dt * 7.5;
    }
  };

  /** Builds a standalone miniature finished toy nestled inside a velvet-lined brass gift crate. */
  const createFinishedMiniature = (): THREE.Group => {
    const crate = new THREE.Group();

    // Brass-bound wooden gift crate
    const box = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.52, 1.18), mats.darkWood);
    box.position.y = 0.26;
    box.castShadow = true;
    crate.add(box);

    const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.04, 0.14, 1.04), mats.velvet);
    cushion.position.y = 0.5;
    crate.add(cushion);

    // Brass corner trims
    const rim = new THREE.Mesh(new THREE.BoxGeometry(1.24, 0.09, 1.24), mats.brightBrass);
    rim.position.y = 0.51;
    crate.add(rim);

    // Finished crimson automaton toy sitting happily inside
    const miniToy = new THREE.Group();
    miniToy.position.y = 0.92;
    const body = new THREE.Mesh(new THREE.SphereGeometry(TOY_RADIUS * 0.92, 18, 14), mats.crimsonEnamel);
    body.castShadow = true;
    miniToy.add(body);
    const band = new THREE.Mesh(
      new THREE.TorusGeometry(TOY_RADIUS * 0.93, 0.028, 8, 22),
      mats.brightBrass,
    );
    band.rotation.x = Math.PI / 2;
    miniToy.add(band);
    const miniFace = buildFaceAndHat(mats);
    miniFace.scale.setScalar(0.92);
    miniToy.add(miniFace);
    const miniKey = buildWindUpKey(mats);
    miniKey.scale.setScalar(0.92);
    miniToy.add(miniKey);
    crate.add(miniToy);

    return crate;
  };

  return {
    root,
    rollingCore,
    gimbal,
    get stage() {
      return currentStage;
    },
    setStage,
    updateVisuals,
    createFinishedMiniature,
  };
}
