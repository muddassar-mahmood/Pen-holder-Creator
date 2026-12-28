import { useState } from 'react';
import {
  BODY_COLOR_PRESETS,
  BUILD_PLATES,
  EXPORT_PRESETS,
  FINISH_OPTIONS,
  FONT_STYLE_OPTIONS,
  HOLDER_PROFILES,
  HolderProfileId,
  PROFILE_CATEGORIES,
  PenHolderConfig,
  PrintStats,
  ProfileCategory,
  TEXT_COLOR_PRESETS,
} from '../types';
import { SavedDesignPreset } from '../utils/sharePreset';
import {
  AlertTriangle,
  Bookmark,
  Camera,
  CheckCircle2,
  Copy,
  Download,
  Package,
  RotateCcw,
  Trash2,
} from 'lucide-react';

export type InspectorTabId = 'model' | 'label' | 'colors' | 'print';

interface InspectorPanelProps {
  config: PenHolderConfig;
  stats: PrintStats | null;
  activeTab: InspectorTabId;
  onTabChange: (tab: InspectorTabId) => void;
  highlightedHex: string | null;
  savedPresets: SavedDesignPreset[];
  batchBusy: boolean;
  onChange: (patch: Partial<PenHolderConfig>) => void;
  onSelectProfile: (profileId: HolderProfileId) => void;
  onReset: () => void;
  onExport: (mode: 'combined' | 'body' | 'text') => void;
  onExport3MF: () => void;
  onExportPNG: () => void;
  onExportBatch: (names: string[], format: 'stl' | '3mf') => void;
  onCopyShareLink: () => void;
  onSavePreset: (label: string) => void;
  onLoadPreset: (preset: SavedDesignPreset) => void;
  onDeletePreset: (id: string) => void;
}

function formatPrintTime(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function InspectorPanel({
  config,
  stats,
  activeTab,
  onTabChange,
  highlightedHex,
  savedPresets,
  batchBusy,
  onChange,
  onSelectProfile,
  onReset,
  onExport,
  onExport3MF,
  onExportPNG,
  onExportBatch,
  onCopyShareLink,
  onSavePreset,
  onDeletePreset,
  onLoadPreset,
}: InspectorPanelProps) {
  const [category, setCategory] = useState<ProfileCategory>('all');
  const [batchText, setBatchText] = useState('ALEX\nPRIYA\nMARCUS');
  const [batchFormat, setBatchFormat] = useState<'3mf' | 'stl'>('3mf');
  const [presetName, setPresetName] = useState('');

  const isAmber = config.theme === 'amber';
  const accentBg = isAmber ? 'bg-[#F59E0B] text-[#171104]' : 'bg-[#10B981] text-[#052418]';
  const accentBorder = isAmber ? 'border-[#F59E0B]' : 'border-[#10B981]';
  const accentText = isAmber ? 'text-[#F59E0B]' : 'text-[#10B981]';
  const accentSlider = isAmber ? 'accent-[#F59E0B]' : 'accent-[#10B981]';
  const surfaceBg = isAmber ? 'bg-[#151310]' : 'bg-[#11161E]';
  const borderCol = isAmber ? 'border-[#2A2622]' : 'border-[#21262D]';
  const inputBg = isAmber ? 'bg-[#1D1A16]' : 'bg-[#161B22]';
  const mutedText = isAmber ? 'text-[#9E9589]' : 'text-[#8B949E]';

  const currentProfile = HOLDER_PROFILES.find((p) => p.id === config.profile) ?? HOLDER_PROFILES[0];
  const activeBed = BUILD_PLATES.find((b) => b.id === config.buildPlateSize) ?? BUILD_PLATES[1];
  const currentPresetInfo = EXPORT_PRESETS.find((e) => e.id === config.exportPreset) ?? EXPORT_PRESETS[1];

  const colorSlots = stats?.colorSlots ?? [];
  const totalSlotTris = colorSlots.reduce((s, c) => s + c.triangleCount, 0) || 1;
  const hasOverrides = Object.keys(config.colorOverrides).length > 0;
  const parsedBatchNames = batchText
    .split(/[\n,;]+/)
    .map((n) => n.trim())
    .filter((n) => n.length > 0);

  const handleSlotColorChange = (sourceHex: string, nextHex: string) => {
    const key = sourceHex.toUpperCase();
    onChange({
      colorOverrides: {
        ...config.colorOverrides,
        [key]: nextHex.toUpperCase(),
      },
    });
  };

  const handleSaveCurrentPreset = () => {
    const fallback = `${currentProfile.shortName}${config.customName.trim() ? ` · ${config.customName.trim().toUpperCase()}` : ''}`;
    onSavePreset(presetName.trim() || fallback);
    setPresetName('');
  };

  return (
    <aside
      className={`flex h-full w-full flex-col border-l ${surfaceBg} ${borderCol} text-[#E6EDF3]`}
      aria-label="Model customizer"
    >
      {/* Compact section tabs */}
      <div className={`grid grid-cols-4 border-b ${borderCol}`}>
        {([
          { id: 'model', label: 'Model' },
          { id: 'label', label: 'Name' },
          { id: 'colors', label: 'Colors' },
          { id: 'print', label: 'Print' },
        ] as { id: InspectorTabId; label: string }[]).map((item) => {
          const active = activeTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => onTabChange(item.id)}
              className={`border-b-2 py-3 font-mono text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                active
                  ? `${accentBorder} ${accentText}`
                  : `border-transparent ${mutedText} hover:text-white`
              }`}
            >
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Scrollable controls area */}
      <div className="flex-1 overflow-y-auto px-5 py-5 space-y-6">
        {/* MODEL TAB */}
        {activeTab === 'model' && (
          <>
            <div>
              <div className="mb-3 flex items-baseline justify-between">
                <h2 className="text-sm font-semibold text-white">Hardware profile</h2>
                <span className={`font-mono text-xs ${mutedText} tabular-nums`}>
                  {category === 'all'
                    ? `${HOLDER_PROFILES.length} shapes`
                    : `${HOLDER_PROFILES.filter((p) => p.category === category).length} shapes`}
                </span>
              </div>

              <div className={`mb-3 flex flex-wrap gap-1 border ${borderCol} p-1 ${inputBg}`}>
                {PROFILE_CATEGORIES.map((cat) => {
                  const active = category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategory(cat.id)}
                      className={`px-2 py-1 font-mono text-[11px] transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active ? `${accentBg} font-medium` : `${mutedText} hover:text-white`
                      }`}
                    >
                      {cat.label}
                    </button>
                  );
                })}
              </div>

              <div className="grid max-h-[224px] grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
                {HOLDER_PROFILES.filter(
                  (p) => category === 'all' || p.category === category
                ).map((p) => {
                  const active = config.profile === p.id;
                  return (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onSelectProfile(p.id)}
                      title={p.name}
                      className={`border px-2.5 py-2 text-left transition-colors cursor-pointer ${
                        active
                          ? `${accentBorder} ${inputBg} text-white`
                          : `${borderCol} bg-transparent ${mutedText} hover:border-white/30 hover:text-white`
                      }`}
                    >
                      <span className="block text-xs font-medium leading-tight truncate">
                        {p.shortName}
                      </span>
                    </button>
                  );
                })}
              </div>
              <p className={`mt-3 text-xs leading-relaxed ${mutedText}`}>
                {currentProfile.description}
              </p>
            </div>

            <div className={`border-t pt-5 space-y-4 ${borderCol}`}>
              <h2 className="text-sm font-semibold text-white">Dimensions &amp; build plate</h2>

              <label className="block">
                <div className="mb-2 flex justify-between font-mono text-xs">
                  <span className={mutedText}>Overall scale</span>
                  <span className="text-white tabular-nums">{Math.round(config.scale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.8}
                  max={1.35}
                  step={0.05}
                  value={config.scale}
                  onChange={(e) => onChange({ scale: parseFloat(e.target.value) })}
                  className={`w-full ${accentSlider}`}
                />
              </label>

              {stats && (
                <div className={`grid grid-cols-3 border ${borderCol} divide-x ${borderCol} font-mono text-xs`}>
                  <div className="p-2.5 text-center">
                    <span className={`block text-[11px] ${mutedText}`}>Width</span>
                    <span className="mt-0.5 block text-white tabular-nums">{stats.widthMm} mm</span>
                  </div>
                  <div className="p-2.5 text-center">
                    <span className={`block text-[11px] ${mutedText}`}>Depth</span>
                    <span className="mt-0.5 block text-white tabular-nums">{stats.depthMm} mm</span>
                  </div>
                  <div className="p-2.5 text-center">
                    <span className={`block text-[11px] ${mutedText}`}>Height</span>
                    <span className="mt-0.5 block text-white tabular-nums">{stats.heightMm} mm</span>
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1.5 flex items-center justify-between font-mono text-[11px]">
                  <span className={mutedText}>Printer bed</span>
                  {stats && (
                    <span className={stats.fitsBuildPlate ? 'text-emerald-400' : 'text-red-400'}>
                      {stats.fitsBuildPlate ? `Fits ${activeBed.label}` : `Exceeds ${activeBed.label}`}
                    </span>
                  )}
                </div>
                <div className={`grid grid-cols-3 border ${borderCol} p-1 gap-1 ${inputBg}`}>
                  {BUILD_PLATES.map((plate) => {
                    const active = config.buildPlateSize === plate.id;
                    return (
                      <button
                        key={plate.id}
                        type="button"
                        onClick={() => onChange({ buildPlateSize: plate.id })}
                        title={plate.printers}
                        className={`py-1.5 font-mono text-[11px] transition-colors cursor-pointer ${
                          active ? `${accentBg} font-medium` : `${mutedText} hover:text-white`
                        }`}
                      >
                        {plate.label}
                      </button>
                    );
                  })}
                </div>
                <p className={`mt-1 text-[11px] ${mutedText}`}>{activeBed.printers}</p>
              </div>
            </div>

            <div className={`border-t pt-5 space-y-3.5 ${borderCol}`}>
              <h2 className="text-sm font-semibold text-white">Maker inspection tools</h2>

              <label className="block">
                <div className="mb-1.5 flex items-center justify-between font-mono text-xs">
                  <span className={mutedText}>Cross-section cutaway</span>
                  <span className="flex items-center gap-2 text-white tabular-nums">
                    {config.cutawayPct < 100 && (
                      <button
                        type="button"
                        onClick={() => onChange({ cutawayPct: 100 })}
                        className={`text-[11px] underline ${accentText} cursor-pointer`}
                      >
                        Full
                      </button>
                    )}
                    {config.cutawayPct}%
                  </span>
                </div>
                <input
                  type="range"
                  min={15}
                  max={100}
                  step={1}
                  value={config.cutawayPct}
                  onChange={(e) => onChange({ cutawayPct: parseInt(e.target.value, 10) })}
                  className={`w-full ${accentSlider}`}
                />
              </label>

              {([
                { key: 'showOverhangs', label: 'Overhang heatmap (>45° red)' },
                { key: 'showProps', label: 'Show desk pens & accessories' },
                { key: 'showLayerLines', label: 'FDM layer-line preview' },
                { key: 'showGrid', label: 'Millimeter build plate' },
                { key: 'autoOrbit', label: 'Slow turntable orbit' },
              ] as const).map((toggle) => (
                <label
                  key={toggle.key}
                  className="flex items-center justify-between gap-3 text-xs text-[#C9D1D9] cursor-pointer"
                >
                  <span>{toggle.label}</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config[toggle.key]}
                    onClick={() => onChange({ [toggle.key]: !config[toggle.key] })}
                    className={`relative h-5 w-9 shrink-0 transition-colors cursor-pointer ${
                      config[toggle.key]
                        ? isAmber
                          ? 'bg-[#F59E0B]'
                          : 'bg-[#10B981]'
                        : 'bg-[#30363D]'
                    }`}
                  >
                    <span
                      className={`block h-3.5 w-3.5 bg-white transition-transform ${
                        config[toggle.key] ? 'translate-x-[18px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </button>
                </label>
              ))}
              <p className={`text-[11px] ${mutedText}`}>
                Tip: Click any part on the 3D model to jump straight to its filament color slot.
              </p>
            </div>
          </>
        )}

        {/* NAME TAB */}
        {activeTab === 'label' && (
          <>
            <div>
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="custom-name-input" className="block text-sm font-semibold text-white">
                  Lower wall name <span className={`font-normal ${mutedText}`}>(optional)</span>
                </label>
                {config.customName.trim() && (
                  <button
                    type="button"
                    onClick={() => onChange({ customName: '' })}
                    className={`font-mono text-[11px] ${mutedText} hover:text-white underline cursor-pointer`}
                  >
                    Clear (no name)
                  </button>
                )}
              </div>
              <p className={`mt-1 text-xs ${mutedText}`}>
                Raised along the lower outer wall. Leave blank to export a clean generic holder with no text.
              </p>
              <input
                id="custom-name-input"
                type="text"
                maxLength={14}
                value={config.customName}
                onChange={(e) => onChange({ customName: e.target.value })}
                placeholder="Blank (generic holder)"
                className={`mt-3 w-full border ${borderCol} ${inputBg} px-3 py-2.5 font-mono text-sm uppercase tracking-wider text-white outline-none transition-colors ${
                  isAmber ? 'focus:border-[#F59E0B]' : 'focus:border-[#10B981]'
                }`}
              />
              <div className={`mt-1.5 flex justify-between font-mono text-[11px] ${mutedText}`}>
                <span>{config.customName.trim() ? 'A–Z, 0–9, _ - / & + >' : 'No name — generic mode active'}</span>
                <span className="tabular-nums">{config.customName.length}/14</span>
              </div>
            </div>

            <div className={`border-t pt-5 ${borderCol}`}>
              <h2 className="mb-3 text-sm font-semibold text-white">Nameplate style</h2>
              <div className={`grid grid-cols-2 border ${borderCol} p-1 gap-1 ${inputBg}`}>
                {([
                  { id: 'raised', label: 'Raised text' },
                  { id: 'framed', label: 'Framed plate' },
                ] as const).map((opt) => {
                  const active = config.labelStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ labelStyle: opt.id })}
                      className={`py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active ? `${accentBg}` : `${mutedText} hover:text-white`
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`border-t pt-5 ${borderCol}`}>
              <h2 className="mb-3 text-sm font-semibold text-white">Letter style</h2>
              <div className={`grid grid-cols-3 border ${borderCol} p-1 gap-1 ${inputBg}`}>
                {FONT_STYLE_OPTIONS.map((opt) => {
                  const active = config.fontStyle === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ fontStyle: opt.id })}
                      className={`py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active ? `${accentBg}` : `${mutedText} hover:text-white`
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`border-t pt-5 space-y-5 ${borderCol}`}>
              <h2 className="text-sm font-semibold text-white">Letter geometry</h2>

              <label className="block">
                <div className="mb-2 flex justify-between font-mono text-xs">
                  <span className={mutedText}>Text size</span>
                  <span className="text-white tabular-nums">{Math.round(config.textScale * 100)}%</span>
                </div>
                <input
                  type="range"
                  min={0.65}
                  max={1.25}
                  step={0.05}
                  value={config.textScale}
                  onChange={(e) => onChange({ textScale: parseFloat(e.target.value) })}
                  className={`w-full ${accentSlider}`}
                />
              </label>

              <label className="block">
                <div className="mb-2 flex justify-between font-mono text-xs">
                  <span className={mutedText}>Extrusion depth</span>
                  <span className="text-white tabular-nums">{config.textDepth.toFixed(1)} mm</span>
                </div>
                <input
                  type="range"
                  min={1.0}
                  max={4.0}
                  step={0.2}
                  value={config.textDepth}
                  onChange={(e) => onChange({ textDepth: parseFloat(e.target.value) })}
                  className={`w-full ${accentSlider}`}
                />
              </label>
            </div>
          </>
        )}

        {/* COLORS TAB */}
        {activeTab === 'colors' && (
          <>
            <div>
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Body filament</h2>
                <label className="flex items-center gap-2 font-mono text-xs cursor-pointer">
                  <span className={mutedText}>{config.bodyColor.toUpperCase()}</span>
                  <input
                    type="color"
                    aria-label="Custom body color"
                    value={config.bodyColor}
                    onChange={(e) => onChange({ bodyColor: e.target.value, colorOverrides: {} })}
                    className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
                  />
                </label>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {BODY_COLOR_PRESETS.map((c) => {
                  const active = config.bodyColor.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => onChange({ bodyColor: c.hex, colorOverrides: {} })}
                      title={c.name}
                      className={`group flex flex-col items-center gap-1.5 border p-1.5 transition-colors cursor-pointer ${
                        active ? accentBorder : `${borderCol} hover:border-white/30`
                      }`}
                    >
                      <span
                        className="h-6 w-full border border-white/10"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className={`text-[10px] leading-none truncate w-full text-center ${mutedText}`}>
                        {c.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`border-t pt-5 ${borderCol}`}>
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Name text color</h2>
                <label className="flex items-center gap-2 font-mono text-xs cursor-pointer">
                  <span className={mutedText}>{config.textColor.toUpperCase()}</span>
                  <input
                    type="color"
                    aria-label="Custom text color"
                    value={config.textColor}
                    onChange={(e) => onChange({ textColor: e.target.value, colorOverrides: {} })}
                    className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
                  />
                </label>
              </div>
              <div className="grid grid-cols-4 gap-2">
                {TEXT_COLOR_PRESETS.map((c) => {
                  const active = config.textColor.toLowerCase() === c.hex.toLowerCase();
                  return (
                    <button
                      key={c.hex}
                      type="button"
                      onClick={() => onChange({ textColor: c.hex, colorOverrides: {} })}
                      title={c.name}
                      className={`flex flex-col items-center gap-1.5 border p-1.5 transition-colors cursor-pointer ${
                        active ? accentBorder : `${borderCol} hover:border-white/30`
                      }`}
                    >
                      <span
                        className="h-6 w-full border border-white/10"
                        style={{ backgroundColor: c.hex }}
                      />
                      <span className={`text-[10px] leading-none truncate w-full text-center ${mutedText}`}>
                        {c.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`border-t pt-5 ${borderCol}`}>
              <div className="mb-2.5 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Trim &amp; accent detail</h2>
                <label className="flex items-center gap-2 font-mono text-xs cursor-pointer">
                  <span className={mutedText}>{config.accentColor.toUpperCase()}</span>
                  <input
                    type="color"
                    aria-label="Custom accent trim color"
                    value={config.accentColor}
                    onChange={(e) => onChange({ accentColor: e.target.value, colorOverrides: {} })}
                    className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
                  />
                </label>
              </div>
            </div>

            {/* Exported Filament Slots & 4-Color AMS/CFS Optimizer */}
            <div className={`border-t pt-5 space-y-3 ${borderCol}`}>
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-white">Filament slots</h2>
                <span className={`font-mono text-[11px] tabular-nums ${mutedText}`}>
                  {stats?.uniqueExportColors ?? colorSlots.length} exported
                </span>
              </div>

              <label className="flex items-center justify-between gap-3 text-xs text-[#C9D1D9] cursor-pointer">
                <span>Max 4 colors (AMS / CFS auto-merge)</span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={config.maxColors4}
                  onClick={() => onChange({ maxColors4: !config.maxColors4 })}
                  className={`relative h-5 w-9 shrink-0 transition-colors cursor-pointer ${
                    config.maxColors4
                      ? isAmber
                        ? 'bg-[#F59E0B]'
                        : 'bg-[#10B981]'
                      : 'bg-[#30363D]'
                  }`}
                >
                  <span
                    className={`block h-3.5 w-3.5 bg-white transition-transform ${
                      config.maxColors4 ? 'translate-x-[18px]' : 'translate-x-[3px]'
                    }`}
                  />
                </button>
              </label>

              {config.maxColors4 && stats && (stats.mergedFromColors ?? 0) > 4 && (
                <p className={`font-mono text-[11px] ${accentText}`}>
                  Merged {stats.mergedFromColors} colors down to 4 spools for AMS / CFS.
                </p>
              )}

              <div className="space-y-1.5">
                {colorSlots.map((slot) => {
                  const pct = Math.max(1, Math.round((slot.triangleCount / totalSlotTris) * 100));
                  const isHighlighted =
                    highlightedHex?.toUpperCase() === slot.sourceHex.toUpperCase();
                  const wasMerged =
                    slot.effectiveHex.toUpperCase() !== slot.sourceHex.toUpperCase();
                  return (
                    <div
                      key={slot.sourceHex}
                      className={`flex items-center justify-between gap-2 border px-2.5 py-1.5 text-xs ${
                        isHighlighted ? `${accentBorder} ${inputBg}` : borderCol
                      }`}
                    >
                      <div className="flex min-w-0 items-center gap-2">
                        <input
                          type="color"
                          aria-label={`Recolor ${slot.labels.join('/')} ${slot.sourceHex}`}
                          value={slot.effectiveHex}
                          onChange={(e) => handleSlotColorChange(slot.sourceHex, e.target.value)}
                          className="h-5 w-5 shrink-0 cursor-pointer border-0 bg-transparent p-0"
                        />
                        <div className="min-w-0">
                          <span className="block truncate font-mono text-[11px] text-white">
                            {slot.effectiveHex}
                            {wasMerged && (
                              <span className={`ml-1.5 ${mutedText}`}>← {slot.sourceHex}</span>
                            )}
                          </span>
                          <span className={`block text-[10px] ${mutedText}`}>
                            {slot.labels.join(' · ')} · {pct}%
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {hasOverrides && (
                <button
                  type="button"
                  onClick={() => onChange({ colorOverrides: {} })}
                  className={`font-mono text-[11px] underline ${mutedText} hover:text-white cursor-pointer`}
                >
                  Reset individual part colors
                </button>
              )}
            </div>

            <div className={`border-t pt-5 ${borderCol}`}>
              <h2 className="mb-3 text-sm font-semibold text-white">Material finish</h2>
              <div className={`grid grid-cols-3 border ${borderCol} p-1 gap-1 ${inputBg}`}>
                {FINISH_OPTIONS.map((opt) => {
                  const active = config.finish === opt.id;
                  return (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => onChange({ finish: opt.id })}
                      className={`py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        active ? accentBg : `${mutedText} hover:text-white`
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className={`border-t pt-5 ${borderCol}`}>
              <h2 className="mb-3 text-sm font-semibold text-white">Workspace theme</h2>
              <div className={`grid grid-cols-2 border ${borderCol} p-1 gap-1 ${inputBg}`}>
                <button
                  type="button"
                  onClick={() => onChange({ theme: 'amber' })}
                  className={`py-2 font-mono text-xs transition-colors cursor-pointer ${
                    config.theme === 'amber'
                      ? 'bg-[#F59E0B] text-[#171104] font-medium'
                      : `${mutedText} hover:text-white`
                  }`}
                >
                  Amber CAD
                </button>
                <button
                  type="button"
                  onClick={() => onChange({ theme: 'emerald' })}
                  className={`py-2 font-mono text-xs transition-colors cursor-pointer ${
                    config.theme === 'emerald'
                      ? 'bg-[#10B981] text-[#052418] font-medium'
                      : `${mutedText} hover:text-white`
                  }`}
                >
                  Emerald CLI
                </button>
              </div>
            </div>
          </>
        )}

        {/* PRINT / EXPORT TAB */}
        {activeTab === 'print' && (
          <>
            {/* Cost & Print Estimator */}
            <div>
              <h2 className="text-sm font-semibold text-white">Print &amp; cost estimator</h2>
              {stats && (
                <dl className={`mt-3 divide-y ${borderCol} border ${borderCol} text-xs`}>
                  <div className="flex justify-between px-3 py-2">
                    <dt className={mutedText}>Dimensions</dt>
                    <dd className="font-mono text-white tabular-nums">
                      {stats.widthMm} × {stats.depthMm} × {stats.heightMm} mm
                    </dd>
                  </div>
                  <div className="flex justify-between px-3 py-2">
                    <dt className={mutedText}>Weight / Time</dt>
                    <dd className="font-mono text-white tabular-nums">
                      {stats.weightGrams} g · {formatPrintTime(stats.estimatedMinutes)}
                    </dd>
                  </div>
                  <div className="flex justify-between px-3 py-2">
                    <dt className={mutedText}>Est. filament cost</dt>
                    <dd className={`font-mono font-semibold tabular-nums ${accentText}`}>
                      ${stats.estimatedCostUsd.toFixed(2)}
                    </dd>
                  </div>
                  <div className="flex justify-between px-3 py-2">
                    <dt className={mutedText}>Triangles / Volume</dt>
                    <dd className="font-mono text-white tabular-nums">
                      {stats.triangleCount.toLocaleString()} · {stats.volumeCm3} cm³
                    </dd>
                  </div>
                </dl>
              )}

              <div className="mt-3 grid grid-cols-3 gap-2 font-mono text-[11px]">
                <label className="block">
                  <span className={`mb-1 block ${mutedText}`}>$/kg</span>
                  <input
                    type="number"
                    min={5}
                    max={150}
                    step={1}
                    value={config.filamentPricePerKg}
                    onChange={(e) =>
                      onChange({ filamentPricePerKg: Math.max(1, Number(e.target.value) || 22) })
                    }
                    className={`w-full border ${borderCol} ${inputBg} px-2 py-1.5 text-white outline-none`}
                  />
                </label>
                <label className="block">
                  <span className={`mb-1 block ${mutedText}`}>Infill %</span>
                  <select
                    value={config.infillPct}
                    onChange={(e) => onChange({ infillPct: Number(e.target.value) })}
                    className={`w-full border ${borderCol} ${inputBg} px-1.5 py-1.5 text-white outline-none`}
                  >
                    <option value={10}>10%</option>
                    <option value={15}>15%</option>
                    <option value={20}>20%</option>
                    <option value={30}>30%</option>
                    <option value={50}>50%</option>
                    <option value={100}>100%</option>
                  </select>
                </label>
                <label className="block">
                  <span className={`mb-1 block ${mutedText}`}>Layer</span>
                  <select
                    value={config.layerHeightMm}
                    onChange={(e) => onChange({ layerHeightMm: Number(e.target.value) })}
                    className={`w-full border ${borderCol} ${inputBg} px-1.5 py-1.5 text-white outline-none`}
                  >
                    <option value={0.12}>0.12</option>
                    <option value={0.16}>0.16</option>
                    <option value={0.2}>0.20</option>
                    <option value={0.28}>0.28</option>
                  </select>
                </label>
              </div>
            </div>

            {/* Mesh Health & Printability Check */}
            {stats?.meshHealth && (
              <div className={`border-t pt-5 space-y-2.5 ${borderCol}`}>
                <h2 className="text-sm font-semibold text-white">Printability check</h2>
                <div className={`border ${borderCol} ${inputBg} p-3 space-y-1.5 font-mono text-[11px]`}>
                  <div className="flex items-center justify-between">
                    <span className="flex items-center gap-1.5 text-white">
                      {stats.meshHealth.isWatertight ? (
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" aria-hidden="true" />
                      ) : (
                        <AlertTriangle className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                      )}
                      {stats.meshHealth.isWatertight ? 'Watertight manifold' : 'Minor open edges detected'}
                    </span>
                    <span className={mutedText}>
                      {stats.meshHealth.openEdges} open · {stats.meshHealth.nonManifoldEdges} NM
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={stats.meshHealth.needsSupports ? 'text-amber-300' : 'text-emerald-400'}>
                      {stats.meshHealth.needsSupports ? 'Tree supports recommended' : 'Support-friendly'}
                    </span>
                    <span className={mutedText}>
                      {stats.meshHealth.overhangPct}% steep (&gt;45°)
                    </span>
                  </div>
                  <div className="flex items-center justify-between">
                    <span className={stats.fitsBuildPlate ? 'text-emerald-400' : 'text-red-400'}>
                      {stats.fitsBuildPlate
                        ? `Fits ${activeBed.label} build plate`
                        : `Exceeds ${activeBed.label} build plate`}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onChange({ showOverhangs: !config.showOverhangs });
                      }}
                      className={`underline ${accentText} cursor-pointer`}
                    >
                      {config.showOverhangs ? 'Hide heatmap' : 'Show heatmap'}
                    </button>
                  </div>
                </div>
              </div>
            )}

            {/* Target Slicer Profile & Multi-Color Exports */}
            <div className={`border-t pt-5 space-y-2.5 ${borderCol}`}>
              <h2 className="text-sm font-semibold text-white">Multi-color &amp; STL exports</h2>

              <div className={`grid grid-cols-3 border ${borderCol} p-1 gap-1 ${inputBg}`}>
                {EXPORT_PRESETS.map((preset) => {
                  const active = config.exportPreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => onChange({ exportPreset: preset.id })}
                      className={`py-1.5 px-1 font-mono text-[10px] leading-tight transition-colors cursor-pointer ${
                        active ? `${accentBg} font-semibold` : `${mutedText} hover:text-white`
                      }`}
                    >
                      {preset.label}
                    </button>
                  );
                })}
              </div>
              <p className={`text-[11px] ${mutedText}`}>{currentPresetInfo.hint}</p>

              {config.exportPreset !== 'standard' && (
                <label className="flex items-center justify-between gap-3 pt-1 text-xs text-[#C9D1D9] cursor-pointer">
                  <span>Embed 3D preview thumbnail</span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={config.embedThumbnail}
                    onClick={() => onChange({ embedThumbnail: !config.embedThumbnail })}
                    className={`relative h-5 w-9 shrink-0 transition-colors cursor-pointer ${
                      config.embedThumbnail
                        ? isAmber
                          ? 'bg-[#F59E0B]'
                          : 'bg-[#10B981]'
                        : 'bg-[#30363D]'
                    }`}
                  >
                    <span
                      className={`block h-3.5 w-3.5 bg-white transition-transform ${
                        config.embedThumbnail ? 'translate-x-[18px]' : 'translate-x-[3px]'
                      }`}
                    />
                  </button>
                </label>
              )}

              <button
                type="button"
                onClick={onExport3MF}
                className={`mt-1 flex w-full items-center justify-center gap-2 py-2.5 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer ${accentBg}`}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download Multi-Color 3MF
              </button>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onExport('combined')}
                  className={`border ${borderCol} py-2 font-mono text-xs text-[#E6EDF3] hover:border-white/40 cursor-pointer`}
                >
                  Combined STL
                </button>
                <button
                  type="button"
                  onClick={onExportPNG}
                  className={`flex items-center justify-center gap-1.5 border ${borderCol} py-2 font-mono text-xs text-[#E6EDF3] hover:border-white/40 cursor-pointer`}
                >
                  <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                  PNG Card
                </button>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onExport('body')}
                  className={`border ${borderCol} py-2 font-mono text-xs text-[#E6EDF3] hover:border-white/40 cursor-pointer`}
                >
                  Body only STL
                </button>
                <button
                  type="button"
                  disabled={!config.customName.trim()}
                  onClick={() => onExport('text')}
                  className={`border ${borderCol} py-2 font-mono text-xs transition-colors ${
                    config.customName.trim()
                      ? 'text-[#E6EDF3] hover:border-white/40 cursor-pointer'
                      : `${mutedText} opacity-45 cursor-not-allowed`
                  }`}
                >
                  Name only STL
                </button>
              </div>
            </div>

            {/* Batch Team / Classroom Exporter */}
            <div className={`border-t pt-5 space-y-2.5 ${borderCol}`}>
              <div className="flex items-center justify-between">
                <h2 className="text-sm font-semibold text-white">Batch pack (.ZIP)</h2>
                <div className={`flex border ${borderCol} ${inputBg} font-mono text-[10px]`}>
                  <button
                    type="button"
                    onClick={() => setBatchFormat('3mf')}
                    className={`px-2 py-1 cursor-pointer ${
                      batchFormat === '3mf' ? accentBg : mutedText
                    }`}
                  >
                    3MF
                  </button>
                  <button
                    type="button"
                    onClick={() => setBatchFormat('stl')}
                    className={`px-2 py-1 cursor-pointer ${
                      batchFormat === 'stl' ? accentBg : mutedText
                    }`}
                  >
                    STL
                  </button>
                </div>
              </div>
              <p className={`text-[11px] ${mutedText}`}>
                Paste names (one per line or comma-separated) to download up to 40 personalized holders at once.
              </p>
              <textarea
                rows={3}
                value={batchText}
                onChange={(e) => setBatchText(e.target.value)}
                placeholder={'DR_SARA\nDR_ALI\nDR_CHEN'}
                className={`w-full border ${borderCol} ${inputBg} px-2.5 py-2 font-mono text-xs uppercase text-white outline-none ${
                  isAmber ? 'focus:border-[#F59E0B]' : 'focus:border-[#10B981]'
                }`}
              />
              <button
                type="button"
                disabled={batchBusy || parsedBatchNames.length === 0}
                onClick={() => onExportBatch(parsedBatchNames, batchFormat)}
                className={`flex w-full items-center justify-center gap-2 border ${borderCol} py-2 font-mono text-xs text-white hover:border-white/40 disabled:opacity-45 cursor-pointer`}
              >
                <Package className="h-3.5 w-3.5" aria-hidden="true" />
                {batchBusy
                  ? 'Building ZIP...'
                  : `Export ${Math.min(40, parsedBatchNames.length)} ${batchFormat.toUpperCase()}s (.ZIP)`}
              </button>
            </div>

            {/* Save Favorites & Share Link */}
            <div className={`border-t pt-5 space-y-2.5 ${borderCol}`}>
              <h2 className="text-sm font-semibold text-white">Save &amp; share</h2>
              <button
                type="button"
                onClick={onCopyShareLink}
                className={`flex w-full items-center justify-center gap-2 border ${borderCol} py-2 font-mono text-xs text-[#E6EDF3] hover:border-white/40 cursor-pointer`}
              >
                <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                Copy shareable design link
              </button>

              <div className="flex gap-1.5">
                <input
                  type="text"
                  maxLength={32}
                  value={presetName}
                  onChange={(e) => setPresetName(e.target.value)}
                  placeholder="Preset label (optional)"
                  className={`flex-1 border ${borderCol} ${inputBg} px-2.5 py-1.5 font-mono text-xs text-white outline-none`}
                />
                <button
                  type="button"
                  onClick={handleSaveCurrentPreset}
                  className={`inline-flex items-center gap-1 border ${borderCol} px-3 py-1.5 font-mono text-xs text-white hover:border-white/40 cursor-pointer`}
                >
                  <Bookmark className="h-3.5 w-3.5" aria-hidden="true" />
                  Save
                </button>
              </div>

              {savedPresets.length > 0 && (
                <div className="space-y-1.5 pt-1">
                  {savedPresets.map((preset) => (
                    <div
                      key={preset.id}
                      className={`flex items-center justify-between gap-2 border ${borderCol} ${inputBg} px-2.5 py-1.5`}
                    >
                      <button
                        type="button"
                        onClick={() => onLoadPreset(preset)}
                        className="min-w-0 flex-1 text-left font-mono text-[11px] text-white truncate hover:underline cursor-pointer"
                      >
                        {preset.name}
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePreset(preset.id)}
                        aria-label={`Delete preset ${preset.name}`}
                        className={`${mutedText} hover:text-red-400 cursor-pointer`}
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </>
        )}
      </div>

      {/* Pinned action footer */}
      <div className={`border-t ${borderCol} p-4 space-y-2`}>
        {stats && (
          <div className={`flex items-center justify-between font-mono text-[11px] ${mutedText}`}>
            <span className="tabular-nums">{stats.widthMm}×{stats.depthMm}×{stats.heightMm} mm</span>
            <span className="tabular-nums">
              {stats.weightGrams} g · ${stats.estimatedCostUsd.toFixed(2)} · {formatPrintTime(stats.estimatedMinutes)}
            </span>
          </div>
        )}
        <div className="flex gap-2">
          <button
            type="button"
            onClick={onReset}
            aria-label="Reset settings"
            title="Reset settings"
            className={`flex items-center justify-center border ${borderCol} px-3 py-2.5 text-[#8B949E] hover:border-white/40 hover:text-white cursor-pointer`}
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
          <button
            type="button"
            onClick={() => onExport('combined')}
            className={`flex items-center justify-center border ${borderCol} px-3 py-2.5 font-mono text-xs text-[#E6EDF3] hover:border-white/40 whitespace-nowrap cursor-pointer`}
          >
            STL
          </button>
          <button
            type="button"
            onClick={onExport3MF}
            className={`flex flex-1 items-center justify-center gap-2 py-2.5 text-xs font-semibold transition-opacity hover:opacity-90 whitespace-nowrap cursor-pointer ${accentBg}`}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export 3MF
          </button>
        </div>
      </div>
    </aside>
  );
}
