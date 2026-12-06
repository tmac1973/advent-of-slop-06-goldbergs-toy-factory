import * as THREE from 'three';
import type { SteampunkMaterials } from './textures';

export interface AnimatedGear {
  mesh: THREE.Object3D;
  axis: 'x' | 'y' | 'z';
  speed: number;
}

export interface CuckooController {
  group: THREE.Group;
  doorLeft: THREE.Object3D;
  doorRight: THREE.Object3D;
  birdPivot: THREE.Group;
  wingLeft: THREE.Object3D;
  wingRight: THREE.Object3D;
  /** 0 = closed inside, 1 = fully extended & bobbing */
  openness: number;
  bobPhase: number;
}

export interface TowerRig {
  group: THREE.Group;
  gears: AnimatedGear[];
  cuckoo: CuckooController;
  pendulumPivot: THREE.Group;
  clockHands: {
    hour: THREE.Object3D;
    minute: THREE.Object3D;
    second: THREE.Object3D;
  };
  furnaceLight: THREE.PointLight;
  steamVentPositions: THREE.Vector3[];
  turntable: THREE.Group;
  update: (time: number, dt: number) => void;
}

/** Procedurally extrudes a spoked steampunk gear with real trapezoid teeth. */
export function createGearMesh(
  radius: number,
  teeth: number,
  thickness: number,
  material: THREE.Material,
  spokes = 6,
): THREE.Mesh {
  const shape = new THREE.Shape();
  const innerR = radius * 0.85;
  const outerR = radius;
  const step = (Math.PI * 2) / teeth;

  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.34;
    const a3 = a0 + step * 0.66;
    const a4 = a0 + step * 0.78;

    const p0x = Math.cos(a0) * innerR;
    const p0y = Math.sin(a0) * innerR;
    if (i === 0) shape.moveTo(p0x, p0y);
    else shape.lineTo(p0x, p0y);

    shape.lineTo(Math.cos(a1) * innerR, Math.sin(a1) * innerR);
    shape.lineTo(Math.cos(a2) * outerR, Math.sin(a2) * outerR);
    shape.lineTo(Math.cos(a3) * outerR, Math.sin(a3) * outerR);
    shape.lineTo(Math.cos(a4) * innerR, Math.sin(a4) * innerR);
  }
  shape.closePath();

  // Center axle hole
  const hubR = radius * 0.2;
  const centerHole = new THREE.Path();
  centerHole.absarc(0, 0, hubR * 0.55, 0, Math.PI * 2, true);
  shape.holes.push(centerHole);

  // Decorative spoke cutouts for larger gears
  if (spokes > 0 && radius > 0.75) {
    const holeInner = hubR * 1.4;
    const holeOuter = innerR * 0.82;
    const spokeStep = (Math.PI * 2) / spokes;
    const margin = 0.14;
    for (let s = 0; s < spokes; s++) {
      const sa0 = s * spokeStep + margin;
      const sa1 = (s + 1) * spokeStep - margin;
      if (sa1 <= sa0) continue;
      const hole = new THREE.Path();
      hole.moveTo(Math.cos(sa0) * holeInner, Math.sin(sa0) * holeInner);
      hole.absarc(0, 0, holeOuter, sa0, sa1, false);
      hole.lineTo(Math.cos(sa1) * holeInner, Math.sin(sa1) * holeInner);
      hole.absarc(0, 0, holeInner, sa1, sa0, true);
      shape.holes.push(hole);
    }
  }

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: thickness,
    bevelEnabled: true,
    bevelThickness: Math.min(0.04, thickness * 0.18),
    bevelSize: Math.min(0.035, thickness * 0.14),
    bevelSegments: 2,
    curveSegments: 10,
  });
  geo.center();

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildSteampunkTower(mats: SteampunkMaterials): TowerRig {
  const group = new THREE.Group();
  const gears: AnimatedGear[] = [];
  const steamVentPositions: THREE.Vector3[] = [];

  // =========================================================================
  // 1. VICTORIAN CLOCKTOWER CHAMBER BACKDROP & FOUNDRY FLOOR
  // =========================================================================
  const chamberWall = new THREE.Mesh(
    new THREE.CylinderGeometry(26, 26, 54, 16, 1, true),
    mats.brickWall,
  );
  chamberWall.position.y = 22;
  group.add(chamberWall);

  // Dark stone/iron foundry floor
  const floorGeo = new THREE.CylinderGeometry(26.5, 26.5, 0.8, 32);
  const floorMat = new THREE.MeshStandardMaterial({
    color: 0x1a191f,
    metalness: 0.45,
    roughness: 0.78,
  });
  const floor = new THREE.Mesh(floorGeo, floorMat);
  floor.position.y = -0.4;
  floor.receiveShadow = true;
  group.add(floor);

  // Tall gothic moonlit lancet windows & vertical copper workshop pipes around chamber perimeter
  const windowMat = new THREE.MeshBasicMaterial({
    color: 0x4b79b8,
    transparent: true,
    opacity: 0.48,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < 8; i++) {
    const angle = (i / 8) * Math.PI * 2 + 0.25;
    const winGroup = new THREE.Group();
    const r = 24.8;
    winGroup.position.set(Math.cos(angle) * r, 19.5, Math.sin(angle) * r);
    winGroup.lookAt(0, 19.5, 0);

    const pane = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 13.5), windowMat);
    winGroup.add(pane);

    const archFrame = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.18, 8, 16, Math.PI), mats.castIron);
    archFrame.position.y = 6.75;
    winGroup.add(archFrame);

    // Iron mullions
    const mullionV = new THREE.Mesh(new THREE.BoxGeometry(0.18, 13.8, 0.25), mats.castIron);
    winGroup.add(mullionV);
    for (const my of [-4, 0, 4]) {
      const mullionH = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.16, 0.25), mats.castIron);
      mullionH.position.y = my;
      winGroup.add(mullionH);
    }
    group.add(winGroup);

    // Atmospheric giant copper steam-main column between windows
    const pipeAngle = angle + Math.PI / 8;
    const wallPipe = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.42, 42, 10), mats.copper);
    wallPipe.position.set(Math.cos(pipeAngle) * 23.6, 21, Math.sin(pipeAngle) * 23.6);
    group.add(wallPipe);
  }

  // Glowing coal furnace hearth pit directly under the tower center
  const furnaceCore = new THREE.Mesh(
    new THREE.CylinderGeometry(4.2, 4.6, 0.4, 24),
    mats.furnaceGlow,
  );
  furnaceCore.position.y = 0.05;
  group.add(furnaceCore);

  // Heavy iron hearth grate bars over the furnace
  const grateRing = new THREE.Mesh(new THREE.TorusGeometry(4.4, 0.22, 10, 28), mats.castIron);
  grateRing.rotation.x = Math.PI / 2;
  grateRing.position.y = 0.28;
  group.add(grateRing);
  for (let i = -3; i <= 3; i++) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(8.4, 0.16, 0.18), mats.castIron);
    bar.position.set(0, 0.26, i * 1.15);
    group.add(bar);
  }

  const furnaceLight = new THREE.PointLight(0xff6b1a, 85, 32, 1.5);
  furnaceLight.position.set(0, 2.2, 0);
  group.add(furnaceLight);

  // Slow foundry delivery turntable ring around base
  const turntable = new THREE.Group();
  turntable.position.y = 0.15;
  const tableRing = new THREE.Mesh(
    new THREE.RingGeometry(5.1, 7.6, 48),
    new THREE.MeshStandardMaterial({
      color: 0x2c2018,
      metalness: 0.3,
      roughness: 0.72,
      side: THREE.DoubleSide,
    }),
  );
  tableRing.rotation.x = -Math.PI / 2;
  tableRing.position.y = 0.05;
  tableRing.receiveShadow = true;
  turntable.add(tableRing);

  // Brass track rim rings on turntable
  for (const rr of [5.15, 7.55]) {
    const rim = new THREE.Mesh(new THREE.TorusGeometry(rr, 0.09, 8, 48), mats.brass);
    rim.rotation.x = Math.PI / 2;
    rim.position.y = 0.08;
    turntable.add(rim);
  }
  group.add(turntable);

  // =========================================================================
  // 2. CENTRAL CLOCKWORK TOWER CORE, BOILER & STRUCTURAL RIBS
  // =========================================================================
  // Central vertical brass/iron main drive axle
  const mainShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.65, 0.78, 32, 16),
    mats.castIron,
  );
  mainShaft.position.y = 16;
  mainShaft.castShadow = true;
  group.add(mainShaft);

  // Glowing inner boiler core cylinders peeking between gears
  for (const by of [5.5, 13.5, 21.5]) {
    const boiler = new THREE.Mesh(
      new THREE.CylinderGeometry(2.1, 2.1, 3.6, 16),
      mats.copper,
    );
    boiler.position.y = by;
    boiler.castShadow = true;
    group.add(boiler);

    // Glowing boiler sight-glass rings
    const glowBand = new THREE.Mesh(
      new THREE.CylinderGeometry(2.16, 2.16, 0.45, 16),
      mats.amberGlow,
    );
    glowBand.position.y = by;
    group.add(glowBand);

    // Brass boiler bands
    for (const dy of [-1.4, 1.4]) {
      const band = new THREE.Mesh(new THREE.TorusGeometry(2.14, 0.12, 8, 24), mats.brass);
      band.rotation.x = Math.PI / 2;
      band.position.y = by + dy;
      group.add(band);
    }
  }

  // 8 vertical structural timber & iron columns forming the octagonal clocktower skeleton
  const numCols = 8;
  const colRadius = 4.65;
  for (let i = 0; i < numCols; i++) {
    const a = (i / numCols) * Math.PI * 2 + Math.PI / 8;
    const x = Math.cos(a) * colRadius;
    const z = Math.sin(a) * colRadius;

    // Dark mahogany vertical beam
    const beam = new THREE.Mesh(new THREE.BoxGeometry(0.58, 30.5, 0.58), mats.darkWood);
    beam.position.set(x, 15.25, z);
    beam.rotation.y = -a;
    beam.castShadow = true;
    beam.receiveShadow = true;
    group.add(beam);

    // Riveted brass corner collar straps every 4.5 units
    for (let cy = 2; cy <= 28; cy += 4.5) {
      const collar = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.34, 0.68), mats.brass);
      collar.position.set(x, cy, z);
      collar.rotation.y = -a;
      group.add(collar);
    }

    // Alternating vertical copper steam pipes beside every other column
    if (i % 2 === 0) {
      const pa = a + 0.14;
      const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.16, 29, 10), mats.copper);
      pipe.position.set(Math.cos(pa) * (colRadius - 0.15), 14.5, Math.sin(pa) * (colRadius - 0.15));
      group.add(pipe);

      // Steam vent nozzle protruding outward
      const ventY = 6 + (i / 2) * 5.8;
      const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.18, 0.65, 8), mats.brass);
      const vx = Math.cos(pa) * (colRadius + 0.25);
      const vz = Math.sin(pa) * (colRadius + 0.25);
      nozzle.position.set(vx, ventY, vz);
      nozzle.rotation.z = -Math.PI / 2;
      nozzle.rotation.y = -pa;
      group.add(nozzle);
      steamVentPositions.push(new THREE.Vector3(vx * 1.07, ventY, vz * 1.07));
    }
  }

  // Horizontal octagonal brass & iron structural gallery rings
  for (const ry of [1.0, 6.2, 11.4, 16.6, 21.8, 26.8, 30.2]) {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(colRadius, 0.24, 8, 8), mats.castIron);
    ring.rotation.x = Math.PI / 2;
    ring.rotation.z = Math.PI / 8;
    ring.position.y = ry;
    ring.castShadow = true;
    group.add(ring);

    const trim = new THREE.Mesh(new THREE.TorusGeometry(colRadius + 0.16, 0.08, 6, 32), mats.brass);
    trim.rotation.x = Math.PI / 2;
    trim.position.y = ry + 0.14;
    group.add(trim);
  }

  // Steampunk tiered pagoda/clocktower spire roof above y = 30.2
  const roofLower = new THREE.Mesh(new THREE.ConeGeometry(5.9, 4.2, 8), mats.darkWood);
  roofLower.position.y = 32.3;
  roofLower.rotation.y = Math.PI / 8;
  roofLower.castShadow = true;
  group.add(roofLower);

  const roofRim = new THREE.Mesh(new THREE.TorusGeometry(5.75, 0.22, 8, 8), mats.copper);
  roofRim.rotation.x = Math.PI / 2;
  roofRim.rotation.z = Math.PI / 8;
  roofRim.position.y = 30.3;
  group.add(roofRim);

  const finialPole = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.24, 3.6, 10), mats.brightBrass);
  finialPole.position.y = 35.8;
  group.add(finialPole);
  const finialOrb = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 14), mats.brightBrass);
  finialOrb.position.y = 37.4;
  group.add(finialOrb);

  // =========================================================================
  // 3. INTERLOCKING MESHD BRASS & COPPER CLOCKWORK GEARS
  // =========================================================================
  // Horizontal gears spinning around the central vertical shaft
  const horizSpecs: Array<[number, number, number, number, THREE.Material]> = [
    [3.2, 3.8, 22, 0.45, mats.brass],
    [8.6, 4.2, 26, -0.36, mats.copper],
    [10.2, 3.1, 18, 0.52, mats.brightBrass],
    [15.8, 4.3, 28, -0.32, mats.brass],
    [18.8, 3.4, 20, 0.48, mats.copper],
    [24.2, 4.1, 24, -0.4, mats.brightBrass],
  ];
  for (const [y, r, teeth, speed, mat] of horizSpecs) {
    const g = createGearMesh(r, teeth, 0.32, mat, 6);
    g.rotation.x = Math.PI / 2;
    g.position.y = y;
    group.add(g);
    gears.push({ mesh: g, axis: 'y', speed });
  }

  // Vertical exterior clockwork gears meshing on the sides of the tower!
  const sideGearConfigs: Array<{
    angle: number;
    y: number;
    r: number;
    teeth: number;
    speed: number;
    mat: THREE.Material;
  }> = [
    { angle: 0.45, y: 23.0, r: 2.1, teeth: 16, speed: 0.75, mat: mats.brightBrass },
    { angle: 0.92, y: 21.4, r: 1.45, teeth: 12, speed: -1.0, mat: mats.copper },
    { angle: 1.85, y: 18.2, r: 2.3, teeth: 18, speed: -0.65, mat: mats.brass },
    { angle: 2.35, y: 16.5, r: 1.5, teeth: 12, speed: 0.98, mat: mats.brightBrass },
    { angle: 3.15, y: 13.5, r: 2.4, teeth: 18, speed: 0.62, mat: mats.copper },
    { angle: 3.7, y: 11.7, r: 1.55, teeth: 12, speed: -0.93, mat: mats.brass },
    { angle: 4.5, y: 9.0, r: 2.2, teeth: 16, speed: -0.7, mat: mats.brightBrass },
    { angle: 5.1, y: 7.4, r: 1.45, teeth: 12, speed: 1.05, mat: mats.copper },
    { angle: 5.75, y: 14.5, r: 2.0, teeth: 16, speed: 0.72, mat: mats.brass },
    { angle: 0.25, y: 10.0, r: 1.9, teeth: 14, speed: -0.82, mat: mats.copper },
  ];

  for (const cfg of sideGearConfigs) {
    const holder = new THREE.Group();
    const mountR = colRadius + 0.12;
    holder.position.set(Math.cos(cfg.angle) * mountR, cfg.y, Math.sin(cfg.angle) * mountR);
    holder.lookAt(
      Math.cos(cfg.angle) * (mountR + 5),
      cfg.y,
      Math.sin(cfg.angle) * (mountR + 5),
    );

    const gearMesh = createGearMesh(cfg.r, cfg.teeth, 0.26, cfg.mat, 5);
    holder.add(gearMesh);

    // Center brass axle bolt
    const bolt = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.24, 0.55, 10), mats.castIron);
    bolt.rotation.x = Math.PI / 2;
    holder.add(bolt);

    group.add(holder);
    gears.push({ mesh: gearMesh, axis: 'z', speed: cfg.speed });
  }

  // =========================================================================
  // 4. GIANT BACKLIT ROMAN-NUMERAL CLOCK FACES (FRONT & REAR)
  // =========================================================================
  const clockGroup = new THREE.Group();
  clockGroup.position.set(colRadius + 0.28, 28.5, 0);
  clockGroup.rotation.y = Math.PI / 2;

  const dial = new THREE.Mesh(new THREE.CircleGeometry(2.35, 36), mats.clockFace);
  clockGroup.add(dial);

  const bezel = new THREE.Mesh(new THREE.TorusGeometry(2.4, 0.22, 12, 36), mats.brightBrass);
  clockGroup.add(bezel);

  // Hands (pivoted at center)
  const hourHand = new THREE.Group();
  const hourBlade = new THREE.Mesh(new THREE.BoxGeometry(0.16, 1.35, 0.08), mats.castIron);
  hourBlade.position.set(0, 0.52, 0.09);
  hourHand.add(hourBlade);
  clockGroup.add(hourHand);

  const minuteHand = new THREE.Group();
  const minBlade = new THREE.Mesh(new THREE.BoxGeometry(0.11, 1.85, 0.08), mats.castIron);
  minBlade.position.set(0, 0.78, 0.14);
  minuteHand.add(minBlade);
  clockGroup.add(minuteHand);

  const secondHand = new THREE.Group();
  const secBlade = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.05, 0.05), mats.crimsonEnamel);
  secBlade.position.set(0, 0.85, 0.19);
  secondHand.add(secBlade);
  clockGroup.add(secondHand);

  const centerCap = new THREE.Mesh(new THREE.SphereGeometry(0.18, 12, 12), mats.brightBrass);
  centerCap.position.z = 0.22;
  clockGroup.add(centerCap);
  group.add(clockGroup);

  // Decorative matching clock faces on the other 3 cardinal sides of the summit
  for (const sideAngle of [Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const sideClock = new THREE.Group();
    const r = colRadius + 0.24;
    sideClock.position.set(Math.cos(sideAngle) * r, 29.0, Math.sin(sideAngle) * r);
    sideClock.lookAt(Math.cos(sideAngle) * (r + 4), 29.0, Math.sin(sideAngle) * (r + 4));
    sideClock.add(new THREE.Mesh(new THREE.CircleGeometry(2.1, 32), mats.clockFace));
    sideClock.add(new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.18, 10, 32), mats.brass));
    group.add(sideClock);
  }

  // =========================================================================
  // 5. STEAMPUNK CUCKOO CHALET AT SUMMIT (y = 25.05, angle = 0 -> +X side)
  // =========================================================================
  const cuckooGroup = new THREE.Group();
  cuckooGroup.position.set(colRadius + 0.35, 25.05, 0);

  // Mahogany chalet box housing
  const chaletBody = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.0, 2.1), mats.darkWood);
  chaletBody.position.set(-0.4, 0.4, 0);
  chaletBody.castShadow = true;
  cuckooGroup.add(chaletBody);

  // Pitched chalet gable roof (proper ^ peak!)
  const roofLeft = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.55), mats.copper);
  roofLeft.position.set(-0.2, 1.72, -0.58);
  roofLeft.rotation.x = -0.56;
  cuckooGroup.add(roofLeft);

  const roofRight = new THREE.Mesh(new THREE.BoxGeometry(2.1, 0.16, 1.55), mats.copper);
  roofRight.position.set(-0.2, 1.72, 0.58);
  roofRight.rotation.x = 0.56;
  cuckooGroup.add(roofRight);

  const ridgeBeam = new THREE.Mesh(new THREE.BoxGeometry(2.25, 0.18, 0.18), mats.brightBrass);
  ridgeBeam.position.set(-0.18, 2.12, 0);
  cuckooGroup.add(ridgeBeam);

  // Warm illuminated interior alcove behind the cuckoo doors
  const alcoveLight = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 1.5), mats.amberGlow);
  alcoveLight.rotation.y = Math.PI / 2;
  alcoveLight.position.set(0.36, 0.42, 0);
  cuckooGroup.add(alcoveLight);

  // Hinged double brass-trimmed cuckoo doors
  const doorLeft = new THREE.Group();
  doorLeft.position.set(0.4, 0.42, -0.72);
  const doorLMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.48, 0.7), mats.darkWood);
  doorLMesh.position.z = 0.35;
  doorLeft.add(doorLMesh);
  const doorLTrim = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.52, 0.08), mats.brightBrass);
  doorLTrim.position.z = 0.68;
  doorLeft.add(doorLTrim);
  cuckooGroup.add(doorLeft);

  const doorRight = new THREE.Group();
  doorRight.position.set(0.4, 0.42, 0.72);
  const doorRMesh = new THREE.Mesh(new THREE.BoxGeometry(0.1, 1.48, 0.7), mats.darkWood);
  doorRMesh.position.z = -0.35;
  doorRight.add(doorRMesh);
  const doorRTrim = new THREE.Mesh(new THREE.BoxGeometry(0.13, 1.52, 0.08), mats.brightBrass);
  doorRTrim.position.z = -0.68;
  doorRight.add(doorRTrim);
  cuckooGroup.add(doorRight);

  // Mechanical Brass Cuckoo Bird on extending slider
  const birdPivot = new THREE.Group();
  birdPivot.position.set(-0.1, 0.35, 0);

  const birdBody = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 12), mats.copper);
  birdBody.scale.set(1.25, 0.9, 0.85);
  birdPivot.add(birdBody);

  const birdHead = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), mats.brightBrass);
  birdHead.position.set(0.32, 0.22, 0);
  birdPivot.add(birdHead);

  const birdBeak = new THREE.Mesh(new THREE.ConeGeometry(0.08, 0.28, 8), mats.brightBrass);
  birdBeak.rotation.z = -Math.PI / 2;
  birdBeak.position.set(0.58, 0.2, 0);
  birdPivot.add(birdBeak);

  for (const ez of [-0.12, 0.12]) {
    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.045, 8, 8), mats.amberGlow);
    eye.position.set(0.42, 0.28, ez);
    birdPivot.add(eye);
  }

  const wingLeft = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.48), mats.brass);
  wingLeft.position.set(0.0, 0.08, -0.36);
  birdPivot.add(wingLeft);

  const wingRight = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.06, 0.48), mats.brass);
  wingRight.position.set(0.0, 0.08, 0.36);
  birdPivot.add(wingRight);

  cuckooGroup.add(birdPivot);
  group.add(cuckooGroup);

  const cuckoo: CuckooController = {
    group: cuckooGroup,
    doorLeft,
    doorRight,
    birdPivot,
    wingLeft,
    wingRight,
    openness: 0,
    bobPhase: 0,
  };

  // =========================================================================
  // 6. GRAND SWINGING CLOCKWORK PENDULUM
  // =========================================================================
  const pendulumPivot = new THREE.Group();
  // Mounted on the side near Plinko exit (angle ~ 2.7*PI -> (-X, +Z) side)
  const pendAngle = 0.705 * Math.PI;
  pendulumPivot.position.set(Math.cos(pendAngle) * 5.2, 22.0, Math.sin(pendAngle) * 5.2);
  pendulumPivot.rotation.y = -pendAngle;

  const pendRod = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 13.0, 10), mats.brass);
  pendRod.position.y = -6.5;
  pendulumPivot.add(pendRod);

  const pendBob = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.15, 0.32, 24), mats.brightBrass);
  pendBob.rotation.z = Math.PI / 2;
  pendBob.position.y = -13.0;
  pendBob.castShadow = true;
  pendulumPivot.add(pendBob);

  const pendBobRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.09, 8, 24), mats.copper);
  pendBobRing.rotation.y = Math.PI / 2;
  pendBobRing.position.y = -13.0;
  pendulumPivot.add(pendBobRing);

  group.add(pendulumPivot);

  // =========================================================================
  // 7. WARM HANGING EDISON LANTERNS AROUND THE TOWER
  // =========================================================================
  const lanternCoords: Array<[number, number, number]> = [
    [9.4, 27.8, -5.2],
    [-9.2, 22.0, 6.2],
    [-5.8, 16.0, -9.2],
    [9.6, 11.5, -5.8],
    [4.2, 6.2, 9.8],
    [-9.4, 4.8, -3.0],
  ];

  for (const [lx, ly, lz] of lanternCoords) {
    const lGroup = new THREE.Group();
    lGroup.position.set(lx, ly, lz);

    const cap = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.35, 8), mats.castIron);
    cap.position.y = 0.45;
    lGroup.add(cap);

    const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 12), mats.amberGlow);
    lGroup.add(bulb);

    const cage = new THREE.Mesh(
      new THREE.CylinderGeometry(0.32, 0.26, 0.65, 6, 1, true),
      new THREE.MeshStandardMaterial({
        color: 0x3b2c1d,
        wireframe: true,
      }),
    );
    lGroup.add(cage);

    // Chain upward
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 6.0, 6), mats.castIron);
    chain.position.y = 3.5;
    lGroup.add(chain);

    const pt = new THREE.PointLight(0xffa43b, 32, 19, 1.55);
    lGroup.add(pt);
    group.add(lGroup);
  }

  // =========================================================================
  // UPDATE LOOP
  // =========================================================================
  const update = (time: number, dt: number): void => {
    // Rotate all interlocking gears
    for (const g of gears) {
      g.mesh.rotation[g.axis] += g.speed * dt;
    }

    // Swinging grand pendulum (smooth harmonic sway in Z plane)
    pendulumPivot.rotation.x = Math.sin(time * 1.45) * 0.34;

    // Animated steampunk clock hands (gentle stylized ticking)
    const secTick = Math.floor(time * 2) * 0.5;
    secondHand.rotation.z = -(secTick / 60) * Math.PI * 2;
    minuteHand.rotation.z = -(time / 120) * Math.PI * 2 - 0.8;
    hourHand.rotation.z = -(time / 1440) * Math.PI * 2 + 1.1;

    // Flickering warm furnace hearth light
    furnaceLight.intensity = 78 + Math.sin(time * 7.3) * 10 + Math.sin(time * 13.7) * 6;

    // Slow foundry delivery turntable rotation
    turntable.rotation.y += dt * 0.16;

    // Update cuckoo doors & bird pose from openness [0..1]
    const open = THREE.MathUtils.clamp(cuckoo.openness, 0, 1);
    const smooth = open * open * (3 - 2 * open);
    doorLeft.rotation.y = smooth * 1.95;
    doorRight.rotation.y = -smooth * 1.95;
    birdPivot.position.x = -0.15 + smooth * 1.15;
    const bob = Math.sin(cuckoo.bobPhase) * smooth;
    birdPivot.rotation.z = -0.15 * smooth - Math.abs(bob) * 0.32;
    wingLeft.rotation.x = 0.25 + Math.abs(bob) * 0.55;
    wingRight.rotation.x = -0.25 - Math.abs(bob) * 0.55;
  };

  return {
    group,
    gears,
    cuckoo,
    pendulumPivot,
    clockHands: { hour: hourHand, minute: minuteHand, second: secondHand },
    furnaceLight,
    steamVentPositions,
    turntable,
    update,
  };
}
