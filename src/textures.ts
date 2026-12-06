import * as THREE from 'three';

function createCanvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Failed to create 2D canvas context');
  return [canvas, ctx];
}

function configureRepeat(tex: THREE.CanvasTexture, rx: number, ry: number, srgb = true): THREE.CanvasTexture {
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  if (srgb) tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Brushed aged brass texture with fine anisotropic grain and patina mottling. */
export function createBrassTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#c89b3c');
  grad.addColorStop(0.5, '#b2822d');
  grad.addColorStop(1, '#8c611f');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle patina patches
  for (let i = 0; i < 65; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 10 + Math.random() * 28;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, i % 3 === 0 ? 'rgba(65, 45, 16, 0.16)' : 'rgba(245, 210, 120, 0.12)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  // Fine brushed scratches
  for (let i = 0; i < 420; i++) {
    const y = Math.random() * 256;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 232, 165, 0.08)' : 'rgba(42, 26, 8, 0.09)';
    ctx.lineWidth = 0.6 + Math.random() * 1.1;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + (Math.random() - 0.5) * 4);
    ctx.stroke();
  }

  return configureRepeat(new THREE.CanvasTexture(canvas), 2, 2);
}

/** Hammered copper texture with warm metallic dimples and rivets. */
export function createCopperTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#9c4f2b';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 160; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 6 + Math.random() * 14;
    const g = ctx.createRadialGradient(x - r * 0.25, y - r * 0.25, 1, x, y, r);
    g.addColorStop(0, 'rgba(235, 145, 92, 0.22)');
    g.addColorStop(0.65, 'rgba(130, 56, 24, 0.14)');
    g.addColorStop(1, 'rgba(35, 18, 12, 0.08)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Subtle seam lines + rivets
  ctx.strokeStyle = 'rgba(38, 18, 10, 0.35)';
  ctx.lineWidth = 2;
  ctx.strokeRect(2, 2, 252, 252);

  for (let i = 16; i < 256; i += 32) {
    for (const [rx, ry] of [
      [i, 10],
      [i, 246],
      [10, i],
      [246, i],
    ] as const) {
      ctx.fillStyle = '#d78452';
      ctx.beginPath();
      ctx.arc(rx, ry, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = 'rgba(30, 14, 6, 0.6)';
      ctx.lineWidth = 1;
      ctx.stroke();
    }
  }

  return configureRepeat(new THREE.CanvasTexture(canvas), 2, 2);
}

/** Dark oiled walnut / mahogany wood grain texture. */
export function createDarkWoodTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#3b2216';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.07) * 8;
    ctx.strokeStyle = y % 4 === 0 ? 'rgba(20, 10, 6, 0.28)' : 'rgba(92, 54, 32, 0.22)';
    ctx.lineWidth = 1.4 + Math.random() * 1.8;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + wave, 170, y - wave, 256, y);
    ctx.stroke();
  }

  // Subtle plank join
  ctx.strokeStyle = 'rgba(12, 6, 4, 0.55)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, 128);
  ctx.lineTo(256, 128);
  ctx.stroke();

  return configureRepeat(new THREE.CanvasTexture(canvas), 2, 2);
}

/** Raw warm maple wood texture for unpainted toy blanks. */
export function createRawWoodTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#d4aa75';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 3) {
    const wave = Math.sin(y * 0.09) * 10;
    ctx.strokeStyle = y % 6 === 0 ? 'rgba(145, 98, 52, 0.24)' : 'rgba(240, 212, 165, 0.18)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(90, y + wave, 166, y - wave, 256, y);
    ctx.stroke();
  }

  return configureRepeat(new THREE.CanvasTexture(canvas), 1, 1);
}

/** Dark Victorian brickwork texture for the outer clocktower chamber walls. */
export function createBrickTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#121319';
  ctx.fillRect(0, 0, 256, 256);

  const rows = 8;
  const cols = 4;
  const bh = 256 / rows;
  const bw = 256 / cols;

  for (let r = 0; r < rows; r++) {
    const offset = (r % 2) * (bw * 0.5);
    for (let c = -1; c <= cols; c++) {
      const shade = 24 + Math.floor(Math.random() * 16);
      const warm = 4 + Math.floor(Math.random() * 8);
      ctx.fillStyle = `rgb(${shade + warm}, ${shade}, ${shade + 5})`;
      ctx.fillRect(c * bw + offset + 2, r * bh + 2, bw - 4, bh - 4);
    }
  }

  return configureRepeat(new THREE.CanvasTexture(canvas), 12, 6);
}

/** Illuminated vintage steampunk Roman-numeral clock dial texture. */
export function createClockFaceTexture(): THREE.CanvasTexture {
  const size = 512;
  const [canvas, ctx] = createCanvas(size, size);
  const cx = size / 2;
  const cy = size / 2;

  // Warm backlit parchment radial gradient
  const bg = ctx.createRadialGradient(cx, cy, 20, cx, cy, size * 0.5);
  bg.addColorStop(0, '#fff2c8');
  bg.addColorStop(0.55, '#e8c47a');
  bg.addColorStop(0.88, '#9a6d32');
  bg.addColorStop(1, '#3b2410');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Decorative inner concentric rings
  ctx.strokeStyle = '#33200f';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.45, 0, Math.PI * 2);
  ctx.stroke();

  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.arc(cx, cy, size * 0.33, 0, Math.PI * 2);
  ctx.stroke();

  // Ornate inner filigree spokes
  ctx.strokeStyle = 'rgba(65, 38, 16, 0.35)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * 38, cy + Math.sin(a) * 38);
    ctx.lineTo(cx + Math.cos(a) * (size * 0.32), cy + Math.sin(a) * (size * 0.32));
    ctx.stroke();
  }

  // Minute ticks
  for (let i = 0; i < 60; i++) {
    const a = (i / 60) * Math.PI * 2 - Math.PI / 2;
    const isHour = i % 5 === 0;
    const r0 = size * (isHour ? 0.42 : 0.435);
    const r1 = size * 0.45;
    ctx.strokeStyle = '#24140a';
    ctx.lineWidth = isHour ? 4 : 1.5;
    ctx.beginPath();
    ctx.moveTo(cx + Math.cos(a) * r0, cy + Math.sin(a) * r0);
    ctx.lineTo(cx + Math.cos(a) * r1, cy + Math.sin(a) * r1);
    ctx.stroke();
  }

  // Roman numerals
  const numerals = ['XII', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI'];
  ctx.fillStyle = '#221308';
  ctx.font = 'bold 34px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2 - Math.PI / 2;
    const r = size * 0.38;
    ctx.save();
    ctx.translate(cx + Math.cos(a) * r, cy + Math.sin(a) * r);
    ctx.rotate(a + Math.PI / 2);
    ctx.fillText(numerals[i] ?? '', 0, 0);
    ctx.restore();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Soft billowing cloud puff texture for steam particles. */
export function createSteamTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const cx = 64;
  const cy = 64;

  // Layered offset soft circles for organic cloud silhouette
  const blobs = [
    [0, 0, 48, 0.34],
    [-16, -8, 34, 0.25],
    [18, -6, 32, 0.24],
    [-8, 16, 30, 0.22],
    [14, 14, 28, 0.2],
  ] as const;

  for (const [ox, oy, r, alpha] of blobs) {
    const g = ctx.createRadialGradient(cx + ox, cy + oy, 2, cx + ox, cy + oy, r);
    g.addColorStop(0, `rgba(255, 244, 226, ${alpha})`);
    g.addColorStop(0.55, `rgba(235, 222, 205, ${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(210, 200, 190, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/** Crisp glowing radial spark / dust mote texture. */
export function createSparkTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 250, 225, 1)');
  g.addColorStop(0.3, 'rgba(255, 195, 85, 0.85)');
  g.addColorStop(0.7, 'rgba(255, 120, 30, 0.25)');
  g.addColorStop(1, 'rgba(255, 80, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface SteampunkMaterials {
  brass: THREE.MeshStandardMaterial;
  brightBrass: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  rawWood: THREE.MeshStandardMaterial;
  crimsonEnamel: THREE.MeshStandardMaterial;
  amberGlow: THREE.MeshStandardMaterial;
  furnaceGlow: THREE.MeshStandardMaterial;
  glassGuard: THREE.MeshPhysicalMaterial;
  brickWall: THREE.MeshStandardMaterial;
  clockFace: THREE.MeshStandardMaterial;
  velvet: THREE.MeshStandardMaterial;
}

export function createSteampunkMaterials(): SteampunkMaterials {
  const brassTex = createBrassTexture();
  const copperTex = createCopperTexture();
  const darkWoodTex = createDarkWoodTexture();
  const rawWoodTex = createRawWoodTexture();
  const brickTex = createBrickTexture();
  const clockTex = createClockFaceTexture();

  return {
    brass: new THREE.MeshStandardMaterial({
      map: brassTex,
      color: 0xdcb052,
      metalness: 0.84,
      roughness: 0.28,
    }),
    brightBrass: new THREE.MeshStandardMaterial({
      map: brassTex,
      color: 0xffd26a,
      metalness: 0.9,
      roughness: 0.18,
    }),
    copper: new THREE.MeshStandardMaterial({
      map: copperTex,
      color: 0xd47448,
      metalness: 0.8,
      roughness: 0.34,
    }),
    castIron: new THREE.MeshStandardMaterial({
      color: 0x2a2c32,
      metalness: 0.72,
      roughness: 0.62,
    }),
    darkWood: new THREE.MeshStandardMaterial({
      map: darkWoodTex,
      color: 0x6b3e26,
      metalness: 0.08,
      roughness: 0.65,
    }),
    rawWood: new THREE.MeshStandardMaterial({
      map: rawWoodTex,
      color: 0xe6bf88,
      metalness: 0.04,
      roughness: 0.52,
    }),
    crimsonEnamel: new THREE.MeshStandardMaterial({
      color: 0xa91d24,
      metalness: 0.28,
      roughness: 0.18,
    }),
    amberGlow: new THREE.MeshStandardMaterial({
      color: 0xffcf70,
      emissive: 0xff8c24,
      emissiveIntensity: 2.2,
      roughness: 0.2,
    }),
    furnaceGlow: new THREE.MeshStandardMaterial({
      color: 0xff7b1c,
      emissive: 0xff520a,
      emissiveIntensity: 2.8,
      roughness: 0.3,
    }),
    glassGuard: new THREE.MeshPhysicalMaterial({
      color: 0xddeeff,
      transparent: true,
      opacity: 0.22,
      roughness: 0.12,
      metalness: 0.05,
      transmission: 0.45,
      depthWrite: false,
    }),
    brickWall: new THREE.MeshStandardMaterial({
      map: brickTex,
      color: 0x4b4c5a,
      metalness: 0.1,
      roughness: 0.92,
      side: THREE.BackSide,
    }),
    clockFace: new THREE.MeshStandardMaterial({
      map: clockTex,
      emissive: 0xffb347,
      emissiveMap: clockTex,
      emissiveIntensity: 0.62,
      roughness: 0.4,
    }),
    velvet: new THREE.MeshStandardMaterial({
      color: 0x56141e,
      metalness: 0.05,
      roughness: 0.9,
    }),
  };
}
