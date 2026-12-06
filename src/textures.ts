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

export function createBrassTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  const grad = ctx.createLinearGradient(0, 0, 256, 256);
  grad.addColorStop(0, '#d8ac4a');
  grad.addColorStop(0.5, '#be8c32');
  grad.addColorStop(1, '#986a22');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 60; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 10 + Math.random() * 26;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, i % 3 === 0 ? 'rgba(65, 45, 16, 0.14)' : 'rgba(255, 225, 140, 0.14)');
    g.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - r, y - r, r * 2, r * 2);
  }

  for (let i = 0; i < 380; i++) {
    const y = Math.random() * 256;
    ctx.strokeStyle = i % 2 === 0 ? 'rgba(255, 238, 175, 0.09)' : 'rgba(42, 26, 8, 0.08)';
    ctx.lineWidth = 0.8 + Math.random();
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(256, y + (Math.random() - 0.5) * 4);
    ctx.stroke();
  }

  return configureRepeat(new THREE.CanvasTexture(canvas), 2, 2);
}

export function createCopperTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#ad5a32';
  ctx.fillRect(0, 0, 256, 256);

  for (let i = 0; i < 140; i++) {
    const x = Math.random() * 256;
    const y = Math.random() * 256;
    const r = 6 + Math.random() * 14;
    const g = ctx.createRadialGradient(x - r * 0.2, y - r * 0.2, 1, x, y, r);
    g.addColorStop(0, 'rgba(245, 160, 105, 0.24)');
    g.addColorStop(0.65, 'rgba(135, 60, 28, 0.15)');
    g.addColorStop(1, 'rgba(35, 18, 12, 0.06)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  return configureRepeat(new THREE.CanvasTexture(canvas), 2, 2);
}

export function createDarkWoodTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(256, 256);
  ctx.fillStyle = '#4e2e1d';
  ctx.fillRect(0, 0, 256, 256);

  for (let y = 0; y < 256; y += 2) {
    const wave = Math.sin(y * 0.07) * 8;
    ctx.strokeStyle = y % 4 === 0 ? 'rgba(24, 12, 6, 0.26)' : 'rgba(116, 72, 42, 0.24)';
    ctx.lineWidth = 1.4 + Math.random() * 1.6;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.bezierCurveTo(85, y + wave, 170, y - wave, 256, y);
    ctx.stroke();
  }

  return configureRepeat(new THREE.CanvasTexture(canvas), 2, 2);
}

/** Crisp inlaid mahogany & brass workbench tabletop texture (8x8 cells). */
export function createWorkbenchGridTexture(): THREE.CanvasTexture {
  const size = 1024;
  const [canvas, ctx] = createCanvas(size, size);

  // Rich warm oiled walnut background
  ctx.fillStyle = '#2d1e15';
  ctx.fillRect(0, 0, size, size);

  // Wood plank grain lines
  for (let y = 0; y < size; y += 4) {
    ctx.strokeStyle = y % 8 === 0 ? 'rgba(15, 8, 4, 0.25)' : 'rgba(95, 62, 38, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(size, y);
    ctx.stroke();
  }

  const cells = 8;
  const step = size / cells;

  // Alternating subtle marquetry square shading
  for (let gx = 0; gx < cells; gx++) {
    for (let gz = 0; gz < cells; gz++) {
      ctx.fillStyle = (gx + gz) % 2 === 0 ? 'rgba(225, 172, 85, 0.045)' : 'rgba(12, 8, 6, 0.16)';
      ctx.fillRect(gx * step + 3, gz * step + 3, step - 6, step - 6);

      // Subtle brass corner dots inside each cell
      ctx.fillStyle = 'rgba(218, 168, 72, 0.35)';
      ctx.beginPath();
      ctx.arc(gx * step + step * 0.5, gz * step + step * 0.5, 4, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Inlaid brass grid lines
  ctx.strokeStyle = 'rgba(218, 165, 68, 0.52)';
  ctx.lineWidth = 3;
  for (let i = 0; i <= cells; i++) {
    const p = i * step;
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  tex.needsUpdate = true;
  return tex;
}

export function createSteamTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(128, 128);
  const cx = 64;
  const cy = 64;

  const blobs = [
    [0, 0, 48, 0.36],
    [-16, -8, 34, 0.26],
    [18, -6, 32, 0.25],
    [-8, 16, 30, 0.22],
    [14, 14, 28, 0.2],
  ] as const;

  for (const [ox, oy, r, alpha] of blobs) {
    const g = ctx.createRadialGradient(cx + ox, cy + oy, 2, cx + ox, cy + oy, r);
    g.addColorStop(0, `rgba(255, 245, 230, ${alpha})`);
    g.addColorStop(0.55, `rgba(235, 224, 208, ${alpha * 0.55})`);
    g.addColorStop(1, 'rgba(210, 200, 190, 0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 128, 128);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSparkTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = createCanvas(64, 64);
  const g = ctx.createRadialGradient(32, 32, 0, 32, 32, 30);
  g.addColorStop(0, 'rgba(255, 252, 235, 1)');
  g.addColorStop(0.32, 'rgba(255, 200, 95, 0.88)');
  g.addColorStop(0.7, 'rgba(255, 125, 35, 0.25)');
  g.addColorStop(1, 'rgba(255, 80, 0, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export interface WorkshopMaterials {
  brass: THREE.MeshStandardMaterial;
  brightBrass: THREE.MeshStandardMaterial;
  copper: THREE.MeshStandardMaterial;
  castIron: THREE.MeshStandardMaterial;
  darkWood: THREE.MeshStandardMaterial;
  warmWood: THREE.MeshStandardMaterial;
  crimsonEnamel: THREE.MeshStandardMaterial;
  emeraldGlow: THREE.MeshStandardMaterial;
  cyanGlow: THREE.MeshStandardMaterial;
  amberGlow: THREE.MeshStandardMaterial;
  velvet: THREE.MeshStandardMaterial;
  workbenchTop: THREE.MeshStandardMaterial;
  glassTube: THREE.MeshPhysicalMaterial;
  ghostValid: THREE.MeshStandardMaterial;
  ghostInvalid: THREE.MeshStandardMaterial;
}

export function createWorkshopMaterials(): WorkshopMaterials {
  const brassTex = createBrassTexture();
  const copperTex = createCopperTexture();
  const darkWoodTex = createDarkWoodTexture();
  const benchTex = createWorkbenchGridTexture();

  return {
    brass: new THREE.MeshStandardMaterial({
      map: brassTex,
      color: 0xe3b856,
      metalness: 0.82,
      roughness: 0.26,
    }),
    brightBrass: new THREE.MeshStandardMaterial({
      map: brassTex,
      color: 0xffd774,
      metalness: 0.88,
      roughness: 0.18,
    }),
    copper: new THREE.MeshStandardMaterial({
      map: copperTex,
      color: 0xdc7c4c,
      metalness: 0.78,
      roughness: 0.32,
    }),
    castIron: new THREE.MeshStandardMaterial({
      color: 0x2e3139,
      metalness: 0.7,
      roughness: 0.56,
    }),
    darkWood: new THREE.MeshStandardMaterial({
      map: darkWoodTex,
      color: 0x7a482d,
      metalness: 0.08,
      roughness: 0.58,
    }),
    warmWood: new THREE.MeshStandardMaterial({
      map: darkWoodTex,
      color: 0xb87e4c,
      metalness: 0.06,
      roughness: 0.52,
    }),
    crimsonEnamel: new THREE.MeshStandardMaterial({
      color: 0xc2222c,
      metalness: 0.3,
      roughness: 0.16,
    }),
    emeraldGlow: new THREE.MeshStandardMaterial({
      color: 0x4df2a1,
      emissive: 0x1ac770,
      emissiveIntensity: 1.5,
      roughness: 0.22,
    }),
    cyanGlow: new THREE.MeshStandardMaterial({
      color: 0x62e2ff,
      emissive: 0x1c9fd6,
      emissiveIntensity: 1.6,
      roughness: 0.2,
    }),
    amberGlow: new THREE.MeshStandardMaterial({
      color: 0xffd170,
      emissive: 0xff8d24,
      emissiveIntensity: 1.8,
      roughness: 0.2,
    }),
    velvet: new THREE.MeshStandardMaterial({
      color: 0x6b1724,
      metalness: 0.05,
      roughness: 0.88,
    }),
    workbenchTop: new THREE.MeshStandardMaterial({
      map: benchTex,
      roughness: 0.62,
      metalness: 0.16,
    }),
    glassTube: new THREE.MeshPhysicalMaterial({
      color: 0xd8f0ff,
      transparent: true,
      opacity: 0.24,
      roughness: 0.12,
      metalness: 0.05,
      depthWrite: false,
    }),
    ghostValid: new THREE.MeshStandardMaterial({
      color: 0x52f29c,
      emissive: 0x1ea861,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.48,
      depthWrite: false,
    }),
    ghostInvalid: new THREE.MeshStandardMaterial({
      color: 0xff5454,
      emissive: 0xc92222,
      emissiveIntensity: 0.55,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    }),
  };
}
