import { PenHolderConfig } from '../types';

export interface SavedDesignPreset {
  id: string;
  name: string;
  createdAt: number;
  config: PenHolderConfig;
}

const SAVED_KEY = 'penforge-saved-presets-v1';

export function loadSavedPresets(): SavedDesignPreset[] {
  try {
    const raw = localStorage.getItem(SAVED_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

export function savePresetsList(list: SavedDesignPreset[]) {
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(list));
  } catch {
    // Ignore quota errors
  }
}

/**
 * Encodes a PenHolderConfig into a compact URL hash (`#design=...`)
 * so users can share exact configurations without a backend.
 */
export function encodeConfigToHash(config: PenHolderConfig): string {
  const payload = {
    p: config.profile,
    n: config.customName,
    ls: config.labelStyle,
    fs: config.fontStyle,
    ts: config.textScale,
    td: config.textDepth,
    s: config.scale,
    bc: config.bodyColor,
    tc: config.textColor,
    ac: config.accentColor,
    f: config.finish,
    mc4: config.maxColors4 ? 1 : 0,
    co: Object.keys(config.colorOverrides).length > 0 ? config.colorOverrides : undefined,
    bp: config.buildPlateSize,
    ep: config.exportPreset,
  };
  const json = JSON.stringify(payload);
  const bytes = new TextEncoder().encode(json);
  let binary = '';
  for (let i = 0; i < bytes.length; i++) binary += String.fromCharCode(bytes[i]);
  return `#design=${encodeURIComponent(btoa(binary))}`;
}

export function decodeConfigFromHash(hash: string): Partial<PenHolderConfig> | null {
  if (!hash || !hash.includes('design=')) return null;
  try {
    const match = hash.match(/design=([^&]+)/);
    if (!match) return null;
    const binary = atob(decodeURIComponent(match[1]));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
    const parsed = JSON.parse(new TextDecoder().decode(bytes)) as Record<string, unknown>;
    const patch: Partial<PenHolderConfig> = {};
    if (typeof parsed.p === 'string') patch.profile = parsed.p as PenHolderConfig['profile'];
    if (typeof parsed.n === 'string') patch.customName = parsed.n.slice(0, 14);
    if (parsed.ls === 'raised' || parsed.ls === 'framed') patch.labelStyle = parsed.ls;
    if (parsed.fs === 'block' || parsed.fs === 'slim' || parsed.fs === 'stencil') {
      patch.fontStyle = parsed.fs;
    }
    if (typeof parsed.ts === 'number') patch.textScale = Math.min(1.25, Math.max(0.65, parsed.ts));
    if (typeof parsed.td === 'number') patch.textDepth = Math.min(4.0, Math.max(1.0, parsed.td));
    if (typeof parsed.s === 'number') patch.scale = Math.min(1.35, Math.max(0.8, parsed.s));
    if (typeof parsed.bc === 'string') patch.bodyColor = parsed.bc;
    if (typeof parsed.tc === 'string') patch.textColor = parsed.tc;
    if (typeof parsed.ac === 'string') patch.accentColor = parsed.ac;
    if (parsed.f === 'matte-pla' || parsed.f === 'satin-silk' || parsed.f === 'anodized-metal') {
      patch.finish = parsed.f;
    }
    if (parsed.mc4 === 1) patch.maxColors4 = true;
    if (parsed.co && typeof parsed.co === 'object') {
      patch.colorOverrides = parsed.co as Record<string, string>;
    }
    if (parsed.bp === '180' || parsed.bp === '220' || parsed.bp === '256') {
      patch.buildPlateSize = parsed.bp;
    }
    if (parsed.ep === 'standard' || parsed.ep === 'bambu' || parsed.ep === 'creality') {
      patch.exportPreset = parsed.ep;
    }
    return patch;
  } catch {
    return null;
  }
}
