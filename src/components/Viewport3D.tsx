import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
  BUILD_PLATES,
  CameraPresetId,
  HOLDER_PROFILES,
  PenHolderConfig,
  PrintStats,
} from '../types';
import {
  createBuildPlateTexture,
  createContactShadowTexture,
  createLayerLineBumpTexture,
} from '../three/textures';
import { buildPenHolderModel, BuiltHolderResult } from '../three/models';
import { buildBinarySTL, computePrintStats, triggerSTLDownload } from '../three/stlExport';
import { buildMultiColor3MF, trigger3MFDownload } from '../three/threeMfExport';
import {
  analyzeMeshHealth,
  applyColorOverridesToModel,
  computeEffectiveColorMap,
  extractColorSlots,
} from '../three/meshAudit';
import { buildZipArchive, triggerBlobDownload, ZipEntryInput } from '../three/zipUtil';

export interface Viewport3DHandle {
  setCameraPreset: (preset: CameraPresetId) => void;
  exportSTL: (mode: 'combined' | 'body' | 'text') => { filename: string; bytes: number } | null;
  export3MF: () => Promise<{ filename: string; bytes: number; colorCount: number; partCount: number } | null>;
  exportPNG: () => Promise<{ filename: string; bytes: number } | null>;
  exportBatchZip: (
    names: string[],
    format: 'stl' | '3mf'
  ) => Promise<{ filename: string; count: number; bytes: number } | null>;
}

interface Viewport3DProps {
  config: PenHolderConfig;
  onStatsChange: (stats: PrintStats) => void;
  activePreset: CameraPresetId;
  onPresetUserClear?: () => void;
  onPartClick?: (sourceHex: string, partLabel: string) => void;
}

function disposeObject3D(obj: THREE.Object3D) {
  obj.traverse((child) => {
    const mesh = child as THREE.Mesh;
    if (mesh.geometry) {
      mesh.geometry.dispose();
    }
  });
}

function getCameraGoal(preset: CameraPresetId, distance: number, targetY: number) {
  const pos = new THREE.Vector3();
  if (preset === 'front') {
    pos.set(0, targetY + distance * 0.08, distance * 0.96);
  } else if (preset === 'top') {
    pos.set(0, distance * 1.15, distance * 0.16);
  } else if (preset === 'side') {
    pos.set(distance * 0.98, targetY + distance * 0.18, 0.01);
  } else {
    pos.set(distance * 0.62, targetY + distance * 0.42, distance * 0.72);
  }
  return { pos, target: new THREE.Vector3(0, targetY, 0) };
}

function createOverhangMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uClipY: { value: 9999.0 },
    },
    vertexShader: `
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        vWorldNormal = normalize(mat3(modelMatrix) * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: `
      uniform float uClipY;
      varying vec3 vWorldNormal;
      varying vec3 vWorldPos;
      void main() {
        if (vWorldPos.y > uClipY) discard;
        vec3 n = normalize(gl_FrontFacing ? vWorldNormal : -vWorldNormal);
        vec3 lightDir = normalize(vec3(0.55, 0.85, 0.6));
        float ndl = 0.42 + 0.58 * max(dot(n, lightDir), 0.0);
        vec3 base = vec3(0.62, 0.67, 0.74);
        if (vWorldPos.y > 0.65 && n.y < -0.7071) {
          base = vec3(0.94, 0.24, 0.22); // Steep >45° overhang (needs support)
        } else if (vWorldPos.y > 0.65 && n.y < -0.52) {
          base = vec3(0.96, 0.62, 0.08); // Borderline 32–45° overhang
        }
        gl_FragColor = vec4(base * ndl, 1.0);
      }
    `,
    side: THREE.DoubleSide,
  });
}

function getBedSizeMm(buildPlateSize: PenHolderConfig['buildPlateSize']): number {
  return BUILD_PLATES.find((b) => b.id === buildPlateSize)?.sizeMm ?? 220;
}

export const Viewport3D = forwardRef<Viewport3DHandle, Viewport3DProps>(
  function Viewport3D({ config, onStatsChange, onPresetUserClear, onPartClick }, ref) {
    const mountRef = useRef<HTMLDivElement>(null);
    const [contextLost, setContextLost] = useState(false);

    const configRef = useRef(config);
    configRef.current = config;

    const latestStatsRef = useRef<PrintStats | null>(null);

    const sceneStateRef = useRef<{
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      renderer: THREE.WebGLRenderer;
      controls: OrbitControls;
      plateMesh: THREE.Mesh;
      plateMat: THREE.MeshStandardMaterial;
      shadowMesh: THREE.Mesh;
      sliceRing: THREE.LineLoop;
      sliceRingMat: THREE.LineBasicMaterial;
      clipPlane: THREE.Plane;
      overhangMat: THREE.ShaderMaterial;
      layerBump: THREE.Texture;
      plateTexture: THREE.Texture;
      currentModel: BuiltHolderResult | null;
      modelHeight: number;
      modelTargetY: number;
      modelFootprint: number;
      fitsBuildPlate: boolean;
      camGoalPos: THREE.Vector3 | null;
      camGoalTarget: THREE.Vector3 | null;
      requestRender: () => void;
      rebuildModel: (cfg: PenHolderConfig) => void;
      applyViewOverlays: (cfg: PenHolderConfig) => void;
      updatePlate: (cfg: PenHolderConfig, fits: boolean) => void;
      captureThumbnailPng: () => Promise<Uint8Array | null>;
    } | null>(null);

    const onStatsChangeRef = useRef(onStatsChange);
    onStatsChangeRef.current = onStatsChange;
    const onPresetUserClearRef = useRef(onPresetUserClear);
    onPresetUserClearRef.current = onPresetUserClear;
    const onPartClickRef = useRef(onPartClick);
    onPartClickRef.current = onPartClick;

    useImperativeHandle(ref, () => ({
      setCameraPreset(preset: CameraPresetId) {
        const st = sceneStateRef.current;
        if (!st) return;
        const meta = HOLDER_PROFILES.find((p) => p.id === configRef.current.profile);
        const dist = (meta?.cameraDistance ?? 240) * Math.max(0.85, configRef.current.scale * 0.96);
        const goal = getCameraGoal(preset, dist, st.modelTargetY);
        st.camGoalPos = goal.pos;
        st.camGoalTarget = goal.target;
        st.requestRender();
      },
      exportSTL(mode: 'combined' | 'body' | 'text') {
        const st = sceneStateRef.current;
        if (!st || !st.currentModel) return null;
        const groups =
          mode === 'combined'
            ? [st.currentModel.bodyGroup, st.currentModel.textGroup]
            : mode === 'body'
              ? [st.currentModel.bodyGroup]
              : [st.currentModel.textGroup];

        const safeName = (configRef.current.customName.trim() || 'generic')
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '-');
        const suffix = mode === 'combined' ? '' : `-${mode}`;
        const filename = `penforge-${configRef.current.profile}-${safeName}${suffix}.stl`;
        const buffer = buildBinarySTL(groups);
        triggerSTLDownload(buffer, filename);
        return { filename, bytes: buffer.byteLength };
      },
      async export3MF() {
        const st = sceneStateRef.current;
        if (!st || !st.currentModel) return null;
        const cfg = configRef.current;
        const trimmedName = cfg.customName.trim();
        const safeName = (trimmedName || 'generic')
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '-');
        const filename = `penforge-${cfg.profile}-${safeName}-multicolor.3mf`;
        const meta = HOLDER_PROFILES.find((p) => p.id === cfg.profile);
        const groups: { label: string; group: THREE.Object3D }[] = [
          { label: 'Body', group: st.currentModel.bodyGroup },
        ];
        if (trimmedName) {
          groups.push({ label: 'Name', group: st.currentModel.textGroup });
        }

        const slots = extractColorSlots(groups);
        const { map: effectiveColorMap } = computeEffectiveColorMap(
          slots,
          cfg.colorOverrides,
          cfg.maxColors4
        );

        const thumbnailPng =
          cfg.embedThumbnail && cfg.exportPreset !== 'standard'
            ? await st.captureThumbnailPng()
            : null;

        const result = await buildMultiColor3MF(
          groups,
          `${meta?.name ?? 'PenForge'} - ${trimmedName || 'Generic'}`,
          {
            preset: cfg.exportPreset,
            colorMap: effectiveColorMap,
            thumbnailPng,
          }
        );
        trigger3MFDownload(result.buffer, filename);
        return {
          filename,
          bytes: result.buffer.byteLength,
          colorCount: result.colorCount,
          partCount: result.partCount,
        };
      },
      async exportPNG() {
        const st = sceneStateRef.current;
        if (!st || !st.currentModel) return null;
        const cfg = configRef.current;
        const prevOverhang = cfg.showOverhangs;
        const prevCutaway = cfg.cutawayPct;
        const prevSliceVis = st.sliceRing.visible;

        if (prevOverhang || prevCutaway < 100) {
          st.applyViewOverlays({ ...cfg, showOverhangs: false, cutawayPct: 100 });
        }
        st.sliceRing.visible = false;
        st.renderer.render(st.scene, st.camera);

        const srcCanvas = st.renderer.domElement;
        const outW = 1280;
        const outH = 960;
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) return null;

        const bg = cfg.theme === 'amber' ? '#11100E' : '#0D1117';
        const accent = cfg.theme === 'amber' ? '#F59E0B' : '#10B981';
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, outW, outH);

        // Aspect-cover draw from live WebGL buffer
        const sRatio = srcCanvas.width / srcCanvas.height;
        const dRatio = outW / outH;
        let dw = outW;
        let dh = outH;
        let dx = 0;
        let dy = 0;
        if (sRatio > dRatio) {
          dw = outH * sRatio;
          dx = (outW - dw) / 2;
        } else {
          dh = outW / sRatio;
          dy = (outH - dh) / 2;
        }
        ctx.drawImage(srcCanvas, dx, dy, dw, dh);

        // Subtle studio footer bar with real millimeter specs
        const barH = 112;
        const grad = ctx.createLinearGradient(0, outH - barH - 40, 0, outH);
        grad.addColorStop(0, 'rgba(0,0,0,0)');
        grad.addColorStop(0.55, cfg.theme === 'amber' ? 'rgba(17,16,14,0.86)' : 'rgba(13,17,23,0.86)');
        grad.addColorStop(1, cfg.theme === 'amber' ? 'rgba(17,16,14,0.96)' : 'rgba(13,17,23,0.96)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, outH - barH - 40, outW, barH + 40);

        const meta = HOLDER_PROFILES.find((p) => p.id === cfg.profile);
        const title = meta?.name ?? 'PenForge Holder';
        const label = cfg.customName.trim() ? cfg.customName.trim().toUpperCase() : 'Generic Edition';

        ctx.fillStyle = accent;
        ctx.font = '600 18px "JetBrains Mono", monospace';
        ctx.fillText('PENFORGE  ·  3D PRINTABLE DESK ORGANIZER', 44, outH - 72);

        ctx.fillStyle = '#FFFFFF';
        ctx.font = '700 36px system-ui, -apple-system, sans-serif';
        ctx.fillText(title, 44, outH - 30);

        const s = latestStatsRef.current;
        if (s) {
          const hrs = Math.floor(s.estimatedMinutes / 60);
          const mins = s.estimatedMinutes % 60;
          const timeStr = hrs > 0 ? `${hrs}h ${mins}m` : `${mins}m`;
          ctx.textAlign = 'right';
          ctx.fillStyle = '#E6EDF3';
          ctx.font = '600 22px "JetBrains Mono", monospace';
          ctx.fillText(`${s.widthMm} × ${s.depthMm} × ${s.heightMm} mm`, outW - 44, outH - 64);
          ctx.fillStyle = '#A8A29E';
          ctx.font = '500 17px "JetBrains Mono", monospace';
          ctx.fillText(`${label}  ·  ${s.weightGrams} g  ·  ${timeStr}`, outW - 44, outH - 32);
        }

        // Restore overlays immediately
        if (prevOverhang || prevCutaway < 100) {
          st.applyViewOverlays(cfg);
        }
        st.sliceRing.visible = prevSliceVis;
        st.requestRender();

        const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, 'image/png'));
        if (!blob) return null;
        const buffer = await blob.arrayBuffer();
        const safeName = (cfg.customName.trim() || 'generic')
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '-');
        const filename = `penforge-${cfg.profile}-${safeName}-card.png`;
        triggerBlobDownload(buffer, filename, 'image/png');
        return { filename, bytes: buffer.byteLength };
      },
      async exportBatchZip(names: string[], format: 'stl' | '3mf') {
        const cfg = configRef.current;
        const cleanNames = names
          .map((n) => n.trim().slice(0, 14))
          .filter((n) => n.length > 0)
          .slice(0, 40);
        if (cleanNames.length === 0) return null;

        const meta = HOLDER_PROFILES.find((p) => p.id === cfg.profile);
        const entries: ZipEntryInput[] = [];

        for (let i = 0; i < cleanNames.length; i++) {
          const itemName = cleanNames[i];
          const safeName = itemName.toLowerCase().replace(/[^a-z0-9_-]+/g, '-') || `item-${i + 1}`;
          const built = buildPenHolderModel(
            { ...cfg, customName: itemName, showProps: false },
            null
          );

          const groups = [
            { label: 'Body', group: built.bodyGroup },
            { label: 'Name', group: built.textGroup },
          ];
          const ownedExtra: THREE.Material[] = [];
          if (Object.keys(cfg.colorOverrides).length > 0 || cfg.maxColors4) {
            applyColorOverridesToModel(groups, cfg.colorOverrides, cfg.maxColors4, ownedExtra);
          }

          if (format === 'stl') {
            const buf = buildBinarySTL([built.bodyGroup, built.textGroup]);
            entries.push({
              name: `${String(i + 1).padStart(2, '0')}-${cfg.profile}-${safeName}.stl`,
              content: new Uint8Array(buf),
            });
          } else {
            const res = await buildMultiColor3MF(
              groups,
              `${meta?.name ?? 'PenForge'} - ${itemName}`,
              { preset: cfg.exportPreset }
            );
            entries.push({
              name: `${String(i + 1).padStart(2, '0')}-${cfg.profile}-${safeName}.3mf`,
              content: new Uint8Array(res.buffer),
            });
          }

          disposeObject3D(built.root);
          built.materials.forEach((m) => m.dispose());
          ownedExtra.forEach((m) => m.dispose());
        }

        const zipBuffer = await buildZipArchive(entries);
        const filename = `penforge-batch-${cfg.profile}-${cleanNames.length}-${format}.zip`;
        triggerBlobDownload(zipBuffer, filename, 'application/zip');
        return { filename, count: cleanNames.length, bytes: zipBuffer.byteLength };
      },
    }));

    // Initialize WebGL scene once
    useEffect(() => {
      const container = mountRef.current;
      if (!container) return;

      const isSoftwareGl = (() => {
        const probe = document.createElement('canvas');
        const gl = probe.getContext('webgl2');
        if (!gl) return true;
        const ext = gl.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
        const gpu = String(gl.getParameter(param));
        gl.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      })();

      const renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: 'high-performance',
      });
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.08;
      renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
      renderer.shadowMap.enabled = !isSoftwareGl;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.localClippingEnabled = true;

      const width = container.clientWidth || 800;
      const height = container.clientHeight || 600;
      renderer.setSize(width, height);
      container.innerHTML = '';
      container.appendChild(renderer.domElement);

      const scene = new THREE.Scene();
      const initialBg = configRef.current.theme === 'amber' ? '#11100E' : '#0D1117';
      scene.background = new THREE.Color(initialBg);
      scene.fog = new THREE.FogExp2(initialBg, 0.00145);

      const pmrem = new THREE.PMREMGenerator(renderer);
      const envRT = pmrem.fromScene(new RoomEnvironment(), 0.04);
      scene.environment = envRT.texture;
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(36, width / height, 1, 2000);
      const controls = new OrbitControls(camera, renderer.domElement);
      controls.enableDamping = !isSoftwareGl;
      controls.dampingFactor = 0.08;
      controls.maxPolarAngle = Math.PI * 0.495;
      controls.minDistance = 85;
      controls.maxDistance = 560;
      controls.target.set(0, 52, 0);

      // 3-point warm/cool studio lighting rig
      const hemi = new THREE.HemisphereLight('#C7D7EE', '#26211A', 0.85);
      hemi.position.set(0, 260, 0);
      scene.add(hemi);

      const keyLight = new THREE.DirectionalLight('#FFF3E0', 1.85);
      keyLight.position.set(160, 260, 190);
      keyLight.castShadow = !isSoftwareGl;
      keyLight.shadow.mapSize.set(1024, 1024);
      keyLight.shadow.camera.near = 40;
      keyLight.shadow.camera.far = 650;
      const sd = 130;
      keyLight.shadow.camera.left = -sd;
      keyLight.shadow.camera.right = sd;
      keyLight.shadow.camera.top = sd;
      keyLight.shadow.camera.bottom = -sd;
      keyLight.shadow.bias = -0.0005;
      keyLight.shadow.normalBias = 0.03;
      scene.add(keyLight);

      const rimLight = new THREE.DirectionalLight('#9AC2F5', 0.85);
      rimLight.position.set(-180, 140, -180);
      scene.add(rimLight);

      const fillLight = new THREE.DirectionalLight('#FFE4C4', 0.38);
      fillLight.position.set(-140, 60, 140);
      scene.add(fillLight);

      const maxAniso = renderer.capabilities.getMaxAnisotropy();
      const layerBump = createLayerLineBumpTexture(maxAniso);
      const initBedMm = getBedSizeMm(configRef.current.buildPlateSize);
      let plateTexture = createBuildPlateTexture(configRef.current.theme, maxAniso, initBedMm, false);

      const plateGeo = new THREE.PlaneGeometry(1, 1);
      const plateMat = new THREE.MeshStandardMaterial({
        map: plateTexture,
        roughness: 0.92,
        metalness: 0.04,
        polygonOffset: true,
        polygonOffsetFactor: -1,
        polygonOffsetUnits: -1,
      });
      const plateMesh = new THREE.Mesh(plateGeo, plateMat);
      plateMesh.rotation.x = -Math.PI / 2;
      plateMesh.scale.set(initBedMm, initBedMm, 1);
      plateMesh.position.y = -0.2;
      plateMesh.receiveShadow = true;
      plateMesh.visible = configRef.current.showGrid;
      scene.add(plateMesh);

      const floorGeo = new THREE.PlaneGeometry(1800, 1800);
      const floorMat = new THREE.MeshStandardMaterial({
        color: initialBg,
        roughness: 0.96,
        metalness: 0.02,
      });
      const floorMesh = new THREE.Mesh(floorGeo, floorMat);
      floorMesh.rotation.x = -Math.PI / 2;
      floorMesh.position.y = -0.6;
      floorMesh.receiveShadow = true;
      scene.add(floorMesh);

      const shadowTex = createContactShadowTexture();
      const shadowMat = new THREE.MeshBasicMaterial({
        map: shadowTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.65,
      });
      const shadowMesh = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), shadowMat);
      shadowMesh.rotation.x = -Math.PI / 2;
      shadowMesh.position.y = 0.05;
      scene.add(shadowMesh);

      // Subtle CAD square frame showing active horizontal cross-section slice plane
      const ringGeo = new THREE.BufferGeometry().setFromPoints([
        new THREE.Vector3(-1, 0, -1),
        new THREE.Vector3(1, 0, -1),
        new THREE.Vector3(1, 0, 1),
        new THREE.Vector3(-1, 0, 1),
      ]);
      const sliceRingMat = new THREE.LineBasicMaterial({
        color: configRef.current.theme === 'amber' ? '#F59E0B' : '#10B981',
        transparent: true,
        opacity: 0.85,
      });
      const sliceRing = new THREE.LineLoop(ringGeo, sliceRingMat);
      sliceRing.visible = false;
      scene.add(sliceRing);

      const clipPlane = new THREE.Plane(new THREE.Vector3(0, -1, 0), 9999);
      const overhangMat = createOverhangMaterial();

      let frameId = 0;
      let disposed = false;
      let renderBusy = false;
      let renderDirty = false;
      let lastTime = performance.now();

      function afterDraw(cb: () => void) {
        const gl = renderer.getContext() as WebGL2RenderingContext;
        if (!gl || typeof gl.fenceSync !== 'function') {
          frameId = window.setTimeout(cb, 80);
          return;
        }
        const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
        gl.flush();
        const poll = () => {
          if (disposed) {
            if (sync) gl.deleteSync(sync);
            return;
          }
          const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
          if (state === gl.UNSIGNALED) {
            frameId = window.setTimeout(poll, 5);
          } else {
            if (sync) gl.deleteSync(sync);
            frameId = window.setTimeout(cb, 80);
          }
        };
        frameId = window.setTimeout(poll, 5);
      }

      const requestRender = () => {
        if (disposed) return;
        if (renderBusy) {
          renderDirty = true;
          return;
        }
        renderBusy = true;
        frameId = requestAnimationFrame((now) => {
          if (disposed) return;
          renderDirty = false;
          const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
          lastTime = now;

          const st = sceneStateRef.current;
          let keepGoing = false;

          if (st?.camGoalPos && st.camGoalTarget) {
            camera.position.x = THREE.MathUtils.damp(camera.position.x, st.camGoalPos.x, 7, dt);
            camera.position.y = THREE.MathUtils.damp(camera.position.y, st.camGoalPos.y, 7, dt);
            camera.position.z = THREE.MathUtils.damp(camera.position.z, st.camGoalPos.z, 7, dt);
            controls.target.x = THREE.MathUtils.damp(controls.target.x, st.camGoalTarget.x, 7, dt);
            controls.target.y = THREE.MathUtils.damp(controls.target.y, st.camGoalTarget.y, 7, dt);
            controls.target.z = THREE.MathUtils.damp(controls.target.z, st.camGoalTarget.z, 7, dt);

            const posDist = camera.position.distanceTo(st.camGoalPos);
            const tgtDist = controls.target.distanceTo(st.camGoalTarget);
            if (posDist < 0.6 && tgtDist < 0.4) {
              camera.position.copy(st.camGoalPos);
              controls.target.copy(st.camGoalTarget);
              st.camGoalPos = null;
              st.camGoalTarget = null;
            } else {
              keepGoing = true;
            }
          }

          if (configRef.current.autoOrbit && !isSoftwareGl && !st?.camGoalPos) {
            controls.autoRotate = true;
            controls.autoRotateSpeed = 1.6;
            keepGoing = true;
          } else {
            controls.autoRotate = false;
          }

          const changed = controls.update();
          if (changed && !isSoftwareGl) keepGoing = true;

          renderer.render(scene, camera);

          const done = () => {
            renderBusy = false;
            if (!disposed && (renderDirty || keepGoing)) {
              requestRender();
            }
          };
          if (isSoftwareGl) afterDraw(done);
          else done();
        });
      };

      controls.addEventListener('start', () => {
        const st = sceneStateRef.current;
        if (st) {
          st.camGoalPos = null;
          st.camGoalTarget = null;
        }
        onPresetUserClearRef.current?.();
      });

      controls.addEventListener('change', requestRender);

      // Click-to-recolor raycaster (ignores drags > 5px)
      const raycaster = new THREE.Raycaster();
      const pointer = new THREE.Vector2();
      let downX = 0;
      let downY = 0;

      const handlePointerDown = (e: PointerEvent) => {
        downX = e.clientX;
        downY = e.clientY;
      };

      const handlePointerUp = (e: PointerEvent) => {
        const dist = Math.hypot(e.clientX - downX, e.clientY - downY);
        if (dist > 5) return;
        const st = sceneStateRef.current;
        if (!st || !st.currentModel || !onPartClickRef.current) return;

        const rect = renderer.domElement.getBoundingClientRect();
        pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
        pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
        raycaster.setFromCamera(pointer, camera);

        const textHits = raycaster.intersectObject(st.currentModel.textGroup, true);
        const bodyHits = raycaster.intersectObject(st.currentModel.bodyGroup, true);
        const hit =
          textHits.length && (!bodyHits.length || textHits[0].distance <= bodyHits[0].distance)
            ? { hit: textHits[0], label: 'Name' }
            : bodyHits.length
              ? { hit: bodyHits[0], label: 'Body' }
              : null;

        if (!hit) return;
        const mesh = hit.hit.object as THREE.Mesh;
        const mat = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
        if (mat && mat.side === THREE.BackSide) return;
        const origHex = mesh.userData?.originalHex as string | undefined;
        if (origHex) {
          onPartClickRef.current(origHex, hit.label);
        }
      };

      renderer.domElement.addEventListener('pointerdown', handlePointerDown);
      renderer.domElement.addEventListener('pointerup', handlePointerUp);

      const applyViewOverlays = (cfg: PenHolderConfig) => {
        const st = sceneStateRef.current;
        if (!st || !st.currentModel) return;

        const isSlicing = cfg.cutawayPct < 100;
        const sliceY = isSlicing
          ? Math.max(4, st.modelHeight * (cfg.cutawayPct / 100))
          : 9999;

        clipPlane.constant = sliceY;
        overhangMat.uniforms.uClipY.value = sliceY;
        sliceRingMat.color.set(cfg.theme === 'amber' ? '#F59E0B' : '#10B981');
        sliceRing.visible = isSlicing;
        if (isSlicing) {
          const halfSpan = Math.max(36, st.modelFootprint * 0.62);
          sliceRing.scale.set(halfSpan, 1, halfSpan);
          sliceRing.position.y = sliceY;
        }

        // Hide desk props during cutaway slice so floating pens don't distract
        st.currentModel.propsGroup.visible = cfg.showProps && !isSlicing;

        const applyToGroup = (group: THREE.Object3D) => {
          group.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (!mesh.isMesh) return;
            const regularMat =
              (mesh.userData.effectiveMaterial as THREE.Material | undefined) ??
              (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material);
            if (!regularMat) return;
            if (!mesh.userData.effectiveMaterial && regularMat !== overhangMat) {
              mesh.userData.effectiveMaterial = regularMat;
            }
            if (cfg.showOverhangs && regularMat.side !== THREE.BackSide) {
              mesh.material = overhangMat;
            } else {
              const restored = (mesh.userData.effectiveMaterial as THREE.Material) ?? regularMat;
              if (restored !== overhangMat) {
                restored.clippingPlanes = isSlicing ? [clipPlane] : [];
                restored.side =
                  isSlicing && restored.side !== THREE.BackSide
                    ? THREE.DoubleSide
                    : (mesh.userData.baseMaterial as THREE.Material | undefined)?.side ??
                      THREE.FrontSide;
                restored.needsUpdate = true;
                mesh.material = restored;
              }
            }
          });
        };

        applyToGroup(st.currentModel.bodyGroup);
        applyToGroup(st.currentModel.textGroup);
        requestRender();
      };

      const updatePlate = (cfg: PenHolderConfig, fits: boolean) => {
        const bg = cfg.theme === 'amber' ? '#11100E' : '#0D1117';
        scene.background = new THREE.Color(bg);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.set(bg);
        }
        floorMat.color.set(bg);
        plateMesh.visible = cfg.showGrid;
        const bedMm = getBedSizeMm(cfg.buildPlateSize);
        plateMesh.scale.set(bedMm, bedMm, 1);

        const nextTex = createBuildPlateTexture(cfg.theme, maxAniso, bedMm, !fits);
        plateMat.map = nextTex;
        plateMat.needsUpdate = true;
        plateTexture.dispose();
        plateTexture = nextTex;
        requestRender();
      };

      const rebuildModel = (cfg: PenHolderConfig) => {
        const st = sceneStateRef.current;
        if (!st) return;

        if (st.currentModel) {
          scene.remove(st.currentModel.root);
          disposeObject3D(st.currentModel.root);
          st.currentModel.materials.forEach((m) => m.dispose());
          st.currentModel = null;
        }

        const built = buildPenHolderModel(cfg, layerBump);
        // Apply live part color overrides + optional 4-color reduction before storing effective materials
        const labeledGroups: { label: string; group: THREE.Object3D }[] = [
          { label: 'Body', group: built.bodyGroup },
        ];
        if (cfg.customName.trim()) {
          labeledGroups.push({ label: 'Name', group: built.textGroup });
        }

        const { slots, uniqueExportColors, mergedFrom } = applyColorOverridesToModel(
          labeledGroups,
          cfg.colorOverrides,
          cfg.maxColors4,
          built.materials
        );

        // Save effective material reference on each mesh for instant overhang toggle restore
        const stampEffective = (group: THREE.Object3D) => {
          group.traverse((obj) => {
            const mesh = obj as THREE.Mesh;
            if (!mesh.isMesh) return;
            mesh.userData.effectiveMaterial = Array.isArray(mesh.material)
              ? mesh.material[0]
              : mesh.material;
          });
        };
        stampEffective(built.bodyGroup);
        stampEffective(built.textGroup);

        scene.add(built.root);
        st.currentModel = built;

        // Fit contact shadow & camera target vertically to actual holder height
        built.bodyGroup.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(built.bodyGroup);
        const size = new THREE.Vector3();
        box.getSize(size);
        st.modelHeight = Math.max(20, size.y);
        st.modelFootprint = Math.max(size.x, size.z);
        st.modelTargetY = Math.max(28, size.y * 0.46);
        const shadowSpan = st.modelFootprint * 1.65;
        shadowMesh.scale.set(shadowSpan / 160, shadowSpan / 160, 1);

        const bedMm = getBedSizeMm(cfg.buildPlateSize);
        const printGroups = [built.bodyGroup, built.textGroup];
        const stats = computePrintStats(printGroups, {
          infillPct: cfg.infillPct,
          layerHeightMm: cfg.layerHeightMm,
          filamentPricePerKg: cfg.filamentPricePerKg,
          buildPlateMm: bedMm,
        });
        const meshHealth = analyzeMeshHealth(printGroups);
        const fullStats: PrintStats = {
          ...stats,
          meshHealth,
          colorSlots: slots,
          uniqueExportColors,
          mergedFromColors: mergedFrom,
        };
        latestStatsRef.current = fullStats;
        st.fitsBuildPlate = stats.fitsBuildPlate;
        onStatsChangeRef.current(fullStats);

        updatePlate(cfg, stats.fitsBuildPlate);
        applyViewOverlays(cfg);
      };

      const captureThumbnailPng = async (): Promise<Uint8Array | null> => {
        const st = sceneStateRef.current;
        if (!st || !st.currentModel) return null;
        const cfg = configRef.current;
        const prevSliceVis = st.sliceRing.visible;
        const prevGridVis = st.plateMesh.visible;
        const prevOverhang = cfg.showOverhangs;
        const prevCutaway = cfg.cutawayPct;

        if (prevOverhang || prevCutaway < 100) {
          applyViewOverlays({ ...cfg, showOverhangs: false, cutawayPct: 100 });
        }
        st.sliceRing.visible = false;
        st.plateMesh.visible = true;
        renderer.render(scene, camera);

        const size = 256;
        const thumb = document.createElement('canvas');
        thumb.width = size;
        thumb.height = size;
        const ctx = thumb.getContext('2d');
        if (!ctx) return null;
        const src = renderer.domElement;
        const minSide = Math.min(src.width, src.height);
        const sx = (src.width - minSide) / 2;
        const sy = (src.height - minSide) / 2;
        ctx.drawImage(src, sx, sy, minSide, minSide, 0, 0, size, size);

        st.sliceRing.visible = prevSliceVis;
        st.plateMesh.visible = prevGridVis;
        if (prevOverhang || prevCutaway < 100) {
          applyViewOverlays(cfg);
        }
        requestRender();

        const blob = await new Promise<Blob | null>((resolve) => thumb.toBlob(resolve, 'image/png'));
        if (!blob) return null;
        return new Uint8Array(await blob.arrayBuffer());
      };

      sceneStateRef.current = {
        scene,
        camera,
        renderer,
        controls,
        plateMesh,
        plateMat,
        shadowMesh,
        sliceRing,
        sliceRingMat,
        clipPlane,
        overhangMat,
        layerBump,
        plateTexture,
        currentModel: null,
        modelHeight: 112,
        modelTargetY: 52,
        modelFootprint: 80,
        fitsBuildPlate: true,
        camGoalPos: null,
        camGoalTarget: null,
        requestRender,
        rebuildModel,
        applyViewOverlays,
        updatePlate,
        captureThumbnailPng,
      };

      // Build initial model & snap initial 3/4 hero camera cleanly
      rebuildModel(configRef.current);
      const initMeta = HOLDER_PROFILES.find((p) => p.id === configRef.current.profile);
      const initGoal = getCameraGoal(
        'iso',
        initMeta?.cameraDistance ?? 240,
        sceneStateRef.current.modelTargetY
      );
      camera.position.copy(initGoal.pos);
      controls.target.copy(initGoal.target);
      controls.update();

      if (!isSoftwareGl) {
        renderer.compile(scene, camera);
      }
      requestRender();

      const handleLost = (e: Event) => {
        e.preventDefault();
        setContextLost(true);
      };
      const handleRestored = () => {
        setContextLost(false);
        requestRender();
      };
      renderer.domElement.addEventListener('webglcontextlost', handleLost);
      renderer.domElement.addEventListener('webglcontextrestored', handleRestored);

      const resizeObserver = new ResizeObserver(() => {
        if (!container || disposed) return;
        const w = container.clientWidth;
        const h = container.clientHeight;
        if (w <= 0 || h <= 0) return;
        camera.aspect = w / h;
        camera.updateProjectionMatrix();
        renderer.setSize(w, h);
        requestRender();
      });
      resizeObserver.observe(container);

      return () => {
        disposed = true;
        cancelAnimationFrame(frameId);
        clearTimeout(frameId);
        resizeObserver.disconnect();
        renderer.domElement.removeEventListener('pointerdown', handlePointerDown);
        renderer.domElement.removeEventListener('pointerup', handlePointerUp);
        renderer.domElement.removeEventListener('webglcontextlost', handleLost);
        renderer.domElement.removeEventListener('webglcontextrestored', handleRestored);
        controls.dispose();
        if (sceneStateRef.current?.currentModel) {
          disposeObject3D(sceneStateRef.current.currentModel.root);
          sceneStateRef.current.currentModel.materials.forEach((m) => m.dispose());
        }
        plateGeo.dispose();
        plateMat.dispose();
        plateTexture.dispose();
        floorGeo.dispose();
        floorMat.dispose();
        shadowMesh.geometry.dispose();
        shadowMat.dispose();
        shadowTex.dispose();
        ringGeo.dispose();
        sliceRingMat.dispose();
        overhangMat.dispose();
        layerBump.dispose();
        envRT.dispose();
        renderer.dispose();
        sceneStateRef.current = null;
      };
    }, []);

    // Rebuild 3D geometry when model parameters or filament overrides change
    useEffect(() => {
      sceneStateRef.current?.rebuildModel(config);
    }, [
      config.profile,
      config.customName,
      config.labelStyle,
      config.fontStyle,
      config.textScale,
      config.textDepth,
      config.scale,
      config.bodyColor,
      config.textColor,
      config.accentColor,
      config.colorOverrides,
      config.maxColors4,
      config.finish,
      config.showProps,
      config.showLayerLines,
      config.infillPct,
      config.layerHeightMm,
      config.filamentPricePerKg,
      config.buildPlateSize,
    ]);

    // Fast overlay update for overhang heatmap & cutaway slice slider (no geometry rebuild!)
    useEffect(() => {
      sceneStateRef.current?.applyViewOverlays(config);
    }, [config.showOverhangs, config.cutawayPct, config.showProps, config.theme]);

    // Update theme & grid visibility without rebuilding geometry
    useEffect(() => {
      const st = sceneStateRef.current;
      if (!st) return;
      st.updatePlate(config, st.fitsBuildPlate);
    }, [config.theme, config.showGrid]);

    useEffect(() => {
      sceneStateRef.current?.requestRender();
    }, [config.autoOrbit]);

    return (
      <div className="relative h-full w-full overflow-hidden">
        <div ref={mountRef} className="h-full w-full cursor-grab active:cursor-grabbing" />
        {contextLost && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#11100E] px-6 text-center">
            <p className="font-mono text-sm text-white">WebGL context interrupted</p>
            <p className="mt-2 max-w-sm text-xs text-[#8B949E]">
              Your browser temporarily paused 3D rendering. Refresh or reopen the view to restore the viewport.
            </p>
          </div>
        )}
      </div>
    );
  }
);
