import * as THREE from 'three';
import { PrintStats } from '../types';

const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _n = new THREE.Vector3();
const _cross = new THREE.Vector3();

export interface PrintEstimateOptions {
  infillPct?: number;
  layerHeightMm?: number;
  filamentPricePerKg?: number;
  buildPlateMm?: number;
}

/**
 * Collects all triangles in world space from the provided Object3D groups,
 * computes accurate bounding dimensions, triangle count, volume, cost, and filament estimates.
 */
export function computePrintStats(
  groups: THREE.Object3D[],
  options: PrintEstimateOptions = {}
): PrintStats {
  const box = new THREE.Box3();
  let triangleCount = 0;
  let signedVolumeMm3 = 0;

  for (const g of groups) {
    g.updateMatrixWorld(true);
    const subBox = new THREE.Box3().setFromObject(g);
    box.union(subBox);

    g.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      const geo = mesh.geometry;
      const pos = geo.attributes.position;
      if (!pos) return;

      if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
        const inst = mesh as THREE.InstancedMesh;
        const mInst = new THREE.Matrix4();
        const combined = new THREE.Matrix4();
        const index = geo.index;
        const triTotal = index ? index.count / 3 : pos.count / 3;
        triangleCount += triTotal * inst.count;

        for (let k = 0; k < inst.count; k++) {
          inst.getMatrixAt(k, mInst);
          combined.multiplyMatrices(mesh.matrixWorld, mInst);
          for (let t = 0; t < triTotal; t++) {
            const i0 = index ? index.getX(t * 3) : t * 3;
            const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
            const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
            _v0.fromBufferAttribute(pos, i0).applyMatrix4(combined);
            _v1.fromBufferAttribute(pos, i1).applyMatrix4(combined);
            _v2.fromBufferAttribute(pos, i2).applyMatrix4(combined);
            _cross.crossVectors(_v1, _v2);
            signedVolumeMm3 += _v0.dot(_cross) / 6.0;
          }
        }
      } else {
        const index = geo.index;
        const triTotal = index ? index.count / 3 : pos.count / 3;
        triangleCount += triTotal;

        for (let t = 0; t < triTotal; t++) {
          const i0 = index ? index.getX(t * 3) : t * 3;
          const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
          const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
          _v0.fromBufferAttribute(pos, i0).applyMatrix4(mesh.matrixWorld);
          _v1.fromBufferAttribute(pos, i1).applyMatrix4(mesh.matrixWorld);
          _v2.fromBufferAttribute(pos, i2).applyMatrix4(mesh.matrixWorld);
          _cross.crossVectors(_v1, _v2);
          signedVolumeMm3 += _v0.dot(_cross) / 6.0;
        }
      }
    });
  }

  const size = new THREE.Vector3();
  if (box.isEmpty()) {
    size.set(0, 0, 0);
  } else {
    box.getSize(size);
  }

  const infillPct = Math.min(100, Math.max(5, options.infillPct ?? 15));
  const layerHeightMm = Math.min(0.32, Math.max(0.08, options.layerHeightMm ?? 0.2));
  const pricePerKg = Math.max(0, options.filamentPricePerKg ?? 22);
  const buildPlateMm = options.buildPlateMm ?? 220;

  // Clamp volume sensibly against overlapping multi-body intersections
  const bboxVolCm3 = (size.x * size.y * size.z) / 1000;
  const rawCm3 = Math.abs(signedVolumeMm3) / 1000;
  const solidCm3 = Math.max(12, Math.min(rawCm3, bboxVolCm3 * 0.55));
  // Effective wall + infill ratio (3 perimeters ≈ 52% base shell + remaining scaled by infill%)
  const effectiveFill = Math.min(1.0, 0.52 + 0.48 * (infillPct / 100));
  const weightGrams = Math.round(solidCm3 * 1.24 * effectiveFill);
  // Layer-height speed factor relative to 0.20 mm baseline
  const layerFactor = 0.2 / layerHeightMm;
  const estimatedMinutes = Math.max(25, Math.round(weightGrams * 2.4 * Math.pow(layerFactor, 0.85)));
  const estimatedCostUsd = Math.round((weightGrams / 1000) * pricePerKg * 100) / 100;

  const widthMm = Math.round(size.x * 10) / 10;
  const depthMm = Math.round(size.z * 10) / 10;
  const heightMm = Math.round(size.y * 10) / 10;

  return {
    widthMm,
    depthMm,
    heightMm,
    volumeCm3: Math.round(solidCm3 * 10) / 10,
    weightGrams,
    estimatedMinutes,
    estimatedCostUsd,
    triangleCount: Math.round(triangleCount),
    fitsBuildPlate: widthMm <= buildPlateMm - 4 && depthMm <= buildPlateMm - 4,
  };
}

/**
 * Exports one or more Three.js Object3D groups as a slicer-ready Binary STL
 * (Z-up, centered on X/Y, resting flat on Z = 0, real millimeters).
 */
export function buildBinarySTL(groups: THREE.Object3D[]): ArrayBuffer {
  const triangles: number[] = [];

  // Convert Y-up (Three.js) to Z-up (PrusaSlicer / Bambu Studio / Cura):
  // (x, y, z) -> (x, -z, y)
  const rotZUp = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const worldMat = new THREE.Matrix4();
  const instMat = new THREE.Matrix4();

  for (const g of groups) {
    g.updateMatrixWorld(true);
    g.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      const geo = mesh.geometry;
      const pos = geo.attributes.position;
      if (!pos) return;
      const index = geo.index;
      const triTotal = index ? index.count / 3 : pos.count / 3;

      const pushTri = (mat: THREE.Matrix4, t: number) => {
        const i0 = index ? index.getX(t * 3) : t * 3;
        const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
        const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
        _v0.fromBufferAttribute(pos, i0).applyMatrix4(mat);
        _v1.fromBufferAttribute(pos, i1).applyMatrix4(mat);
        _v2.fromBufferAttribute(pos, i2).applyMatrix4(mat);
        triangles.push(_v0.x, _v0.y, _v0.z, _v1.x, _v1.y, _v1.z, _v2.x, _v2.y, _v2.z);
      };

      if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
        const inst = mesh as THREE.InstancedMesh;
        for (let k = 0; k < inst.count; k++) {
          inst.getMatrixAt(k, instMat);
          worldMat.multiplyMatrices(mesh.matrixWorld, instMat);
          worldMat.premultiply(rotZUp);
          for (let t = 0; t < triTotal; t++) pushTri(worldMat, t);
        }
      } else {
        worldMat.multiplyMatrices(rotZUp, mesh.matrixWorld);
        for (let t = 0; t < triTotal; t++) pushTri(worldMat, t);
      }
    });
  }

  // Shift so bottom rests flush on Z = 0
  let minZ = Infinity;
  for (let i = 2; i < triangles.length; i += 3) {
    if (triangles[i] < minZ) minZ = triangles[i];
  }
  if (!Number.isFinite(minZ)) minZ = 0;

  const numTris = triangles.length / 9;
  const buffer = new ArrayBuffer(84 + numTris * 50);
  const view = new DataView(buffer);

  // 80-byte ASCII header
  const header = 'PenForge Parametric 3D Pen Holder - Millimeters - Z-Up';
  for (let i = 0; i < 80; i++) {
    view.setUint8(i, i < header.length ? header.charCodeAt(i) : 32);
  }
  view.setUint32(80, numTris, true);

  let offset = 84;
  for (let t = 0; t < numTris; t++) {
    const base = t * 9;
    _v0.set(triangles[base], triangles[base + 1], triangles[base + 2] - minZ);
    _v1.set(triangles[base + 3], triangles[base + 4], triangles[base + 5] - minZ);
    _v2.set(triangles[base + 6], triangles[base + 7], triangles[base + 8] - minZ);

    _e1.subVectors(_v1, _v0);
    _e2.subVectors(_v2, _v0);
    _n.crossVectors(_e1, _e2).normalize();

    view.setFloat32(offset, _n.x, true); offset += 4;
    view.setFloat32(offset, _n.y, true); offset += 4;
    view.setFloat32(offset, _n.z, true); offset += 4;

    view.setFloat32(offset, _v0.x, true); offset += 4;
    view.setFloat32(offset, _v0.y, true); offset += 4;
    view.setFloat32(offset, _v0.z, true); offset += 4;

    view.setFloat32(offset, _v1.x, true); offset += 4;
    view.setFloat32(offset, _v1.y, true); offset += 4;
    view.setFloat32(offset, _v1.z, true); offset += 4;

    view.setFloat32(offset, _v2.x, true); offset += 4;
    view.setFloat32(offset, _v2.y, true); offset += 4;
    view.setFloat32(offset, _v2.z, true); offset += 4;

    view.setUint16(offset, 0, true); offset += 2;
  }

  return buffer;
}

export function triggerSTLDownload(buffer: ArrayBuffer, filename: string) {
  const blob = new Blob([buffer], { type: 'application/octet-stream' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
