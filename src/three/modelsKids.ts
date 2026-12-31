import * as THREE from 'three';
import { PenHolderConfig } from '../types';
import { buildCurvedTextGroup } from './textBuilder';
import {
  BuildMaterials,
  addShadows,
  makeHollowCylinder,
  makeHollowExtrude,
  makeNameplate,
  makePenProp,
  makeRoundedSlab,
  makeSolidBox,
  roundedRectPath,
  roundedRectShape,
} from './modelHelpers';

function addColoredPencils(propsGroup: THREE.Group, baseY = 12, spread = 12, height = 114, offsetX = 0, offsetZ = 0) {
  const palette = [
    ['#EF4444', '#FDE68A'],
    ['#3B82F6', '#E2E8F0'],
    ['#FACC15', '#1E293B'],
    ['#22C55E', '#E2E8F0'],
    ['#A855F7', '#F1F5F9'],
  ];
  palette.slice(0, 4).forEach(([bar, clip], idx) => {
    const a = (idx / 4) * Math.PI * 2 + 0.4;
    const p = makePenProp(bar, clip, height - (idx % 2) * 8, 3.9);
    p.position.set(offsetX + Math.cos(a) * spread * 0.65, baseY, offsetZ + Math.sin(a) * spread * 0.55);
    p.rotation.set(Math.sin(a) * 0.08, a, -Math.cos(a) * 0.12);
    propsGroup.add(p);
  });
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

function addOpenCavityWall(
  outerR: number,
  innerR: number,
  height: number,
  wallMat: THREE.Material,
  darkMat: THREE.Material,
  y = 0,
  x = 0,
  z = 0
): THREE.Group {
  const g = new THREE.Group();
  const wall = makeHollowCylinder(outerR, innerR, height, 0.7);
  wall.material = wallMat;
  g.add(wall);

  const floor = new THREE.Mesh(
    new THREE.CylinderGeometry(outerR - 0.5, outerR - 0.5, 4.5, 28),
    wallMat
  );
  floor.position.y = 2.25;
  floor.castShadow = true;
  floor.receiveShadow = true;
  g.add(floor);

  const innerDark = new THREE.Mesh(
    new THREE.CylinderGeometry(innerR - 0.1, innerR - 0.1, 1.8, 24),
    darkMat
  );
  innerDark.position.y = 4.6;
  innerDark.receiveShadow = true;
  g.add(innerDark);

  g.position.set(x, y, z);
  return g;
}

/**
 * Builds the 16 approved Kids, Science, Geometry & Art pen holders.
 * Returns true if the requested profile was handled.
 */
export function buildKidsHolderModel(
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
    roughness = 0.52,
    metalness = 0.08,
    extra: Partial<THREE.MeshStandardMaterialParameters> = {}
  ) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness, ...extra });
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
    // 1. ROCKET SHIP BLAST-OFF
    // -----------------------------------------------------------------------
    case 'rocket-ship': {
      const whiteMat = bodyMat;
      const redMat = accentMat;
      const flameMat = extraMat('#F97316', 0.45, 0.05);
      const yellowFlameMat = extraMat('#FACC15', 0.4, 0.05);
      const glassMat = extraMat('#38BDF8', 0.18, 0.25);

      // Flame exhaust plinth seated flush at y = 0
      const baseR = 31;
      const flameBase = addShadowMesh(new THREE.CylinderGeometry(baseR, baseR + 2, 12, 32), flameMat);
      flameBase.position.y = 6;
      bodyGroup.add(flameBase);

      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const tongue = addShadowMesh(new THREE.ConeGeometry(7.2, 16, 10), i % 2 === 0 ? flameMat : yellowFlameMat);
        tongue.position.set(Math.cos(a) * 20, 14, Math.sin(a) * 20);
        tongue.rotation.z = -Math.cos(a) * 0.25;
        tongue.rotation.x = Math.sin(a) * 0.25;
        bodyGroup.add(tongue);
      }

      // Main white hollow cylindrical rocket fuselage (open top!)
      const fuselage = makeHollowCylinder(27, 21.5, 76, 0.8);
      fuselage.material = whiteMat;
      fuselage.position.y = 12;
      bodyGroup.add(fuselage);

      // Dark bottom interior disc
      const wellFloor = addShadowMesh(new THREE.CylinderGeometry(21.4, 21.4, 2.5, 28), darkRecessMat);
      wellFloor.position.y = 13;
      bodyGroup.add(wellFloor);

      // Bold red noseband collar around open rim
      const noseCollar = makeHollowCylinder(28.8, 21.2, 16, 0.8);
      noseCollar.material = redMat;
      noseCollar.position.y = 82;
      bodyGroup.add(noseCollar);

      // 3 retro curved rocket fins
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2 + Math.PI / 6;
        const finShape = new THREE.Shape();
        finShape.moveTo(0, 0);
        finShape.quadraticCurveTo(22, 14, 18, 48);
        finShape.quadraticCurveTo(10, 40, 0, 56);
        finShape.closePath();

        const finGeo = new THREE.ExtrudeGeometry(finShape, {
          depth: 4.5,
          bevelEnabled: true,
          bevelThickness: 0.7,
          bevelSize: 0.6,
          bevelSegments: 2,
        });
        finGeo.translate(22, 4, -2.25);
        const fin = addShadowMesh(finGeo, redMat);
        fin.rotation.y = a;
        bodyGroup.add(fin);
      }

      // Circular blue porthole window facing front (+Z)
      const portRing = addShadowMesh(new THREE.TorusGeometry(9.5, 2.4, 10, 28), redMat);
      portRing.position.set(0, 54, 27.0);
      bodyGroup.add(portRing);
      const portGlass = addShadowMesh(new THREE.CylinderGeometry(8.2, 8.2, 2.6, 24), glassMat);
      portGlass.rotation.x = Math.PI / 2;
      portGlass.position.set(0, 54, 26.8);
      bodyGroup.add(portGlass);

      // Solid flush curved name on uniform flame plinth wall (baseR=31 -> r=30.4)
      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR - 0.5,
        maxArcAngle: 1.55,
        maxHeight: 6.6 * tScale,
        depth: tDepth + 0.6,
        material: textMat,
      });
      curvedText.position.y = 6.2;
      textGroup.add(curvedText);

      addColoredPencils(propsGroup, 16, 13, 120);
      break;
    }

    // -----------------------------------------------------------------------
    // 2. CUTE ASTRONAUT HELPER
    // -----------------------------------------------------------------------
    case 'astronaut-cup': {
      const suitMat = bodyMat;
      const moonMat = accentMat;
      const visorMat = extraMat('#0F172A', 0.12, 0.75);
      const redMat = extraMat('#EF4444', 0.45, 0.08);
      const baseR = 46;

      // Grounded oval lunar surface base pad
      const baseShape = new THREE.Shape();
      baseShape.absellipse(0, 0, 44, 30, 0, Math.PI * 2, false, 0);
      const baseGeo = new THREE.ExtrudeGeometry(baseShape, {
        depth: 8,
        bevelEnabled: true,
        bevelThickness: 0.8,
        bevelSize: 0.8,
        bevelSegments: 2,
        curveSegments: 36,
      });
      baseGeo.rotateX(-Math.PI / 2);
      baseGeo.translate(0, 0.8, 0);
      bodyGroup.add(addShadowMesh(baseGeo, moonMat));

      // Hollow cratered MOON pen cup seated on RIGHT side (+X = 18)
      const cup = addOpenCavityWall(22, 17.5, 58, moonMat, darkRecessMat, 8, 18, 0);
      bodyGroup.add(cup);
      // Crater dimple rings around moon cup outer wall
      const craters: [number, number, number][] = [
        [0.1, 24, 5.2],
        [0.9, 40, 4.4],
        [-0.7, 34, 4.8],
        [1.8, 22, 3.8],
        [2.6, 42, 4.6],
      ];
      craters.forEach(([ang, cy, cr]) => {
        const ring = addShadowMesh(new THREE.TorusGeometry(cr, 1.0, 8, 16), moonMat);
        ring.position.set(18 + Math.cos(ang) * 21.8, cy, Math.sin(ang) * 21.8);
        ring.rotation.y = -ang + Math.PI / 2;
        bodyGroup.add(ring);
      });

      // Chubby cute ASTRONAUT seated on LEFT side (-X = -18)
      const torso = addShadowMesh(new THREE.SphereGeometry(16, 22, 18), suitMat);
      torso.scale.set(1.0, 1.15, 0.9);
      torso.position.set(-18, 28, -2);
      bodyGroup.add(torso);

      // Backpack oxygen tank
      const pack = makeRoundedSlab(20, 10, 26, 4, suitMat, 1.0);
      pack.position.set(-18, 20, -15);
      bodyGroup.add(pack);

      // Chest control pad
      bodyGroup.add(makeRoundedSlab(12, 3.2, 9, 1.6, moonMat, 0.4));
      bodyGroup.children[bodyGroup.children.length - 1].position.set(-18, 29, 12.2);
      bodyGroup.add(makeSolidBox(3.5, 2.2, 1.8, redMat, -20.5, 34.5, 13.8));

      // Seated chunky legs extending forward
      for (const lx of [-24, -12]) {
        const leg = addShadowMesh(new THREE.CylinderGeometry(5.6, 5.2, 18, 14), suitMat);
        leg.rotation.x = Math.PI / 2 - 0.1;
        leg.position.set(lx, 13.5, 10);
        bodyGroup.add(leg);
        const boot = addShadowMesh(new THREE.SphereGeometry(6.0, 14, 12), suitMat);
        boot.scale.set(0.9, 0.78, 1.25);
        boot.position.set(lx, 13.5, 20);
        bodyGroup.add(boot);
      }

      // Arms reaching cheerfully out & toward moon cup
      const lArm = addShadowMesh(new THREE.CylinderGeometry(4.8, 4.4, 16, 12), suitMat);
      lArm.position.set(-34, 32, 3);
      lArm.rotation.z = 0.6;
      bodyGroup.add(lArm);
      const rArm = addShadowMesh(new THREE.CylinderGeometry(4.8, 4.4, 16, 12), suitMat);
      rArm.position.set(-2, 34, 5);
      rArm.rotation.z = -0.8;
      bodyGroup.add(rArm);

      // Large round space helmet with glossy dark visor
      const helmet = addShadowMesh(new THREE.SphereGeometry(18.5, 26, 22), suitMat);
      helmet.position.set(-18, 59, -1);
      bodyGroup.add(helmet);

      const visor = addShadowMesh(new THREE.SphereGeometry(14.5, 22, 18), visorMat);
      visor.scale.set(1.06, 0.88, 0.65);
      visor.position.set(-18, 59, 9.8);
      bodyGroup.add(visor);

      // Subtle collar ring
      const neck = addShadowMesh(new THREE.TorusGeometry(11.5, 2.2, 8, 24), redMat);
      neck.rotation.x = Math.PI / 2;
      neck.position.set(-18, 44.5, -1);
      bodyGroup.add(neck);

      // Flush front nameplate along base front edge
      makeNameplate(
        {
          text: displayName,
          maxWidth: 34 * tScale,
          maxHeight: 5.8 * tScale,
          depth: tDepth + 0.6,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: visorMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 4.8,
          z: 27.2,
        },
        bodyGroup,
        textGroup
      );

      addColoredPencils(propsGroup, 13, 12, 108, 18, 0);
      void baseR;
      break;
    }

    // -----------------------------------------------------------------------
    // 3. CASTLE TURRET TOWER
    // -----------------------------------------------------------------------
    case 'castle-turret': {
      const stoneMat = bodyMat;
      const blueMat = accentMat;

      // Grounded castle courtyard base
      bodyGroup.add(makeRoundedSlab(96, 54, 12, 6, stoneMat, 0.8));

      // Main keep central wall block (hollow interior trough for pens/ruler!)
      const keep = addShadowMesh(
        makeHollowExtrude(roundedRectShape(58, 36, 4), roundedRectPath(46, 24, 3), 50, 0.7),
        stoneMat
      );
      keep.position.set(0, 10, -2);
      bodyGroup.add(keep);

      // Royal-blue crenellated parapet merlons atop main keep wall
      for (const mx of [-20, -7, 7, 20]) {
        bodyGroup.add(makeSolidBox(8, 8, 6, blueMat, mx, 63, 13));
        bodyGroup.add(makeSolidBox(8, 8, 6, blueMat, mx, 63, -17));
      }

      // Twin tall flanking hollow circular turret towers (open for pencils!)
      for (const sx of [-36, 36]) {
        bodyGroup.add(addOpenCavityWall(16, 11.8, 72, stoneMat, darkRecessMat, 10, sx, -2));

        // Royal-blue flared turret crown collar
        const crown = makeHollowCylinder(18.5, 11.8, 10, 0.6);
        crown.material = blueMat;
        crown.position.set(sx, 78, -2);
        bodyGroup.add(crown);

        // Turret merlon teeth around rim
        for (let i = 0; i < 6; i++) {
          const a = (i / 6) * Math.PI * 2;
          const m = makeSolidBox(6, 7.5, 4.5, blueMat, sx + Math.cos(a) * 16.5, 90, -2 + Math.sin(a) * 16.5);
          m.rotation.y = -a + Math.PI / 2;
          bodyGroup.add(m);
        }
      }

      // Tall central rear spire hollow turret
      bodyGroup.add(addOpenCavityWall(12, 8.6, 86, blueMat, darkRecessMat, 10, 0, -16));

      // Arched medieval portcullis gate door on front face
      const door = addShadowMesh(new THREE.BoxGeometry(18, 22, 3.2), darkRecessMat);
      door.position.set(0, 26, 16.2);
      bodyGroup.add(door);
      const archTop = addShadowMesh(new THREE.CylinderGeometry(9, 9, 3.2, 18), darkRecessMat);
      archTop.rotation.x = Math.PI / 2;
      archTop.position.set(0, 37, 16.2);
      bodyGroup.add(archTop);
      // Gatehouse trim frame
      bodyGroup.add(makeSolidBox(22, 3.2, 4.2, blueMat, 0, 14.5, 16.6));

      makeNameplate(
        {
          text: displayName,
          maxWidth: 58 * tScale,
          maxHeight: 7.4 * tScale,
          depth: tDepth + 0.5,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: blueMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 6.2,
          z: 27.3,
        },
        bodyGroup,
        textGroup
      );

      addColoredPencils(propsGroup, 15, 8, 122, -36, -2);
      addColoredPencils(propsGroup, 15, 8, 118, 36, -2);
      break;
    }

    // -----------------------------------------------------------------------
    // 4. UNICORN MAGIC CUP
    // -----------------------------------------------------------------------
    case 'unicorn-cup': {
      const whiteMat = bodyMat;
      const goldMat = accentMat;
      const pinkMat = extraMat('#F472B6', 0.45, 0.05);
      const cyanMat = extraMat('#38BDF8', 0.45, 0.05);
      const purpleMat = extraMat('#A855F7', 0.45, 0.05);
      const baseR = 32;

      // Smooth hollow cylindrical unicorn cup
      bodyGroup.add(addOpenCavityWall(baseR, baseR - 5.5, 72, whiteMat, darkRecessMat, 0, 0, 0));

      // Rounded cute muzzle snout on lower front
      const snout = addShadowMesh(new THREE.SphereGeometry(12, 20, 16), extraMat('#FCE7F3', 0.65, 0.02));
      snout.scale.set(1.25, 0.72, 0.75);
      snout.position.set(0, 32, baseR - 3.5);
      bodyGroup.add(snout);

      // Cute sleepy smiling eyes
      for (const side of [-1, 1]) {
        const eye = addShadowMesh(new THREE.TorusGeometry(4.2, 1.0, 8, 16, Math.PI), darkRecessMat);
        eye.rotation.z = Math.PI;
        eye.position.set(side * 12, 46, baseR - 1.2);
        bodyGroup.add(eye);
      }

      // Rosy pink cheek blushes
      for (const side of [-1, 1]) {
        const cheek = addShadowMesh(new THREE.CylinderGeometry(3.8, 3.8, 1.8, 16), pinkMat);
        cheek.rotation.x = Math.PI / 2;
        cheek.position.set(side * 17.5, 37, baseR - 3.0);
        bodyGroup.add(cheek);
      }

      // Golden spiral horn rising cleanly above front forehead rim!
      const horn = addShadowMesh(new THREE.ConeGeometry(5.6, 26, 18), goldMat);
      horn.position.set(0, 82, baseR - 6);
      horn.rotation.x = 0.14;
      bodyGroup.add(horn);
      for (let i = 0; i < 4; i++) {
        const spiral = addShadowMesh(new THREE.TorusGeometry(5.1 - i * 1.1, 0.85, 8, 16), goldMat);
        spiral.rotation.x = Math.PI / 2 + 0.14;
        spiral.position.set(0, 74 + i * 4.5, baseR - 6 + i * 0.6);
        bodyGroup.add(spiral);
      }

      // Cute pointed ears flanking the horn
      for (const side of [-1, 1]) {
        const ear = addShadowMesh(new THREE.ConeGeometry(7.2, 18, 14), whiteMat);
        ear.position.set(side * 17, 77, baseR - 10);
        ear.rotation.z = side * -0.28;
        bodyGroup.add(ear);
        const inner = addShadowMesh(new THREE.ConeGeometry(4.0, 12, 12), pinkMat);
        inner.position.set(side * 16.5, 76, baseR - 6.8);
        inner.rotation.z = side * -0.28;
        bodyGroup.add(inner);
      }

      // Rainbow sculpted mane tuft curls running along rim back
      const maneColors = [pinkMat, goldMat, cyanMat, purpleMat];
      maneColors.forEach((m, idx) => {
        const tuft = addShadowMesh(new THREE.SphereGeometry(5.6, 14, 12), m);
        tuft.position.set(-9 + idx * 6, 72.5, baseR - 8);
        bodyGroup.add(tuft);
      });

      // Tiny seated hooves along lower front sides
      for (const side of [-1, 1]) {
        const hoof = addShadowMesh(new THREE.SphereGeometry(6.8, 14, 12), whiteMat);
        hoof.scale.set(1.0, 0.72, 1.25);
        hoof.position.set(side * 18, 5, baseR - 5);
        bodyGroup.add(hoof);
      }

      // Custom curved name fused cleanly onto the smooth cylindrical cup base
      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR - 0.6,
        maxArcAngle: 1.48,
        maxHeight: 7.4 * tScale,
        depth: tDepth + 0.6,
        material: textMat,
      });
      curvedText.position.y = 13.5;
      textGroup.add(curvedText);

      addColoredPencils(propsGroup, 10, 14, 118);
      break;
    }

    // -----------------------------------------------------------------------
    // 5. TOY BRICK STACK
    // -----------------------------------------------------------------------
    case 'brick-stack': {
      const yellowMat = bodyMat;
      const redMat = accentMat;
      const blueMat = extraMat('#2563EB', 0.42, 0.06);
      const greenMat = extraMat('#16A34A', 0.42, 0.06);

      // Base interlocking green & blue bricks
      bodyGroup.add(makeSolidBox(74, 22, 46, greenMat, 0, 11, -6));
      bodyGroup.add(makeSolidBox(74, 22, 46, blueMat, 0, 33, -6));
      bodyGroup.add(makeSolidBox(74, 22, 46, redMat, 0, 55, -6));

      // Hollow top yellow brick rim opening for pens!
      const topBrick = addShadowMesh(
        makeHollowExtrude(roundedRectShape(74, 46, 2), roundedRectPath(56, 30, 2), 26, 0.4),
        yellowMat
      );
      topBrick.position.set(0, 64, -6);
      bodyGroup.add(topBrick);

      // Dark bottom floor visible inside top hollow brick cavity
      const cavityFloor = makeRoundedSlab(55, 29, 2.5, 2, darkRecessMat, 0.2);
      cavityFloor.position.set(0, 63, -6);
      bodyGroup.add(cavityFloor);

      // Signature round raised snap studs lining top edge & side ledges
      for (const sx of [-28, -9, 9, 28]) {
        for (const sz of [-25, 13]) {
          const stud = addShadowMesh(new THREE.CylinderGeometry(4.6, 4.6, 4.5, 18), yellowMat);
          stud.position.set(sx, 91.5, sz);
          bodyGroup.add(stud);
        }
      }

      // Low jutting blue front studded brick tray ledge
      bodyGroup.add(makeSolidBox(52, 18, 22, blueMat, 11, 9, 24));
      for (const sx of [-5, 11, 27]) {
        for (const sz of [19, 29]) {
          const stud = addShadowMesh(new THREE.CylinderGeometry(4.6, 4.6, 4.5, 18), blueMat);
          stud.position.set(sx, 20, sz);
          bodyGroup.add(stud);
        }
      }

      makeNameplate(
        {
          text: displayName,
          maxWidth: 42 * tScale,
          maxHeight: 7.4 * tScale,
          depth: tDepth + 0.6,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: yellowMat,
          backingMat: darkRecessMat,
          x: 11,
          y: 9.0,
          z: 35.3,
        },
        bodyGroup,
        textGroup
      );

      addColoredPencils(propsGroup, 66, 15, 62, 0, -6);
      break;
    }

    // -----------------------------------------------------------------------
    // 6. RETRO ROBOT BUDDY
    // -----------------------------------------------------------------------
    case 'retro-robot': {
      const whiteMat = bodyMat;
      const tealMat = accentMat;
      const visorMat = darkRecessMat;
      const glowMat = extraMat('#22D3EE', 0.2, 0.1, { emissive: '#06B6D4', emissiveIntensity: 0.55 });
      const yellowBtn = extraMat('#FACC15', 0.4, 0.08);
      const redBtn = extraMat('#EF4444', 0.4, 0.08);

      // Sturdy blocky robot feet plinth
      bodyGroup.add(makeRoundedSlab(62, 38, 12, 5, tealMat, 0.9));

      // Chunky twin legs
      for (const lx of [-13, 13]) {
        bodyGroup.add(makeRoundedSlab(14, 18, 22, 4, whiteMat, 0.8));
        bodyGroup.children[bodyGroup.children.length - 1].position.set(lx, 10, 0);
      }

      // Square retro robot torso
      const torso = makeRoundedSlab(46, 32, 36, 6, whiteMat, 1.4);
      torso.position.set(0, 30, 0);
      bodyGroup.add(torso);

      // Teal chest console panel with playful indicator knobs
      bodyGroup.add(makeRoundedSlab(30, 4, 18, 3, tealMat, 0.5));
      bodyGroup.children[bodyGroup.children.length - 1].position.set(0, 39, 15.2);
      for (const [bx, col] of [[-8, yellowBtn], [0, redBtn], [8, glowMat]] as [number, THREE.Material][]) {
        const knob = addShadowMesh(new THREE.CylinderGeometry(2.6, 2.6, 2.2, 14), col);
        knob.rotation.x = Math.PI / 2;
        knob.position.set(bx, 48, 17.5);
        bodyGroup.add(knob);
      }

      // Hollow side ARM pen sleeves flanking both sides!
      for (const side of [-1, 1]) {
        const bridge = makeSolidBox(12, 10, 10, tealMat, side * 26, 54, 0);
        bodyGroup.add(bridge);
        bodyGroup.add(addOpenCavityWall(10.5, 7.6, 38, whiteMat, darkRecessMat, 28, side * 34, 0));
        const rim = makeHollowCylinder(11.6, 7.8, 5, 0.4);
        rim.material = tealMat;
        rim.position.set(side * 34, 62, 0);
        bodyGroup.add(rim);

        const p = makePenProp(side < 0 ? '#3B82F6' : '#EF4444', '#E2E8F0', 78, 3.8);
        p.position.set(side * 34, 34, 0);
        propsGroup.add(p);
      }

      // Neck & big smiling blocky robot head
      bodyGroup.add(addShadowMesh(new THREE.CylinderGeometry(9, 10, 8, 16), tealMat));
      bodyGroup.children[bodyGroup.children.length - 1].position.set(0, 68, 0);

      const head = makeRoundedSlab(44, 32, 30, 7, whiteMat, 1.8);
      head.position.set(0, 71, 0);
      bodyGroup.add(head);

      // Visor + glowing smiling eyes & mouth
      const visor = makeRoundedSlab(34, 5, 19, 4, visorMat, 0.7);
      visor.position.set(0, 76.5, 15.0);
      bodyGroup.add(visor);
      for (const ex of [-8.5, 8.5]) {
        const eye = addShadowMesh(new THREE.CylinderGeometry(3.2, 3.2, 2.0, 14), glowMat);
        eye.rotation.x = Math.PI / 2;
        eye.position.set(ex, 87.5, 17.6);
        bodyGroup.add(eye);
      }
      const smile = addShadowMesh(new THREE.TorusGeometry(4.8, 1.0, 8, 16, Math.PI), glowMat);
      smile.rotation.z = Math.PI;
      smile.position.set(0, 83.2, 17.8);
      bodyGroup.add(smile);

      // Cute teal top antenna
      const ant = addShadowMesh(new THREE.CylinderGeometry(1.5, 2.0, 10, 10), tealMat);
      ant.position.set(0, 105, 0);
      bodyGroup.add(ant);
      const orb = addShadowMesh(new THREE.SphereGeometry(4.0, 14, 12), glowMat);
      orb.position.set(0, 111.5, 0);
      bodyGroup.add(orb);

      makeNameplate(
        {
          text: displayName,
          maxWidth: 46 * tScale,
          maxHeight: 7.0 * tScale,
          depth: tDepth + 0.5,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: whiteMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 6.2,
          z: 19.3,
        },
        bodyGroup,
        textGroup
      );
      break;
    }

    // -----------------------------------------------------------------------
    // 7. OCTOPUS TENTACLE CREW
    // -----------------------------------------------------------------------
    case 'octopus-cup': {
      const coralMat = bodyMat;
      const lighterMat = accentMat;
      const baseR = 44;

      // Grounded gentle sandy base disc so curled tentacles stay crisp & solid
      const baseDisc = addShadowMesh(new THREE.CylinderGeometry(baseR, baseR + 1.5, 9, 38), coralMat);
      baseDisc.position.y = 4.5;
      bodyGroup.add(baseDisc);

      // Bulbous cute octopus head forming a wide open crayon/pencil cavity
      bodyGroup.add(addOpenCavityWall(27, 21.5, 62, coralMat, darkRecessMat, 7, 0, 0));

      // Rounded lower belly bulge blending seamlessly into hollow head
      const dome = addShadowMesh(
        new THREE.SphereGeometry(28.5, 26, 18, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55),
        coralMat
      );
      dome.scale.set(1, 0.72, 1);
      dome.position.set(0, 27, 0);
      bodyGroup.add(dome);

      // Cute glossy eyes & tiny smiling mouth
      for (const sx of [-9.5, 9.5]) {
        const eye = addShadowMesh(new THREE.SphereGeometry(3.4, 14, 12), darkRecessMat);
        eye.position.set(sx, 36, 25.5);
        bodyGroup.add(eye);
        const glint = addShadowMesh(new THREE.SphereGeometry(1.1, 8, 8), extraMat('#FFFFFF', 0.2, 0.05));
        glint.position.set(sx - 1.0, 37.2, 28.4);
        bodyGroup.add(glint);
      }
      const mouth = addShadowMesh(new THREE.TorusGeometry(2.6, 0.85, 8, 12), lighterMat);
      mouth.position.set(0, 29, 26.8);
      bodyGroup.add(mouth);

      // 8 curled playful tentacles radiating symmetrically around base rim!
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const pts = [
          new THREE.Vector3(Math.cos(a) * 23, 14, Math.sin(a) * 23),
          new THREE.Vector3(Math.cos(a) * 34, 11, Math.sin(a) * 34),
          new THREE.Vector3(Math.cos(a + 0.16) * 40, 18, Math.sin(a + 0.16) * 40),
          new THREE.Vector3(Math.cos(a + 0.34) * 35, 25, Math.sin(a + 0.34) * 35),
        ];
        const curve = new THREE.CatmullRomCurve3(pts);
        bodyGroup.add(addShadowMesh(new THREE.TubeGeometry(curve, 20, 4.2, 10, false), coralMat));
        const tip = addShadowMesh(new THREE.SphereGeometry(4.0, 10, 8), lighterMat);
        tip.position.copy(pts[3]);
        bodyGroup.add(tip);
      }

      // Flush curved name bonded solidly into baseDisc wall
      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR - 0.5,
        maxArcAngle: 1.5,
        maxHeight: 6.2 * tScale,
        depth: tDepth + 0.6,
        material: textMat,
      });
      curvedText.position.y = 4.6;
      textGroup.add(curvedText);

      addColoredPencils(propsGroup, 14, 13, 110);
      break;
    }

    // -----------------------------------------------------------------------
    // 8. PIRATE TREASURE CHEST
    // -----------------------------------------------------------------------
    case 'pirate-chest': {
      const woodMat = bodyMat;
      const goldMat = accentMat;

      // Grounded hollow wooden chest box
      bodyGroup.add(makeRoundedSlab(80, 50, 6, 4, woodMat, 0.8));
      const boxWall = addShadowMesh(
        makeHollowExtrude(roundedRectShape(80, 50, 4), roundedRectPath(68, 38, 3), 40, 0.7),
        woodMat
      );
      boxWall.position.y = 5;
      bodyGroup.add(boxWall);

      const innerDark = makeRoundedSlab(67, 37, 2.5, 3, darkRecessMat, 0.2);
      innerDark.position.y = 6.2;
      bodyGroup.add(innerDark);

      // Gold reinforcement vertical straps & corner brackets
      for (const sx of [-28, 28]) {
        bodyGroup.add(makeSolidBox(7.2, 46, 52.4, goldMat, sx, 23, 0));
      }
      // Front keyhole lock plate
      bodyGroup.add(makeRoundedSlab(14, 3.6, 15, 2, goldMat, 0.4));
      bodyGroup.children[bodyGroup.children.length - 1].position.set(0, 29, 25.4);
      bodyGroup.add(addShadowMesh(new THREE.CylinderGeometry(2.2, 2.2, 2.0, 12), darkRecessMat));
      bodyGroup.children[bodyGroup.children.length - 1].rotation.x = Math.PI / 2;
      bodyGroup.children[bodyGroup.children.length - 1].position.set(0, 36.5, 27.2);

      // Hinged arched wooden lid tilted OPEN behind chest!
      const lidGroup = new THREE.Group();
      lidGroup.position.set(0, 44, -23);
      lidGroup.rotation.x = -0.82;

      const lidShape = new THREE.Shape();
      lidShape.moveTo(-40, 0);
      lidShape.lineTo(40, 0);
      lidShape.lineTo(40, 18);
      lidShape.quadraticCurveTo(0, 36, -40, 18);
      lidShape.closePath();
      const lidGeo = new THREE.ExtrudeGeometry(lidShape, {
        depth: 10,
        bevelEnabled: true,
        bevelThickness: 0.7,
        bevelSize: 0.6,
        bevelSegments: 2,
      });
      lidGeo.translate(0, 0, -5);
      lidGroup.add(addShadowMesh(lidGeo, woodMat));

      for (const sx of [-28, 28]) {
        lidGroup.add(makeSolidBox(7.2, 26, 12.2, goldMat, sx, 13, 0));
      }
      bodyGroup.add(lidGroup);

      makeNameplate(
        {
          text: displayName,
          maxWidth: 44 * tScale,
          maxHeight: 7.4 * tScale,
          depth: tDepth + 0.5,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: goldMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 12.5,
          z: 25.3,
        },
        bodyGroup,
        textGroup
      );

      // Pencils angled warmly across open chest cavity
      const cols = ['#EF4444', '#FACC15', '#3B82F6', '#22C55E', '#A855F7'];
      cols.forEach((col, i) => {
        const p = makePenProp(col, '#FDE68A', 96, 3.8);
        p.position.set(-18 + i * 5, 14, -8 + i * 3);
        p.rotation.set(0.18, 0, -0.45 - i * 0.04);
        propsGroup.add(p);
      });
      break;
    }

    // -----------------------------------------------------------------------
    // 9. SOCCER BALL CUP
    // -----------------------------------------------------------------------
    case 'soccer-ball': {
      const whiteMat = bodyMat;
      const greenTurfMat = accentMat;
      const blackPatchMat = extraMat('#18181B', 0.65, 0.06);
      const baseR = 39;

      // Circular green turf grass pedestal base
      const turfBase = addShadowMesh(new THREE.CylinderGeometry(baseR, baseR + 1.5, 11, 40), greenTurfMat);
      turfBase.position.y = 5.5;
      bodyGroup.add(turfBase);

      // Hollow spherical soccer ball cup cut cleanly open at the top!
      const ballR = 34;
      const ballY = 39;
      const outerGeo = new THREE.SphereGeometry(ballR, 32, 24, 0, Math.PI * 2, 0.58, Math.PI - 0.58);
      const outerBall = addShadowMesh(outerGeo, whiteMat);
      outerBall.position.y = ballY;
      bodyGroup.add(outerBall);

      // Thick top rim lip closing the cut opening into a real hollow cup wall
      const innerR = ballR - 4.8;
      const openRimR = Math.sin(0.58) * ballR;
      const rimY = ballY + Math.cos(0.58) * ballR;
      const topRim = addShadowMesh(new THREE.TorusGeometry(openRimR - 1.2, 2.8, 10, 32), whiteMat);
      topRim.rotation.x = Math.PI / 2;
      topRim.position.y = rimY;
      bodyGroup.add(topRim);

      // Inner dark cup wall cavity for crisp depth reading
      const innerWall = makeHollowCylinder(openRimR - 1.2, openRimR - 3.6, 48, 0.2);
      innerWall.material = darkRecessMat;
      innerWall.position.y = rimY - 48;
      bodyGroup.add(innerWall);

      // Classic black pentagonal soccer patches embossed around ball sphere
      const patchAngles: [number, number][] = [
        [0, 0.12],
        [1.15, 0.22],
        [-1.15, 0.22],
        [2.25, 0.18],
        [-2.25, 0.18],
        [Math.PI, 0.2],
        [0.58, -0.45],
        [-0.58, -0.45],
        [1.8, -0.42],
        [-1.8, -0.42],
      ];
      patchAngles.forEach(([phi, elev]) => {
        const x = Math.sin(phi) * Math.cos(elev) * (ballR - 0.6);
        const y = ballY + Math.sin(elev) * (ballR - 0.6);
        const z = Math.cos(phi) * Math.cos(elev) * (ballR - 0.6);
        const patch = addShadowMesh(new THREE.CylinderGeometry(8.2, 8.2, 2.4, 5), blackPatchMat);
        const dir = new THREE.Vector3(x, y - ballY, z).normalize();
        patch.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
        patch.position.set(x, y, z);
        bodyGroup.add(patch);
      });
      void innerR;

      // Flush curved name bonded solidly into the green turf rim wall
      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR - 0.5,
        maxArcAngle: 1.5,
        maxHeight: 6.8 * tScale,
        depth: tDepth + 0.6,
        material: textMat,
      });
      curvedText.position.y = 5.6;
      textGroup.add(curvedText);

      addColoredPencils(propsGroup, 14, 12, 114);
      break;
    }

    // -----------------------------------------------------------------------
    // 10. TREEHOUSE STUMP
    // -----------------------------------------------------------------------
    case 'treehouse-stump': {
      const barkMat = bodyMat;
      const doorRedMat = accentMat;
      const leafMat = extraMat('#22C55E', 0.65, 0.04);
      const creamMat = extraMat('#FDE68A', 0.72, 0.02);
      const baseR = 36;

      // Flared rustic hollow tree stump body
      const trunk = addOpenCavityWall(28.5, 22.0, 68, barkMat, darkRecessMat, 0, 0, 0);
      bodyGroup.add(trunk);
      const flaredBase = addShadowMesh(new THREE.CylinderGeometry(28.5, baseR, 20, 28), barkMat);
      flaredBase.position.y = 10;
      bodyGroup.add(flaredBase);

      // Bark ridge vertical flutes hugging exterior trunk
      for (let i = 0; i < 12; i++) {
        const a = (i / 12) * Math.PI * 2;
        const rib = addShadowMesh(new THREE.CylinderGeometry(2.6, 3.6, 62, 8), barkMat);
        rib.position.set(Math.cos(a) * 28.0, 32, Math.sin(a) * 28.0);
        bodyGroup.add(rib);
      }

      // Cute small tree stub branch sticking off upper right
      const stub = addShadowMesh(new THREE.CylinderGeometry(4.2, 5.8, 18, 12), barkMat);
      stub.position.set(30, 52, -4);
      stub.rotation.z = -0.82;
      bodyGroup.add(stub);

      // Tiny fairy-tale RED arched front door + gold knob
      const door = makeRoundedSlab(18, 3.5, 26, 8, doorRedMat, 0.5);
      door.position.set(0, 14, 27.6);
      bodyGroup.add(door);
      const knob = addShadowMesh(new THREE.SphereGeometry(1.8, 10, 8), creamMat);
      knob.position.set(5.2, 26, 30.2);
      bodyGroup.add(knob);

      // Tiny side round window frame
      const winFrame = addShadowMesh(new THREE.TorusGeometry(4.8, 1.3, 8, 16), creamMat);
      winFrame.position.set(17, 38, 22.5);
      winFrame.rotation.y = 0.65;
      bodyGroup.add(winFrame);

      // Pair of cute red toadstool mushrooms sprouting around roots!
      for (const [mx, mz, sc] of [[-29, 12, 1.0], [27, 16, 0.85]] as [number, number, number][]) {
        const stem = addShadowMesh(new THREE.CylinderGeometry(2.6 * sc, 3.2 * sc, 10 * sc, 10), creamMat);
        stem.position.set(mx, 5 * sc, mz);
        bodyGroup.add(stem);
        const cap = addShadowMesh(
          new THREE.SphereGeometry(6.8 * sc, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.55),
          doorRedMat
        );
        cap.position.set(mx, 9.5 * sc, mz);
        bodyGroup.add(cap);
      }

      // Moss patch accent on lower root side
      const moss = addShadowMesh(new THREE.SphereGeometry(6, 12, 10), leafMat);
      moss.scale.set(1.4, 0.5, 1.0);
      moss.position.set(-22, 11, 20);
      bodyGroup.add(moss);

      // Flush curved name seated into flared stump bottom rim (r=36 at y=0 -> 28.5 at y=20)
      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: 33.4,
        maxArcAngle: 1.48,
        maxHeight: 6.4 * tScale,
        depth: tDepth + 1.0,
        material: textMat,
        tiltX: -0.36,
      });
      curvedText.position.y = 5.4;
      textGroup.add(curvedText);

      addColoredPencils(propsGroup, 14, 12, 116);
      break;
    }

    // -----------------------------------------------------------------------
    // 11. ALIEN UFO DOCK
    // -----------------------------------------------------------------------
    case 'ufo-dock': {
      const silverMat = bodyMat;
      const beamGreenMat = accentMat;
      const glowBeam = extraMat('#4ADE80', 0.25, 0.08, {
        emissive: '#22C55E',
        emissiveIntensity: 0.4,
        transparent: true,
        opacity: 0.55,
      });
      const baseR = 40;

      // Grounded silver crater base pad
      const base = addShadowMesh(new THREE.CylinderGeometry(baseR, baseR + 1.5, 10, 40), silverMat);
      base.position.y = 5;
      bodyGroup.add(base);

      // Glowing green tractor-beam hollow cone lifting the saucer cleanly!
      const beamCone = addShadowMesh(new THREE.CylinderGeometry(13, 25, 58, 28, 1, false), glowBeam);
      beamCone.position.y = 38;
      bodyGroup.add(beamCone);

      // Solid central support column hiding inside beam (so STL prints cleanly!)
      const coreTube = makeHollowCylinder(12.2, 9.2, 62, 0.5);
      coreTube.material = beamGreenMat;
      coreTube.position.y = 8;
      bodyGroup.add(coreTube);

      // Sleek flying saucer metallic disc with hollow center bore for pens!
      const saucerOuter = new THREE.Shape();
      saucerOuter.absarc(0, 0, 39, 0, Math.PI * 2, false);
      const saucerHole = new THREE.Path();
      saucerHole.absarc(0, 0, 14.5, 0, Math.PI * 2, true);
      const saucerGeo = makeHollowExtrude(saucerOuter, saucerHole, 13, 2.2);
      const saucer = addShadowMesh(saucerGeo, silverMat);
      saucer.position.y = 64;
      bodyGroup.add(saucer);

      // Bright glowing alien saucer lights around perimeter
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2;
        const light = addShadowMesh(new THREE.SphereGeometry(2.8, 10, 8), beamGreenMat);
        light.position.set(Math.cos(a) * 32, 70.5, Math.sin(a) * 32);
        bodyGroup.add(light);
      }

      // Open green top dome collar ring framing the pen hole!
      const domeRing = makeHollowCylinder(19.5, 14.2, 12, 0.8);
      domeRing.material = beamGreenMat;
      domeRing.position.y = 75;
      bodyGroup.add(domeRing);

      // Flush curved name on vertical base rim wall
      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR - 0.5,
        maxArcAngle: 1.5,
        maxHeight: 6.4 * tScale,
        depth: tDepth + 0.6,
        material: textMat,
      });
      curvedText.position.y = 5.2;
      textGroup.add(curvedText);

      addColoredPencils(propsGroup, 12, 6, 122);
      break;
    }

    // -----------------------------------------------------------------------
    // 12. ORIGAMI FOX (Geometry / Art)
    // -----------------------------------------------------------------------
    case 'origami-fox': {
      const orangeMat = bodyMat;
      const whiteMat = accentMat;

      // Grounded geometric low-poly pedestal base
      bodyGroup.add(makeRoundedSlab(72, 64, 9, 3, whiteMat, 0.7));

      // Hollow hexagonal faceted orange fox body rising behind head
      const foxBody = addShadowMesh(
        makeHollowExtrude(makeHexShape(28), makeHexPath(21.5), 54, 0.8),
        orangeMat
      );
      foxBody.position.set(0, 8, -10);
      bodyGroup.add(foxBody);

      // Dark hollow floor inside body cup
      const bodyFloor = addShadowMesh(new THREE.CylinderGeometry(22, 22, 2.5, 6), darkRecessMat);
      bodyFloor.position.set(0, 9.5, -10);
      bodyGroup.add(bodyFloor);

      // Faceted white origami chest bib triangle on front
      const bib = addShadowMesh(new THREE.ConeGeometry(22, 42, 3), whiteMat);
      bib.position.set(0, 29, 14);
      bib.rotation.x = Math.PI;
      bib.rotation.y = Math.PI / 6;
      bodyGroup.add(bib);

      // Iconic low-poly faceted geometric fox HEAD facing front!
      const head = addShadowMesh(new THREE.OctahedronGeometry(23, 0), orangeMat);
      head.scale.set(1.22, 0.88, 0.96);
      head.position.set(0, 56, 8);
      bodyGroup.add(head);

      // White crisp triangular cheek planes flanking snout
      for (const side of [-1, 1]) {
        const cheek = addShadowMesh(new THREE.ConeGeometry(13, 18, 3), whiteMat);
        cheek.position.set(side * 12, 49, 20);
        cheek.rotation.z = side * 1.1;
        cheek.rotation.x = 0.3;
        bodyGroup.add(cheek);
      }

      // Black geometric diamond nose tip
      const nose = addShadowMesh(new THREE.OctahedronGeometry(4.2, 0), darkRecessMat);
      nose.position.set(0, 50, 29);
      bodyGroup.add(nose);

      // Tall sharp triangular origami ears!
      for (const side of [-1, 1]) {
        const ear = addShadowMesh(new THREE.ConeGeometry(10, 26, 3), orangeMat);
        ear.position.set(side * 16, 76, 6);
        ear.rotation.z = side * -0.18;
        bodyGroup.add(ear);
        const innerEar = addShadowMesh(new THREE.ConeGeometry(5.5, 16, 3), whiteMat);
        innerEar.position.set(side * 15.5, 75, 10.5);
        innerEar.rotation.z = side * -0.18;
        bodyGroup.add(innerEar);
      }

      // Geometric white-tipped fox tail sweeping beside cup
      const tail = addShadowMesh(new THREE.ConeGeometry(10.5, 34, 4), orangeMat);
      tail.position.set(27, 26, -12);
      tail.rotation.z = -0.7;
      bodyGroup.add(tail);

      makeNameplate(
        {
          text: displayName,
          maxWidth: 46 * tScale,
          maxHeight: 6.4 * tScale,
          depth: tDepth + 0.5,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: orangeMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 4.8,
          z: 32.3,
        },
        bodyGroup,
        textGroup
      );

      addColoredPencils(propsGroup, 12, 12, 118, 0, -10);
      break;
    }

    // -----------------------------------------------------------------------
    // 13. SATURN PLANET RING (Science)
    // -----------------------------------------------------------------------
    case 'saturn-ring': {
      const planetMat = bodyMat; // pastel gold
      const ringTealMat = accentMat; // crisp teal orbit ring
      const navyBaseMat = extraMat('#1E3A5F', 0.52, 0.15);
      const starGoldMat = extraMat('#FDE047', 0.35, 0.2);
      const baseR = 38;

      // Star-studded navy orbital pedestal base
      const base = addShadowMesh(new THREE.CylinderGeometry(baseR, baseR + 1.5, 12, 40), navyBaseMat);
      base.position.y = 6;
      bodyGroup.add(base);

      // Tiny raised golden star accents around back/side of base
      for (let i = 0; i < 6; i++) {
        const a = Math.PI * 0.6 + i * 0.65;
        const star = addShadowMesh(new THREE.OctahedronGeometry(2.6, 0), starGoldMat);
        star.position.set(Math.cos(a) * (baseR - 0.5), 6.5, Math.sin(a) * (baseR - 0.5));
        bodyGroup.add(star);
      }

      // Short flared orbital neck support
      const stem = addShadowMesh(new THREE.CylinderGeometry(16, 22, 16, 24), navyBaseMat);
      stem.position.y = 18;
      bodyGroup.add(stem);

      // Hollow spherical Saturn planet cut cleanly open at top!
      const pR = 32;
      const pY = 50;
      const sphereGeo = new THREE.SphereGeometry(pR, 32, 24, 0, Math.PI * 2, 0.56, Math.PI - 0.56);
      const planet = addShadowMesh(sphereGeo, planetMat);
      planet.position.y = pY;
      bodyGroup.add(planet);

      const openR = Math.sin(0.56) * pR;
      const rimY = pY + Math.cos(0.56) * pR;
      const lip = addShadowMesh(new THREE.TorusGeometry(openR - 1.0, 2.6, 10, 32), planetMat);
      lip.rotation.x = Math.PI / 2;
      lip.position.y = rimY;
      bodyGroup.add(lip);

      const innerDark = makeHollowCylinder(openR - 1.2, openR - 3.6, 44, 0.2);
      innerDark.material = darkRecessMat;
      innerDark.position.y = rimY - 44;
      bodyGroup.add(innerDark);

      // Iconic tilted teal Saturn orbital ring!
      const ringGeo = new THREE.RingGeometry(36, 51, 48);
      ringGeo.rotateX(-Math.PI / 2);
      const ringSlab = addShadowMesh(
        new THREE.TorusGeometry(43.5, 2.6, 10, 48),
        ringTealMat
      );
      ringSlab.rotation.set(Math.PI / 2 + 0.28, 0, 0.24);
      ringSlab.scale.set(1, 1, 0.8);
      ringSlab.position.y = pY;
      bodyGroup.add(ringSlab);

      const innerOrbit = addShadowMesh(new THREE.TorusGeometry(37.5, 1.4, 8, 48), planetMat);
      innerOrbit.rotation.set(Math.PI / 2 + 0.28, 0, 0.24);
      innerOrbit.position.y = pY;
      bodyGroup.add(innerOrbit);
      void ringGeo;

      // Flush curved name seated into vertical navy pedestal wall
      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR - 0.5,
        maxArcAngle: 1.5,
        maxHeight: 6.8 * tScale,
        depth: tDepth + 0.6,
        material: textMat,
      });
      curvedText.position.y = 6.2;
      textGroup.add(curvedText);

      addColoredPencils(propsGroup, 26, 12, 104);
      break;
    }

    // -----------------------------------------------------------------------
    // 14. ATOM ORBIT DOCK (Science)
    // -----------------------------------------------------------------------
    case 'atom-orbit': {
      const coreMat = bodyMat; // glowing peach/gold nucleus
      const ringMat = accentMat; // bold royal navy electron rings
      const electronMat = extraMat('#FACC15', 0.3, 0.2);
      const baseR = 36;

      // Clean circular base anchoring the lower electron rings
      const base = addShadowMesh(new THREE.CylinderGeometry(baseR, baseR + 1.5, 10, 38), ringMat);
      base.position.y = 5;
      bodyGroup.add(base);

      // Central hollow atomic nucleus cup elevated inside the orbits!
      const coreY = 48;
      bodyGroup.add(addOpenCavityWall(19, 14.5, 42, coreMat, darkRecessMat, coreY - 14, 0, 0));

      // Pedestal stem connecting nucleus cup cleanly to base
      const stem = addShadowMesh(new THREE.CylinderGeometry(11, 14, 28, 20), coreMat);
      stem.position.y = 22;
      bodyGroup.add(stem);

      // 3 bold intersecting elliptical electron orbit rings cradling the nucleus!
      const orbits: [number, number, number][] = [
        [0.42, 0.0, 0.52],
        [0.42, 0.0, -0.52],
        [Math.PI / 2 - 0.15, 0.3, 0],
      ];
      orbits.forEach(([rx, ry, rz], idx) => {
        const ring = addShadowMesh(new THREE.TorusGeometry(42, 2.7, 10, 48), ringMat);
        ring.scale.set(1.0, 0.62, 1.0);
        ring.position.set(0, coreY + 4, 0);
        ring.rotation.set(rx, ry, rz);
        bodyGroup.add(ring);

        // Orbiting electron sphere on each ring
        const eOrb = addShadowMesh(new THREE.SphereGeometry(4.4, 14, 12), electronMat);
        const angle = idx * 2.1 + 0.6;
        const localPos = new THREE.Vector3(Math.cos(angle) * 42, Math.sin(angle) * 42 * 0.62, 0);
        localPos.applyEuler(new THREE.Euler(rx, ry, rz));
        eOrb.position.set(localPos.x, coreY + 4 + localPos.y, localPos.z);
        bodyGroup.add(eOrb);
      });

      // Flush curved name seated into base wall
      const curvedText = buildCurvedTextGroup({
        text: displayName,
        radius: baseR - 0.5,
        maxArcAngle: 1.5,
        maxHeight: 6.4 * tScale,
        depth: tDepth + 0.6,
        material: textMat,
      });
      curvedText.position.y = 5.2;
      textGroup.add(curvedText);

      addColoredPencils(propsGroup, 38, 10, 92);
      break;
    }

    // -----------------------------------------------------------------------
    // 15. ARTIST PAINT PALETTE (Art)
    // -----------------------------------------------------------------------
    case 'paint-palette': {
      const woodMat = bodyMat; // cream painter's palette
      const bucketMat = accentMat; // playful teal/blue paint bucket cup

      // Sculpted painter's kidney-shaped palette slab with real thumb hole!
      const palShape = new THREE.Shape();
      palShape.absellipse(0, 0, 52, 34, 0, Math.PI * 2, false, 0);
      const thumbHole = new THREE.Path();
      thumbHole.absarc(-32, -8, 8.5, 0, Math.PI * 2, true);
      palShape.holes.push(thumbHole);

      const palGeo = new THREE.ExtrudeGeometry(palShape, {
        depth: 9,
        bevelEnabled: true,
        bevelThickness: 0.9,
        bevelSize: 0.8,
        bevelSegments: 2,
        curveSegments: 36,
      });
      palGeo.rotateX(-Math.PI / 2);
      palGeo.translate(0, 0.9, 0);
      bodyGroup.add(addShadowMesh(palGeo, woodMat));

      // Raised colorful rainbow paint blobs hugging the curved left/front palette rim!
      const blobs: [number, number, string][] = [
        [-28, -22, '#EF4444'],
        [-6, -24, '#F97316'],
        [16, -22, '#FACC15'],
        [34, -8, '#22C55E'],
        [34, 12, '#3B82F6'],
        [16, 22, '#A855F7'],
      ];
      blobs.forEach(([bx, bz, col]) => {
        const blob = addShadowMesh(new THREE.SphereGeometry(6.8, 16, 12), extraMat(col, 0.35, 0.05));
        blob.scale.set(1.15, 0.55, 0.95);
        blob.position.set(bx, 10.6, bz);
        bodyGroup.add(blob);
      });

      // Open hollow paint-bucket brush cup seated cleanly on palette!
      bodyGroup.add(addOpenCavityWall(20.5, 16.0, 52, bucketMat, darkRecessMat, 9, -4, 4));
      // Paint bucket top rim lip & playful tilted carry handle arc
      const rim = makeHollowCylinder(22.2, 15.8, 5, 0.5);
      rim.material = woodMat;
      rim.position.set(-4, 57, 4);
      bodyGroup.add(rim);
      const handle = addShadowMesh(new THREE.TorusGeometry(22.5, 1.8, 8, 28, Math.PI), extraMat('#CBD5E1', 0.25, 0.85));
      handle.position.set(-4, 46, 4);
      handle.rotation.x = Math.PI * 0.65;
      bodyGroup.add(handle);

      // Front raised nameplate tucked on front palette edge
      makeNameplate(
        {
          text: displayName,
          maxWidth: 36 * tScale,
          maxHeight: 6.2 * tScale,
          depth: tDepth + 0.6,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: bucketMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 5.4,
          z: 31.6,
        },
        bodyGroup,
        textGroup
      );

      addColoredPencils(propsGroup, 14, 10, 110, -4, 4);
      break;
    }

    // -----------------------------------------------------------------------
    // 16. TWISTED PRISM VASE (Geometry)
    // -----------------------------------------------------------------------
    case 'twisted-prism': {
      const cyanMat = bodyMat;
      const violetMat = accentMat;

      // Grounded hexagonal mathematical pedestal base
      const baseFloor = addShadowMesh(
        new THREE.ExtrudeGeometry(makeHexShape(36), {
          depth: 8,
          bevelEnabled: true,
          bevelThickness: 0.7,
          bevelSize: 0.6,
          bevelSegments: 2,
        }),
        violetMat
      );
      baseFloor.geometry.rotateX(-Math.PI / 2);
      baseFloor.position.y = 0.7;
      bodyGroup.add(baseFloor);

      // Hypnotic stacked spiraling twisted hexagonal-star hollow rings!
      const layers = 15;
      for (let i = 0; i < layers; i++) {
        const t = i / (layers - 1);
        const y = 8 + i * 6.0;
        // Graceful hourglass geometric waist taper
        const r = 34 - Math.sin(t * Math.PI) * 5.5 + (t > 0.7 ? (t - 0.7) * 8 : 0);
        const outer = makeHexShape(r);
        const inner = makeHexPath(r - 6.2);
        const sliceGeo = makeHollowExtrude(outer, inner, 6.4, 0.35);

        // Smooth blend between cyan and violet layers for signature gradient look!
        const mixColor = new THREE.Color(config.bodyColor).lerp(new THREE.Color(config.accentColor), t);
        const sliceMat = extraMat(`#${mixColor.getHexString()}`, 0.44, 0.16);
        const slice = addShadowMesh(sliceGeo, sliceMat);
        slice.position.y = y;
        slice.rotation.y = t * Math.PI * 0.72; // crisp mathematical spiral twist!
        bodyGroup.add(slice);
      }

      // Dark bottom interior disk visible deep inside the twisted hollow well
      const innerDark = addShadowMesh(new THREE.CylinderGeometry(24, 24, 2.5, 6), darkRecessMat);
      innerDark.position.y = 9.5;
      bodyGroup.add(innerDark);

      const apothem = 36 * Math.cos(Math.PI / 6);
      makeNameplate(
        {
          text: displayName,
          maxWidth: 34 * tScale,
          maxHeight: 5.8 * tScale,
          depth: tDepth + 0.5,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: cyanMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 4.8,
          z: apothem + 0.8,
        },
        bodyGroup,
        textGroup
      );

      addColoredPencils(propsGroup, 12, 13, 124);
      break;
    }

    default:
      return false;
  }

  addShadows(bodyGroup, true, true);
  addShadows(textGroup, true, true);
  return true;
}
