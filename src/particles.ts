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
  emitSteam: (
    pos: THREE.Vector3,
    count: number,
    options?: { tint?: number; speed?: number; scale?: number; opacity?: number },
  ) => void;
  emitSparks: (pos: THREE.Vector3, count: number, colorHex?: number, speed?: number) => void;
  emitVictoryBurst: (pos: THREE.Vector3) => void;
  update: (dt: number, time: number) => void;
}

export function createParticleSystems(): ParticleSystems {
  const group = new THREE.Group();
  const steamTex = createSteamTexture();
  const sparkTex = createSparkTexture();

  // Soft billowing steam sprites
  const STEAM_POOL = 80;
  const steamPool: SteamPuff[] = [];
  for (let i = 0; i < STEAM_POOL; i++) {
    const mat = new THREE.SpriteMaterial({
      map: steamTex,
      color: 0xf7ecd8,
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
      startScale: 0.35,
      endScale: 1.5,
      baseOpacity: 0.45,
      active: false,
    });
  }
  let steamCursor = 0;

  const emitSteam: ParticleSystems['emitSteam'] = (pos, count, options = {}) => {
    const tint = options.tint ?? 0xf7ead4;
    const speed = options.speed ?? 1.2;
    const scale = options.scale ?? 0.85;
    const opacity = options.opacity ?? 0.42;

    for (let i = 0; i < count; i++) {
      const p = steamPool[steamCursor];
      steamCursor = (steamCursor + 1) % STEAM_POOL;
      if (!p) continue;
      p.active = true;
      p.age = 0;
      p.maxAge = 0.9 + Math.random() * 0.85;
      p.startScale = (0.3 + Math.random() * 0.2) * scale;
      p.endScale = (1.3 + Math.random() * 0.8) * scale;
      p.baseOpacity = opacity * (0.8 + Math.random() * 0.4);
      p.sprite.position.set(
        pos.x + (Math.random() - 0.5) * 0.32,
        pos.y + (Math.random() - 0.5) * 0.2,
        pos.z + (Math.random() - 0.5) * 0.32,
      );
      p.vel.set(
        (Math.random() - 0.5) * speed * 1.1,
        speed * (0.65 + Math.random() * 0.7),
        (Math.random() - 0.5) * speed * 1.1,
      );
      p.mat.color.setHex(tint);
      p.mat.rotation = Math.random() * Math.PI * 2;
      p.mat.opacity = 0;
      p.sprite.scale.setScalar(p.startScale);
      p.sprite.visible = true;
    }
  };

  // Golden & celebratory sparks
  const MAX_SPARKS = 220;
  const sparkPool: SparkItem[] = [];
  const sparkPositions = new Float32Array(MAX_SPARKS * 3);
  const sparkColors = new Float32Array(MAX_SPARKS * 3);

  for (let i = 0; i < MAX_SPARKS; i++) {
    sparkPool.push({
      pos: new THREE.Vector3(0, -100, 0),
      vel: new THREE.Vector3(),
      color: new THREE.Color(0xffd25a),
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
    size: 0.34,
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
    speed = 3.8,
  ) => {
    for (let i = 0; i < count; i++) {
      const s = sparkPool[sparkCursor];
      sparkCursor = (sparkCursor + 1) % MAX_SPARKS;
      if (!s) continue;
      s.active = true;
      s.age = 0;
      s.maxAge = 0.45 + Math.random() * 0.55;
      s.pos.copy(pos);
      const a = Math.random() * Math.PI * 2;
      const up = 0.45 + Math.random() * 0.95;
      const rad = 0.35 + Math.random() * 0.85;
      s.vel.set(Math.cos(a) * speed * rad, speed * up, Math.sin(a) * speed * rad);
      s.color.setHex(colorHex);
    }
  };

  const emitVictoryBurst = (pos: THREE.Vector3): void => {
    const palette = [0xffd85c, 0x52f29c, 0xff5a5f, 0x66e0ff, 0xffb347];
    for (const hex of palette) {
      emitSparks(pos, 16, hex, 5.4);
    }
    emitSteam(pos, 10, { tint: 0xffe8c2, speed: 1.8, scale: 1.1, opacity: 0.48 });
  };

  // Subtle ambient workshop dust motes
  const DUST_COUNT = 120;
  const dustBase = new Float32Array(DUST_COUNT * 3);
  const dustPos = new Float32Array(DUST_COUNT * 3);
  const dustPhases = new Float32Array(DUST_COUNT);

  for (let i = 0; i < DUST_COUNT; i++) {
    dustBase[i * 3] = (Math.random() - 0.5) * 24;
    dustBase[i * 3 + 1] = 0.8 + Math.random() * 10;
    dustBase[i * 3 + 2] = (Math.random() - 0.5) * 24;
    dustPhases[i] = Math.random() * Math.PI * 2;
  }

  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dustMat = new THREE.PointsMaterial({
    map: sparkTex,
    color: 0xffd99e,
    size: 0.14,
    transparent: true,
    opacity: 0.38,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });
  group.add(new THREE.Points(dustGeo, dustMat));

  const update = (dt: number, time: number): void => {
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
      p.vel.multiplyScalar(1 - dt * 0.6);
      p.vel.y += dt * 0.5;
      p.mat.rotation += dt * 0.4;
      const fade = u < 0.2 ? u / 0.2 : 1 - (u - 0.2) / 0.8;
      p.mat.opacity = p.baseOpacity * Math.max(0, fade);
      p.sprite.scale.setScalar(THREE.MathUtils.lerp(p.startScale, p.endScale, u));
    }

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
      s.vel.y -= 10.5 * dt;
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

    const dAttr = dustGeo.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < DUST_COUNT; i++) {
      const ph = dustPhases[i] ?? 0;
      const bx = dustBase[i * 3] ?? 0;
      const by = dustBase[i * 3 + 1] ?? 3;
      const bz = dustBase[i * 3 + 2] ?? 0;
      dustPos[i * 3] = bx + Math.sin(time * 0.3 + ph) * 0.5;
      dustPos[i * 3 + 1] = by + Math.cos(time * 0.25 + ph * 1.3) * 0.35;
      dustPos[i * 3 + 2] = bz + Math.cos(time * 0.28 + ph * 0.9) * 0.5;
    }
    dAttr.needsUpdate = true;
  };

  return { group, emitSteam, emitSparks, emitVictoryBurst, update };
}
