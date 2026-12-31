import * as THREE from 'three';
import { PenHolderConfig } from '../types';
import { buildCurvedTextGroup } from './textBuilder';
import {
  BuildMaterials,
  makeHollowExtrude,
  makeNameplate,
  makePenProp,
  makeRoundedSlab,
} from './modelHelpers';

/**
 * Watertight variable-radius tube along a CatmullRom/Curve path with optional closed end caps.
 * Guarantees outward normals and zero open edges for slicer-safe .3MF / .STL exports.
 */
function makeCappedTube(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radialSegments: number,
  radiusAt: (t: number, theta: number) => number,
  capStart = true,
  capEnd = true
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const indices: number[] = [];
  const stride = radialSegments + 1;

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const r = Math.max(0.25, radiusAt(t, theta));
      const c = Math.cos(theta);
      const s = Math.sin(theta);
      positions.push(
        p.x + r * (c * N.x + s * B.x),
        p.y + r * (c * N.y + s * B.y),
        p.z + r * (c * N.z + s * B.z)
      );
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    for (let j = 0; j < radialSegments; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  const addCap = (atEnd: boolean) => {
    const t = atEnd ? 1 : 0;
    const center = curve.getPointAt(t);
    const centerIdx = positions.length / 3;
    positions.push(center.x, center.y, center.z);
    const ringStart = atEnd ? tubularSegments * stride : 0;
    for (let j = 0; j < radialSegments; j++) {
      const i1 = ringStart + j;
      const i2 = ringStart + j + 1;
      if (atEnd) indices.push(centerIdx, i1, i2);
      else indices.push(centerIdx, i2, i1);
    }
  };

  if (capStart) addCap(false);
  if (capEnd) addCap(true);

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Watertight Lathe vessel from a closed [r, y] profile (bottom center -> outer -> lip -> inner -> floor center).
 */
function makeLatheVessel(pts: [number, number][], segments = 48): THREE.LatheGeometry {
  const vecs = pts.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Watertight radial-rippled (fluted / scalloped / pleated) hollow cup built parametrically
 * so outer ribs, rounded top rim, inner smooth bore, bottom base, and inner floor form ONE solid manifold mesh.
 */
function makeSculptedCupGeometry(opts: {
  height: number;
  floorY?: number;
  outerRadiusAt: (v: number, theta: number) => number;
  innerRadiusAt: (v: number, theta: number) => number;
  vSteps?: number;
  tSteps?: number;
  lipLift?: number;
}): THREE.BufferGeometry {
  const {
    height,
    floorY = 6.5,
    outerRadiusAt,
    innerRadiusAt,
    vSteps = 24,
    tSteps = 72,
    lipLift = 1.4,
  } = opts;
  const stride = tSteps + 1;
  const positions: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= vSteps; i++) {
    const v = i / vSteps;
    const y = v * height;
    for (let j = 0; j <= tSteps; j++) {
      const th = (j / tSteps) * Math.PI * 2;
      const r = Math.max(1.5, outerRadiusAt(v, th));
      positions.push(Math.cos(th) * r, y, Math.sin(th) * r);
    }
  }

  // Smooth rounded top lip ring
  const lipRing = vSteps + 1;
  for (let j = 0; j <= tSteps; j++) {
    const th = (j / tSteps) * Math.PI * 2;
    const rOut = Math.max(1.5, outerRadiusAt(1, th));
    const rIn = Math.max(1.2, innerRadiusAt(1, th));
    const rMid = (rOut + rIn) * 0.5;
    positions.push(Math.cos(th) * rMid, height + lipLift, Math.sin(th) * rMid);
  }

  // Inner wall rings descending from height down to floorY
  const innerStart = lipRing + 1;
  for (let k = 0; k <= vSteps; k++) {
    const v = 1 - k / vSteps;
    const y = floorY + v * (height - floorY);
    for (let j = 0; j <= tSteps; j++) {
      const th = (j / tSteps) * Math.PI * 2;
      const r = Math.max(1.2, innerRadiusAt(v, th));
      positions.push(Math.cos(th) * r, y, Math.sin(th) * r);
    }
  }

  // Outward winding for theta increasing in XZ (+X -> +Z -> -X -> -Z)
  for (let i = 0; i < vSteps; i++) {
    for (let j = 0; j < tSteps; j++) {
      const a = i * stride + j;
      const b = (i + 1) * stride + j;
      const c = (i + 1) * stride + (j + 1);
      const d = i * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Lip triangles (outer -> lip -> inner, normal +Y)
  for (let j = 0; j < tSteps; j++) {
    const o1 = vSteps * stride + j;
    const o2 = vSteps * stride + j + 1;
    const l1 = lipRing * stride + j;
    const l2 = lipRing * stride + j + 1;
    const i1 = innerStart * stride + j;
    const i2 = innerStart * stride + j + 1;
    indices.push(o1, l1, o2);
    indices.push(l1, l2, o2);
    indices.push(l1, i1, l2);
    indices.push(i1, i2, l2);
  }

  // Inner wall triangles (k increases downward -> normal faces inward into bore)
  for (let k = 0; k < vSteps; k++) {
    const rA = innerStart + k;
    const rB = innerStart + k + 1;
    for (let j = 0; j < tSteps; j++) {
      const a = rA * stride + j;
      const b = rB * stride + j;
      const c = rB * stride + (j + 1);
      const d = rA * stride + (j + 1);
      indices.push(a, b, d);
      indices.push(b, c, d);
    }
  }

  // Flat base center cap at y=0 (normal -Y, cancels outer wall bottom edge)
  const baseCenter = positions.length / 3;
  positions.push(0, 0, 0);
  for (let j = 0; j < tSteps; j++) {
    indices.push(baseCenter, j, j + 1);
  }

  // Inner bore floor cap at y=floorY (normal +Y, cancels inner wall bottom edge)
  const floorRing = innerStart + vSteps;
  const floorCenter = positions.length / 3;
  positions.push(0, floorY, 0);
  for (let j = 0; j < tSteps; j++) {
    indices.push(floorCenter, floorRing * stride + j + 1, floorRing * stride + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Helper: builds a chunky cute sculpted ribbon bow centered at (0, 0, 0) facing +Z.
 */
function makeCuteBow(
  mat: THREE.Material,
  scale = 1,
  withTails = false
): THREE.Group {
  const g = new THREE.Group();

  // Left & right plump folded ribbon loops
  for (const side of [-1, 1] as const) {
    const loopShape = new THREE.Shape();
    loopShape.moveTo(0, 0);
    loopShape.bezierCurveTo(side * 4.5, 4.8, side * 14.5, 9.5, side * 17.2, 5.2);
    loopShape.bezierCurveTo(side * 19.0, 2.0, side * 19.0, -3.5, side * 16.5, -6.4);
    loopShape.bezierCurveTo(side * 13.5, -9.8, side * 4.5, -4.6, 0, 0);
    loopShape.closePath();

    const loopGeo = new THREE.ExtrudeGeometry(loopShape, {
      depth: 5.0,
      bevelEnabled: true,
      bevelThickness: 2.0,
      bevelSize: 1.5,
      bevelSegments: 3,
      curveSegments: 18,
    });
    loopGeo.translate(0, 0, -2.5);
    const loop = new THREE.Mesh(loopGeo, mat);
    loop.rotation.y = side * -0.18;
    loop.castShadow = true;
    loop.receiveShadow = true;
    g.add(loop);

    if (withTails) {
      const tailShape = new THREE.Shape();
      tailShape.moveTo(side * 1.2, -1.8);
      tailShape.quadraticCurveTo(side * 6.5, -14.0, side * 12.2, -26.5);
      tailShape.lineTo(side * 6.4, -22.8);
      tailShape.lineTo(side * 2.6, -27.2);
      tailShape.quadraticCurveTo(side * 1.0, -13.0, side * -0.8, -2.0);
      tailShape.closePath();

      const tailGeo = new THREE.ExtrudeGeometry(tailShape, {
        depth: 2.6,
        bevelEnabled: true,
        bevelThickness: 0.9,
        bevelSize: 0.7,
        bevelSegments: 2,
        curveSegments: 14,
      });
      tailGeo.translate(0, 0, -1.6);
      const tail = new THREE.Mesh(tailGeo, mat);
      tail.rotation.x = 0.05;
      tail.castShadow = true;
      tail.receiveShadow = true;
      g.add(tail);
    }
  }

  // Plump rounded center knot pillow
  const knotGeo = new THREE.SphereGeometry(4.4, 20, 16);
  knotGeo.scale(1.05, 1.15, 0.98);
  const knot = new THREE.Mesh(knotGeo, mat);
  knot.position.set(0, 0, 1.4);
  knot.castShadow = true;
  knot.receiveShadow = true;
  g.add(knot);

  g.scale.setScalar(scale);
  return g;
}

/**
 * Adds soft pastel gel pens & pencils seated cleanly inside a cup cavity (propsGroup only).
 */
function addPastelPens(
  propsGroup: THREE.Group,
  baseY = 12,
  spread = 11,
  height = 108,
  offsetX = 0,
  offsetZ = 0
) {
  const palette: [string, string][] = [
    ['#E7C8EC', '#F8FAFC'],
    ['#B8E0C9', '#F8FAFC'],
    ['#F8E59E', '#F8FAFC'],
    ['#F6B7C6', '#F8FAFC'],
  ];
  palette.forEach(([barrel, clip], idx) => {
    const a = -0.35 + idx * 0.72;
    const p = makePenProp(barrel, clip, height - (idx % 2) * 6, 3.6);
    p.position.set(
      offsetX + Math.cos(a) * spread * 0.65,
      baseY,
      offsetZ + Math.sin(a) * spread * 0.42
    );
    p.rotation.set(Math.sin(a) * 0.06 - 0.06, a * 0.4, -Math.cos(a) * 0.14);
    propsGroup.add(p);
  });
}

/**
 * Helper: rounded outer-to-inner hollow oval/stadium extrusion centered on XZ.
 */
function makePastelOvalCup(
  outerRx: number,
  outerRz: number,
  innerRx: number,
  innerRz: number,
  height: number,
  bevel = 1.4
): THREE.BufferGeometry {
  const outer = new THREE.Shape();
  outer.absellipse(0, 0, outerRx, outerRz, 0, Math.PI * 2, false, 0);
  const hole = new THREE.Path();
  hole.absellipse(0, 0, innerRx, innerRz, 0, Math.PI * 2, true, 0);
  return makeHollowExtrude(outer, hole, height, bevel);
}

/**
 * Builds the 10 approved cute girls' pen holders for the Kids category, matching
 * `/src/assets/images/girls_pen_holders_grid_1798675419609.jpg`.
 */
export function buildGirlsHolderModel(
  config: PenHolderConfig,
  mats: BuildMaterials,
  displayName: string,
  bodyGroup: THREE.Group,
  textGroup: THREE.Group,
  propsGroup: THREE.Group
): boolean {
  const { bodyMat, accentMat, darkRecessMat, textMat, materials } = mats;
  const tDepth = config.textDepth;
  const tScale = config.textScale;

  const extraMat = (color: string, roughness = 0.62, metalness = 0.04) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    materials.push(m);
    return m;
  };

  const addShadowMesh = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const m = new THREE.Mesh(geo, mat);
    m.castShadow = true;
    m.receiveShadow = true;
    return m;
  };

  switch (config.profile) {
    // -----------------------------------------------------------------------
    // 1. BOW RIBBON CUP — Blush-pink fluted cylinder + chunky satin ribbon bow
    // -----------------------------------------------------------------------
    case 'bow-ribbon-cup': {
      const outerR = 32.5;
      const innerR = 25.0;
      const H = 88;
      const fluteCount = 26;

      // Watertight fluted hollow cup (soft vertical pleats all around)
      const cupGeo = makeSculptedCupGeometry({
        height: H,
        floorY: 7.0,
        vSteps: 20,
        tSteps: fluteCount * 4,
        lipLift: 1.4,
        outerRadiusAt: (v, th) => {
          const roundEnds = Math.sin(Math.min(1, v / 0.08) * Math.PI * 0.5);
          const wave = Math.cos(th * fluteCount) * 1.45 * (0.45 + 0.55 * roundEnds);
          return outerR - 1.2 + wave + (1 - roundEnds) * -0.8;
        },
        innerRadiusAt: () => innerR,
      });
      bodyGroup.add(addShadowMesh(cupGeo, bodyMat));

      // Wrapped horizontal satin ribbon band around upper third
      const bandGeo = makeLatheVessel(
        [
          [outerR - 0.8, 57.5],
          [outerR + 2.0, 58.6],
          [outerR + 2.2, 68.4],
          [outerR - 0.8, 69.5],
          [outerR - 0.8, 57.5],
        ],
        56
      );
      bodyGroup.add(addShadowMesh(bandGeo, accentMat));

      // Chunky sculptural front bow with draped pleated tails
      const bow = makeCuteBow(accentMat, 1.22, true);
      bow.position.set(0, 63.5, outerR + 1.8);
      bodyGroup.add(bow);

      // Clean subtle curved name anchored across fluted walls (valley=29.85, ridge=32.75)
      if (displayName.length > 0) {
        const curved = buildCurvedTextGroup({
          text: displayName,
          radius: outerR - 3.0,
          maxArcAngle: 1.15 * tScale,
          maxHeight: 8.5 * tScale,
          depth: tDepth + 3.4,
          material: textMat,
        });
        curved.position.y = 14.5;
        textGroup.add(curved);
      }

      addPastelPens(propsGroup, 10, 14, 114);
      break;
    }

    // -----------------------------------------------------------------------
    // 2. KAWAII KITTY EARS — Creamy rounded cat cup, pink inner ears, smile & bow
    // -----------------------------------------------------------------------
    case 'kawaii-kitty': {
      const pinkMat = accentMat;
      const inkMat = extraMat('#2B2325', 0.42, 0.05);

      // Plump rounded ceramic-style cat body hollow cup
      const bodyPts: [number, number][] = [
        [0, 0],
        [27.5, 0],
        [33.5, 3.2],
        [37.2, 11.5],
        [38.5, 24.0],
        [37.6, 40.0],
        [34.5, 56.0],
        [31.0, 66.5],
        [28.5, 69.5],
        [25.5, 69.8],
        [23.2, 67.5],
        [25.2, 50.0],
        [26.8, 22.0],
        [23.5, 9.0],
        [0, 7.8],
      ];
      bodyGroup.add(addShadowMesh(makeLatheVessel(bodyPts, 56), bodyMat));

      // Cute triangular rounded cat ears framing the top rim (cream outer + pink inner pocket)
      for (const side of [-1, 1] as const) {
        const earOuter = new THREE.Shape();
        earOuter.moveTo(0, 0);
        earOuter.quadraticCurveTo(side * 2.0, 16.5, side * 12.2, 22.0);
        earOuter.quadraticCurveTo(side * 22.5, 19.0, side * 21.8, -1.0);
        earOuter.closePath();

        const eGeo = new THREE.ExtrudeGeometry(earOuter, {
          depth: 6.2,
          bevelEnabled: true,
          bevelThickness: 2.2,
          bevelSize: 1.8,
          bevelSegments: 3,
          curveSegments: 16,
        });
        eGeo.translate(0, 0, -3.1);
        const ear = addShadowMesh(eGeo, bodyMat);
        ear.position.set(side * 9.8, 61.5, -1.5);
        ear.rotation.set(-0.08, side * -0.14, side * 0.08);
        bodyGroup.add(ear);

        // Pastel-pink sculpted inner ear triangle
        const earInner = new THREE.Shape();
        earInner.moveTo(side * 3.8, 2.2);
        earInner.quadraticCurveTo(side * 5.0, 12.2, side * 11.8, 16.2);
        earInner.quadraticCurveTo(side * 17.5, 13.5, side * 17.2, 2.4);
        earInner.closePath();

        const inGeo = new THREE.ExtrudeGeometry(earInner, {
          depth: 3.0,
          bevelEnabled: true,
          bevelThickness: 0.9,
          bevelSize: 0.8,
          bevelSegments: 2,
          curveSegments: 12,
        });
        inGeo.translate(0, 0, -1.5);
        const inner = addShadowMesh(inGeo, pinkMat);
        inner.position.set(side * 9.8, 61.5, 2.2);
        inner.rotation.set(-0.08, side * -0.14, side * 0.08);
        bodyGroup.add(inner);

        // Sleepy closed happy-arc eyes (^ ^)
        const eyeCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 9.0, 48.0, 34.4),
          new THREE.Vector3(side * 13.2, 51.0, 34.8),
          new THREE.Vector3(side * 17.2, 47.6, 33.6),
        ]);
        bodyGroup.add(addShadowMesh(makeCappedTube(eyeCurve, 14, 8, () => 1.35), inkMat));

        // Rosy blush cheek ovals
        const cheekGeo = new THREE.SphereGeometry(3.8, 16, 12);
        cheekGeo.scale(1.25, 0.72, 0.45);
        const cheek = addShadowMesh(cheekGeo, pinkMat);
        cheek.position.set(side * 17.8, 41.2, 33.6);
        cheek.rotation.y = side * 0.45;
        bodyGroup.add(cheek);

        // Two cute raised whiskers on each cheek
        for (let w = 0; w < 2; w++) {
          const wy = 42.0 - w * 4.2;
          const wCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 22.8, wy, 30.8),
            new THREE.Vector3(side * 29.8, wy + (w === 0 ? 1.5 : -1.2), 26.8),
          ]);
          bodyGroup.add(addShadowMesh(makeCappedTube(wCurve, 10, 7, () => 1.05), inkMat));
        }

        // Cute cat smile curve (w)
        const smileCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 42.5, 36.6),
          new THREE.Vector3(side * 2.6, 39.2, 36.8),
          new THREE.Vector3(side * 5.8, 40.8, 36.2),
        ]);
        bodyGroup.add(addShadowMesh(makeCappedTube(smileCurve, 12, 7, () => 1.1), inkMat));
      }

      // Tiny rounded heart-button nose
      const noseGeo = new THREE.SphereGeometry(2.3, 14, 12);
      noseGeo.scale(1.2, 0.9, 0.7);
      const nose = addShadowMesh(noseGeo, inkMat);
      nose.position.set(0, 43.6, 36.7);
      bodyGroup.add(nose);

      // Pastel-pink collar band wrapping cleanly beneath the face + tiny bow!
      const collarPts: [number, number][] = [
        [36.0, 26.2],
        [39.8, 27.6],
        [39.8, 31.8],
        [36.0, 33.2],
        [36.0, 26.2],
      ];
      bodyGroup.add(addShadowMesh(makeLatheVessel(collarPts, 52), pinkMat));

      const collarBow = makeCuteBow(pinkMat, 0.56, false);
      collarBow.position.set(0, 29.5, 39.8);
      bodyGroup.add(collarBow);

      if (displayName.length > 0) {
        const curved = buildCurvedTextGroup({
          text: displayName,
          radius: 37.3,
          maxArcAngle: 1.05 * tScale,
          maxHeight: 7.5 * tScale,
          depth: tDepth + 0.8,
          material: textMat,
          tiltX: 0.11,
        });
        curved.position.y = 13.5;
        textGroup.add(curved);
      }

      addPastelPens(propsGroup, 11, 13, 102);
      break;
    }

    // -----------------------------------------------------------------------
    // 3. FROSTING CUPCAKE — Scalloped lavender wrapper + swirled pink frosting
    // -----------------------------------------------------------------------
    case 'frosting-cupcake': {
      const wrapMat = bodyMat;
      const frostMat = accentMat;
      const spBlue = extraMat('#9BD0E8', 0.45, 0.05);
      const spYellow = extraMat('#F9E28C', 0.45, 0.05);
      const spWhite = extraMat('#FAF7F4', 0.45, 0.05);

      // Tapered pleated lavender cupcake wrapper base
      const wrapperGeo = makeSculptedCupGeometry({
        height: 48,
        floorY: 7.5,
        vSteps: 18,
        tSteps: 28 * 4,
        lipLift: 1.0,
        outerRadiusAt: (v, th) => {
          const taper = 27.0 + v * 11.2;
          const wave = Math.cos(th * 28) * (1.2 + v * 0.7);
          return taper + wave;
        },
        innerRadiusAt: (v) => 20.5 + v * 6.0,
      });
      bodyGroup.add(addShadowMesh(wrapperGeo, wrapMat));

      // Swirled plump strawberry-pink frosting collar (3 stacked undulating watertight rings!)
      for (let tier = 0; tier < 3; tier++) {
        const y0 = 46.8 + tier * 8.4;
        const baseR = 39.0 - tier * 5.0;
        const tubeR = 8.6 - tier * 0.7;
        const pts: THREE.Vector3[] = [];
        const segs = 40;
        const arcSpan = Math.PI * 2 + 0.14; // slight overlap so capped ends bury cleanly inside ring
        for (let i = 0; i <= segs; i++) {
          const a = (i / segs) * arcSpan;
          const swirl = Math.sin(a * 6 + tier * 1.1) * 1.15;
          pts.push(
            new THREE.Vector3(
              Math.cos(a) * (baseR - tubeR * 0.65 + swirl),
              y0 + Math.sin(a * 2 + tier) * 0.85,
              Math.sin(a) * (baseR - tubeR * 0.65 + swirl)
            )
          );
        }
        const ringGeo = makeCappedTube(
          new THREE.CatmullRomCurve3(pts, false),
          64,
          16,
          (t, th) => tubeR * (0.95 + Math.cos(th * 3 + t * Math.PI * 10) * 0.08),
          true,
          true
        );
        bodyGroup.add(addShadowMesh(ringGeo, frostMat));
      }

      // Smooth solid inner lining collar connecting wrapper bore up through frosting cleanly
      const linerGeo = makeLatheVessel(
        [
          [24.2, 42.0],
          [28.5, 42.0],
          [25.6, 65.5],
          [23.0, 68.5],
          [20.6, 66.2],
          [22.0, 42.0],
          [24.2, 42.0],
        ],
        40
      );
      bodyGroup.add(addShadowMesh(linerGeo, frostMat));

      // Cute raised capsule sprinkles scattered around outer frosting swirl
      const sprinkleGeo = new THREE.CapsuleGeometry(1.15, 3.6, 5, 10);
      const spMats = [spBlue, spYellow, spWhite];
      for (let i = 0; i < 18; i++) {
        const a = (i / 18) * Math.PI * 2 + 0.12;
        const tier = i % 2;
        const rad = tier === 0 ? 39.2 : 34.4;
        const sy = tier === 0 ? 52.0 : 62.0;
        const sp = addShadowMesh(sprinkleGeo, spMats[i % spMats.length]);
        sp.position.set(Math.cos(a) * rad, sy, Math.sin(a) * rad);
        sp.rotation.set(0.5 + (i % 3) * 0.35, -a + Math.PI / 2, 0.45 * (i % 2 === 0 ? 1 : -1));
        bodyGroup.add(sp);
      }

      if (displayName.length > 0) {
        const curved = buildCurvedTextGroup({
          text: displayName,
          radius: 28.8,
          maxArcAngle: 1.15 * tScale,
          maxHeight: 7.5 * tScale,
          depth: tDepth + 3.4,
          material: textMat,
          tiltX: 0.23,
        });
        curved.position.y = 14.0;
        textGroup.add(curved);
      }

      addPastelPens(propsGroup, 12, 12, 104);
      break;
    }

    // -----------------------------------------------------------------------
    // 4. BUTTERFLY GARDEN VASE — Sage ribbed vase + layered lilac/pink wings
    // -----------------------------------------------------------------------
    case 'butterfly-vase': {
      const vaseMat = bodyMat;
      const lilacMat = accentMat;
      const pinkWingMat = extraMat('#F1B4C6', 0.55, 0.04);
      const fluteCount = 24;

      // Graceful hourglass ribbed sage-mint hollow vase
      const vaseGeo = makeSculptedCupGeometry({
        height: 82,
        floorY: 7.0,
        vSteps: 28,
        tSteps: fluteCount * 4,
        lipLift: 1.3,
        outerRadiusAt: (v, th) => {
          // Plump lower belly, soft narrow neck waist around v=0.72, gently flared rim
          const belly = Math.sin(Math.pow(v, 0.72) * Math.PI) * 11.2;
          const waist = Math.exp(-Math.pow((v - 0.74) / 0.16, 2)) * 5.8;
          const flare = Math.pow(Math.max(0, v - 0.76) / 0.24, 1.8) * 5.2;
          const base = 20.5 + belly - waist + flare;
          const rib = Math.cos(th * fluteCount) * (1.2 + Math.sin(v * Math.PI) * 0.55);
          return base + rib;
        },
        innerRadiusAt: (v) => {
          const waist = Math.exp(-Math.pow((v - 0.74) / 0.16, 2)) * 3.2;
          const flare = Math.pow(Math.max(0, v - 0.76) / 0.24, 1.8) * 3.5;
          return 16.5 + Math.sin(v * Math.PI) * 4.5 - waist + flare;
        },
      });
      bodyGroup.add(addShadowMesh(vaseGeo, vaseMat));

      // Pair of layered sculpted lilac & pink butterfly wings hugging the sides!
      for (const side of [-1, 1] as const) {
        // Upper sweeping wing
        const upperW = new THREE.Shape();
        upperW.moveTo(0, 0);
        upperW.bezierCurveTo(side * 10.0, 14.0, side * 30.0, 39.0, side * 39.0, 32.0);
        upperW.bezierCurveTo(side * 45.0, 26.0, side * 38.0, 7.0, side * 25.0, 1.0);
        upperW.quadraticCurveTo(side * 11.0, -3.5, 0, -2.0);
        upperW.closePath();

        const uwGeo = new THREE.ExtrudeGeometry(upperW, {
          depth: 4.4,
          bevelEnabled: true,
          bevelThickness: 1.5,
          bevelSize: 1.2,
          bevelSegments: 3,
          curveSegments: 20,
        });
        uwGeo.translate(0, 0, -2.2);
        const uw = addShadowMesh(uwGeo, lilacMat);
        uw.position.set(side * 16.5, 50.0, -1.0);
        uw.rotation.y = side * -0.32;
        bodyGroup.add(uw);

        // Pink inner decorative teardrop inset on upper wing
        const uIn = new THREE.Shape();
        uIn.moveTo(side * 6.0, 3.5);
        uIn.bezierCurveTo(side * 14.0, 14.5, side * 28.0, 29.0, side * 33.5, 25.0);
        uIn.bezierCurveTo(side * 36.5, 20.5, side * 30.0, 8.5, side * 21.0, 4.5);
        uIn.closePath();
        const uInGeo = new THREE.ExtrudeGeometry(uIn, {
          depth: 5.4,
          bevelEnabled: true,
          bevelThickness: 0.9,
          bevelSize: 0.7,
          bevelSegments: 2,
          curveSegments: 14,
        });
        uInGeo.translate(0, 0, -2.7);
        const uwIn = addShadowMesh(uInGeo, pinkWingMat);
        uwIn.position.set(side * 16.5, 50.0, -0.6);
        uwIn.rotation.y = side * -0.32;
        bodyGroup.add(uwIn);

        // Lower rounded wing
        const lowerW = new THREE.Shape();
        lowerW.moveTo(0, -1.5);
        lowerW.bezierCurveTo(side * 14.0, 2.5, side * 29.0, -4.0, side * 28.5, -16.0);
        lowerW.bezierCurveTo(side * 28.0, -27.5, side * 13.0, -28.5, side * 5.0, -19.5);
        lowerW.quadraticCurveTo(side * 1.0, -12.5, 0, -1.5);
        lowerW.closePath();

        const lwGeo = new THREE.ExtrudeGeometry(lowerW, {
          depth: 4.0,
          bevelEnabled: true,
          bevelThickness: 1.3,
          bevelSize: 1.0,
          bevelSegments: 3,
          curveSegments: 18,
        });
        lwGeo.translate(0, 0, -2.0);
        const lw = addShadowMesh(lwGeo, lilacMat);
        lw.position.set(side * 16.5, 46.5, -1.0);
        lw.rotation.y = side * -0.32;
        bodyGroup.add(lw);

        // Cute pink lower wing spot
        const spotGeo = new THREE.SphereGeometry(6.2, 16, 12);
        spotGeo.scale(1.12, 0.95, 0.65);
        const spot = addShadowMesh(spotGeo, pinkWingMat);
        spot.position.set(side * 31.8, 33.2, 3.8);
        spot.rotation.y = side * -0.32;
        bodyGroup.add(spot);
      }

      if (displayName.length > 0) {
        const curved = buildCurvedTextGroup({
          text: displayName,
          radius: 26.8,
          maxArcAngle: 1.1 * tScale,
          maxHeight: 6.8 * tScale,
          depth: tDepth + 0.55,
          material: textMat,
        });
        curved.position.y = 14.5;
        textGroup.add(curved);
      }

      addPastelPens(propsGroup, 10, 12, 112);
      break;
    }

    // -----------------------------------------------------------------------
    // 5. MERMAID SEASHELL — Lilac scalloped clamshell cradle + starfish base
    // -----------------------------------------------------------------------
    case 'mermaid-shell': {
      const shellMat = bodyMat;
      const coralMat = accentMat;
      const sandMat = extraMat('#F4EBD8', 0.68, 0.03);
      const starMat = extraMat('#F6AD89', 0.55, 0.04);

      // Soft cream wave-oval beach base
      const baseGeo = makeRoundedSlab(72, 42, 10.5, 19, sandMat, 2.0);
      bodyGroup.add(baseGeo);

      // Scalloped clamshell hollow fan profile (front & back sculpted ribs wrapping an open coral cradle!)
      const fanShape = new THREE.Shape();
      fanShape.moveTo(-18, 0);
      fanShape.quadraticCurveTo(-40, 12, -41, 33);
      // 7 scalloped top arcs
      for (let i = 0; i < 7; i++) {
        const a0 = Math.PI - (i / 7) * Math.PI;
        const a1 = Math.PI - ((i + 1) / 7) * Math.PI;
        const aMid = (a0 + a1) * 0.5;
        const rBase = 41.5;
        const rPeak = 46.8;
        fanShape.quadraticCurveTo(
          Math.cos(aMid) * rPeak,
          29 + Math.sin(aMid) * (rPeak - 4),
          Math.cos(a1) * rBase,
          29 + Math.sin(a1) * (rBase - 5)
        );
      }
      fanShape.quadraticCurveTo(40, 12, 18, 0);
      fanShape.closePath();

      // Rear lilac shell wall (tall scalloped fan)
      const rearGeo = new THREE.ExtrudeGeometry(fanShape, {
        depth: 8.5,
        bevelEnabled: true,
        bevelThickness: 2.2,
        bevelSize: 1.8,
        bevelSegments: 3,
        curveSegments: 20,
      });
      rearGeo.translate(0, 7.5, -18.5);
      bodyGroup.add(addShadowMesh(rearGeo, shellMat));

      // Front lilac shell wall (slightly lower cradling lip so pens peek out richly!)
      const frontGeo = new THREE.ExtrudeGeometry(fanShape, {
        depth: 8.5,
        bevelEnabled: true,
        bevelThickness: 2.2,
        bevelSize: 1.8,
        bevelSegments: 3,
        curveSegments: 20,
      });
      frontGeo.scale(0.95, 0.88, 1.0);
      frontGeo.translate(0, 7.5, 9.0);
      bodyGroup.add(addShadowMesh(frontGeo, shellMat));

      // Coral-pink inner scalloped side walls enclosing the pen cradle tightly without poking out
      const innerRim = new THREE.Mesh(
        makePastelOvalCup(29.5, 14.0, 21.5, 9.2, 54, 1.8),
        coralMat
      );
      innerRim.position.set(0, 8.5, -1.5);
      innerRim.castShadow = true;
      innerRim.receiveShadow = true;
      bodyGroup.add(innerRim);

      // Sculpted radial shell ribs along front and back
      for (const zSign of [-1, 1] as const) {
        for (let r = -3; r <= 3; r++) {
          const ang = Math.PI * 0.5 + r * 0.25;
          const ribCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(Math.cos(ang) * 9, 12.0, zSign * 14.5),
            new THREE.Vector3(Math.cos(ang) * 24, 34.0, zSign * 19.8),
            new THREE.Vector3(Math.cos(ang) * 35, 26.0 + Math.sin(ang) * 33.5, zSign * 17.5),
          ]);
          bodyGroup.add(
            addShadowMesh(
              makeCappedTube(ribCurve, 14, 10, (t) => 3.2 + Math.sin(t * Math.PI) * 1.4),
              shellMat
            )
          );
        }
      }

      // Two cute sculpted peach starfish resting on the front sandy cream wave base
      const makeStarfish = (rOuter: number, rInner: number, thickness: number) => {
        const s = new THREE.Shape();
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2 + Math.PI / 2;
          const r = i % 2 === 0 ? rOuter : rInner;
          const x = Math.cos(a) * r;
          const y = Math.sin(a) * r;
          if (i === 0) s.moveTo(x, y);
          else s.lineTo(x, y);
        }
        s.closePath();
        const geo = new THREE.ExtrudeGeometry(s, {
          depth: thickness,
          bevelEnabled: true,
          bevelThickness: 1.0,
          bevelSize: 0.7,
          bevelSegments: 2,
        });
        geo.translate(0, 0, -thickness / 2);
        return geo;
      };
      const starL = addShadowMesh(makeStarfish(7.2, 3.2, 2.2), starMat);
      starL.position.set(-19, 12.2, 19.6);
      starL.rotation.set(-0.26, 0.25, 0.18);
      const starR = addShadowMesh(makeStarfish(8.8, 3.8, 2.5), starMat);
      starR.position.set(18, 12.8, 19.8);
      starR.rotation.set(-0.24, -0.22, -0.14);
      bodyGroup.add(starL, starR);

      makeNameplate(
        {
          text: displayName,
          maxWidth: 34 * tScale,
          maxHeight: 5.5 * tScale,
          depth: tDepth + 0.55,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: shellMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 5.4,
          z: 21.6,
        },
        bodyGroup,
        textGroup
      );

      addPastelPens(propsGroup, 14, 18, 96, 0, -1);
      break;
    }

    // -----------------------------------------------------------------------
    // 6. STRAWBERRY BERRY CUP — Coral berry + raised seeds + leaf collar + bow
    // -----------------------------------------------------------------------
    case 'strawberry-cup': {
      const berryMat = bodyMat;
      const leafMat = accentMat;
      const yellowMat = extraMat('#F8E28A', 0.52, 0.04);

      // Plump rounded strawberry vessel with deep wide open top
      const berryPts: [number, number][] = [
        [0, 0],
        [20.5, 0],
        [26.5, 3.5],
        [32.5, 12.0],
        [37.5, 25.0],
        [39.5, 39.5],
        [38.0, 52.5],
        [33.8, 62.5],
        [29.5, 68.0],
        [26.8, 68.5],
        [24.4, 66.2],
        [27.2, 48.0],
        [26.5, 24.0],
        [20.5, 9.5],
        [0, 8.0],
      ];
      bodyGroup.add(addShadowMesh(makeLatheVessel(berryPts, 56), berryMat));

      // Raised cream-yellow teardrop strawberry seeds nestled smoothly on outer belly
      const seedGeo = new THREE.SphereGeometry(1.55, 10, 8);
      seedGeo.scale(0.82, 1.38, 0.48);
      for (let row = 0; row < 4; row++) {
        const vY = 17.5 + row * 11.2;
        const rowR = [33.7, 38.2, 38.8, 35.6][row];
        const count = row === 0 ? 10 : 12;
        const phase = row % 2 === 0 ? 0 : Math.PI / count;
        for (let i = 0; i < count; i++) {
          const a = (i / count) * Math.PI * 2 + phase;
          // Keep clean space under the front bow
          if (row === 3 && Math.sin(a) > 0.72) continue;
          const seed = addShadowMesh(seedGeo, yellowMat);
          seed.position.set(Math.cos(a) * rowR, vY, Math.sin(a) * rowR);
          seed.lookAt(Math.cos(a) * (rowR + 10), vY, Math.sin(a) * (rowR + 10));
          bodyGroup.add(seed);
        }
      }

      // Smooth rounded sage-green rim collar wrapping cleanly over the berry lip
      const calyxCollar = makeLatheVessel(
        [
          [24.2, 61.5],
          [29.8, 63.0],
          [32.4, 67.5],
          [29.6, 70.6],
          [26.2, 70.4],
          [24.0, 67.0],
          [24.2, 61.5],
        ],
        48
      );
      bodyGroup.add(addShadowMesh(calyxCollar, leafMat));

      // Scalloped rounded sage-green leaves draping gracefully DOWNWARD over the strawberry shoulder
      const leafCount = 9;
      for (let i = 0; i < leafCount; i++) {
        const a = (i / leafCount) * Math.PI * 2;
        const leaf = new THREE.Shape();
        leaf.moveTo(-12.2, 2.5);
        leaf.quadraticCurveTo(-11.0, -9.5, -2.5, -18.0);
        leaf.quadraticCurveTo(0, -20.5, 2.5, -18.0);
        leaf.quadraticCurveTo(11.0, -9.5, 12.2, 2.5);
        leaf.quadraticCurveTo(0, 6.0, -12.2, 2.5);
        leaf.closePath();

        const lGeo = new THREE.ExtrudeGeometry(leaf, {
          depth: 4.2,
          bevelEnabled: true,
          bevelThickness: 1.5,
          bevelSize: 1.2,
          bevelSegments: 3,
          curveSegments: 16,
        });
        lGeo.translate(0, 0, -2.1);
        const mesh = addShadowMesh(lGeo, leafMat);
        mesh.position.set(Math.cos(a) * 32.0, 66.8, Math.sin(a) * 32.0);
        mesh.rotation.order = 'YXZ';
        mesh.rotation.y = -a + Math.PI / 2;
        mesh.rotation.x = -0.34;
        bodyGroup.add(mesh);
      }

      // Cute chunky butter-yellow front ribbon bow perched cleanly on the draped calyx collar
      const bow = makeCuteBow(yellowMat, 0.84, true);
      bow.position.set(0, 58.2, 38.2);
      bow.scale.set(0.82, 0.78, 0.82);
      bodyGroup.add(bow);

      if (displayName.length > 0) {
        const curved = buildCurvedTextGroup({
          text: displayName,
          radius: 33.8,
          maxArcAngle: 1.05 * tScale,
          maxHeight: 7.2 * tScale,
          depth: tDepth + 1.2,
          material: textMat,
          tiltX: 0.37,
        });
        curved.position.y = 16.5;
        textGroup.add(curved);
      }

      addPastelPens(propsGroup, 12, 13, 106);
      break;
    }

    // -----------------------------------------------------------------------
    // 7. CLOUD & RAINBOW — Puffy white hollow cloud + pastel arching rainbow
    // -----------------------------------------------------------------------
    case 'cloud-rainbow': {
      const cloudMat = bodyMat;
      const rPink = accentMat; // #F4A6B8
      const rPeach = extraMat('#F7BD90', 0.55, 0.03);
      const rYellow = extraMat('#F6E299', 0.55, 0.03);
      const rBlue = extraMat('#94C7E5', 0.55, 0.03);

      // Sleek matte white flat-bottomed cloud hollow cup shell
      const cloudCup = new THREE.Mesh(
        makePastelOvalCup(34.5, 20.5, 26.5, 13.5, 44, 2.2),
        cloudMat
      );
      cloudCup.position.set(0, 3.0, -3.5);
      cloudCup.castShadow = true;
      cloudCup.receiveShadow = true;
      bodyGroup.add(cloudCup);

      // Flat solid floor closing the bottom cleanly at y=0
      const floor = makeRoundedSlab(76, 46, 8.5, 21, cloudMat, 1.5);
      floor.position.set(0, 0, -2.0);
      bodyGroup.add(floor);

      // Puffy rounded cloud lobes wrapping STRICTLY outside the hollow oval cavity!
      const puffs: [number, number, number, number][] = [
        [-36.5, 21.0, -3.0, 17.5],
        [-27.5, 35.5, -13.0, 16.5],
        [-8.0, 40.5, -24.5, 17.0],
        [14.5, 39.0, -23.0, 16.5],
        [33.5, 29.0, -10.5, 16.5],
        [36.5, 18.0, 1.5, 15.5],
        [-35.5, 15.5, 6.0, 15.0],
        [-29.5, 15.0, 12.5, 13.0],
        [29.5, 15.0, 12.5, 13.0],
        [3.0, 25.0, -26.0, 16.0],
      ];
      puffs.forEach(([x, y, z, r]) => {
        const s = addShadowMesh(new THREE.SphereGeometry(r, 24, 18), cloudMat);
        s.scale.set(1.06, 0.94, 0.90);
        s.position.set(x, y, z);
        bodyGroup.add(s);
      });

      // Chunky 4-band pastel arching RAINBOW sculpted cleanly flush on the front face!
      const bands: [number, number, THREE.Material][] = [
        [29.0, 5.8, rPink],
        [23.2, 5.6, rPeach],
        [17.6, 5.4, rYellow],
        [12.2, 5.4, rBlue],
      ];
      bands.forEach(([arcR, thick, mat]) => {
        const pts: THREE.Vector3[] = [];
        for (let i = 0; i <= 24; i++) {
          const a = (i / 24) * Math.PI;
          pts.push(new THREE.Vector3(Math.cos(a) * arcR, 5.8 + Math.sin(a) * arcR, 14.2));
        }
        const archGeo = makeCappedTube(
          new THREE.CatmullRomCurve3(pts),
          32,
          16,
          () => thick * 0.56,
          true,
          true
        );
        archGeo.scale(1.0, 1.0, 1.18);
        const arch = addShadowMesh(archGeo, mat);
        arch.position.z = -1.2;
        bodyGroup.add(arch);
      });

      // Solid watertight white half-disc backing plate tucked behind the rainbow opening
      const rBackShape = new THREE.Shape();
      rBackShape.moveTo(-24.0, 0);
      rBackShape.absarc(0, 0, 24.0, Math.PI, 0, true);
      rBackShape.closePath();
      const rBackGeo = new THREE.ExtrudeGeometry(rBackShape, {
        depth: 5.5,
        bevelEnabled: false,
        curveSegments: 24,
      });
      rBackGeo.translate(0, 6.0, 10.2);
      bodyGroup.add(addShadowMesh(rBackGeo, cloudMat));

      makeNameplate(
        {
          text: displayName,
          maxWidth: 34 * tScale,
          maxHeight: 5.5 * tScale,
          depth: tDepth + 0.55,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: rPink,
          backingMat: darkRecessMat,
          x: 0,
          y: 4.6,
          z: 20.5,
        },
        bodyGroup,
        textGroup
      );

      addPastelPens(propsGroup, 10, 15, 96, 8, -4);
      break;
    }

    // -----------------------------------------------------------------------
    // 8. BALLET TUTU CUP — Dusty-rose pleated skirt + delicate gold tiara rim
    // -----------------------------------------------------------------------
    case 'ballet-tutu': {
      const tutuMat = bodyMat;
      const goldMat = accentMat;
      const blushBaseMat = extraMat('#EBC2C5', 0.62, 0.04);

      // Soft blush cylindrical pedestal foot resting flat at y=0
      const pedPts: [number, number][] = [
        [0, 0],
        [24.5, 0],
        [26.2, 2.2],
        [26.2, 16.5],
        [24.0, 18.0],
        [0, 17.5],
      ];
      bodyGroup.add(addShadowMesh(makeLatheVessel(pedPts, 48), blushBaseMat));

      // Pleated flaring ballet tutu skirt hollow cup (tight waist at top, graceful ruffled flare below!)
      const pleatCount = 22;
      const tutuGeo = makeSculptedCupGeometry({
        height: 55.0,
        floorY: 4.0,
        vSteps: 26,
        tSteps: pleatCount * 4,
        lipLift: 1.1,
        outerRadiusAt: (v, th) => {
          const flare = 43.0 - Math.pow(v, 0.78) * 20.2;
          const waveDepth = (1 - v * 0.55) * 3.8;
          const wave = Math.cos(th * pleatCount) * waveDepth;
          return flare + wave;
        },
        innerRadiusAt: (v) => 17.8 + (1 - v) * 2.5,
      });
      const tutu = addShadowMesh(tutuGeo, tutuMat);
      tutu.position.y = 14.5;
      bodyGroup.add(tutu);

      // Delicate warm-gold tiara ring + 5 graceful scalloped arches with pearl ball finials!
      const tiaraBase = addShadowMesh(
        makeLatheVessel(
          [
            [21.6, 67.5],
            [24.2, 68.2],
            [24.2, 71.2],
            [21.6, 71.8],
            [21.6, 67.5],
          ],
          48
        ),
        goldMat
      );
      bodyGroup.add(tiaraBase);

      const archCount = 6;
      for (let i = 0; i < archCount; i++) {
        const a0 = (i / archCount) * Math.PI * 2;
        const a1 = ((i + 1) / archCount) * Math.PI * 2;
        const aMid = (a0 + a1) * 0.5;
        const peakH = i % 2 === 0 ? 82.8 : 79.2;
        const archPts = [0, 0.25, 0.5, 0.75, 1].map((t) => {
          const a = a0 + (a1 - a0) * t;
          const h = 70.2 + Math.sin(t * Math.PI) * (peakH - 70.2);
          return new THREE.Vector3(Math.cos(a) * 23.4, h, Math.sin(a) * 23.4);
        });
        bodyGroup.add(
          addShadowMesh(
            makeCappedTube(new THREE.CatmullRomCurve3(archPts), 18, 10, () => 1.5),
            goldMat
          )
        );
        const pearl = addShadowMesh(new THREE.SphereGeometry(2.2, 14, 12), goldMat);
        pearl.position.set(Math.cos(aMid) * 23.4, peakH + 1.2, Math.sin(aMid) * 23.4);
        bodyGroup.add(pearl);
      }

      if (displayName.length > 0) {
        const curved = buildCurvedTextGroup({
          text: displayName,
          radius: 26.2,
          maxArcAngle: 1.15 * tScale,
          maxHeight: 6.5 * tScale,
          depth: tDepth + 0.5,
          material: textMat,
        });
        curved.position.y = 8.5;
        textGroup.add(curved);
      }

      addPastelPens(propsGroup, 19, 10, 102);
      break;
    }

    // -----------------------------------------------------------------------
    // 9. BUNNY MEADOW CUP — Oat-cream rounded cup + tall pink-lined ears + face
    // -----------------------------------------------------------------------
    case 'bunny-cup': {
      const pinkMat = accentMat;
      const eyeMat = extraMat('#6D4F3B', 0.48, 0.04);

      // Plump oat-cream rounded bunny cup
      const bunnyPts: [number, number][] = [
        [0, 0],
        [24.5, 0],
        [30.0, 3.0],
        [34.5, 11.5],
        [36.0, 23.5],
        [35.2, 37.5],
        [32.5, 50.5],
        [29.2, 59.5],
        [26.5, 62.2],
        [24.0, 62.0],
        [22.2, 59.2],
        [24.5, 42.0],
        [24.2, 18.0],
        [20.5, 8.8],
        [0, 7.6],
      ];
      bodyGroup.add(addShadowMesh(makeLatheVessel(bunnyPts, 52), bodyMat));

      // Two tall sculpted pastel-pink-lined bunny ears hugging the back rim cleanly
      for (const side of [-1, 1] as const) {
        const earShape = new THREE.Shape();
        earShape.moveTo(-6.2, 0);
        earShape.bezierCurveTo(-9.5, 16, -9.8, 38, 0, 44.5);
        earShape.bezierCurveTo(9.8, 38, 9.5, 16, 6.2, 0);
        earShape.closePath();

        const earGeo = new THREE.ExtrudeGeometry(earShape, {
          depth: 4.5,
          bevelEnabled: true,
          bevelThickness: 2.0,
          bevelSize: 1.5,
          bevelSegments: 3,
          curveSegments: 18,
        });
        earGeo.translate(0, 0, -2.25);
        const ear = addShadowMesh(earGeo, bodyMat);
        ear.position.set(side * 12.2, 54.0, -21.5);
        ear.rotation.set(0.06, side * -0.10, side * -0.04);
        bodyGroup.add(ear);

        // Tall pastel-pink inner ear concavity panel
        const innerShape = new THREE.Shape();
        innerShape.moveTo(-3.6, 3.0);
        innerShape.bezierCurveTo(-5.8, 16, -5.8, 32, 0, 36.8);
        innerShape.bezierCurveTo(5.8, 32, 5.8, 16, 3.6, 3.0);
        innerShape.closePath();
        const inGeo = new THREE.ExtrudeGeometry(innerShape, {
          depth: 2.2,
          bevelEnabled: true,
          bevelThickness: 0.7,
          bevelSize: 0.5,
          bevelSegments: 2,
          curveSegments: 14,
        });
        inGeo.translate(0, 0, -1.1);
        const inner = addShadowMesh(inGeo, pinkMat);
        inner.position.set(side * 12.2, 54.0, -18.0);
        inner.rotation.set(0.06, side * -0.10, side * -0.04);
        bodyGroup.add(inner);

        // Cute tiny rounded button eyes
        const eye = addShadowMesh(new THREE.SphereGeometry(2.15, 14, 12), eyeMat);
        eye.position.set(side * 9.8, 37.5, 33.4);
        bodyGroup.add(eye);

        // Soft rosy cheeks
        const cheekGeo = new THREE.SphereGeometry(3.4, 14, 10);
        cheekGeo.scale(1.25, 0.72, 0.48);
        const cheek = addShadowMesh(cheekGeo, pinkMat);
        cheek.position.set(side * 16.5, 32.2, 31.8);
        cheek.rotation.y = side * 0.42;
        bodyGroup.add(cheek);
      }

      // Cute pink button nose right in the center
      const noseGeo = new THREE.SphereGeometry(2.5, 14, 12);
      noseGeo.scale(1.18, 0.85, 0.72);
      const nose = addShadowMesh(noseGeo, pinkMat);
      nose.position.set(0, 33.4, 35.6);
      bodyGroup.add(nose);

      if (displayName.length > 0) {
        const curved = buildCurvedTextGroup({
          text: displayName,
          radius: 34.6,
          maxArcAngle: 1.05 * tScale,
          maxHeight: 7.2 * tScale,
          depth: tDepth + 0.9,
          material: textMat,
          tiltX: 0.12,
        });
        curved.position.y = 13.5;
        textGroup.add(curved);
      }

      addPastelPens(propsGroup, 10, 9, 104, 0, -2);
      break;
    }

    // -----------------------------------------------------------------------
    // 10. DAISY BLOOM CUP — White petals framing open butter-yellow center well
    // -----------------------------------------------------------------------
    case 'daisy-bloom': {
      const petalMat = bodyMat;
      const yellowMat = accentMat;
      const leafMat = extraMat('#9DB796', 0.62, 0.03);

      // Sturdy sage-green stem pedestal sitting flat at y=0
      const stemPts: [number, number][] = [
        [0, 0],
        [23.5, 0],
        [24.8, 2.0],
        [18.0, 9.5],
        [15.8, 24.0],
        [18.5, 36.0],
        [0, 36.0],
      ];
      bodyGroup.add(addShadowMesh(makeLatheVessel(stemPts, 40), leafMat));

      // Two wide lush rounded sage leaves cradling the bloom upward!
      for (const side of [-1, 1] as const) {
        const leaf = new THREE.Shape();
        leaf.moveTo(0, 0);
        leaf.bezierCurveTo(side * 12, 6, side * 32, 16, side * 38, 24);
        leaf.bezierCurveTo(side * 34, 6, side * 18, -4, 0, -5);
        leaf.closePath();

        const lGeo = new THREE.ExtrudeGeometry(leaf, {
          depth: 6.2,
          bevelEnabled: true,
          bevelThickness: 2.0,
          bevelSize: 1.5,
          bevelSegments: 3,
          curveSegments: 16,
        });
        lGeo.translate(0, 0, -3.1);
        const leafMesh = addShadowMesh(lGeo, leafMat);
        leafMesh.position.set(side * 4.5, 7.2, 0);
        leafMesh.rotation.y = side * -0.18;
        bodyGroup.add(leafMesh);
      }

      // Open butter-yellow hollow center pen cup (unmistakably open, wide & deep!)
      const centerCupPts: [number, number][] = [
        [0, 24.0],
        [21.0, 24.0],
        [25.5, 32.0],
        [26.2, 47.0],
        [24.4, 56.5],
        [22.0, 58.0],
        [19.4, 56.0],
        [19.8, 43.0],
        [19.0, 32.0],
        [0, 31.0],
      ];
      bodyGroup.add(addShadowMesh(makeLatheVessel(centerCupPts, 48), yellowMat));

      // 12 plump sculpted white daisy petals radiating outward completely outside the inner cavity!
      const petalCount = 12;
      for (let i = 0; i < petalCount; i++) {
        const a = (i / petalCount) * Math.PI * 2;
        const pShape = new THREE.Shape();
        pShape.moveTo(0, -6.8);
        pShape.bezierCurveTo(10.0, -11.6, 26.5, -11.2, 31.0, 0);
        pShape.bezierCurveTo(26.5, 11.2, 10.0, 11.6, 0, 6.8);
        pShape.closePath();

        const pGeo = new THREE.ExtrudeGeometry(pShape, {
          depth: 4.8,
          bevelEnabled: true,
          bevelThickness: 2.6,
          bevelSize: 1.8,
          bevelSegments: 3,
          curveSegments: 16,
        });
        pGeo.rotateX(-Math.PI / 2);
        pGeo.translate(25.4, 0, 0); // bevel bottom edge anchored in outer yellow wall (25.5..26.2), completely clear of inner bore (19.4)!
        const petal = addShadowMesh(pGeo, petalMat);
        petal.position.set(0, 40.0 + (i % 2 === 0 ? 1.6 : -0.6), 0);
        petal.rotation.order = 'YXZ';
        petal.rotation.y = a;
        petal.rotation.z = 0.28; // graceful upward cupped flower bloom!
        bodyGroup.add(petal);
      }

      if (displayName.length > 0) {
        const curved = buildCurvedTextGroup({
          text: displayName,
          radius: 22.0,
          maxArcAngle: 1.1 * tScale,
          maxHeight: 5.5 * tScale,
          depth: tDepth + 1.0,
          material: textMat,
          tiltX: -0.72,
        });
        curved.position.y = 4.6;
        textGroup.add(curved);
      }

      addPastelPens(propsGroup, 35, 9, 82);
      break;
    }

    default:
      return false;
  }

  return true;
}
