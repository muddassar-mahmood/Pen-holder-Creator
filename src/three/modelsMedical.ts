import * as THREE from 'three';
import { PenHolderConfig } from '../types';
import { buildCurvedTextGroup, buildExtrudedTextGroup } from './textBuilder';
import {
  BuildMaterials,
  addShadows,
  makeHollowCylinder,
  makeHollowExtrude,
  makeNameplate,
  makePenProp,
  makeRoundedSlab,
  makeSolidBox,
  makeStrut,
  roundedRectPath,
  roundedRectShape,
} from './modelHelpers';

function makeCappedTubeGeometry(
  curve: THREE.Curve<THREE.Vector3>,
  tubularSegments: number,
  radius: number,
  radialSegments: number,
  _closed = false
): THREE.BufferGeometry {
  const frames = curve.computeFrenetFrames(tubularSegments, false);
  const positions: number[] = [];
  const indices: number[] = [];
  const ringCenters: THREE.Vector3[] = [];
  const stride = radialSegments;

  for (let i = 0; i <= tubularSegments; i++) {
    const t = i / tubularSegments;
    const p = curve.getPointAt(t);
    ringCenters.push(p);
    const N = frames.normals[i];
    const B = frames.binormals[i];
    for (let j = 0; j < radialSegments; j++) {
      const theta = (j / radialSegments) * Math.PI * 2;
      const cos = Math.cos(theta);
      const sin = Math.sin(theta);
      positions.push(
        p.x + radius * (cos * N.x + sin * B.x),
        p.y + radius * (cos * N.y + sin * B.y),
        p.z + radius * (cos * N.z + sin * B.z)
      );
    }
  }

  for (let i = 0; i < tubularSegments; i++) {
    const r0 = i * stride;
    const r1 = (i + 1) * stride;
    for (let j = 0; j < radialSegments; j++) {
      const jNext = (j + 1) % radialSegments;
      const a = r0 + j;
      const b = r0 + jNext;
      const c = r1 + jNext;
      const d = r1 + j;
      indices.push(a, d, b, b, d, c);
    }
  }

  // Watertight start cap (outward normal -T)
  const startCenterIdx = positions.length / 3;
  const p0 = ringCenters[0];
  positions.push(p0.x, p0.y, p0.z);
  for (let j = 0; j < radialSegments; j++) {
    const jNext = (j + 1) % radialSegments;
    indices.push(startCenterIdx, j, jNext);
  }

  // Watertight end cap (outward normal +T)
  const endCenterIdx = positions.length / 3;
  const pEnd = ringCenters[tubularSegments];
  const lastRow = tubularSegments * stride;
  positions.push(pEnd.x, pEnd.y, pEnd.z);
  for (let j = 0; j < radialSegments; j++) {
    const jNext = (j + 1) % radialSegments;
    indices.push(endCenterIdx, lastRow + jNext, lastRow + j);
  }

  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

function makeHexShape(r: number): THREE.Shape {
  const s = new THREE.Shape();
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

function makeHexPath(r: number): THREE.Path {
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
}

/** Orients a mesh or prop so its local +Y axis points along `dir` from `origin`. */
function orientAlong(obj: THREE.Object3D, origin: THREE.Vector3, dir: THREE.Vector3) {
  const unit = dir.clone().normalize();
  obj.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), unit);
  obj.position.copy(origin);
}

/**
 * Builds a hollow cylindrical pen socket oriented from `start` to `end`,
 * with an optional bottom floor plug and recessed inner dark ring so
 * looking into the socket clearly reveals an open physical hole.
 */
function makeOpenSocket(
  start: THREE.Vector3,
  end: THREE.Vector3,
  outerR: number,
  innerR: number,
  wallMat: THREE.Material,
  darkMat: THREE.Material,
  withBottomPlug = true
): THREE.Group {
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = Math.max(4, dir.length());
  const g = new THREE.Group();

  const tube = makeHollowCylinder(outerR, innerR, len, 0.55);
  tube.material = wallMat;
  g.add(tube);

  if (withBottomPlug) {
    const plug = new THREE.Mesh(
      new THREE.CylinderGeometry(innerR + 0.15, innerR + 0.15, 2.2, 18),
      darkMat
    );
    plug.position.y = 1.6;
    plug.receiveShadow = true;
    g.add(plug);
  }

  // Dark inner cavity wall collar near mouth so hole depth reads unmistakably
  const depthRim = makeHollowCylinder(innerR + 0.1, Math.max(1.2, innerR - 0.55), Math.min(len - 3, 14), 0.1);
  depthRim.material = darkMat;
  depthRim.position.y = Math.max(2, len - Math.min(len - 3, 14) - 0.6);
  g.add(depthRim);

  orientAlong(g, start, dir);
  return g;
}

/** Creates a tongue-depressor wooden craft stick prop for the pediatric teddy bear cup. */
function makeTongueDepressor(mat: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const s = roundedRectShape(11, 86, 5.4);
  const geo = new THREE.ExtrudeGeometry(s, {
    depth: 1.8,
    bevelEnabled: true,
    bevelThickness: 0.35,
    bevelSize: 0.3,
    bevelSegments: 1,
  });
  geo.translate(0, 43, -0.9);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  g.add(m);
  return g;
}

/**
 * Builds the 15 doctor / medical-themed 3D-printed pen holders,
 * aligned to the user's clinical reference image showcase with genuine
 * open hollow holes everywhere pens or stationery items sit.
 */
export function buildMedicalHolderModel(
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

  const extraMat = (
    color: string,
    roughness = 0.48,
    metalness = 0.12,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {}
  ) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
    materials.push(m);
    return m;
  };

  const addShadowMesh = (geo: THREE.BufferGeometry, mat: THREE.Material) => {
    const mesh = new THREE.Mesh(geo, mat);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    return mesh;
  };

  switch (config.profile) {
    // -----------------------------------------------------------------------
    // 1. AI MEDICAL ASSISTANT ROBOT
    // Matches photo #1: white round robot wearing cyan-trimmed scrubs + lab coat
    // flanked on LEFT & RIGHT by hollow white pen cups + front magnetic tray.
    // -----------------------------------------------------------------------
    case 'med-robot': {
      const coatMat = bodyMat;
      const cyanMat = accentMat;
      const visorMat = darkRecessMat;
      const cyanGlow = extraMat('#22D3EE', 0.2, 0.1, { emissive: '#06B6D4', emissiveIntensity: 0.55 });
      const metalMat = extraMat('#94A3B8', 0.28, 0.82);
      const redCrossMat = extraMat('#EF4444', 0.4, 0.06);
      const baseW = 98;
      const baseD = 76;

      // Grounded wide rounded white desk plinth
      bodyGroup.add(makeRoundedSlab(baseW, baseD, 11, 10, coatMat, 1.0));

      // Front recessed magnetic paperclip tray + sticky-note notch
      const frontTray = makeRoundedSlab(68, 26, 7.5, 6, coatMat, 0.7);
      frontTray.position.set(0, 8, 24);
      bodyGroup.add(frontTray);
      const trayWell = makeRoundedSlab(58, 17, 3.8, 4, visorMat, 0.3);
      trayWell.position.set(0, 12.6, 24);
      bodyGroup.add(trayWell);
      bodyGroup.add(makeSolidBox(22, 1.2, 10, metalMat, -12, 16.5, 24));

      // LEFT & RIGHT open hollow white pen cups flanking the robot
      const leftCupPos = new THREE.Vector3(-34, 8, -4);
      const rightCupPos = new THREE.Vector3(34, 8, -4);
      bodyGroup.add(makeOpenSocket(leftCupPos, new THREE.Vector3(-34, 68, -4), 14.5, 11.2, coatMat, darkRecessMat));
      bodyGroup.add(makeOpenSocket(rightCupPos, new THREE.Vector3(34, 68, -4), 14.5, 11.2, coatMat, darkRecessMat));

      // Small lower connecting bridge behind cups
      const rearCup = makeOpenSocket(new THREE.Vector3(-14, 8, -22), new THREE.Vector3(-14, 58, -22), 11.5, 8.6, coatMat, darkRecessMat);
      const rearCup2 = makeOpenSocket(new THREE.Vector3(14, 8, -22), new THREE.Vector3(14, 58, -22), 11.5, 8.6, coatMat, darkRecessMat);
      bodyGroup.add(rearCup, rearCup2);

      // Robot torso in blue scrubs under open white lab coat
      const scrubsTorso = addShadowMesh(new THREE.CylinderGeometry(20, 23, 46, 24), cyanMat);
      scrubsTorso.scale.set(1.06, 1, 0.8);
      scrubsTorso.position.set(0, 36, -1);
      bodyGroup.add(scrubsTorso);

      // Open white lab coat wrap around left/right/back of torso
      for (const side of [-1, 1]) {
        const coatHalf = makeRoundedSlab(14, 30, 44, 5, coatMat, 1.0);
        coatHalf.position.set(side * 12, 14, 0);
        bodyGroup.add(coatHalf);

        const lapel = makeSolidBox(9, 24, 3.2, coatMat, side * 9, 49, 16.2);
        lapel.rotation.z = side * 0.34;
        bodyGroup.add(lapel);
      }
      // Red cross badge on left chest
      bodyGroup.add(makeSolidBox(7.5, 2.4, 2.0, redCrossMat, 13, 45, 16.5));
      bodyGroup.add(makeSolidBox(2.4, 7.5, 2.0, redCrossMat, 13, 45, 16.5));

      // Draped stethoscope around shoulders
      const stethCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-13, 59, -4),
        new THREE.Vector3(-16, 48, 13),
        new THREE.Vector3(-9, 36, 19),
        new THREE.Vector3(0, 33, 19.5),
        new THREE.Vector3(9, 36, 19),
        new THREE.Vector3(16, 48, 13),
        new THREE.Vector3(13, 59, -4),
      ]);
      bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(stethCurve, 26, 2.0, 10, false), darkRecessMat));
      const chestpiece = addShadowMesh(new THREE.CylinderGeometry(4.8, 4.8, 2.8, 18), metalMat);
      chestpiece.rotation.x = Math.PI / 2;
      chestpiece.position.set(0, 32, 20);
      bodyGroup.add(chestpiece);

      // Stubby cute arms angled cleanly inward in front of cups
      for (const side of [-1, 1]) {
        const shoulder = addShadowMesh(new THREE.SphereGeometry(7.2, 16, 14), cyanMat);
        shoulder.position.set(side * 22, 49, 3);
        bodyGroup.add(shoulder);

        const arm = addShadowMesh(new THREE.CylinderGeometry(5.2, 4.8, 24, 14), coatMat);
        arm.position.set(side * 22, 36, 9);
        arm.rotation.set(-0.4, 0, side * 0.14);
        bodyGroup.add(arm);

        const hand = addShadowMesh(new THREE.SphereGeometry(4.6, 12, 10), cyanMat);
        hand.position.set(side * 21, 26, 14);
        bodyGroup.add(hand);
      }

      // Friendly rounded robot head with cyan top dome cap & side ear pads
      const neck = addShadowMesh(new THREE.CylinderGeometry(9.5, 11, 8, 16), cyanMat);
      neck.position.set(0, 62, 0);
      bodyGroup.add(neck);

      const head = makeRoundedSlab(44, 34, 30, 11, coatMat, 2.2);
      head.position.set(0, 65, 0);
      bodyGroup.add(head);

      const capDome = addShadowMesh(
        new THREE.SphereGeometry(19, 22, 14, 0, Math.PI * 2, 0, Math.PI * 0.48),
        cyanMat
      );
      capDome.scale.set(1.06, 0.55, 0.82);
      capDome.position.set(0, 91, 0);
      bodyGroup.add(capDome);

      // Ear pods
      for (const side of [-1, 1]) {
        const ear = addShadowMesh(new THREE.CylinderGeometry(7.2, 7.2, 5.2, 18), cyanMat);
        ear.rotation.z = Math.PI / 2;
        ear.position.set(side * 22.8, 80, 0);
        bodyGroup.add(ear);
      }

      // Dark glossy visor screen + glowing cyan eyes & smiling curve
      const visor = makeRoundedSlab(34, 6, 17, 5, visorMat, 0.9);
      visor.position.set(0, 71.5, 15.5);
      bodyGroup.add(visor);
      for (const sx of [-8.2, 8.2]) {
        const eye = addShadowMesh(new THREE.CylinderGeometry(3.4, 3.4, 2.0, 16), cyanGlow);
        eye.rotation.x = Math.PI / 2;
        eye.position.set(sx, 81.5, 18.2);
        bodyGroup.add(eye);
      }
      const smile = addShadowMesh(new THREE.TorusGeometry(4.6, 1.0, 8, 16, Math.PI), cyanGlow);
      smile.rotation.z = Math.PI;
      smile.position.set(0, 77.5, 18.4);
      bodyGroup.add(smile);

      makeNameplate(
        {
          text: displayName,
          maxWidth: 56 * tScale,
          maxHeight: 8.6 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: cyanMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 6.2,
          z: baseD / 2 + 0.3,
        },
        bodyGroup,
        textGroup
      );

      // Pens squarely INSIDE the left & right open cups + mini paperclips in tray
      const p1 = makePenProp('#2563EB', '#E2E8F0', 110, 4.1);
      p1.position.set(-36, 12, -5);
      p1.rotation.set(-0.08, 0.2, 0.1);
      const p2 = makePenProp('#FACC15', '#1E293B', 102, 4.4);
      p2.position.set(-31, 12, -2);
      p2.rotation.set(0.06, -0.1, -0.06);
      const p3 = makePenProp('#1E293B', '#CBD5E1', 112, 4.0, true);
      p3.position.set(32, 12, -5);
      p3.rotation.set(-0.06, 0, -0.08);
      const p4 = makePenProp('#94A3B8', '#E2E8F0', 106, 3.8);
      p4.position.set(37, 12, -2);
      p4.rotation.set(0.08, 0.1, -0.1);
      propsGroup.add(p1, p2, p3, p4);

      const clipMat = extraMat('#CBD5E1', 0.22, 0.9);
      for (let i = 0; i < 3; i++) {
        const clip = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.6, 8, 18), clipMat);
        clip.rotation.x = Math.PI / 2;
        clip.scale.set(1.75, 0.8, 1);
        clip.position.set(8 + i * 7, 17.2, 24 + (i % 2 === 0 ? -1.5 : 1.5));
        clip.rotation.z = i * 0.4;
        propsGroup.add(clip);
      }
      break;
    }

    // -----------------------------------------------------------------------
    // 2. KINETIC DNA DOUBLE HELIX
    // Matches photo #2: teal & coral double helix ribbons rising cleanly above
    // a blue lazy-Susan pie-slice base with open spiral pen slots (no solid core!).
    // -----------------------------------------------------------------------
    case 'dna-helix': {
      const baseR = 46;
      const helixR = 23;
      const helixH = 104;
      const turns = 1.65;
      const strandA = bodyMat; // cyan/teal
      const strandB = accentMat; // coral/salmon
      const baseBlue = extraMat('#24568A', 0.45, 0.12);
      const rungLight = extraMat('#E2E8F0', 0.42, 0.18);

      // Stepped rotating lazy-Susan base disc with pie-slice compartments
      const subBase = addShadowMesh(new THREE.CylinderGeometry(baseR, baseR + 2.5, 8, 42), darkRecessMat);
      subBase.position.y = 4;
      bodyGroup.add(subBase);

      const floorDisc = addShadowMesh(new THREE.CylinderGeometry(baseR - 0.5, baseR - 0.5, 6.5, 42), baseBlue);
      floorDisc.position.y = 10.75;
      bodyGroup.add(floorDisc);

      // Raised outer lip wall creating sunken lazy-Susan rim tray
      const rimWall = makeHollowCylinder(baseR - 0.5, baseR - 5.5, 8.5, 0.5);
      rimWall.material = strandA;
      rimWall.position.y = 11;
      bodyGroup.add(rimWall);

      // 4 radial pie-slice compartment dividers
      for (let i = 0; i < 4; i++) {
        const ang = (i * Math.PI) / 2;
        const div = makeSolidBox(22, 6, 2.8, strandA, Math.cos(ang) * 30, 15.5, Math.sin(ang) * 30);
        div.rotation.y = -ang;
        bodyGroup.add(div);
      }

      // 4 recessed hollow pen socket rings around center inside the open helix cage
      const socketAngles = [0.4, 2.0, 3.55, 5.1];
      const penSocketPts: THREE.Vector3[] = [];
      socketAngles.forEach((a) => {
        const pt = new THREE.Vector3(Math.cos(a) * 11, 11, Math.sin(a) * 11);
        penSocketPts.push(pt);
        bodyGroup.add(
          makeOpenSocket(pt, new THREE.Vector3(pt.x, 22, pt.z), 7.8, 5.6, strandA, darkRecessMat)
        );
      });

      // Open sculptural double helix backbones (NO solid center cylinder!)
      const ptsA: THREE.Vector3[] = [];
      const ptsB: THREE.Vector3[] = [];
      const segs = 44;
      for (let i = 0; i <= segs; i++) {
        const t = i / segs;
        const y = 16 + t * helixH;
        const ang = t * turns * Math.PI * 2;
        ptsA.push(new THREE.Vector3(Math.cos(ang) * helixR, y, Math.sin(ang) * helixR));
        ptsB.push(new THREE.Vector3(Math.cos(ang + Math.PI) * helixR, y, Math.sin(ang + Math.PI) * helixR));
      }
      const curveA = new THREE.CatmullRomCurve3(ptsA);
      const curveB = new THREE.CatmullRomCurve3(ptsB);
      bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(curveA, 64, 4.4, 14, false), strandA));
      bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(curveB, 64, 4.4, 14, false), strandB));

      // Two-tone base-pair ladder rungs forming spiral guide slots
      for (let i = 1; i < 15; i++) {
        const t = i / 15;
        const pA = curveA.getPoint(t);
        const pB = curveB.getPoint(t);
        // Leave generous hollow spacing every 3rd rung so diagonal pens slide smoothly through
        if (i % 3 === 0) {
          const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
          const dA = new THREE.Vector3().subVectors(mid, pA).normalize();
          const dB = new THREE.Vector3().subVectors(mid, pB).normalize();
          bodyGroup.add(makeStrut(pA, pA.clone().addScaledVector(dA, 7.5), 2.1, strandA, 8));
          bodyGroup.add(makeStrut(pB, pB.clone().addScaledVector(dB, 7.5), 2.1, strandB, 8));
        } else {
          const mid = new THREE.Vector3().addVectors(pA, pB).multiplyScalar(0.5);
          bodyGroup.add(makeStrut(pA, mid, 2.0, i % 2 === 0 ? strandA : rungLight, 8));
          bodyGroup.add(makeStrut(mid, pB, 2.0, i % 2 === 0 ? strandB : rungLight, 8));
        }
      }

      // Open top collar ring
      const topRing = addShadowMesh(new THREE.TorusGeometry(helixR, 3.4, 12, 36), strandA);
      topRing.rotation.x = Math.PI / 2;
      topRing.position.y = 16 + helixH;
      bodyGroup.add(topRing);

      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR - 1.0,
        maxArcAngle: 1.57,
        maxHeight: 7.4 * tScale,
        depth: tDepth + 0.6,
        material: textMat,
      });
      curvedText.position.y = 13.0;
      textGroup.add(curvedText);

      // Diagonal pens resting cleanly inside the open base sockets & poking out helix gaps
      const p1 = makePenProp('#1E293B', '#CBD5E1', 118, 3.9);
      p1.position.set(penSocketPts[0].x, 14, penSocketPts[0].z);
      p1.rotation.set(-0.22, 0.2, 0.28);
      const p2 = makePenProp('#0284C7', '#E2E8F0', 114, 3.9);
      p2.position.set(penSocketPts[2].x, 14, penSocketPts[2].z);
      p2.rotation.set(0.18, -0.3, -0.26);
      const p3 = makePenProp('#E8736A', '#F1F5F9', 112, 3.8, true);
      p3.position.set(penSocketPts[1].x, 14, penSocketPts[1].z);
      p3.rotation.set(0.12, 0, 0.16);
      propsGroup.add(p1, p2, p3);
      break;
    }

    // -----------------------------------------------------------------------
    // 3. BRONCHIAL TREE & LUNG AIRWAY RACK
    // Matches photo #3: cream trachea trunk & ribbed bone base with 2 square
    // sticky-note wells, branching into wide dusty-rose hollow tube sockets.
    // -----------------------------------------------------------------------
    case 'bronchial-tree': {
      const boneMat = bodyMat; // cream/ivory
      const roseMat = accentMat; // dusty rose pink
      const baseW = 74;
      const baseD = 54;

      // Sculpted organic bone base plate with 2 front sticky-note recessed wells
      bodyGroup.add(makeRoundedSlab(baseW, baseD, 11, 14, boneMat, 1.0));
      for (const sx of [-19, 19]) {
        const tray = makeRoundedSlab(24, 22, 5.5, 4, boneMat, 0.5);
        tray.position.set(sx, 8.5, 13);
        bodyGroup.add(tray);
        const well = makeRoundedSlab(19, 17, 3.2, 3, darkRecessMat, 0.25);
        well.position.set(sx, 11.4, 13);
        bodyGroup.add(well);
      }

      // Flared trachea trunk with realistic cartilage rings
      const trunk = addShadowMesh(new THREE.CylinderGeometry(10.5, 14.5, 38, 22), boneMat);
      trunk.position.set(0, 29, -4);
      bodyGroup.add(trunk);
      for (let i = 0; i < 4; i++) {
        const ring = addShadowMesh(new THREE.TorusGeometry(11.2 + (3 - i) * 0.6, 1.4, 8, 24), boneMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.set(0, 19 + i * 7.5, -4);
        bodyGroup.add(ring);
      }

      // Helper for solid organic curved branch limb + genuine open hollow socket tip
      const addBranchAndSocket = (
        points: THREE.Vector3[],
        limbR: number,
        socketOuterR: number,
        socketInnerR: number,
        socketLen: number,
        withPen?: { hex: string; clip: string }
      ) => {
        const curve = new THREE.CatmullRomCurve3(points);
        bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(curve, 18, limbR, 12, false), roseMat));

        const tip = points[points.length - 1];
        const prev = points[points.length - 2];
        const dir = new THREE.Vector3().subVectors(tip, prev).normalize();
        const sockEnd = tip.clone().addScaledVector(dir, socketLen);
        bodyGroup.add(makeOpenSocket(tip, sockEnd, socketOuterR, socketInnerR, roseMat, darkRecessMat));

        if (withPen) {
          const pen = makePenProp(withPen.hex, withPen.clip, 66, Math.min(4.0, socketInnerR - 1.3));
          orientAlong(pen, tip.clone().addScaledVector(dir, 3.5), dir);
          propsGroup.add(pen);
        }
      };

      // Symmetrical branching dusty-rose bronchial airway fan with hollow tip sockets
      addBranchAndSocket(
        [new THREE.Vector3(0, 44, -4), new THREE.Vector3(-4, 62, -4), new THREE.Vector3(-12, 82, -2)],
        6.2, 8.0, 5.6, 20, { hex: '#1E293B', clip: '#CBD5E1' }
      );
      addBranchAndSocket(
        [new THREE.Vector3(0, 44, -4), new THREE.Vector3(4, 62, -4), new THREE.Vector3(12, 82, -2)],
        6.2, 8.0, 5.6, 20, { hex: '#0284C7', clip: '#E2E8F0' }
      );
      addBranchAndSocket(
        [new THREE.Vector3(-5, 42, -4), new THREE.Vector3(-22, 58, -1), new THREE.Vector3(-34, 72, 2)],
        5.5, 7.6, 5.3, 19, { hex: '#2563EB', clip: '#E2E8F0' }
      );
      addBranchAndSocket(
        [new THREE.Vector3(5, 42, -4), new THREE.Vector3(22, 58, -1), new THREE.Vector3(34, 72, 2)],
        5.5, 7.6, 5.3, 19, { hex: '#E11D48', clip: '#F1F5F9' }
      );
      addBranchAndSocket(
        [new THREE.Vector3(-6, 38, -2), new THREE.Vector3(-28, 48, 4), new THREE.Vector3(-44, 56, 7)],
        4.9, 7.2, 5.0, 17, { hex: '#334155', clip: '#CBD5E1' }
      );
      addBranchAndSocket(
        [new THREE.Vector3(6, 38, -2), new THREE.Vector3(28, 48, 4), new THREE.Vector3(44, 56, 7)],
        4.9, 7.2, 5.0, 17, { hex: '#FACC15', clip: '#1E293B' }
      );
      addBranchAndSocket(
        [new THREE.Vector3(-8, 40, -6), new THREE.Vector3(-24, 68, -10), new THREE.Vector3(-31, 86, -12)],
        4.6, 7.0, 4.8, 16
      );
      addBranchAndSocket(
        [new THREE.Vector3(8, 40, -6), new THREE.Vector3(24, 68, -10), new THREE.Vector3(31, 86, -12)],
        4.6, 7.0, 4.8, 16
      );

      makeNameplate(
        {
          text: displayName,
          maxWidth: 48 * tScale,
          maxHeight: 8.2 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: roseMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 6.2,
          z: baseD / 2 + 0.3,
        },
        bodyGroup,
        textGroup
      );

      // Mini yellow sticky note pad resting in left root tray
      const note = makeSolidBox(15, 3.0, 13, extraMat('#FEF08A', 0.85, 0.02), -19, 14.5, 13);
      propsGroup.add(note);
      break;
    }

    // -----------------------------------------------------------------------
    // 4. TENSEGRITY LEVITATING STETHOSCOPE DOCK
    // Matches photo #4: grey rim + coiled navy stethoscope base with chestpiece,
    // opposing grey C-brackets linked by tension cable, floating slatted navy basket.
    // -----------------------------------------------------------------------
    case 'tensegrity-steth': {
      const navyMat = bodyMat;
      const greyMat = accentMat;
      const metalMat = extraMat('#CBD5E1', 0.25, 0.88);
      const baseR = 44;

      // Thin grey outer circular base ring + low deck pad
      const basePad = addShadowMesh(new THREE.CylinderGeometry(baseR, baseR + 1.5, 7, 42), greyMat);
      basePad.position.y = 3.5;
      bodyGroup.add(basePad);
      const innerPad = addShadowMesh(new THREE.CylinderGeometry(baseR - 5, baseR - 5, 7.4, 38), extraMat('#C5CDD8', 0.65, 0.08));
      innerPad.position.y = 3.7;
      bodyGroup.add(innerPad);

      // Coiled dark-navy stethoscope tubing resting across base
      const stethCoil = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-28, 10, -14),
        new THREE.Vector3(-34, 10, 6),
        new THREE.Vector3(-18, 10, 28),
        new THREE.Vector3(10, 10, 28),
        new THREE.Vector3(30, 10, 10),
        new THREE.Vector3(24, 10, -16),
        new THREE.Vector3(-4, 10, -24),
        new THREE.Vector3(-22, 10, -4),
        new THREE.Vector3(-6, 10, 12),
        new THREE.Vector3(18, 10, 18),
      ]);
      bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(stethCoil, 56, 3.6, 12, false), navyMat));

      // Metal stethoscope chestpiece resting on front-right rim
      const bell = addShadowMesh(new THREE.CylinderGeometry(10.5, 11.5, 5.2, 24), metalMat);
      bell.position.set(22, 9.5, 22);
      bodyGroup.add(bell);
      const diaphragm = addShadowMesh(new THREE.CylinderGeometry(8.2, 8.2, 5.8, 22), darkRecessMat);
      diaphragm.position.set(22, 9.6, 22);
      bodyGroup.add(diaphragm);

      // Lower grey C-arm bracket rising from rear-left up & curving inward
      const lowerArm = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-30, 6, -12),
        new THREE.Vector3(-34, 24, -14),
        new THREE.Vector3(-26, 46, -10),
        new THREE.Vector3(-6, 46, -2),
        new THREE.Vector3(0, 46, 0),
      ]);
      bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(lowerArm, 28, 4.2, 12, false), greyMat));

      // Upper grey inverted C-arm hanging down from the floating basket's left rim
      const upperArm = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-24, 96, -2),
        new THREE.Vector3(-28, 72, -16),
        new THREE.Vector3(-18, 30, -10),
        new THREE.Vector3(0, 28, 0),
      ]);
      bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(upperArm, 32, 3.8, 12, false), greyMat));

      // Central vertical taut steel tension cable (y = 28 to y = 46)
      bodyGroup.add(makeStrut(new THREE.Vector3(0, 28, 0), new THREE.Vector3(0, 46, 0), 1.15, metalMat, 8));

      // Floating open slatted navy-blue pen basket (y = 50..96)
      const basketY = 50;
      const basketH = 46;
      const basketR = 23;

      const basketFloor = addShadowMesh(new THREE.CylinderGeometry(basketR, basketR - 2, 4.5, 32), greyMat);
      basketFloor.position.y = basketY + 2;
      bodyGroup.add(basketFloor);

      // 12 vertical slats forming an airy hollow pen cage
      const slats = 12;
      for (let i = 0; i < slats; i++) {
        const a = (i / slats) * Math.PI * 2;
        const bar = addShadowMesh(new THREE.CylinderGeometry(1.75, 1.75, basketH, 10), navyMat);
        bar.position.set(Math.cos(a) * (basketR - 1.5), basketY + basketH / 2, Math.sin(a) * (basketR - 1.5));
        bodyGroup.add(bar);
      }

      // Open grey top rim collar
      const topRim = makeHollowCylinder(basketR + 2.2, basketR - 3.6, 5.5, 0.7);
      topRim.material = greyMat;
      topRim.position.y = basketY + basketH - 2.5;
      bodyGroup.add(topRim);

      // 2 outer steel equilibrium tension cables linking base rim up to basket bottom
      for (const a of [0.55, 2.35, 4.6]) {
        const bPt = new THREE.Vector3(Math.cos(a) * (baseR - 4), 7.5, Math.sin(a) * (baseR - 4));
        const tPt = new THREE.Vector3(Math.cos(a) * (basketR - 1), basketY + 1.5, Math.sin(a) * (basketR - 1));
        bodyGroup.add(makeStrut(bPt, tPt, 0.8, metalMat, 6));
      }

      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR - 0.1,
        maxArcAngle: 1.57,
        maxHeight: 6.2 * tScale,
        depth: tDepth,
        material: textMat,
      });
      curvedText.position.y = 4.2;
      textGroup.add(curvedText);

      // Upright pens resting cleanly INSIDE the open floating basket
      const p1 = makePenProp('#1E293B', '#CBD5E1', 96, 4.0);
      p1.position.set(-7, basketY + 5, -5);
      p1.rotation.z = 0.08;
      const p2 = makePenProp('#0284C7', '#E2E8F0', 102, 4.0);
      p2.position.set(1, basketY + 5, -7);
      const p3 = makePenProp('#334155', '#94A3B8', 94, 3.8, true);
      p3.position.set(8, basketY + 5, 2);
      p3.rotation.z = -0.1;
      const p4 = makePenProp('#475569', '#E2E8F0', 90, 3.9);
      p4.position.set(-3, basketY + 5, 6);
      propsGroup.add(p1, p2, p3, p4);
      break;
    }

    // -----------------------------------------------------------------------
    // 5. VORONOI TRABECULAR BONE ORGANIZER
    // Matches photo #5: wide ivory rounded-square cushion block perforated
    // with REAL open circular/oval holes on TOP and SIDES for multi-angle pens.
    // -----------------------------------------------------------------------
    case 'voronoi-bone': {
      const boneMat = bodyMat;
      const W = 82;
      const D = 76;
      const H = 62;

      // Grounded bone base slab
      bodyGroup.add(makeRoundedSlab(W + 4, D + 4, 8, 12, boneMat, 1.0));

      // Dark hollow floor inside bone matrix
      const innerFloor = makeRoundedSlab(W - 12, D - 12, 3, 8, darkRecessMat, 0.2);
      innerFloor.position.y = 7.2;
      bodyGroup.add(innerFloor);

      // Top porous Voronoi plate perforated with 10 REAL pen holes (THREE.Path cutouts!)
      const topPlateShape = roundedRectShape(W, D, 16);
      const penHoles: [number, number, number][] = [
        [-22, -16, 8.2],
        [0, -18, 8.8],
        [22, -16, 8.0],
        [-26, 4, 7.6],
        [-8, 0, 8.6],
        [10, 2, 8.2],
        [26, 4, 7.4],
        [-18, 19, 7.6],
        [2, 20, 8.0],
        [20, 19, 7.2],
      ];
      penHoles.forEach(([hx, hy, hr]) => {
        const hole = new THREE.Path();
        hole.absarc(hx, hy, hr, 0, Math.PI * 2, true);
        topPlateShape.holes.push(hole);
      });

      const topPlateGeo = new THREE.ExtrudeGeometry(topPlateShape, {
        depth: 8,
        bevelEnabled: true,
        bevelThickness: 1.6,
        bevelSize: 1.2,
        bevelSegments: 2,
        curveSegments: 20,
      });
      topPlateGeo.rotateX(-Math.PI / 2);
      const topPlate = addShadowMesh(topPlateGeo, boneMat);
      topPlate.position.y = H - 8;
      bodyGroup.add(topPlate);

      // Build organic perforated trabecular side walls using hollow rounded rings
      const poreGridY = [19, 34, 48];
      const addWallPoreRing = (x: number, y: number, z: number, rotY: number, r: number) => {
        const ring = addShadowMesh(new THREE.TorusGeometry(r, 2.75, 10, 20), boneMat);
        ring.position.set(x, y, z);
        ring.rotation.y = rotY;
        bodyGroup.add(ring);
      };

      // Front & Back porous trabecular walls (leaving real open holes inside every ring!)
      for (const sideZ of [-1, 1]) {
        poreGridY.forEach((py, row) => {
          const xs = row % 2 === 0 ? [-28, -14, 0, 14, 28] : [-21, -7, 7, 21];
          xs.forEach((px) => addWallPoreRing(px, py, sideZ * (D / 2 - 2), 0, 6.2));
        });
      }
      // Left & Right porous trabecular walls
      for (const sideX of [-1, 1]) {
        poreGridY.forEach((py, row) => {
          const zs = row % 2 === 0 ? [-22, -7.5, 7.5, 22] : [-15, 0, 15];
          zs.forEach((pz) => addWallPoreRing(sideX * (W / 2 - 2), py, pz, Math.PI / 2, 6.2));
        });
      }

      // Vertical corner trabecular pillars binding base slab to porous top plate
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const pillar = addShadowMesh(new THREE.CylinderGeometry(5.6, 6.2, H - 6, 12), boneMat);
          pillar.position.set(sx * (W / 2 - 6), H / 2, sz * (D / 2 - 6));
          bodyGroup.add(pillar);
        }
      }

      // Low-profile front nameplate along solid bottom plinth edge
      makeNameplate(
        {
          text: displayName,
          maxWidth: 50 * tScale,
          maxHeight: 6.4 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: accentMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 4.5,
          z: D / 2 + 2.3,
        },
        bodyGroup,
        textGroup
      );

      // Pens entering right through the genuine open top Voronoi cell holes!
      // Note: rotateX(-PI/2) maps shape (hx, hy) -> world (hx, y, -hy).
      const penSpecs: [number, number, string, string, number, number][] = [
        [-22, -16, '#DC2626', '#F1F5F9', 0.14, -0.06],
        [0, -18, '#1E293B', '#CBD5E1', 0.04, 0.05],
        [22, -16, '#2563EB', '#E2E8F0', -0.14, -0.08],
        [-8, 0, '#16A34A', '#E2E8F0', 0.08, 0.06],
        [20, 19, '#1D4ED8', '#CBD5E1', -0.12, 0.08],
      ];
      penSpecs.forEach(([hx, hy, hex, clip, rx, rz]) => {
        const pen = makePenProp(hex, clip, 108, 4.0);
        pen.position.set(hx, 10, -hy);
        pen.rotation.set(rx, 0, rz);
        propsGroup.add(pen);
      });
      break;
    }

    // -----------------------------------------------------------------------
    // 6. NOVELTY "RX PEN-ICILLIN" PILL BOTTLE
    // Matches photo #6: amber bottle with crisp white prescription label AND
    // a REAL perforated white safety cap lid containing 6 open circular pen holes!
    // -----------------------------------------------------------------------
    case 'rx-pill-bottle': {
      const outerR = 37;
      const innerR = 31.5;
      const bottleH = 104;
      const labelMat = extraMat('#F4EFE6', 0.68, 0.04);
      const capWhiteMat = accentMat;

      // Grounded bottle bottom
      const floor = addShadowMesh(new THREE.CylinderGeometry(outerR, outerR - 1.5, 7, 42), bodyMat);
      floor.position.y = 3.5;
      bodyGroup.add(floor);

      // Hollow amber prescription bottle wall
      const wall = makeHollowCylinder(outerR, innerR, bottleH - 14, 0.8);
      wall.material = bodyMat;
      wall.position.y = 5;
      bodyGroup.add(wall);

      // Dark bottom interior disk visible down through cap holes
      const innerDarkFloor = addShadowMesh(new THREE.CylinderGeometry(innerR - 0.2, innerR - 0.2, 2, 32), darkRecessMat);
      innerDarkFloor.position.y = 7.5;
      bodyGroup.add(innerDarkFloor);

      // White ribbed child-resistant safety cap collar rim
      const capRing = makeHollowCylinder(outerR + 3.4, innerR + 0.5, 16, 0.7);
      capRing.material = capWhiteMat;
      capRing.position.y = bottleH - 12;
      bodyGroup.add(capRing);

      // Knurled white grip ribs around cap perimeter
      for (let i = 0; i < 30; i++) {
        const a = (i / 30) * Math.PI * 2;
        const rib = makeSolidBox(
          1.9, 14.5, 2.2, capWhiteMat,
          Math.cos(a) * (outerR + 3.8), bottleH - 4, Math.sin(a) * (outerR + 3.8)
        );
        rib.rotation.y = -a + Math.PI / 2;
        bodyGroup.add(rib);
      }

      // PERFORATED WHITE CAP TOP PLATE with 6 real open pen holes!
      const capTopShape = new THREE.Shape();
      capTopShape.absarc(0, 0, outerR + 3.0, 0, Math.PI * 2, false);
      const capHoles: [number, number, number][] = [
        [0, 0, 8.2],
        [0, 19.5, 7.2],
        [16.9, 9.8, 7.2],
        [16.9, -9.8, 7.2],
        [0, -19.5, 7.2],
        [-16.9, -9.8, 7.2],
        [-16.9, 9.8, 7.2],
      ];
      capHoles.forEach(([hx, hy, hr]) => {
        const h = new THREE.Path();
        h.absarc(hx, hy, hr, 0, Math.PI * 2, true);
        capTopShape.holes.push(h);
      });
      const capLidGeo = new THREE.ExtrudeGeometry(capTopShape, {
        depth: 5.5,
        bevelEnabled: true,
        bevelThickness: 0.7,
        bevelSize: 0.5,
        bevelSegments: 2,
        curveSegments: 24,
      });
      capLidGeo.rotateX(-Math.PI / 2);
      const capLid = addShadowMesh(capLidGeo, capWhiteMat);
      capLid.position.y = bottleH - 1.5;
      bodyGroup.add(capLid);

      // Subtle dark collars inside each cap hole so openings pop clearly
      capHoles.forEach(([hx, hy, hr]) => {
        const collar = makeHollowCylinder(hr + 0.1, hr - 0.7, 7.5, 0.1);
        collar.material = darkRecessMat;
        collar.position.set(hx, bottleH - 3.5, -hy);
        bodyGroup.add(collar);
      });

      // Front prescription label band
      const labelShell = makeHollowCylinder(outerR + 0.9, outerR - 0.4, 58, 0.25);
      labelShell.material = labelMat;
      labelShell.position.y = 26;
      bodyGroup.add(labelShell);

      // Raised embossed lettering matching photo #6
      const rxText = buildCurvedTextGroup({
        text: 'RX PEN-ICILLIN',
        radius: outerR + 0.7,
        maxArcAngle: 1.98,
        maxHeight: 9.2,
        depth: 1.7,
        material: bodyMat,
      });
      rxText.position.y = 70;
      bodyGroup.add(rxText);

      const subText = buildCurvedTextGroup({
        text: 'TAKE FOR WRITING',
        radius: outerR + 0.7,
        maxArcAngle: 1.95,
        maxHeight: 5.6,
        depth: 1.3,
        material: darkRecessMat,
      });
      subText.position.y = 55;
      bodyGroup.add(subText);

      const qtyText = buildCurvedTextGroup({
        text: 'QTY: ALL PENS',
        radius: outerR + 0.7,
        maxArcAngle: 1.8,
        maxHeight: 4.8,
        depth: 1.2,
        material: darkRecessMat,
      });
      qtyText.position.y = 39;
      bodyGroup.add(qtyText);

      // User custom name wrapped along the lower outer amber wall
      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: outerR - 0.1,
        maxArcAngle: 1.62,
        maxHeight: 8.2 * tScale,
        depth: tDepth,
        material: textMat,
      });
      curvedText.position.y = 14.5;
      textGroup.add(curvedText);

      // Pens emerging precisely through individual cap holes!
      const bottlePens: [number, number, string, string][] = [
        [0, 0, '#1E293B', '#CBD5E1'],
        [-16.9, 9.8, '#2563EB', '#E2E8F0'],
        [16.9, 9.8, '#FACC15', '#1E293B'],
        [0, -19.5, '#0F172A', '#94A3B8'],
        [16.9, -9.8, '#3B82F6', '#E2E8F0'],
      ];
      bottlePens.forEach(([hx, hy, hex, clip]) => {
        const pen = makePenProp(hex, clip, 134, 4.0);
        pen.position.set(hx, 10, -hy);
        propsGroup.add(pen);
      });
      break;
    }

    // -----------------------------------------------------------------------
    // 7. TOMOGRAPHIC MRI / CT CROSS-SECTION
    // Matches photo #7: stacked blue & charcoal horizontal slices shaped like
    // a human HEAD side-profile facing LEFT, with a deep open crown pen well.
    // -----------------------------------------------------------------------
    case 'mri-slices': {
      const blueSliceMat = bodyMat;
      const darkSliceMat = accentMat;

      // Grounded dark oval scanner pedestal
      const base = makeRoundedSlab(68, 60, 10, 14, darkSliceMat, 1.0);
      base.position.set(4, 0, 0);
      bodyGroup.add(base);

      // Vertical spine alignment rods tying slices into one printable object
      for (const rz of [-18, 18]) {
        const rod = addShadowMesh(new THREE.CylinderGeometry(2.8, 2.8, 92, 12), darkSliceMat);
        rod.position.set(14, 52, rz);
        bodyGroup.add(rod);
      }

      // Authentic horizontal head side-profile tiers (xOffset pushes nose/chin left to -X)
      const slices = [
        { cx: 8, rx: 25, rz: 21, hasNose: false, openTop: false }, // neck base
        { cx: 6, rx: 26, rz: 22, hasNose: false, openTop: false }, // upper neck
        { cx: 1, rx: 32, rz: 25, hasNose: false, openTop: false }, // chin / jaw
        { cx: 0, rx: 35, rz: 28, hasNose: false, openTop: true },  // lower mouth
        { cx: -1, rx: 36, rz: 30, hasNose: false, openTop: true }, // upper lip
        { cx: -1, rx: 37, rz: 31, hasNose: true, openTop: true },  // nose bridge tip
        { cx: 1, rx: 38, rz: 32, hasNose: true, openTop: true },   // upper nose
        { cx: 2, rx: 39, rz: 33, hasNose: false, openTop: true },  // eye socket / brow
        { cx: 2, rx: 39, rz: 33, hasNose: false, openTop: true },  // forehead
        { cx: 4, rx: 37, rz: 31, hasNose: false, openTop: true },  // mid cranium
        { cx: 6, rx: 34, rz: 29, hasNose: false, openTop: true },  // upper cranium
        { cx: 7, rx: 30, rz: 26, hasNose: false, openTop: true },  // top flat crown well
      ];

      slices.forEach((s, i) => {
        const y = 11 + i * 7.8;
        const outer = new THREE.Shape();
        outer.absellipse(s.cx, 0, s.rx, s.rz, 0, Math.PI * 2, false, 0);

        const sliceMat = i % 2 === 0 ? darkSliceMat : blueSliceMat;
        let geo: THREE.ExtrudeGeometry;

        if (s.openTop) {
          // Real open hollow interior cavity forming the pen compartment!
          const hole = new THREE.Path();
          hole.absellipse(s.cx + 4, 0, Math.max(12, s.rx - 12), Math.max(11, s.rz - 10), 0, Math.PI * 2, true, 0);
          geo = makeHollowExtrude(outer, hole, 4.6, 0.5);
        } else {
          geo = new THREE.ExtrudeGeometry(outer, {
            depth: 4.6,
            bevelEnabled: true,
            bevelThickness: 0.5,
            bevelSize: 0.4,
            bevelSegments: 2,
            curveSegments: 24,
          });
          geo.rotateX(-Math.PI / 2);
          geo.translate(0, 0.5, 0);
        }

        const mesh = addShadowMesh(geo, sliceMat);
        mesh.position.y = y;
        bodyGroup.add(mesh);

        // Sculpted protruding nose ridge pointing LEFT (-X)
        if (s.hasNose) {
          const nose = makeRoundedSlab(14, 12, 4.8, 4, sliceMat, 0.5);
          nose.position.set(s.cx - s.rx - 3, y, 0);
          bodyGroup.add(nose);
        }
      });

      // Dark solid floor at bottom of upper hollow cavity (y=32) so pens stay inside
      const cavityFloor = addShadowMesh(new THREE.CylinderGeometry(22, 22, 3, 24), darkRecessMat);
      cavityFloor.position.set(6, 32, 0);
      bodyGroup.add(cavityFloor);

      // Rear structural spine column connecting slices behind the pen well
      bodyGroup.add(makeSolidBox(10, 88, 22, darkSliceMat, 30, 52, 0));

      makeNameplate(
        {
          text: displayName,
          maxWidth: 44 * tScale,
          maxHeight: 6.4 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: blueSliceMat,
          backingMat: darkRecessMat,
          x: 4,
          y: 5.5,
          z: 30.3,
        },
        bodyGroup,
        textGroup
      );

      // Upright pens sitting neatly inside the open top MRI head crown cavity
      const mriPens: [number, number, string, string][] = [
        [-6, -8, '#1E293B', '#CBD5E1'],
        [4, -10, '#64748B', '#E2E8F0'],
        [14, -7, '#0284C7', '#E2E8F0'],
        [-2, 8, '#334155', '#CBD5E1'],
        [10, 7, '#0F172A', '#94A3B8'],
      ];
      mriPens.forEach(([px, pz, hex, clip]) => {
        const pen = makePenProp(hex, clip, 106, 3.9);
        pen.position.set(px, 34, pz);
        propsGroup.add(pen);
      });
      break;
    }

    // -----------------------------------------------------------------------
    // 8. SURGICAL CLAMP & KIDNEY TRAY CADDY
    // Matches photo #8: deep contoured metallic kidney dish with divided front
    // compartments + 5 upright silver hemostat clamps with hollow blue sockets.
    // -----------------------------------------------------------------------
    case 'surgical-tray': {
      const steelMat = bodyMat;
      const blueCollarMat = accentMat;

      // Contoured kidney-bean outer footprint
      const kidneyOuter = new THREE.Shape();
      kidneyOuter.moveTo(-54, 0);
      kidneyOuter.bezierCurveTo(-56, 28, -24, 34, 0, 21);
      kidneyOuter.bezierCurveTo(24, 34, 56, 28, 54, 0);
      kidneyOuter.bezierCurveTo(52, -28, 20, -34, 0, -29);
      kidneyOuter.bezierCurveTo(-20, -34, -52, -28, -54, 0);

      // Solid bottom floor slab of kidney dish
      const floorGeo = new THREE.ExtrudeGeometry(kidneyOuter, {
        depth: 6,
        bevelEnabled: true,
        bevelThickness: 1.0,
        bevelSize: 1.0,
        bevelSegments: 2,
        curveSegments: 28,
      });
      floorGeo.rotateX(-Math.PI / 2);
      floorGeo.translate(0, 1.0, 0);
      bodyGroup.add(addShadowMesh(floorGeo, steelMat));

      // Raised kidney outer rim wall carving a REAL sunken basin!
      const rimHole = new THREE.Path();
      rimHole.moveTo(-47, 0);
      rimHole.bezierCurveTo(-48, 21, -20, 26, 0, 14);
      rimHole.bezierCurveTo(20, 26, 48, 21, 47, 0);
      rimHole.bezierCurveTo(45, -21, 16, -26, 0, -22);
      rimHole.bezierCurveTo(-16, -26, -45, -21, -47, 0);

      const rimOuter = new THREE.Shape(kidneyOuter.getPoints(56));
      const rimGeo = makeHollowExtrude(rimOuter, rimHole, 13, 0.9);
      const rimMesh = addShadowMesh(rimGeo, steelMat);
      rimMesh.position.y = 6.5;
      bodyGroup.add(rimMesh);

      // Internal basin divider walls creating 3 surgical supply compartments
      bodyGroup.add(makeSolidBox(3, 10, 24, blueCollarMat, -18, 11.5, 10));
      bodyGroup.add(makeSolidBox(3, 10, 24, blueCollarMat, 18, 11.5, 10));

      // Row of 5 upright silver hemostat surgical clamp towers with open blue pen collars
      const xs = [-36, -18, 0, 18, 36];
      xs.forEach((x, idx) => {
        const g = new THREE.Group();
        g.position.set(x, 6, -13);

        // Twin finger-loop rings resting inside rear dish edge
        for (const side of [-1, 1]) {
          const ring = addShadowMesh(new THREE.TorusGeometry(6.4, 1.85, 8, 20), steelMat);
          ring.position.set(side * 6.2, 11, 0);
          g.add(ring);

          // Crossing scissor shank bars
          const shank = makeSolidBox(2.9, 58, 4.4, steelMat, side * 3.1, 44, 0);
          shank.rotation.z = side * -0.05;
          g.add(shank);
        }

        // Box-lock pivot screw
        const pivot = addShadowMesh(new THREE.CylinderGeometry(3.8, 3.8, 7.2, 14), blueCollarMat);
        pivot.rotation.x = Math.PI / 2;
        pivot.position.set(0, 46, 0);
        g.add(pivot);

        // Upright open hollow blue rubber pen collar at top of hemostat
        g.add(makeOpenSocket(new THREE.Vector3(0, 16, 0), new THREE.Vector3(0, 38, 0), 7.8, 5.4, blueCollarMat, darkRecessMat));
        bodyGroup.add(g);

        // Pens inserted straight into the hollow clamp collars
        if (idx < 4) {
          const cols = ['#1E293B', '#2563EB', '#0F172A', '#64748B'];
          const pen = makePenProp(cols[idx], '#E2E8F0', 78 + (idx % 2) * 8, 3.8, idx === 3);
          pen.position.set(x, 24, -13);
          propsGroup.add(pen);
        }
      });

      makeNameplate(
        {
          text: displayName,
          maxWidth: 46 * tScale,
          maxHeight: 6.8 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: blueCollarMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 8.5,
          z: 27.5,
        },
        bodyGroup,
        textGroup
      );

      // Tiny gauze pad & paperclips inside sunken kidney tray compartments
      const gauze = makeRoundedSlab(20, 14, 4.5, 2.5, extraMat('#F8FAFC', 0.9, 0.01), 0.5);
      gauze.position.set(0, 7.5, 8);
      propsGroup.add(gauze);
      break;
    }

    // -----------------------------------------------------------------------
    // 9. ECG HEARTBEAT PULSE WAVE RIBBON
    // Matches photo #9: bright red body with crisp white P-QRS-T heartbeat edge
    // stripes along front & back walls, flanking open circular pen holes & shelf.
    // -----------------------------------------------------------------------
    case 'ecg-ribbon': {
      const redMat = bodyMat;
      const whiteMat = accentMat;
      const baseW = 114;
      const baseD = 54;

      // Grounded red desk tray slab with open circular pen holes carved right into deck
      const deckShape = roundedRectShape(baseW, baseD, 7);
      const holeCoords: [number, number][] = [
        [-42, -6],
        [-25, -6],
        [-7, -6],
        [15, -6],
        [33, -6],
        [45, -6],
      ];
      holeCoords.forEach(([hx, hy]) => {
        const h = new THREE.Path();
        h.absarc(hx, hy, 6.2, 0, Math.PI * 2, true);
        deckShape.holes.push(h);
      });

      // Lower solid floor beneath holes (y = 0..5)
      bodyGroup.add(makeRoundedSlab(baseW, baseD, 6, 7, redMat, 0.8));

      // Perforated top deck holding pen holes (y = 5..20)
      const deckGeo = new THREE.ExtrudeGeometry(deckShape, {
        depth: 15,
        bevelEnabled: true,
        bevelThickness: 0.7,
        bevelSize: 0.6,
        bevelSegments: 2,
        curveSegments: 16,
      });
      deckGeo.rotateX(-Math.PI / 2);
      const deckMesh = addShadowMesh(deckGeo, redMat);
      deckMesh.position.y = 5.5;
      bodyGroup.add(deckMesh);

      // Dark bottom liners inside every pen hole so openings read deeply
      holeCoords.forEach(([hx, hy]) => {
        const collar = makeHollowCylinder(6.3, 5.4, 12, 0.1);
        collar.material = darkRecessMat;
        collar.position.set(hx, 8.5, -hy);
        bodyGroup.add(collar);
      });

      // ECG P-Q-R-S-T wave profile ribbon builder
      const wavePts: [number, number][] = [
        [-54, 18],
        [-38, 18],
        [-31, 30], // P
        [-24, 18],
        [-14, 18],
        [-8, 6],   // Q dip
        [2, 82],   // R tall spike!
        [12, 4],   // S trough
        [20, 18],
        [29, 40],  // T
        [38, 18],
        [54, 18],
      ];

      const addPulseWall = (zPos: number, depth: number) => {
        const s = new THREE.Shape();
        s.moveTo(wavePts[0][0], wavePts[0][1] + 7);
        for (let i = 1; i < wavePts.length; i++) s.lineTo(wavePts[i][0], wavePts[i][1] + 7);
        for (let i = wavePts.length - 1; i >= 0; i--) s.lineTo(wavePts[i][0], Math.max(4, wavePts[i][1] - 2));
        s.closePath();

        const g = new THREE.ExtrudeGeometry(s, {
          depth,
          bevelEnabled: true,
          bevelThickness: 0.7,
          bevelSize: 0.5,
          bevelSegments: 2,
        });
        const wall = addShadowMesh(g, redMat);
        wall.position.z = zPos;
        bodyGroup.add(wall);

        // Crisp white heartbeat pulse stripe along top ridge
        const pts3 = wavePts.map(([x, y]) => new THREE.Vector3(x, y + 6.5, zPos + depth / 2 + 0.5));
        const curve = new THREE.CatmullRomCurve3(pts3, false, 'catmullrom', 0.08);
        bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(curve, 64, 2.5, 10, false), whiteMat));
      };

      // Front and rear twin ECG pulse ribbons framing the open pen-hole deck!
      addPulseWall(10, 4.5);
      addPulseWall(-21, 5.5);

      // Front shallow horizontal marker shelf channel
      bodyGroup.add(makeSolidBox(baseW - 14, 4, 2.4, whiteMat, 0, 21.8, 22));

      makeNameplate(
        {
          text: displayName,
          maxWidth: 62 * tScale,
          maxHeight: 7.4 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: whiteMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 9.5,
          z: baseD / 2 + 0.3,
        },
        bodyGroup,
        textGroup
      );

      // Pens rising straight out of the perforated ECG trough holes + flat marker on shelf
      const ecgPens: [number, number, string, string][] = [
        [-42, -6, '#1E293B', '#CBD5E1'],
        [-25, -6, '#2563EB', '#E2E8F0'],
        [15, -6, '#16A34A', '#E2E8F0'],
        [33, -6, '#0F172A', '#94A3B8'],
      ];
      ecgPens.forEach(([hx, hy, hex, clip]) => {
        const pen = makePenProp(hex, clip, 94, 3.8);
        pen.position.set(hx, 8, -hy);
        propsGroup.add(pen);
      });

      const redMarker = makePenProp('#DC2626', '#F8FAFC', 68, 3.9, true);
      redMarker.rotation.z = Math.PI / 2;
      redMarker.position.set(22, 24.5, 18.5);
      propsGroup.add(redMarker);
      break;
    }

    // -----------------------------------------------------------------------
    // 10. CADUCEUS / ROD OF ASCLEPIUS PEN TOWER
    // Matches photo #10: dark slate-blue circular pedestal with wings badge,
    // central bronze staff bore, twin serpents (teal-blue & bronze), wide
    // carved brown wings flanking open angled pen sockets behind shoulders.
    // -----------------------------------------------------------------------
    case 'caduceus-tower': {
      const woodMat = bodyMat; // carved bronze/wood
      const slateMat = accentMat; // dark slate-blue
      const tealSerpentMat = extraMat('#437A9C', 0.42, 0.25);
      const baseR = 39;

      // Stepped classical slate-blue pedestal
      const p1 = addShadowMesh(new THREE.CylinderGeometry(baseR, baseR + 2.5, 8, 38), slateMat);
      p1.position.y = 4;
      bodyGroup.add(p1);
      const p2 = addShadowMesh(new THREE.CylinderGeometry(baseR - 8, baseR - 4, 8, 36), slateMat);
      p2.position.y = 11.5;
      bodyGroup.add(p2);

      // Central hollow fluted medical staff bore (genuine open hole at top!)
      bodyGroup.add(makeOpenSocket(new THREE.Vector3(0, 12, 0), new THREE.Vector3(0, 102, 0), 11.2, 8.0, woodMat, darkRecessMat));

      // Twin entwined serpents (one teal-blue, one bronze/wood) coiling upward
      for (let s = 0; s < 2; s++) {
        const pts: THREE.Vector3[] = [];
        const offset = s * Math.PI;
        for (let i = 0; i <= 40; i++) {
          const t = i / 40;
          const y = 18 + t * 70;
          const r = 13.5 + Math.sin(t * Math.PI) * 7;
          const a = t * Math.PI * 3.6 + offset;
          pts.push(new THREE.Vector3(Math.cos(a) * r, y, Math.sin(a) * r));
        }
        const curve = new THREE.CatmullRomCurve3(pts);
        const sMat = s === 0 ? tealSerpentMat : woodMat;
        bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(curve, 56, 3.2, 12, false), sMat));

        const headPt = curve.getPoint(1);
        const sHead = addShadowMesh(new THREE.SphereGeometry(4.6, 12, 10), sMat);
        sHead.scale.set(1.3, 0.85, 1.0);
        sHead.position.copy(headPt);
        bodyGroup.add(sHead);
      }

      // Carved spread feathered wings anchored behind top of staff
      for (const side of [-1, 1]) {
        const wShape = new THREE.Shape();
        wShape.moveTo(0, 4);
        wShape.quadraticCurveTo(side * 24, 18, side * 52, 26);
        wShape.lineTo(side * 46, 14);
        wShape.lineTo(side * 38, 8);
        wShape.lineTo(side * 31, 0);
        wShape.lineTo(side * 22, -6);
        wShape.lineTo(side * 10, -10);
        wShape.lineTo(0, -12);
        wShape.closePath();

        const wGeo = new THREE.ExtrudeGeometry(wShape, {
          depth: 6.5,
          bevelEnabled: true,
          bevelThickness: 0.7,
          bevelSize: 0.6,
          bevelSegments: 2,
          curveSegments: 16,
        });
        const wing = addShadowMesh(wGeo, woodMat);
        wing.position.set(side * 8, 84, -9);
        bodyGroup.add(wing);

        // Open angled instrument sockets tucked cleanly behind each wing shoulder
        const sStart = new THREE.Vector3(side * 16, 62, -2);
        const sEnd = new THREE.Vector3(side * 28, 92, 0);
        bodyGroup.add(makeOpenSocket(sStart, sEnd, 8.2, 5.8, slateMat, darkRecessMat));

        const pen = makePenProp(side < 0 ? '#1E293B' : '#475569', '#E2E8F0', 62, 3.8, side > 0);
        const dir = new THREE.Vector3().subVectors(sEnd, sStart).normalize();
        orientAlong(pen, sStart.clone().addScaledVector(dir, 5), dir);
        propsGroup.add(pen);
      }

      // Center pen sitting down inside the hollow staff bore
      const cPen = makePenProp('#64748B', '#F8FAFC', 90, 3.9);
      cPen.position.set(0, 38, 0);
      propsGroup.add(cPen);

      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR - 0.1,
        maxArcAngle: 1.57,
        maxHeight: 6.2 * tScale,
        depth: tDepth,
        material: textMat,
      });
      curvedText.position.y = 4.2;
      textGroup.add(curvedText);
      break;
    }

    // -----------------------------------------------------------------------
    // 11. PEDIATRIC TEDDY BEAR DOCTOR
    // Matches photo #11: brown teddy bear in light-blue scrubs with head mirror
    // sitting on the RIGHT hugging a hollow textured TAN pen cup on the LEFT.
    // -----------------------------------------------------------------------
    case 'teddy-doctor': {
      const furMat = bodyMat; // brown
      const scrubsMat = accentMat; // light-blue scrubs
      const cupMat = extraMat('#C4A47E', 0.78, 0.03); // warm tan cup
      const snoutMat = extraMat('#DFC3A0', 0.68, 0.03);
      const metalMat = extraMat('#CBD5E1', 0.25, 0.86);
      const woodMat = extraMat('#D8B589', 0.8, 0.02);

      // Thick hollow TAN pen cup positioned on the LEFT (open wide interior!)
      bodyGroup.add(
        makeOpenSocket(new THREE.Vector3(-18, 0, 10), new THREE.Vector3(-18, 66, 10), 25, 20.4, cupMat, darkRecessMat)
      );
      // Solid rounded bottom of cup so it sits flush on desk
      const cupBase = addShadowMesh(new THREE.CylinderGeometry(24.5, 23.5, 6, 32), cupMat);
      cupBase.position.set(-18, 3, 10);
      bodyGroup.add(cupBase);

      // Bear seated beside cup on RIGHT side
      const torso = addShadowMesh(new THREE.SphereGeometry(23, 24, 18), scrubsMat);
      torso.scale.set(0.98, 1.18, 0.92);
      torso.position.set(16, 32, -4);
      bodyGroup.add(torso);

      // Bear seated legs extending forward next to cup
      for (const zOff of [-10, 12]) {
        const leg = addShadowMesh(new THREE.CylinderGeometry(7.2, 7.6, 22, 14), scrubsMat);
        leg.rotation.z = Math.PI / 2 - 0.1;
        leg.position.set(14, 10, zOff + 10);
        bodyGroup.add(leg);
        const foot = addShadowMesh(new THREE.SphereGeometry(9.2, 16, 12), furMat);
        foot.scale.set(0.95, 0.82, 1.15);
        foot.position.set(16, 10, zOff + 22);
        bodyGroup.add(foot);
      }

      // Bear arms wrapping lovingly around the tan pen cup
      const leftArm = addShadowMesh(new THREE.CylinderGeometry(6.8, 6.2, 32, 14), furMat);
      leftArm.position.set(2, 42, -11);
      leftArm.rotation.set(0.25, 0.4, Math.PI / 2 - 0.1);
      bodyGroup.add(leftArm);
      const rightArm = addShadowMesh(new THREE.CylinderGeometry(6.8, 6.2, 34, 14), furMat);
      rightArm.position.set(8, 39, 17);
      rightArm.rotation.set(-0.15, -0.35, Math.PI / 2 - 0.15);
      bodyGroup.add(rightArm);
      const rightPaw = addShadowMesh(new THREE.SphereGeometry(7.2, 14, 12), furMat);
      rightPaw.position.set(-6, 36, 26);
      bodyGroup.add(rightPaw);

      // Friendly round teddy head tilted warmly toward the cup
      const headGroup = new THREE.Group();
      headGroup.position.set(14, 72, -3);
      headGroup.rotation.y = -0.38;

      headGroup.add(addShadowMesh(new THREE.SphereGeometry(22, 24, 20), furMat));

      for (const side of [-1, 1]) {
        const ear = addShadowMesh(new THREE.SphereGeometry(8.2, 16, 14), furMat);
        ear.position.set(side * 16.5, 17.5, -1);
        headGroup.add(ear);
        const innerEar = addShadowMesh(new THREE.SphereGeometry(4.8, 12, 10), snoutMat);
        innerEar.position.set(side * 16.5, 17.5, 3.8);
        headGroup.add(innerEar);
      }

      const snout = addShadowMesh(new THREE.SphereGeometry(8.2, 16, 12), snoutMat);
      snout.scale.set(1.18, 0.86, 0.8);
      snout.position.set(0, -3.5, 18.8);
      headGroup.add(snout);

      const nose = addShadowMesh(new THREE.SphereGeometry(3.4, 12, 10), darkRecessMat);
      nose.position.set(0, -1, 24.5);
      headGroup.add(nose);

      for (const side of [-1, 1]) {
        const eye = addShadowMesh(new THREE.SphereGeometry(2.6, 12, 10), darkRecessMat);
        eye.position.set(side * 7.8, 4.5, 19.2);
        headGroup.add(eye);
      }

      // Doctor head mirror band + circular silver reflector disc
      const band = addShadowMesh(new THREE.TorusGeometry(21.2, 1.9, 10, 32), darkRecessMat);
      band.rotation.x = Math.PI / 2 - 0.16;
      band.position.set(0, 12, 0);
      headGroup.add(band);

      const mirrorDisc = addShadowMesh(new THREE.CylinderGeometry(8.2, 8.2, 2.4, 22), metalMat);
      mirrorDisc.rotation.x = Math.PI / 2 - 0.25;
      mirrorDisc.position.set(0, 14.5, 19.8);
      headGroup.add(mirrorDisc);
      const mirrorCenter = addShadowMesh(new THREE.CylinderGeometry(2.0, 2.0, 2.8, 12), darkRecessMat);
      mirrorCenter.rotation.x = Math.PI / 2 - 0.25;
      mirrorCenter.position.set(0, 14.5, 19.9);
      headGroup.add(mirrorCenter);

      bodyGroup.add(headGroup);

      // Draped mini stethoscope around bear's scrubs neck
      const steth = new THREE.CatmullRomCurve3([
        new THREE.Vector3(3, 52, -4),
        new THREE.Vector3(4, 42, 14),
        new THREE.Vector3(14, 38, 19),
        new THREE.Vector3(24, 42, 14),
        new THREE.Vector3(25, 52, -4),
      ]);
      bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(steth, 22, 1.8, 8, false), darkRecessMat));

      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: 25.1,
        maxArcAngle: 1.5,
        maxHeight: 7.4 * tScale,
        depth: tDepth,
        material: textMat,
      });
      curvedText.position.set(-18, 12, 10);
      textGroup.add(curvedText);

      // Colorful pens + wooden tongue depressors standing INSIDE the hollow tan cup!
      const p1 = makePenProp('#EC4899', '#F8FAFC', 96, 4.0);
      p1.position.set(-25, 8, 6);
      p1.rotation.z = 0.14;
      const p2 = makePenProp('#3B82F6', '#E2E8F0', 100, 4.0);
      p2.position.set(-17, 8, 12);
      p2.rotation.z = -0.05;
      const p3 = makePenProp('#22C55E', '#E2E8F0', 94, 3.8);
      p3.position.set(-10, 8, 14);
      p3.rotation.z = -0.14;
      const td1 = makeTongueDepressor(woodMat);
      td1.position.set(-22, 8, 1);
      td1.rotation.set(-0.08, 0.2, 0.18);
      const td2 = makeTongueDepressor(woodMat);
      td2.position.set(-12, 8, 2);
      td2.rotation.set(-0.08, -0.25, -0.12);
      propsGroup.add(p1, p2, p3, td1, td2);
      break;
    }

    // -----------------------------------------------------------------------
    // 12. BACTERIOPHAGE / NANO-MEDICINE DOCK
    // Matches photo #12 & USER'S EXPLICIT REQUEST!
    // Hollow faceted capsid chamber built with REAL OPEN PEN HOLES:
    //   • Large central circular through-hole right through the faceted crown!
    //   • 3 angled satellite hollow face sockets framed with dark recessed bores!
    //   • Zero closed solid sphere blocking any pen or hole!
    // -----------------------------------------------------------------------
    case 'bacteriophage': {
      const silverMat = bodyMat; // brushed metallic grey-silver
      const tealMat = accentMat; // clinical teal
      const baseR = 45;

      // Grounded circular grey/teal nano-dock base pad with recessed tray decks
      const base = addShadowMesh(new THREE.CylinderGeometry(baseR, baseR + 2.2, 9, 42), silverMat);
      base.position.y = 4.5;
      bodyGroup.add(base);
      const innerRim = makeHollowCylinder(baseR - 4, baseR - 11, 5.5, 0.6);
      innerRim.material = tealMat;
      innerRim.position.y = 7.5;
      bodyGroup.add(innerRim);

      // Central tail base plate hexagon + collar
      const basePlate = addShadowMesh(new THREE.CylinderGeometry(18, 21, 7, 6), tealMat);
      basePlate.position.y = 12;
      bodyGroup.add(basePlate);

      // Vertical ribbed tail sheath stem
      const sheath = addShadowMesh(new THREE.CylinderGeometry(11.5, 10.5, 42, 18), tealMat);
      sheath.position.y = 35;
      bodyGroup.add(sheath);
      for (let i = 0; i < 6; i++) {
        const ring = addShadowMesh(new THREE.TorusGeometry(12.2, 1.5, 8, 24), silverMat);
        ring.rotation.x = Math.PI / 2;
        ring.position.y = 19 + i * 6.5;
        bodyGroup.add(ring);
      }

      // 6 articulated spider-like tripod legs lifting the capsid cleanly off the base
      for (let i = 0; i < 6; i++) {
        const a = (i / 6) * Math.PI * 2 + Math.PI / 6;
        const hip = new THREE.Vector3(Math.cos(a) * 14, 18, Math.sin(a) * 14);
        const knee = new THREE.Vector3(Math.cos(a) * 32, 34, Math.sin(a) * 32);
        const foot = new THREE.Vector3(Math.cos(a) * 39, 9.5, Math.sin(a) * 39);

        bodyGroup.add(makeStrut(hip, knee, 2.35, silverMat, 8));
        bodyGroup.add(makeStrut(knee, foot, 2.0, silverMat, 8));
        const joint = addShadowMesh(new THREE.SphereGeometry(3.4, 10, 8), tealMat);
        joint.position.copy(knee);
        bodyGroup.add(joint);
        const pad = addShadowMesh(new THREE.SphereGeometry(3.6, 10, 8), tealMat);
        pad.position.copy(foot);
        bodyGroup.add(pad);
      }

      // ---- TRUE HOLLOW FACETED ICOSAHEDRAL CAPSID CHAMBER ----
      // Lower solid faceted cone bowl connecting neck (y=54) to mid ring (y=74)
      const neck = addShadowMesh(new THREE.CylinderGeometry(16, 11.5, 7, 12), silverMat);
      neck.position.y = 55;
      bodyGroup.add(neck);

      const lowerBowl = addShadowMesh(new THREE.CylinderGeometry(28.5, 16, 16, 6), tealMat);
      lowerBowl.position.y = 66;
      bodyGroup.add(lowerBowl);

      // Dark bottom floor inside the hollow chamber
      const chamberFloor = addShadowMesh(new THREE.CylinderGeometry(20, 14, 2, 12), darkRecessMat);
      chamberFloor.position.y = 74.5;
      bodyGroup.add(chamberFloor);

      // Mid faceted HOLLOW hexagonal armor wall (open interior chamber!)
      const midShell = addShadowMesh(
        makeHollowExtrude(makeHexShape(29.5), makeHexPath(22.0), 20, 0.8),
        silverMat
      );
      midShell.position.y = 74;
      bodyGroup.add(midShell);

      // Faceted upper collar ring tapering inward toward the central top aperture
      const upperRingOuter = makeHexShape(27.5);
      const upperRingHole = new THREE.Path();
      upperRingHole.absarc(0, 0, 11.6, 0, Math.PI * 2, true);
      const upperCapGeo = makeHollowExtrude(upperRingOuter, upperRingHole, 9.5, 1.0);
      const upperCap = addShadowMesh(upperCapGeo, silverMat);
      upperCap.position.y = 92;
      bodyGroup.add(upperCap);

      // Crisp bevelled circular dark collar around the BIG CENTRAL OPEN HOLE
      bodyGroup.add(
        makeOpenSocket(new THREE.Vector3(0, 74, 0), new THREE.Vector3(0, 102, 0), 12.6, 9.6, silverMat, darkRecessMat, false)
      );

      // 3 angled satellite HOLLOW face sockets radiating cleanly from alternating upper facets!
      const satAngles = [Math.PI / 6, (5 * Math.PI) / 6, (3 * Math.PI) / 2];
      satAngles.forEach((a, idx) => {
        const sStart = new THREE.Vector3(Math.cos(a) * 14, 78, Math.sin(a) * 14);
        const sEnd = new THREE.Vector3(Math.cos(a) * 29, 98, Math.sin(a) * 29);
        const socket = makeOpenSocket(sStart, sEnd, 9.4, 6.8, idx === 0 ? tealMat : silverMat, darkRecessMat, true);
        bodyGroup.add(socket);

        // Place pens/highlighter straight along each open angled hole axis!
        const dir = new THREE.Vector3().subVectors(sEnd, sStart).normalize();
        const hex = idx === 0 ? '#1E293B' : idx === 1 ? '#FACC15' : '#0284C7';
        const pen = makePenProp(hex, '#E2E8F0', 54, idx === 1 ? 4.2 : 3.9, idx === 2);
        orientAlong(pen, sStart.clone().addScaledVector(dir, 5.5), dir);
        propsGroup.add(pen);
      });

      // Central vertical pen dropping right down into the big open Phage crown hole
      const centerPen = makePenProp('#334155', '#CBD5E1', 64, 4.0);
      centerPen.position.set(0, 75, 0);
      propsGroup.add(centerPen);

      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR - 0.1,
        maxArcAngle: 1.57,
        maxHeight: 6.4 * tScale,
        depth: tDepth,
        material: textMat,
      });
      curvedText.position.y = 4.8;
      textGroup.add(curvedText);
      break;
    }

    // -----------------------------------------------------------------------
    // 13. MOLECULAR BENZENE RING MODULAR CADDY
    // Matches photo #13: tiered 9-ring interlocking honeycomb cluster in deep
    // slate-navy & rich teal stepping down to 3 low shallow front clip trays.
    // -----------------------------------------------------------------------
    case 'benzene-rings': {
      const slateMat = bodyMat; // deep slate-navy
      const tealMat = accentMat; // rich teal
      const hexR = 20.5;
      const wallT = 3.8;
      const dx = hexR * 1.5 - 1.2;
      const dz = hexR * Math.sqrt(3) - 1.6;

      // Exact tiered cluster matching reference photo #13 (rear tall -> mid -> low front trays)
      const cells: { x: number; z: number; h: number; mat: THREE.Material; hasPen?: string }[] = [
        // Rear tall towers
        { x: -dx, z: -dz * 0.5, h: 92, mat: slateMat, hasPen: '#1E293B' },
        { x: 0, z: -dz, h: 86, mat: slateMat, hasPen: '#334155' },
        { x: dx, z: -dz * 0.5, h: 78, mat: tealMat, hasPen: '#0284C7' },
        // Mid tier tubes
        { x: -dx * 1.5, z: dz * 0.5, h: 64, mat: slateMat },
        { x: 0, z: 0, h: 60, mat: slateMat, hasPen: '#2563EB' },
        { x: dx * 1.5, z: dz * 0.5, h: 72, mat: tealMat, hasPen: '#0F172A' },
        // Low shallow front accessory trays
        { x: -dx, z: dz * 0.9, h: 24, mat: slateMat },
        { x: 0, z: dz, h: 20, mat: darkRecessMat },
        { x: dx, z: dz * 0.9, h: 22, mat: tealMat },
      ];

      cells.forEach((cell) => {
        // Solid hex floor slab (5mm)
        const floor = addShadowMesh(
          new THREE.ExtrudeGeometry(makeHexShape(hexR), {
            depth: 5.0,
            bevelEnabled: true,
            bevelThickness: 0.6,
            bevelSize: 0.4,
            bevelSegments: 2,
          }),
          cell.mat
        );
        floor.geometry.rotateX(-Math.PI / 2);
        floor.position.set(cell.x, 0.6, cell.z);
        bodyGroup.add(floor);

        // Truly hollow hexagonal wall (zero internal blockers!)
        const wall = addShadowMesh(
          makeHollowExtrude(makeHexShape(hexR), makeHexPath(hexR - wallT), cell.h - 4, 0.65),
          cell.mat
        );
        wall.position.set(cell.x, 4, cell.z);
        bodyGroup.add(wall);

        if (cell.hasPen) {
          const pen = makePenProp(cell.hasPen, '#E2E8F0', cell.h + 36, 4.0);
          pen.position.set(cell.x, 8, cell.z);
          pen.rotation.set(cell.x < 0 ? 0.05 : -0.04, 0, cell.x < 0 ? 0.06 : -0.06);
          propsGroup.add(pen);
        }
      });

      // Tiny paperclip props inside front low tray
      const clipMat = extraMat('#CBD5E1', 0.25, 0.9);
      const c1 = new THREE.Mesh(new THREE.TorusGeometry(3.8, 0.6, 8, 16), clipMat);
      c1.rotation.x = Math.PI / 2;
      c1.scale.set(1.8, 0.8, 1);
      c1.position.set(0, 7.2, dz);
      propsGroup.add(c1);

      makeNameplate(
        {
          text: displayName,
          maxWidth: 20 * tScale,
          maxHeight: 6.2 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: tealMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 10.5,
          z: dz + hexR * Math.sqrt(3) / 2 + 0.05,
        },
        bodyGroup,
        textGroup
      );
      break;
    }

    // -----------------------------------------------------------------------
    // 14. DOCTOR'S CLIPBOARD & ER INTAKE STATION
    // Matches photo #14: slate-blue base, tilted teal clipboard on LEFT,
    // 3 upright hollow teal pen tubes rear-RIGHT, reflex hammer cradle mid-RIGHT,
    // and 2-bin recessed front teal organizer tray.
    // -----------------------------------------------------------------------
    case 'er-clipboard': {
      const slateMat = bodyMat; // slate-blue base
      const tealMat = accentMat; // teal upright modules
      const metalMat = extraMat('#CBD5E1', 0.24, 0.88);
      const paperMat = extraMat('#F8FAFC', 0.72, 0.02);
      const baseW = 98;
      const baseD = 72;

      // Grounded slate-blue intake tray base
      bodyGroup.add(makeRoundedSlab(baseW, baseD, 11, 8, slateMat, 0.9));

      // Tilted teal clipboard standing on LEFT side
      const boardGroup = new THREE.Group();
      boardGroup.position.set(-22, 10, -4);
      boardGroup.rotation.set(-0.24, 0.14, 0);

      const board = makeRoundedSlab(46, 6, 74, 4, tealMat, 0.7);
      boardGroup.add(board);

      const sheet = makeSolidBox(39, 60, 2.0, paperMat, 0, 36, 4.0);
      boardGroup.add(sheet);
      for (let i = 0; i < 6; i++) {
        boardGroup.add(makeSolidBox(30, 1.4, 1.2, darkRecessMat, 0, 56 - i * 8, 4.7));
      }
      // Silver top spring clip
      boardGroup.add(makeSolidBox(22, 8.5, 5.2, metalMat, 0, 72, 3.6));
      const clipWire = addShadowMesh(new THREE.TorusGeometry(4.5, 1.4, 8, 16), metalMat);
      clipWire.position.set(0, 78, 0.5);
      boardGroup.add(clipWire);
      bodyGroup.add(boardGroup);

      // 3 upright hollow TEAL pen tubes in a clean row along REAR-RIGHT
      const tubeXs = [10, 26, 42];
      const tubePens = ['#1E293B', '#FACC15', '#2563EB'];
      tubeXs.forEach((tx, idx) => {
        bodyGroup.add(
          makeOpenSocket(new THREE.Vector3(tx, 9, -20), new THREE.Vector3(tx, 66 - idx * 2, -20), 9.0, 6.6, tealMat, darkRecessMat)
        );
        const pen = makePenProp(tubePens[idx], '#E2E8F0', 84, idx === 1 ? 4.2 : 3.9, idx === 2);
        pen.position.set(tx, 14, -20);
        propsGroup.add(pen);
      });

      // Mid-RIGHT open U-cradle shelf holding reflex hammer horizontally
      bodyGroup.add(makeSolidBox(44, 6, 16, tealMat, 24, 34, -2));
      bodyGroup.add(makeSolidBox(44, 12, 3, tealMat, 24, 41, 6));
      bodyGroup.add(makeSolidBox(44, 12, 3, tealMat, 24, 41, -10));
      // Reflex hammer resting horizontally inside cradle!
      const hShaft = addShadowMesh(new THREE.CylinderGeometry(2.0, 2.0, 48, 12), metalMat);
      hShaft.rotation.z = Math.PI / 2;
      hShaft.position.set(22, 41, -2);
      const hHead = addShadowMesh(new THREE.ConeGeometry(7.2, 16, 3), darkRecessMat);
      hHead.rotation.x = Math.PI / 2;
      hHead.position.set(44, 41, -2);
      propsGroup.add(hShaft, hHead);

      // Front-RIGHT low 2-compartment recessed teal organizer box
      const orgOuter = makeRoundedSlab(46, 26, 14, 4, tealMat, 0.7);
      orgOuter.position.set(22, 10, 18);
      bodyGroup.add(orgOuter);
      for (const bx of [12, 32]) {
        const well = makeRoundedSlab(16, 18, 9, 2.5, darkRecessMat, 0.2);
        well.position.set(bx, 15.6, 18);
        bodyGroup.add(well);
      }

      // Tiny Rx notepad prop in right front compartment
      propsGroup.add(makeSolidBox(13, 2.2, 15, paperMat, 32, 25, 18));

      makeNameplate(
        {
          text: displayName,
          maxWidth: 58 * tScale,
          maxHeight: 6.8 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: tealMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 5.5,
          z: baseD / 2 + 0.3,
        },
        bodyGroup,
        textGroup
      );
      break;
    }

    // -----------------------------------------------------------------------
    // 15. LAB COAT & STETHOSCOPE TORSO
    // Closely matched to user's close-up photo:
    //   • Curved oval bust waist flaring wide into smooth shoulders & short sleeves
    //   • Open V-neck hollow coat shell + standing collar wrapping behind the neck
    //   • Tailored notched lapels sweeping down to overlapped center placket
    //   • Two embossed 4-hole white buttons & pentagonal breast pocket
    //   • Layered deep navy V-neck scrubs inside the genuinely hollow pen cavity
    //   • Asymmetric navy stethoscope: silver binaurals + ear tips on left,
    //     silver bell chestpiece resting on the breast pocket on right
    //   • Five pens fanning naturally inside the collar well (incl. yellow highlighter)
    // -----------------------------------------------------------------------
    case 'lab-coat-torso': {
      const coatMat = bodyMat; // crisp matte white PLA coat
      const navyMat = accentMat; // deep navy scrubs & stethoscope tubing
      const steelMat = extraMat('#CBD5E1', 0.24, 0.88); // brushed stainless binaurals & bell
      const darkSteelMat = extraMat('#64748B', 0.32, 0.78);
      const buttonRimMat = extraMat('#E5E7EB', 0.62, 0.06);
      const coatShadowMat = extraMat('#D6DAE0', 0.78, 0.04);
      const bustStartIdx = bodyGroup.children.length;

      /**
       * Helper: builds a smooth closed-manifold hollow sculpted bust shell
       * with an elliptical cross-section tapering into chest/shoulders and
       * a custom radial top rim profile (standing back collar -> V-neck front cutout!).
       */
      const buildVNeckShell = (
        rxScale: number,
        rzScale: number,
        wallThick: number,
        topHeightFn: (cosT: number, sinT: number) => number,
        bottomY: number,
        mat: THREE.Material,
        radialSegs = 64,
        heightSegs = 16
      ) => {
        const positions: number[] = [];
        const indices: number[] = [];

        const profileR = (t: number) => {
          // t = 0 waist -> 0.45 chest -> 0.85 shoulders -> 1.0 collar base
          const chest = Math.sin(Math.min(1, t * 1.15) * Math.PI * 0.5);
          const rx = (28.5 + chest * 11.5 - Math.pow(t, 4) * 3.0) * rxScale;
          const rz = (19.5 + chest * 4.5 - Math.pow(t, 3) * 2.5) * rzScale;
          return { rx, rz };
        };

        const addRing = (u: number, isInner: boolean) => {
          const ringStart = positions.length / 3;
          for (let i = 0; i <= radialSegs; i++) {
            const theta = (i / radialSegs) * Math.PI * 2;
            const cosT = Math.cos(theta);
            const sinT = Math.sin(theta); // +sinT = front (+Z)
            const topY = topHeightFn(cosT, sinT);
            const y = bottomY + u * (topY - bottomY);
            const tH = Math.min(1, Math.max(0, (y - bottomY) / 76));
            const { rx, rz } = profileR(tH);
            const radOffset = isInner ? wallThick : 0;
            positions.push(
              cosT * Math.max(6, rx - radOffset),
              y,
              sinT * Math.max(6, rz - radOffset)
            );
          }
          return ringStart;
        };

        const outerRings: number[] = [];
        const innerRings: number[] = [];
        for (let j = 0; j <= heightSegs; j++) {
          const u = j / heightSegs;
          outerRings.push(addRing(u, false));
          innerRings.push(addRing(u, true));
        }

        const quad = (a: number, b: number, c: number, d: number) => {
          indices.push(a, b, c, a, c, d);
        };

        // Outer wall faces (outward normal: dx(-X) x dy(+Y) needs reversed order)
        for (let j = 0; j < heightSegs; j++) {
          for (let i = 0; i < radialSegs; i++) {
            quad(
              outerRings[j] + i + 1,
              outerRings[j] + i,
              outerRings[j + 1] + i,
              outerRings[j + 1] + i + 1
            );
          }
        }
        // Inner cavity wall faces (normal pointing inward into hollow cavity)
        for (let j = 0; j < heightSegs; j++) {
          for (let i = 0; i < radialSegs; i++) {
            quad(
              innerRings[j] + i,
              innerRings[j] + i + 1,
              innerRings[j + 1] + i + 1,
              innerRings[j + 1] + i
            );
          }
        }
        // Top rim lip connecting outer top edge to inner top edge (normal +Y)
        const oTop = outerRings[heightSegs];
        const iTop = innerRings[heightSegs];
        for (let i = 0; i < radialSegs; i++) {
          quad(oTop + i + 1, oTop + i, iTop + i, iTop + i + 1);
        }
        // Bottom rim lip closing bottom wall (normal -Y)
        const oBot = outerRings[0];
        const iBot = innerRings[0];
        for (let i = 0; i < radialSegs; i++) {
          quad(iBot + i + 1, iBot + i, oBot + i, oBot + i + 1);
        }

        const geo = new THREE.BufferGeometry();
        geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
        geo.setIndex(indices);
        geo.computeVertexNormals();
        return addShadowMesh(geo, mat);
      };

      // 1. OUTER WHITE LAB COAT BUST SHELL
      // Carves a deep classic V-neck opening down to y=35 on front (+Z),
      // while rising smoothly to broad shoulders (y=72) & back collar (y=81).
      const coatTopHeight = (cosT: number, sinT: number) => {
        if (sinT > 0.0) {
          // Front V-opening: sharpest V at center (cosT=0 -> y=35), sweeping smoothly up to shoulders
          const sideFrac = Math.min(1, Math.abs(cosT) / 0.62);
          const vCurve = 35 + Math.pow(sideFrac, 0.92) * 39;
          const blendBack = Math.min(1, sinT * 1.45);
          const collarBack = 74 + (1 - Math.abs(cosT)) * 6;
          return collarBack * (1 - blendBack) + vCurve * blendBack;
        }
        // Back rises cleanly into standing lab coat collar
        const backPeak = Math.pow(Math.max(0, -sinT), 0.7);
        return 74 + backPeak * 7.5;
      };
      bodyGroup.add(buildVNeckShell(1.0, 1.0, 4.6, coatTopHeight, 0, coatMat));

      // Solid bottom waist plate sealing the base flat on the desk (y = 0..4)
      const waistShape = new THREE.Shape();
      waistShape.absellipse(0, 0, 28.5, 19.5, 0, Math.PI * 2, false, 0);
      const waistGeo = new THREE.ExtrudeGeometry(waistShape, {
        depth: 4.5,
        bevelEnabled: true,
        bevelThickness: 0.6,
        bevelSize: 0.4,
        bevelSegments: 2,
        curveSegments: 36,
      });
      waistGeo.rotateX(-Math.PI / 2);
      waistGeo.translate(0, 0.6, 0);
      bodyGroup.add(addShadowMesh(waistGeo, coatMat));

      // Dark recessed floor deep inside the pen cavity (y = 5.4)
      const innerFloorShape = new THREE.Shape();
      innerFloorShape.absellipse(0, 0, 22.5, 14.0, 0, Math.PI * 2, false, 0);
      const innerFloorGeo = new THREE.ExtrudeGeometry(innerFloorShape, { depth: 1.8, bevelEnabled: false });
      innerFloorGeo.rotateX(-Math.PI / 2);
      const innerFloor = addShadowMesh(innerFloorGeo, darkRecessMat);
      innerFloor.position.y = 5.2;
      bodyGroup.add(innerFloor);

      // 2. INNER DEEP NAVY-BLUE V-NECK SCRUBS (visible inside the open coat V!)
      const scrubTopHeight = (_cosT: number, sinT: number) => {
        if (sinT > 0.1) {
          const absX = Math.abs(_cosT);
          const vBase = 48 + Math.min(1, absX / 0.55) * 24;
          return vBase;
        }
        return 72;
      };
      bodyGroup.add(buildVNeckShell(0.84, 0.84, 3.6, scrubTopHeight, 5.5, navyMat, 48, 12));

      // Crisp overlapping diagonal V-neck scrub collar band visible at center chest!
      for (const side of [-1, 1]) {
        const trim = makeSolidBox(4.8, 28, 3.2, navyMat, side * 5.2, 56, 17.5 + (side > 0 ? 0.5 : 0));
        trim.rotation.z = side * -0.44;
        bodyGroup.add(trim);
        // Subtle seam groove on scrub collar
        const trimEdge = makeSolidBox(0.8, 26, 3.4, darkRecessMat, side * 3.2, 55.5, 17.7 + (side > 0 ? 0.5 : 0));
        trimEdge.rotation.z = side * -0.44;
        bodyGroup.add(trimEdge);
      }

      // 3. WIDE SCULPTED SHORT SLEEVES WITH ARMPIT NOTCH & HOLLOW UNDERSIDES
      for (const side of [-1, 1]) {
        const sleeveGroup = new THREE.Group();

        // Organic flared curved shoulder cap -> hanging short sleeve
        const sleeveGeo = new THREE.CylinderGeometry(14.5, 18.8, 32, 24, 6, false);
        sleeveGeo.scale(0.82, 1, 0.98);
        const sleeve = addShadowMesh(sleeveGeo, coatMat);
        sleeve.position.set(side * 42.5, 53.5, 0);
        sleeve.rotation.z = side * 0.42;
        sleeveGroup.add(sleeve);

        // Soft rounded upper shoulder bridge blending smoothly into torso
        const cap = addShadowMesh(new THREE.SphereGeometry(16.2, 20, 14), coatMat);
        cap.scale.set(1.18, 0.72, 1.12);
        cap.position.set(side * 34, 67, 0);
        cap.rotation.z = side * -0.28;
        sleeveGroup.add(cap);

        // Recessed shadow cuff underside simulating real short-sleeve opening
        const cuffUnder = addShadowMesh(
          new THREE.CylinderGeometry(15.6, 15.6, 2.6, 22),
          coatShadowMat
        );
        cuffUnder.scale.set(0.8, 1, 0.96);
        cuffUnder.position.set(side * 49.0, 39.2, 0);
        cuffUnder.rotation.z = side * 0.42;
        sleeveGroup.add(cuffUnder);

        // Clean outer cuff stitched hem ring
        const cuffRim = addShadowMesh(
          new THREE.TorusGeometry(15.8, 1.5, 8, 26),
          coatMat
        );
        cuffRim.scale.set(0.82, 0.98, 1);
        cuffRim.rotation.x = Math.PI / 2;
        cuffRim.rotation.y = side * -0.42;
        cuffRim.position.set(side * 48.6, 40.5, 0);
        sleeveGroup.add(cuffRim);

        bodyGroup.add(sleeveGroup);
      }

      // 4. STANDING TAILORED BACK COLLAR + NOTCHED FRONT LAPELS
      // Standing collar wrapping back & sides of neck opening
      const collarPts = [
        new THREE.Vector3(-22, 72.5, 9),
        new THREE.Vector3(-25, 76.0, -6),
        new THREE.Vector3(-18, 80.5, -16),
        new THREE.Vector3(0, 82.0, -19.5),
        new THREE.Vector3(18, 80.5, -16),
        new THREE.Vector3(25, 76.0, -6),
        new THREE.Vector3(22, 72.5, 9),
      ];
      const collarCurve = new THREE.CatmullRomCurve3(collarPts);
      const collarTube = addShadowMesh(makeCappedTubeGeometry(collarCurve, 36, 4.8, 12, false), coatMat);
      bodyGroup.add(collarTube);

      // Tailored classic NOTCHED LAPELS (left & right mirror pair)
      for (const side of [-1, 1]) {
        const lapelShape = new THREE.Shape();
        // Start at bottom center front V-point (y=35)
        lapelShape.moveTo(side * 0.5, 35);
        // Inner diagonal edge going up to standing collar
        lapelShape.lineTo(side * 16.5, 73.5);
        // Upper folded collar outer tip
        lapelShape.lineTo(side * 24.5, 68.0);
        // Classic tailor's V-notch indentation!
        lapelShape.lineTo(side * 19.6, 62.5);
        // Sharp lapel peak flaring outward
        lapelShape.lineTo(side * 26.2, 59.5);
        // Outer diagonal lapel blade sweeping smoothly down to closure
        lapelShape.quadraticCurveTo(side * 18.0, 44.0, side * 1.0, 32.0);
        lapelShape.closePath();

        const lapelGeo = new THREE.ExtrudeGeometry(lapelShape, {
          depth: 3.4,
          bevelEnabled: true,
          bevelThickness: 0.85,
          bevelSize: 0.65,
          bevelSegments: 2,
        });
        const lapel = addShadowMesh(lapelGeo, coatMat);
        lapel.position.set(0, 0, 21.8);
        lapel.rotation.y = side * 0.28;
        bodyGroup.add(lapel);

        // Subtle recessed crease under upper notched lapel
        const notchShadow = makeSolidBox(5.5, 1.1, 1.6, coatShadowMat, side * 19.0, 63.0, 20.4);
        notchShadow.rotation.z = side * 0.3;
        notchShadow.rotation.y = side * 0.28;
        bodyGroup.add(notchShadow);
      }

      // 5. FRONT OVERLAPPED CENTER PLACKET + 2 EMBOSSED 4-HOLE WHITE BUTTONS
      const placket = makeRoundedSlab(12.5, 3.6, 36.5, 1.5, coatMat, 0.5);
      placket.position.set(2.2, 0, 21.8);
      bodyGroup.add(placket);
      // Crisp vertical shadow seam along overlap edge
      bodyGroup.add(makeSolidBox(0.9, 36, 1.6, coatShadowMat, -4.1, 18, 22.8));

      const addFourHoleButton = (x: number, y: number, z: number) => {
        const bg = new THREE.Group();
        bg.position.set(x, y, z);

        const disc = addShadowMesh(new THREE.CylinderGeometry(4.0, 4.0, 1.8, 24), coatMat);
        disc.rotation.x = Math.PI / 2;
        bg.add(disc);

        const rim = addShadowMesh(new THREE.TorusGeometry(3.4, 0.72, 8, 24), buttonRimMat);
        rim.position.z = 0.75;
        bg.add(rim);

        // 4 subtle pinholes arranged in square pattern
        for (const [hx, hy] of [[-1.1, -1.1], [1.1, -1.1], [-1.1, 1.1], [1.1, 1.1]]) {
          const hole = addShadowMesh(new THREE.CylinderGeometry(0.45, 0.45, 1.0, 8), coatShadowMat);
          hole.rotation.x = Math.PI / 2;
          hole.position.set(hx, hy, 0.65);
          bg.add(hole);
        }
        bodyGroup.add(bg);
      };

      addFourHoleButton(1.4, 15.2, 23.8);
      addFourHoleButton(1.4, 27.6, 23.4);

      // 6. LEFT BREAST POCKET (viewer's RIGHT side, +X)
      const pocketGroup = new THREE.Group();
      pocketGroup.position.set(19.0, 25.5, 18.2);
      pocketGroup.rotation.y = 0.56;

      const pocketShape = new THREE.Shape();
      pocketShape.moveTo(-9.0, 11.5);
      pocketShape.lineTo(9.0, 11.5);
      pocketShape.lineTo(9.0, -7.5);
      pocketShape.lineTo(5.2, -11.5);
      pocketShape.lineTo(-5.2, -11.5);
      pocketShape.lineTo(-9.0, -7.5);
      pocketShape.closePath();

      const pocketGeo = new THREE.ExtrudeGeometry(pocketShape, {
        depth: 2.4,
        bevelEnabled: true,
        bevelThickness: 0.45,
        bevelSize: 0.35,
        bevelSegments: 2,
      });
      pocketGroup.add(addShadowMesh(pocketGeo, coatMat));

      // Top folded hem band on pocket opening
      pocketGroup.add(makeSolidBox(18.6, 3.8, 3.0, coatMat, 0, 9.8, 1.4));
      pocketGroup.add(makeSolidBox(18.6, 0.7, 3.2, coatShadowMat, 0, 7.8, 1.5));
      bodyGroup.add(pocketGroup);

      // 7. ASYMMETRIC REALISTIC DRAPED STETHOSCOPE
      // Rear neck loop wrapping over collar top
      const backTube = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-21, 76.5, -5),
        new THREE.Vector3(-12, 81.5, -16),
        new THREE.Vector3(0, 82.8, -20.0),
        new THREE.Vector3(12, 81.5, -16),
        new THREE.Vector3(21, 76.5, -5),
      ]);
      bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(backTube, 28, 2.25, 10, false), navyMat));

      // --- Viewer's LEFT (-X): Tubing -> Y-junction -> curved binaurals + ear tips ---
      const leftTube = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-21, 76.5, -5),
        new THREE.Vector3(-26, 70, 10),
        new THREE.Vector3(-25.5, 57, 19.8),
        new THREE.Vector3(-22.5, 48, 21.8),
      ]);
      bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(leftTube, 24, 2.25, 10, false), navyMat));

      // Dark Y-splitter hub
      const yHub = addShadowMesh(new THREE.SphereGeometry(2.9, 12, 10), navyMat);
      yHub.scale.set(1.2, 1.4, 0.9);
      yHub.position.set(-22.5, 47.0, 22.0);
      bodyGroup.add(yHub);

      // Brushed-steel binaural left & right ear-tubes forming graceful U-loop
      const binL = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-23.2, 46.2, 22.0),
        new THREE.Vector3(-28.4, 39.2, 19.6),
        new THREE.Vector3(-27.8, 26.5, 19.0),
        new THREE.Vector3(-24.2, 21.2, 19.8),
      ]);
      const binR = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-21.8, 46.2, 22.2),
        new THREE.Vector3(-15.8, 39.2, 23.8),
        new THREE.Vector3(-14.6, 26.5, 23.8),
        new THREE.Vector3(-18.0, 21.2, 22.8),
      ]);
      bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(binL, 20, 1.25, 8, false), steelMat));
      bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(binR, 20, 1.25, 8, false), steelMat));

      // Angled dark-navy rubber ear tips facing inward
      const tipL = addShadowMesh(new THREE.CylinderGeometry(1.75, 1.3, 4.0, 12), navyMat);
      tipL.rotation.z = -1.2;
      tipL.rotation.y = -0.3;
      tipL.position.set(-23.4, 21.2, 20.1);
      const tipR = addShadowMesh(new THREE.CylinderGeometry(1.75, 1.3, 4.0, 12), navyMat);
      tipR.rotation.z = 1.2;
      tipR.rotation.y = -0.2;
      tipR.position.set(-18.9, 21.2, 22.4);
      bodyGroup.add(tipL, tipR);

      // --- Viewer's RIGHT (+X): Tubing draping smoothly into silver chestpiece on pocket! ---
      const rightTube = new THREE.CatmullRomCurve3([
        new THREE.Vector3(21, 76.5, -5),
        new THREE.Vector3(26, 70, 10),
        new THREE.Vector3(26.2, 56, 19.6),
        new THREE.Vector3(23.2, 44, 21.4),
        new THREE.Vector3(20.5, 37.5, 22.0),
      ]);
      bodyGroup.add(addShadowMesh(makeCappedTubeGeometry(rightTube, 26, 2.25, 10, false), navyMat));

      // Detailed metallic silver chestpiece bell & diaphragm resting cleanly over pocket top!
      const bellGroup = new THREE.Group();
      bellGroup.position.set(18.8, 35.5, 22.0);
      bellGroup.rotation.y = 0.5;
      bellGroup.rotation.x = 0.08;

      const bellOuter = addShadowMesh(new THREE.CylinderGeometry(7.0, 7.4, 4.4, 26), steelMat);
      bellOuter.rotation.x = Math.PI / 2;
      bellGroup.add(bellOuter);

      const nonChillRim = addShadowMesh(new THREE.TorusGeometry(6.7, 0.85, 10, 26), navyMat);
      nonChillRim.position.z = 1.85;
      bellGroup.add(nonChillRim);

      const diaphragmFace = addShadowMesh(new THREE.CylinderGeometry(5.4, 5.4, 1.2, 22), darkSteelMat);
      diaphragmFace.rotation.x = Math.PI / 2;
      diaphragmFace.position.z = 1.95;
      bellGroup.add(diaphragmFace);

      const bellDot = addShadowMesh(new THREE.CylinderGeometry(2.1, 2.1, 1.6, 14), navyMat);
      bellDot.rotation.x = Math.PI / 2;
      bellDot.position.z = 2.15;
      bellGroup.add(bellDot);

      bodyGroup.add(bellGroup);

      // Move all sculpted bust meshes into a lifted group seated cleanly on the rounded base plinth
      const plinthH = 12.0;
      const plinthLift = plinthH - 1.4; // 1.4mm solid overlap for watertight STL
      const plinthRx = 34.5;
      const plinthRz = 24.5;

      const bustGroup = new THREE.Group();
      const bustChildren = bodyGroup.children.splice(bustStartIdx);
      bustChildren.forEach((child) => bustGroup.add(child));
      bustGroup.position.y = plinthLift;
      bodyGroup.add(bustGroup);

      // Sleek rounded oval base layer holding the custom raised name flush
      const plinthShape = new THREE.Shape();
      plinthShape.absellipse(0, 0, plinthRx, plinthRz, 0, Math.PI * 2, false, 0);
      const plinthGeo = new THREE.ExtrudeGeometry(plinthShape, {
        depth: plinthH - 1.6,
        bevelEnabled: true,
        bevelThickness: 0.8,
        bevelSize: 0.7,
        bevelSegments: 2,
        curveSegments: 48,
      });
      plinthGeo.rotateX(-Math.PI / 2);
      plinthGeo.translate(0, 0.8, 0);
      bodyGroup.add(addShadowMesh(plinthGeo, coatMat));

      // Subtle dark-navy trim ring bordering the top seam of the rounded base layer
      const trimShape = new THREE.Shape();
      trimShape.absellipse(0, 0, plinthRx + 0.5, plinthRz + 0.5, 0, Math.PI * 2, false, 0);
      const trimHole = new THREE.Path();
      trimHole.absellipse(0, 0, plinthRx - 6.0, plinthRz - 5.0, 0, Math.PI * 2, true, 0);
      const trimGeo = makeHollowExtrude(trimShape, trimHole, 1.8, 0.3);
      const trimRing = addShadowMesh(trimGeo, navyMat);
      trimRing.position.y = plinthH - 1.5;
      bodyGroup.add(trimRing);

      // 8. CUSTOM RAISED NAME fused flush around the curved front vertical wall of the plinth
      // Uses exact ellipse arc-length parameterization + outward normal orientation
      // with 0.65mm inward embed so ZERO letters ever float in air.
      const cleanLabel = (displayName || '').toUpperCase().trim();
      if (cleanLabel) {
        const arcSamples = 200;
        const thetaMin = -1.08; // ~-62 deg from front center
        const thetaMax = 1.08;
        const arcTable: { theta: number; s: number }[] = [];
        let accumS = 0;
        let prevX = plinthRx * Math.sin(thetaMin);
        let prevZ = plinthRz * Math.cos(thetaMin);
        for (let i = 0; i <= arcSamples; i++) {
          const th = thetaMin + (i / arcSamples) * (thetaMax - thetaMin);
          const cx = plinthRx * Math.sin(th);
          const cz = plinthRz * Math.cos(th);
          if (i > 0) accumS += Math.hypot(cx - prevX, cz - prevZ);
          arcTable.push({ theta: th, s: accumS });
          prevX = cx;
          prevZ = cz;
        }
        const totalArcLen = accumS;
        const thetaAtS = (targetS: number) => {
          const clamped = Math.max(0, Math.min(totalArcLen, targetS));
          for (let i = 1; i < arcTable.length; i++) {
            if (arcTable[i].s >= clamped) {
              const a = arcTable[i - 1];
              const b = arcTable[i];
              const t = (clamped - a.s) / Math.max(1e-5, b.s - a.s);
              return a.theta + t * (b.theta - a.theta);
            }
          }
          return thetaMax;
        };

        const chars = Array.from(cleanLabel);
        const maxTextWidth = Math.min(totalArcLen * 0.86, 62 * tScale);
        const charCount = chars.length;
        const estSpan = Math.max(1, charCount);
        const charSlot = Math.min(maxTextWidth / estSpan, 7.6 * tScale);
        const textStartS = totalArcLen * 0.5 - (charSlot * charCount) * 0.5;
        const charHeight = Math.min(6.8 * tScale, 7.2);
        const bevelWallOuter = 0.7; // accounts for plinth bevelSize pushing wall slightly outward

        chars.forEach((ch, idx) => {
          if (ch === ' ') return;
          const sCenter = textStartS + (idx + 0.5) * charSlot;
          const th = thetaAtS(sCenter);

          const px = (plinthRx + bevelWallOuter) * Math.sin(th);
          const pz = (plinthRz + bevelWallOuter) * Math.cos(th);

          // Outward normal to ellipse x=a*sin(th), z=b*cos(th)
          const nLen = Math.hypot(plinthRz * Math.sin(th), plinthRx * Math.cos(th)) || 1;
          const nx = (plinthRz * Math.sin(th)) / nLen;
          const nz = (plinthRx * Math.cos(th)) / nLen;

          const glyph = buildExtrudedTextGroup({
            text: ch,
            maxWidth: charSlot * 0.88,
            maxHeight: charHeight,
            depth: tDepth + 0.9,
            material: textMat,
            bevel: true,
          });
          // Embed 0.65mm deep inside the solid plinth wall so every letter bonds flush!
          glyph.position.set(px - nx * 0.65, plinthH * 0.49, pz - nz * 0.65);
          glyph.rotation.y = Math.atan2(nx, nz);
          textGroup.add(glyph);
        });
      }

      // 9. FIVE REALISTIC PENS FANNING OUT OF THE OPEN V-NECK COLLAR (shifted up with bust!)
      const p1 = makePenProp('#475569', '#CBD5E1', 102, 3.6);
      p1.position.set(-10.5, 10 + plinthLift, -4);
      p1.rotation.set(-0.04, 0.1, 0.22);

      const p2 = makePenProp('#B8C1CC', '#334155', 100, 3.7, true);
      p2.position.set(-6.5, 10 + plinthLift, -1);
      p2.rotation.set(0.04, 0, 0.15);

      const p3 = makePenProp('#1D4ED8', '#CBD5E1', 106, 3.9);
      p3.position.set(-0.8, 10 + plinthLift, -4);
      p3.rotation.set(-0.04, 0, 0.02);

      const highlighter = makePenProp('#FDE047', '#FACC15', 99, 4.9, true);
      highlighter.position.set(5.2, 10 + plinthLift, 0);
      highlighter.rotation.set(0.06, -0.2, -0.14);

      const p5 = makePenProp('#18181B', '#D4D4D8', 110, 4.3);
      p5.position.set(10.8, 10 + plinthLift, -2);
      p5.rotation.set(0.02, -0.15, -0.22);

      propsGroup.add(p1, p2, p3, highlighter, p5);
      break;
    }

    default:
      return false;
  }

  addShadows(bodyGroup, true, true);
  addShadows(textGroup, true, true);
  return true;
}
