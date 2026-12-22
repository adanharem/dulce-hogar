import * as THREE from 'three';

const textureCache = new Map<string, THREE.CanvasTexture>();

export function createCookieTexture(baseHex: string, bump = false): THREE.CanvasTexture {
  const key = `cookie_${baseHex}_${bump}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = bump ? '#808080' : baseHex;
  ctx.fillRect(0, 0, 256, 256);

  // Subtle baked crumb speckles
  for (let i = 0; i < 1800; i++) {
    const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
    const y = (Math.sin(i * 78.233) * 28473.123) % 1;
    const px = Math.abs(x) * 256;
    const py = Math.abs(y) * 256;
    const r = 0.7 + (i % 3) * 0.6;
    if (bump) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255,255,255,0.16)' : 'rgba(0,0,0,0.22)';
    } else {
      ctx.fillStyle = i % 3 === 0 ? 'rgba(255,235,205,0.08)' : 'rgba(45,18,5,0.1)';
    }
    ctx.beginPath();
    ctx.arc(px, py, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Slight toasted border vignette
  if (!bump) {
    const grad = ctx.createRadialGradient(128, 128, 60, 128, 128, 180);
    grad.addColorStop(0, 'rgba(255,255,255,0.04)');
    grad.addColorStop(1, 'rgba(38,14,4,0.16)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 256, 256);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.colorSpace = bump ? THREE.NoColorSpace : THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function createWaffleTexture(baseHex: string): THREE.CanvasTexture {
  const key = `waffle_${baseHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = baseHex;
  ctx.fillRect(0, 0, 256, 256);

  ctx.strokeStyle = 'rgba(30, 12, 4, 0.28)';
  ctx.lineWidth = 4;
  const step = 32;
  for (let i = 0; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(255, 245, 230, 0.22)';
  ctx.lineWidth = 2;
  for (let i = 2; i <= 256; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function createCandyStripeTexture(colorHex: string): THREE.CanvasTexture {
  const key = `stripe_${colorHex}`;
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#fffaf7';
  ctx.fillRect(0, 0, 128, 128);

  ctx.fillStyle = colorHex;
  for (let i = -128; i < 256; i += 32) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 16, 0);
    ctx.lineTo(i + 144, 128);
    ctx.lineTo(i + 128, 128);
    ctx.closePath();
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  textureCache.set(key, tex);
  return tex;
}

export function createSnowflakeTexture(): THREE.CanvasTexture {
  const key = 'snowflake_sprite';
  const cached = textureCache.get(key);
  if (cached) return cached;

  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.45, 'rgba(240,248,255,0.75)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 64, 64);

  const tex = new THREE.CanvasTexture(canvas);
  textureCache.set(key, tex);
  return tex;
}

const signTextureCache = new Map<string, THREE.CanvasTexture>();

export function createSignTexture(text: string): THREE.CanvasTexture {
  const display = (text || 'Nuestro Dulce Hogar').trim().slice(0, 28);
  const existing = signTextureCache.get(display);
  if (existing) {
    // Refresh LRU order
    signTextureCache.delete(display);
    signTextureCache.set(display, existing);
    return existing;
  }

  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 160;
  const ctx = canvas.getContext('2d')!;

  // Cookie plaque background
  ctx.fillStyle = '#a85a2a';
  ctx.fillRect(0, 0, 512, 160);

  // Inner icing border
  ctx.strokeStyle = '#fff7ed';
  ctx.lineWidth = 10;
  ctx.strokeRect(14, 14, 484, 132);

  ctx.strokeStyle = '#e11d48';
  ctx.lineWidth = 3;
  ctx.strokeRect(24, 24, 464, 112);

  ctx.fillStyle = '#fffaf5';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const fontSize = display.length > 20 ? 32 : display.length > 14 ? 38 : 44;
  ctx.font = `700 ${fontSize}px Georgia, serif`;
  ctx.shadowColor = 'rgba(40, 12, 0, 0.55)';
  ctx.shadowBlur = 6;
  ctx.fillText(display, 256, 84);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  signTextureCache.set(display, tex);

  if (signTextureCache.size > 12) {
    const oldestKey = signTextureCache.keys().next().value;
    if (oldestKey !== undefined) {
      const oldestTex = signTextureCache.get(oldestKey);
      oldestTex?.dispose();
      signTextureCache.delete(oldestKey);
    }
  }
  return tex;
}
