import { useState } from 'react';
import {
  BODY_COLOR_PRESETS,
  FINISH_OPTIONS,
  HOLDER_PROFILES,
  HolderProfileId,
  PROFILE_CATEGORIES,
  PenHolderConfig,
  PrintStats,
  ProfileCategory,
  TEXT_COLOR_PRESETS,
} from '../types';
import { Download, RotateCcw } from 'lucide-react';

interface InspectorPanelProps {
  config: PenHolderConfig;
  stats: PrintStats | null;
  onChange: (patch: Partial<PenHolderConfig>) => void;
  onSelectProfile: (profileId: HolderProfileId) => void;
  onReset: () => void;
  onExport: (mode: 'combined' | 'body' | 'text') => void;
  onExport3MF: () => void;
}

type TabId = 'model' | 'label' | 'colors' | 'print';

function formatPrintTime(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export function InspectorPanel({
  config,
  stats,
  onChange,
  onSelectProfile,
  onReset,
  onExport,
  onExport3MF,
}: InspectorPanelProps) {
  const [tab, setTab] = useState<TabId>('model');
  const [category, setCategory] = useState<ProfileCategory>('all');
  const isAmber = config.theme === 'amber';

  const accentBg = isAmber ? 'bg-[#F59E0B] text-[#171104]' : 'bg-[#10B981] text-[#052418]';
  const accentBorder = isAmber ? 'border-[#F59E0B]' : 'border-[#10B981]';
  const accentText = isAmber ? 'text-[#F59E0B]' : 'text-[#10B981]';
  const surfaceBg = isAmber ? 'bg-[#151310]' : 'bg-[#11161E]';
  const borderCol = isAmber ? 'border-[#2A2622]' : 'border-[#21262D]';
  const inputBg = isAmber ? 'bg-[#1D1A16]' : 'bg-[#161B22]';
  const mutedText = isAmber ? 'text-[#9E9589]' : 'text-[#8B949E]';

  const currentProfile = HOLDER_PROFILES.find((p) => p.id === config.profile) ?? HOLDER_PROFILES[0];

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
        ] as { id: TabId; label: string }[]).map((item) => {
          const active = tab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setTab(item.id)}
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
        {tab === 'model' && (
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

              {/* Clean category filter row */}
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

              <div className="grid max-h-[248px] grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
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
              <h2 className="text-sm font-semibold text-white">Dimensions</h2>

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
                  className="w-full accent-[#F59E0B]"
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
            </div>

            <div className={`border-t pt-5 space-y-3 ${borderCol}`}>
              <h2 className="text-sm font-semibold text-white">Viewport options</h2>
              {([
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
            </div>
          </>
        )}

        {/* NAME TAB */}
        {tab === 'label' && (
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
                  className="w-full accent-[#F59E0B]"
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
                  className="w-full accent-[#F59E0B]"
                />
              </label>
            </div>
          </>
        )}

        {/* COLORS TAB */}
        {tab === 'colors' && (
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
                    onChange={(e) => onChange({ bodyColor: e.target.value })}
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
                      onClick={() => onChange({ bodyColor: c.hex })}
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
                    onChange={(e) => onChange({ textColor: e.target.value })}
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
                      onClick={() => onChange({ textColor: c.hex })}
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
                    onChange={(e) => onChange({ accentColor: e.target.value })}
                    className="h-6 w-6 cursor-pointer border-0 bg-transparent p-0"
                  />
                </label>
              </div>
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
        {tab === 'print' && (
          <>
            <div>
              <h2 className="text-sm font-semibold text-white">Estimated print specs</h2>
              <p className={`mt-1 text-xs ${mutedText}`}>
                Computed from the printable mesh (desk pens excluded). Exported Z-up in millimeters.
              </p>

              {stats && (
                <dl className={`mt-4 divide-y ${borderCol} border ${borderCol} text-xs`}>
                  <div className="flex justify-between px-3.5 py-2.5">
                    <dt className={mutedText}>Dimensions</dt>
                    <dd className="font-mono text-white tabular-nums">
                      {stats.widthMm} × {stats.depthMm} × {stats.heightMm} mm
                    </dd>
                  </div>
                  <div className="flex justify-between px-3.5 py-2.5">
                    <dt className={mutedText}>Volume</dt>
                    <dd className="font-mono text-white tabular-nums">{stats.volumeCm3} cm³</dd>
                  </div>
                  <div className="flex justify-between px-3.5 py-2.5">
                    <dt className={mutedText}>Est. PLA weight</dt>
                    <dd className="font-mono text-white tabular-nums">{stats.weightGrams} g</dd>
                  </div>
                  <div className="flex justify-between px-3.5 py-2.5">
                    <dt className={mutedText}>Est. print time</dt>
                    <dd className="font-mono text-white tabular-nums">
                      {formatPrintTime(stats.estimatedMinutes)}
                    </dd>
                  </div>
                  <div className="flex justify-between px-3.5 py-2.5">
                    <dt className={mutedText}>Triangles</dt>
                    <dd className="font-mono text-white tabular-nums">
                      {stats.triangleCount.toLocaleString()}
                    </dd>
                  </div>
                </dl>
              )}
            </div>

            <div className={`border-t pt-5 space-y-2.5 ${borderCol}`}>
              <h2 className="text-sm font-semibold text-white">Multi-color &amp; STL exports</h2>
              <p className={`text-xs leading-relaxed ${mutedText}`}>
                Export a single multi-color 3MF with all colors preserved for Bambu Studio, OrcaSlicer, PrusaSlicer &amp; Cura, or download raw STL meshes.
              </p>

              <button
                type="button"
                onClick={onExport3MF}
                className={`mt-2 flex w-full items-center justify-center gap-2 py-2.5 text-xs font-semibold transition-opacity hover:opacity-90 cursor-pointer ${accentBg}`}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download Multi-Color 3MF
              </button>

              <button
                type="button"
                onClick={() => onExport('combined')}
                className={`flex w-full items-center justify-center gap-2 border ${borderCol} py-2 font-mono text-xs text-[#E6EDF3] hover:border-white/40 cursor-pointer`}
              >
                <Download className="h-3.5 w-3.5" aria-hidden="true" />
                Download Combined STL
              </button>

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

            <div className={`border-t pt-5 ${borderCol}`}>
              <h2 className="text-sm font-semibold text-white">Recommended slicer settings</h2>
              <ul className={`mt-2 space-y-1.5 font-mono text-xs ${mutedText}`}>
                <li>Layer height: 0.20 mm</li>
                <li>Walls / perimeters: 3</li>
                <li>Infill: 15% Gyroid</li>
                <li>Supports: None (flat base)</li>
              </ul>
            </div>
          </>
        )}
      </div>

      {/* Pinned action footer */}
      <div className={`border-t ${borderCol} p-4 space-y-2`}>
        {stats && (
          <div className={`flex items-center justify-between font-mono text-[11px] ${mutedText}`}>
            <span className="tabular-nums">{stats.widthMm}×{stats.depthMm}×{stats.heightMm} mm</span>
            <span className="tabular-nums">{stats.weightGrams} g · {formatPrintTime(stats.estimatedMinutes)}</span>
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
