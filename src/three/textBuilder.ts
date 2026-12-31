import * as THREE from 'three';
import { FontStyleId } from '../types';

/**
 * Pure-TypeScript procedural bold geometric sans/monospace 3D glyph builder.
 * Zero external font file fetches — generates crisp solid ExtrudeGeometry
 * triangles suitable for both WebGL rendering and binary STL export.
 *
 * Each glyph is defined on a 5 × 7 unit grid (width may vary slightly) using
 * filled polygonal strokes so every letter is watertight and easy to 3D print.
 */
type Rect = [x: number, y: number, w: number, h: number];
type Poly = Array<[number, number]>;

interface GlyphDef {
  width: number;
  rects?: Rect[];
  polys?: Poly[];
}

const T = 1.25; // bold printable stroke thickness
const H = 7.0; // cap height

const GLYPHS: Record<string, GlyphDef> = {
  A: {
    width: 5.4,
    polys: [
      [[0, 0], [1.35, 0], [2.7, 5.4], [2.7, H], [1.95, H]],
      [[5.4, 0], [4.05, 0], [2.7, 5.4], [2.7, H], [3.45, H]],
    ],
    rects: [[1.1, 1.85, 3.2, 1.15]],
  },
  B: {
    width: 5.0,
    rects: [
      [0, 0, T, H],
      [0, H - T, 3.85, T],
      [0, 3.0, 3.7, 1.1],
      [0, 0, 4.0, T],
      [3.35, 3.65, T, 2.75],
      [3.65, 0.55, T, 2.95],
    ],
  },
  C: {
    width: 4.8,
    rects: [
      [0, 0.6, T, H - 1.2],
      [0.6, H - T, 4.2, T],
      [0.6, 0, 4.2, T],
    ],
  },
  D: {
    width: 5.0,
    rects: [
      [0, 0, T, H],
      [0, H - T, 3.6, T],
      [0, 0, 3.6, T],
    ],
    polys: [
      [[3.2, H], [4.25, H - 0.85], [5.0, H - 2.0], [5.0, 2.0], [4.25, 0.85], [3.2, 0], [2.6, 0], [3.65, 1.7], [3.65, H - 1.7], [2.6, H]],
    ],
  },
  E: {
    width: 4.5,
    rects: [
      [0, 0, T, H],
      [0, H - T, 4.5, T],
      [0, 2.95, 3.8, 1.15],
      [0, 0, 4.5, T],
    ],
  },
  F: {
    width: 4.4,
    rects: [
      [0, 0, T, H],
      [0, H - T, 4.4, T],
      [0, 2.95, 3.65, 1.15],
    ],
  },
  G: {
    width: 5.1,
    rects: [
      [0, 0.6, T, H - 1.2],
      [0.6, H - T, 4.4, T],
      [0.6, 0, 4.5, T],
      [5.1 - T, 0, T, 3.45],
      [2.65, 2.35, 2.45, 1.1],
    ],
  },
  H: {
    width: 5.0,
    rects: [
      [0, 0, T, H],
      [5.0 - T, 0, T, H],
      [0, 2.95, 5.0, 1.15],
    ],
  },
  I: {
    width: 3.1,
    rects: [
      [0.92, 0, T, H],
      [0, H - 1.05, 3.1, 1.05],
      [0, 0, 3.1, 1.05],
    ],
  },
  J: {
    width: 4.5,
    rects: [
      [4.5 - T, 0.6, T, H - 0.6],
      [0.6, 0, 3.3, T],
      [0, 0.6, T, 1.85],
    ],
  },
  K: {
    width: 5.0,
    rects: [[0, 0, T, H]],
    polys: [
      [[T - 0.1, 3.3], [3.55, H], [5.0, H], [1.95, 3.3]],
      [[1.05, 3.9], [2.25, 4.2], [5.0, 0], [3.45, 0]],
    ],
  },
  L: {
    width: 4.4,
    rects: [
      [0, 0, T, H],
      [0, 0, 4.4, T],
    ],
  },
  M: {
    width: 5.9,
    rects: [
      [0, 0, T, H],
      [5.9 - T, 0, T, H],
    ],
    polys: [
      [[0.1, H], [1.45, H], [2.95, 3.25], [2.95, 1.35], [0.85, 5.1]],
      [[5.8, H], [4.45, H], [2.95, 3.25], [2.95, 1.35], [5.05, 5.1]],
    ],
  },
  N: {
    width: 5.2,
    rects: [
      [0, 0, T, H],
      [5.2 - T, 0, T, H],
    ],
    polys: [[[0.15, H], [1.45, H], [5.05, 0], [3.75, 0]]],
  },
  O: {
    width: 5.2,
    rects: [
      [0, 0.65, T, H - 1.3],
      [5.2 - T, 0.65, T, H - 1.3],
      [0.65, H - T, 3.9, T],
      [0.65, 0, 3.9, T],
    ],
  },
  P: {
    width: 4.9,
    rects: [
      [0, 0, T, H],
      [0, H - T, 4.1, T],
      [0, 2.95, 4.1, 1.15],
      [4.9 - T, 3.55, T, 2.85],
    ],
  },
  Q: {
    width: 5.3,
    rects: [
      [0, 0.65, T, H - 1.3],
      [5.2 - T, 0.65, T, H - 1.3],
      [0.65, H - T, 3.9, T],
      [0.65, 0, 3.9, T],
    ],
    polys: [[[2.7, 2.0], [3.85, 2.0], [5.35, -0.25], [4.15, -0.25]]],
  },
  R: {
    width: 5.1,
    rects: [
      [0, 0, T, H],
      [0, H - T, 4.05, T],
      [0, 3.05, 4.05, 1.12],
      [4.85 - T, 3.6, T, 2.8],
    ],
    polys: [[[2.4, 3.4], [3.75, 3.4], [5.1, 0], [3.75, 0]]],
  },
  S: {
    width: 4.9,
    rects: [
      [0, H - T, 4.9, T],
      [0, 3.5, T, 3.5],
      [0, 2.95, 4.9, 1.15],
      [4.9 - T, 0, T, 3.55],
      [0, 0, 4.9, T],
    ],
  },
  T: {
    width: 4.8,
    rects: [
      [0, H - T, 4.8, T],
      [(4.8 - T) / 2, 0, T, H],
    ],
  },
  U: {
    width: 5.0,
    rects: [
      [0, 0.6, T, H - 0.6],
      [5.0 - T, 0.6, T, H - 0.6],
      [0.6, 0, 3.8, T],
    ],
  },
  V: {
    width: 5.2,
    polys: [
      [[0, H], [1.35, H], [2.6, 1.6], [2.6, 0], [1.9, 0]],
      [[5.2, H], [3.85, H], [2.6, 1.6], [2.6, 0], [3.3, 0]],
    ],
  },
  W: {
    width: 6.4,
    rects: [
      [0, 0, T, H],
      [6.4 - T, 0, T, H],
    ],
    polys: [
      [[0.15, 0], [1.4, 0], [3.2, 4.2], [3.2, 2.2]],
      [[6.25, 0], [5.0, 0], [3.2, 4.2], [3.2, 2.2]],
    ],
  },
  X: {
    width: 5.0,
    polys: [
      [[0, H], [1.4, H], [5.0, 0], [3.6, 0]],
      [[5.0, H], [3.6, H], [0, 0], [1.4, 0]],
    ],
  },
  Y: {
    width: 5.0,
    rects: [[(5.0 - T) / 2, 0, T, 3.6]],
    polys: [
      [[0, H], [1.4, H], [2.95, 3.2], [1.9, 3.2]],
      [[5.0, H], [3.6, H], [2.05, 3.2], [3.1, 3.2]],
    ],
  },
  Z: {
    width: 4.8,
    rects: [
      [0, H - T, 4.8, T],
      [0, 0, 4.8, T],
    ],
    polys: [[[3.4, H - T + 0.1], [4.8, H - T + 0.1], [1.4, T - 0.1], [0, T - 0.1]]],
  },
  '0': {
    width: 4.9,
    rects: [
      [0, 0.55, T, H - 1.1],
      [4.9 - T, 0.55, T, H - 1.1],
      [0.55, H - T, 3.8, T],
      [0.55, 0, 3.8, T],
    ],
    polys: [[[3.55, 5.75], [4.25, 5.0], [1.35, 1.25], [0.65, 2.0]]],
  },
  '1': {
    width: 3.6,
    rects: [
      [1.35, 0, T, H],
      [0, 0, 3.6, 1.1],
      [0.2, H - 1.95, 1.5, 1.1],
    ],
  },
  '2': {
    width: 4.8,
    rects: [
      [0, H - T, 4.8, T],
      [4.8 - T, 3.1, T, 3.9],
      [0, 2.95, 4.8, 1.15],
      [0, 0, T, 3.5],
      [0, 0, 4.8, T],
    ],
  },
  '3': {
    width: 4.8,
    rects: [
      [0, H - T, 4.8, T],
      [0.55, 2.95, 4.25, 1.15],
      [0, 0, 4.8, T],
      [4.8 - T, 0, T, H],
    ],
  },
  '4': {
    width: 4.9,
    rects: [
      [0, 2.75, T, H - 2.75],
      [0, 2.4, 4.9, 1.15],
      [3.35, 0, T, H],
    ],
  },
  '5': {
    width: 4.8,
    rects: [
      [0, H - T, 4.8, T],
      [0, 3.0, T, 4.0],
      [0, 2.95, 4.8, 1.15],
      [4.8 - T, 0, T, 3.5],
      [0, 0, 4.8, T],
    ],
  },
  '6': {
    width: 4.8,
    rects: [
      [0, H - T, 4.8, T],
      [0, 0, T, H],
      [0, 2.95, 4.8, 1.15],
      [4.8 - T, 0, T, 3.5],
      [0, 0, 4.8, T],
    ],
  },
  '7': {
    width: 4.6,
    rects: [[0, H - T, 4.6, T]],
    polys: [[[3.25, H - T + 0.1], [4.6, H - T + 0.1], [2.25, 0], [0.9, 0]]],
  },
  '8': {
    width: 4.9,
    rects: [
      [0, 0, T, H],
      [4.9 - T, 0, T, H],
      [0, H - T, 4.9, T],
      [0, 2.95, 4.9, 1.15],
      [0, 0, 4.9, T],
    ],
  },
  '9': {
    width: 4.8,
    rects: [
      [0, H - T, 4.8, T],
      [0, 3.0, T, 4.0],
      [0, 2.95, 4.8, 1.15],
      [4.8 - T, 0, T, H],
      [0, 0, 4.8, T],
    ],
  },
  _: {
    width: 4.6,
    rects: [[0, 0, 4.6, 1.05]],
  },
  '-': {
    width: 3.8,
    rects: [[0.2, 2.95, 3.4, 1.15]],
  },
  '.': {
    width: 1.7,
    rects: [[0.2, 0, 1.3, 1.3]],
  },
  ':': {
    width: 1.7,
    rects: [
      [0.2, 0.85, 1.3, 1.3],
      [0.2, 4.35, 1.3, 1.3],
    ],
  },
  '/': {
    width: 4.0,
    polys: [[[2.7, H], [4.0, H], [1.3, 0], [0, 0]]],
  },
  '+': {
    width: 4.4,
    rects: [
      [0.2, 2.95, 4.0, 1.15],
      [1.6, 1.5, 1.2, 4.0],
    ],
  },
  '>': {
    width: 4.2,
    polys: [
      [[0.2, 6.2], [1.45, 6.2], [4.0, 3.5], [2.75, 3.5]],
      [[0.2, 0.8], [1.45, 0.8], [4.0, 3.5], [2.75, 3.5]],
    ],
  },
  '<': {
    width: 4.2,
    polys: [
      [[4.0, 6.2], [2.75, 6.2], [0.2, 3.5], [1.45, 3.5]],
      [[4.0, 0.8], [2.75, 0.8], [0.2, 3.5], [1.45, 3.5]],
    ],
  },
  '&': {
    width: 4.8,
    rects: [
      [0.4, 0, 3.2, 1.1],
      [0, 0.6, 1.1, 2.5],
      [0.5, 2.8, 3.1, 1.05],
      [0.5, 3.6, 1.1, 2.6],
      [0.8, 5.9, 2.6, 1.1],
      [2.8, 3.7, 1.1, 2.5],
    ],
    polys: [[[2.3, 3.5], [3.5, 3.5], [4.8, 0], [3.6, 0]]],
  },
  '#': {
    width: 4.8,
    rects: [
      [0.8, 0, 1.0, H],
      [3.0, 0, 1.0, H],
      [0, 1.8, 4.8, 1.0],
      [0, 4.3, 4.8, 1.0],
    ],
  },
  ' ': {
    width: 2.8,
  },
};

function rectToShape([x, y, w, h]: Rect): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(x, y);
  s.lineTo(x + w, y);
  s.lineTo(x + w, y + h);
  s.lineTo(x, y + h);
  s.closePath();
  return s;
}

function polyToShape(poly: Poly): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(poly[0][0], poly[0][1]);
  for (let i = 1; i < poly.length; i++) {
    s.lineTo(poly[i][0], poly[i][1]);
  }
  s.closePath();
  return s;
}

let activeFontStyle: FontStyleId = 'block';

export function setActiveFontStyle(style: FontStyleId) {
  activeFontStyle = style;
}

function getStyledGlyphShapes(def: GlyphDef): THREE.Shape[] {
  const shapes: THREE.Shape[] = [];
  if (activeFontStyle === 'slim') {
    const slimX = (x: number) => x * 0.86 + def.width * 0.07;
    if (def.rects) {
      def.rects.forEach(([x, y, w, h]) => {
        const nw = w < 1.9 ? w * 0.68 : w * 0.86;
        const nh = h < 1.9 ? h * 0.72 : h;
        const nx = w < 1.9 ? slimX(x) + (w * 0.86 - nw) * 0.5 : slimX(x);
        const ny = h < 1.9 ? y + (h - nh) * 0.5 : y;
        shapes.push(rectToShape([nx, ny, nw, nh]));
      });
    }
    if (def.polys) {
      def.polys.forEach((p) => {
        shapes.push(polyToShape(p.map(([px, py]) => [slimX(px), py])));
      });
    }
    return shapes;
  }

  if (activeFontStyle === 'stencil') {
    // Split tall vertical strokes horizontally at mid-height to create crisp industrial stencil cuts
    if (def.rects) {
      def.rects.forEach(([x, y, w, h]) => {
        if (h >= 5.2 && w <= 1.8) {
          const gap = 0.62;
          const mid = 3.5;
          shapes.push(rectToShape([x, y, w, mid - gap / 2 - y]));
          shapes.push(rectToShape([x, mid + gap / 2, w, y + h - (mid + gap / 2)]));
        } else if (w >= 3.2 && h <= 1.6) {
          // Small center break in horizontal top/bottom bars
          const gap = 0.55;
          const cx = x + w / 2;
          shapes.push(rectToShape([x, y, cx - gap / 2 - x, h]));
          shapes.push(rectToShape([cx + gap / 2, y, x + w - (cx + gap / 2), h]));
        } else {
          shapes.push(rectToShape([x, y, w, h]));
        }
      });
    }
    if (def.polys) def.polys.forEach((p) => shapes.push(polyToShape(p)));
    return shapes;
  }

  // Default: bold printable Block style
  if (def.rects) def.rects.forEach((r) => shapes.push(rectToShape(r)));
  if (def.polys) def.polys.forEach((p) => shapes.push(polyToShape(p)));
  return shapes;
}

export interface FlatTextOptions {
  text: string;
  maxWidth: number;
  maxHeight: number;
  depth: number;
  material: THREE.Material;
  bevel?: boolean;
  spacing?: number;
}

/**
 * Builds a flat centered 3D text group facing +Z, scaled to fit cleanly
 * inside maxWidth × maxHeight while maintaining crisp proportions.
 */
export function buildExtrudedTextGroup(opts: FlatTextOptions): THREE.Group {
  const group = new THREE.Group();
  const clean = (opts.text || '').toUpperCase().replace(/[^A-Z0-9_\-./+><&#: ]/g, '').trim();
  if (!clean) return group;

  const spacing = opts.spacing ?? (activeFontStyle === 'slim' ? 1.25 : 1.05);
  let totalWidth = 0;
  for (let i = 0; i < clean.length; i++) {
    const def = GLYPHS[clean[i]] ?? GLYPHS[' '];
    totalWidth += def.width + (i < clean.length - 1 ? spacing : 0);
  }
  if (totalWidth <= 0) return group;

  const scaleByW = opts.maxWidth / totalWidth;
  const scaleByH = opts.maxHeight / H;
  const scale = Math.min(scaleByW, scaleByH);

  const depthUnscaled = Math.max(0.25, opts.depth / scale);
  const bevelEnabled = opts.bevel ?? true;
  const bevelSize = bevelEnabled ? Math.min(0.14, 0.28 / scale) : 0;
  const bevelThickness = bevelEnabled ? Math.min(0.18, depthUnscaled * 0.22) : 0;

  let cursorX = -totalWidth / 2;
  for (let i = 0; i < clean.length; i++) {
    const def = GLYPHS[clean[i]] ?? GLYPHS[' '];
    const shapes = getStyledGlyphShapes(def);

    if (shapes.length > 0) {
      // Extrude each stroke as its own closed watertight mesh so touching strokes
      // never merge into non-manifold edges in strict 3MF/slicer validators.
      shapes.forEach((shape) => {
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: depthUnscaled,
          bevelEnabled,
          bevelThickness,
          bevelSize,
          bevelSegments: 2,
          curveSegments: 1,
        });
        geo.translate(cursorX, -H / 2, 0);
        const mesh = new THREE.Mesh(geo, opts.material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        group.add(mesh);
      });
    }
    cursorX += def.width + spacing;
  }

  group.scale.set(scale, scale, scale);
  return group;
}

export interface CurvedTextOptions {
  text: string;
  radius: number;
  maxArcAngle: number; // radians
  maxHeight: number;
  depth: number;
  material: THREE.Material;
  /** Optional radial pitch in radians (+ tilts top outward for widening walls; - tilts top inward for tapering walls). */
  tiltX?: number;
}

/**
 * Wraps extruded 3D glyphs neatly around a vertical cylindrical outer wall
 * facing outward from the Y axis, centered on +Z.
 */
export function buildCurvedTextGroup(opts: CurvedTextOptions): THREE.Group {
  const group = new THREE.Group();
  const clean = (opts.text || '').toUpperCase().replace(/[^A-Z0-9_\-./+><&#: ]/g, '').trim();
  if (!clean) return group;

  const spacing = activeFontStyle === 'slim' ? 1.25 : 1.05;
  let totalWidth = 0;
  for (let i = 0; i < clean.length; i++) {
    const def = GLYPHS[clean[i]] ?? GLYPHS[' '];
    totalWidth += def.width + (i < clean.length - 1 ? spacing : 0);
  }
  if (totalWidth <= 0) return group;

  const maxArcLength = opts.radius * opts.maxArcAngle;
  const scale = Math.min(maxArcLength / totalWidth, opts.maxHeight / H);
  const actualArc = (totalWidth * scale) / opts.radius;
  const rearEmbed = 1.25; // anchor letters firmly into curved/fluted walls while keeping front relief unchanged
  const extrudeDepth = opts.depth + (rearEmbed - 0.4);

  let cursorX = 0;
  for (let i = 0; i < clean.length; i++) {
    const def = GLYPHS[clean[i]] ?? GLYPHS[' '];
    const centerChar = cursorX + def.width / 2;
    const angle = (centerChar / totalWidth - 0.5) * actualArc;

    const shapes = getStyledGlyphShapes(def);

    if (shapes.length > 0) {
      const holder = new THREE.Group();
      shapes.forEach((shape) => {
        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: extrudeDepth / scale,
          bevelEnabled: true,
          bevelThickness: Math.min(0.14, (extrudeDepth / scale) * 0.2),
          bevelSize: Math.min(0.1, 0.22 / scale),
          bevelSegments: 2,
        });
        geo.translate(-def.width / 2, -H / 2, -rearEmbed / scale);
        geo.scale(scale, scale, scale);

        const mesh = new THREE.Mesh(geo, opts.material);
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.position.z = opts.radius;
        if (opts.tiltX) mesh.rotation.x = opts.tiltX;
        holder.add(mesh);
      });
      holder.rotation.y = angle;
      group.add(holder);
    }
    cursorX += def.width + spacing;
  }

  return group;
}
