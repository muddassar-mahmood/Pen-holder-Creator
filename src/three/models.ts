import * as THREE from 'three';
import { PenHolderConfig, FINISH_OPTIONS } from '../types';
import { buildCurvedTextGroup, buildExtrudedTextGroup } from './textBuilder';

export interface BuiltHolderResult {
  /** Root container seated at y = 0, scaled by config.scale */
  root: THREE.Group;
  /** Printable body + accent details (exported in STL) */
  bodyGroup: THREE.Group;
  /** Printable custom name geometry (exported in combined or separate STL) */
  textGroup: THREE.Group;
  /** Non-printable desk props (pens, ruler, sticky notes, SD card) */
  propsGroup: THREE.Group;
  /** Materials owned by this build (for clean disposal) */
  materials: THREE.Material[];
}

function roundedRectShape(w: number, h: number, r: number): THREE.Shape {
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

function roundedRectPath(w: number, h: number, r: number): THREE.Path {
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

/** Creates an extruded hollow vertical tube aligned along +Y from y=0 to y=height. */
function makeHollowExtrude(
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

function addShadows(obj: THREE.Object3D, cast = true, receive = true) {
  obj.traverse((child) => {
    if ((child as THREE.Mesh).isMesh) {
      child.castShadow = cast;
      child.receiveShadow = receive;
    }
  });
}

function makeSolidBox(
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

function makeRoundedSlab(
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

/** Realistic drafting pen prop (excluded from STL export). */
function makePenProp(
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

  const body = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.94, length * 0.74, 18), barrelMat);
  body.position.y = length * 0.37;
  pen.add(body);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.04, radius * 0.98, length * 0.18, 18), clipMat);
  grip.position.y = length * 0.69;
  pen.add(grip);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(radius * 1.06, radius * 1.04, length * 0.24, 18), barrelMat);
  cap.position.y = length * 0.86;
  pen.add(cap);

  const finial = new THREE.Mesh(new THREE.CylinderGeometry(radius * 0.5, radius * 0.78, 4.5, 14), clipMat);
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

function makeRulerProp(): THREE.Group {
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

function makeNameplate(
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
  const anchor = new THREE.Group();
  anchor.position.set(opts.x, opts.y, opts.z);
  if (opts.rotY) anchor.rotation.y = opts.rotY;
  if (opts.rotX) anchor.rotation.x = opts.rotX;

  if (opts.labelStyle === 'framed') {
    const fw = opts.maxWidth + 8;
    const fh = opts.maxHeight + 6;
    const plate = new THREE.Mesh(
      new THREE.BoxGeometry(fw, fh, 1.4),
      opts.backingMat
    );
    plate.position.z = 0.7;
    plate.castShadow = true;
    plate.receiveShadow = true;
    anchor.add(plate);

    // Subtle 4-edge frame bezel around plate
    const bt = 1.6;
    const bd = Math.max(2.2, opts.depth * 0.9);
    anchor.add(makeSolidBox(fw, bt, bd, opts.frameMat, 0, fh / 2 - bt / 2, bd / 2));
    anchor.add(makeSolidBox(fw, bt, bd, opts.frameMat, 0, -fh / 2 + bt / 2, bd / 2));
    anchor.add(makeSolidBox(bt, fh - bt * 2, bd, opts.frameMat, -fw / 2 + bt / 2, 0, bd / 2));
    anchor.add(makeSolidBox(bt, fh - bt * 2, bd, opts.frameMat, fw / 2 - bt / 2, 0, bd / 2));
  }

  bodyGroup.add(anchor);

  const textHolder = new THREE.Group();
  textHolder.position.set(opts.x, opts.y, opts.z);
  if (opts.rotY) textHolder.rotation.y = opts.rotY;
  if (opts.rotX) textHolder.rotation.x = opts.rotX;

  const textMeshGroup = buildExtrudedTextGroup({
    text: opts.text,
    maxWidth: opts.maxWidth,
    maxHeight: opts.maxHeight,
    depth: opts.depth,
    material: opts.textMat,
    bevel: true,
  });
  textMeshGroup.position.z = opts.labelStyle === 'framed' ? 1.1 : -0.35;
  textHolder.add(textMeshGroup);
  textGroup.add(textHolder);
}

/**
 * Builds the requested 3D pen holder profile with real millimeter geometry.
 */
export function buildPenHolderModel(
  config: PenHolderConfig,
  layerBump: THREE.Texture | null
): BuiltHolderResult {
  const root = new THREE.Group();
  const bodyGroup = new THREE.Group();
  const textGroup = new THREE.Group();
  const propsGroup = new THREE.Group();

  const finishSpec = FINISH_OPTIONS.find((f) => f.id === config.finish) ?? FINISH_OPTIONS[0];
  const bumpScale = config.showLayerLines ? 0.34 : 0.0;

  const bodyMat = new THREE.MeshStandardMaterial({
    color: config.bodyColor,
    roughness: finishSpec.roughness,
    metalness: finishSpec.metalness,
    bumpMap: layerBump ?? undefined,
    bumpScale,
  });

  const accentMat = new THREE.MeshStandardMaterial({
    color: config.accentColor,
    roughness: Math.max(0.22, finishSpec.roughness - 0.16),
    metalness: Math.min(0.92, finishSpec.metalness + 0.18),
    bumpMap: layerBump ?? undefined,
    bumpScale: bumpScale * 0.55,
  });

  const darkRecessMat = new THREE.MeshStandardMaterial({
    color: '#0D0F12',
    roughness: 0.9,
    metalness: 0.08,
  });

  const textMat = new THREE.MeshStandardMaterial({
    color: config.textColor,
    roughness: Math.max(0.26, finishSpec.roughness - 0.18),
    metalness: Math.min(0.85, finishSpec.metalness + 0.12),
  });

  const materials: THREE.Material[] = [bodyMat, accentMat, darkRecessMat, textMat];
  const displayName = config.customName.trim() || 'DEVELOPER';
  const tDepth = config.textDepth;
  const tScale = config.textScale;

  // =========================================================================
  // 1. MINI SERVER RACK
  // =========================================================================
  if (config.profile === 'server-rack') {
    const W = 76;
    const D = 76;
    const H = 112;

    // Base floor slab
    bodyGroup.add(makeRoundedSlab(W, D, 6, 4, bodyMat, 0.8));

    // Hollow outer shell
    const shell = new THREE.Mesh(
      makeHollowExtrude(roundedRectShape(W, D, 4), roundedRectPath(W - 10, D - 10, 2.5), H - 5, 0.8),
      bodyMat
    );
    shell.position.y = 5;
    shell.castShadow = true;
    shell.receiveShadow = true;
    bodyGroup.add(shell);

    // Internal 3×2 pen divider grid
    for (const dx of [-11, 11]) {
      bodyGroup.add(makeSolidBox(2.2, H - 14, D - 11, accentMat, dx, (H - 14) / 2 + 5, 0));
    }
    bodyGroup.add(makeSolidBox(W - 11, H - 14, 2.2, accentMat, 0, (H - 14) / 2 + 5, 0));

    // Side rack-ear vertical rails
    for (const side of [-1, 1]) {
      bodyGroup.add(makeSolidBox(5.5, H - 2, 4.2, accentMat, side * (W / 2 - 2.2), H / 2, D / 2 + 0.6));
    }

    // 4 stacked server blade modules with horizontal louvered vents
    for (let b = 0; b < 4; b++) {
      const by = 46 + b * 16;
      // Blade face frame
      bodyGroup.add(makeSolidBox(W - 14, 13.5, 2.4, accentMat, 0, by, D / 2 + 0.8));
      // Vent recess strips
      for (let v = -1; v <= 1; v++) {
        bodyGroup.add(makeSolidBox(22, 1.9, 1.4, darkRecessMat, -13, by + v * 3.5, D / 2 + 1.6));
        bodyGroup.add(makeSolidBox(22, 1.9, 1.4, darkRecessMat, 13, by + v * 3.5, D / 2 + 1.6));
      }
      // Small server handle latch
      bodyGroup.add(makeSolidBox(3.5, 9.5, 1.8, bodyMat, 0, by, D / 2 + 1.8));
    }

    // Instanced rack screw bosses
    const screwGeo = new THREE.CylinderGeometry(1.7, 1.7, 2.2, 6);
    screwGeo.rotateX(Math.PI / 2);
    const screwPositions: [number, number][] = [];
    for (const sy of [12, 27, 46, 62, 78, 94, 105]) {
      screwPositions.push([-(W / 2 - 2.6), sy], [W / 2 - 2.6, sy]);
    }
    const screws = new THREE.InstancedMesh(screwGeo, bodyMat, screwPositions.length);
    const dummy = new THREE.Object3D();
    screwPositions.forEach(([sx, sy], i) => {
      dummy.position.set(sx, sy, D / 2 + 2.8);
      dummy.updateMatrix();
      screws.setMatrixAt(i, dummy.matrix);
    });
    screws.instanceMatrix.needsUpdate = true;
    screws.computeBoundingSphere();
    screws.castShadow = true;
    bodyGroup.add(screws);

    // Recessed SD + USB bay along bottom edge
    bodyGroup.add(makeSolidBox(W - 14, 14, 2.2, accentMat, 0, 10.5, D / 2 + 0.8));
    bodyGroup.add(makeSolidBox(25, 3.8, 1.8, darkRecessMat, -13, 10.5, D / 2 + 1.5)); // SD slot
    bodyGroup.add(makeSolidBox(14, 6.2, 1.8, darkRecessMat, 14, 10.5, D / 2 + 1.5)); // USB slot

    // Solid nameplate bezel band across lower front wall
    bodyGroup.add(makeSolidBox(W - 10, 18, 2.6, bodyMat, 0, 27.5, D / 2 + 0.9));

    makeNameplate(
      {
        text: displayName,
        maxWidth: 56 * tScale,
        maxHeight: 11 * tScale,
        depth: tDepth,
        labelStyle: config.labelStyle,
        textMat,
        frameMat: accentMat,
        backingMat: darkRecessMat,
        x: 0,
        y: 27.5,
        z: D / 2 + 2.2,
      },
      bodyGroup,
      textGroup
    );

    // Desk props
    const p1 = makePenProp('#1E2228', '#B8C0CC', 132);
    p1.position.set(-20, 8, -16);
    p1.rotation.set(-0.08, 0.2, 0.1);
    const p2 = makePenProp('#23262B', '#D4A84F', 124);
    p2.position.set(1, 8, -18);
    p2.rotation.set(-0.05, 0, -0.06);
    const p3 = makePenProp('#C0C6CE', '#555E6B', 138, 4.0, true);
    p3.position.set(21, 8, 14);
    p3.rotation.set(0.06, -0.3, -0.14);
    propsGroup.add(p1, p2, p3);
  }

  // =========================================================================
  // 2. RETRO CRT TERMINAL
  // =========================================================================
  else if (config.profile === 'retro-pc') {
    const W = 78;
    const D = 78;
    const H = 104;

    // Lower chassis plinth
    bodyGroup.add(makeRoundedSlab(W, D, 24, 5, bodyMat, 1.0));

    // Rear tall hollow pen chimney body
    const rearShell = new THREE.Mesh(
      makeHollowExtrude(roundedRectShape(W, D, 5), roundedRectPath(W - 14, D - 24, 4), H - 22, 1.0),
      bodyMat
    );
    rearShell.position.set(0, 22, 0);
    rearShell.castShadow = true;
    rearShell.receiveShadow = true;
    bodyGroup.add(rearShell);

    // Front CRT upper face overhang block closing the front upper panel cleanly
    const frontFace = makeRoundedSlab(W, 18, 78, 4, bodyMat, 1.2);
    frontFace.position.set(0, 24, D / 2 - 9);
    bodyGroup.add(frontFace);

    // Side seam groove detail
    for (const side of [-1, 1]) {
      bodyGroup.add(makeSolidBox(1.8, 74, 2.2, darkRecessMat, side * (W / 2 - 0.1), 62, D / 2 - 19));
    }

    // Recessed CRT bezel surround
    bodyGroup.add(makeSolidBox(62, 50, 3.0, accentMat, 0, 71, D / 2 + 0.5));
    // Deep matte screen glass
    bodyGroup.add(makeSolidBox(52, 40, 2.2, darkRecessMat, 0, 71, D / 2 + 1.4));

    // Raised terminal prompt ">_" glyph inside CRT face
    const promptMesh = buildExtrudedTextGroup({
      text: '>_',
      maxWidth: 19,
      maxHeight: 11,
      depth: 1.8,
      material: accentMat,
      bevel: false,
    });
    promptMesh.position.set(-12, 80, D / 2 + 2.4);
    bodyGroup.add(promptMesh);

    // Power LED indicator boss + dual floppy/SD drive slots
    const ledGeo = new THREE.CylinderGeometry(2.1, 2.1, 2.2, 16);
    ledGeo.rotateX(Math.PI / 2);
    const led = new THREE.Mesh(ledGeo, accentMat);
    led.position.set(-24, 34, D / 2 + 1.0);
    bodyGroup.add(led);

    // Dual SD card "floppy" slots
    bodyGroup.add(makeSolidBox(19, 4.0, 2.5, darkRecessMat, -2, 34, D / 2 + 0.9));
    bodyGroup.add(makeSolidBox(19, 4.0, 2.5, darkRecessMat, 20, 34, D / 2 + 0.9));

    // Subtle protruding chin bezel band carrying custom name
    bodyGroup.add(makeSolidBox(W - 4, 21, 3.2, bodyMat, 0, 11.5, D / 2 + 1.0));

    makeNameplate(
      {
        text: displayName,
        maxWidth: 62 * tScale,
        maxHeight: 12 * tScale,
        depth: tDepth,
        labelStyle: config.labelStyle,
        textMat,
        frameMat: accentMat,
        backingMat: darkRecessMat,
        x: 0,
        y: 11.5,
        z: D / 2 + 2.6,
      },
      bodyGroup,
      textGroup
    );

    // Desk props (pens in rear chimney + subtle SD cards in slots)
    const p1 = makePenProp('#22262C', '#D9483B', 128);
    p1.position.set(-16, 28, -10);
    p1.rotation.set(-0.08, 0.2, 0.14);
    const p2 = makePenProp('#DDD5C2', '#3A3E45', 126);
    p2.position.set(2, 28, -12);
    p2.rotation.set(-0.05, 0, -0.04);
    const p3 = makePenProp('#1E2025', '#8C96A5', 122);
    p3.position.set(17, 28, -6);
    p3.rotation.set(0.06, -0.2, -0.1);
    propsGroup.add(p1, p2, p3);

    // Tiny SD card mockups sticking out of the floppy slots
    const sdMat1 = new THREE.MeshStandardMaterial({ color: '#2B5B84', roughness: 0.45 });
    const sdMat2 = new THREE.MeshStandardMaterial({ color: '#D96B27', roughness: 0.45 });
    propsGroup.add(makeSolidBox(16, 1.8, 12, sdMat1, -2, 34, D / 2 + 5.5));
    propsGroup.add(makeSolidBox(16, 1.8, 12, sdMat2, 20, 34, D / 2 + 5.5));
  }

  // =========================================================================
  // 3. OPEN LAPTOP CYBERDECK
  // =========================================================================
  else if (config.profile === 'laptop-deck') {
    const W = 128;
    const baseD = 108;

    // Main keyboard deck lower slab
    bodyGroup.add(makeRoundedSlab(W, baseD, 15, 4, bodyMat, 1.0));

    // Upright rear screen pen-holder housing (hollow multi-slot)
    const screenH = 92;
    const screenD = 30;
    const screenZ = -baseD / 2 + screenD / 2;

    const screenOuter = new THREE.Mesh(
      makeHollowExtrude(roundedRectShape(W, screenD, 3.5), roundedRectPath(W - 10, screenD - 9, 2), screenH - 12, 0.9),
      bodyMat
    );
    screenOuter.position.set(0, 12, screenZ);
    screenOuter.castShadow = true;
    screenOuter.receiveShadow = true;
    bodyGroup.add(screenOuter);

    // Tall back lid plate rising slightly higher for laptop silhouette
    bodyGroup.add(makeSolidBox(W - 2, 102, 5.5, bodyMat, 0, 51, -baseD / 2 + 2.8));

    // Internal slot dividers inside screen housing
    for (const dx of [-36, -12, 12, 36]) {
      bodyGroup.add(makeSolidBox(2.2, screenH - 22, screenD - 10, accentMat, dx, (screenH - 22) / 2 + 12, screenZ));
    }

    // Recessed keyboard bed area
    bodyGroup.add(makeSolidBox(W - 16, 2.2, 42, darkRecessMat, 0, 14.5, 4));

    // Instanced sculpted miniature keycaps (4 rows × 11 cols)
    const keyGeo = new THREE.BoxGeometry(8.2, 3.2, 7.6);
    const rows = 4;
    const cols = 11;
    const keys = new THREE.InstancedMesh(keyGeo, accentMat, rows * cols);
    const dummy = new THREE.Object3D();
    let idx = 0;
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const kx = (c - (cols - 1) / 2) * 9.5;
        const kz = -10.5 + r * 9.2;
        dummy.position.set(kx, 16.4, kz);
        dummy.updateMatrix();
        keys.setMatrixAt(idx++, dummy.matrix);
      }
    }
    keys.instanceMatrix.needsUpdate = true;
    keys.computeBoundingSphere();
    keys.castShadow = true;
    keys.receiveShadow = true;
    bodyGroup.add(keys);

    // Front recessed catch-all tray walls
    const trayZ = baseD / 2 - 14;
    bodyGroup.add(makeSolidBox(W - 16, 4.5, 2.5, accentMat, 0, 16.5, trayZ - 11)); // back lip
    bodyGroup.add(makeSolidBox(W - 16, 6.5, 4.0, bodyMat, 0, 17.5, baseD / 2 - 2.0)); // front lip
    bodyGroup.add(makeSolidBox(6, 5.5, 24, bodyMat, -W / 2 + 3, 17.0, trayZ)); // left rim
    bodyGroup.add(makeSolidBox(6, 5.5, 24, bodyMat, W / 2 - 3, 17.0, trayZ)); // right rim

    // Front lower lip nameplate
    makeNameplate(
      {
        text: displayName,
        maxWidth: 86 * tScale,
        maxHeight: 11.5 * tScale,
        depth: tDepth,
        labelStyle: config.labelStyle,
        textMat,
        frameMat: accentMat,
        backingMat: darkRecessMat,
        x: 0,
        y: 10.5,
        z: baseD / 2 + 0.1,
      },
      bodyGroup,
      textGroup
    );

    // Desk props in rear slots + ruler + USB key in tray
    const p1 = makePenProp('#DDD5C2', '#3A3E45', 118);
    p1.position.set(-48, 16, screenZ + 2);
    p1.rotation.z = -0.05;
    const p2 = makePenProp('#23272D', '#98A2B3', 124);
    p2.position.set(-24, 16, screenZ);
    const p3 = makePenProp('#355B7E', '#C0C6CE', 116);
    p3.position.set(24, 16, screenZ);
    p3.rotation.z = 0.05;
    const ruler = makeRulerProp();
    ruler.position.set(0, 16, screenZ - 5);
    ruler.rotation.y = 0.04;
    propsGroup.add(p1, p2, p3, ruler);

    // Small USB drive mockup in front tray
    const usbMat = new THREE.MeshStandardMaterial({ color: '#1A1E24', roughness: 0.4, metalness: 0.35 });
    const usb = makeSolidBox(22, 6, 10, usbMat, -26, 18, trayZ);
    usb.rotation.y = 0.25;
    propsGroup.add(usb);
  }

  // =========================================================================
  // 4. CPU HEATSINK / GPU SHROUD
  // =========================================================================
  else if (config.profile === 'gpu-heatsink') {
    const W = 78;
    const D = 78;
    const H = 108;

    // Base slab
    bodyGroup.add(makeRoundedSlab(W, D, 7, 3, bodyMat, 0.8));

    // Inner hollow structural core
    const core = new THREE.Mesh(
      makeHollowExtrude(roundedRectShape(64, 64, 3), roundedRectPath(52, 52, 2.5), H - 5, 0.6),
      darkRecessMat
    );
    core.position.y = 5;
    core.castShadow = true;
    core.receiveShadow = true;
    bodyGroup.add(core);

    // Instanced stacked horizontal cooling fins wrapping all sides
    const finCount = 20;
    const finGeo = new THREE.BoxGeometry(W - 8, 1.4, D - 8);
    const fins = new THREE.InstancedMesh(finGeo, accentMat, finCount);
    const dummy = new THREE.Object3D();
    for (let i = 0; i < finCount; i++) {
      dummy.position.set(0, 34 + i * 3.55, 0);
      dummy.updateMatrix();
      fins.setMatrixAt(i, dummy.matrix);
    }
    fins.instanceMatrix.needsUpdate = true;
    fins.computeBoundingSphere();
    fins.castShadow = true;
    fins.receiveShadow = true;
    bodyGroup.add(fins);

    // 4 bolted chamfered industrial corner pillars
    const pillarGeo = new THREE.BoxGeometry(15, H - 1, 15);
    const corners: [number, number][] = [
      [-W / 2 + 7.5, -D / 2 + 7.5],
      [W / 2 - 7.5, -D / 2 + 7.5],
      [-W / 2 + 7.5, D / 2 - 7.5],
      [W / 2 - 7.5, D / 2 - 7.5],
    ];
    for (const [cx, cz] of corners) {
      const pillar = new THREE.Mesh(pillarGeo, bodyMat);
      pillar.position.set(cx, H / 2, cz);
      pillar.castShadow = true;
      pillar.receiveShadow = true;
      bodyGroup.add(pillar);
    }

    // Top bolted rim collar framing the pen opening
    const topRim = new THREE.Mesh(
      makeHollowExtrude(roundedRectShape(W, D, 3), roundedRectPath(52, 52, 2.5), 7, 0.7),
      bodyMat
    );
    topRim.position.y = H - 7;
    topRim.castShadow = true;
    topRim.receiveShadow = true;
    bodyGroup.add(topRim);

    // Lower solid GPU shroud faceplate band
    bodyGroup.add(makeSolidBox(W, 29, 9, bodyMat, 0, 15.5, D / 2 - 4.0));

    // Socket-head hex bolt bosses on front shroud + upper pillars
    const boltGeo = new THREE.CylinderGeometry(2.4, 2.4, 2.5, 6);
    boltGeo.rotateX(Math.PI / 2);
    const boltCoords: [number, number][] = [
      [-W / 2 + 7.5, 10],
      [W / 2 - 7.5, 10],
      [-W / 2 + 7.5, 25],
      [W / 2 - 7.5, 25],
      [-W / 2 + 7.5, H - 10],
      [W / 2 - 7.5, H - 10],
    ];
    const bolts = new THREE.InstancedMesh(boltGeo, accentMat, boltCoords.length);
    boltCoords.forEach(([bx, by], i) => {
      dummy.position.set(bx, by, D / 2 + 0.8);
      dummy.updateMatrix();
      bolts.setMatrixAt(i, dummy.matrix);
    });
    bolts.instanceMatrix.needsUpdate = true;
    bolts.computeBoundingSphere();
    bolts.castShadow = true;
    bodyGroup.add(bolts);

    makeNameplate(
      {
        text: displayName,
        maxWidth: 50 * tScale,
        maxHeight: 11.5 * tScale,
        depth: tDepth,
        labelStyle: config.labelStyle,
        textMat,
        frameMat: accentMat,
        backingMat: darkRecessMat,
        x: 0,
        y: 16.5,
        z: D / 2 + 0.6,
      },
      bodyGroup,
      textGroup
    );

    const p1 = makePenProp('#1E2228', '#C0C6CE', 132);
    p1.position.set(-14, 9, -8);
    p1.rotation.set(-0.08, 0.2, 0.14);
    const p2 = makePenProp('#A8B1BC', '#454C56', 136, 4.0, true);
    p2.position.set(14, 9, 4);
    p2.rotation.set(0.06, -0.3, -0.15);
    propsGroup.add(p1, p2);
  }

  // =========================================================================
  // 5. DESKTOP PRINTER
  // =========================================================================
  else if (config.profile === 'printer') {
    const W = 104;
    const D = 92;

    // Lower chassis + extended front output tray base
    bodyGroup.add(makeRoundedSlab(W, D, 24, 5, bodyMat, 1.0));

    // Recessed pocket on top of front output tray (for sticky notes / SD cards)
    bodyGroup.add(makeSolidBox(W - 18, 2.5, 24, darkRecessMat, 0, 23.6, D / 2 - 16));

    // Main upper printer body resting behind the front tray
    const bodyShell = new THREE.Mesh(
      makeHollowExtrude(roundedRectShape(W, 60, 5), roundedRectPath(W - 22, 34, 3), 56, 1.2),
      bodyMat
    );
    bodyShell.position.set(0, 22, -16);
    bodyShell.castShadow = true;
    bodyShell.receiveShadow = true;
    bodyGroup.add(bodyShell);

    // Solid angled front output chute wall
    bodyGroup.add(makeSolidBox(W - 4, 24, 8, bodyMat, 0, 52, 11));
    // Dark recessed output slot cavity right above tray
    bodyGroup.add(makeSolidBox(W - 22, 18, 5, darkRecessMat, 0, 34, 13.5));

    // Angled rear paper-feed hopper backplate
    const backFlange = makeSolidBox(W - 18, 42, 4.5, accentMat, 0, 88, -37);
    backFlange.rotation.x = -0.16;
    bodyGroup.add(backFlange);

    // Top control bezel strip + recessed LCD + buttons
    bodyGroup.add(makeSolidBox(W - 14, 4, 15, accentMat, 0, 78.2, 6.5));
    bodyGroup.add(makeSolidBox(22, 2.5, 9, darkRecessMat, -2, 79.4, 6.5)); // LCD screen
    bodyGroup.add(makeSolidBox(7, 2.8, 7, bodyMat, -24, 79.8, 6.5)); // Power button
    bodyGroup.add(makeSolidBox(7, 2.8, 7, bodyMat, -35, 79.8, 6.5)); // Reset button
    for (let i = 0; i < 3; i++) {
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 2.4, 12), textMat);
      dot.position.set(16 + i * 6, 79.6, 6.5);
      bodyGroup.add(dot);
    }

    // Side ventilation ribs + right-side paper roller knob
    for (const side of [-1, 1]) {
      for (let v = 0; v < 5; v++) {
        bodyGroup.add(makeSolidBox(1.8, 2.0, 20, darkRecessMat, side * (W / 2 - 0.1), 44 + v * 5, -16));
      }
    }
    const knob = new THREE.Mesh(new THREE.CylinderGeometry(10, 10, 9, 24), accentMat);
    knob.rotation.z = Math.PI / 2;
    knob.position.set(W / 2 + 4.5, 34, -22);
    knob.castShadow = true;
    bodyGroup.add(knob);

    // Lower front wall of the output tray carries the custom name
    makeNameplate(
      {
        text: displayName,
        maxWidth: 74 * tScale,
        maxHeight: 13 * tScale,
        depth: tDepth,
        labelStyle: config.labelStyle,
        textMat,
        frameMat: accentMat,
        backingMat: darkRecessMat,
        x: 0,
        y: 12.2,
        z: D / 2 + 0.1,
      },
      bodyGroup,
      textGroup
    );

    // Desk props: pens + steel ruler in rear hopper + sticky note pad on front tray
    const p1 = makePenProp('#22262C', '#C0C6CE', 128);
    p1.position.set(-30, 24, -18);
    p1.rotation.x = -0.14;
    const p2 = makePenProp('#DDD5C2', '#3A3E45', 122);
    p2.position.set(-10, 24, -18);
    p2.rotation.x = -0.14;
    const p3 = makePenProp('#2B313A', '#10B981', 124);
    p3.position.set(28, 24, -17);
    p3.rotation.x = -0.14;
    const ruler = makeRulerProp();
    ruler.position.set(12, 24, -26);
    ruler.rotation.x = -0.16;
    propsGroup.add(p1, p2, p3, ruler);

    // Sticky note pad + SD card in front output tray
    const noteMat = new THREE.MeshStandardMaterial({ color: '#EAE2C6', roughness: 0.85 });
    const sdMat = new THREE.MeshStandardMaterial({ color: '#1E2228', roughness: 0.45 });
    propsGroup.add(makeSolidBox(28, 4.5, 22, noteMat, -18, 27, D / 2 - 16));
    propsGroup.add(makeSolidBox(18, 2.2, 21, sdMat, 22, 26, D / 2 - 16));
  }

  // =========================================================================
  // 6. STUDIO HEADPHONES
  // =========================================================================
  else if (config.profile === 'headphones') {
    const baseW = 128;
    const baseD = 56;
    const baseH = 22;

    // Rounded stadium plinth base
    bodyGroup.add(makeRoundedSlab(baseW, baseD, baseH, 22, bodyMat, 1.2));

    // Left & Right hollow cylindrical earcup towers
    const cupOuterR = 23;
    const cupInnerR = 18;
    const cupH = 60;
    const cupShape = new THREE.Shape();
    cupShape.absarc(0, 0, cupOuterR, 0, Math.PI * 2, false);
    const cupHole = new THREE.Path();
    cupHole.absarc(0, 0, cupInnerR, 0, Math.PI * 2, true);
    const cupGeo = makeHollowExtrude(cupShape, cupHole, cupH, 1.0);

    for (const side of [-1, 1]) {
      const cup = new THREE.Mesh(cupGeo, bodyMat);
      cup.position.set(side * 34, baseH - 2, 0);
      cup.castShadow = true;
      cup.receiveShadow = true;
      bodyGroup.add(cup);

      // Outer earpad acoustic cushion ring
      const padGeo = new THREE.CylinderGeometry(16.5, 19.5, 8, 28);
      padGeo.rotateZ(Math.PI / 2);
      const pad = new THREE.Mesh(padGeo, accentMat);
      pad.position.set(side * 58, baseH + 26, 0);
      pad.castShadow = true;
      bodyGroup.add(pad);

      // Center cap boss inside earpad
      const capGeo = new THREE.CylinderGeometry(9.5, 11.5, 4, 24);
      capGeo.rotateZ(Math.PI / 2);
      const cap = new THREE.Mesh(capGeo, bodyMat);
      cap.position.set(side * 62, baseH + 26, 0);
      cap.castShadow = true;
      bodyGroup.add(cap);

      // Yoke hinge boss
      const hingeGeo = new THREE.CylinderGeometry(5.5, 5.5, 7, 20);
      hingeGeo.rotateZ(Math.PI / 2);
      const hinge = new THREE.Mesh(hingeGeo, bodyMat);
      hinge.position.set(side * 61.5, baseH + 26, 0);
      hinge.castShadow = true;
      bodyGroup.add(hinge);
    }

    // Sculpted arched headband bridge spanning cleanly between both cups
    const archCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-60, baseH + 26, 0),
      new THREE.Vector3(-58, baseH + 62, -6),
      new THREE.Vector3(-38, baseH + 92, -10),
      new THREE.Vector3(0, baseH + 104, -12),
      new THREE.Vector3(38, baseH + 92, -10),
      new THREE.Vector3(58, baseH + 62, -6),
      new THREE.Vector3(60, baseH + 26, 0),
    ]);
    const archGeo = new THREE.TubeGeometry(archCurve, 44, 5.8, 12, false);
    const arch = new THREE.Mesh(archGeo, bodyMat);
    arch.scale.set(1, 1, 1.55);
    arch.castShadow = true;
    arch.receiveShadow = true;
    bodyGroup.add(arch);

    // Top comfort cushion band along crown of headband
    const cushionCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-34, baseH + 94, -10),
      new THREE.Vector3(0, baseH + 106, -12),
      new THREE.Vector3(34, baseH + 94, -10),
    ]);
    const cushionGeo = new THREE.TubeGeometry(cushionCurve, 24, 6.4, 12, false);
    const cushion = new THREE.Mesh(cushionGeo, accentMat);
    cushion.scale.set(1, 1, 1.65);
    cushion.castShadow = true;
    bodyGroup.add(cushion);

    // Raised nameplate on the flat vertical front plinth wall
    makeNameplate(
      {
        text: displayName,
        maxWidth: 74 * tScale,
        maxHeight: 11.5 * tScale,
        depth: tDepth,
        labelStyle: config.labelStyle,
        textMat,
        frameMat: accentMat,
        backingMat: darkRecessMat,
        x: 0,
        y: baseH / 2,
        z: baseD / 2 + 0.1,
      },
      bodyGroup,
      textGroup
    );

    // Desk props inside both earcup towers
    const p1 = makePenProp('#1E2228', '#B8C0CC', 112);
    p1.position.set(-40, baseH + 2, -2);
    p1.rotation.z = 0.08;
    const p2 = makePenProp('#DDD5C2', '#3A3E45', 108);
    p2.position.set(-28, baseH + 2, 4);
    p2.rotation.z = -0.05;
    const p3 = makePenProp('#23272D', '#D9822B', 110);
    p3.position.set(28, baseH + 2, -3);
    p3.rotation.z = 0.04;
    const p4 = makePenProp('#B8C0CC', '#525B68', 116, 3.8, true);
    p4.position.set(40, baseH + 2, 4);
    p4.rotation.z = -0.08;
    propsGroup.add(p1, p2, p3, p4);
  }

  // =========================================================================
  // 7. ERGONOMIC MOUSE
  // =========================================================================
  else if (config.profile === 'mouse') {
    const W = 74;
    const L = 122;

    // Lower flat ergonomic perimeter base
    const baseShape = roundedRectShape(W, L, 22);
    const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
      depth: 20,
      bevelEnabled: true,
      bevelThickness: 1.5,
      bevelSize: 1.2,
      bevelSegments: 2,
      curveSegments: 20,
    });
    baseGeo.rotateX(-Math.PI / 2);
    baseGeo.translate(0, 1.5, 0);
    const base = new THREE.Mesh(baseGeo, bodyMat);
    base.castShadow = true;
    base.receiveShadow = true;
    bodyGroup.add(base);

    // Front sloped click-button deck (slopes down toward +Z facing the viewer)
    const frontDeck = new THREE.Mesh(new THREE.BoxGeometry(W - 8, 22, 54), bodyMat);
    frontDeck.position.set(0, 26, 24);
    frontDeck.rotation.x = 0.18;
    frontDeck.castShadow = true;
    frontDeck.receiveShadow = true;
    bodyGroup.add(frontDeck);

    // Left / Right click center divider groove
    bodyGroup.add(makeSolidBox(2.8, 23, 52, darkRecessMat, 0, 28, 24));
    // Transverse seam behind buttons
    bodyGroup.add(makeSolidBox(W - 7, 3.0, 2.8, darkRecessMat, 0, 39, -1));

    // Ribbed scroll wheel nestled cleanly in the front slot
    const wheelGroup = new THREE.Group();
    wheelGroup.position.set(0, 34.5, 28);
    const wheelCore = new THREE.Mesh(
      new THREE.CylinderGeometry(11.5, 11.5, 9.5, 24),
      accentMat
    );
    wheelCore.rotation.z = Math.PI / 2;
    wheelCore.castShadow = true;
    wheelGroup.add(wheelCore);
    for (let i = 0; i < 16; i++) {
      const ang = (i / 16) * Math.PI * 2;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(9.8, 1.4, 1.4), darkRecessMat);
      rib.position.set(0, Math.sin(ang) * 11.5, Math.cos(ang) * 11.5);
      rib.rotation.x = -ang;
      wheelGroup.add(rib);
    }
    bodyGroup.add(wheelGroup);

    // DPI switch button behind scroll wheel
    bodyGroup.add(makeSolidBox(7.5, 4.5, 12, accentMat, 0, 38.5, 10));

    // M1 / M2 side thumb buttons on right flank (+X) visible from 3/4 hero angle
    bodyGroup.add(makeSolidBox(4.0, 7.5, 18, accentMat, W / 2 - 0.5, 30, 14));
    bodyGroup.add(makeSolidBox(4.0, 7.5, 18, accentMat, W / 2 - 0.5, 31, -6));

    // Rear tall hollow palm pen bay
    const bayOuter = roundedRectShape(W - 4, 58, 22);
    const bayInner = roundedRectPath(W - 18, 42, 16);
    const bay = new THREE.Mesh(makeHollowExtrude(bayOuter, bayInner, 38, 1.2), bodyMat);
    bay.position.set(0, 18, -26);
    bay.castShadow = true;
    bay.receiveShadow = true;
    bodyGroup.add(bay);

    // Lower right vertical skirt nameplate (clearly readable from 3/4 desk view)
    makeNameplate(
      {
        text: displayName,
        maxWidth: 74 * tScale,
        maxHeight: 11.5 * tScale,
        depth: tDepth,
        labelStyle: config.labelStyle,
        textMat,
        frameMat: accentMat,
        backingMat: darkRecessMat,
        x: W / 2 + 1.0,
        y: 12.0,
        z: 0,
        rotY: Math.PI / 2,
      },
      bodyGroup,
      textGroup
    );

    // Desk props angled neatly out of the rear palm bay
    const p1 = makePenProp('#DDD5C2', '#3A3E45', 112);
    p1.position.set(-14, 22, -26);
    p1.rotation.set(-0.28, 0, 0.08);
    const p2 = makePenProp('#22262C', '#C0C6CE', 118);
    p2.position.set(2, 22, -28);
    p2.rotation.set(-0.28, 0, 0.0);
    const p3 = makePenProp('#C0C6CE', '#454C56', 120, 3.8, true);
    p3.position.set(17, 22, -25);
    p3.rotation.set(-0.28, 0, -0.08);
    propsGroup.add(p1, p2, p3);
  }

  // =========================================================================
  // 8. FLUTED CYLINDER (CURVED LOWER-WALL TEXT!)
  // =========================================================================
  else if (config.profile === 'fluted') {
    const outerR = 39;
    const innerR = 31;
    const H = 108;
    const collarH = 30;

    // Solid bottom floor disc
    const floorDisc = new THREE.Mesh(new THREE.CylinderGeometry(outerR, outerR - 1.5, 6, 48), bodyMat);
    floorDisc.position.y = 3;
    floorDisc.castShadow = true;
    floorDisc.receiveShadow = true;
    bodyGroup.add(floorDisc);

    // Smooth solid lower collar band (flutes terminate cleanly above this!)
    const collarShape = new THREE.Shape();
    collarShape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
    const collarHole = new THREE.Path();
    collarHole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
    const collar = new THREE.Mesh(makeHollowExtrude(collarShape, collarHole, collarH, 0.8), bodyMat);
    collar.position.y = 4;
    collar.castShadow = true;
    collar.receiveShadow = true;
    bodyGroup.add(collar);

    // Upper vertical fluted section built as a single clean star/wave shape
    const fluteCount = 24;
    const flutedShape = new THREE.Shape();
    const steps = fluteCount * 8;
    for (let i = 0; i <= steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const r = outerR - 2.2 + Math.cos(a * fluteCount) * 2.6;
      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;
      if (i === 0) flutedShape.moveTo(x, y);
      else flutedShape.lineTo(x, y);
    }
    const flutedHole = new THREE.Path();
    flutedHole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
    const fluted = new THREE.Mesh(makeHollowExtrude(flutedShape, flutedHole, H - collarH + 2, 0.8), bodyMat);
    fluted.position.y = collarH - 2;
    fluted.castShadow = true;
    fluted.receiveShadow = true;
    bodyGroup.add(fluted);

    // Optional framed accent ring for 'framed' style
    if (config.labelStyle === 'framed') {
      const ringShape = new THREE.Shape();
      ringShape.absarc(0, 0, outerR + 0.9, 0, Math.PI * 2, false);
      const ringHole = new THREE.Path();
      ringHole.absarc(0, 0, outerR - 0.8, 0, Math.PI * 2, true);
      const ring1 = new THREE.Mesh(makeHollowExtrude(ringShape, ringHole, 2.2, 0.2), accentMat);
      ring1.position.y = 6;
      const ring2 = new THREE.Mesh(makeHollowExtrude(ringShape.clone(), ringHole.clone(), 2.2, 0.2), accentMat);
      ring2.position.y = collarH - 2.4;
      bodyGroup.add(ring1, ring2);
    }

    // Cylindrically wrapped custom 3D text!
    const curved = buildCurvedTextGroup({
      text: displayName,
      radius: outerR,
      maxArcAngle: Math.PI * 0.68 * tScale,
      maxHeight: 12.5 * tScale,
      depth: tDepth,
      material: textMat,
    });
    curved.position.y = collarH / 2 + 2;
    textGroup.add(curved);

    const p1 = makePenProp('#23272D', '#C0C6CE', 132);
    p1.position.set(-14, 8, -8);
    p1.rotation.set(-0.1, 0.2, 0.14);
    const p2 = makePenProp('#DDD5C2', '#3A3E45', 124);
    p2.position.set(10, 8, -10);
    p2.rotation.set(-0.08, -0.2, -0.1);
    propsGroup.add(p1, p2);
  }

  // =========================================================================
  // 9. CHAMFERED HEXAGON
  // =========================================================================
  else {
    const outerR = 42;
    const innerR = 34;
    const H = 108;

    const hexShape = (r: number) => {
      const s = new THREE.Shape();
      for (let i = 0; i < 6; i++) {
        // Flat faces point directly along +Z and -Z after rotateX(-PI/2)
        const a = (i / 6) * Math.PI * 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) s.moveTo(x, y);
        else s.lineTo(x, y);
      }
      s.closePath();
      return s;
    };
    const hexPath = (r: number) => {
      const p = new THREE.Path();
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2;
        const x = Math.cos(a) * r;
        const y = Math.sin(a) * r;
        if (i === 0) p.moveTo(x, y);
        else p.lineTo(x, y);
      }
      p.closePath();
      return p;
    };

    const hexFloor = new THREE.Mesh(
      new THREE.ExtrudeGeometry(hexShape(outerR), {
        depth: 5.5,
        bevelEnabled: true,
        bevelThickness: 0.9,
        bevelSize: 0.8,
        bevelSegments: 2,
      }),
      bodyMat
    );
    hexFloor.geometry.rotateX(-Math.PI / 2);
    hexFloor.geometry.translate(0, 0.9, 0);
    hexFloor.castShadow = true;
    hexFloor.receiveShadow = true;
    bodyGroup.add(hexFloor);

    const hexWall = new THREE.Mesh(makeHollowExtrude(hexShape(outerR), hexPath(innerR), H - 5, 1.0), bodyMat);
    hexWall.position.y = 5;
    hexWall.castShadow = true;
    hexWall.receiveShadow = true;
    bodyGroup.add(hexWall);

    // Flat front face lies at z = outerR * cos(30°)
    const apothem = outerR * Math.cos(Math.PI / 6);

    // Subtle wraparound lower nameplate collar band
    const band = new THREE.Mesh(
      makeHollowExtrude(hexShape(outerR + 2.0), hexPath(outerR - 0.5), 20, 0.9),
      accentMat
    );
    band.position.y = 10;
    band.castShadow = true;
    band.receiveShadow = true;
    bodyGroup.add(band);

    makeNameplate(
      {
        text: displayName,
        maxWidth: 38 * tScale,
        maxHeight: 10.5 * tScale,
        depth: tDepth,
        labelStyle: config.labelStyle,
        textMat,
        frameMat: bodyMat,
        backingMat: darkRecessMat,
        x: 0,
        y: 20,
        z: apothem + 2.2,
      },
      bodyGroup,
      textGroup
    );

    const p1 = makePenProp('#1E2228', '#B8C0CC', 132);
    p1.position.set(-14, 8, -8);
    p1.rotation.set(-0.08, 0.2, 0.14);
    const p2 = makePenProp('#A8B1BC', '#454C56', 136, 4.0, true);
    p2.position.set(14, 8, 4);
    p2.rotation.set(0.06, -0.3, -0.15);
    propsGroup.add(p1, p2);
  }

  // Apply uniform overall physical print scale
  bodyGroup.scale.setScalar(config.scale);
  textGroup.scale.setScalar(config.scale);
  propsGroup.scale.setScalar(config.scale);

  // Ground everything precisely flush at y = 0
  bodyGroup.updateMatrixWorld(true);
  const box = new THREE.Box3().setFromObject(bodyGroup);
  const yOffset = Number.isFinite(box.min.y) ? -box.min.y : 0;
  bodyGroup.position.y = yOffset;
  textGroup.position.y = yOffset;
  propsGroup.position.y = yOffset;

  propsGroup.visible = config.showProps;
  root.add(bodyGroup, textGroup, propsGroup);

  return { root, bodyGroup, textGroup, propsGroup, materials };
}
