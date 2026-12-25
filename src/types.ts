export type HolderProfileId =
  // Existing PenForge profiles
  | 'server-rack'
  | 'retro-pc'
  | 'laptop-deck'
  | 'gpu-heatsink'
  | 'printer'
  | 'headphones'
  | 'mouse'
  | 'fluted'
  | 'hex'
  // New PDF Computing Professional profiles (17 new + 3 already covered above = all 20!)
  | 'terminal-window'
  | 'ctrl-keycap'
  | 'pcb-cube'
  | 'git-tree'
  | 'curly-brackets'
  | 'wifi-router'
  | 'network-topology'
  | 'brick-firewall'
  | 'database-stack'
  | 'binary-helix'
  | 'hdd-platter'
  | 'neural-brain'
  | 'cloud-upload'
  | 'container-whale'
  | 'k8s-helm'
  | 'cpu-socket'
  | 'ram-stick'
  // New Medical / Doctor profiles (15 shapes)
  | 'med-robot'
  | 'dna-helix'
  | 'bronchial-tree'
  | 'tensegrity-steth'
  | 'voronoi-bone'
  | 'rx-pill-bottle'
  | 'mri-slices'
  | 'surgical-tray'
  | 'ecg-ribbon'
  | 'caduceus-tower'
  | 'teddy-doctor'
  | 'bacteriophage'
  | 'benzene-rings'
  | 'er-clipboard'
  | 'lab-coat-torso';

export type ProfileCategory =
  | 'all'
  | 'software'
  | 'network'
  | 'data'
  | 'cloud'
  | 'medical'
  | 'hardware'
  | 'classic';

export type FinishId = 'matte-pla' | 'satin-silk' | 'anodized-metal';
export type LabelStyleId = 'raised' | 'framed';
export type ThemeId = 'amber' | 'emerald';
export type CameraPresetId = 'iso' | 'front' | 'top' | 'side';

export interface HolderProfileMeta {
  id: HolderProfileId;
  name: string;
  shortName: string;
  category: Exclude<ProfileCategory, 'all'>;
  description: string;
  defaultBodyColor: string;
  defaultTextColor: string;
  defaultAccentColor: string;
  defaultName: string;
  supportsCurvedText?: boolean;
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

export const PROFILE_CATEGORIES: { id: ProfileCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'software', label: 'Dev' },
  { id: 'network', label: 'Net' },
  { id: 'data', label: 'Data' },
  { id: 'cloud', label: 'Cloud' },
  { id: 'medical', label: 'Med' },
  { id: 'hardware', label: 'HW' },
  { id: 'classic', label: 'Basic' },
];

export const HOLDER_PROFILES: HolderProfileMeta[] = [
  // Software Engineer (PDF #1–#5 + Retro CRT)
  {
    id: 'terminal-window',
    name: 'Terminal Prompt Cup',
    shortName: 'Terminal >_',
    category: 'software',
    description: 'Rectangular terminal window cup with colored dots, >_ prompt & lower-wall name.',
    defaultBodyColor: '#1E2228',
    defaultTextColor: '#4ADE80',
    defaultAccentColor: '#22C55E',
    defaultName: 'MUDDASSAR',
    cameraDistance: 240,
  },
  {
    id: 'ctrl-keycap',
    name: 'Ctrl Keycap Cup',
    shortName: 'Ctrl Keycap',
    category: 'software',
    description: 'Oversized tapered mechanical keycap with bold CTRL legend and lower nameplate.',
    defaultBodyColor: '#DCDAD3',
    defaultTextColor: '#1E2228',
    defaultAccentColor: '#2B3038',
    defaultName: 'MUDDASSAR',
    cameraDistance: 240,
  },
  {
    id: 'pcb-cube',
    name: 'Circuit Board Cube',
    shortName: 'PCB Cube',
    category: 'software',
    description: 'Green PCB cube with raised gold traces, corner vias, central IC chip & nameplate.',
    defaultBodyColor: '#1F5E38',
    defaultTextColor: '#F2C94C',
    defaultAccentColor: '#D4A843',
    defaultName: 'MUDDASSAR',
    cameraDistance: 240,
  },
  {
    id: 'git-tree',
    name: 'Git Branch Tree',
    shortName: 'Git Tree',
    category: 'software',
    description: 'Branching curved pen tubes with colored commit node spheres on a weighted base.',
    defaultBodyColor: '#E5E2DC',
    defaultTextColor: '#2A2E35',
    defaultAccentColor: '#F97316',
    defaultName: 'MUDDASSAR',
    cameraDistance: 265,
  },
  {
    id: 'curly-brackets',
    name: 'Curly Code Brackets',
    shortName: 'Brackets {;}',
    category: 'software',
    description: 'Sculpted { } side walls framing a dark cup with front semicolon emblem.',
    defaultBodyColor: '#21252B',
    defaultTextColor: '#F4F3EE',
    defaultAccentColor: '#E5E7EB',
    defaultName: 'MUDDASSAR',
    cameraDistance: 255,
  },
  {
    id: 'retro-pc',
    name: 'Retro CRT Terminal',
    shortName: 'Retro CRT',
    category: 'software',
    description: 'Workstation bezel with >_ prompt face, floppy SD slots & rear pen well.',
    defaultBodyColor: '#565F6B',
    defaultTextColor: '#EDE8DC',
    defaultAccentColor: '#10B981',
    defaultName: 'MUDDASSAR',
    cameraDistance: 235,
  },

  // Network & Security (PDF #6–#9)
  {
    id: 'server-rack',
    name: 'Mini Server Rack',
    shortName: 'Server Rack',
    category: 'network',
    description: 'Louvered blade bays, rack-ear bolts, grid dividers & SD/USB bay.',
    defaultBodyColor: '#25282E',
    defaultTextColor: '#E8A838',
    defaultAccentColor: '#3E444F',
    defaultName: 'MUDDASSAR',
    cameraDistance: 240,
  },
  {
    id: 'wifi-router',
    name: 'Wi-Fi Router',
    shortName: 'Wi-Fi Router',
    category: 'network',
    description: 'Rounded router chassis with twin tall antennas, LED dots & signal wave arcs.',
    defaultBodyColor: '#2B3038',
    defaultTextColor: '#60A5FA',
    defaultAccentColor: '#3B82F6',
    defaultName: 'MUDDASSAR',
    cameraDistance: 265,
  },
  {
    id: 'network-topology',
    name: 'Network Topology Cup',
    shortName: 'Net Lattice',
    category: 'network',
    description: 'Connected graph nodes and struts forming an open geometric lattice vessel.',
    defaultBodyColor: '#1B3A5C',
    defaultTextColor: '#E5E7EB',
    defaultAccentColor: '#3B82F6',
    defaultName: 'MUDDASSAR',
    cameraDistance: 240,
  },
  {
    id: 'brick-firewall',
    name: 'Brick Firewall Cup',
    shortName: 'Firewall',
    category: 'network',
    description: 'Staggered cylindrical brick relief wall with raised front flame shield badge.',
    defaultBodyColor: '#B8342A',
    defaultTextColor: '#FDE68A',
    defaultAccentColor: '#1F242B',
    defaultName: 'MUDDASSAR',
    supportsCurvedText: true,
    cameraDistance: 240,
  },

  // DBA & Data Scientist (PDF #10–#13)
  {
    id: 'database-stack',
    name: 'Database Stack',
    shortName: 'DB Stack',
    category: 'data',
    description: 'Three stacked cylindrical drum layers mimicking the classic database icon.',
    defaultBodyColor: '#1D4ED8',
    defaultTextColor: '#F0ECE1',
    defaultAccentColor: '#0F2E8A',
    defaultName: 'MUDDASSAR',
    supportsCurvedText: true,
    cameraDistance: 235,
  },
  {
    id: 'binary-helix',
    name: 'Binary Double Helix',
    shortName: 'Binary Helix',
    category: 'data',
    description: 'Twin spiralling 0/1 strands linked around a central core pen column.',
    defaultBodyColor: '#E5E7EB',
    defaultTextColor: '#1D4ED8',
    defaultAccentColor: '#1E40AF',
    defaultName: 'MUDDASSAR',
    cameraDistance: 245,
  },
  {
    id: 'hdd-platter',
    name: 'HDD Platter Stack',
    shortName: 'HDD Drive',
    category: 'data',
    description: 'Machined drive enclosure with silver platters, spindle hub & pivoting read arm.',
    defaultBodyColor: '#9CA3AF',
    defaultTextColor: '#1F242B',
    defaultAccentColor: '#4B5563',
    defaultName: 'MUDDASSAR',
    cameraDistance: 260,
  },
  {
    id: 'neural-brain',
    name: 'AI Neural Brain Cup',
    shortName: 'Neural Brain',
    category: 'data',
    description: 'Dual-hemisphere connected neural node lattice framing an open central cup.',
    defaultBodyColor: '#1E2A4A',
    defaultTextColor: '#67E8F9',
    defaultAccentColor: '#6366F1',
    defaultName: 'MUDDASSAR',
    cameraDistance: 250,
  },

  // Cloud & DevOps (PDF #14–#16)
  {
    id: 'cloud-upload',
    name: 'Cloud Upload',
    shortName: 'Cloud Up',
    category: 'cloud',
    description: 'Sculpted puffy cloud lobes with a bold raised upward upload arrow emblem.',
    defaultBodyColor: '#EAE8E2',
    defaultTextColor: '#2563EB',
    defaultAccentColor: '#2563EB',
    defaultName: 'MUDDASSAR',
    cameraDistance: 250,
  },
  {
    id: 'container-whale',
    name: 'Whale Container Cargo',
    shortName: 'Whale Cargo',
    category: 'cloud',
    description: 'Friendly whale body on a wave plinth carrying stacked shipping container slots.',
    defaultBodyColor: '#2563EB',
    defaultTextColor: '#F0ECE1',
    defaultAccentColor: '#F97316',
    defaultName: 'MUDDASSAR',
    cameraDistance: 270,
  },
  {
    id: 'k8s-helm',
    name: 'Kubernetes Helm',
    shortName: 'K8s Helm',
    category: 'cloud',
    description: 'Center hub pen cup backed by a 7-spoke ship helm wheel and front emblem.',
    defaultBodyColor: '#2563EB',
    defaultTextColor: '#F8FAFC',
    defaultAccentColor: '#1D4ED8',
    defaultName: 'MUDDASSAR',
    cameraDistance: 265,
  },

  // Hardware & General IT (PDF #17–#20 + Heatsink, Printer, Headphones)
  {
    id: 'cpu-socket',
    name: 'CPU Processor Chip',
    shortName: 'CPU Chip',
    category: 'hardware',
    description: 'Square chip package with gold perimeter pins and hollow central pen socket.',
    defaultBodyColor: '#23272E',
    defaultTextColor: '#F0C95A',
    defaultAccentColor: '#D4A843',
    defaultName: 'MUDDASSAR',
    cameraDistance: 245,
  },
  {
    id: 'ram-stick',
    name: 'RAM Memory Stick',
    shortName: 'RAM Stick',
    category: 'hardware',
    description: 'Slim green PCB slab with black DDR IC chips, gold edge pins & top pen slots.',
    defaultBodyColor: '#1E6B3A',
    defaultTextColor: '#F0ECE1',
    defaultAccentColor: '#1B1E24',
    defaultName: 'MUDDASSAR',
    cameraDistance: 260,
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

  // Classic profiles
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

  // Medical / Doctors (15 shapes)
  {
    id: 'med-robot',
    name: 'AI Medical Assistant Robot',
    shortName: 'Med Robot',
    category: 'medical',
    description: 'Friendly robot in lab coat & stethoscope with twin rear pen sleeves and clip tray.',
    defaultBodyColor: '#EEF2F6',
    defaultTextColor: '#0F172A',
    defaultAccentColor: '#22B8CF',
    defaultName: 'DR_NAME',
    cameraDistance: 255,
  },
  {
    id: 'dna-helix',
    name: 'Kinetic DNA Double Helix',
    shortName: 'DNA Helix',
    category: 'medical',
    description: 'Twin spiral DNA strands & ladder rungs above a lazy-Susan tray base.',
    defaultBodyColor: '#3BA3C8',
    defaultTextColor: '#F8FAFC',
    defaultAccentColor: '#E8736A',
    defaultName: 'DR_NAME',
    supportsCurvedText: true,
    cameraDistance: 255,
  },
  {
    id: 'bronchial-tree',
    name: 'Bronchial Tree & Airway Rack',
    shortName: 'Lung Tree',
    category: 'medical',
    description: 'Biomimetic trachea trunk branching into hollow bronchial airway pen sockets.',
    defaultBodyColor: '#E7E0D2',
    defaultTextColor: '#1E293B',
    defaultAccentColor: '#D48C92',
    defaultName: 'DR_NAME',
    cameraDistance: 268,
  },
  {
    id: 'tensegrity-steth',
    name: 'Tensegrity Stethoscope Dock',
    shortName: 'Tensegrity',
    category: 'medical',
    description: 'Floating slatted pen basket suspended over a coiled stethoscope base.',
    defaultBodyColor: '#314563',
    defaultTextColor: '#E2E8F0',
    defaultAccentColor: '#8B95A1',
    defaultName: 'DR_NAME',
    cameraDistance: 265,
  },
  {
    id: 'voronoi-bone',
    name: 'Voronoi Trabecular Bone',
    shortName: 'Bone Matrix',
    category: 'medical',
    description: 'Organic cellular block perforated with open pen pores inspired by bone tissue.',
    defaultBodyColor: '#ECE4D2',
    defaultTextColor: '#334155',
    defaultAccentColor: '#CBBFA6',
    defaultName: 'DR_NAME',
    cameraDistance: 245,
  },
  {
    id: 'rx-pill-bottle',
    name: 'Rx Pen-icillin Pill Bottle',
    shortName: 'Rx Bottle',
    category: 'medical',
    description: 'Amber prescription bottle with perforated white safety cap and raised RX label.',
    defaultBodyColor: '#CC6B1B',
    defaultTextColor: '#111827',
    defaultAccentColor: '#F3EFE6',
    defaultName: 'DR_NAME',
    supportsCurvedText: true,
    cameraDistance: 240,
  },
  {
    id: 'mri-slices',
    name: 'Tomographic MRI / CT Stack',
    shortName: 'MRI Slices',
    category: 'medical',
    description: 'Sliced anatomical head side-profile with an open recessed crown pen well.',
    defaultBodyColor: '#4A89C8',
    defaultTextColor: '#E2E8F0',
    defaultAccentColor: '#243041',
    defaultName: 'DR_NAME',
    cameraDistance: 255,
  },
  {
    id: 'surgical-tray',
    name: 'Surgical Clamp & Kidney Tray',
    shortName: 'Kidney Tray',
    category: 'medical',
    description: 'Contoured kidney dish with compartments & five upright hemostat pen clamps.',
    defaultBodyColor: '#7B8A9C',
    defaultTextColor: '#0F172A',
    defaultAccentColor: '#466891',
    defaultName: 'DR_NAME',
    cameraDistance: 268,
  },
  {
    id: 'ecg-ribbon',
    name: 'ECG Heartbeat Pulse Ribbon',
    shortName: 'ECG Pulse',
    category: 'medical',
    description: 'Continuous red & white P-QRS-T heartbeat ribbon with recessed pen slots & shelf.',
    defaultBodyColor: '#DC2626',
    defaultTextColor: '#FFFFFF',
    defaultAccentColor: '#F8FAFC',
    defaultName: 'DR_NAME',
    cameraDistance: 265,
  },
  {
    id: 'caduceus-tower',
    name: 'Caduceus / Asclepius Tower',
    shortName: 'Caduceus',
    category: 'medical',
    description: 'Sculpted medical staff wrapped by twin serpents with winged instrument sockets.',
    defaultBodyColor: '#996A42',
    defaultTextColor: '#F8FAFC',
    defaultAccentColor: '#2C4259',
    defaultName: 'DR_NAME',
    supportsCurvedText: true,
    cameraDistance: 268,
  },
  {
    id: 'teddy-doctor',
    name: 'Pediatric Teddy Bear Doctor',
    shortName: 'Teddy MD',
    category: 'medical',
    description: 'Friendly scrubbed teddy bear with head mirror hugging a hollow tan pen cup.',
    defaultBodyColor: '#B5835A',
    defaultTextColor: '#1E293B',
    defaultAccentColor: '#5B9BD5',
    defaultName: 'DR_NAME',
    cameraDistance: 258,
  },
  {
    id: 'bacteriophage',
    name: 'Bacteriophage Nano Dock',
    shortName: 'Phage Dock',
    category: 'medical',
    description: 'Hollow faceted capsid dock with open top & angled pen sockets on tripod legs.',
    defaultBodyColor: '#8D99A6',
    defaultTextColor: '#E2E8F0',
    defaultAccentColor: '#2B8C93',
    defaultName: 'DR_NAME',
    supportsCurvedText: true,
    cameraDistance: 265,
  },
  {
    id: 'benzene-rings',
    name: 'Benzene Ring Modular Caddy',
    shortName: 'Benzene',
    category: 'medical',
    description: 'Tiered slate-navy & teal hexagonal honeycomb tubes with low front clip trays.',
    defaultBodyColor: '#3B556B',
    defaultTextColor: '#F8FAFC',
    defaultAccentColor: '#3E8E91',
    defaultName: 'DR_NAME',
    cameraDistance: 262,
  },
  {
    id: 'er-clipboard',
    name: 'ER Clipboard Intake Station',
    shortName: 'ER Station',
    category: 'medical',
    description: 'Clipboard wall, triple hollow pen tubes, reflex hammer cradle & front clip wells.',
    defaultBodyColor: '#486077',
    defaultTextColor: '#F8FAFC',
    defaultAccentColor: '#46A4B1',
    defaultName: 'DR_NAME',
    cameraDistance: 268,
  },
  {
    id: 'lab-coat-torso',
    name: 'Lab Coat & Stethoscope Bust',
    shortName: 'Lab Coat',
    category: 'medical',
    description: 'Doctor bust with coat lapels, buttons, navy V-neck collar cavity & stethoscope.',
    defaultBodyColor: '#F1F3F5',
    defaultTextColor: '#0F172A',
    defaultAccentColor: '#1E3A5F',
    defaultName: 'DR_NAME',
    supportsCurvedText: true,
    cameraDistance: 268,
  },
];

export const BODY_COLOR_PRESETS = [
  { name: 'Obsidian', hex: '#1B1E24' },
  { name: 'Charcoal', hex: '#2B3038' },
  { name: 'Gunmetal', hex: '#46505C' },
  { name: 'Cobalt', hex: '#2563EB' },
  { name: 'PCB Green', hex: '#1F5E38' },
  { name: 'Brick Red', hex: '#B8342A' },
  { name: 'Warm Sand', hex: '#DCDAD3' },
  { name: 'Sage', hex: '#586E59' },
];

export const TEXT_COLOR_PRESETS = [
  { name: 'Warm Cream', hex: '#F0ECE1' },
  { name: 'Signal Amber', hex: '#F59E0B' },
  { name: 'Gold Trace', hex: '#F2C94C' },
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
