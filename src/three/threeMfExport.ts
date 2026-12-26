import * as THREE from 'three';

/**
 * Computes standard IEEE 802.3 CRC-32 for ZIP archive entries.
 */
const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let i = 0; i < 256; i++) {
    let c = i;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[i] = c >>> 0;
  }
  return table;
})();

function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc = CRC_TABLE[(crc ^ data[i]) & 0xff] ^ (crc >>> 8);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

async function deflateRawIfSupported(
  raw: Uint8Array
): Promise<{ data: Uint8Array; method: 0 | 8 }> {
  if (typeof CompressionStream === 'undefined' || raw.length < 128) {
    return { data: raw, method: 0 };
  }
  try {
    const cs = new CompressionStream('deflate-raw');
    const writer = cs.writable.getWriter();
    const reader = cs.readable.getReader();

    const copy = new Uint8Array(raw.byteLength);
    copy.set(raw);
    const writePromise = writer.write(copy).then(() => writer.close());

    const chunks: Uint8Array[] = [];
    let total = 0;
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      chunks.push(value);
      total += value.byteLength;
    }
    await writePromise;

    const compressed = new Uint8Array(total);
    let offset = 0;
    for (const c of chunks) {
      compressed.set(c, offset);
      offset += c.byteLength;
    }
    return compressed.byteLength < raw.byteLength
      ? { data: compressed, method: 8 }
      : { data: raw, method: 0 };
  } catch {
    return { data: raw, method: 0 };
  }
}

interface ZipEntryInput {
  name: string;
  content: Uint8Array;
}

/**
 * Pure client-side ZIP builder compatible with OPC / 3MF parsers
 * (Bambu Studio, OrcaSlicer, PrusaSlicer, Cura, Windows 3D Viewer).
 */
async function buildZipArchive(entries: ZipEntryInput[]): Promise<ArrayBuffer> {
  const encoder = new TextEncoder();
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let localOffset = 0;

  for (const entry of entries) {
    const nameBytes = encoder.encode(entry.name);
    const crc = crc32(entry.content);
    const { data, method } = await deflateRawIfSupported(entry.content);

    // Local File Header (30 bytes + name)
    const lfh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lfh.buffer);
    lv.setUint32(0, 0x04034b50, true); // signature
    lv.setUint16(4, 20, true); // version needed
    lv.setUint16(6, 0, true); // flags
    lv.setUint16(8, method, true); // compression (0=store, 8=deflate)
    lv.setUint16(10, 0, true); // mod time
    lv.setUint16(12, 0x5421, true); // mod date
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.byteLength, true);
    lv.setUint32(22, entry.content.byteLength, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true); // extra len
    lfh.set(nameBytes, 30);

    localParts.push(lfh, data);

    // Central Directory Header (46 bytes + name)
    const cdh = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(cdh.buffer);
    cv.setUint32(0, 0x02014b50, true); // signature
    cv.setUint16(4, 20, true); // version made by
    cv.setUint16(6, 20, true); // version needed
    cv.setUint16(8, 0, true); // flags
    cv.setUint16(10, method, true);
    cv.setUint16(12, 0, true); // mod time
    cv.setUint16(14, 0x5421, true); // mod date
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.byteLength, true);
    cv.setUint32(24, entry.content.byteLength, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true); // extra len
    cv.setUint16(32, 0, true); // comment len
    cv.setUint16(34, 0, true); // disk start
    cv.setUint16(36, 0, true); // internal attr
    cv.setUint32(38, 0, true); // external attr
    cv.setUint32(42, localOffset, true);
    cdh.set(nameBytes, 46);

    centralParts.push(cdh);
    localOffset += lfh.byteLength + data.byteLength;
  }

  const centralSize = centralParts.reduce((s, p) => s + p.byteLength, 0);
  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, localOffset, true);
  ev.setUint16(20, 0, true);

  const totalSize = localOffset + centralSize + eocd.byteLength;
  const out = new Uint8Array(totalSize);
  let pos = 0;
  for (const p of localParts) {
    out.set(p, pos);
    pos += p.byteLength;
  }
  for (const p of centralParts) {
    out.set(p, pos);
    pos += p.byteLength;
  }
  out.set(eocd, pos);
  return out.buffer;
}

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

function getMaterialHex(mat: THREE.Material | THREE.Material[] | undefined): {
  hex: string;
  isBackSideOnly: boolean;
} {
  const m = Array.isArray(mat) ? mat[0] : mat;
  if (!m) return { hex: '#CCCCCC', isBackSideOnly: false };
  const isBackSideOnly = m.side === THREE.BackSide;
  const std = m as THREE.MeshStandardMaterial;
  if (std.color && typeof std.color.getHexString === 'function') {
    return {
      hex: `#${std.color.getHexString(THREE.SRGBColorSpace).toUpperCase()}`,
      isBackSideOnly,
    };
  }
  return { hex: '#CCCCCC', isBackSideOnly };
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
 * Groups geometry by semantic part + exact sRGB color so Bambu Studio,
 * OrcaSlicer, PrusaSlicer, and Cura automatically load every color as a
 * locked sub-object in one assembly with `<basematerials>` display colors.
 */
export async function buildMultiColor3MF(
  inputs: { label: string; group: THREE.Object3D }[],
  modelName = 'PenForge Model'
): Promise<MultiColor3MFResult> {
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

      const { hex, isBackSideOnly } = getMaterialHex(mesh.material);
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
  const modelXml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<model unit="millimeter" xml:lang="en-US" xmlns="http://schemas.microsoft.com/3dmanufacturing/core/2015/02">`,
    `  <metadata name="Title">${escapeXml(modelName)}</metadata>`,
    `  <metadata name="Application">PenForge</metadata>`,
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

  const contentTypesXml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">`,
    `  <Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>`,
    `  <Default Extension="model" ContentType="application/vnd.ms-package.3dmanufacturing-3dmodel+xml"/>`,
    `</Types>`,
  ].join('\n');

  const relsXml = [
    `<?xml version="1.0" encoding="UTF-8"?>`,
    `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">`,
    `  <Relationship Target="/3D/3dmodel.model" Id="rel0" Type="http://schemas.microsoft.com/3dmanufacturing/2013/01/3dmodel"/>`,
    `</Relationships>`,
  ].join('\n');

  // Bambu Studio / OrcaSlicer / Creality Print multi-color filament mapping metadata
  const partMetaLines = nonEmptyBuckets.map((bucket, idx) => {
    const objectId = idx + 2;
    const extruder = (colorToIndex.get(bucket.hex) ?? 0) + 1; // 1-indexed filament slot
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

  const encoder = new TextEncoder();
  const buffer = await buildZipArchive([
    { name: '[Content_Types].xml', content: encoder.encode(contentTypesXml) },
    { name: '_rels/.rels', content: encoder.encode(relsXml) },
    { name: '3D/3dmodel.model', content: encoder.encode(modelXml) },
    { name: 'Metadata/model_settings.config', content: encoder.encode(modelSettingsXml) },
    { name: 'Metadata/project_settings.config', content: encoder.encode(projectSettingsJson) },
  ]);

  return {
    buffer,
    colorCount: orderedColors.length,
    partCount: nonEmptyBuckets.length,
  };
}

export function trigger3MFDownload(buffer: ArrayBuffer, filename: string) {
  const blob = new Blob([buffer], { type: 'model/3mf' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
