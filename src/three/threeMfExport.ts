import * as THREE from 'three';
import { ExportPresetId } from '../types';
import { buildZipArchive, triggerBlobDownload, ZipEntryInput } from './zipUtil';

function escapeXml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function formatCoord(n: number): string {
  const cleaned = Math.abs(n) < 0.0005 ? 0 : n;
  return cleaned.toFixed(3).replace(/\.?0+$/, '');
}

interface ColorBucket {
  hex: string; // #RRGGBB uppercase sRGB
  label: string;
  vertices: number[];
  triangles: number[];
}

const _v0 = new THREE.Vector3();
const _v1 = new THREE.Vector3();
const _v2 = new THREE.Vector3();

function getMaterialHex(
  mesh: THREE.Mesh,
  colorMap?: Record<string, string>
): {
  hex: string;
  isBackSideOnly: boolean;
} {
  const m = Array.isArray(mesh.material) ? mesh.material[0] : mesh.material;
  if (!m) return { hex: '#CCCCCC', isBackSideOnly: false };
  const isBackSideOnly = m.side === THREE.BackSide;
  let hex = '#CCCCCC';
  const orig = mesh.userData?.originalHex as string | undefined;
  const std = m as THREE.MeshStandardMaterial;
  if (std.color && typeof std.color.getHexString === 'function') {
    hex = `#${std.color.getHexString(THREE.SRGBColorSpace).toUpperCase()}`;
  } else if (orig) {
    hex = orig.toUpperCase();
  }
  if (orig && colorMap && colorMap[orig.toUpperCase()]) {
    hex = colorMap[orig.toUpperCase()].toUpperCase();
  } else if (colorMap && colorMap[hex]) {
    hex = colorMap[hex].toUpperCase();
  }
  return { hex, isBackSideOnly };
}

export interface MultiColor3MFOptions {
  preset?: ExportPresetId;
  colorMap?: Record<string, string>;
  thumbnailPng?: Uint8Array | null;
}

export interface MultiColor3MFResult {
  buffer: ArrayBuffer;
  colorCount: number;
  partCount: number;
}

/**
 * Exports one or more labeled Three.js Object3D groups as a slicer-ready
 * multi-color OPC .3MF archive (Z-up, millimeters, flush on Z = 0).
 *
 * Supports target slicer presets (`standard`, `bambu`, `creality`),
 * optional color remapping / 4-color reduction, and embedded PNG preview thumbnails.
 */
export async function buildMultiColor3MF(
  inputs: { label: string; group: THREE.Object3D }[],
  modelName = 'PenForge Model',
  options: MultiColor3MFOptions = {}
): Promise<MultiColor3MFResult> {
  const preset: ExportPresetId = options.preset ?? 'bambu';
  const includeSlicerMeta = preset === 'bambu' || preset === 'creality';
  const hasThumbnail = Boolean(options.thumbnailPng && options.thumbnailPng.byteLength > 0);

  // Convert Y-up (Three.js) to Z-up (3D printing slicers): (x, y, z) -> (x, -z, y)
  const rotZUp = new THREE.Matrix4().makeRotationX(Math.PI / 2);
  const worldMat = new THREE.Matrix4();
  const instMat = new THREE.Matrix4();

  const buckets = new Map<string, ColorBucket>();
  const orderedColors: string[] = [];
  const colorToIndex = new Map<string, number>();

  const getColorIndex = (hex: string) => {
    let idx = colorToIndex.get(hex);
    if (idx === undefined) {
      idx = orderedColors.length;
      orderedColors.push(hex);
      colorToIndex.set(hex, idx);
    }
    return idx;
  };

  let minZ = Infinity;

  const getOrCreateBucket = (label: string, hex: string): ColorBucket => {
    const key = `${label}::${hex}`;
    let b = buckets.get(key);
    if (!b) {
      getColorIndex(hex);
      b = {
        hex,
        label,
        vertices: [],
        triangles: [],
      };
      buckets.set(key, b);
    }
    return b;
  };

  const addVertex = (
    bucket: ColorBucket,
    meshVertexMap: Map<string, number>,
    v: THREE.Vector3
  ): number => {
    const qx = Math.round(v.x * 10000);
    const qy = Math.round(v.y * 10000);
    const qz = Math.round(v.z * 10000);
    const key = `${qx},${qy},${qz}`;
    const existing = meshVertexMap.get(key);
    if (existing !== undefined) return existing;
    const idx = bucket.vertices.length / 3;
    meshVertexMap.set(key, idx);
    bucket.vertices.push(v.x, v.y, v.z);
    if (v.z < minZ) minZ = v.z;
    return idx;
  };

  const _e1 = new THREE.Vector3();
  const _e2 = new THREE.Vector3();
  const _cross = new THREE.Vector3();

  for (const { label, group } of inputs) {
    group.updateMatrixWorld(true);
    group.traverse((obj) => {
      const mesh = obj as THREE.Mesh;
      if (!mesh.isMesh || !mesh.geometry) return;

      const { hex, isBackSideOnly } = getMaterialHex(mesh, options.colorMap);
      // Skip purely visual open BackSide depth-shadow liners so slicers don't get phantom filament slots
      if (isBackSideOnly) return;

      const geo = mesh.geometry;
      const pos = geo.attributes.position;
      if (!pos) return;
      const index = geo.index;
      const triTotal = index ? index.count / 3 : pos.count / 3;
      const bucket = getOrCreateBucket(label, hex);

      const pushMeshWithMatrix = (mat: THREE.Matrix4) => {
        // Deduplicate vertices strictly PER primitive/instance so touching boxes/letters
        // never weld into non-manifold edges (edges shared by >2 triangles).
        const meshVertexMap = new Map<string, number>();
        for (let t = 0; t < triTotal; t++) {
          const i0 = index ? index.getX(t * 3) : t * 3;
          const i1 = index ? index.getX(t * 3 + 1) : t * 3 + 1;
          const i2 = index ? index.getX(t * 3 + 2) : t * 3 + 2;
          _v0.fromBufferAttribute(pos, i0).applyMatrix4(mat);
          _v1.fromBufferAttribute(pos, i1).applyMatrix4(mat);
          _v2.fromBufferAttribute(pos, i2).applyMatrix4(mat);

          if (
            !Number.isFinite(_v0.x) || !Number.isFinite(_v0.y) || !Number.isFinite(_v0.z) ||
            !Number.isFinite(_v1.x) || !Number.isFinite(_v1.y) || !Number.isFinite(_v1.z) ||
            !Number.isFinite(_v2.x) || !Number.isFinite(_v2.y) || !Number.isFinite(_v2.z)
          ) {
            continue;
          }

          // Skip zero-area degenerate triangles that fail strict lib3mf/cloud checks
          _e1.subVectors(_v1, _v0);
          _e2.subVectors(_v2, _v0);
          _cross.crossVectors(_e1, _e2);
          if (_cross.lengthSq() < 1e-10) continue;

          const a = addVertex(bucket, meshVertexMap, _v0);
          const b = addVertex(bucket, meshVertexMap, _v1);
          const c = addVertex(bucket, meshVertexMap, _v2);
          if (a !== b && b !== c && a !== c) {
            bucket.triangles.push(a, b, c);
          }
        }
      };

      if ((mesh as THREE.InstancedMesh).isInstancedMesh) {
        const inst = mesh as THREE.InstancedMesh;
        for (let k = 0; k < inst.count; k++) {
          inst.getMatrixAt(k, instMat);
          worldMat.multiplyMatrices(mesh.matrixWorld, instMat);
          worldMat.premultiply(rotZUp);
          pushMeshWithMatrix(worldMat);
        }
      } else {
        worldMat.multiplyMatrices(rotZUp, mesh.matrixWorld);
        pushMeshWithMatrix(worldMat);
      }
    });
  }

  if (!Number.isFinite(minZ)) minZ = 0;

  const nonEmptyBuckets = Array.from(buckets.values()).filter((b) => b.triangles.length >= 3);

  // Build 3D/3dmodel.model XML (3MF Core v1.2.3 compliant)
  const baseMaterialLines = orderedColors.map(
    (hex, i) => `      <base name="${escapeXml(`Filament ${i + 1} (${hex})`)}" displaycolor="${hex}FF"/>`
  );

  const objectXmlBlocks: string[] = [];
  const componentRefs: string[] = [];

  nonEmptyBuckets.forEach((bucket, idx) => {
    const objectId = idx + 2; // id=1 reserved for basematerials
    const pIndex = colorToIndex.get(bucket.hex) ?? 0;
    const partName = `${bucket.label} (${bucket.hex})`;

    const vLines: string[] = [];
    for (let i = 0; i < bucket.vertices.length; i += 3) {
      const x = bucket.vertices[i];
      const y = bucket.vertices[i + 1];
      const z = bucket.vertices[i + 2] - minZ;
      vLines.push(`          <vertex x="${formatCoord(x)}" y="${formatCoord(y)}" z="${formatCoord(z)}"/>`);
    }

    const tLines: string[] = [];
    for (let i = 0; i < bucket.triangles.length; i += 3) {
      tLines.push(
        `          <triangle v1="${bucket.triangles[i]}" v2="${bucket.triangles[i + 1]}" v3="${bucket.triangles[i + 2]}" pid="1" p1="${pIndex}" p2="${pIndex}" p3="${pIndex}"/>`
      );
    }

    objectXmlBlocks.push(
      [
        `    <object id="${objectId}" name="${escapeXml(partName)}" type="model" pid="1" pindex="${pIndex}">`,
        `      <mesh>`,
        `        <vertices>`,
        vLines.join('\n'),
        `        </vertices>`,
        `        <triangles>`,
        tLines.join('\n'),
        `        </triangles>`,
        `      </mesh>`,
        `    </object>`,
      ].join('\n')
    );

    componentRefs.push(`        <component objectid="${objectId}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>`);
  });

  const assemblyId = nonEmptyBuckets.length + 2;
  const appLabel =
    preset === 'bambu'
      ? 'BambuStudio-01.10.00'
      : preset === 'creality'
        ? 'CrealityPrint-5.1.0'
        : 'PenForge';

  const modelXml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">`,
    `  <metadata name="Title">${escapeXml(modelName)}</metadata>`,
    `  <metadata name="Application">${escapeXml(appLabel)}</metadata>`,
    `  <metadata name="Designer">PenForge</metadata>`,
    `  <resources>`,
    `    <basematerials id="1">`,
    baseMaterialLines.join('\n'),
    `    </basematerials>`,
    objectXmlBlocks.join('\n'),
    `    <object id="${assemblyId}" name="${escapeXml(modelName)}" type="model">`,
    `      <components>`,
    componentRefs.join('\n'),
    `      </components>`,
    `    </object>`,
    `  </resources>`,
    `  <build>`,
    `    <item objectid="${assemblyId}" transform="1 0 0 0 1 0 0 0 1 0 0 0"/>`,
    `  </build>`,
    `</model>`,
  ].join('\n');

  const contentTypeDefaults = [
    `  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`,
    `  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>`,
  ];
  if (hasThumbnail) {
    contentTypeDefaults.push(`  <Default Extension="png" ContentType="image/png"/>`);
  }
  if (includeSlicerMeta) {
    contentTypeDefaults.push(`  <Default Extension="config" ContentType="application/xml"/>`);
  }

  const contentTypesXml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`,
    ...contentTypeDefaults,
    `</Types>`,
  ].join('\n');

  const relEntries = [
    `  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>`,
  ];
  if (hasThumbnail) {
    relEntries.push(
      `  <Relationship Target="/Metadata/plate_1.png" Id="rel1" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/thumbnail"/>`
    );
  }
  const relsXml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`,
    ...relEntries,
    `</Relationships>`,
  ].join('\n');

  const encoder = new TextEncoder();
  const entries: ZipEntryInput[] = [
    { name: '[Content_Types].xml', content: encoder.encode(contentTypesXml) },
    { name: '_rels/.rels', content: encoder.encode(relsXml) },
    { name: '3D/3dmodel.model', content: encoder.encode(modelXml) },
  ];

  if (hasThumbnail && options.thumbnailPng) {
    entries.push({ name: 'Metadata/plate_1.png', content: options.thumbnailPng });
  }

  if (includeSlicerMeta) {
    const partMetaLines = nonEmptyBuckets.map((bucket, idx) => {
      const objectId = idx + 2;
      const extruder = (colorToIndex.get(bucket.hex) ?? 0) + 1;
      const partName = `${bucket.label} (${bucket.hex})`;
      return [
        `    <part id="${objectId}" subtype="normal_part">`,
        `      <metadata key="name" value="${escapeXml(partName)}"/>`,
        `      <metadata key="matrix" value="1 0 0 0 0 1 0 0 0 0 1 0 0 0 0 1"/>`,
        `      <metadata key="extruder" value="${extruder}"/>`,
        `    </part>`,
      ].join('\n');
    });

    const modelSettingsXml = [
      `<?xml version="1.0" encoding="UTF-8"?>`,
      `<config>`,
      `  <object id="${assemblyId}">`,
      `    <metadata key="name" value="${escapeXml(modelName)}"/>`,
      `    <metadata key="extruder" value="1"/>`,
      partMetaLines.join('\n'),
      `  </object>`,
      `  <plate>`,
      `    <metadata key="plater_id" value="1"/>`,
      `    <metadata key="plater_name" value=""/>`,
      `    <metadata key="locked" value="false"/>`,
      ...(hasThumbnail
        ? [`    <metadata key="thumbnail_file" value="Metadata/plate_1.png"/>`]
        : []),
      `    <model_instance>`,
      `      <metadata key="object_id" value="${assemblyId}"/>`,
      `      <metadata key="instance_id" value="0"/>`,
      `      <metadata key="identify_id" value="1"/>`,
      `    </model_instance>`,
      `  </plate>`,
      `</config>`,
    ].join('\n');

    const projectSettingsJson = JSON.stringify(
      {
        filament_colour: orderedColors,
        filament_type: orderedColors.map(() => 'PLA'),
      },
      null,
      2
    );

    entries.push(
      { name: 'Metadata/model_settings.config', content: encoder.encode(modelSettingsXml) },
      { name: 'Metadata/project_settings.config', content: encoder.encode(projectSettingsJson) }
    );
  }

  const buffer = await buildZipArchive(entries);

  return {
    buffer,
    colorCount: orderedColors.length,
    partCount: nonEmptyBuckets.length,
  };
}

export function trigger3MFDownload(buffer: ArrayBuffer, filename: string) {
  triggerBlobDownload(buffer, filename, 'model/3mf');
}
