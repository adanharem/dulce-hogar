import React, { useRef, useState } from 'react';
import {
  Candy,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
  Download,
  Home,
  Moon,
  Paintbrush,
  Sparkles,
  Sun,
  Trash2,
  Undo2,
  Upload,
} from 'lucide-react';
import type {
  ActiveToolMode,
  DecorCategory,
  DecorTypeId,
  HouseConfig,
  PipingTipStyle,
} from '../types/game';
import {
  ATMOSPHERES,
  CANDY_COLOR_PALETTE,
  DECOR_CATALOG,
  DOOR_STYLES,
  DOUGH_FLAVORS,
  HOUSE_STYLES,
  HOUSE_TEMPLATES,
  ICING_COLORS,
  ROOF_COLORS,
  ROOF_STYLES,
  SNOW_LEVELS,
  WINDOW_STYLES,
  YARD_BASES,
} from '../data/catalog';

interface ToolDockProps {
  houseConfig: HouseConfig;
  toolMode: ActiveToolMode;
  selectedDecorType: DecorTypeId;
  selectedDecorColor: string;
  icingColor: string;
  sprinkleColor: string;
  icingWidth: number;
  icingStyle: PipingTipStyle;
  mobileOpen: boolean;
  hideMobileBar?: boolean;
  onMobileOpenChange: (open: boolean) => void;
  onChangeHouseConfig: (patch: Partial<HouseConfig>) => void;
  onChangeToolMode: (mode: ActiveToolMode) => void;
  onSelectDecorCatalogItem: (type: DecorTypeId, defaultColor: string) => void;
  onChangeDecorColor: (color: string) => void;
  onChangeIcingColor: (color: string) => void;
  onChangeSprinkleColor: (color: string) => void;
  onChangeIcingWidth: (w: number) => void;
  onChangeIcingStyle: (s: PipingTipStyle) => void;
  onStartChipScatter: () => void;
  onUndoLastStroke: () => void;
  onClearAllDecor: () => void;
  onExportHouse: () => void;
  onImportHouse: (file: File) => void;
  mobileTopSlot?: React.ReactNode;
}

type TabId = 'house' | 'decor' | 'piping' | 'scene';

export const ToolDock: React.FC<ToolDockProps> = ({
  houseConfig,
  toolMode,
  selectedDecorType,
  selectedDecorColor,
  icingColor,
  sprinkleColor,
  icingWidth,
  icingStyle,
  mobileOpen,
  hideMobileBar = false,
  onMobileOpenChange,
  onChangeHouseConfig,
  onChangeToolMode,
  onSelectDecorCatalogItem,
  onChangeDecorColor,
  onChangeIcingColor,
  onChangeSprinkleColor,
  onChangeIcingWidth,
  onChangeIcingStyle,
  onStartChipScatter,
  onUndoLastStroke,
  onClearAllDecor,
  onExportHouse,
  onImportHouse,
  mobileTopSlot,
}) => {
  const [activeTab, setActiveTab] = useState<TabId>('decor');
  const [decorCategory, setDecorCategory] = useState<'all' | DecorCategory>('all');
  const [desktopCollapsed, setDesktopCollapsed] = useState(false);
  const backupInputRef = useRef<HTMLInputElement>(null);

  const filteredDecor =
    decorCategory === 'all'
      ? DECOR_CATALOG
      : DECOR_CATALOG.filter((d) => d.category === decorCategory);

  const tabs: Array<{ id: TabId; label: string; icon: React.ReactNode }> = [
    { id: 'house', label: 'Casita', icon: <Home className="h-4 w-4" /> },
    { id: 'decor', label: 'Dulces', icon: <Candy className="h-4 w-4" /> },
    { id: 'piping', label: 'Glaseado', icon: <Paintbrush className="h-4 w-4" /> },
    { id: 'scene', label: 'Ambiente', icon: <Sparkles className="h-4 w-4" /> },
  ];

  const handleTabClick = (id: TabId) => {
    if (activeTab === id) {
      onMobileOpenChange(!mobileOpen);
    } else {
      setActiveTab(id);
      onMobileOpenChange(true);
      setDesktopCollapsed(false);
    }
    if (id === 'piping') {
      if (icingStyle === 'chips') {
        onChangeIcingStyle('sprinkles');
      }
      onChangeToolMode('piping');
    } else if (id === 'decor' && toolMode === 'piping' && icingStyle !== 'chips') {
      onChangeToolMode('place');
    }
  };

  if (desktopCollapsed) {
    return (
      <button
        type="button"
        onClick={() => setDesktopCollapsed(false)}
        className="pointer-events-auto fixed left-4 top-20 z-20 hidden items-center gap-2 rounded-full border border-white/15 bg-[#1b0d12]/82 px-4 py-2.5 text-xs font-extrabold text-amber-100 shadow-xl backdrop-blur-md transition hover:bg-[#2a131b] md:flex"
      >
        <Sparkles className="h-4 w-4 text-amber-300" />
        Personalizar
        <ChevronRight className="h-4 w-4" />
      </button>
    );
  }

  return (
    <aside
      className={`pointer-events-none fixed inset-x-0 bottom-0 z-20 flex-col items-center gap-2 px-2.5 pb-[max(0.6rem,env(safe-area-inset-bottom))] md:inset-x-auto md:bottom-4 md:left-4 md:top-20 md:flex md:w-[316px] md:items-stretch md:gap-0 md:p-0 ${
        hideMobileBar ? 'hidden md:flex' : 'flex'
      }`}
    >
      {/* Mobile Action Pill sits cleanly ABOVE the bottom bar as a flex sibling (never overlaps!) */}
      {!mobileOpen && mobileTopSlot && (
        <div className="pointer-events-auto flex w-full justify-center md:hidden">
          {mobileTopSlot}
        </div>
      )}

      {/* Drawer / Panel Container */}
      <div
        className={`pointer-events-auto flex w-full flex-col overflow-hidden rounded-3xl border border-white/15 bg-[#1b0d12]/92 shadow-2xl backdrop-blur-xl transition-all duration-300 md:h-full md:bg-[#1b0d12]/84 ${
          mobileOpen ? 'max-h-[44vh] md:max-h-none' : 'hidden md:flex md:max-h-none'
        }`}
      >
        {/* Mobile Drawer Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-4 py-2 md:hidden">
          <span className="text-xs font-extrabold uppercase tracking-wider text-amber-200">
            {tabs.find((t) => t.id === activeTab)?.label}
          </span>
          <button
            type="button"
            onClick={() => onMobileOpenChange(false)}
            className="flex items-center gap-1 rounded-full bg-white/10 px-2.5 py-1 text-[11px] font-bold text-rose-100"
          >
            Listo
            <ChevronDown className="h-3.5 w-3.5" />
          </button>
        </div>

        {/* Desktop Header + Tabs */}
        <div className="hidden shrink-0 items-center justify-between border-b border-white/10 p-2 md:flex">
          <div className="grid flex-1 grid-cols-4 gap-1">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => handleTabClick(tab.id)}
                  className={`flex flex-col items-center justify-center gap-1 rounded-2xl py-2 text-[11px] font-bold transition ${
                    active
                      ? 'bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow'
                      : 'text-rose-100/70 hover:bg-white/10 hover:text-white'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
          <button
            type="button"
            onClick={() => setDesktopCollapsed(true)}
            title="Ocultar panel"
            className="ml-1.5 flex h-8 w-7 items-center justify-center rounded-xl text-rose-100/60 hover:bg-white/10 hover:text-white"
          >
            <ChevronLeft className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="custom-scroll flex-1 space-y-4 overflow-y-auto p-3.5 pb-5">
          {/* TAB 1: ARCHITECTURE */}
          {activeTab === 'house' && (
            <div className="space-y-4">
              <div>
                <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-200/90">
                  Inspiración rápida
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {HOUSE_TEMPLATES.map((tpl) => (
                    <button
                      key={tpl.id}
                      type="button"
                      onClick={() => onChangeHouseConfig(tpl.patch)}
                      className="flex items-center gap-1.5 rounded-xl border border-amber-300/20 bg-amber-400/10 px-2.5 py-2 text-left text-[11px] font-bold text-amber-50 transition hover:bg-amber-400/20"
                    >
                      <span>{tpl.emoji}</span>
                      <span className="truncate">{tpl.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label className="mb-1.5 block text-[11px] font-extrabold uppercase tracking-wider text-amber-200/90">
                  Letrero en la entrada
                </label>
                <input
                  type="text"
                  maxLength={28}
                  value={houseConfig.coupleSignText}
                  onChange={(e) => onChangeHouseConfig({ coupleSignText: e.target.value })}
                  placeholder="Nuestro Dulce Hogar"
                  className="w-full rounded-xl border border-white/15 bg-black/30 px-3 py-2 text-xs font-semibold text-white outline-none focus:border-amber-300"
                />
              </div>

              <div>
                <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-amber-200/90">
                  Modelo de Casita
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {HOUSE_STYLES.map((st) => (
                    <button
                      key={st.id}
                      type="button"
                      onClick={() => onChangeHouseConfig({ houseStyle: st.id })}
                      className={`rounded-xl border p-2.5 text-left transition ${
                        houseConfig.houseStyle === st.id
                          ? 'border-amber-300 bg-amber-400/20 text-white'
                          : 'border-white/10 bg-white/[0.04] text-rose-100/80 hover:bg-white/10'
                      }`}
                    >
                      <div className="text-xs font-bold">{st.label}</div>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-amber-200/90">
                  Sabor de Galleta
                </h3>
                <div className="grid grid-cols-3 gap-1.5">
                  {DOUGH_FLAVORS.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => onChangeHouseConfig({ doughFlavor: d.id })}
                      className={`flex items-center gap-1.5 rounded-xl border p-2 text-left transition ${
                        houseConfig.doughFlavor === d.id
                          ? 'border-amber-300 bg-amber-400/20'
                          : 'border-white/10 bg-white/[0.04] hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="h-3.5 w-3.5 shrink-0 rounded-full border border-white/40"
                        style={{ backgroundColor: d.swatch }}
                      />
                      <span className="truncate text-[11px] font-bold">{d.label.split(' ')[0]}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-amber-200/90">
                  Techo y Color
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {ROOF_STYLES.map((r) => (
                    <button
                      key={r.id}
                      type="button"
                      onClick={() => onChangeHouseConfig({ roofStyle: r.id })}
                      className={`rounded-xl border px-2.5 py-2 text-left text-[11px] font-bold transition ${
                        houseConfig.roofStyle === r.id
                          ? 'border-amber-300 bg-amber-400/20 text-white'
                          : 'border-white/10 bg-white/[0.04] text-rose-100/80 hover:bg-white/10'
                      }`}
                    >
                      {r.label}
                    </button>
                  ))}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-2">
                  {ROOF_COLORS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => onChangeHouseConfig({ roofColor: c.value })}
                      title={c.name}
                      className={`h-6 w-6 rounded-full border-2 transition ${
                        houseConfig.roofColor === c.value
                          ? 'scale-115 border-white shadow'
                          : 'border-white/25 opacity-80 hover:opacity-100'
                      }`}
                      style={{ backgroundColor: c.value }}
                    />
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2.5">
                <div>
                  <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-200/90">
                    Puerta
                  </h3>
                  <div className="space-y-1">
                    {DOOR_STYLES.map((door) => (
                      <button
                        key={door.id}
                        type="button"
                        onClick={() => onChangeHouseConfig({ doorStyle: door.id })}
                        className={`w-full rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-bold transition ${
                          houseConfig.doorStyle === door.id
                            ? 'border-rose-300 bg-rose-500/25 text-white'
                            : 'border-white/10 bg-white/[0.04] text-rose-100/75 hover:bg-white/10'
                        }`}
                      >
                        {door.label}
                      </button>
                    ))}
                  </div>
                </div>
                <div>
                  <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-200/90">
                    Ventanas
                  </h3>
                  <div className="space-y-1">
                    {WINDOW_STYLES.map((win) => (
                      <button
                        key={win.id}
                        type="button"
                        onClick={() => onChangeHouseConfig({ windowStyle: win.id })}
                        className={`w-full rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-bold transition ${
                          houseConfig.windowStyle === win.id
                            ? 'border-rose-300 bg-rose-500/25 text-white'
                            : 'border-white/10 bg-white/[0.04] text-rose-100/75 hover:bg-white/10'
                        }`}
                      >
                        {win.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <h3 className="mb-1.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-200/90">
                  Nieve y Detalles
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {SNOW_LEVELS.map((s) => (
                    <button
                      key={s.id}
                      type="button"
                      onClick={() => onChangeHouseConfig({ snowLevel: s.id })}
                      className={`rounded-xl border px-2.5 py-1.5 text-left text-[11px] font-bold transition ${
                        houseConfig.snowLevel === s.id
                          ? 'border-sky-300 bg-sky-400/20 text-white'
                          : 'border-white/10 bg-white/[0.04] text-rose-100/75 hover:bg-white/10'
                      }`}
                    >
                      {s.label}
                    </button>
                  ))}
                </div>
                <div className="mt-2.5 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => onChangeHouseConfig({ hasRoofLights: !houseConfig.hasRoofLights })}
                    className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                      houseConfig.hasRoofLights
                        ? 'border-amber-300 bg-amber-400/25 text-amber-100'
                        : 'border-white/15 bg-white/5 text-white/60'
                    }`}
                  >
                    ✨ Luces: {houseConfig.hasRoofLights ? 'Sí' : 'No'}
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeHouseConfig({ hasSmoke: !houseConfig.hasSmoke })}
                    className={`rounded-xl border px-2.5 py-1.5 text-[11px] font-bold transition ${
                      houseConfig.hasSmoke
                        ? 'border-rose-300 bg-rose-400/25 text-rose-100'
                        : 'border-white/15 bg-white/5 text-white/60'
                    }`}
                  >
                    ☁️ Humo: {houseConfig.hasSmoke ? 'Sí' : 'No'}
                  </button>
                </div>
                {houseConfig.hasRoofLights && (
                  <div className="mt-2 flex items-center gap-1.5">
                    {(['warm', 'multicolor', 'rose'] as const).map((m) => (
                      <button
                        key={m}
                        type="button"
                        onClick={() => onChangeHouseConfig({ roofLightsColorMode: m })}
                        className={`rounded-lg px-2.5 py-1 text-[11px] font-bold ${
                          houseConfig.roofLightsColorMode === m
                            ? 'bg-amber-400 text-[#1a0d12]'
                            : 'bg-white/10 text-white/80'
                        }`}
                      >
                        {m === 'warm' ? 'Cálidas' : m === 'multicolor' ? 'Colores' : 'Rosa'}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* TAB 2: CANDIES & DECOR */}
          {activeTab === 'decor' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold text-rose-100/80">
                  {toolMode === 'piping' && icingStyle === 'chips'
                    ? 'Desliza o toca la casa'
                    : toolMode === 'place'
                    ? 'Toca la casita para pegar'
                    : 'Toca un adorno para editar'}
                </span>
                <div className="flex items-center gap-1">
                  {CANDY_COLOR_PALETTE.slice(0, 6).map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => onChangeDecorColor(col)}
                      className={`h-4 w-4 rounded-full border transition ${
                        selectedDecorColor === col ? 'scale-125 border-white' : 'border-white/25'
                      }`}
                      style={{ backgroundColor: col }}
                      aria-label="Color de dulce"
                    />
                  ))}
                  <label
                    title="Elegir cualquier color"
                    className="relative flex h-4.5 w-4.5 cursor-pointer items-center justify-center rounded-full border border-white/50 shadow-sm transition hover:scale-110"
                    style={{
                      background:
                        'conic-gradient(#f43f5e, #fbbf24, #22c55e, #38bdf8, #a855f7, #f43f5e)',
                    }}
                  >
                    <span
                      className="h-2 w-2 rounded-full border border-white/80"
                      style={{ backgroundColor: selectedDecorColor }}
                    />
                    <input
                      type="color"
                      value={selectedDecorColor}
                      onChange={(e) => onChangeDecorColor(e.target.value)}
                      className="sr-only"
                      aria-label="Selector de color personalizado para dulce"
                    />
                  </label>
                </div>
              </div>

              {/* Chocolate Chip Scatter Mode Card (always accessible or highlighted for chocochip) */}
              <div className="rounded-2xl border border-amber-300/25 bg-amber-500/10 p-2.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-[11px] font-extrabold text-amber-100">
                    <span>🍫</span>
                    <span>Chispitas por toda la casa</span>
                    <span
                      className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/60"
                      style={{
                        backgroundColor:
                          selectedDecorType === 'chocochip' || (toolMode === 'piping' && icingStyle === 'chips')
                            ? selectedDecorColor
                            : '#4a2515',
                      }}
                    />
                  </div>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => onSelectDecorCatalogItem('chocochip', selectedDecorColor || '#4a2515')}
                      className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                        selectedDecorType === 'chocochip' && toolMode === 'place'
                          ? 'bg-amber-400 text-[#1b0d12]'
                          : 'bg-white/10 text-rose-100/80 hover:bg-white/15'
                      }`}
                    >
                      1 a 1
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onStartChipScatter();
                        onMobileOpenChange(false);
                      }}
                      className={`rounded-lg px-2 py-1 text-[10px] font-bold transition ${
                        toolMode === 'piping' && icingStyle === 'chips'
                          ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow'
                          : 'bg-white/10 text-amber-200 hover:bg-white/15'
                      }`}
                    >
                      Espolvorear
                    </button>
                  </div>
                </div>
                {toolMode === 'piping' && icingStyle === 'chips' && (
                  <div className="mt-2 space-y-2 border-t border-white/10 pt-2">
                    <div className="flex items-center justify-between gap-2 text-[10px] text-rose-100/80">
                      <span>Tamaño chispas</span>
                      <input
                        type="range"
                        min={0.04}
                        max={0.13}
                        step={0.01}
                        value={icingWidth}
                        onChange={(e) => onChangeIcingWidth(Number(e.target.value))}
                        className="w-28 accent-amber-400"
                      />
                    </div>
                    <button
                      type="button"
                      onClick={onUndoLastStroke}
                      className="flex w-full items-center justify-center gap-1 rounded-xl border border-white/15 bg-white/10 py-1.5 text-[10px] font-bold text-white hover:bg-white/15"
                    >
                      <Undo2 className="h-3 w-3" />
                      Deshacer último espolvoreado
                    </button>
                  </div>
                )}
              </div>

              <div className="flex gap-1 overflow-x-auto pb-0.5">
                {(
                  [
                    ['all', 'Todos'],
                    ['candies', 'Dulces'],
                    ['christmas', 'Navidad'],
                    ['love', 'Amor'],
                    ['garden', 'Jardín'],
                  ] as const
                ).map(([cat, label]) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setDecorCategory(cat)}
                    className={`shrink-0 rounded-full px-2.5 py-1 text-[11px] font-bold transition ${
                      decorCategory === cat
                        ? 'bg-rose-500 text-white'
                        : 'bg-white/10 text-rose-100/75 hover:bg-white/15'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>

              <div className="grid grid-cols-3 gap-1.5">
                {filteredDecor.map((item) => {
                  const active = selectedDecorType === item.type && toolMode === 'place';
                  return (
                    <button
                      key={item.type}
                      type="button"
                      onClick={() => {
                        onSelectDecorCatalogItem(item.type, item.defaultColor);
                        onMobileOpenChange(false);
                      }}
                      className={`flex flex-col items-center gap-1 rounded-2xl border p-2 text-center transition ${
                        active
                          ? 'border-amber-300 bg-amber-400/20 shadow-sm'
                          : 'border-white/10 bg-white/[0.04] hover:bg-white/10'
                      }`}
                    >
                      <span className="text-xl leading-none">{item.emoji}</span>
                      <span className="line-clamp-2 text-[10px] font-bold leading-tight text-rose-50/90">
                        {item.name}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* TAB 3: 3D ICING PIPING */}
          {activeTab === 'piping' && (
            <div className="space-y-4">
              <p className="rounded-2xl border border-rose-300/25 bg-rose-500/10 px-3 py-2 text-[11px] text-rose-100/90">
                Desliza el dedo o mouse sobre las paredes o techo para dibujar glaseado 3D real.
              </p>

              <div>
                <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-amber-200/90">
                  Boquilla
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {(
                    [
                      ['smooth', 'Liso'],
                      ['pearls', 'Perlas'],
                      ['ribbon', 'Cinta'],
                      ['sprinkles', '✨ Con chispitas'],
                    ] as const
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => {
                        onChangeIcingStyle(id);
                        onChangeToolMode('piping');
                      }}
                      className={`rounded-xl border py-2 text-xs font-bold transition ${
                        icingStyle === id
                          ? 'border-amber-300 bg-amber-400/25 text-white'
                          : 'border-white/10 bg-white/[0.04] text-rose-100/80'
                      }`}
                    >
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-amber-200/90">
                  Color del glaseado
                </h3>
                <div className="flex flex-wrap items-center gap-2">
                  {ICING_COLORS.map((c) => (
                    <button
                      key={c.value}
                      type="button"
                      onClick={() => {
                        onChangeIcingColor(c.value);
                        onChangeToolMode('piping');
                      }}
                      title={c.name}
                      className={`h-7 w-7 rounded-full border-2 transition ${
                        icingColor === c.value ? 'scale-115 border-amber-300 shadow' : 'border-white/30'
                      }`}
                      style={{ backgroundColor: c.value }}
                    />
                  ))}
                  <label
                    title="Elegir cualquier color para el glaseado"
                    className="relative flex h-7 w-7 cursor-pointer items-center justify-center rounded-full border-2 border-white/40 shadow transition hover:scale-110"
                    style={{
                      background:
                        'conic-gradient(#f43f5e, #fbbf24, #22c55e, #38bdf8, #a855f7, #f43f5e)',
                    }}
                  >
                    <span
                      className="h-3 w-3 rounded-full border border-white/80"
                      style={{ backgroundColor: icingColor }}
                    />
                    <input
                      type="color"
                      value={icingColor}
                      onChange={(e) => {
                        onChangeIcingColor(e.target.value);
                        onChangeToolMode('piping');
                      }}
                      className="sr-only"
                      aria-label="Selector de color personalizado para glaseado"
                    />
                  </label>
                </div>
              </div>

              {icingStyle === 'sprinkles' && (
                <div className="rounded-2xl border border-amber-300/25 bg-amber-400/10 p-3">
                  <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
                    Color de las chispitas
                  </h3>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onChangeSprinkleColor('multicolor')}
                      className={`flex items-center gap-1 rounded-full border px-2.5 py-1 text-[11px] font-extrabold transition ${
                        sprinkleColor === 'multicolor'
                          ? 'border-amber-300 bg-gradient-to-r from-rose-500 via-amber-400 to-sky-400 text-white shadow'
                          : 'border-white/20 bg-white/10 text-rose-100/85 hover:bg-white/15'
                      }`}
                    >
                      <span>🌈</span>
                      <span>De colores</span>
                    </button>

                    {['#4a2515', '#fffaf5', '#e11d48', '#fbbf24', '#38bdf8'].map((col) => (
                      <button
                        key={col}
                        type="button"
                        onClick={() => onChangeSprinkleColor(col)}
                        className={`h-6 w-6 rounded-full border-2 transition ${
                          sprinkleColor === col ? 'scale-115 border-white shadow' : 'border-white/30'
                        }`}
                        style={{ backgroundColor: col }}
                        aria-label="Color de chispitas"
                      />
                    ))}

                    <label
                      title="Elegir cualquier color para las chispitas"
                      className="relative flex h-6 w-6 cursor-pointer items-center justify-center rounded-full border-2 border-white/45 shadow transition hover:scale-110"
                      style={{
                        background:
                          'conic-gradient(#f43f5e, #fbbf24, #22c55e, #38bdf8, #a855f7, #f43f5e)',
                      }}
                    >
                      {sprinkleColor !== 'multicolor' && (
                        <span
                          className="h-2.5 w-2.5 rounded-full border border-white/80"
                          style={{ backgroundColor: sprinkleColor }}
                        />
                      )}
                      <input
                        type="color"
                        value={sprinkleColor === 'multicolor' ? '#f43f5e' : sprinkleColor}
                        onChange={(e) => onChangeSprinkleColor(e.target.value)}
                        className="sr-only"
                        aria-label="Selector de color personalizado para chispitas"
                      />
                    </label>
                  </div>
                </div>
              )}

              <div>
                <div className="mb-1 flex items-center justify-between text-xs font-bold">
                  <span className="text-amber-200/90">Grosor</span>
                  <span>{Math.round(icingWidth * 100)} mm</span>
                </div>
                <input
                  type="range"
                  min={0.04}
                  max={0.13}
                  step={0.01}
                  value={icingWidth}
                  onChange={(e) => onChangeIcingWidth(Number(e.target.value))}
                  className="w-full accent-rose-400"
                />
              </div>

              <button
                type="button"
                onClick={onUndoLastStroke}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 py-2 text-xs font-bold text-white hover:bg-white/15"
              >
                <Undo2 className="h-3.5 w-3.5" />
                Deshacer último trazo
              </button>
            </div>
          )}

          {/* TAB 4: SCENE & ATMOSPHERE */}
          {activeTab === 'scene' && (
            <div className="space-y-4">
              <div className="grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => onChangeHouseConfig({ lightingMode: 'night' })}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold ${
                    houseConfig.lightingMode === 'night'
                      ? 'border-indigo-300 bg-indigo-500/30 text-white'
                      : 'border-white/10 bg-white/[0.04] text-white/70'
                  }`}
                >
                  <Moon className="h-4 w-4" />
                  Noche
                </button>
                <button
                  type="button"
                  onClick={() => onChangeHouseConfig({ lightingMode: 'day' })}
                  className={`flex items-center justify-center gap-1.5 rounded-xl border py-2 text-xs font-bold ${
                    houseConfig.lightingMode === 'day'
                      ? 'border-amber-300 bg-amber-400/25 text-white'
                      : 'border-white/10 bg-white/[0.04] text-white/70'
                  }`}
                >
                  <Sun className="h-4 w-4" />
                  Día
                </button>
              </div>

              <div>
                <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-amber-200/90">
                  Cielo
                </h3>
                <div className="grid grid-cols-1 gap-1.5">
                  {ATMOSPHERES.map((at) => (
                    <button
                      key={at.id}
                      type="button"
                      onClick={() => onChangeHouseConfig({ atmosphere: at.id })}
                      className={`flex items-center gap-2.5 rounded-xl border px-3 py-2 text-left transition ${
                        houseConfig.atmosphere === at.id
                          ? 'border-amber-300 bg-amber-400/20'
                          : 'border-white/10 bg-white/[0.04] hover:bg-white/10'
                      }`}
                    >
                      <span
                        className="h-4 w-4 shrink-0 rounded-full border border-white/40"
                        style={{ backgroundColor: at.swatch }}
                      />
                      <span className="text-xs font-bold">{at.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-amber-200/90">
                  Base del Jardín
                </h3>
                <div className="grid grid-cols-2 gap-1.5">
                  {YARD_BASES.map((y) => (
                    <button
                      key={y.id}
                      type="button"
                      onClick={() => onChangeHouseConfig({ yardBase: y.id })}
                      className={`rounded-xl border p-2 text-left text-[11px] font-bold transition ${
                        houseConfig.yardBase === y.id
                          ? 'border-amber-300 bg-amber-400/20 text-white'
                          : 'border-white/10 bg-white/[0.04] text-rose-100/80'
                      }`}
                    >
                      {y.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between text-xs font-bold">
                  <span className="text-amber-200/90">❄️ Nieve cayendo</span>
                  <span>{houseConfig.snowfallIntensity}%</span>
                </div>
                <input
                  type="range"
                  min={0}
                  max={100}
                  step={5}
                  value={houseConfig.snowfallIntensity}
                  onChange={(e) => onChangeHouseConfig({ snowfallIntensity: Number(e.target.value) })}
                  className="w-full accent-sky-300"
                />
              </div>

              <div className="grid grid-cols-2 gap-1.5">
                <button
                  type="button"
                  onClick={onExportHouse}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-amber-300/25 bg-amber-400/10 py-2 text-[11px] font-bold text-amber-100 hover:bg-amber-400/20"
                >
                  <Download className="h-3.5 w-3.5" />
                  Guardar respaldo
                </button>
                <button
                  type="button"
                  onClick={() => backupInputRef.current?.click()}
                  className="flex items-center justify-center gap-1.5 rounded-xl border border-white/15 bg-white/10 py-2 text-[11px] font-bold text-white hover:bg-white/15"
                >
                  <Upload className="h-3.5 w-3.5" />
                  Cargar respaldo
                </button>
                <input
                  ref={backupInputRef}
                  type="file"
                  accept="application/json,.json"
                  onChange={(e) => {
                    const f = e.target.files?.[0];
                    if (f) onImportHouse(f);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
              </div>

              <button
                type="button"
                onClick={onClearAllDecor}
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-red-400/30 bg-red-500/15 py-2 text-xs font-bold text-red-200 hover:bg-red-500/25"
              >
                <Trash2 className="h-3.5 w-3.5" />
                Limpiar adornos
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Mobile Bottom Tab Bar */}
      <div className="pointer-events-auto grid w-full grid-cols-4 gap-1 rounded-2xl border border-white/15 bg-[#1b0d12]/92 p-1.5 shadow-2xl backdrop-blur-xl md:hidden">
        {tabs.map((tab) => {
          const active = activeTab === tab.id && mobileOpen;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => handleTabClick(tab.id)}
              className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
                active
                  ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow'
                  : 'text-rose-100/80 hover:bg-white/10'
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>
    </aside>
  );
};
