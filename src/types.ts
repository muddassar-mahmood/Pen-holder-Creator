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
  | 'lab-coat-torso'
  // New Kids, Science, Geometry & Art profiles (16 shapes)
  | 'rocket-ship'
  | 'astronaut-cup'
  | 'castle-turret'
  | 'unicorn-cup'
  | 'brick-stack'
  | 'retro-robot'
  | 'octopus-cup'
  | 'pirate-chest'
  | 'soccer-ball'
  | 'treehouse-stump'
  | 'ufo-dock'
  | 'origami-fox'
  | 'saturn-ring'
  | 'atom-orbit'
  | 'paint-palette'
  | 'twisted-prism'
  // New Cute Girls Kids profiles (10 shapes)
  | 'bow-ribbon-cup'
  | 'kawaii-kitty'
  | 'frosting-cupcake'
  | 'butterfly-vase'
  | 'mermaid-shell'
  | 'strawberry-cup'
  | 'cloud-rainbow'
  | 'ballet-tutu'
  | 'bunny-cup'
  | 'daisy-bloom'
  // New Anatomical Organ profiles (10 shapes)
  | 'organ-heart'
  | 'organ-brain'
  | 'organ-lungs'
  | 'organ-stomach'
  | 'organ-kidneys'
  | 'organ-liver'
  | 'organ-ribcage'
  | 'organ-eye'
  | 'organ-cochlea'
  | 'organ-spine';

export type ProfileCategory =
  | 'all'
  | 'software'
  | 'network'
  | 'data'
  | 'cloud'
  | 'medical'
  | 'organs'
  | 'kids'
  | 'hardware'
  | 'classic';

export type FinishId = 'matte-pla' | 'satin-silk' | 'anodized-metal';
export type LabelStyleId = 'raised' | 'framed';
export type FontStyleId = 'block' | 'slim' | 'stencil';
export type ExportPresetId = 'standard' | 'bambu' | 'creality';
export type BuildPlateId = '180' | '220' | '256';
export type ThemeId = 'amber' | 'emerald';
export type CameraPresetId = 'iso' | 'front' | 'top' | 'side';

export interface ColorSlotInfo {
  sourceHex: string;
  effectiveHex: string;
  triangleCount: number;
  labels: string[];
}

export interface MeshHealthReport {
  isWatertight: boolean;
  openEdges: number;
  nonManifoldEdges: number;
  degenerateTris: number;
  overhangPct: number;
  needsSupports: boolean;
}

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
  fontStyle: FontStyleId;
  textScale: number; // 0.65 - 1.25
  textDepth: number; // 1.0 - 4.0 mm
  scale: number; // 0.8 - 1.35
  bodyColor: string;
  textColor: string;
  accentColor: string;
  colorOverrides: Record<string, string>;
  maxColors4: boolean;
  finish: FinishId;
  exportPreset: ExportPresetId;
  embedThumbnail: boolean;
  buildPlateSize: BuildPlateId;
  showOverhangs: boolean;
  cutawayPct: number; // 15 - 100
  filamentPricePerKg: number;
  infillPct: number;
  layerHeightMm: number;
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
  estimatedCostUsd: number;
  triangleCount: number;
  fitsBuildPlate: boolean;
  meshHealth?: MeshHealthReport;
  colorSlots?: ColorSlotInfo[];
  uniqueExportColors?: number;
  mergedFromColors?: number;
}

export const PROFILE_CATEGORIES: { id: ProfileCategory; label: string }[] = [
  { id: 'all', label: 'All' },
  { id: 'software', label: 'Dev' },
  { id: 'network', label: 'Net' },
  { id: 'data', label: 'Data' },
  { id: 'cloud', label: 'Cloud' },
  { id: 'medical', label: 'Med' },
  { id: 'organs', label: 'Organs' },
  { id: 'kids', label: 'Kids' },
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
  // Kids, Science, Geometry & Art (16 approved shapes)
  {
    id: 'rocket-ship',
    name: 'Rocket Ship Blast-Off',
    shortName: 'Rocket',
    category: 'kids',
    description: 'Retro white & red rocket with curved fins, porthole window & flame thruster base.',
    defaultBodyColor: '#F4F5F7',
    defaultTextColor: '#0F172A',
    defaultAccentColor: '#EF4444',
    defaultName: 'EXPLORER',
    supportsCurvedText: true,
    cameraDistance: 255,
  },
  {
    id: 'astronaut-cup',
    name: 'Cute Astronaut Helper',
    shortName: 'Astronaut',
    category: 'kids',
    description: 'Chubby spacesuit astronaut with glossy dark visor beside a cratered moon pen cup.',
    defaultBodyColor: '#F1F5F9',
    defaultTextColor: '#FFFFFF',
    defaultAccentColor: '#94A3B8',
    defaultName: 'STAR_KID',
    supportsCurvedText: true,
    cameraDistance: 255,
  },
  {
    id: 'castle-turret',
    name: 'Castle Turret Tower',
    shortName: 'Castle',
    category: 'kids',
    description: 'Miniature stone-grey castle keep with royal-blue battlements & hollow turret towers.',
    defaultBodyColor: '#8B95A1',
    defaultTextColor: '#F8FAFC',
    defaultAccentColor: '#2563EB',
    defaultName: 'KINGDOM',
    cameraDistance: 265,
  },
  {
    id: 'unicorn-cup',
    name: 'Unicorn Magic Cup',
    shortName: 'Unicorn',
    category: 'kids',
    description: 'Pastel white unicorn cup with gold spiral horn, pink ears & rainbow mane accents.',
    defaultBodyColor: '#FAF7F5',
    defaultTextColor: '#7E22CE',
    defaultAccentColor: '#F59E0B',
    defaultName: 'MAGIC',
    supportsCurvedText: true,
    cameraDistance: 245,
  },
  {
    id: 'brick-stack',
    name: 'Toy Brick Stack',
    shortName: 'Brick Cup',
    category: 'kids',
    description: 'Oversized interlocking building bricks with raised studs & front clip deck.',
    defaultBodyColor: '#FACC15',
    defaultTextColor: '#FFFFFF',
    defaultAccentColor: '#EF4444',
    defaultName: 'BUILDER',
    cameraDistance: 245,
  },
  {
    id: 'retro-robot',
    name: 'Retro Robot Buddy',
    shortName: 'Toy Robot',
    category: 'kids',
    description: 'Cheerful teal & white blocky robot with smiling visor, antenna & hollow arm sleeves.',
    defaultBodyColor: '#EEF2F6',
    defaultTextColor: '#0F172A',
    defaultAccentColor: '#14B8A6',
    defaultName: 'ROBO_PAL',
    cameraDistance: 255,
  },
  {
    id: 'octopus-cup',
    name: 'Octopus Tentacle Crew',
    shortName: 'Octopus',
    category: 'kids',
    description: 'Cheerful coral-orange octopus with eight curled tentacles & open top crayon well.',
    defaultBodyColor: '#F97352',
    defaultTextColor: '#FFFFFF',
    defaultAccentColor: '#FB923C',
    defaultName: 'SPLASH',
    supportsCurvedText: true,
    cameraDistance: 260,
  },
  {
    id: 'pirate-chest',
    name: 'Pirate Treasure Chest',
    shortName: 'Treasure',
    category: 'kids',
    description: 'Open wooden treasure chest with gold strap bands & hinged lid holding pencils.',
    defaultBodyColor: '#7C4D28',
    defaultTextColor: '#111827',
    defaultAccentColor: '#D4A017',
    defaultName: 'CAPTAIN',
    cameraDistance: 260,
  },
  {
    id: 'soccer-ball',
    name: 'Soccer Ball Cup',
    shortName: 'Soccer',
    category: 'kids',
    description: 'Classic black-and-white hexagonal soccer ball cut open on a green turf ring base.',
    defaultBodyColor: '#F8FAFC',
    defaultTextColor: '#FFFFFF',
    defaultAccentColor: '#16A34A',
    defaultName: 'STRIKER',
    supportsCurvedText: true,
    cameraDistance: 245,
  },
  {
    id: 'treehouse-stump',
    name: 'Treehouse Stump',
    shortName: 'Treehouse',
    category: 'kids',
    description: 'Woodland bark stump organizer with tiny red door, mushrooms & hollow tree top.',
    defaultBodyColor: '#784F32',
    defaultTextColor: '#FEF3C7',
    defaultAccentColor: '#DC2626',
    defaultName: 'FOREST',
    supportsCurvedText: true,
    cameraDistance: 248,
  },
  {
    id: 'ufo-dock',
    name: 'Alien UFO Dock',
    shortName: 'UFO Dock',
    category: 'kids',
    description: 'Silver flying saucer hovering over a crater base via green tractor beam & open top.',
    defaultBodyColor: '#94A3B8',
    defaultTextColor: '#0F172A',
    defaultAccentColor: '#4ADE80',
    defaultName: 'COSMOS',
    supportsCurvedText: true,
    cameraDistance: 260,
  },
  {
    id: 'origami-fox',
    name: 'Origami Fox (Geo / Art)',
    shortName: 'Origami Fox',
    category: 'kids',
    description: 'Low-poly faceted orange & white origami fox with crisp planes & hollow back cup.',
    defaultBodyColor: '#F97316',
    defaultTextColor: '#0F172A',
    defaultAccentColor: '#F8FAFC',
    defaultName: 'GEO_FOX',
    cameraDistance: 255,
  },
  {
    id: 'saturn-ring',
    name: 'Saturn Planet Ring (Sci)',
    shortName: 'Saturn',
    category: 'kids',
    description: 'Tilted ringed planet with open crater well on a star-studded navy orbital pedestal.',
    defaultBodyColor: '#E8C589',
    defaultTextColor: '#FDE047',
    defaultAccentColor: '#2DD4BF',
    defaultName: 'SATURN',
    supportsCurvedText: true,
    cameraDistance: 260,
  },
  {
    id: 'atom-orbit',
    name: 'Atom Orbit Dock (Sci)',
    shortName: 'Atom Dock',
    category: 'kids',
    description: 'Glowing atomic nucleus cup cradled inside three intersecting elliptical electron rings.',
    defaultBodyColor: '#FDBA74',
    defaultTextColor: '#F8FAFC',
    defaultAccentColor: '#3B5998',
    defaultName: 'ATOM',
    supportsCurvedText: true,
    cameraDistance: 260,
  },
  {
    id: 'paint-palette',
    name: 'Artist Paint Palette (Art)',
    shortName: 'Palette',
    category: 'kids',
    description: 'Sculpted painter palette base with rainbow paint blobs beside a paint-bucket brush cup.',
    defaultBodyColor: '#EDE0C8',
    defaultTextColor: '#1E293B',
    defaultAccentColor: '#38BDF8',
    defaultName: 'ARTIST',
    cameraDistance: 265,
  },
  {
    id: 'twisted-prism',
    name: 'Twisted Prism Vase (Geo)',
    shortName: 'Twist Prism',
    category: 'kids',
    description: 'Spiraling twisted hexagonal-star geometric tower with crisp mathematical ribs.',
    defaultBodyColor: '#38BDF8',
    defaultTextColor: '#0F172A',
    defaultAccentColor: '#A855F7',
    defaultName: 'PRISM',
    cameraDistance: 248,
  },
  // Cute Girls Pen Holders — Kids Category (10 approved shapes)
  {
    id: 'bow-ribbon-cup',
    name: 'Bow Ribbon Cup',
    shortName: 'Bow Cup',
    category: 'kids',
    description: 'Blush-pink fluted cylindrical cup wrapped with a chunky sculptural ribbon bow & pleated tails.',
    defaultBodyColor: '#E8B1AD',
    defaultTextColor: '#5C3436',
    defaultAccentColor: '#F3CBC7',
    defaultName: 'BELLA',
    supportsCurvedText: true,
    cameraDistance: 235,
  },
  {
    id: 'kawaii-kitty',
    name: 'Kawaii Kitty Ears',
    shortName: 'Kitty Cup',
    category: 'kids',
    description: 'Cream rounded cat cup with pastel-pink inner ears, closed smiling eyes, whiskers & pink bow collar.',
    defaultBodyColor: '#F6EFE2',
    defaultTextColor: '#3A3032',
    defaultAccentColor: '#F3B0BE',
    defaultName: 'MIMI',
    supportsCurvedText: true,
    cameraDistance: 230,
  },
  {
    id: 'frosting-cupcake',
    name: 'Frosting Cupcake Jar',
    shortName: 'Cupcake',
    category: 'kids',
    description: 'Scalloped lavender wrapper cup topped with swirled strawberry-pink frosting & pastel sprinkles.',
    defaultBodyColor: '#B8A8DB',
    defaultTextColor: '#43305A',
    defaultAccentColor: '#F6A8BA',
    defaultName: 'SWEET',
    supportsCurvedText: true,
    cameraDistance: 238,
  },
  {
    id: 'butterfly-vase',
    name: 'Butterfly Garden Vase',
    shortName: 'Butterfly',
    category: 'kids',
    description: 'Soft sage-mint ribbed vase framed by two sculpted lilac & pink layered butterfly wings.',
    defaultBodyColor: '#B5D1BC',
    defaultTextColor: '#324B3B',
    defaultAccentColor: '#C6A7DC',
    defaultName: 'FLORA',
    supportsCurvedText: true,
    cameraDistance: 245,
  },
  {
    id: 'mermaid-shell',
    name: 'Mermaid Seashell Crown',
    shortName: 'Mermaid Shell',
    category: 'kids',
    description: 'Pastel lilac scalloped clamshell cradle with coral-pink inner rim & peach starfish on a cream wave base.',
    defaultBodyColor: '#C7B5DD',
    defaultTextColor: '#4B3964',
    defaultAccentColor: '#F2968B',
    defaultName: 'ARIEL',
    cameraDistance: 248,
  },
  {
    id: 'strawberry-cup',
    name: 'Strawberry Berry Cup',
    shortName: 'Strawberry',
    category: 'kids',
    description: 'Rounded coral-red strawberry cup with raised pale seeds, sage leaf collar & cute butter-yellow bow.',
    defaultBodyColor: '#EA7872',
    defaultTextColor: '#5B2223',
    defaultAccentColor: '#9FBD99',
    defaultName: 'BERRY',
    supportsCurvedText: true,
    cameraDistance: 232,
  },
  {
    id: 'cloud-rainbow',
    name: 'Cloud & Rainbow',
    shortName: 'Cloud Bow',
    category: 'kids',
    description: 'Puffy matte white cloud hollow cup fronted by a chunky pastel pink, peach, yellow & sky rainbow.',
    defaultBodyColor: '#F3F5F8',
    defaultTextColor: '#3C4B60',
    defaultAccentColor: '#F4A6B8',
    defaultName: 'DREAM',
    cameraDistance: 250,
  },
  {
    id: 'ballet-tutu',
    name: 'Ballet Tutu Crown',
    shortName: 'Ballet Tutu',
    category: 'kids',
    description: 'Dusty-rose pleated tutu-skirt fluted cup topped with a delicate gold tiara rim on a blush base.',
    defaultBodyColor: '#CE8C91',
    defaultTextColor: '#5C3137',
    defaultAccentColor: '#DFB673',
    defaultName: 'GRACE',
    supportsCurvedText: true,
    cameraDistance: 240,
  },
  {
    id: 'bunny-cup',
    name: 'Bunny Meadow Cup',
    shortName: 'Bunny Cup',
    category: 'kids',
    description: 'Warm oat-cream rounded bunny cup with two tall pink-lined ears, button nose & rosy cheeks.',
    defaultBodyColor: '#F1E1C8',
    defaultTextColor: '#5C4332',
    defaultAccentColor: '#F4B4C2',
    defaultName: 'BUNNY',
    supportsCurvedText: true,
    cameraDistance: 238,
  },
  {
    id: 'daisy-bloom',
    name: 'Daisy Bloom Cup',
    shortName: 'Daisy Cup',
    category: 'kids',
    description: 'Plump sculpted white daisy petals ringing an open butter-yellow center well on a leafy sage base.',
    defaultBodyColor: '#F6F6F1',
    defaultTextColor: '#3A4F35',
    defaultAccentColor: '#F6E188',
    defaultName: 'DAISY',
    cameraDistance: 248,
  },
  // Anatomical Organs (10 approved shapes)
  {
    id: 'organ-heart',
    name: 'Anatomical Heart Vessel',
    shortName: 'Heart',
    category: 'organs',
    description: 'Sculpted crimson heart with cobalt-blue & ivory branching coronary vessels, 5 white-rimmed hollow pen tubes, and a charcoal ECG pedestal.',
    defaultBodyColor: '#C81D25',
    defaultTextColor: '#F2EDE2',
    defaultAccentColor: '#1E2228',
    defaultName: 'CARDIO',
    supportsCurvedText: true,
    cameraDistance: 255,
  },
  {
    id: 'organ-brain',
    name: 'Brain Cortex Cup',
    shortName: 'Brain',
    category: 'organs',
    description: 'Soft rose sculpted cerebral cortex with gyri folds & wide open crown cavity.',
    defaultBodyColor: '#DC9A9A',
    defaultTextColor: '#1E293B',
    defaultAccentColor: '#EDE6D8',
    defaultName: 'NEURO',
    supportsCurvedText: true,
    cameraDistance: 245,
  },
  {
    id: 'organ-lungs',
    name: 'Twin Lungs & Trachea',
    shortName: 'Lungs',
    category: 'organs',
    description: 'Symmetrical dusty-pink lung cups flanking a cream ribbed hollow trachea tube.',
    defaultBodyColor: '#D68D93',
    defaultTextColor: '#1E293B',
    defaultAccentColor: '#ECE4D2',
    defaultName: 'PULMO',
    cameraDistance: 258,
  },
  {
    id: 'organ-stomach',
    name: 'Stylized Stomach Pouch',
    shortName: 'Stomach',
    category: 'organs',
    description: 'Smooth coral-peach J-shaped stomach with open esophageal & fundus pen holes.',
    defaultBodyColor: '#EC9376',
    defaultTextColor: '#1E293B',
    defaultAccentColor: '#C96E52',
    defaultName: 'GASTRO',
    cameraDistance: 255,
  },
  {
    id: 'organ-kidneys',
    name: 'Kidney Bean Pair',
    shortName: 'Kidneys',
    category: 'organs',
    description: 'Twin plum-red kidney cups with cream ureter tubes on a sleek slate pedestal.',
    defaultBodyColor: '#8B3E52',
    defaultTextColor: '#F8FAFC',
    defaultAccentColor: '#64748B',
    defaultName: 'RENAL',
    cameraDistance: 258,
  },
  {
    id: 'organ-liver',
    name: 'Liver Lobes Caddy',
    shortName: 'Liver',
    category: 'organs',
    description: 'Two-lobe sculpted burgundy liver on a cream base with three recessed pen holes.',
    defaultBodyColor: '#6E2D32',
    defaultTextColor: '#1E293B',
    defaultAccentColor: '#ECE4D2',
    defaultName: 'HEPATO',
    cameraDistance: 248,
  },
  {
    id: 'organ-ribcage',
    name: 'Ribcage Pen Basket',
    shortName: 'Ribcage',
    category: 'organs',
    description: 'Curved ivory ribs arching cleanly around a hollow matte-black central pen cup.',
    defaultBodyColor: '#ECE4D2',
    defaultTextColor: '#F8FAFC',
    defaultAccentColor: '#1E242B',
    defaultName: 'THORAX',
    supportsCurvedText: true,
    cameraDistance: 248,
  },
  {
    id: 'organ-eye',
    name: 'Optic Eye Cup',
    shortName: 'Optic Eye',
    category: 'organs',
    description: 'Matte white eyeball on a slate ring base with blue iris & open pupil pen hole.',
    defaultBodyColor: '#F1F5F9',
    defaultTextColor: '#F8FAFC',
    defaultAccentColor: '#2563EB',
    defaultName: 'OPTIC',
    supportsCurvedText: true,
    cameraDistance: 242,
  },
  {
    id: 'organ-cochlea',
    name: 'Cochlea Ear Spiral',
    shortName: 'Cochlea',
    category: 'organs',
    description: 'Elegant peach snail-shell spiral inner ear flaring into an open stylus tube.',
    defaultBodyColor: '#F0AE82',
    defaultTextColor: '#1E293B',
    defaultAccentColor: '#D9895B',
    defaultName: 'AUDIO',
    cameraDistance: 248,
  },
  {
    id: 'organ-spine',
    name: 'Spine Vertebrae Tower',
    shortName: 'Spine',
    category: 'organs',
    description: 'Stacked ivory vertebrae column forming a tall ribbed cup with open spinal canal.',
    defaultBodyColor: '#EDE6D6',
    defaultTextColor: '#1E293B',
    defaultAccentColor: '#CBC0AB',
    defaultName: 'SPINE',
    supportsCurvedText: true,
    cameraDistance: 252,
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

export const FONT_STYLE_OPTIONS: { id: FontStyleId; label: string }[] = [
  { id: 'block', label: 'Block' },
  { id: 'slim', label: 'Slim' },
  { id: 'stencil', label: 'Stencil' },
];

export const EXPORT_PRESETS: { id: ExportPresetId; label: string; hint: string }[] = [
  { id: 'standard', label: 'Standard', hint: 'Clean 3MF Core for Cura, PrusaSlicer & viewers' },
  { id: 'bambu', label: 'Bambu / Orca', hint: 'Includes extruder slot map & embedded preview' },
  { id: 'creality', label: 'Creality Print', hint: 'Includes CFS filament colors & plate preview' },
];

export const BUILD_PLATES: { id: BuildPlateId; sizeMm: number; label: string; printers: string }[] = [
  { id: '180', sizeMm: 180, label: '180 mm', printers: 'A1 mini / Prusa Mini' },
  { id: '220', sizeMm: 220, label: '220 mm', printers: 'Ender 3 / K1 / Neptune' },
  { id: '256', sizeMm: 256, label: '256 mm', printers: 'X1C / P1S / A1 / K1 Max' },
];

export const DEFAULT_CONFIG: PenHolderConfig = {
  profile: 'server-rack',
  customName: 'MUDDASSAR',
  labelStyle: 'raised',
  fontStyle: 'block',
  textScale: 1.0,
  textDepth: 2.4,
  scale: 1.0,
  bodyColor: '#25282E',
  textColor: '#E8A838',
  accentColor: '#3E444F',
  colorOverrides: {},
  maxColors4: false,
  finish: 'matte-pla',
  exportPreset: 'bambu',
  embedThumbnail: true,
  buildPlateSize: '220',
  showOverhangs: false,
  cutawayPct: 100,
  filamentPricePerKg: 22,
  infillPct: 15,
  layerHeightMm: 0.2,
  showProps: true,
  showLayerLines: true,
  showGrid: true,
  autoOrbit: false,
  theme: 'amber',
};
