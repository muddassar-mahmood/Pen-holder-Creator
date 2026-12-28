import * as THREE from 'three';

/**
 * Generates a subtle horizontal FDM 3D-print layer-line bump texture
 * so close-up views look authentically fabricated.
 */
export function createLayerLineBumpTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  const lines = 64;
  const step = size / lines;
  for (let i = 0; i < lines; i++) {
    const y = i * step;
    const grad = ctx.createLinearGradient(0, y, 0, y + step);
    grad.addColorStop(0.0, '#484848');
    grad.addColorStop(0.32, '#c8c8c8');
    grad.addColorStop(0.68, '#d4d4d4');
    grad.addColorStop(1.0, '#484848');
    ctx.fillStyle = grad;
    ctx.fillRect(0, y, size, step);
  }

  // Subtle horizontal extrusion micro-noise
  ctx.globalAlpha = 0.08;
  for (let i = 0; i < 600; i++) {
    const x = Math.random() * size;
    const y = Math.random() * size;
    const w = 8 + Math.random() * 24;
    ctx.fillStyle = i % 2 === 0 ? '#ffffff' : '#000000';
    ctx.fillRect(x, y, w, 1);
  }

  const texture = new THREE.CanvasTexture(canvas);
  texture.wrapS = THREE.RepeatWrapping;
  texture.wrapT = THREE.RepeatWrapping;
  texture.repeat.set(2, 4);
  texture.anisotropy = Math.min(8, maxAnisotropy);
  return texture;
}

/**
 * Generates a precision millimeter engineering build-plate texture.
 */
export function createBuildPlateTexture(
  theme: 'amber' | 'emerald',
  maxAnisotropy: number,
  bedSizeMm = 220,
  outOfBounds = false
): THREE.CanvasTexture {
  const size = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const bg = theme === 'amber' ? '#131210' : '#0F141B';
  const minor = theme === 'amber' ? 'rgba(255, 240, 214, 0.055)' : 'rgba(200, 222, 245, 0.055)';
  const major = outOfBounds
    ? 'rgba(239, 68, 68, 0.24)'
    : theme === 'amber'
      ? 'rgba(245, 158, 11, 0.17)'
      : 'rgba(16, 185, 129, 0.17)';
  const border = outOfBounds
    ? 'rgba(239, 68, 68, 0.85)'
    : theme === 'amber'
      ? 'rgba(245, 158, 11, 0.28)'
      : 'rgba(16, 185, 129, 0.28)';
  const label = outOfBounds
    ? 'rgba(248, 113, 113, 0.92)'
    : theme === 'amber'
      ? 'rgba(245, 158, 11, 0.48)'
      : 'rgba(16, 185, 129, 0.48)';

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, size, size);

  // Subtle matte vignette across build plate
  const radial = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.62
  );
  radial.addColorStop(0, 'rgba(255,255,255,0.03)');
  radial.addColorStop(1, 'rgba(0,0,0,0.38)');
  ctx.fillStyle = radial;
  ctx.fillRect(0, 0, size, size);

  // Dynamic millimeter grid (10mm major cells, 5mm minor cells)
  const cells = bedSizeMm / 10;
  const cellPx = size / cells;

  ctx.strokeStyle = minor;
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i <= cells * 2; i++) {
    const p = (i * cellPx) / 2;
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
  }
  ctx.stroke();

  ctx.strokeStyle = major;
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  for (let i = 0; i <= cells; i++) {
    const p = i * cellPx;
    ctx.moveTo(p, 0);
    ctx.lineTo(p, size);
    ctx.moveTo(0, p);
    ctx.lineTo(size, p);
  }
  ctx.stroke();

  // Center crosshairs
  ctx.strokeStyle = border;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(size / 2, 0);
  ctx.lineTo(size / 2, size);
  ctx.moveTo(0, size / 2);
  ctx.lineTo(size, size / 2);
  ctx.stroke();

  // Outer perimeter frame
  ctx.strokeStyle = border;
  ctx.lineWidth = outOfBounds ? 8 : 3;
  ctx.strokeRect(2, 2, size - 4, size - 4);

  // Subtle millimeter axis tick labels
  ctx.fillStyle = label;
  ctx.font = '500 18px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  const maxTick = Math.floor(bedSizeMm / 20 - 1);
  for (let i = -maxTick; i <= maxTick; i += 4) {
    if (i === 0) continue;
    const x = size / 2 + i * cellPx;
    ctx.fillText(`${i * 10}`, x, size - 16);
  }
  ctx.textAlign = 'left';
  const badge = outOfBounds
    ? `${bedSizeMm} × ${bedSizeMm} mm  ·  EXCEEDS BED`
    : `${bedSizeMm} × ${bedSizeMm} mm`;
  ctx.fillText(badge, 20, 32);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(8, maxAnisotropy);
  return texture;
}

/**
 * Generates a soft radial contact shadow sprite placed just beneath the model.
 */
export function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createRadialGradient(
    size / 2,
    size / 2,
    size * 0.08,
    size / 2,
    size / 2,
    size * 0.48
  );
  grad.addColorStop(0.0, 'rgba(0, 0, 0, 0.72)');
  grad.addColorStop(0.45, 'rgba(0, 0, 0, 0.34)');
  grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');

  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}
