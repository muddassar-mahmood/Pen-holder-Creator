import * as THREE from 'three';
import { buildExtrudedTextGroup } from './textBuilder';

export interface BuildMaterials {
  bodyMat: THREE.MeshStandardMaterial;
  accentMat: THREE.MeshStandardMaterial;
  darkRecessMat: THREE.MeshStandardMaterial;
  textMat: THREE.MeshStandardMaterial;
  materials: THREE.Material[];
}

export function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
  const s = new THREE.Shape();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw * 0.45, hh * 0.45);
  s.moveTo(-hw + rad, -hh);
  s.lineTo(hw - rad, -hh);
  s.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  s.lineTo(hw, hh - rad);
  s.quadraticCurveTo(hw, hh, hw - rad, hh);
  s.lineTo(-hw + rad, hh);
  s.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  s.lineTo(-hw, -hh + rad);
  s.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return s;
}

export function roundedRectPath(w: number, h: number, r: number): THREE.Path {
  const p = new THREE.Path();
  const hw = w / 2;
  const hh = h / 2;
  const rad = Math.min(r, hw * 0.45, hh * 0.45);
  p.moveTo(-hw + rad, -hh);
  p.lineTo(hw - rad, -hh);
  p.quadraticCurveTo(hw, -hh, hw, -hh + rad);
  p.lineTo(hw, hh - rad);
  p.quadraticCurveTo(hw, hh, hw - rad, hh);
  p.lineTo(-hw + rad, hh);
  p.quadraticCurveTo(-hw, hh, -hw, hh - rad);
  p.lineTo(-hw, -hh + rad);
  p.quadraticCurveTo(-hw, -hh, -hw + rad, -hh);
  return p;
}

export function makeHollowExtrude(
  outer: THREE.Shape,
  inner: THREE.Path,
  height: number,
  bevelSize = 0.8
): THREE.ExtrudeGeometry {
  outer.holes.push(inner);
  const geo = new THREE.ExtrudeGeometry(outer, {
    depth: Math.max(1, height - bevelSize * 2),
    bevelEnabled: bevelSize > 0,
    bevelThickness: bevelSize,
    bevelSize: bevelSize * 0.8,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevelSize, 0);
  return geo;
}

export function makeHollowCylinder(
  outerR: number,
  innerR: number,
  height: number,
  bevelSize = 0.7
): THREE.Mesh {
  const outer = new THREE.Shape();
  outer.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const inner = new THREE.Path();
  inner.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  const geo = makeHollowExtrude(outer, inner, height, bevelSize);
  const mesh = new THREE.Mesh(geo);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function addShadows(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

export function makeSolidBox(
  w: number,
  h: number,
  d: number,
  mat: THREE.Material,
  x = 0,
  y = 0,
  z = 0
): THREE.Mesh {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function makeRoundedSlab(
  w: number,
  d: number,
  h: number,
  r: number,
  mat: THREE.Material,
  bevel = 0.8
): THREE.Mesh {
  const shape = roundedRectShape(w, d, r);
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: Math.max(0.5, h - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.8,
    bevelSegments: 2,
    curveSegments: 16,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

export function makePenProp(
  barrelHex: string,
  clipHex: string,
  length = 128,
  radius = 4.3,
  isStylus = false
): THREE.Group {
  const pen = new THREE.Group();
  const barrelMat = new THREE.MeshStandardMaterial({
    color: barrelHex,
    roughness: isStylus ? 0.28 : 0.45,
    metalness: isStylus ? 0.72 : 0.15,
  });
  const clipMat = new THREE.MeshStandardMaterial({
    color: clipHex,
    roughness: 0.26,
    metalness: 0.85,
  });

  const body = new THREE.Mesh(
    new THREE.CylinderGeometry(radius, radius * 0.94, length * 0.74, 18),
    barrelMat
  );
  body.position.y = length * 0.37;
  pen.add(body);

  const grip = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.04, radius * 0.98, length * 0.18, 18),
    clipMat
  );
  grip.position.y = length * 0.69;
  pen.add(grip);

  const cap = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 1.06, radius * 1.04, length * 0.24, 18),
    barrelMat
  );
  cap.position.y = length * 0.86;
  pen.add(cap);

  const finial = new THREE.Mesh(
    new THREE.CylinderGeometry(radius * 0.5, radius * 0.78, 4.5, 14),
    clipMat
  );
  finial.position.y = length * 0.99;
  pen.add(finial);

  if (!isStylus) {
    const clip = new THREE.Mesh(new THREE.BoxGeometry(1.6, length * 0.22, 3.2), clipMat);
    clip.position.set(radius + 1.4, length * 0.84, 0);
    pen.add(clip);
  }

  addShadows(pen, true, true);
  return pen;
}

export function makeRulerProp(): THREE.Group {
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({
    color: '#A9B2BC',
    roughness: 0.28,
    metalness: 0.86,
  });
  const ruler = new THREE.Mesh(new THREE.BoxGeometry(22, 132, 1.4), mat);
  ruler.position.y = 66;
  group.add(ruler);
  addShadows(group, true, true);
  return group;
}

/** Creates a cylinder strut connecting two 3D points (great for lattices/networks). */
export function makeStrut(
  a: THREE.Vector3,
  b: THREE.Vector3,
  radius: number,
  mat: THREE.Material,
  radialSegments = 8
): THREE.Mesh {
  const dir = new THREE.Vector3().subVectors(b, a);
  const len = dir.length();
  const geo = new THREE.CylinderGeometry(radius, radius, len, radialSegments);
  const mesh = new THREE.Mesh(geo, mat);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

export function makeNameplate(
  opts: {
    text: string;
    maxWidth: number;
    maxHeight: number;
    depth: number;
    labelStyle: 'raised' | 'framed';
    textMat: THREE.Material;
    frameMat: THREE.Material;
    backingMat: THREE.Material;
    x: number;
    y: number;
    z: number;
    rotY?: number;
    rotX?: number;
  },
  bodyGroup: THREE.Group,
  textGroup: THREE.Group
) {
  if (!opts.text || !opts.text.trim()) return;
  const anchor = new THREE.Group();
  anchor.position.set(opts.x, opts.y, opts.z);
  if (opts.rotY) anchor.rotation.y = opts.rotY;
  if (opts.rotX) anchor.rotation.x = opts.rotX;

  if (opts.labelStyle === 'framed') {
    const fw = opts.maxWidth + 8;
    const fh = opts.maxHeight + 6;
    const plate = new THREE.Mesh(new THREE.BoxGeometry(fw, fh, 3.0), opts.backingMat);
    plate.position.z = -0.1;
    plate.castShadow = true;
    plate.receiveShadow = true;
    anchor.add(plate);

    const bt = 1.6;
    const bd = Math.max(2.2, opts.depth * 0.9);
    anchor.add(makeSolidBox(fw, bt, bd + 1.4, opts.frameMat, 0, fh / 2 - bt / 2, (bd - 1.4) / 2));
    anchor.add(makeSolidBox(fw, bt, bd + 1.4, opts.frameMat, 0, -fh / 2 + bt / 2, (bd - 1.4) / 2));
    anchor.add(makeSolidBox(bt, fh - bt * 2, bd + 1.4, opts.frameMat, -fw / 2 + bt / 2, 0, (bd - 1.4) / 2));
    anchor.add(makeSolidBox(bt, fh - bt * 2, bd + 1.4, opts.frameMat, fw / 2 - bt / 2, 0, (bd - 1.4) / 2));
  }

  bodyGroup.add(anchor);

  const textHolder = new THREE.Group();
  textHolder.position.set(opts.x, opts.y, opts.z);
  if (opts.rotY) textHolder.rotation.y = opts.rotY;
  if (opts.rotX) textHolder.rotation.x = opts.rotX;

  const isFramed = opts.labelStyle === 'framed';
  const textMeshGroup = buildExtrudedTextGroup({
    text: opts.text,
    maxWidth: opts.maxWidth,
    maxHeight: opts.maxHeight,
    depth: isFramed ? opts.depth : opts.depth + 0.9,
    material: opts.textMat,
    bevel: true,
  });
  textMeshGroup.position.z = isFramed ? 1.0 : -1.25;
  textHolder.add(textMeshGroup);
  textGroup.add(textHolder);
}
