import * as THREE from 'three';
import { PenHolderConfig } from '../types';
import { buildCurvedTextGroup } from './textBuilder';
import {
  BuildMaterials,
  addShadows,
  makeHollowExtrude,
  makeNameplate,
  makePenProp,
} from './modelHelpers';

function orientAlong(obj: THREE.Object3D, origin: THREE.Vector3, dir: THREE.Vector3) {
  const unit = dir.clone().normalize();
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), unit);
  obj.position.copy(origin);
}

/**
 * Builds a smooth, continuous variable-radius organic tube along a curve.
 * Optionally scales cross-section in X/Y/Z and caps ends cleanly.
 */
function makeVariableTubeGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radialSegments: number,
  radiusAt: (t: number, theta: number) => number,
  capStart = true,
  capEnd = true
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const uvs: number[] = [];
  const indices: number[] = [];

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];

    for (let j = 0; j <= radialSegments; j++) {
      const v = j / radialSegments;
      const theta = v * Math.PI * 2;
      const r = radiusAt(t, theta);
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);

      positions.push(
        p.x + r * (cos * N.x + sin * B.x),
        p.y + r * (cos * N.y + sin * B.y),
        p.z + r * (cos * N.z + sin * B.z)
      );
      uvs.push(t, v);
    }
  }

  const stride = radialSegments + 1;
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
    uvs.push(t, 0.5);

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
  geo.setAttribute('uv', new THREE.Float32BufferAttribute(uvs, 2));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a watertight HOLLOW vessel along a curved path (outer wall + rounded lip + deep inner bore).
 * Guarantees zero solid mesh ever pokes inside the pen opening.
 */
function makeHollowCurvedTubeGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radialSegments: number,
  outerRadiusAt: (t: number, theta: number) => number,
  wallThicknessAt: (t: number) => number,
  bottomCapT = 0
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const indices: number[] = [];
  const stride = radialSegments + 1;

  // Build ring profile: outer (0..T), rounded lip, inner (T..floor), inner floor center
  const sampleRing = (i: number, radiusFn: (theta: number) => number) => {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const r = Math.max(0.8, radiusFn(theta));
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      positions.push(
        p.x + r * (cos * N.x + sin * B.x),
        p.y + r * (cos * N.y + sin * B.y),
        p.z + r * (cos * N.z + sin * B.z)
      );
    }
  };

  // Ring 0..tubularSegments: outer wall
  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    sampleRing(i, (th) => outerRadiusAt(t, th));
  }

  // Top rim bevel ring (slight inward lip at t=1)
  const topOuterRing = tubularSegments;
  const topLipRing = tubularSegments + 1;
  {
    const t = 1;
    const p = curve.getPointAt(t);
    const N = frames.normals[tubularSegments];
    const B = frames.binormals[tubularSegments];
    const tang = frames.tangents[tubularSegments];
    const wt = wallThicknessAt(1);
    for (let j = 0; j <= radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const r = Math.max(1.2, outerRadiusAt(1, theta) - wt * 0.5);
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      positions.push(
        p.x + r * (cos * N.x + sin * B.x) + tang.x * 1.1,
        p.y + r * (cos * N.y + sin * B.y) + tang.y * 1.1,
        p.z + r * (cos * N.z + sin * B.z) + tang.z * 1.1
      );
    }
  }

  // Inner wall rings descending from tubularSegments down to floorIdx
  const floorIdx = Math.max(1, Math.min(tubularSegments - 1, Math.round(bottomCapT * tubularSegments)));
  const innerStartRing = topLipRing + 1;
  const innerSteps = tubularSegments - floorIdx;
  for (let k = 0; k <= innerSteps; k++) {
    const i = tubularSegments - k;
    const t = i / tubularSegments;
    const wt = wallThicknessAt(t);
    sampleRing(i, (th) => Math.max(1.4, outerRadiusAt(t, th) - wt));
  }

  // Stitch outer wall (outward winding: B x T = +N)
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

  // Stitch top lip (outer -> lip -> inner top; outward normal +T)
  for (let j = 0; j < radialSegments; j++) {
    const o1 = topOuterRing * stride + j;
    const o2 = topOuterRing * stride + j + 1;
    const l1 = topLipRing * stride + j;
    const l2 = topLipRing * stride + j + 1;
    const i1 = innerStartRing * stride + j;
    const i2 = innerStartRing * stride + j + 1;
    indices.push(o1, o2, l1);
    indices.push(l1, o2, l2);
    indices.push(l1, l2, i1);
    indices.push(i1, l2, i2);
  }

  // Stitch inner wall (facing inward into bore: B x (-T) = -N)
  for (let k = 0; k < innerSteps; k++) {
    const rA = innerStartRing + k;
    const rB = innerStartRing + k + 1;
    for (let j = 0; j < radialSegments; j++) {
      const a = rA * stride + j;
      const b = rB * stride + j;
      const c = rB * stride + (j + 1);
      const d = rA * stride + (j + 1);
      indices.push(a, d, b);
      indices.push(b, d, c);
    }
  }

  // Cap bottom outer (t=0, outward normal -T) and inner floor (facing up into bore, +T)
  const baseCenterIdx = positions.length / 3;
  const p0 = curve.getPointAt(0);
  positions.push(p0.x, p0.y, p0.z);
  for (let j = 0; j < radialSegments; j++) {
    indices.push(baseCenterIdx, j + 1, j);
  }

  const floorCenterIdx = positions.length / 3;
  const pFloor = curve.getPointAt(floorIdx / tubularSegments);
  positions.push(pFloor.x, pFloor.y, pFloor.z);
  const floorRing = innerStartRing + innerSteps;
  for (let j = 0; j < radialSegments; j++) {
    indices.push(floorCenterIdx, floorRing * stride + j, floorRing * stride + j + 1);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a smooth watertight hollow vessel of revolution from a [r, y] profile
 * starting at bottom center (r=0) -> outer wall -> rounded lip -> inner wall -> inner floor center.
 */
function makeLatheVessel(points: [number, number][], segments = 40): THREE.LatheGeometry {
  const vecs = points.map(([r, y]) => new THREE.Vector2(Math.max(0, r), y));
  const geo = new THREE.LatheGeometry(vecs, segments);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Builds a sleek rounded stadium/pill pedestal slab using a true ellipse/stadium shape.
 */
function makeStadiumSlab(
  width: number,
  depth: number,
  height: number,
  mat: THREE.Material,
  bevel = 1.0
): THREE.Mesh {
  const r = depth / 2;
  const straight = Math.max(0, (width - depth) / 2);
  const s = new THREE.Shape();
  s.absarc(-straight, 0, r, Math.PI / 2, (Math.PI * 3) / 2, false);
  s.absarc(straight, 0, r, -Math.PI / 2, Math.PI / 2, false);
  s.closePath();

  const geo = new THREE.ExtrudeGeometry(s, {
    depth: Math.max(1, height - bevel * 2),
    bevelEnabled: bevel > 0,
    bevelThickness: bevel,
    bevelSize: bevel * 0.85,
    bevelSegments: 3,
    curveSegments: 28,
  });
  geo.rotateX(-Math.PI / 2);
  geo.translate(0, bevel, 0);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}

/**
 * Builds an open hollow cylinder tube oriented from `start` to `end` with a deep dark bore inside.
 */
function makeOpenVesselTube(
  start: THREE.Vector3,
  end: THREE.Vector3,
  outerR: number,
  innerR: number,
  wallMat: THREE.Material,
  darkMat: THREE.Material,
  lipBevel = 0.65
): THREE.Group {
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = Math.max(6, dir.length());
  const g = new THREE.Group();

  const outerShape = new THREE.Shape();
  outerShape.absarc(0, 0, outerR, 0, Math.PI * 2, false);
  const innerHole = new THREE.Path();
  innerHole.absarc(0, 0, innerR, 0, Math.PI * 2, true);
  const tubeGeo = makeHollowExtrude(outerShape, innerHole, len, lipBevel);
  const tube = new THREE.Mesh(tubeGeo, wallMat);
  tube.castShadow = true;
  tube.receiveShadow = true;
  g.add(tube);

  // Dark inner bore liner running deep inside so the hole reads unmistakably hollow from all angles
  const linerLen = Math.max(4, len - 2.0);
  const linerGeo = new THREE.CylinderGeometry(innerR + 0.08, innerR + 0.08, linerLen, 24, 1, true);
  const linerMat = darkMat.clone();
  linerMat.side = THREE.BackSide;
  const liner = new THREE.Mesh(linerGeo, linerMat);
  liner.position.y = linerLen / 2 + 1.0;
  g.add(liner);

  const floor = new THREE.Mesh(new THREE.CylinderGeometry(innerR + 0.1, innerR + 0.1, 1.5, 20), darkMat);
  floor.position.y = 1.6;
  g.add(floor);

  orientAlong(g, start, dir);
  return g;
}

/**
 * Builds curved raised text that hugs an elliptical plinth edge flush with zero floating gap.
 */
function addStadiumFrontName(
  text: string,
  width: number,
  depth: number,
  yCenter: number,
  tDepth: number,
  tScale: number,
  labelStyle: 'raised' | 'framed',
  bodyMat: THREE.Material,
  darkMat: THREE.Material,
  textMat: THREE.Material,
  bodyGroup: THREE.Group,
  textGroup: THREE.Group
) {
  const maxW = Math.max(30, width * 0.62) * tScale;
  makeNameplate(
    {
      text,
      maxWidth: maxW,
      maxHeight: 5.8 * tScale,
      depth: tDepth + 0.55,
      labelStyle,
      textMat,
      frameMat: bodyMat,
      backingMat: darkMat,
      x: 0,
      y: yCenter,
      z: depth / 2 + 0.5,
    },
    bodyGroup,
    textGroup
  );
}

/**
 * Builds a kidney-bean 2D THREE.Shape (concave hilum facing +X when side=-1, -X when side=+1).
 */
function makeKidneyShape(scaleX: number, scaleY: number, hilumSign: 1 | -1): THREE.Shape {
  const s = new THREE.Shape();
  const steps = 48;
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * Math.PI * 2;
    const cx = Math.cos(a);
    const cy = Math.sin(a);
    // Indent the inner facing edge (where cx * hilumSign > 0) sharply like a real bean hilum
    const hilumPush = Math.max(0, cx * hilumSign);
    const indent = Math.pow(hilumPush, 2.2) * Math.exp(-cy * cy * 4.5) * 0.62;
    // Slight bean bulge on the back edge
    const bulge = Math.max(0, -cx * hilumSign) * 0.14;
    const rx = (cx * (1 - indent + bulge) + hilumSign * -0.05) * scaleX;
    const ry = cy * scaleY;
    if (i === 0) s.moveTo(rx, ry);
    else s.lineTo(rx, ry);
  }
  s.closePath();
  return s;
}

/**
 * Builds the 10 anatomical organ-shaped pen holders matching the approved reference grid,
 * each with real unobstructed hollow pen cavities and flush lower-wall custom lettering.
 */
export function buildOrganHolderModel(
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

  const extraMat = (color: string, roughness = 0.62, metalness = 0.05) => {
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

  // Ensure cloned BackSide liner materials get tracked for clean disposal
  const trackChildMats = (obj: THREE.Object3D) => {
    obj.traverse((c) => {
      const m = (c as THREE.Mesh).material;
      if (m && !Array.isArray(m) && !materials.includes(m)) {
        materials.push(m);
      }
    });
  };

  switch (config.profile) {
    // -----------------------------------------------------------------------
    // 1. ANATOMICAL HEART — Tapered crimson heart, aortic arch + 4 open hollow vessels
    // -----------------------------------------------------------------------
    case 'organ-heart': {
      const heartMat = bodyMat;
      const vesselMat = accentMat;

      // Sleek low curved plinth cradling the pointed apex cleanly for flat 3D printing
      const baseR = 23;
      const plinth = addShadowMesh(new THREE.CylinderGeometry(baseR, baseR + 1.2, 8.5, 40), vesselMat);
      plinth.position.y = 4.25;
      bodyGroup.add(plinth);

      // Tapered anatomical heart body via LatheGeometry (pointed rounded apex at bottom, broad top)
      const ventGeo = makeLatheVessel(
        [
          [0, 6],
          [8, 8],
          [16, 15],
          [24, 28],
          [28, 42],
          [26.5, 55],
          [21, 63],
          [12, 65],
          [0, 63],
        ],
        38
      );
      ventGeo.scale(0.96, 1.0, 0.80);
      const vent = addShadowMesh(ventGeo, heartMat);
      vent.position.set(1, 0, 0);
      vent.rotation.z = 0.24; // tilt apex subtly toward viewer's right (+X)
      bodyGroup.add(vent);

      // Rounded left ventricle bulge on right-front (+X, +Z) for rich sculpted volume
      const lv = addShadowMesh(new THREE.SphereGeometry(20, 26, 20), heartMat);
      lv.scale.set(0.92, 1.22, 0.88);
      lv.position.set(6, 36, 3);
      lv.rotation.z = 0.28;
      bodyGroup.add(lv);

      // Right atrium lobe on viewer's left (-X)
      const ra = addShadowMesh(new THREE.SphereGeometry(16, 22, 18), heartMat);
      ra.scale.set(0.88, 1.05, 0.82);
      ra.position.set(-16, 46, 0);
      bodyGroup.add(ra);

      // Tucked left auricle ear-flap hugging the upper right shoulder (+X)
      const auricleCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(10, 56, 8),
        new THREE.Vector3(19, 54, 12),
        new THREE.Vector3(24, 48, 8),
      ]);
      bodyGroup.add(
        addShadowMesh(
          makeVariableTubeGeometry(auricleCurve, 16, 12, (t) => 5.5 + Math.sin(t * Math.PI) * 3.0),
          heartMat
        )
      );

      // Subtle diagonal coronary artery / interventricular groove wrapping the front face
      const coronaryCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4, 59, 17.5),
        new THREE.Vector3(-2, 46, 22.8),
        new THREE.Vector3(4, 30, 20.5),
        new THREE.Vector3(12, 15, 13.5),
      ]);
      bodyGroup.add(
        addShadowMesh(
          makeVariableTubeGeometry(coronaryCurve, 22, 10, (t) => 2.0 + (1 - t) * 1.1),
          vesselMat
        )
      );

      // Iconic curved AORTIC ARCH sweeping over the crown from center-front to back-left
      const archCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-2, 58, 2),
        new THREE.Vector3(-4, 76, 0),
        new THREE.Vector3(2, 82, -2),
        new THREE.Vector3(10, 75, -5),
        new THREE.Vector3(12, 58, -8),
      ]);
      bodyGroup.add(
        addShadowMesh(
          makeVariableTubeGeometry(archCurve, 28, 16, () => 8.2),
          heartMat
        )
      );

      // Right-side horizontal pulmonary trunk stubs emerging on viewer's right (+X)
      for (const py of [58, 63]) {
        const stub = makeOpenVesselTube(
          new THREE.Vector3(12, py, -3),
          new THREE.Vector3(28, py + 1, -2),
          4.8,
          2.9,
          heartMat,
          darkRecessMat,
          0.45
        );
        bodyGroup.add(stub);
      }

      // 4 REAL, UNOBSTRUCTED OPEN HOLLOW VESSEL SOCKETS rising CLEAR above the heart mass!
      // Note: each tube starts at the upper crest so NO solid red sphere ever blocks the pen mouth!
      const vessels: {
        start: THREE.Vector3;
        end: THREE.Vector3;
        oR: number;
        iR: number;
        penHex: string;
        clipHex: string;
        penLen: number;
      }[] = [
        // Superior vena cava (viewer's far left, tilted slightly left)
        {
          start: new THREE.Vector3(-17, 50, -1),
          end: new THREE.Vector3(-24, 83, 0),
          oR: 9.2,
          iR: 6.4,
          penHex: '#181C22',
          clipHex: '#CBD5E1',
          penLen: 66,
        },
        // Brachiocephalic / left arch branch
        {
          start: new THREE.Vector3(-6, 70, 0),
          end: new THREE.Vector3(-9, 92, 1),
          oR: 6.4,
          iR: 4.3,
          penHex: '#334155',
          clipHex: '#E2E8F0',
          penLen: 46,
        },
        // Left common carotid / center arch branch
        {
          start: new THREE.Vector3(3, 72, -1),
          end: new THREE.Vector3(4, 94, -1),
          oR: 6.4,
          iR: 4.3,
          penHex: '#64748B',
          clipHex: '#CBD5E1',
          penLen: 46,
        },
        // Pulmonary artery / right-side wide socket
        {
          start: new THREE.Vector3(14, 54, 1),
          end: new THREE.Vector3(21, 79, 2),
          oR: 8.6,
          iR: 5.9,
          penHex: '#1E293B',
          clipHex: '#E2E8F0',
          penLen: 60,
        },
      ];

      vessels.forEach((v, idx) => {
        const sleeve = makeOpenVesselTube(v.start, v.end, v.oR, v.iR, idx === 0 ? vesselMat : heartMat, darkRecessMat, 0.55);
        trackChildMats(sleeve);
        bodyGroup.add(sleeve);

        const dir = new THREE.Vector3().subVectors(v.end, v.start).normalize();
        const pen = makePenProp(v.penHex, v.clipHex, v.penLen, Math.min(3.6, v.iR - 0.65), idx === 1);
        orientAlong(pen, v.start.clone().addScaledVector(dir, 5), dir);
        propsGroup.add(pen);
      });

      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR - 0.3,
        maxArcAngle: 1.55,
        maxHeight: 5.2 * tScale,
        depth: tDepth + 0.6,
        material: textMat,
      });
      curvedText.position.y = 4.4;
      textGroup.add(curvedText);
      break;
    }

    // -----------------------------------------------------------------------
    // 2. BRAIN CORTEX CUP — Dense serpentine winding gyri folds + huge open top cup
    // -----------------------------------------------------------------------
    case 'organ-brain': {
      const brainMat = bodyMat;
      const creamMat = accentMat;

      // Grounded cream brainstem oval pedestal (clean stadium base like image)
      const baseW = 58;
      const baseD = 42;
      bodyGroup.add(makeStadiumSlab(baseW, baseD, 13, creamMat, 1.1));

      // TRUE HOLLOW oval cup shell — inner cavity completely open & deep from y=14 to y=68!
      const outerBrainShape = new THREE.Shape();
      outerBrainShape.absellipse(0, 0, 31, 26, 0, Math.PI * 2, false, 0);
      const innerBrainHole = new THREE.Path();
      innerBrainHole.absellipse(0, 0, 21.5, 16.5, 0, Math.PI * 2, true, 0);
      const coreCupGeo = makeHollowExtrude(outerBrainShape, innerBrainHole, 52, 2.2);
      const coreCup = addShadowMesh(coreCupGeo, brainMat);
      coreCup.position.y = 12;
      bodyGroup.add(coreCup);

      // Matte dark interior lining so the open cavity reads super deep and roomy
      const wellFloorGeo = new THREE.CylinderGeometry(1, 1, 2.5, 32);
      wellFloorGeo.scale(21.2, 1, 16.2);
      const wellFloor = addShadowMesh(wellFloorGeo, darkRecessMat);
      wellFloor.position.y = 14.5;
      bodyGroup.add(wellFloor);

      // Sculpted brain hemisphere outer dome shell (slightly indented at longitudinal midline x=0)
      // Built as dense winding serpentine GYRI worm-tubes wrapping the OUTER shell ONLY (never entering the hole!)
      const seededRand = (seed: number) => {
        const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
        return x - Math.floor(x);
      };

      const projectToBrainSurface = (theta: number, phi: number, bump = 0): THREE.Vector3 => {
        // phi: 0 at bottom base (y~16), PI/2 at widest belly (y~40), ~1.18*PI/2 at top crown rim (y~62)
        const baseRX = 35.5 + bump;
        const baseRZ = 30.0 + bump;
        const sinP = Math.sin(phi);
        const y = 40 - Math.cos(phi) * 26.5;
        let x = Math.cos(theta) * baseRX * sinP;
        let z = Math.sin(theta) * baseRZ * sinP;
        // Subtle longitudinal fissure groove down the center front & back (x ≈ 0)
        const fissure = Math.exp(-(x * x) / 36) * 3.8;
        z *= 1 - fissure * 0.035;
        // Keep strictly outside inner opening rim
        const normR = Math.hypot(x / 23.5, z / 18.5);
        if (y > 54 && normR < 1.08) {
          x *= 1.08 / normR;
          z *= 1.08 / normR;
        }
        return new THREE.Vector3(x, y, z);
      };

      // Two hemispheres: left (-PI/2 to PI/2 via +X/+Z/-Z) and right
      const foldCount = 34;
      for (let i = 0; i < foldCount; i++) {
        const side = i < foldCount / 2 ? 1 : -1;
        const localIdx = i % (foldCount / 2);
        const basePhi = 0.62 + (localIdx / (foldCount / 2 - 1)) * 1.56;
        const baseThetaStart = side > 0 ? -1.42 + seededRand(i * 3.1) * 0.35 : Math.PI - 1.42 + seededRand(i * 3.1) * 0.35;
        const sweep = (0.75 + seededRand(i * 7.3) * 0.95) * (localIdx % 2 === 0 ? 1 : 0.85);
        const dir = seededRand(i * 5.7) > 0.5 ? 1 : -1;

        const pts: THREE.Vector3[] = [];
        const samples = 9;
        for (let k = 0; k <= samples; k++) {
          const t = k / samples;
          const th = baseThetaStart + t * sweep * dir;
          const ph = THREE.MathUtils.clamp(
            basePhi + Math.sin(t * Math.PI * 2.5 + i * 1.7) * 0.22,
            0.52,
            2.26
          );
          // Clamp away from exact midline fissure so left & right lobes look distinct
          const p = projectToBrainSurface(th, ph, 1.2 + Math.sin(t * Math.PI) * 1.4);
          if (Math.abs(p.x) < 2.2) p.x = side * 2.2;
          pts.push(p);
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const radius = 4.2 + seededRand(i * 11.1) * 1.4;
        bodyGroup.add(addShadowMesh(makeVariableTubeGeometry(curve, 18, 9, () => radius, true, true), brainMat));
      }

      // Extra rounded organic rim coils framing the top edge without blocking the open well
      for (let i = 0; i < 16; i++) {
        const a0 = (i / 16) * Math.PI * 2;
        const pts: THREE.Vector3[] = [];
        for (let k = 0; k <= 4; k++) {
          const t = k / 4;
          const a = a0 + (t - 0.5) * 0.52;
          const wiggle = Math.sin(t * Math.PI * 2 + i) * 1.8;
          pts.push(
            new THREE.Vector3(
              Math.cos(a) * (27.5 + wiggle),
              62 + Math.sin(t * Math.PI) * 2.5,
              Math.sin(a) * (22.5 + wiggle * 0.85)
            )
          );
        }
        bodyGroup.add(addShadowMesh(makeVariableTubeGeometry(new THREE.CatmullRomCurve3(pts), 12, 9, () => 4.1, true, true), brainMat));
      }

      addStadiumFrontName(
        displayName,
        baseW,
        baseD,
        6.8,
        tDepth,
        tScale,
        config.labelStyle,
        brainMat,
        darkRecessMat,
        textMat,
        bodyGroup,
        textGroup
      );

      // 3 sleek rose-gold/cream pens sitting visibly INSIDE the wide deep hollow well
      const p1 = makePenProp('#E8C3B9', '#CBD5E1', 102, 3.8);
      p1.position.set(-10, 18, -3);
      p1.rotation.set(-0.08, 0.2, 0.14);
      const p2 = makePenProp('#FDE68A', '#94A3B8', 106, 3.8);
      p2.position.set(1, 18, -5);
      p2.rotation.set(-0.06, 0, -0.04);
      const p3 = makePenProp('#E8C3B9', '#64748B', 98, 3.7, true);
      p3.position.set(11, 18, 2);
      p3.rotation.set(0.06, -0.2, -0.15);
      propsGroup.add(p1, p2, p3);
      break;
    }

    // -----------------------------------------------------------------------
    // 3. TWIN LUNGS & TRACHEA — Sculpted hollow teardrop lungs + ribbed Y-trachea
    // -----------------------------------------------------------------------
    case 'organ-lungs': {
      const pinkMat = bodyMat;
      const creamMat = accentMat;

      // Slim low rounded cream connecting base (keeps clean desk silhouette from image)
      const baseW = 78;
      const baseD = 36;
      bodyGroup.add(makeStadiumSlab(baseW, baseD, 8.5, creamMat, 1.0));

      // Central ribbed cream TRACHEA with clean Y-bifurcation bronchi connecting into each lung!
      const trachea = makeOpenVesselTube(
        new THREE.Vector3(0, 34, -2),
        new THREE.Vector3(0, 88, -2),
        7.8,
        5.0,
        creamMat,
        darkRecessMat,
        0.55
      );
      trackChildMats(trachea);
      bodyGroup.add(trachea);

      // Clean rounded horizontal tracheal cartilage rings
      for (let i = 0; i < 8; i++) {
        const ring = addShadowMesh(new THREE.TorusGeometry(8.1, 1.15, 8, 24), creamMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 44 + i * 5.6, -2);
        bodyGroup.add(ring);
      }

      // Twin sculpted HOLLOW teardrop lung cups — completely OPEN deep top openings!
      for (const side of [-1, 1]) {
        // Y-bronchus branch smoothly entering the inner wall of each lung lobe
        const bronchusCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 1.5, 42, -2),
          new THREE.Vector3(side * 9, 34, -1.5),
          new THREE.Vector3(side * 18, 29, 0),
        ]);
        bodyGroup.add(
          addShadowMesh(
            makeVariableTubeGeometry(bronchusCurve, 16, 12, (t) => 5.6 - t * 0.6),
            creamMat
          )
        );
        // Subtle bronchial ring ridges
        for (let r = 0; r < 2; r++) {
          const bp = bronchusCurve.getPointAt(0.32 + r * 0.3);
          const bt = bronchusCurve.getTangentAt(0.32 + r * 0.3);
          const bRing = addShadowMesh(new THREE.TorusGeometry(5.8, 0.95, 8, 18), creamMat);
          orientAlong(bRing, bp, bt);
          bRing.rotateX(Math.PI / 2);
          bodyGroup.add(bRing);
        }

        // True hollow organic teardrop lung built with LatheGeometry — wider at bottom, slanted open top!
        // Note: NO solid sphere inside anywhere, so the ENTIRE cavity is open for pens!
        const lungGeo = makeLatheVessel(
          [
            [0, 6],
            [15.5, 6],
            [20.5, 11],
            [21.8, 22],
            [20.2, 38],
            [16.8, 56],
            [14.0, 66],
            [12.2, 67.5],
            [10.2, 65.5],
            [12.2, 50],
            [14.2, 24],
            [12.5, 11],
            [0, 10],
          ],
          36
        );
        lungGeo.scale(1.06, 1.0, 0.86);
        const lung = addShadowMesh(lungGeo, pinkMat);
        lung.position.set(side * 27, 0, 0);
        // Slight outward lean on the outer flank just like natural anatomical lungs
        lung.rotation.z = side * -0.09;
        bodyGroup.add(lung);

        // Dark deep interior bottom disc matching the open cavity floor
        const wellDark = addShadowMesh(new THREE.CylinderGeometry(12.2, 12.2, 1.8, 24), darkRecessMat);
        wellDark.scale.set(1.04, 1, 0.84);
        wellDark.position.set(side * 26.2, 11.2, 0);
        bodyGroup.add(wellDark);

        // Subtle anatomical interlobar fissure notch wrapping the outer flank
        const fissureCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 15, 38, 12),
          new THREE.Vector3(side * 34, 30, 16.2),
          new THREE.Vector3(side * 46, 22, 6),
          new THREE.Vector3(side * 43, 18, -10),
        ]);
        bodyGroup.add(
          addShadowMesh(
            makeVariableTubeGeometry(fissureCurve, 20, 8, () => 0.85),
            darkRecessMat
          )
        );

        // Two pens seated right inside the wide open top lung cavity
        const p1 = makePenProp(side < 0 ? '#94A3B8' : '#1E293B', '#E2E8F0', 84, 3.8);
        p1.position.set(side * 29.5, 16, -2);
        p1.rotation.set(-0.06, 0, side * -0.14);
        const p2 = makePenProp(side < 0 ? '#1E293B' : '#CBD5E1', '#CBD5E1', 78, 3.7, true);
        p2.position.set(side * 23, 16, 2);
        p2.rotation.set(0.05, 0, side * 0.06);
        propsGroup.add(p1, p2);
      }

      addStadiumFrontName(
        displayName,
        baseW,
        baseD,
        4.4,
        tDepth,
        tScale,
        config.labelStyle,
        pinkMat,
        darkRecessMat,
        textMat,
        bodyGroup,
        textGroup
      );
      break;
    }

    // -----------------------------------------------------------------------
    // 4. STYLIZED STOMACH POUCH — Smooth continuous J-curve, curling duodenum, 2 open mouths
    // -----------------------------------------------------------------------
    case 'organ-stomach': {
      const peachMat = bodyMat;
      const trimMat = accentMat;

      // Sweeping J-shaped continuous smooth stomach body (ZERO lumpy spheres!)
      const stomachBodyCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-42, 6, 0),  // duodenal end resting flat on desk!
        new THREE.Vector3(-39, 21, 0), // descending duodenum curve
        new THREE.Vector3(-28, 26, 0), // pyloric bend
        new THREE.Vector3(-12, 18, 0), // lower pyloric antrum
        new THREE.Vector3(6, 17, 0),   // greater curvature bottom resting low!
        new THREE.Vector3(21, 28, 0),  // bulging fundus belly
        new THREE.Vector3(22, 46, 0),  // stops below open fundus mouth so ZERO mesh blocks hole!
      ]);
      const radiusFn = (t: number) => {
        if (t < 0.22) return 6.2 + (t / 0.22) * 3.0; // narrow duodenum tube
        if (t < 0.65) return 9.2 + Math.sin(((t - 0.22) / 0.43) * Math.PI * 0.78) * 14.5; // lush belly bulge
        return 21.6 - ((t - 0.65) / 0.35) * 4.8; // tapers cleanly into wide fundus rim
      };
      const bodyGeo = makeVariableTubeGeometry(stomachBodyCurve, 44, 24, radiusFn, true, true);
      bodyGroup.add(addShadowMesh(bodyGeo, peachMat));

      // Subtle flat oval foot pad tucked right under the greater curvature so it prints flat & holds custom name
      const footW = 48;
      const footD = 26;
      const foot = makeStadiumSlab(footW, footD, 8.5, trimMat, 0.9);
      foot.position.set(1, 0, 0);
      bodyGroup.add(foot);

      // Clean rounded flat base cap under duodenal foot so both feet touch y=0 cleanly
      const duoFoot = addShadowMesh(new THREE.CylinderGeometry(7.2, 7.8, 7.5, 22), peachMat);
      duoFoot.position.set(-42, 3.75, 0);
      bodyGroup.add(duoFoot);

      // 1) OPEN HOLLOW ESOPHAGEAL SPOUT rising cleanly on center-left shoulder
      const esophStart = new THREE.Vector3(-2, 40, 0);
      const esophEnd = new THREE.Vector3(-9, 82, 0);
      const esophTube = makeOpenVesselTube(esophStart, esophEnd, 9.8, 6.8, peachMat, darkRecessMat, 0.65);
      trackChildMats(esophTube);
      bodyGroup.add(esophTube);

      // 2) WIDE OPEN HOLLOW FUNDUS MOUTH seamlessly continuing the upper-right stomach dome!
      const fundusStart = new THREE.Vector3(21, 34, 0);
      const fundusEnd = new THREE.Vector3(22.5, 68, 0);
      const fundusTube = makeOpenVesselTube(fundusStart, fundusEnd, 16.5, 12.2, peachMat, darkRecessMat, 0.9);
      trackChildMats(fundusTube);
      bodyGroup.add(fundusTube);

      // Pens sitting cleanly inside BOTH unobstructed open mouths!
      const p1 = makePenProp('#1E293B', '#CBD5E1', 64, 3.6);
      orientAlong(p1, new THREE.Vector3(-4, 46, 0), new THREE.Vector3(-0.17, 1, 0));
      const p2 = makePenProp('#475569', '#E2E8F0', 74, 3.8);
      orientAlong(p2, new THREE.Vector3(17.5, 38, -2), new THREE.Vector3(-0.08, 1, 0));
      const p3 = makePenProp('#94A3B8', '#CBD5E1', 70, 3.7, true);
      orientAlong(p3, new THREE.Vector3(25.5, 38, 2), new THREE.Vector3(0.08, 1, 0));
      propsGroup.add(p1, p2, p3);

      makeNameplate(
        {
          text: displayName,
          maxWidth: 32 * tScale,
          maxHeight: 5.2 * tScale,
          depth: tDepth + 0.5,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: peachMat,
          backingMat: darkRecessMat,
          x: 1,
          y: 4.4,
          z: footD / 2 + 0.4,
        },
        bodyGroup,
        textGroup
      );
      break;
    }

    // -----------------------------------------------------------------------
    // 5. KIDNEY BEAN PAIR — Real concave bean-shaped hollow cups + cream ureters + slate tray
    // -----------------------------------------------------------------------
    case 'organ-kidneys': {
      const plumMat = bodyMat;
      const slateMat = accentMat;
      const creamMat = extraMat('#EDE6D6', 0.62, 0.05);

      // Sleek rounded oval slate-blue base tray
      const baseW = 86;
      const baseD = 42;
      bodyGroup.add(makeStadiumSlab(baseW, baseD, 9.5, slateMat, 1.4));

      // Twin TRUE HOLLOW kidney-bean extruded cups (concave hilum notches facing center x=0!)
      for (const side of [-1, 1] as const) {
        const hilumSign: 1 | -1 = side === -1 ? 1 : -1;
        const outerBean = makeKidneyShape(20.5, 16.5, hilumSign);
        const innerBean = new THREE.Path(makeKidneyShape(14.6, 11.2, hilumSign).getPoints(48));

        const cupGeo = makeHollowExtrude(outerBean, innerBean, 54, 2.0);
        const cup = addShadowMesh(cupGeo, plumMat);
        cup.position.set(side * 25.5, 8.5, 0);
        cup.rotation.z = side * -0.06; // subtle graceful outward lean
        bodyGroup.add(cup);

        // Sealed rounded bottom bulge grounding each bean cleanly into the slate base
        const floorShape = makeKidneyShape(15.2, 11.6, hilumSign);
        const floorGeo = new THREE.ExtrudeGeometry(floorShape, { depth: 3.0, bevelEnabled: false, curveSegments: 24 });
        floorGeo.rotateX(-Math.PI / 2);
        const floor = addShadowMesh(floorGeo, darkRecessMat);
        floor.position.set(side * 25.5, 10.5, 0);
        bodyGroup.add(floor);

        // Subtle curved cream ureter tube emerging from a sculpted hilum collar down into the slate base
        const collar = addShadowMesh(new THREE.SphereGeometry(4.2, 14, 12), creamMat);
        collar.scale.set(0.85, 1.1, 0.9);
        collar.position.set(side * 9.5, 34, 0);
        bodyGroup.add(collar);

        const ureterCurve = new THREE.CatmullRomCurve3([
          new THREE.Vector3(side * 10, 34, 0),
          new THREE.Vector3(side * 4.5, 29, 0),
          new THREE.Vector3(side * 4.2, 9.0, 0),
        ]);
        bodyGroup.add(
          addShadowMesh(
            makeVariableTubeGeometry(ureterCurve, 18, 12, (t) => 2.8 - t * 0.4),
            creamMat
          )
        );

        // Two pens seated clearly inside the deep kidney-bean hollow cavity!
        const p1 = makePenProp(side < 0 ? '#1E293B' : '#64748B', '#E2E8F0', 86, 3.8);
        p1.position.set(side * 30, 14, -2);
        p1.rotation.z = side * -0.14;
        const p2 = makePenProp(side < 0 ? '#0F172A' : '#CBD5E1', '#CBD5E1', 80, 3.7, true);
        p2.position.set(side * 22, 14, 2);
        p2.rotation.z = side * 0.08;
        propsGroup.add(p1, p2);
      }

      addStadiumFrontName(
        displayName,
        baseW,
        baseD,
        4.8,
        tDepth,
        tScale,
        config.labelStyle,
        plumMat,
        darkRecessMat,
        textMat,
        bodyGroup,
        textGroup
      );
      break;
    }

    // -----------------------------------------------------------------------
    // 6. LIVER LOBES CADDY — Smooth sculpted wedge with TRUE punched-through top holes!
    // -----------------------------------------------------------------------
    case 'organ-liver': {
      const liverMat = bodyMat;
      const creamMat = accentMat;

      // Grounded smooth cream pedestal base
      const baseW = 62;
      const baseD = 38;
      bodyGroup.add(makeStadiumSlab(baseW, baseD, 16, creamMat, 1.0));

      // Sculpted liver top cap extruded with REAL circular pen holes punched RIGHT THROUGH IT!
      // Outline matches the sleek asymmetric two-lobe liver wedge from the image!
      const liverShape = new THREE.Shape();
      liverShape.moveTo(-36, -12);
      liverShape.bezierCurveTo(-40, 2, -32, 17, -14, 18); // huge rounded right lobe (viewer's left)
      liverShape.bezierCurveTo(0, 18, 8, 16, 18, 14);
      liverShape.bezierCurveTo(30, 11, 39, 5, 38, -5);    // tapered wedge left lobe (viewer's right)
      liverShape.bezierCurveTo(37, -15, 22, -18, 6, -17);
      liverShape.bezierCurveTo(-12, -17, -32, -19, -36, -12);
      liverShape.closePath();

      // 4 REAL OPEN THROUGH-HOLES punched directly into the burgundy liver mass!
      const holes: { x: number; z: number; r: number; penHex: string }[] = [
        { x: -22, z: -2, r: 7.4, penHex: '#1E293B' },
        { x: -5, z: -4, r: 7.8, penHex: '#475569' },
        { x: 14, z: -2, r: 7.0, penHex: '#0F172A' },
        { x: 27, z: -1, r: 6.0, penHex: '#334155' },
      ];
      holes.forEach((h) => {
        const p = new THREE.Path();
        // ExtrudeGeometry rotated by -PI/2 maps shape Y to -Z, so pass -h.z
        p.absarc(h.x, -h.z, h.r, 0, Math.PI * 2, true);
        liverShape.holes.push(p);
      });

      const liverGeo = new THREE.ExtrudeGeometry(liverShape, {
        depth: 32,
        bevelEnabled: true,
        bevelThickness: 3.4,
        bevelSize: 2.2,
        bevelSegments: 4,
        curveSegments: 32,
      });
      liverGeo.rotateX(-Math.PI / 2);

      // Gently sculpt the top surface downward toward viewer's right (+X) and down at the far left tip
      const posAttr = liverGeo.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < posAttr.count; i++) {
        const vx = posAttr.getX(i);
        let vy = posAttr.getY(i);
        const vz = posAttr.getZ(i);
        if (vy > 4) {
          const slope = vx > 0 ? vx * 0.12 : vx * 0.04;
          const dome = Math.max(0, 1 - (vz * vz) / 480) * 5.0;
          const frontDrop = vz > 6 ? (vz - 6) * 0.35 : 0;
          vy += dome - slope - frontDrop;
          // Sweep left tip (-X) gracefully downward like real liver lobe draping over base
          if (vx < -22) vy -= Math.abs(vx + 22) * 0.45;
          posAttr.setY(i, vy);
        }
      }
      liverGeo.computeVertexNormals();
      const liverMesh = addShadowMesh(liverGeo, liverMat);
      liverMesh.position.y = 14;
      bodyGroup.add(liverMesh);

      // Sleek cream falciform ligament wedge tucked between the big right lobe and small left lobe
      const ligCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(6, 51, -12),
        new THREE.Vector3(5, 42, 8),
        new THREE.Vector3(2, 16, 17.5),
      ]);
      bodyGroup.add(
        addShadowMesh(
          makeVariableTubeGeometry(ligCurve, 16, 10, (t) => 1.8 + (1 - t) * 1.1),
          creamMat
        )
      );

      // Dark bottom liners + actual pens standing inside the 4 crisp flush holes!
      holes.forEach((h, idx) => {
        const floor = addShadowMesh(new THREE.CylinderGeometry(h.r - 0.1, h.r - 0.1, 2.0, 20), darkRecessMat);
        floor.position.set(h.x, 16.5, h.z);
        bodyGroup.add(floor);

        // Dark vertical side wall sleeve inside hole kept cleanly below sloped dome rim
        const wallH = Math.max(18, 28 - Math.max(0, h.x) * 0.14);
        const wallGeo = new THREE.CylinderGeometry(h.r - 0.05, h.r - 0.05, wallH, 20, 1, true);
        const wallMat = darkRecessMat.clone();
        wallMat.side = THREE.BackSide;
        materials.push(wallMat);
        const wall = new THREE.Mesh(wallGeo, wallMat);
        wall.position.set(h.x, 16.5 + wallH / 2, h.z);
        bodyGroup.add(wall);

        const pen = makePenProp(h.penHex, '#CBD5E1', 64 + (idx % 2) * 10, Math.min(3.7, h.r - 2.0), idx === 3);
        pen.position.set(h.x, 20, h.z);
        pen.rotation.z = idx < 2 ? 0.06 : -0.06;
        propsGroup.add(pen);
      });

      addStadiumFrontName(
        displayName,
        baseW,
        baseD,
        7.8,
        tDepth,
        tScale,
        config.labelStyle,
        liverMat,
        darkRecessMat,
        textMat,
        bodyGroup,
        textGroup
      );
      break;
    }

    // -----------------------------------------------------------------------
    // 7. RIBCAGE PEN BASKET — Matte-black hollow cup wrapped by flattened ivory costal ribs!
    // -----------------------------------------------------------------------
    case 'organ-ribcage': {
      const boneMat = bodyMat;
      const darkCoreMat = accentMat;
      const baseR = 27.5;

      // Smooth hollow matte-black inner pen basket via LatheGeometry (clean rounded top lip!)
      const coreGeo = makeLatheVessel(
        [
          [0, 0],
          [baseR - 1.5, 0],
          [baseR, 3],
          [baseR, 82],
          [baseR - 1.8, 84.5],
          [baseR - 4.0, 84.5],
          [baseR - 5.2, 82],
          [baseR - 5.2, 7],
          [0, 6],
        ],
        42
      );
      bodyGroup.add(addShadowMesh(coreGeo, darkCoreMat));

      const wellDark = addShadowMesh(new THREE.CylinderGeometry(baseR - 5.3, baseR - 5.3, 1.5, 28), darkRecessMat);
      wellDark.position.y = 7.2;
      bodyGroup.add(wellDark);

      // Sculpted segmented IVORY STERNUM shield plate hugging the front chest (+Z)
      const sternumCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 72, baseR + 1.4),
        new THREE.Vector3(0, 56, baseR + 2.0),
        new THREE.Vector3(0, 40, baseR + 1.8),
        new THREE.Vector3(0, 26, baseR + 1.2),
      ]);
      const sternumGeo = makeVariableTubeGeometry(sternumCurve, 20, 12, (t, th) => {
        const w = t < 0.25 ? 6.2 : t > 0.85 ? 3.2 : 4.8;
        const d = 2.4;
        return Math.hypot(Math.cos(th) * w, Math.sin(th) * d) * 0.72;
      });
      bodyGroup.add(addShadowMesh(sternumGeo, boneMat));

      // Sculpted rear ivory spine column (-Z)
      const spineCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, 12, -baseR - 2.0),
        new THREE.Vector3(0, 45, -baseR - 2.4),
        new THREE.Vector3(0, 80, -baseR - 1.6),
      ]);
      bodyGroup.add(addShadowMesh(makeVariableTubeGeometry(spineCurve, 18, 12, () => 4.4, true, true), boneMat));

      // 6 pairs of FLATTENED, GRACEFULLY ARCHING ivory costal ribs hugging the black core tightly!
      for (let r = 0; r < 6; r++) {
        const yBack = 25 + r * 9.8;
        const yFront = r === 0 ? 18 : 22 + r * 9.5;
        const ribR = baseR + 1.6 + Math.sin((r / 5) * Math.PI) * 3.0;
        for (const side of [-1, 1]) {
          const ribCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * 2, yBack, -baseR - 2.0),
            new THREE.Vector3(side * (ribR + 2.2), yBack - 1.5, -10),
            new THREE.Vector3(side * (ribR + 1.8), yFront - 4.0, 12),
            new THREE.Vector3(side * (r === 0 ? 15 : 4.2), yFront, baseR + 1.7),
          ]);
          const ribGeo = makeVariableTubeGeometry(
            ribCurve,
            24,
            10,
            (_t, th) => {
              // Vertically flattened ribbon-like anatomical rib cross-section!
              const hFactor = 3.2;
              const dFactor = 1.65;
              const c = Math.cos(th);
              const s = Math.sin(th);
              return (hFactor * dFactor) / Math.hypot(c * dFactor, s * hFactor);
            },
            true,
            true
          );
          bodyGroup.add(addShadowMesh(ribGeo, boneMat));
        }
      }

      // Upper collarbone / clavicle collar arches framing the open rim just like the image
      for (const side of [-1, 1]) {
        const topArch = new THREE.CatmullRomCurve3([
          new THREE.Vector3(0, 79, -baseR - 1.2),
          new THREE.Vector3(side * (baseR + 0.5), 80, 0),
          new THREE.Vector3(side * 5, 76, baseR + 1.6),
        ]);
        bodyGroup.add(addShadowMesh(makeVariableTubeGeometry(topArch, 18, 8, () => 2.2, true, true), boneMat));
      }

      // Flush curved name embedded right into the matte-black lower wall (y=9.8)
      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR - 0.35,
        maxArcAngle: 1.55,
        maxHeight: 5.8 * tScale,
        depth: tDepth + 0.6,
        material: textMat,
      });
      curvedText.position.y = 9.8;
      textGroup.add(curvedText);

      // 4 pens standing prominently inside the wide unobstructed black core cup
      const p1 = makePenProp('#1E293B', '#CBD5E1', 114, 3.8);
      p1.position.set(-11, 10, -4);
      p1.rotation.z = 0.14;
      const p2 = makePenProp('#64748B', '#E2E8F0', 118, 3.8);
      p2.position.set(-1, 10, -7);
      const p3 = makePenProp('#334155', '#CBD5E1', 112, 3.8);
      p3.position.set(8, 10, -2);
      p3.rotation.z = -0.08;
      const p4 = makePenProp('#181C22', '#E2E8F0', 116, 3.7, true);
      p4.position.set(12, 10, 5);
      p4.rotation.z = -0.15;
      propsGroup.add(p1, p2, p3, p4);
      break;
    }

    // -----------------------------------------------------------------------
    // 8. OPTIC EYE CUP — Smooth white hollow sphere + crisp recessed blue iris + slate donut base
    // -----------------------------------------------------------------------
    case 'organ-eye': {
      const whiteMat = bodyMat;
      const irisMat = accentMat;
      const slateMat = extraMat('#64748B', 0.55, 0.15);

      // Cradling slate-blue rounded ring pedestal base (matches image!)
      const baseR = 34;
      const plinthGeo = makeLatheVessel(
        [
          [0, 0],
          [baseR - 1.5, 0],
          [baseR + 1.5, 3.5],
          [baseR + 1.2, 8.5],
          [baseR - 3.5, 11.5],
          [26, 11.5],
          [24, 9.5],
          [0, 9.5],
        ],
        44
      );
      bodyGroup.add(addShadowMesh(plinthGeo, slateMat));

      // TRUE HOLLOW WHITE EYEBALL SPHERE via LatheGeometry — wide flush recessed opening right on top!
      // NO ugly tall chimney pipe — zero solid white mesh blocking the pen well!
      const eyeR = 34;
      const eyeCY = 41;
      const innerR = 16.5;
      const spherePts: [number, number][] = [[0, eyeCY - eyeR + 1]];
      // Outer arc from bottom to top opening edge
      const outerSteps = 22;
      const topAngle = Math.asin((innerR + 3.2) / eyeR); // ~35 deg from top pole
      for (let i = 1; i <= outerSteps; i++) {
        const a = -Math.PI / 2 + (i / outerSteps) * (Math.PI - topAngle);
        spherePts.push([Math.cos(a) * eyeR, eyeCY + Math.sin(a) * eyeR]);
      }
      // Smooth rounded top rim dipping into deep hollow interior cylinder
      const topY = eyeCY + Math.cos(topAngle) * eyeR;
      spherePts.push([innerR + 1.4, topY + 0.3]);
      spherePts.push([innerR, topY - 1.5]);
      spherePts.push([innerR, 18]);
      spherePts.push([0, 17.5]);
      bodyGroup.add(addShadowMesh(makeLatheVessel(spherePts, 48), whiteMat));

      // Deep dark interior well floor & sleeve so looking down into the eyeball shows a crisp deep cup!
      const darkFloor = addShadowMesh(new THREE.CylinderGeometry(innerR - 0.1, innerR - 0.1, 1.8, 28), darkRecessMat);
      darkFloor.position.y = 18.8;
      bodyGroup.add(darkFloor);

      // Vibrant sapphire-blue STRIATED anatomical iris nestled snugly flush on the front (+Z) face!
      const irisGroup = new THREE.Group();
      irisGroup.position.set(0, eyeCY - 1, eyeR - 2.6);
      irisGroup.rotation.x = 0.04;

      // Dark outer limbal ring frame
      const limbal = addShadowMesh(new THREE.TorusGeometry(15.2, 1.25, 10, 36), extraMat('#1E3A8A', 0.45, 0.1));
      irisGroup.add(limbal);

      // Solid vibrant sapphire iris disc with subtle beveled concavity
      const irisRing = addShadowMesh(
        makeHollowExtrude(
          (() => {
            const s = new THREE.Shape();
            s.absarc(0, 0, 15.0, 0, Math.PI * 2, false);
            return s;
          })(),
          (() => {
            const p = new THREE.Path();
            p.absarc(0, 0, 7.6, 0, Math.PI * 2, true);
            return p;
          })(),
          3.4,
          0.6
        ),
        irisMat
      );
      irisRing.rotation.x = Math.PI / 2;
      irisRing.position.z = -1.6;
      irisGroup.add(irisRing);

      // Radial iris striations matching the detailed 3D-printed look
      const stripeMat = extraMat('#1D4ED8', 0.5, 0.08);
      for (let i = 0; i < 20; i++) {
        const ang = (i / 20) * Math.PI * 2;
        const stripe = addShadowMesh(new THREE.BoxGeometry(0.95, 5.2, 1.2), stripeMat);
        stripe.position.set(Math.cos(ang) * 11.4, Math.sin(ang) * 11.4, 1.5);
        stripe.rotation.z = ang - Math.PI / 2;
        irisGroup.add(stripe);
      }

      // Deep matte-black pupil disc
      const pupil = addShadowMesh(new THREE.CylinderGeometry(7.7, 7.7, 3.2, 28), darkRecessMat);
      pupil.rotation.x = Math.PI / 2;
      pupil.position.z = -0.3;
      irisGroup.add(pupil);
      bodyGroup.add(irisGroup);

      // Flush curved name seated into vertical outer slate pedestal rim
      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR + 0.6,
        maxArcAngle: 1.45,
        maxHeight: 5.4 * tScale,
        depth: tDepth + 0.6,
        material: textMat,
      });
      curvedText.position.y = 5.6;
      textGroup.add(curvedText);

      // 3 sleek pens resting neatly inside the wide open top eyeball cavity
      const p1 = makePenProp('#1E293B', '#CBD5E1', 96, 3.8);
      p1.position.set(-7, 22, -2);
      p1.rotation.z = 0.14;
      const p2 = makePenProp('#2563EB', '#E2E8F0', 100, 3.8);
      p2.position.set(1, 22, -4);
      const p3 = makePenProp('#64748B', '#E2E8F0', 92, 3.7, true);
      p3.position.set(7, 22, 2);
      p3.rotation.z = -0.14;
      propsGroup.add(p1, p2, p3);
      break;
    }

    // -----------------------------------------------------------------------
    // 9. COCHLEA EAR SPIRAL — Smooth continuous snail shell + flared hollow left mouth!
    // -----------------------------------------------------------------------
    case 'organ-cochlea': {
      const peachMat = bodyMat;
      const trimMat = accentMat;

      // Subtle low flat foot pad directly under the coiled shell bottom so it stands upright cleanly
      const footW = 46;
      const footD = 26;
      const foot = makeStadiumSlab(footW, footD, 7.5, trimMat, 0.9);
      foot.position.set(3, 0, 0);
      bodyGroup.add(foot);

      // SMOOTH CONTINUOUS snail-shell spiral body (ZERO lumpy spheres!)
      const spiralPts: THREE.Vector3[] = [];
      const steps = 64;
      for (let i = 0; i <= steps; i++) {
        const t = i / steps;
        // Start bottom-left under flared mouth, sweep right & UP around outer curve, curl inward to front apex
        const angle = -Math.PI * 0.78 + t * Math.PI * 4.7;
        const rad = 28.5 * Math.pow(1 - t, 0.92);
        const x = 9 + Math.cos(angle) * rad;
        const y = 34 + Math.sin(angle) * rad;
        const z = t * 14.5 - 3;
        spiralPts.push(new THREE.Vector3(x, y, z));
      }
      const spiralCurve = new THREE.CatmullRomCurve3(spiralPts);
      const spiralGeo = makeVariableTubeGeometry(
        spiralCurve,
        88,
        22,
        (t) => 13.8 * (1 - t * 0.64) + Math.sin(t * Math.PI * 4.7) * 0.5,
        true,
        true
      );
      bodyGroup.add(addShadowMesh(spiralGeo, peachMat));

      // Rounded central apex button sealing the front spiral eye cleanly
      const endP = spiralCurve.getPointAt(1);
      const apex = addShadowMesh(new THREE.SphereGeometry(5.8, 16, 14), peachMat);
      apex.position.copy(endP);
      bodyGroup.add(apex);

      // TRUE HOLLOW FLARED VESTIBULE MOUTH curving smoothly up & left for angled pens!
      const mouthCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4, 14, -2),
        new THREE.Vector3(-19, 26, -1),
        new THREE.Vector3(-27, 46, 0),
        new THREE.Vector3(-31, 64, 0),
      ]);
      const mouthGeo = makeHollowCurvedTubeGeometry(
        mouthCurve,
        24,
        24,
        (t) => 13.5 + t * 1.4,
        () => 3.5,
        0.16
      );
      bodyGroup.add(addShadowMesh(mouthGeo, peachMat));

      // Deep dark inner mouth lining sleeve so the opening reads unmistakably hollow
      const linerCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-21, 30, -1),
        new THREE.Vector3(-27, 46, 0),
        new THREE.Vector3(-30.5, 62.5, 0),
      ]);
      const linerGeo = makeVariableTubeGeometry(linerCurve, 12, 20, () => 9.8, true, false);
      const linerMat = darkRecessMat.clone();
      linerMat.side = THREE.BackSide;
      materials.push(linerMat);
      bodyGroup.add(new THREE.Mesh(linerGeo, linerMat));

      // 3 sleek angled pens resting cleanly inside the flared curved cochlea mouth!
      const p1 = makePenProp('#475569', '#CBD5E1', 74, 3.5);
      orientAlong(p1, new THREE.Vector3(-23, 30, -2), new THREE.Vector3(-0.28, 1, 0));
      const p2 = makePenProp('#64748B', '#E2E8F0', 78, 3.6);
      orientAlong(p2, new THREE.Vector3(-20, 30, 1), new THREE.Vector3(-0.16, 1, 0));
      const p3 = makePenProp('#94A3B8', '#1E293B', 72, 3.5, true);
      orientAlong(p3, new THREE.Vector3(-18, 30, 3), new THREE.Vector3(-0.08, 1, 0));
      propsGroup.add(p1, p2, p3);

      makeNameplate(
        {
          text: displayName,
          maxWidth: 32 * tScale,
          maxHeight: 4.8 * tScale,
          depth: tDepth + 0.5,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: peachMat,
          backingMat: darkRecessMat,
          x: 3,
          y: 3.8,
          z: footD / 2 + 0.4,
        },
        bodyGroup,
        textGroup
      );
      break;
    }

    // -----------------------------------------------------------------------
    // 10. SPINE VERTEBRAE TOWER — Sculpted stacked ivory bone vertebrae + wide open canal
    // -----------------------------------------------------------------------
    case 'organ-spine': {
      const boneMat = bodyMat;
      const baseR = 23.5;

      // Single continuous smooth sculptural LatheGeometry outer stacked-vertebrae column
      // with rounded bulging rings, soft concave waist grooves, AND wide open central canal!
      const profile: [number, number][] = [[0, 0], [baseR - 0.5, 0]];
      const baseH = 12;
      const numVerts = 5;
      const stepH = 16;
      const totalH = baseH + numVerts * stepH; // 92 mm
      const samples = 60;
      for (let i = 0; i <= samples; i++) {
        const y = (i / samples) * totalH;
        let r = baseR;
        if (y > baseH) {
          // Smooth undulating rounded vertebra wave: troughs at baseH + k*stepH, peaks at baseH + (k+0.5)*stepH
          const phase = ((y - baseH) / stepH) * Math.PI * 2;
          r = baseR - 1.2 + Math.sin(phase - Math.PI / 2) * 3.2;
        }
        profile.push([r, y]);
      }
      // Smooth rounded top rim dipping into HUGE wide unobstructed hollow spinal canal!
      profile.push([baseR - 1.5, totalH + 1.5]);
      profile.push([baseR - 4.8, totalH + 1.5]);
      profile.push([baseR - 6.2, totalH - 1]);
      profile.push([baseR - 6.2, 8]);
      profile.push([0, 7.5]);

      bodyGroup.add(addShadowMesh(makeLatheVessel(profile, 44), boneMat));

      const wellDark = addShadowMesh(new THREE.CylinderGeometry(baseR - 6.3, baseR - 6.3, 1.5, 28), darkRecessMat);
      wellDark.position.y = 8.4;
      bodyGroup.add(wellDark);

      // Symmetrical smoothly rounded lateral transverse wings + rear spinous ridge centered on each peak!
      for (let v = 0; v < numVerts; v++) {
        const vy = baseH + (v + 0.5) * stepH;

        for (const side of [-1, 1]) {
          const wingCurve = new THREE.CatmullRomCurve3([
            new THREE.Vector3(side * (baseR - 4), vy, -4),
            new THREE.Vector3(side * (baseR + 7.5), vy - 0.5, -5),
          ]);
          const wingGeo = makeVariableTubeGeometry(
            wingCurve,
            10,
            12,
            (t, th) => {
              const r = 4.6 - t * 0.9;
              return r * (0.85 + 0.25 * Math.abs(Math.sin(th)));
            },
            true,
            true
          );
          bodyGroup.add(addShadowMesh(wingGeo, boneMat));

          const tip = addShadowMesh(new THREE.SphereGeometry(3.7, 12, 10), boneMat);
          tip.scale.set(1.0, 0.95, 1.2);
          tip.position.set(side * (baseR + 7.5), vy - 0.5, -5);
          bodyGroup.add(tip);
        }

        // Rounded dorsal spinous fin behind (-Z)
        const dorsal = addShadowMesh(new THREE.SphereGeometry(6.2, 14, 12), boneMat);
        dorsal.scale.set(0.75, 0.72, 1.65);
        dorsal.position.set(0, vy - 1.5, -baseR - 4.5);
        bodyGroup.add(dorsal);
      }

      // Subtle ivory disc seam rings aligned exactly in every concave intervertebral groove!
      for (let v = 0; v < numVerts; v++) {
        const dy = baseH + v * stepH;
        const seam = addShadowMesh(new THREE.TorusGeometry(baseR - 4.0, 0.85, 8, 36), accentMat);
        seam.rotation.x = Math.PI / 2;
        seam.position.y = dy;
        bodyGroup.add(seam);
      }

      // Flush curved name seated cleanly into the smooth lower vertical cylinder wall
      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR - 0.35,
        maxArcAngle: 1.55,
        maxHeight: 5.6 * tScale,
        depth: tDepth + 0.6,
        material: textMat,
      });
      curvedText.position.y = 6.2;
      textGroup.add(curvedText);

      // 3 sleek pens rising cleanly out of the wide open spinal canal
      const p1 = makePenProp('#1E293B', '#CBD5E1', 124, 3.8);
      p1.position.set(-7, 12, -3);
      p1.rotation.z = 0.08;
      const p2 = makePenProp('#94A3B8', '#334155', 128, 3.8, true);
      p2.position.set(0, 12, -5);
      const p3 = makePenProp('#475569', '#E2E8F0', 120, 3.7);
      p3.position.set(7, 12, 2);
      p3.rotation.z = -0.1;
      propsGroup.add(p1, p2, p3);
      break;
    }

    default:
      return false;
  }

  addShadows(bodyGroup, true, true);
  addShadows(textGroup, true, true);
  return true;
}
