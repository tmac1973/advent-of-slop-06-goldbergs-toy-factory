import * as THREE from 'three';
import { createSparkTexture, createSteamTexture } from './textures';

interface SteamPuff {
  sprite: THREE.Sprite;
  mat: THREE.SpriteMaterial;
  vel: THREE.Vector3;
  age: number;
  maxAge: number;
  startScale: number;
  endScale: number;
  baseOpacity: number;
  active: boolean;
}

interface SparkItem {
  pos: THREE.Vector3;
  vel: THREE.Vector3;
  color: THREE.Color;
  age: number;
  maxAge: number;
  active: boolean;
}

export interface ParticleSystems {
  group: THREE.Group;
  emitSteam: (pos: THREE.Vector3, count: number, options?: {
    tint?: number;
    speed?: number;
    scale?: number;
    opacity?: number;
  }) => void;
  emitSparks: (pos: THREE.Vector3, count: number, colorHex?: number, speed?: number) => void;
  update: (dt: number, time: number, ventPositions: THREE.Vector3[]) => void;
}

export function createParticleSystems(): ParticleSystems {
  const group = new THREE.Group();
  const steamTex = createSteamTexture();
  const sparkTex = createSparkTexture();

  // =========================================================================
  // 1. BILLOWING STEAM PUFF POOL (Soft Sprite Billboards)
  // =========================================================================
  const STEAM_POOL_SIZE = 110;
  const steamPool: SteamPuff[] = [];
  for (let i = 0; i < STEAM_POOL_SIZE; i++) {
    const mat = new THREE.SpriteMaterial({
      map: steamTex,
      color: 0xf7ead8,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(mat);
    sprite.visible = false;
    group.add(sprite);
    steamPool.push({
      sprite,
      mat,
      vel: new THREE.Vector3(),
      age: 0,
      maxAge: 1,
      startScale: 0.5,
      endScale: 2.5,
      baseOpacity: 0.45,
      active: false,
    });
  }
  let steamCursor = 0;

  const emitSteam: ParticleSystems['emitSteam'] = (pos, count, options = {}) => {
    const tint = options.tint ?? 0xf7e8d2;
    const speed = options.speed ?? 1.4;
    const scale = options.scale ?? 1.0;
    const opacity = options.opacity ?? 0.42;

    for (let i = 0; i < count; i++) {
      const p = steamPool[steamCursor];
      steamCursor = (steamCursor + 1) % STEAM_POOL_SIZE;
      if (!p) continue;

      p.active = true;
      p.age = 0;
      p.maxAge = 1.6 + Math.random() * 1.4;
      p.startScale = (0.45 + Math.random() * 0.35) * scale;
      p.endScale = (2.2 + Math.random() * 1.3) * scale;
      p.baseOpacity = opacity * (0.8 + Math.random() * 0.4);

      p.sprite.position.set(
        pos.x + (Math.random() - 0.5) * 0.45,
        pos.y + (Math.random() - 0.5) * 0.3,
        pos.z + (Math.random() - 0.5) * 0.45,
      );
      p.vel.set(
        (Math.random() - 0.5) * speed * 1.3,
        speed * (0.65 + Math.random() * 0.8),
        (Math.random() - 0.5) * speed * 1.3,
      );

      p.mat.color.setHex(tint);
      p.mat.rotation = Math.random() * Math.PI * 2;
      p.mat.opacity = 0;
      p.sprite.scale.setScalar(p.startScale);
      p.sprite.visible = true;
    }
  };

  // =========================================================================
  // 2. HOT GOLDEN SPARKS & ENAMEL GLINTS (Points Buffer)
  // =========================================================================
  const MAX_SPARKS = 180;
  const sparkPool: SparkItem[] = [];
  const sparkPositions = new Float32Array(MAX_SPARKS * 3);
  const sparkColors = new Float32Array(MAX_SPARKS * 3);

  for (let i = 0; i < MAX_SPARKS; i++) {
    sparkPool.push({
      pos: new THREE.Vector3(0, -100, 0),
      vel: new THREE.Vector3(),
      color: new THREE.Color(0xffcc55),
      age: 1,
      maxAge: 1,
      active: false,
    });
    sparkPositions[i * 3 + 1] = -100;
  }

  const sparkGeo = new THREE.BufferGeometry();
  sparkGeo.setAttribute('position', new THREE.BufferAttribute(sparkPositions, 3));
  sparkGeo.setAttribute('color', new THREE.BufferAttribute(sparkColors, 3));
  const sparkMat = new THREE.PointsMaterial({
    map: sparkTex,
    size: 0.42,
    vertexColors: true,
    transparent: true,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const sparkPoints = new THREE.Points(sparkGeo, sparkMat);
  sparkPoints.frustumCulled = false;
  group.add(sparkPoints);

  let sparkCursor = 0;
  const emitSparks: ParticleSystems['emitSparks'] = (
    pos,
    count,
    colorHex = 0xffcf55,
    speed = 4.2,
  ) => {
    for (let i = 0; i < count; i++) {
      const s = sparkPool[sparkCursor];
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      if (!s) continue;

      s.active = true;
      s.age = 0;
      s.maxAge = 0.45 + Math.random() * 0.55;
      s.pos.copy(pos);
      const theta = Math.random() * Math.PI * 2;
      const up = 0.35 + Math.random() * 0.9;
      const rad = 0.5 + Math.random() * 0.9;
      s.vel.set(Math.cos(theta) * speed * rad, speed * up, Math.sin(theta) * speed * rad);
      s.color.setHex(colorHex);
    }
  };

  // =========================================================================
  // 3. FLOATING AMBIENT WORKSHOP DUST MOTES
  // =========================================================================
  const DUST_COUNT = 220;
  const dustBase = new Float32Array(DUST_COUNT * 3);
  const dustPos = new Float32Array(DUST_COUNT * 3);
  const dustPhases = new Float32Array(DUST_COUNT);

  for (let i = 0; i < DUST_COUNT; i++) {
    const a = Math.random() * Math.PI * 2;
    const r = 4.5 + Math.random() * 14.5;
    const y = 1.0 + Math.random() * 30.0;
    dustBase[i * 3] = Math.cos(a) * r;
    dustBase[i * 3 + 1] = y;
    dustBase[i * 3 + 2] = Math.sin(a) * r;
    dustPhases[i] = Math.random() * Math.PI * 2;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: sparkTex,
    color: 0xffd596,
    size: 0.2,
    transparent: true,
    opacity: 0.45,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  const dustPoints = new THREE.Points(dustGeo, dustMat);
  group.add(dustPoints);

  let ambientVentTimer = 0;

  const update = (dt: number, time: number, ventPositions: THREE.Vector3[]): void => {
    // Periodic atmospheric boiler steam plumes from tower vents & furnace hearth
    ambientVentTimer += dt;
    if (ambientVentTimer >= 0.22) {
      ambientVentTimer = 0;
      if (ventPositions.length > 0) {
        const vent = ventPositions[Math.floor(Math.random() * ventPositions.length)];
        if (vent) {
          emitSteam(vent, 2, { speed: 1.05, scale: 1.35, opacity: 0.34 });
        }
      }
      // Rising warm amber-tinted furnace steam from foundry pit
      const fa = Math.random() * Math.PI * 2;
      emitSteam(new THREE.Vector3(Math.cos(fa) * 2.6, 0.6, Math.sin(fa) * 2.6), 1, {
        tint: 0xffd5b0,
        speed: 1.3,
        scale: 1.85,
        opacity: 0.24,
      });
    }

    // Update steam sprites
    for (const p of steamPool) {
      if (!p.active) continue;
      p.age += dt;
      if (p.age >= p.maxAge) {
        p.active = false;
        p.sprite.visible = false;
        continue;
      }
      const u = p.age / p.maxAge;
      p.sprite.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(1 - dt * 0.55);
      p.vel.y += dt * 0.45; // Buoyant warm steam drift
      p.mat.rotation += dt * 0.35;

      const fade = u < 0.18 ? u / 0.18 : 1 - (u - 0.18) / 0.82;
      p.mat.opacity = p.baseOpacity * Math.max(0, fade);
      p.sprite.scale.setScalar(THREE.MathUtils.lerp(p.startScale, p.endScale, u));
    }

    // Update ballistic sparks
    const posAttr = sparkGeo.getAttribute('position') as THREE.BufferAttribute;
    const colAttr = sparkGeo.getAttribute('color') as THREE.BufferAttribute;
    for (let i = 0; i < MAX_SPARKS; i++) {
      const s = sparkPool[i];
      if (!s) continue;
      if (!s.active) {
        sparkPositions[i * 3 + 1] = -100;
        continue;
      }
      s.age += dt;
      if (s.age >= s.maxAge) {
        s.active = false;
        sparkPositions[i * 3 + 1] = -100;
        continue;
      }
      s.vel.y -= 11.5 * dt;
      s.pos.addScaledVector(s.vel, dt);
      const fade = 1 - s.age / s.maxAge;
      sparkPositions[i * 3] = s.pos.x;
      sparkPositions[i * 3 + 1] = s.pos.y;
      sparkPositions[i * 3 + 2] = s.pos.z;
      sparkColors[i * 3] = s.color.r * fade;
      sparkColors[i * 3 + 1] = s.color.g * fade;
      sparkColors[i * 3 + 2] = s.color.b * fade;
    }
    posAttr.needsUpdate = true;
    colAttr.needsUpdate = true;

    // Update drifting dust motes
    const dAttr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < DUST_COUNT; i++) {
      const ph = dustPhases[i] ?? 0;
      const bx = dustBase[i * 3] ?? 0;
      const by = dustBase[i * 3 + 1] ?? 10;
      const bz = dustBase[i * 3 + 2] ?? 0;
      dustPos[i * 3] = bx + Math.sin(time * 0.35 + ph) * 0.65;
      dustPos[i * 3 + 1] = by + Math.cos(time * 0.28 + ph * 1.3) * 0.5;
      dustPos[i * 3 + 2] = bz + Math.cos(time * 0.31 + ph * 0.8) * 0.65;
    }
    dAttr.needsUpdate = true;
  };

  return { group, emitSteam, emitSparks, update };
}
