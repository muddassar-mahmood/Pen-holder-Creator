import { useCallback, useEffect, useRef, useState } from 'react';
import { Download, PanelRightClose, PanelRightOpen, SlidersHorizontal, X } from 'lucide-react';
import {
  CameraPresetId,
  DEFAULT_CONFIG,
  HOLDER_PROFILES,
  HolderProfileId,
  PenHolderConfig,
  PrintStats,
} from './types';
import { Viewport3D, Viewport3DHandle } from './components/Viewport3D';
import { InspectorPanel } from './components/InspectorPanel';

const STORAGE_KEY = 'penforge-config-v1';

function loadConfig(): PenHolderConfig {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return DEFAULT_CONFIG;
    const parsed = JSON.parse(raw) as Partial<PenHolderConfig>;
    return { ...DEFAULT_CONFIG, ...parsed };
  } catch {
    return DEFAULT_CONFIG;
  }
}

export default function App() {
  const [config, setConfig] = useState<PenHolderConfig>(loadConfig);
  const [stats, setStats] = useState<PrintStats | null>(null);
  const [activePreset, setActivePreset] = useState<CameraPresetId>('iso');
  const [inspectorOpen, setInspectorOpen] = useState(true);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toast, setToast] = useState<string | null>(null);

  const viewportRef = useRef<Viewport3DHandle>(null);
  const toastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch {
      // Ignore storage quota errors
    }
  }, [config]);

  const showToast = useCallback((message: string) => {
    setToast(message);
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 3200);
  }, []);

  const handlePatch = useCallback((patch: Partial<PenHolderConfig>) => {
    setConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleSelectProfile = useCallback((profileId: HolderProfileId) => {
    const meta = HOLDER_PROFILES.find((p) => p.id === profileId);
    if (!meta) return;
    setConfig((prev) => ({
      ...prev,
      profile: profileId,
      bodyColor: meta.defaultBodyColor,
      textColor: meta.defaultTextColor,
      accentColor: meta.defaultAccentColor,
      customName: prev.customName,
    }));
    setActivePreset('iso');
    window.setTimeout(() => {
      viewportRef.current?.setCameraPreset('iso');
    }, 30);
  }, []);

  const handleReset = useCallback(() => {
    setConfig(DEFAULT_CONFIG);
    setActivePreset('iso');
    viewportRef.current?.setCameraPreset('iso');
    showToast('Reset to default Server Rack configuration');
  }, [showToast]);

  const handleCameraPreset = useCallback((preset: CameraPresetId) => {
    setActivePreset(preset);
    viewportRef.current?.setCameraPreset(preset);
  }, []);

  const handleExport = useCallback(
    (mode: 'combined' | 'body' | 'text') => {
      if (mode === 'text' && !config.customName.trim()) {
        showToast('Enter a name first to export a Name-only STL');
        return;
      }
      const result = viewportRef.current?.exportSTL(mode);
      if (!result) return;
      const kb = Math.max(1, Math.round(result.bytes / 1024));
      showToast(`Exported ${result.filename} (${kb} KB)`);
    },
    [config.customName, showToast]
  );

  const handleExport3MF = useCallback(async () => {
    const result = await viewportRef.current?.export3MF();
    if (!result) return;
    const kb = Math.max(1, Math.round(result.bytes / 1024));
    showToast(`Exported ${result.filename} (${result.colorCount} colors · ${kb} KB)`);
  }, [showToast]);

  const isAmber = config.theme === 'amber';
  const rootBg = isAmber ? 'bg-[#11100E]' : 'bg-[#0D1117]';
  const borderCol = isAmber ? 'border-[#2A2622]' : 'border-[#21262D]';
  const headerBg = isAmber ? 'bg-[#11100E]' : 'bg-[#0D1117]';
  const accentBtn = isAmber
    ? 'bg-[#F59E0B] text-[#171104] hover:bg-[#FBBF24]'
    : 'bg-[#10B981] text-[#052418] hover:bg-[#34D399]';
  const activeText = isAmber ? 'text-[#F59E0B]' : 'text-[#10B981]';
  const mutedText = isAmber ? 'text-[#9E9589]' : 'text-[#8B949E]';

  const currentProfile = HOLDER_PROFILES.find((p) => p.id === config.profile) ?? HOLDER_PROFILES[0];

  return (
    <div className={`flex h-full w-full flex-col overflow-hidden ${rootBg} text-[#E6EDF3] ${isAmber ? '' : 'theme-emerald'}`}>
      {/* Strict 3-zone top bar contract */}
      <header
        className={`flex h-14 shrink-0 items-center justify-between gap-8 border-b ${borderCol} ${headerBg} px-5 lg:px-6`}
      >
        {/* Zone 1: Single text element wordmark */}
        <span className="font-mono text-base font-semibold tracking-tight text-white whitespace-nowrap shrink-0">
          PenForge
        </span>

        {/* Zone 2: Concise camera preset nav links */}
        <nav className="hidden md:flex items-center gap-6 text-xs font-mono" aria-label="Camera views">
          {([
            { id: 'iso', label: 'Isometric' },
            { id: 'front', label: 'Front' },
            { id: 'side', label: 'Side' },
            { id: 'top', label: 'Top' },
          ] as { id: CameraPresetId; label: string }[]).map((view) => (
            <button
              key={view.id}
              type="button"
              onClick={() => handleCameraPreset(view.id)}
              className={`border-b py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                activePreset === view.id
                  ? `${isAmber ? 'border-[#F59E0B]' : 'border-[#10B981]'} ${activeText}`
                  : `border-transparent ${mutedText} hover:text-white`
              }`}
            >
              {view.label}
            </button>
          ))}
        </nav>

        {/* Zone 3: Primary actions */}
        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => handleExport('combined')}
            className={`inline-flex items-center border ${borderCol} px-3 py-2 font-mono text-xs ${mutedText} hover:text-white transition-colors whitespace-nowrap shrink-0 cursor-pointer`}
          >
            STL
          </button>
          <button
            type="button"
            onClick={handleExport3MF}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${accentBtn}`}
          >
            <Download className="h-3.5 w-3.5" aria-hidden="true" />
            Export 3MF
          </button>
        </div>
      </header>

      {/* Main split studio workspace */}
      <div className="relative flex flex-1 min-h-0 overflow-hidden">
        {/* Unobstructed 3D Viewport */}
        <main className="relative flex-1 min-w-0 h-full">
          <Viewport3D
            ref={viewportRef}
            config={config}
            onStatsChange={setStats}
            activePreset={activePreset}
          />

          {/* Quiet bottom-left model label (no pills, no backdrop blur over WebGL) */}
          <div className="pointer-events-none absolute bottom-[max(1rem,env(safe-area-inset-bottom))] left-5 z-10 select-none">
            <p className="font-mono text-xs text-white/90">{currentProfile.name}</p>
            <p className={`mt-0.5 font-mono text-[11px] ${mutedText}`}>
              Drag to orbit · Scroll to zoom · Right-drag to pan
            </p>
          </div>

          {/* Desktop panel collapse toggle */}
          <button
            type="button"
            onClick={() => setInspectorOpen((v) => !v)}
            aria-label={inspectorOpen ? 'Hide customize panel' : 'Show customize panel'}
            className={`hidden lg:flex items-center gap-1.5 border ${
              inspectorOpen ? borderCol : isAmber ? 'border-[#F59E0B]' : 'border-[#10B981]'
            } ${headerBg} absolute right-4 top-4 z-20 px-2.5 py-1.5 font-mono text-xs ${
              inspectorOpen ? mutedText : 'text-white'
            } hover:text-white transition-colors cursor-pointer`}
          >
            {inspectorOpen ? (
              <PanelRightClose className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <>
                <PanelRightOpen className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Customize</span>
              </>
            )}
          </button>

          {/* Mobile & tablet customize drawer trigger (top-right above the fold) */}
          <button
            type="button"
            onClick={() => setMobileOpen(true)}
            className={`lg:hidden flex items-center gap-1.5 border ${
              isAmber ? 'border-[#F59E0B]' : 'border-[#10B981]'
            } ${headerBg} absolute right-4 top-4 z-20 px-3 py-2 font-mono text-xs font-medium text-white cursor-pointer`}
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
            Customize
          </button>

          {/* Export toast feedback */}
          {toast && (
            <div
              role="status"
              aria-live="polite"
              className={`absolute left-1/2 top-4 -translate-x-1/2 border ${
                isAmber ? 'border-[#F59E0B] bg-[#1D1912]' : 'border-[#10B981] bg-[#0F201B]'
              } px-4 py-2 font-mono text-xs text-white whitespace-nowrap`}
            >
              {toast}
            </div>
          )}
        </main>

        {/* Desktop docked right inspector rail (does NOT overlap the 3D canvas) */}
        {inspectorOpen && (
          <div className="hidden lg:block h-full w-[312px] shrink-0">
            <InspectorPanel
              config={config}
              stats={stats}
              onChange={handlePatch}
              onSelectProfile={handleSelectProfile}
              onReset={handleReset}
              onExport={handleExport}
              onExport3MF={handleExport3MF}
            />
          </div>
        )}

        {/* Mobile slide-over inspector drawer */}
        {mobileOpen && (
          <div className="fixed inset-0 z-40 flex justify-end lg:hidden">
            <div
              className="fixed inset-0 bg-black/70"
              onClick={() => setMobileOpen(false)}
              aria-hidden="true"
            />
            <div className="relative z-10 flex h-full w-[min(92vw,340px)] flex-col">
              <div className={`flex items-center justify-between border-b border-l ${borderCol} ${headerBg} px-4 py-3`}>
                <span className="font-mono text-xs font-semibold text-white">Customizer</span>
                <button
                  type="button"
                  onClick={() => setMobileOpen(false)}
                  aria-label="Close customizer"
                  className={`${mutedText} hover:text-white cursor-pointer`}
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
              <div className="flex-1 min-h-0">
                <InspectorPanel
                  config={config}
                  stats={stats}
                  onChange={handlePatch}
                  onSelectProfile={handleSelectProfile}
                  onReset={handleReset}
                  onExport={handleExport}
                  onExport3MF={handleExport3MF}
                />
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
