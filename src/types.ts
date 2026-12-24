export type HolderProfileId =
  | 'server-rack'
  | 'retro-pc'
  | 'laptop-deck'
  | 'gpu-heatsink'
  | 'printer'
  | 'headphones'
  | 'mouse'
  | 'fluted'
  | 'hex';

export type FinishId = 'matte-pla' | 'satin-silk' | 'anodized-metal';
export type LabelStyleId = 'raised' | 'framed';
export type ThemeId = 'amber' | 'emerald';
export type CameraPresetId = 'iso' | 'front' | 'top' | 'side';

export interface HolderProfileMeta {
  id: HolderProfileId;
  name: string;
  shortName: string;
  category: 'hardware' | 'classic';
  description: string;
  defaultBodyColor: string;
  defaultTextColor: string;
  defaultAccentColor: string;
  defaultName: string;
  supportsCurvedText?: boolean;
  /** Approximate camera framing distance factor */
  cameraDistance: number;
}

export interface PenHolderConfig {
  profile: HolderProfileId;
  customName: string;
  labelStyle: LabelStyleId;
  textScale: number; // 0.65 - 1.25
  textDepth: number; // 1.0 - 4.0 mm
  scale: number; // 0.8 - 1.35
  bodyColor: string;
  textColor: string;
  accentColor: string;
  finish: FinishId;
  showProps: boolean;
  showLayerLines: boolean;
  showGrid: boolean;
  autoOrbit: boolean;
  theme: ThemeId;
}

export interface PrintStats {
  widthMm: number;
  depthMm: number;
  heightMm: number;
  volumeCm3: number;
  weightGrams: number;
  estimatedMinutes: number;
  triangleCount: number;
}

export const HOLDER_PROFILES: HolderProfileMeta[] = [
  {
    id: 'server-rack',
    name: 'Mini Server Rack',
    shortName: 'Server Rack',
    category: 'hardware',
    description: 'Louvered blade bays, rack-ear bolts, grid dividers & SD/USB bay.',
    defaultBodyColor: '#25282E',
    defaultTextColor: '#E8A838',
    defaultAccentColor: '#3E444F',
    defaultName: 'MUDDASSAR',
    cameraDistance: 240,
  },
  {
    id: 'retro-pc',
    name: 'Retro CRT Terminal',
    shortName: 'Retro CRT',
    category: 'hardware',
    description: 'Workstation bezel with >_ prompt face, floppy SD slots & rear pen well.',
    defaultBodyColor: '#565F6B',
    defaultTextColor: '#EDE8DC',
    defaultAccentColor: '#10B981',
    defaultName: 'MUDDASSAR',
    cameraDistance: 235,
  },
  {
    id: 'laptop-deck',
    name: 'Laptop Cyberdeck',
    shortName: 'Laptop Deck',
    category: 'hardware',
    description: 'Rear screen pen organizer, sculpted keycap deck & front catch-all tray.',
    defaultBodyColor: '#3D444E',
    defaultTextColor: '#10B981',
    defaultAccentColor: '#262B33',
    defaultName: 'DEV_LAB',
    cameraDistance: 270,
  },
  {
    id: 'gpu-heatsink',
    name: 'CPU Heatsink Tower',
    shortName: 'Heatsink',
    category: 'hardware',
    description: 'Stacked cooling fins, bolted corner pillars & lower shroud nameplate.',
    defaultBodyColor: '#343A42',
    defaultTextColor: '#D48A4C',
    defaultAccentColor: '#555E6B',
    defaultName: 'MUDDASSAR',
    cameraDistance: 235,
  },
  {
    id: 'printer',
    name: 'Desktop Printer',
    shortName: 'Printer',
    category: 'hardware',
    description: 'Rear paper-feed pen hopper, front note tray & embossed button panel.',
    defaultBodyColor: '#5C6875',
    defaultTextColor: '#F0ECE1',
    defaultAccentColor: '#D9822B',
    defaultName: 'MUDDASSAR',
    cameraDistance: 255,
  },
  {
    id: 'headphones',
    name: 'Studio Headphones',
    shortName: 'Headphones',
    category: 'hardware',
    description: 'Dual cylindrical earcup pen towers linked by an arched headband bridge.',
    defaultBodyColor: '#262A30',
    defaultTextColor: '#E59A38',
    defaultAccentColor: '#4A515C',
    defaultName: 'MUDDASSAR',
    cameraDistance: 265,
  },
  {
    id: 'mouse',
    name: 'Ergonomic Mouse',
    shortName: 'Mouse',
    category: 'hardware',
    description: 'Scroll wheel, button seams, M1/M2 side keys & angled rear pen bay.',
    defaultBodyColor: '#3F4752',
    defaultTextColor: '#EDE8DC',
    defaultAccentColor: '#10B981',
    defaultName: 'MUDDASSAR',
    cameraDistance: 255,
  },
  {
    id: 'fluted',
    name: 'Fluted Cylinder',
    shortName: 'Fluted',
    category: 'classic',
    description: 'Vertical architectural flutes ending in a smooth curved lower collar.',
    defaultBodyColor: '#2B2F36',
    defaultTextColor: '#F59E0B',
    defaultAccentColor: '#3D434D',
    defaultName: 'DEV_UNIT',
    supportsCurvedText: true,
    cameraDistance: 225,
  },
  {
    id: 'hex',
    name: 'Chamfered Hexagon',
    shortName: 'Hexagon',
    category: 'classic',
    description: 'Minimalist hex vessel with a raised chamfered front nameplate band.',
    defaultBodyColor: '#3A4552',
    defaultTextColor: '#F0ECE1',
    defaultAccentColor: '#262E38',
    defaultName: 'MUDDASSAR',
    cameraDistance: 225,
  },
];

export const BODY_COLOR_PRESETS = [
  { name: 'Obsidian', hex: '#1B1E24' },
  { name: 'Charcoal', hex: '#2B3038' },
  { name: 'Gunmetal', hex: '#46505C' },
  { name: 'Slate Blue', hex: '#3B5670' },
  { name: 'Sage', hex: '#586E59' },
  { name: 'Terracotta', hex: '#944C38' },
  { name: 'Warm Sand', hex: '#CFC7B8' },
  { name: 'Cobalt', hex: '#2855B8' },
];

export const TEXT_COLOR_PRESETS = [
  { name: 'Warm Cream', hex: '#F0ECE1' },
  { name: 'Signal Amber', hex: '#F59E0B' },
  { name: 'Copper', hex: '#D48A4C' },
  { name: 'Emerald', hex: '#10B981' },
  { name: 'Ice Blue', hex: '#60A5FA' },
  { name: 'Coral', hex: '#F87171' },
  { name: 'Charcoal', hex: '#1F242B' },
  { name: 'Pure White', hex: '#FFFFFF' },
];

export const FINISH_OPTIONS: { id: FinishId; label: string; roughness: number; metalness: number }[] = [
  { id: 'matte-pla', label: 'Matte PLA', roughness: 0.78, metalness: 0.04 },
  { id: 'satin-silk', label: 'Silk PLA', roughness: 0.36, metalness: 0.28 },
  { id: 'anodized-metal', label: 'Metal', roughness: 0.30, metalness: 0.82 },
];

export const DEFAULT_CONFIG: PenHolderConfig = {
  profile: 'server-rack',
  customName: 'MUDDASSAR',
  labelStyle: 'raised',
  textScale: 1.0,
  textDepth: 2.4,
  scale: 1.0,
  bodyColor: '#25282E',
  textColor: '#E8A838',
  accentColor: '#3E444F',
  finish: 'matte-pla',
  showProps: true,
  showLayerLines: true,
  showGrid: true,
  autoOrbit: false,
  theme: 'amber',
};
