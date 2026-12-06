import * as THREE from 'three';
import { CELL, GRID_SIZE, LEVEL_H, MAX_LEVELS } from './grid';
import type { WorkshopMaterials } from './textures';

export interface WorkshopRig {
  group: THREE.Group;
  /** Invisible raycast plane that moves smoothly to the currently selected vertical build floor. */
  buildPlaneMesh: THREE.Mesh;
  /** Visible glowing holographic wireframe grid at the active build floor. */
  activeFloorGrid: THREE.Group;
  setActiveFloor: (gy: number, visible: boolean) => void;
  update: (dt: number, time: number) => void;
}

/** Extrudes a crisp steampunk gear for decorative workshop details and cog bumpers. */
export function createGearMesh(
  radius: number,
  teeth: number,
  thickness: number,
  material: THREE.Material,
  spokes = 5,
): THREE.Mesh {
  const shape = new THREE.Shape();
  const innerR = radius * 0.82;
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

  const hubR = radius * 0.22;
  const centerHole = new THREE.Path();
  centerHole.absarc(0, 0, hubR * 0.55, 0, Math.PI * 2, true);
  shape.holes.push(centerHole);

  if (spokes > 0 && radius > 0.6) {
    const holeInner = hubR * 1.4;
    const holeOuter = innerR * 0.82;
    const spokeStep = (Math.PI * 2) / spokes;
    const margin = 0.16;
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
    bevelThickness: Math.min(0.03, thickness * 0.18),
    bevelSize: Math.min(0.025, thickness * 0.14),
    bevelSegments: 2,
    curveSegments: 8,
  });
  geo.center();

  const mesh = new THREE.Mesh(geo, material);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function buildWorkshopArena(mats: WorkshopMaterials): WorkshopRig {
  const group = new THREE.Group();
  const boardSpan = GRID_SIZE * CELL; // 16.0

  // =========================================================================
  // 1. MASTER TOYMAKER'S INLAID GRID WORKBENCH TABLE
  // =========================================================================
  const tableTop = new THREE.Mesh(
    new THREE.BoxGeometry(boardSpan, 0.55, boardSpan),
    mats.workbenchTop,
  );
  tableTop.position.y = -0.275;
  tableTop.receiveShadow = true;
  group.add(tableTop);

  // Heavy beveled mahogany & riveted brass table frame border
  const borderThick = 0.55;
  const borderH = 0.72;
  const half = boardSpan * 0.5 + borderThick * 0.5;
  const edges: Array<[number, number, number, number]> = [
    [0, -half, boardSpan + borderThick * 2, borderThick],
    [0, half, boardSpan + borderThick * 2, borderThick],
    [-half, 0, borderThick, boardSpan],
    [half, 0, borderThick, boardSpan],
  ];
  for (const [ex, ez, w, d] of edges) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(w, borderH, d), mats.darkWood);
    rail.position.set(ex, -0.24, ez);
    rail.receiveShadow = true;
    rail.castShadow = true;
    group.add(rail);

    const brassStrip = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.04, 0.12, d + 0.04),
      mats.brass,
    );
    brassStrip.position.set(ex, 0.08, ez);
    group.add(brassStrip);
  }

  // Ornate brass corner bolts & vertical height-gauge ruler posts at the 4 corners!
  const cornerDist = boardSpan * 0.5 + 0.28;
  const postH = MAX_LEVELS * LEVEL_H;
  for (const cx of [-cornerDist, cornerDist]) {
    for (const cz of [-cornerDist, cornerDist]) {
      // Corner finial cap on table
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.42, 0.82, 12), mats.brightBrass);
      cap.position.set(cx, -0.22, cz);
      group.add(cap);

      // Sturdy iron workbench leg extending downward
      const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.44, 7.5, 10), mats.castIron);
      leg.position.set(cx, -4.3, cz);
      group.add(leg);

      // Subtle slender vertical brass height-reference corner rod with floor tick rings!
      const rod = new THREE.Mesh(
        new THREE.CylinderGeometry(0.03, 0.03, postH, 8),
        new THREE.MeshStandardMaterial({
          color: 0xc99c42,
          metalness: 0.8,
          roughness: 0.3,
          transparent: true,
          opacity: 0.35,
        }),
      );
      rod.position.set(cx, postH * 0.5, cz);
      group.add(rod);

      for (let fl = 1; fl < MAX_LEVELS; fl++) {
        const tick = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.02, 6, 12), mats.brass);
        tick.rotation.x = Math.PI / 2;
        tick.position.set(cx, fl * LEVEL_H, cz);
        group.add(tick);
      }
    }
  }

  // Decorative turning steampunk brass gears mounted along the lower table apron!
  const apronGears: Array<{ mesh: THREE.Mesh; axis: 'x' | 'z'; speed: number }> = [];
  const gearPositions: Array<[number, number, number, number, 'x' | 'z']> = [
    [-4.5, -1.1, boardSpan * 0.5 + 0.45, 1.35, 'z'],
    [-2.3, -1.35, boardSpan * 0.5 + 0.45, 0.92, 'z'],
    [4.2, -1.1, -(boardSpan * 0.5 + 0.45), 1.35, 'z'],
    [boardSpan * 0.5 + 0.45, -1.15, -3.5, 1.25, 'x'],
    [-(boardSpan * 0.5 + 0.45), -1.15, 3.5, 1.25, 'x'],
  ];
  for (let i = 0; i < gearPositions.length; i++) {
    const spec = gearPositions[i];
    if (!spec) continue;
    const [gx, gy, gz, gr, axis] = spec;
    const g = createGearMesh(gr, Math.round(gr * 12), 0.18, i % 2 === 0 ? mats.brass : mats.copper, 5);
    g.position.set(gx, gy, gz);
    if (axis === 'x') g.rotation.y = Math.PI / 2;
    group.add(g);
    apronGears.push({ mesh: g, axis: 'z', speed: (i % 2 === 0 ? 1 : -1.35) * 0.45 });
  }

  // Warm shadowed workshop floor far below the workbench
  const roomFloor = new THREE.Mesh(
    new THREE.CircleGeometry(36, 40),
    new THREE.MeshStandardMaterial({ color: 0x161318, roughness: 0.92, metalness: 0.1 }),
  );
  roomFloor.rotation.x = -Math.PI / 2;
  roomFloor.position.y = -7.8;
  group.add(roomFloor);

  // =========================================================================
  // 2. ACTIVE VERTICAL BUILD FLOOR HOLOGRAM GRID & RAYCAST PLANE
  // =========================================================================
  const buildPlaneMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(boardSpan, boardSpan),
    new THREE.MeshBasicMaterial({ visible: false }),
  );
  buildPlaneMesh.rotation.x = -Math.PI / 2;
  buildPlaneMesh.position.y = 0.01;
  group.add(buildPlaneMesh);

  const activeFloorGrid = new THREE.Group();
  const gridHelper = new THREE.GridHelper(boardSpan, GRID_SIZE, 0xf2be54, 0x8a6d33);
  const gridMats = Array.isArray(gridHelper.material)
    ? gridHelper.material
    : [gridHelper.material];
  for (const m of gridMats) {
    m.transparent = true;
    m.opacity = 0.52;
    m.depthWrite = false;
  }
  activeFloorGrid.add(gridHelper);

  // Subtle glowing translucent elevation sheet when building above Floor 1
  const sheetMat = new THREE.MeshBasicMaterial({
    color: 0xffc857,
    transparent: true,
    opacity: 0.06,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sheet = new THREE.Mesh(new THREE.PlaneGeometry(boardSpan, boardSpan), sheetMat);
  sheet.rotation.x = -Math.PI / 2;
  activeFloorGrid.add(sheet);

  // Outer brass hologram frame outline
  const framePts = [
    new THREE.Vector3(-boardSpan / 2, 0.02, -boardSpan / 2),
    new THREE.Vector3(boardSpan / 2, 0.02, -boardSpan / 2),
    new THREE.Vector3(boardSpan / 2, 0.02, boardSpan / 2),
    new THREE.Vector3(-boardSpan / 2, 0.02, boardSpan / 2),
    new THREE.Vector3(-boardSpan / 2, 0.02, -boardSpan / 2),
  ];
  const frameLine = new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(framePts),
    new THREE.LineBasicMaterial({ color: 0xffd26a, transparent: true, opacity: 0.85 }),
  );
  activeFloorGrid.add(frameLine);
  group.add(activeFloorGrid);

  let targetFloorY = 0.02;
  const setActiveFloor = (gy: number, visible: boolean): void => {
    targetFloorY = gy * LEVEL_H + 0.02;
    buildPlaneMesh.position.y = gy * LEVEL_H + 0.01;
    activeFloorGrid.visible = visible;
    sheetMat.opacity = gy > 0 ? 0.07 : 0.02;
  };
  setActiveFloor(0, true);

  const update = (dt: number, _time: number): void => {
    activeFloorGrid.position.y = THREE.MathUtils.lerp(
      activeFloorGrid.position.y,
      targetFloorY,
      Math.min(1, dt * 16),
    );
    for (const ag of apronGears) {
      ag.mesh.rotation.z += ag.speed * dt;
    }
  };

  return { group, buildPlaneMesh, activeFloorGrid, setActiveFloor, update };
}
