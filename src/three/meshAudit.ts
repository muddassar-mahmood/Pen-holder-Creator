import * as THREE from 'three';
import { ColorSlotInfo, MeshHealthReport } from '../types';

const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();
const _e1 = new THREE.Vector3();
const _e2 = new THREE.Vector3();
const _cross = new THREE.Vector3();
const _normalMat = new THREE.Matrix3();
const _n = new THREE.Vector3();

export function getMeshBaseHex(mesh: THREE.Mesh): { hex: string; isBackSideOnly: boolean } {
  const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (!mat) return { hex: '#CCCCCC', isBackSideOnly: false };
  const isBackSideOnly = mat.side === THREE.BackSide;
  const orig = (mesh.userData?.originalHex as string | undefined);
  if (orig) return { hex: orig.toUpperCase(), isBackSideOnly };
  const std = mat as THREE.MeshStandardMaterial;
  if (std.color && typeof std.color.getHexString === 'function') {
    return {
      hex: `#${std.color.getHexString(THREE.SRGBColorSpace).toUpperCase()}`,
      isBackSideOnly,
    };
  }
  return { hex: '#CCCCCC', isBackSideOnly };
}

/**
 * Extracts ordered filament color slots from printable meshes (ignoring visual-only BackSide liners).
 */
export function extractColorSlots(
  labeledGroups: { label: string; group: THREE.Object3D }[]
): ColorSlotInfo[] {
  const map = new Map<string, ColorSlotInfo>();

  for (const { label, group } of labeledGroups) {
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      const { hex, isBackSideOnly } = getMeshBaseHex(mesh);
      if (isBackSideOnly) return;

      const geo = mesh.geometry;
      const pos = geo.attributes.position;
      if (!pos) return;
      const triCount = geo.index ? geo.index.count / 3 : pos.count / 3;
      const instCount = (mesh as THREE.InstancedMesh).isInstancedMesh
        ? (mesh as THREE.InstancedMesh).count
        : 1;
      const total = Math.round(triCount * instCount);
      if (total <= 0) return;

      const existing = map.get(hex);
      if (existing) {
        existing.triangleCount += total;
        if (!existing.labels.includes(label)) existing.labels.push(label);
      } else {
        map.set(hex, {
          sourceHex: hex,
          effectiveHex: hex,
          triangleCount: total,
          labels: [label],
        });
      }
    });
  }

  return Array.from(map.values()).sort((a, b) => b.triangleCount - a.triangleCount);
}

function hexToRgb(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean.length === 3 ? clean.replace(/(.)/g, '$1$1') : clean, 16);
  return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
}

function rgbDistSq(a: [number, number, number], b: [number, number, number]): number {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return dr * dr * 0.299 + dg * dg * 0.587 + db * db * 0.114;
}

/**
 * Computes a sourceHex -> targetHex mapping applying user overrides first
 * and optionally greedily merging the smallest/closest colors down to `maxColors` (e.g. 4 spools for AMS/CFS).
 */
export function computeEffectiveColorMap(
  slots: ColorSlotInfo[],
  userOverrides: Record<string, string>,
  maxColors4: boolean
): { map: Record<string, string>; uniqueCount: number; mergedFrom: number } {
  const map: Record<string, string> = {};
  const weightByHex = new Map<string, number>();

  for (const s of slots) {
    const overridden = (userOverrides[s.sourceHex] ?? s.sourceHex).toUpperCase();
    map[s.sourceHex] = overridden;
    weightByHex.set(overridden, (weightByHex.get(overridden) ?? 0) + s.triangleCount);
  }

  const mergedFrom = weightByHex.size;
  if (!maxColors4 || weightByHex.size <= 4) {
    return { map, uniqueCount: weightByHex.size, mergedFrom };
  }

  // Keep the 4 most dominant effective colors and snap remaining ones to nearest dominant color
  const ranked = Array.from(weightByHex.entries())
    .sort((a, b) => b[1] - a[1])
    .map(([hex]) => hex);
  const keep = ranked.slice(0, 4);
  const keepRgb = keep.map((h) => ({ hex: h, rgb: hexToRgb(h) }));

  const redirect = new Map<string, string>();
  for (const hex of ranked.slice(4)) {
    const rgb = hexToRgb(hex);
    let bestHex = keep[0];
    let bestDist = Infinity;
    for (const k of keepRgb) {
      const d = rgbDistSq(rgb, k.rgb);
      if (d < bestDist) {
        bestDist = d;
        bestHex = k.hex;
      }
    }
    redirect.set(hex, bestHex);
  }

  for (const s of slots) {
    const cur = map[s.sourceHex];
    const target = redirect.get(cur);
    if (target) map[s.sourceHex] = target;
  }

  return { map, uniqueCount: 4, mergedFrom };
}

/**
 * Stamps `userData.originalHex` onto every printable mesh and applies effective
 * color overrides (plus optional 4-color reduction) live to cloned/unique materials.
 */
export function applyColorOverridesToModel(
  labeledGroups: { label: string; group: THREE.Object3D }[],
  userOverrides: Record<string, string>,
  maxColors4: boolean,
  ownedMaterials: THREE.Material[]
): { slots: ColorSlotInfo[]; uniqueExportColors: number; mergedFrom: number } {
  // Capture original base colors before applying any override
  for (const { group } of labeledGroups) {
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (!mat || mat.side === THREE.BackSide) return;
      const std = mat as THREE.MeshStandardMaterial;
      if (!mesh.userData.originalHex && std.color && typeof std.color.getHexString === 'function') {
        mesh.userData.originalHex = `#${std.color.getHexString(THREE.SRGBColorSpace).toUpperCase()}`;
      }
    });
  }

  const rawSlots = extractColorSlots(labeledGroups);
  const { map, uniqueCount, mergedFrom } = computeEffectiveColorMap(
    rawSlots,
    userOverrides,
    maxColors4
  );

  // Cache cloned materials per (originalMat.uuid, targetHex) to avoid bloating GPU state
  const matCache = new Map<string, THREE.Material>();

  for (const { group } of labeledGroups) {
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.material) return;
      const origMat = (mesh.userData.baseMaterial as THREE.Material | undefined) ??
        (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material);
      if (!origMat || origMat.side === THREE.BackSide) return;
      if (!mesh.userData.baseMaterial) {
        mesh.userData.baseMaterial = origMat;
      }

      const origHex = mesh.userData.originalHex as string | undefined;
      if (!origHex) return;
      const targetHex = map[origHex] ?? origHex;

      if (targetHex === origHex) {
        mesh.material = origMat;
      } else {
        const key = `${origMat.uuid}::${targetHex}`;
        let cloned = matCache.get(key);
        if (!cloned) {
          cloned = origMat.clone();
          const std = cloned as THREE.MeshStandardMaterial;
          if (std.color) std.color.set(targetHex);
          matCache.set(key, cloned);
          ownedMaterials.push(cloned);
        }
        mesh.material = cloned;
      }
    });
  }

  const slots = rawSlots.map((s) => ({
    ...s,
    effectiveHex: map[s.sourceHex] ?? s.sourceHex,
  }));

  return { slots, uniqueExportColors: uniqueCount, mergedFrom };
}

/**
 * Lightweight manifold & overhang audit for the printable geometry.
 * Checks per-primitive watertightness (matching how 3MF exports each mesh) and
 * reports fraction of downward-facing triangles steeper than 45 degrees.
 */
export function analyzeMeshHealth(groups: THREE.Object3D[]): MeshHealthReport {
  let openEdges = 0;
  let nonManifoldEdges = 0;
  let degenerateTris = 0;
  let totalTris = 0;
  let overhangTris = 0;
  let nonBottomTris = 0;

  // Quantize vertices to 0.001 mm so welded seams match cleanly
  const qKey = (v: THREE.Vector3) =>
    `${Math.round(v.x * 1000)},${Math.round(v.y * 1000)},${Math.round(v.z * 1000)}`;

  const inspectInstance = (geo: THREE.BufferGeometry, mat: THREE.Matrix4, countEdges: boolean) => {
    const pos = geo.attributes.position;
    if (!pos) return;
    const index = geo.index;
    const triTotal = index ? index.count / 3 : pos.count / 3;
    const edgeCounts = countEdges ? new Map<string, number>() : null;
    _normalMat.getNormalMatrix(mat);

    const addEdge = (a: string, b: string) => {
      if (!edgeCounts || a === b) return;
      const key = a < b ? `${a}|${b}` : `${b}|${a}`;
      edgeCounts.set(key, (edgeCounts.get(key) ?? 0) + 1);
    };

    for (let t = 0; t < triTotal; t++) {
      const i0 = index ? index.getX(t * 3) : t * 3;
      const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
      const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
      _v0.fromBufferAttribute(pos, i0).applyMatrix4(mat);
      _v1.fromBufferAttribute(pos, i1).applyMatrix4(mat);
      _v2.fromBufferAttribute(pos, i2).applyMatrix4(mat);

      totalTris++;
      _e1.subVectors(_v1, _v0);
      _e2.subVectors(_v2, _v0);
      _cross.crossVectors(_e1, _e2);
      const areaSq = _cross.lengthSq();
      if (!Number.isFinite(areaSq) || areaSq < 1e-10) {
        degenerateTris++;
        continue;
      }

      // Check overhang (>45° downward, excluding base flush on build plate y <= 0.6)
      const avgY = (_v0.y + _v1.y + _v2.y) / 3;
      if (avgY > 0.6) {
        nonBottomTris++;
        _n.copy(_cross).normalize();
        if (_n.y < -0.7071) {
          overhangTris++;
        }
      }

      if (edgeCounts) {
        const k0 = qKey(_v0);
        const k1 = qKey(_v1);
        const k2 = qKey(_v2);
        addEdge(k0, k1);
        addEdge(k1, k2);
        addEdge(k2, k0);
      }
    }

    if (edgeCounts) {
      for (const c of edgeCounts.values()) {
        if (c === 1) openEdges++;
        else if (c > 2) nonManifoldEdges++;
      }
    }
  };

  const instMat = new THREE.Matrix4();
  const combined = new THREE.Matrix4();

  for (const g of groups) {
    g.updateMatrixWorld(true);
    g.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;
      const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
      if (mat && mat.side === THREE.BackSide) return;

      if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
        const inst = mesh as THREE.InstancedMesh;
        // Audit topology on first instance for speed, multiply counts for overhang estimate
        for (let k = 0; k < inst.count; k++) {
          inst.getMatrixAt(k, instMat);
          combined.multiplyMatrices(mesh.matrixWorld, instMat);
          inspectInstance(mesh.geometry, combined, k === 0);
        }
      } else {
        inspectInstance(mesh.geometry, mesh.matrixWorld, true);
      }
    });
  }

  const overhangPct =
    nonBottomTris > 0 ? Math.round((overhangTris / nonBottomTris) * 1000) / 10 : 0;

  return {
    isWatertight: openEdges === 0 && nonManifoldEdges === 0,
    openEdges,
    nonManifoldEdges,
    degenerateTris,
    overhangPct,
    needsSupports: overhangPct >= 3.5,
  };
}
