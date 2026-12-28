import { forwardRef, useEffect, useImperativeHandle, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import {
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

export interface Viewport3DHandle {
  setCameraPreset: (preset: CameraPresetId) => void;
  exportSTL: (mode: 'combined' | 'body' | 'text') => { filename: string; bytes: number } | null;
  export3MF: () => Promise<{ filename: string; bytes: number; colorCount: number; partCount: number } | null>;
}

interface Viewport3DProps {
  config: PenHolderConfig;
  onStatsChange: (stats: PrintStats) => void;
  activePreset: CameraPresetId;
  onPresetUserClear?: () => void;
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
    // Crisp 3/4 isometric hero framing
    pos.set(distance * 0.62, targetY + distance * 0.42, distance * 0.72);
  }
  return { pos, target: new THREE.Vector3(0, targetY, 0) };
}

export const Viewport3D = forwardRef<Viewport3DHandle, Viewport3DProps>(
  function Viewport3D({ config, onStatsChange, onPresetUserClear }, ref) {
    const mountRef = useRef<HTMLDivElement>(null);
    const [contextLost, setContextLost] = useState(false);

    const configRef = useRef(config);
    configRef.current = config;

    const sceneStateRef = useRef<{
      scene: THREE.Scene;
      camera: THREE.PerspectiveCamera;
      renderer: THREE.WebGLRenderer;
      controls: OrbitControls;
      plateMesh: THREE.Mesh;
      plateMat: THREE.MeshStandardMaterial;
      shadowMesh: THREE.Mesh;
      layerBump: THREE.Texture;
      plateTexture: THREE.Texture;
      currentModel: BuiltHolderResult | null;
      modelTargetY: number;
      camGoalPos: THREE.Vector3 | null;
      camGoalTarget: THREE.Vector3 | null;
      requestRender: () => void;
      rebuildModel: (cfg: PenHolderConfig) => void;
      updateTheme: (theme: 'amber' | 'emerald', showGrid: boolean) => void;
    } | null>(null);

    const onStatsChangeRef = useRef(onStatsChange);
    onStatsChangeRef.current = onStatsChange;
    const onPresetUserClearRef = useRef(onPresetUserClear);
    onPresetUserClearRef.current = onPresetUserClear;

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
        const trimmedName = configRef.current.customName.trim();
        const safeName = (trimmedName || 'generic')
          .toLowerCase()
          .replace(/[^a-z0-9_-]+/g, '-');
        const filename = `penforge-${configRef.current.profile}-${safeName}-multicolor.3mf`;
        const meta = HOLDER_PROFILES.find((p) => p.id === configRef.current.profile);
        const groups: { label: string; group: THREE.Object3D }[] = [
          { label: 'Body', group: st.currentModel.bodyGroup },
        ];
        if (trimmedName) {
          groups.push({ label: 'Name', group: st.currentModel.textGroup });
        }
        const result = await buildMultiColor3MF(
          groups,
          `${meta?.name ?? 'PenForge'} - ${trimmedName || 'Generic'}`
        );
        trigger3MFDownload(result.buffer, filename);
        return {
          filename,
          bytes: result.buffer.byteLength,
          colorCount: result.colorCount,
          partCount: result.partCount,
        };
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
      let plateTexture = createBuildPlateTexture(configRef.current.theme, maxAniso);

      // Millimeter build plate sitting flush at y = -0.2 to prevent Z-fighting
      const plateGeo = new THREE.PlaneGeometry(240, 240);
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
      plateMesh.position.y = -0.2;
      plateMesh.receiveShadow = true;
      plateMesh.visible = configRef.current.showGrid;
      scene.add(plateMesh);

      // Subtle infinite studio ground floor slightly beneath build plate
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

      // Soft contact shadow plane directly beneath the pen holder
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

      // Render scheduling (on-demand + software WebGL afterDraw fence)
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
        scene.add(built.root);
        st.currentModel = built;

        // Fit contact shadow & camera target vertically to actual holder height
        built.bodyGroup.updateMatrixWorld(true);
        const box = new THREE.Box3().setFromObject(built.bodyGroup);
        const size = new THREE.Vector3();
        box.getSize(size);
        st.modelTargetY = Math.max(28, size.y * 0.46);
        const footprint = Math.max(size.x, size.z) * 1.65;
        shadowMesh.scale.set(footprint / 160, footprint / 160, 1);

        // Real triangle-based print stats (strictly body + custom name, excluding props)
        const stats = computePrintStats([built.bodyGroup, built.textGroup]);
        onStatsChangeRef.current(stats);

        requestRender();
      };

      const updateTheme = (theme: 'amber' | 'emerald', showGrid: boolean) => {
        const bg = theme === 'amber' ? '#11100E' : '#0D1117';
        scene.background = new THREE.Color(bg);
        if (scene.fog instanceof THREE.FogExp2) {
          scene.fog.color.set(bg);
        }
        floorMat.color.set(bg);
        plateMesh.visible = showGrid;

        const nextTex = createBuildPlateTexture(theme, maxAniso);
        plateMat.map = nextTex;
        plateMat.needsUpdate = true;
        plateTexture.dispose();
        plateTexture = nextTex;
        requestRender();
      };

      sceneStateRef.current = {
        scene,
        camera,
        renderer,
        controls,
        plateMesh,
        plateMat,
        shadowMesh,
        layerBump,
        plateTexture,
        currentModel: null,
        modelTargetY: 52,
        camGoalPos: null,
        camGoalTarget: null,
        requestRender,
        rebuildModel,
        updateTheme,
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

      // WebGL context loss safety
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

      // Resize observer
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
        layerBump.dispose();
        envRT.dispose();
        renderer.dispose();
        sceneStateRef.current = null;
      };
    }, []);

    // Rebuild 3D geometry when model parameters change
    useEffect(() => {
      sceneStateRef.current?.rebuildModel(config);
    }, [
      config.profile,
      config.customName,
      config.labelStyle,
      config.textScale,
      config.textDepth,
      config.scale,
      config.bodyColor,
      config.textColor,
      config.accentColor,
      config.finish,
      config.showProps,
      config.showLayerLines,
    ]);

    // Update theme & grid visibility without rebuilding geometry
    useEffect(() => {
      sceneStateRef.current?.updateTheme(config.theme, config.showGrid);
    }, [config.theme, config.showGrid]);

    // Kick render loop when autoOrbit toggles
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
