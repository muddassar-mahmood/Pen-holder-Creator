import * as THREE from 'three';
import { PenHolderConfig } from '../types';
import { buildCurvedTextGroup, buildExtrudedTextGroup } from './textBuilder';
import {
  BuildMaterials,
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

function addDefaultCupPens(propsGroup: THREE.Group, baseY = 10, spread = 14) {
  const p1 = makePenProp('#1E2228', '#B8C0CC', 130);
  p1.position.set(-spread, baseY, -8);
  p1.rotation.set(-0.08, 0.2, 0.14);
  const p2 = makePenProp('#DDD5C2', '#3A3E45', 124);
  p2.position.set(0, baseY, -10);
  p2.rotation.set(-0.06, 0, -0.04);
  const p3 = makePenProp('#2563EB', '#D4D8E0', 126);
  p3.position.set(spread, baseY, 4);
  p3.rotation.set(0.06, -0.3, -0.14);
  propsGroup.add(p1, p2, p3);
}

/**
 * Builds the 17 additional computing-professional pen holder concepts
 * sourced from the user's PDF catalog.
 * Returns true if the requested profile was handled.
 */
export function buildPdfHolderModel(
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

  const extraMat = (color: string, roughness = 0.5, metalness = 0.12) => {
    const m = new THREE.MeshStandardMaterial({ color, roughness, metalness });
    materials.push(m);
    return m;
  };

  switch (config.profile) {
    // -----------------------------------------------------------------------
    // 1. TERMINAL PROMPT CUP
    // -----------------------------------------------------------------------
    case 'terminal-window': {
      const W = 82;
      const D = 66;
      const H = 104;
      bodyGroup.add(makeRoundedSlab(W, D, 6, 5, bodyMat, 0.9));
      const shell = new THREE.Mesh(
        makeHollowExtrude(roundedRectShape(W, D, 5), roundedRectPath(W - 11, D - 11, 3.5), H - 5, 0.9),
        bodyMat
      );
      shell.position.y = 5;
      shell.castShadow = true;
      shell.receiveShadow = true;
      bodyGroup.add(shell);

      // Recessed dark terminal screen face
      bodyGroup.add(makeSolidBox(W - 12, 62, 2.5, darkRecessMat, 0, 62, D / 2 - 0.1));
      // Window title bar strip
      bodyGroup.add(makeSolidBox(W - 12, 10, 2.8, accentMat, 0, 88, D / 2 + 0.1));
      // Red, Yellow, Green traffic light dots
      const dotCols = ['#EF4444', '#F59E0B', '#22C55E'];
      dotCols.forEach((col, i) => {
        const dot = new THREE.Mesh(
          new THREE.CylinderGeometry(2.0, 2.0, 2.0, 14),
          extraMat(col, 0.35, 0.05)
        );
        dot.rotation.x = Math.PI / 2;
        dot.position.set(-W / 2 + 13 + i * 6.5, 88, D / 2 + 1.4);
        bodyGroup.add(dot);
      });

      // Green ">_" prompt & terminal output lines
      const prompt = buildExtrudedTextGroup({
        text: '>_',
        maxWidth: 16,
        maxHeight: 10,
        depth: 1.8,
        material: textMat,
        bevel: false,
      });
      prompt.position.set(-22, 72, D / 2 + 1.0);
      bodyGroup.add(prompt);

      const lineWidths = [34, 48, 40, 28];
      lineWidths.forEach((lw, i) => {
        const bar = makeSolidBox(lw, 2.4, 1.5, i === 3 ? textMat : accentMat, -W / 2 + 12 + lw / 2, 59 - i * 7, D / 2 + 1.1);
        bodyGroup.add(bar);
      });

      // Lower front outer wall nameplate
      makeNameplate(
        {
          text: displayName,
          maxWidth: 64 * tScale,
          maxHeight: 11 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: accentMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 16,
          z: D / 2 + 0.4,
        },
        bodyGroup,
        textGroup
      );
      addDefaultCupPens(propsGroup, 9, 18);
      return true;
    }

    // -----------------------------------------------------------------------
    // 2. CTRL KEYCAP CUP
    // -----------------------------------------------------------------------
    case 'ctrl-keycap': {
      // Sculpted tapered mechanical keycap silhouette
      const botW = 88;
      const topW = 72;
      const H = 92;

      // Custom tapered hollow shell built from 4 sloped walls + solid floor
      bodyGroup.add(makeRoundedSlab(botW, botW, 7, 7, bodyMat, 1.0));

      const wallThick = 8;
      const slopeAng = Math.atan2((botW - topW) / 2, H);
      const wallLen = Math.hypot((botW - topW) / 2, H);
      const midR = (botW + topW) / 4;

      const makeSlopedWall = (w: number) =>
        new THREE.Mesh(new THREE.BoxGeometry(w, wallLen, wallThick), bodyMat);

      // Front (+Z), Back (-Z), Left (-X), Right (+X)
      const f = makeSlopedWall(botW - 8);
      f.position.set(0, H / 2 + 2, midR - wallThick / 2);
      f.rotation.x = -slopeAng;
      f.castShadow = true;
      f.receiveShadow = true;
      bodyGroup.add(f);

      const b = makeSlopedWall(botW - 8);
      b.position.set(0, H / 2 + 2, -(midR - wallThick / 2));
      b.rotation.x = slopeAng;
      b.castShadow = true;
      b.receiveShadow = true;
      bodyGroup.add(b);

      const l = makeSlopedWall(botW - 8);
      l.position.set(-(midR - wallThick / 2), H / 2 + 2, 0);
      l.rotation.y = Math.PI / 2;
      l.rotation.x = slopeAng;
      l.castShadow = true;
      l.receiveShadow = true;
      bodyGroup.add(l);

      const r = makeSlopedWall(botW - 8);
      r.position.set(midR - wallThick / 2, H / 2 + 2, 0);
      r.rotation.y = Math.PI / 2;
      r.rotation.x = -slopeAng;
      r.castShadow = true;
      r.receiveShadow = true;
      bodyGroup.add(r);

      // Top rim dish collar
      const rim = new THREE.Mesh(
        makeHollowExtrude(roundedRectShape(topW + 2, topW + 2, 7), roundedRectPath(topW - 14, topW - 14, 5), 10, 1.4),
        bodyMat
      );
      rim.position.y = H - 6;
      rim.castShadow = true;
      rim.receiveShadow = true;
      bodyGroup.add(rim);

      // Smooth solid corner pillars blending edges cleanly
      for (const sx of [-1, 1]) {
        for (const sz of [-1, 1]) {
          const p = new THREE.Mesh(
            new THREE.CylinderGeometry(7.2, 9.5, H - 1, 14),
            bodyMat
          );
          p.position.set(sx * (topW / 2 - 4), H / 2 + 1, sz * (topW / 2 - 4));
          p.castShadow = true;
          p.receiveShadow = true;
          bodyGroup.add(p);
        }
      }

      // Giant bold "Ctrl" key legend on upper sloped front wall
      const zLegend = midR + 0.1 - Math.sin(slopeAng) * 14;
      const legend = buildExtrudedTextGroup({
        text: 'CTRL',
        maxWidth: 48,
        maxHeight: 20,
        depth: 2.2,
        material: accentMat,
        bevel: true,
      });
      legend.position.set(0, 56, zLegend);
      legend.rotation.x = -slopeAng;
      bodyGroup.add(legend);

      // Lower front outer wall custom nameplate
      makeNameplate(
        {
          text: displayName,
          maxWidth: 62 * tScale,
          maxHeight: 11 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: accentMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 16,
          z: botW / 2 - 1.5,
          rotX: -slopeAng,
        },
        bodyGroup,
        textGroup
      );
      addDefaultCupPens(propsGroup, 10, 15);
      return true;
    }

    // -----------------------------------------------------------------------
    // 3. CIRCUIT BOARD (PCB) CUBE
    // -----------------------------------------------------------------------
    case 'pcb-cube': {
      const W = 78;
      const H = 96;
      bodyGroup.add(makeRoundedSlab(W, W, 6, 3, bodyMat, 0.8));
      const shell = new THREE.Mesh(
        makeHollowExtrude(roundedRectShape(W, W, 3), roundedRectPath(W - 11, W - 11, 2), H - 5, 0.8),
        bodyMat
      );
      shell.position.y = 5;
      shell.castShadow = true;
      shell.receiveShadow = true;
      bodyGroup.add(shell);

      // Gold PCB traces + central chip package on front & side faces
      const makeFaceDetails = (rotY: number, includeNameArea: boolean) => {
        const g = new THREE.Group();
        g.rotation.y = rotY;
        const z = W / 2 + 0.3;

        // Central IC chip
        const cy = includeNameArea ? 60 : 52;
        g.add(makeSolidBox(26, 26, 2.2, darkRecessMat, 0, cy, z));
        // IC pins (left & right + top & bottom)
        for (let i = -2; i <= 2; i++) {
          g.add(makeSolidBox(4.0, 1.5, 1.6, accentMat, -14.5, cy + i * 4.5, z + 0.2));
          g.add(makeSolidBox(4.0, 1.5, 1.6, accentMat, 14.5, cy + i * 4.5, z + 0.2));
          g.add(makeSolidBox(1.5, 4.0, 1.6, accentMat, i * 4.5, cy + 14.5, z + 0.2));
          g.add(makeSolidBox(1.5, 4.0, 1.6, accentMat, i * 4.5, cy - 14.5, z + 0.2));
        }

        // Raised copper/gold trace lines fanning outward
        g.add(makeSolidBox(22, 1.5, 1.2, accentMat, -25, cy + 9, z));
        g.add(makeSolidBox(22, 1.5, 1.2, accentMat, 25, cy + 9, z));
        g.add(makeSolidBox(1.5, 22, 1.2, accentMat, -28, cy - 2, z));
        g.add(makeSolidBox(1.5, 24, 1.2, accentMat, 28, cy - 3, z));
        g.add(makeSolidBox(18, 1.5, 1.2, accentMat, -20, cy - 18, z));
        g.add(makeSolidBox(18, 1.5, 1.2, accentMat, 20, cy - 18, z));

        // Corner solder via pads
        for (const vx of [-31, 31]) {
          for (const vy of [12, 86]) {
            const via = new THREE.Mesh(new THREE.CylinderGeometry(2.6, 2.6, 1.8, 12), accentMat);
            via.rotation.x = Math.PI / 2;
            via.position.set(vx, vy, z + 0.1);
            g.add(via);
          }
        }
        return g;
      };

      bodyGroup.add(makeFaceDetails(0, true));
      bodyGroup.add(makeFaceDetails(Math.PI / 2, false));
      bodyGroup.add(makeFaceDetails(-Math.PI / 2, false));
      bodyGroup.add(makeFaceDetails(Math.PI, false));

      // Small gold "CPU" emblem inside front chip
      const cpuLabel = buildExtrudedTextGroup({
        text: 'CPU',
        maxWidth: 16,
        maxHeight: 6,
        depth: 1.4,
        material: accentMat,
        bevel: false,
      });
      cpuLabel.position.set(0, 60, W / 2 + 1.4);
      bodyGroup.add(cpuLabel);

      makeNameplate(
        {
          text: displayName,
          maxWidth: 58 * tScale,
          maxHeight: 11 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: accentMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 16,
          z: W / 2 + 0.5,
        },
        bodyGroup,
        textGroup
      );
      addDefaultCupPens(propsGroup, 9, 16);
      return true;
    }

    // -----------------------------------------------------------------------
    // 4. GIT BRANCH TREE
    // -----------------------------------------------------------------------
    case 'git-tree': {
      // Weighted circular stepped base carrying front nameplate
      const base = new THREE.Mesh(new THREE.CylinderGeometry(48, 52, 16, 40), bodyMat);
      base.position.y = 8;
      base.castShadow = true;
      base.receiveShadow = true;
      bodyGroup.add(base);

      // Front raised nameplate plinth block
      bodyGroup.add(makeSolidBox(64, 15, 10, bodyMat, 0, 8, 45));

      // Central main branch hollow tube
      const trunk = makeHollowCylinder(11.5, 8.0, 92, 0.7);
      trunk.material = bodyMat;
      trunk.position.set(0, 14, -4);
      bodyGroup.add(trunk);

      // 4 curved git branch tubes emerging from the base/trunk
      const branchConfigs: Array<{ pts: THREE.Vector3[]; nodeColor: string; nodeT: number; cupPos: THREE.Vector3; cupRot: THREE.Euler }> = [
        {
          pts: [new THREE.Vector3(-4, 22, -4), new THREE.Vector3(-24, 48, 2), new THREE.Vector3(-34, 82, 4)],
          nodeColor: '#22C55E',
          nodeT: 0.55,
          cupPos: new THREE.Vector3(-34, 78, 4),
          cupRot: new THREE.Euler(0, 0, 0.25),
        },
        {
          pts: [new THREE.Vector3(4, 24, -4), new THREE.Vector3(24, 46, 0), new THREE.Vector3(36, 76, 4)],
          nodeColor: '#F97316',
          nodeT: 0.52,
          cupPos: new THREE.Vector3(36, 72, 4),
          cupRot: new THREE.Euler(0, 0, -0.32),
        },
        {
          pts: [new THREE.Vector3(-2, 34, -6), new THREE.Vector3(-18, 62, -16), new THREE.Vector3(-26, 98, -14)],
          nodeColor: '#A855F7',
          nodeT: 0.45,
          cupPos: new THREE.Vector3(-26, 94, -14),
          cupRot: new THREE.Euler(-0.1, 0, 0.2),
        },
        {
          pts: [new THREE.Vector3(2, 38, -6), new THREE.Vector3(16, 68, -18), new THREE.Vector3(24, 102, -16)],
          nodeColor: '#38BDF8',
          nodeT: 0.48,
          cupPos: new THREE.Vector3(24, 98, -16),
          cupRot: new THREE.Euler(-0.1, 0, -0.22),
        },
      ];

      branchConfigs.forEach((b) => {
        const curve = new THREE.CatmullRomCurve3(b.pts);
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 24, 5.2, 12, false), bodyMat);
        tube.castShadow = true;
        tube.receiveShadow = true;
        bodyGroup.add(tube);

        // Open cup mouth at branch tip
        const socket = makeHollowCylinder(9.5, 6.6, 28, 0.5);
        socket.material = bodyMat;
        socket.position.copy(b.cupPos);
        socket.rotation.copy(b.cupRot);
        bodyGroup.add(socket);

        // Colored commit node sphere
        const np = curve.getPoint(b.nodeT);
        const node = new THREE.Mesh(
          new THREE.SphereGeometry(7.2, 20, 16),
          extraMat(b.nodeColor, 0.4, 0.1)
        );
        node.position.copy(np).add(new THREE.Vector3(0, 0, 4.5));
        node.castShadow = true;
        bodyGroup.add(node);
      });

      makeNameplate(
        {
          text: displayName,
          maxWidth: 54 * tScale,
          maxHeight: 10.5 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: accentMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 8,
          z: 50.1,
        },
        bodyGroup,
        textGroup
      );

      // Pens sitting neatly in main trunk and angled branches
      const pc = makePenProp('#22262C', '#C0C6CE', 124);
      pc.position.set(0, 20, -4);
      const pl = makePenProp('#2563EB', '#D4D8E0', 98);
      pl.position.set(-34, 82, 4);
      pl.rotation.z = 0.25;
      const pr = makePenProp('#1E2228', '#F97316', 96);
      pr.position.set(36, 76, 4);
      pr.rotation.z = -0.32;
      propsGroup.add(pc, pl, pr);
      return true;
    }

    // -----------------------------------------------------------------------
    // 5. CURLY CODE BRACKETS { ; }
    // -----------------------------------------------------------------------
    case 'curly-brackets': {
      // Flat weighted rectangular base
      bodyGroup.add(makeRoundedSlab(112, 64, 15, 5, bodyMat, 1.0));

      // Central hollow dark pen vessel
      const cup = new THREE.Mesh(
        makeHollowExtrude(roundedRectShape(66, 52, 12), roundedRectPath(52, 38, 8), 86, 1.0),
        bodyMat
      );
      cup.position.y = 13;
      cup.castShadow = true;
      cup.receiveShadow = true;
      bodyGroup.add(cup);

      // Sculpted giant white "{" and "}" side brackets
      const makeBrace = (side: 1 | -1) => {
        const shape = new THREE.Shape();
        const x = (v: number) => v * side;
        shape.moveTo(x(16), 0);
        shape.lineTo(x(26), 0);
        shape.quadraticCurveTo(x(34), 0, x(34), 10);
        shape.lineTo(x(34), 32);
        shape.quadraticCurveTo(x(34), 40, x(42), 43);
        shape.lineTo(x(42), 51);
        shape.quadraticCurveTo(x(34), 54, x(34), 62);
        shape.lineTo(x(34), 84);
        shape.quadraticCurveTo(x(34), 94, x(26), 94);
        shape.lineTo(x(16), 94);
        shape.lineTo(x(16), 82);
        shape.lineTo(x(21), 82);
        shape.quadraticCurveTo(x(24), 82, x(24), 76);
        shape.lineTo(x(24), 56);
        shape.quadraticCurveTo(x(24), 49, x(30), 47);
        shape.quadraticCurveTo(x(24), 45, x(24), 38);
        shape.lineTo(x(24), 18);
        shape.quadraticCurveTo(x(24), 12, x(21), 12);
        shape.lineTo(x(16), 12);
        shape.closePath();

        const geo = new THREE.ExtrudeGeometry(shape, {
          depth: 42,
          bevelEnabled: true,
          bevelThickness: 1.8,
          bevelSize: 1.4,
          bevelSegments: 2,
        });
        geo.translate(0, 12, -21);
        const m = new THREE.Mesh(geo, accentMat);
        m.castShadow = true;
        m.receiveShadow = true;
        return m;
      };
      bodyGroup.add(makeBrace(-1));
      bodyGroup.add(makeBrace(1));

      // Iconic front ";" semicolon emblem
      const dot = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.8, 4.5, 20), accentMat);
      dot.rotation.x = Math.PI / 2;
      dot.position.set(0, 68, 27);
      dot.castShadow = true;
      bodyGroup.add(dot);

      const commaTop = new THREE.Mesh(new THREE.CylinderGeometry(5.8, 5.8, 4.5, 20), accentMat);
      commaTop.rotation.x = Math.PI / 2;
      commaTop.position.set(0, 48, 27);
      commaTop.castShadow = true;
      bodyGroup.add(commaTop);

      const commaTail = makeSolidBox(6.0, 12, 4.5, accentMat, -2.5, 41, 27);
      commaTail.rotation.z = -0.35;
      bodyGroup.add(commaTail);

      // Front base lower-wall nameplate
      makeNameplate(
        {
          text: displayName,
          maxWidth: 74 * tScale,
          maxHeight: 10.0 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: accentMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 7.5,
          z: 32.1,
        },
        bodyGroup,
        textGroup
      );
      addDefaultCupPens(propsGroup, 18, 16);
      return true;
    }

    // -----------------------------------------------------------------------
    // 6. WI-FI ROUTER
    // -----------------------------------------------------------------------
    case 'wifi-router': {
      const W = 114;
      const D = 56;
      const H = 68;

      bodyGroup.add(makeRoundedSlab(W, D, 8, 8, bodyMat, 1.0));
      const shell = new THREE.Mesh(
        makeHollowExtrude(roundedRectShape(W, D, 8), roundedRectPath(W - 14, D - 14, 5), H - 7, 1.0),
        bodyMat
      );
      shell.position.y = 7;
      shell.castShadow = true;
      shell.receiveShadow = true;
      bodyGroup.add(shell);

      // Twin tall angled rear Wi-Fi antennas
      for (const side of [-1, 1]) {
        const antBase = new THREE.Mesh(new THREE.CylinderGeometry(5.5, 6.2, 12, 16), accentMat);
        antBase.position.set(side * 42, H - 14, -D / 2 - 4);
        antBase.castShadow = true;
        bodyGroup.add(antBase);

        const antMast = new THREE.Mesh(new THREE.CylinderGeometry(3.2, 4.6, 66, 16), bodyMat);
        antMast.position.set(side * 42, H + 22, -D / 2 - 5);
        antMast.rotation.z = side * -0.05;
        antMast.castShadow = true;
        bodyGroup.add(antMast);

        const antTip = new THREE.Mesh(new THREE.SphereGeometry(3.2, 12, 10), accentMat);
        antTip.position.set(side * 43.6, H + 54, -D / 2 - 5);
        bodyGroup.add(antTip);
      }

      // Front signal wave arcs emblem (right side)
      for (let i = 0; i < 3; i++) {
        const r = 7 + i * 5.2;
        const arc = new THREE.Mesh(
          new THREE.TorusGeometry(r, 1.35, 8, 20, Math.PI * 0.56),
          accentMat
        );
        arc.position.set(30, 38, D / 2 + 0.6);
        arc.rotation.z = Math.PI * 0.22;
        arc.castShadow = true;
        bodyGroup.add(arc);
      }
      const waveDot = new THREE.Mesh(new THREE.SphereGeometry(2.4, 12, 10), textMat);
      waveDot.position.set(30, 37, D / 2 + 0.8);
      bodyGroup.add(waveDot);

      // Front LED status dots trio (left side)
      for (let i = 0; i < 3; i++) {
        const led = new THREE.Mesh(new THREE.CylinderGeometry(2.0, 2.0, 2.2, 12), i === 0 ? textMat : accentMat);
        led.rotation.x = Math.PI / 2;
        led.position.set(-34 + i * 9, 43, D / 2 + 0.4);
        bodyGroup.add(led);
      }

      // Lower front wall nameplate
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
          y: 16,
          z: D / 2 + 0.3,
        },
        bodyGroup,
        textGroup
      );
      addDefaultCupPens(propsGroup, 10, 24);
      return true;
    }

    // -----------------------------------------------------------------------
    // 7. NETWORK TOPOLOGY CUP
    // -----------------------------------------------------------------------
    case 'network-topology': {
      const R = 38;
      const H = 104;

      // Solid lower base plinth with smooth collar for custom name
      const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 3, R + 5, 22, 36), bodyMat);
      base.position.y = 11;
      base.castShadow = true;
      base.receiveShadow = true;
      bodyGroup.add(base);

      // Top structural rim ring
      const topRing = new THREE.Mesh(new THREE.TorusGeometry(R, 2.6, 12, 36), bodyMat);
      topRing.rotation.x = Math.PI / 2;
      topRing.position.y = H;
      topRing.castShadow = true;
      bodyGroup.add(topRing);

      // Build cylindrical triangulated graph node lattice
      const rings = 4;
      const perRing = 9;
      const nodes: THREE.Vector3[][] = [];
      for (let r = 0; r < rings; r++) {
        const y = 24 + (r / (rings - 1)) * (H - 24);
        const phase = (r % 2) * (Math.PI / perRing);
        const row: THREE.Vector3[] = [];
        for (let i = 0; i < perRing; i++) {
          const a = (i / perRing) * Math.PI * 2 + phase;
          const rad = R + Math.sin(r * 1.4 + i * 2.1) * 1.8;
          row.push(new THREE.Vector3(Math.cos(a) * rad, y, Math.sin(a) * rad));
        }
        nodes.push(row);
      }

      const nodeGeo = new THREE.SphereGeometry(3.4, 14, 12);
      const totalNodes = rings * perRing;
      const instNodes = new THREE.InstancedMesh(nodeGeo, accentMat, totalNodes);
      const dummy = new THREE.Object3D();
      let ni = 0;

      for (let r = 0; r < rings; r++) {
        for (let i = 0; i < perRing; i++) {
          const cur = nodes[r][i];
          dummy.position.copy(cur);
          dummy.scale.setScalar(0.85 + ((r + i) % 3) * 0.14);
          dummy.updateMatrix();
          instNodes.setMatrixAt(ni++, dummy.matrix);

          // Horizontal link
          const next = nodes[r][(i + 1) % perRing];
          bodyGroup.add(makeStrut(cur, next, 1.35, bodyMat, 6));
          // Diagonal links to next ring up
          if (r < rings - 1) {
            bodyGroup.add(makeStrut(cur, nodes[r + 1][i], 1.35, bodyMat, 6));
            bodyGroup.add(makeStrut(cur, nodes[r + 1][(i + 1) % perRing], 1.2, bodyMat, 6));
          }
        }
      }
      instNodes.instanceMatrix.needsUpdate = true;
      instNodes.computeBoundingSphere();
      instNodes.castShadow = true;
      bodyGroup.add(instNodes);

      // Curved nameplate around lower circular base rim
      const curved = buildCurvedTextGroup({
        text: displayName,
        radius: R + 4.1,
        maxArcAngle: Math.PI * 0.72 * tScale,
        maxHeight: 10.5 * tScale,
        depth: tDepth,
        material: textMat,
      });
      curved.position.y = 11;
      textGroup.add(curved);

      addDefaultCupPens(propsGroup, 14, 12);
      return true;
    }

    // -----------------------------------------------------------------------
    // 8. BRICK FIREWALL CUP
    // -----------------------------------------------------------------------
    case 'brick-firewall': {
      const outerR = 39;
      const innerR = 32;
      const H = 104;

      // Dark mortar base & core wall
      const base = new THREE.Mesh(new THREE.CylinderGeometry(outerR + 3, outerR + 4, 24, 36), accentMat);
      base.position.y = 12;
      base.castShadow = true;
      base.receiveShadow = true;
      bodyGroup.add(base);

      const core = makeHollowCylinder(outerR - 1.2, innerR, H - 18, 0.7);
      core.material = accentMat;
      core.position.y = 18;
      bodyGroup.add(core);

      // Staggered instanced 3D curved-placement bricks
      const brickRows = 7;
      const bricksPerRow = 14;
      const brickGeo = new THREE.BoxGeometry(15.5, 9.2, 4.2);
      const bricks = new THREE.InstancedMesh(brickGeo, bodyMat, brickRows * bricksPerRow);
      const dummy = new THREE.Object3D();
      let bi = 0;
      for (let r = 0; r < brickRows; r++) {
        const y = 30 + r * 11.2;
        const offset = (r % 2) * (Math.PI / bricksPerRow);
        for (let c = 0; c < bricksPerRow; c++) {
          const a = (c / bricksPerRow) * Math.PI * 2 + offset;
          dummy.position.set(Math.sin(a) * (outerR - 0.8), y, Math.cos(a) * (outerR - 0.8));
          dummy.rotation.set(0, a, 0);
          dummy.updateMatrix();
          bricks.setMatrixAt(bi++, dummy.matrix);
        }
      }
      bricks.instanceMatrix.needsUpdate = true;
      bricks.computeBoundingSphere();
      bricks.castShadow = true;
      bricks.receiveShadow = true;
      bodyGroup.add(bricks);

      // Front raised firewall shield emblem
      const shieldShape = new THREE.Shape();
      shieldShape.moveTo(0, 22);
      shieldShape.lineTo(18, 16);
      shieldShape.lineTo(18, -2);
      shieldShape.quadraticCurveTo(16, -16, 0, -24);
      shieldShape.quadraticCurveTo(-16, -16, -18, -2);
      shieldShape.lineTo(-18, 16);
      shieldShape.closePath();
      const shieldGeo = new THREE.ExtrudeGeometry(shieldShape, {
        depth: 5,
        bevelEnabled: true,
        bevelThickness: 1.2,
        bevelSize: 1.0,
        bevelSegments: 2,
      });
      const shield = new THREE.Mesh(shieldGeo, accentMat);
      shield.position.set(0, 62, outerR - 0.5);
      shield.castShadow = true;
      bodyGroup.add(shield);

      // Stylized flame emblem inside shield
      const flameShape = new THREE.Shape();
      flameShape.moveTo(0, 14);
      flameShape.quadraticCurveTo(9, 4, 8, -4);
      flameShape.quadraticCurveTo(8, -12, 0, -13);
      flameShape.quadraticCurveTo(-8, -12, -8, -4);
      flameShape.quadraticCurveTo(-9, 3, -3, 7);
      flameShape.quadraticCurveTo(-4, 2, 0, 14);
      const flameGeo = new THREE.ExtrudeGeometry(flameShape, {
        depth: 2.2,
        bevelEnabled: true,
        bevelThickness: 0.6,
        bevelSize: 0.4,
      });
      const flame = new THREE.Mesh(flameGeo, extraMat('#F97316', 0.35, 0.1));
      flame.position.set(0, 61, outerR + 4.5);
      bodyGroup.add(flame);

      // Curved lower plinth custom name
      const curved = buildCurvedTextGroup({
        text: displayName,
        radius: outerR + 3.4,
        maxArcAngle: Math.PI * 0.72 * tScale,
        maxHeight: 11 * tScale,
        depth: tDepth,
        material: textMat,
      });
      curved.position.y = 12;
      textGroup.add(curved);

      addDefaultCupPens(propsGroup, 14, 14);
      return true;
    }

    // -----------------------------------------------------------------------
    // 9. DATABASE CYLINDER STACK
    // -----------------------------------------------------------------------
    case 'database-stack': {
      const outerR = 40;
      const innerR = 32;

      // Solid bottom floor disc
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(outerR, outerR - 1, 8, 44), bodyMat);
      floor.position.y = 4;
      floor.castShadow = true;
      floor.receiveShadow = true;
      bodyGroup.add(floor);

      // 3 stacked drum tiers with recessed dark separator rings
      const tierH = 29;
      for (let t = 0; t < 3; t++) {
        const y0 = 6 + t * (tierH + 6);
        const drum = makeHollowCylinder(outerR, innerR, tierH, 1.8);
        drum.material = bodyMat;
        drum.position.y = y0;
        bodyGroup.add(drum);

        if (t < 2) {
          const groove = makeHollowCylinder(outerR - 4.5, innerR, 8, 0.3);
          groove.material = accentMat;
          groove.position.y = y0 + tierH - 1;
          bodyGroup.add(groove);
        }
      }

      // Subtle SQL / DB label bar on middle tier
      const midTag = buildCurvedTextGroup({
        text: 'SQL',
        radius: outerR,
        maxArcAngle: Math.PI * 0.35,
        maxHeight: 9.5,
        depth: 1.8,
        material: accentMat,
      });
      midTag.position.y = 55;
      bodyGroup.add(midTag);

      // Curved custom name across lower bottom drum tier
      const curved = buildCurvedTextGroup({
        text: displayName,
        radius: outerR,
        maxArcAngle: Math.PI * 0.72 * tScale,
        maxHeight: 11.5 * tScale,
        depth: tDepth,
        material: textMat,
      });
      curved.position.y = 20.5;
      textGroup.add(curved);

      addDefaultCupPens(propsGroup, 10, 14);
      return true;
    }

    // -----------------------------------------------------------------------
    // 10. BINARY DOUBLE HELIX
    // -----------------------------------------------------------------------
    case 'binary-helix': {
      const R = 36;
      const H = 108;

      // Circular base plinth
      const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 4, R + 6, 20, 40), bodyMat);
      base.position.y = 10;
      base.castShadow = true;
      base.receiveShadow = true;
      bodyGroup.add(base);

      // Inner hollow dark pen core cup
      const core = makeHollowCylinder(24, 19, H - 10, 0.7);
      core.material = bodyMat;
      core.position.y = 10;
      bodyGroup.add(core);

      // Twin helical ribbon strands + cross rungs + alternating 0/1 glyphs
      const turns = 1.65;
      const samples = 24;
      const strandA: THREE.Vector3[] = [];
      const strandB: THREE.Vector3[] = [];
      for (let i = 0; i <= samples; i++) {
        const t = i / samples;
        const a = t * turns * Math.PI * 2;
        const y = 24 + t * (H - 30);
        strandA.push(new THREE.Vector3(Math.cos(a) * R, y, Math.sin(a) * R));
        strandB.push(new THREE.Vector3(Math.cos(a + Math.PI) * R, y, Math.sin(a + Math.PI) * R));
      }

      const tubeA = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strandA), 48, 3.2, 10, false), accentMat);
      const tubeB = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(strandB), 48, 3.2, 10, false), bodyMat);
      tubeA.castShadow = true;
      tubeB.castShadow = true;
      bodyGroup.add(tubeA, tubeB);

      for (let i = 2; i < samples; i += 3) {
        bodyGroup.add(makeStrut(strandA[i], strandB[i], 1.5, bodyMat, 8));
        // Extruded '0' or '1' glyph mounted on outer face of strand A
        const digit = i % 6 === 0 ? '1' : '0';
        const g = buildExtrudedTextGroup({
          text: digit,
          maxWidth: 7,
          maxHeight: 9,
          depth: 2.0,
          material: textMat,
          bevel: false,
        });
        g.position.copy(strandA[i]).multiplyScalar(1.06);
        g.position.y = strandA[i].y;
        g.lookAt(strandA[i].x * 2, strandA[i].y, strandA[i].z * 2);
        bodyGroup.add(g);
      }

      // Top rim collar
      const topCollar = new THREE.Mesh(new THREE.TorusGeometry(R, 3.0, 12, 36), bodyMat);
      topCollar.rotation.x = Math.PI / 2;
      topCollar.position.y = H - 3;
      topCollar.castShadow = true;
      bodyGroup.add(topCollar);

      const curved = buildCurvedTextGroup({
        text: displayName,
        radius: R + 4.6,
        maxArcAngle: Math.PI * 0.72 * tScale,
        maxHeight: 10.5 * tScale,
        depth: tDepth,
        material: textMat,
        tiltX: -0.1,
      });
      curved.position.y = 10;
      textGroup.add(curved);

      addDefaultCupPens(propsGroup, 14, 10);
      return true;
    }

    // -----------------------------------------------------------------------
    // 11. HDD PLATTER STACK
    // -----------------------------------------------------------------------
    case 'hdd-platter': {
      const W = 98;
      const D = 122;
      const H = 30;

      // Machined aluminum enclosure chassis
      bodyGroup.add(makeRoundedSlab(W, D, H, 9, bodyMat, 1.4));

      // Recessed platter well ring
      const wellRim = makeHollowCylinder(41, 36, 12, 0.8);
      wellRim.material = accentMat;
      wellRim.position.set(0, H - 3, -12);
      bodyGroup.add(wellRim);

      // Gleaming stacked HDD platters
      const platterMat = extraMat('#D8DEE6', 0.18, 0.92);
      for (let i = 0; i < 3; i++) {
        const plat = new THREE.Mesh(
          new THREE.CylinderGeometry(35.5, 35.5, 2.2, 48),
          platterMat
        );
        plat.position.set(0, H + 1 + i * 3.8, -12);
        plat.castShadow = true;
        plat.receiveShadow = true;
        bodyGroup.add(plat);
      }

      // Tall central spindle hub holding pens
      const spindle = makeHollowCylinder(17, 11.5, 58, 0.9);
      spindle.material = accentMat;
      spindle.position.set(0, H - 2, -12);
      bodyGroup.add(spindle);

      // Corner torx screw bosses
      const screwGeo = new THREE.CylinderGeometry(2.8, 2.8, 2.5, 6);
      for (const sx of [-W / 2 + 10, W / 2 - 10]) {
        for (const sz of [-D / 2 + 10, D / 2 - 10]) {
          const s = new THREE.Mesh(screwGeo, accentMat);
          s.position.set(sx, H + 0.5, sz);
          bodyGroup.add(s);
        }
      }

      // Pivoting read/write actuator arm sweeping over platter
      const pivot = new THREE.Mesh(new THREE.CylinderGeometry(11, 11, 14, 24), accentMat);
      pivot.position.set(27, H + 5, 34);
      pivot.castShadow = true;
      bodyGroup.add(pivot);

      const arm = makeSolidBox(9, 4.5, 56, platterMat, 14, H + 10.5, 11);
      arm.rotation.y = 0.52;
      bodyGroup.add(arm);

      // Small rear magnet housing block
      bodyGroup.add(makeSolidBox(36, 9, 20, darkRecessMat, -22, H + 2.5, 38));

      // Front lower vertical chassis wall nameplate
      makeNameplate(
        {
          text: displayName,
          maxWidth: 68 * tScale,
          maxHeight: 11.5 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: accentMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 14,
          z: D / 2 + 0.2,
        },
        bodyGroup,
        textGroup
      );

      // Pens rising cleanly from spindle hub
      const p1 = makePenProp('#1E2228', '#C0C6CE', 112, 3.6);
      p1.position.set(-4, H + 4, -14);
      p1.rotation.z = 0.1;
      const p2 = makePenProp('#2563EB', '#E5E7EB', 108, 3.6);
      p2.position.set(4, H + 4, -10);
      p2.rotation.z = -0.1;
      propsGroup.add(p1, p2);
      return true;
    }

    // -----------------------------------------------------------------------
    // 12. AI NEURAL BRAIN CUP
    // -----------------------------------------------------------------------
    case 'neural-brain': {
      const R = 36;

      // Beveled base plinth carrying lower-wall name
      const base = new THREE.Mesh(new THREE.CylinderGeometry(R + 4, R + 6, 18, 40), bodyMat);
      base.position.y = 9;
      base.castShadow = true;
      base.receiveShadow = true;
      bodyGroup.add(base);

      // Central hollow dark vessel holding pens
      const core = makeHollowCylinder(25, 20, 82, 0.8);
      core.material = darkRecessMat;
      core.position.y = 14;
      bodyGroup.add(core);

      // Dual-hemisphere sculpted neural node clusters
      const nodePositions: THREE.Vector3[] = [];
      for (const side of [-1, 1]) {
        for (let lat = 0; lat < 4; lat++) {
          const y = 30 + lat * 15;
          const ringR = lat === 0 || lat === 3 ? 21 : 27;
          const count = 6;
          for (let i = 0; i < count; i++) {
            const a = (i / count) * Math.PI * 2 + lat * 0.45;
            const nx = side * 14 + Math.cos(a) * ringR * 0.82;
            const nz = Math.sin(a) * ringR * 1.15;
            const ny = y + Math.sin(a * 2) * 3;
            nodePositions.push(new THREE.Vector3(nx, ny, nz));
          }
        }
      }

      const sphereGeo = new THREE.SphereGeometry(2.9, 12, 10);
      const nodeMesh = new THREE.InstancedMesh(sphereGeo, textMat, nodePositions.length);
      const dummy = new THREE.Object3D();
      nodePositions.forEach((p, idx) => {
        dummy.position.copy(p);
        dummy.updateMatrix();
        nodeMesh.setMatrixAt(idx, dummy.matrix);
      });
      nodeMesh.instanceMatrix.needsUpdate = true;
      nodeMesh.computeBoundingSphere();
      nodeMesh.castShadow = true;
      bodyGroup.add(nodeMesh);

      // Connect nearby neural nodes with thin synaptic struts
      for (let i = 0; i < nodePositions.length; i++) {
        let links = 0;
        for (let j = i + 1; j < nodePositions.length && links < 3; j++) {
          const d = nodePositions[i].distanceTo(nodePositions[j]);
          if (d < 26 && d > 8) {
            bodyGroup.add(makeStrut(nodePositions[i], nodePositions[j], 1.15, accentMat, 6));
            links++;
          }
        }
      }

      const curved = buildCurvedTextGroup({
        text: displayName,
        radius: R + 4.6,
        maxArcAngle: Math.PI * 0.72 * tScale,
        maxHeight: 10.5 * tScale,
        depth: tDepth,
        material: textMat,
        tiltX: -0.1,
      });
      curved.position.y = 9;
      textGroup.add(curved);

      addDefaultCupPens(propsGroup, 16, 11);
      return true;
    }

    // -----------------------------------------------------------------------
    // 13. CLOUD UPLOAD
    // -----------------------------------------------------------------------
    case 'cloud-upload': {
      // Sculpted hollow flat-backed cloud cup
      const cloudShape = new THREE.Shape();
      cloudShape.moveTo(-48, 0);
      cloudShape.lineTo(48, 0);
      cloudShape.absarc(44, 22, 22, -Math.PI / 2, Math.PI * 0.35, false);
      cloudShape.absarc(16, 46, 26, 0.1, Math.PI * 0.85, false);
      cloudShape.absarc(-20, 44, 22, 0.25, Math.PI * 0.95, false);
      cloudShape.absarc(-44, 22, 22, Math.PI * 0.6, Math.PI * 1.5, false);
      cloudShape.closePath();

      // Solid front puffy cloud facade
      const frontGeo = new THREE.ExtrudeGeometry(cloudShape, {
        depth: 16,
        bevelEnabled: true,
        bevelThickness: 6,
        bevelSize: 4,
        bevelSegments: 4,
      });
      frontGeo.translate(0, 4, 16);
      const frontCloud = new THREE.Mesh(frontGeo, bodyMat);
      frontCloud.castShadow = true;
      frontCloud.receiveShadow = true;
      bodyGroup.add(frontCloud);

      // Rear hollow pen trough behind the cloud facade
      const rearTrough = new THREE.Mesh(
        makeHollowExtrude(roundedRectShape(92, 34, 10), roundedRectPath(78, 22, 6), 56, 1.5),
        bodyMat
      );
      rearTrough.position.set(0, 4, -2);
      rearTrough.castShadow = true;
      rearTrough.receiveShadow = true;
      bodyGroup.add(rearTrough);

      // Flat cloud base slab
      bodyGroup.add(makeRoundedSlab(104, 52, 8, 10, bodyMat, 1.0));

      // Bold raised upward upload arrow emblem centered on cloud front
      const arrow = new THREE.Shape();
      arrow.moveTo(-7, -14);
      arrow.lineTo(7, -14);
      arrow.lineTo(7, 2);
      arrow.lineTo(18, 2);
      arrow.lineTo(0, 22);
      arrow.lineTo(-18, 2);
      arrow.lineTo(-7, 2);
      arrow.closePath();
      const arrowGeo = new THREE.ExtrudeGeometry(arrow, {
        depth: 5.5,
        bevelEnabled: true,
        bevelThickness: 1.5,
        bevelSize: 1.2,
        bevelSegments: 2,
      });
      const arrowMesh = new THREE.Mesh(arrowGeo, accentMat);
      arrowMesh.position.set(0, 42, 37);
      arrowMesh.castShadow = true;
      bodyGroup.add(arrowMesh);

      // Lower front lip custom name
      makeNameplate(
        {
          text: displayName,
          maxWidth: 74 * tScale,
          maxHeight: 10.5 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: accentMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 12,
          z: 38.2,
        },
        bodyGroup,
        textGroup
      );

      addDefaultCupPens(propsGroup, 10, 20);
      return true;
    }

    // -----------------------------------------------------------------------
    // 14. WHALE CONTAINER CARGO
    // -----------------------------------------------------------------------
    case 'container-whale': {
      // Sculpted wave base plinth
      const waveBase = makeRoundedSlab(128, 66, 16, 20, extraMat('#93C5FD', 0.65, 0.05), 1.4);
      bodyGroup.add(waveBase);

      // Rounded whale body hull
      const whaleBody = new THREE.Mesh(
        new THREE.CapsuleGeometry(24, 52, 12, 24),
        bodyMat
      );
      whaleBody.rotation.z = Math.PI / 2;
      whaleBody.scale.set(1, 0.92, 1.05);
      whaleBody.position.set(-4, 30, 0);
      whaleBody.castShadow = true;
      whaleBody.receiveShadow = true;
      bodyGroup.add(whaleBody);

      // Sculpted curved tail stem & fluke at +X rear
      const tailCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(34, 30, 0),
        new THREE.Vector3(50, 42, 0),
        new THREE.Vector3(58, 56, 0),
      ]);
      const tailStem = new THREE.Mesh(new THREE.TubeGeometry(tailCurve, 16, 7.5, 10, false), bodyMat);
      tailStem.castShadow = true;
      bodyGroup.add(tailStem);

      for (const side of [-1, 1]) {
        const fluke = makeSolidBox(18, 4.5, 16, bodyMat, 60, 56, side * 9);
        fluke.rotation.set(side * 0.3, side * -0.4, 0.3);
        bodyGroup.add(fluke);
      }

      // Friendly whale eye boss (front-left)
      const eye = new THREE.Mesh(new THREE.SphereGeometry(2.5, 12, 10), darkRecessMat);
      eye.position.set(-34, 32, 22);
      bodyGroup.add(eye);

      // 3 color-coded ribbed shipping containers acting as hollow pen slots
      const contCols = ['#0284C7', '#F97316', '#10B981'];
      contCols.forEach((col, i) => {
        const cm = extraMat(col, 0.55, 0.08);
        const cont = new THREE.Mesh(
          makeHollowExtrude(roundedRectShape(24, 32, 2), roundedRectPath(18, 25, 1.5), 32, 0.8),
          cm
        );
        cont.position.set(-28 + i * 26, 42, 0);
        cont.castShadow = true;
        cont.receiveShadow = true;
        bodyGroup.add(cont);
      });

      // Lower front wave plinth nameplate
      makeNameplate(
        {
          text: displayName,
          maxWidth: 74 * tScale,
          maxHeight: 9.5 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: bodyMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 8,
          z: 33.1,
        },
        bodyGroup,
        textGroup
      );

      const p1 = makePenProp('#1E2228', '#C0C6CE', 108, 3.8);
      p1.position.set(-28, 48, 0);
      const p2 = makePenProp('#DDD5C2', '#3A3E45', 106, 3.8);
      p2.position.set(-2, 48, 0);
      const p3 = makePenProp('#2563EB', '#E5E7EB', 102, 3.8);
      p3.position.set(24, 48, 0);
      propsGroup.add(p1, p2, p3);
      return true;
    }

    // -----------------------------------------------------------------------
    // 15. KUBERNETES SHIP'S HELM
    // -----------------------------------------------------------------------
    case 'k8s-helm': {
      // Base circular pedestal with front nameplate lip
      const base = new THREE.Mesh(new THREE.CylinderGeometry(48, 52, 16, 40), bodyMat);
      base.position.y = 8;
      base.castShadow = true;
      base.receiveShadow = true;
      bodyGroup.add(base);

      // Center hollow pen cup hub
      const hub = makeHollowCylinder(32, 26, 78, 1.0);
      hub.material = bodyMat;
      hub.position.set(0, 12, 8);
      bodyGroup.add(hub);

      // Iconic 7-spoke Kubernetes ship's helm wheel standing cleanly behind the cup
      const helmZ = -20;
      const helmY = 66;
      const wheelR = 44;
      const wheelRing = new THREE.Mesh(
        new THREE.TorusGeometry(wheelR, 6.2, 14, 42),
        accentMat
      );
      wheelRing.position.set(0, helmY, helmZ);
      wheelRing.castShadow = true;
      wheelRing.receiveShadow = true;
      bodyGroup.add(wheelRing);

      for (let i = 0; i < 7; i++) {
        const a = (i / 7) * Math.PI * 2 + Math.PI / 2;
        const spoke = new THREE.Mesh(
          new THREE.CylinderGeometry(3.8, 4.6, wheelR + 18, 12),
          bodyMat
        );
        spoke.position.set(
          Math.cos(a) * ((wheelR + 12) * 0.5),
          helmY + Math.sin(a) * ((wheelR + 12) * 0.5),
          helmZ
        );
        spoke.rotation.z = a - Math.PI / 2;
        spoke.castShadow = true;
        bodyGroup.add(spoke);

        const handleKnob = new THREE.Mesh(new THREE.SphereGeometry(5.2, 12, 10), accentMat);
        handleKnob.position.set(
          Math.cos(a) * (wheelR + 15),
          helmY + Math.sin(a) * (wheelR + 15),
          helmZ
        );
        handleKnob.castShadow = true;
        bodyGroup.add(handleKnob);
      }

      // Small white front helm emblem ring on cup face
      const badge = new THREE.Mesh(new THREE.TorusGeometry(12, 2.0, 10, 24), textMat);
      badge.position.set(0, 56, 40.5);
      bodyGroup.add(badge);

      // Curved custom name around lower base pedestal
      const curved = buildCurvedTextGroup({
        text: displayName,
        radius: 49.4,
        maxArcAngle: Math.PI * 0.68 * tScale,
        maxHeight: 10.0 * tScale,
        depth: tDepth + 0.4,
        material: textMat,
        tiltX: -0.24,
      });
      curved.position.y = 8;
      textGroup.add(curved);

      addDefaultCupPens(propsGroup, 16, 12);
      return true;
    }

    // -----------------------------------------------------------------------
    // 16. CPU PROCESSOR CHIP SOCKET
    // -----------------------------------------------------------------------
    case 'cpu-socket': {
      const W = 94;
      const H = 38;

      // Dark square PCB substrate base
      bodyGroup.add(makeRoundedSlab(W, W, 16, 5, bodyMat, 1.0));

      // Upper heatspreader frame with hollow central pen socket
      const socket = new THREE.Mesh(
        makeHollowExtrude(roundedRectShape(W - 8, W - 8, 4), roundedRectPath(52, 52, 4), H - 10, 1.2),
        bodyMat
      );
      socket.position.y = 10;
      socket.castShadow = true;
      socket.receiveShadow = true;
      bodyGroup.add(socket);

      // Gold perimeter L-pins wrapping all 4 edges (instanced!)
      const pinsPerSide = 11;
      const pinGeo = new THREE.BoxGeometry(3.2, 13, 6.2);
      const pins = new THREE.InstancedMesh(pinGeo, accentMat, pinsPerSide * 4);
      const dummy = new THREE.Object3D();
      let pi = 0;
      for (let side = 0; side < 4; side++) {
        for (let i = 0; i < pinsPerSide; i++) {
          const offset = (i - (pinsPerSide - 1) / 2) * 7.2;
          const dist = W / 2 + 2.4;
          const ang = (side * Math.PI) / 2;
          dummy.position.set(
            Math.sin(ang) * dist + Math.cos(ang) * offset,
            7.5,
            Math.cos(ang) * dist - Math.sin(ang) * offset
          );
          dummy.rotation.set(0, ang, 0);
          dummy.updateMatrix();
          pins.setMatrixAt(pi++, dummy.matrix);
        }
      }
      pins.instanceMatrix.needsUpdate = true;
      pins.computeBoundingSphere();
      pins.castShadow = true;
      bodyGroup.add(pins);

      // Raised "CPU" badge on front chamfer lip
      const cpuMark = buildExtrudedTextGroup({
        text: 'CPU',
        maxWidth: 22,
        maxHeight: 8.5,
        depth: 1.8,
        material: accentMat,
        bevel: false,
      });
      cpuMark.position.set(-28, 39.2, 34);
      cpuMark.rotation.x = -Math.PI / 2;
      bodyGroup.add(cpuMark);

      // Bold lower front wall nameplate elevated above front gold pins
      makeNameplate(
        {
          text: displayName,
          maxWidth: 68 * tScale,
          maxHeight: 11 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: accentMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 25.5,
          z: W / 2 - 3.5,
        },
        bodyGroup,
        textGroup
      );

      addDefaultCupPens(propsGroup, 14, 14);
      return true;
    }

    // -----------------------------------------------------------------------
    // 17. RAM MEMORY STICK HOLDER
    // -----------------------------------------------------------------------
    case 'ram-stick': {
      const W = 122;
      const D = 38;
      const H = 82;

      // Bottom slim golden contact finger strip
      bodyGroup.add(makeRoundedSlab(W - 4, D - 2, 10, 2, extraMat('#D4A843', 0.28, 0.88), 0.6));

      // Main slim green PCB hollow vessel
      const pcb = new THREE.Mesh(
        makeHollowExtrude(roundedRectShape(W, D, 3), roundedRectPath(W - 12, D - 12, 2), H - 8, 0.9),
        bodyMat
      );
      pcb.position.y = 8;
      pcb.castShadow = true;
      pcb.receiveShadow = true;
      bodyGroup.add(pcb);

      // Gold contact notches along the lower edge
      const fingers = new THREE.InstancedMesh(new THREE.BoxGeometry(3.2, 9.5, 1.8), darkRecessMat, 14);
      const dummy = new THREE.Object3D();
      for (let i = 0; i < 14; i++) {
        dummy.position.set((i - 6.5) * 8.0, 4.8, D / 2 - 0.6);
        dummy.updateMatrix();
        fingers.setMatrixAt(i, dummy.matrix);
      }
      fingers.instanceMatrix.needsUpdate = true;
      fingers.computeBoundingSphere();
      bodyGroup.add(fingers);

      // 4 raised black DDR DRAM IC chips on front + 4 on back
      const chipGeo = new THREE.BoxGeometry(17, 26, 3.0);
      const chips = new THREE.InstancedMesh(chipGeo, accentMat, 8);
      let ci = 0;
      for (const side of [-1, 1]) {
        for (let i = 0; i < 4; i++) {
          dummy.position.set(-10 + i * 22, 54, side * (D / 2 + 0.6));
          dummy.updateMatrix();
          chips.setMatrixAt(ci++, dummy.matrix);
        }
      }
      chips.instanceMatrix.needsUpdate = true;
      chips.computeBoundingSphere();
      chips.castShadow = true;
      bodyGroup.add(chips);

      // Internal pen dividers inside top slot
      for (const dx of [-32, 0, 32]) {
        bodyGroup.add(makeSolidBox(2.2, H - 16, D - 12, accentMat, dx, (H - 16) / 2 + 8, 0));
      }

      // Bold "RAM" label on front left
      const ramBadge = buildExtrudedTextGroup({
        text: 'RAM',
        maxWidth: 28,
        maxHeight: 12,
        depth: 1.8,
        material: textMat,
        bevel: false,
      });
      ramBadge.position.set(-41, 56, D / 2 + 0.4);
      bodyGroup.add(ramBadge);

      // Front lower wall nameplate
      makeNameplate(
        {
          text: displayName,
          maxWidth: 84 * tScale,
          maxHeight: 11 * tScale,
          depth: tDepth,
          labelStyle: config.labelStyle,
          textMat,
          frameMat: accentMat,
          backingMat: darkRecessMat,
          x: 0,
          y: 23,
          z: D / 2 + 0.5,
        },
        bodyGroup,
        textGroup
      );

      // Pens lined cleanly along the slim RAM slot
      const p1 = makePenProp('#22262C', '#C0C6CE', 124);
      p1.position.set(-44, 12, 0);
      const p2 = makePenProp('#2563EB', '#E5E7EB', 128);
      p2.position.set(-16, 12, 0);
      const p3 = makePenProp('#DDD5C2', '#3A3E45', 120);
      p3.position.set(16, 12, 0);
      const p4 = makePenProp('#F59E0B', '#3A3E45', 118);
      p4.position.set(44, 12, 0);
      propsGroup.add(p1, p2, p3, p4);
      return true;
    }

    default:
      return false;
  }
}
