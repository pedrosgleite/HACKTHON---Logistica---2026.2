import * as THREE from 'three';
import type { DockOperationType } from '../types/logistics.ts';

function makeCanvas(width: number, height: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;
  return [canvas, ctx];
}

export function createAsphaltYardTexture(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(1024, 1024);
  ctx.fillStyle = '#0c1829';
  ctx.fillRect(0, 0, 1024, 1024);

  // Fine asphalt mineral grain (deterministic pseudo-random for consistent visual texture)
  let seed = 4219;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 20000; i++) {
    const x = rand() * 1024;
    const y = rand() * 1024;
    const shade = 12 + Math.floor(rand() * 20);
    ctx.fillStyle = `rgb(${shade}, ${shade + 10}, ${shade + 22})`;
    ctx.fillRect(x, y, 2, 2);
  }

  // Subtle architectural grid lines
  ctx.strokeStyle = 'rgba(54, 207, 255, 0.06)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 1024; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 1024);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(1024, p);
    ctx.stroke();
  }

  // Crisp lane markings
  ctx.strokeStyle = 'rgba(244, 247, 251, 0.24)';
  ctx.lineWidth = 5;
  ctx.setLineDash([28, 24]);
  ctx.beginPath();
  ctx.moveTo(0, 512);
  ctx.lineTo(1024, 512);
  ctx.stroke();
  ctx.setLineDash([]);

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(7, 5);
  map.anisotropy = maxAnisotropy;

  // Grayscale bump map
  const [bCanvas, bCtx] = makeCanvas(512, 512);
  bCtx.fillStyle = '#808080';
  bCtx.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 12000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const g = 92 + Math.floor(rand() * 70);
    bCtx.fillStyle = `rgb(${g},${g},${g})`;
    bCtx.fillRect(x, y, 2, 2);
  }
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 8);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createCladdingTextures(maxAnisotropy: number): {
  map: THREE.CanvasTexture;
  bumpMap: THREE.CanvasTexture;
} {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#d7e2ee';
  ctx.fillRect(0, 0, 512, 512);

  // Ribbed vertical insulated architectural sandwich panels
  for (let x = 0; x < 512; x += 32) {
    ctx.fillStyle = '#c0cfe0';
    ctx.fillRect(x, 0, 6, 512);
    ctx.fillStyle = '#eef4fa';
    ctx.fillRect(x + 6, 0, 4, 512);
  }

  // Horizontal panel seams
  ctx.strokeStyle = 'rgba(16, 42, 67, 0.22)';
  ctx.lineWidth = 3;
  for (let y = 128; y < 512; y += 128) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const map = new THREE.CanvasTexture(canvas);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 1);
  map.anisotropy = maxAnisotropy;

  const [bCanvas, bCtx] = makeCanvas(512, 512);
  bCtx.fillStyle = '#909090';
  bCtx.fillRect(0, 0, 512, 512);
  for (let x = 0; x < 512; x += 32) {
    bCtx.fillStyle = '#505050';
    bCtx.fillRect(x, 0, 6, 512);
    bCtx.fillStyle = '#d8d8d8';
    bCtx.fillRect(x + 6, 0, 10, 512);
  }
  const bumpMap = new THREE.CanvasTexture(bCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(4, 1);
  bumpMap.anisotropy = maxAnisotropy;

  return { map, bumpMap };
}

export function createConcreteTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#8b9cb0';
  ctx.fillRect(0, 0, 512, 512);

  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 8000; i++) {
    const x = rand() * 512;
    const y = rand() * 512;
    const v = 124 + Math.floor(rand() * 34);
    ctx.fillStyle = `rgb(${v}, ${v + 8}, ${v + 16})`;
    ctx.fillRect(x, y, 3, 3);
  }

  ctx.strokeStyle = 'rgba(16, 42, 67, 0.22)';
  ctx.lineWidth = 2;
  for (let p = 0; p <= 512; p += 128) {
    ctx.beginPath();
    ctx.moveTo(p, 0);
    ctx.lineTo(p, 512);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, p);
    ctx.lineTo(512, p);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(5, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createSolarPanelTexture(maxAnisotropy: number): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(512, 512);
  ctx.fillStyle = '#081d3d';
  ctx.fillRect(0, 0, 512, 512);

  ctx.strokeStyle = 'rgba(54, 207, 255, 0.42)';
  ctx.lineWidth = 2;
  for (let x = 0; x <= 512; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, 512);
    ctx.stroke();
  }
  for (let y = 0; y <= 512; y += 32) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(512, y);
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createDockSignTexture(
  label: string,
  operation: DockOperationType,
  maxAnisotropy: number,
  translate: (source: string) => string,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(320, 128);
  const accent = operation === 'coleta' ? '#36CFFF' : '#34D399';
  const subLabel = translate(operation === 'coleta' ? 'COLETA · FRIA' : 'ENTREGA · FRIA');

  ctx.fillStyle = '#071426';
  ctx.fillRect(0, 0, 320, 128);

  // Subtle top accent bar
  ctx.fillStyle = accent;
  ctx.fillRect(0, 0, 320, 10);

  ctx.strokeStyle = accent;
  ctx.lineWidth = 4;
  ctx.strokeRect(4, 4, 312, 120);

  ctx.fillStyle = '#F4F7FB';
  ctx.font = '700 44px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, 160, 54);

  ctx.fillStyle = accent;
  ctx.font = '700 22px "JetBrains Mono", monospace';
  ctx.fillText(subLabel, 160, 98);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createBuildingFasciaSignTexture(
  title: string,
  subtitle: string,
  accentHex: string,
  maxAnisotropy: number,
): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(1024, 144);
  ctx.fillStyle = '#071426';
  ctx.fillRect(0, 0, 1024, 144);

  // Left vertical accent stripe
  ctx.fillStyle = accentHex;
  ctx.fillRect(0, 0, 18, 144);

  ctx.strokeStyle = 'rgba(244, 247, 251, 0.16)';
  ctx.lineWidth = 4;
  ctx.strokeRect(2, 2, 1020, 140);

  ctx.fillStyle = '#F4F7FB';
  ctx.font = '700 50px "Plus Jakarta Sans", Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, 48, 56);

  ctx.fillStyle = accentHex;
  ctx.font = '600 28px "JetBrains Mono", monospace';
  ctx.fillText(subtitle, 48, 108);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createColdVaporTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 10, 128, 128, 124);
  grad.addColorStop(0, 'rgba(190, 238, 255, 0.34)');
  grad.addColorStop(0.45, 'rgba(130, 215, 255, 0.14)');
  grad.addColorStop(1, 'rgba(130, 215, 255, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const [canvas, ctx] = makeCanvas(256, 256);
  const grad = ctx.createRadialGradient(128, 128, 14, 128, 128, 122);
  grad.addColorStop(0, 'rgba(2, 6, 14, 0.78)');
  grad.addColorStop(0.55, 'rgba(2, 6, 14, 0.38)');
  grad.addColorStop(1, 'rgba(2, 6, 14, 0.0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
