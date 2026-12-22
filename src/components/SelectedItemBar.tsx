import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Check,
  Copy,
  Maximize2,
  Move,
  MoveHorizontal,
  RotateCcw,
  RotateCw,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import type { DecorOrientationMode, PlacedDecorItem } from '../types/game';
import { CANDY_COLOR_PALETTE, DECOR_CATALOG } from '../data/catalog';

type EditControlTab = 'move' | 'scale' | 'rotate' | 'tilt' | 'depth';

export type DecorTransformPatch = Partial<
  Pick<
    PlacedDecorItem,
    'scale' | 'rotationY' | 'rotationX' | 'rotationZ' | 'orientationMode' | 'color' | 'position' | 'normal'
  >
>;

interface SelectedItemBarProps {
  item: PlacedDecorItem;
  onPreviewTransform: (patch: DecorTransformPatch) => void;
  onUpdate: (patch: DecorTransformPatch) => void;
  onNudge: (dirX: number, dirY: number) => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onDeselect: () => void;
}

export const SelectedItemBar: React.FC<SelectedItemBarProps> = ({
  item,
  onPreviewTransform,
  onUpdate,
  onNudge,
  onDuplicate,
  onDelete,
  onDeselect,
}) => {
  const meta = DECOR_CATALOG.find((d) => d.type === item.type);
  const currentMode: DecorOrientationMode = item.orientationMode || 'surface';
  const [activeTab, setActiveTab] = useState<EditControlTab>('move');

  const [draftScale, setDraftScale] = useState(item.scale || 1);
  const [draftRotY, setDraftRotY] = useState(item.rotationY || 0);
  const [draftRotX, setDraftRotX] = useState(item.rotationX || 0);
  const [draftRotZ, setDraftRotZ] = useState(item.rotationZ || 0);
  const [depthOffset, setDepthOffset] = useState(0);
  const depthBasePosRef = useRef<[number, number, number]>(item.position);
  const commitTimerRef = useRef<number | null>(null);

  useEffect(() => {
    setDraftScale(item.scale || 1);
    setDraftRotY(item.rotationY || 0);
    setDraftRotX(item.rotationX || 0);
    setDraftRotZ(item.rotationZ || 0);
    setDepthOffset(0);
    depthBasePosRef.current = item.position;
  }, [item.id, item.scale, item.rotationY, item.rotationX, item.rotationZ, item.position]);

  useEffect(() => {
    return () => {
      if (commitTimerRef.current) window.clearTimeout(commitTimerRef.current);
    };
  }, []);

  const scheduleCommit = (patch: DecorTransformPatch, delay = 140) => {
    if (commitTimerRef.current) window.clearTimeout(commitTimerRef.current);
    commitTimerRef.current = window.setTimeout(() => {
      onUpdate(patch);
      commitTimerRef.current = null;
    }, delay);
  };

  const commitNow = (patch: DecorTransformPatch) => {
    if (commitTimerRef.current) {
      window.clearTimeout(commitTimerRef.current);
      commitTimerRef.current = null;
    }
    onUpdate(patch);
  };

  const computeDepthPosition = (delta: number): [number, number, number] => {
    const base = depthBasePosRef.current;
    const n = item.normal;
    const len = Math.hypot(n[0], n[1], n[2]) || 1;
    return [
      Number((base[0] + (n[0] / len) * delta).toFixed(4)),
      Number((base[1] + (n[1] / len) * delta).toFixed(4)),
      Number((base[2] + (n[2] / len) * delta).toFixed(4)),
    ];
  };

  const toDeg = (rad: number) => Math.round((rad * 180) / Math.PI);

  const tabs: Array<{ id: EditControlTab; label: string; icon: React.ReactNode }> = [
    { id: 'move', label: 'Mover', icon: <Move className="h-3.5 w-3.5" /> },
    { id: 'scale', label: 'Tamaño', icon: <Maximize2 className="h-3.5 w-3.5" /> },
    { id: 'rotate', label: 'Girar', icon: <RotateCw className="h-3.5 w-3.5" /> },
    { id: 'tilt', label: 'Inclinar', icon: <SlidersHorizontal className="h-3.5 w-3.5" /> },
    { id: 'depth', label: 'Sacar', icon: <MoveHorizontal className="h-3.5 w-3.5" /> },
  ];

  return (
    <>
      {/* TOP COMPACT BAR: Identity, Orientation, Color, Duplicate, Delete, Done */}
      <div className="pointer-events-none fixed left-1/2 top-14 z-30 flex max-w-[96vw] -translate-x-1/2 flex-col items-center gap-1 sm:top-20">
        <div className="pointer-events-auto flex flex-wrap items-center justify-center gap-1 rounded-full border border-amber-300/35 bg-[#1b0d12]/92 px-2.5 py-1.5 shadow-2xl backdrop-blur-xl sm:gap-1.5 sm:px-3">
          <div className="flex items-center gap-1 pr-1 text-xs font-extrabold text-amber-100">
            <span>{meta?.emoji || '🍬'}</span>
            <span className="hidden sm:inline">{meta?.name || 'Adorno'}</span>
          </div>

          <button
            type="button"
            onClick={() =>
              onUpdate({
                orientationMode: currentMode === 'upright' ? 'surface' : 'upright',
                rotationX: 0,
                rotationZ: 0,
              })
            }
            className={`rounded-full border px-2.5 py-1 text-[10px] font-bold transition sm:text-[11px] ${
              currentMode === 'upright'
                ? 'border-emerald-300/40 bg-emerald-500/20 text-emerald-100'
                : 'border-sky-300/40 bg-sky-500/20 text-sky-100'
            }`}
            title="Cambiar entre postura vertical o pegado al plano"
          >
            {currentMode === 'upright' ? 'De pie' : 'Al plano'}
          </button>

          {meta?.allowColorChange !== false && (
            <div className="flex items-center gap-1 px-0.5">
              {CANDY_COLOR_PALETTE.slice(0, 5).map((col) => (
                <button
                  key={col}
                  type="button"
                  onClick={() => onUpdate({ color: col })}
                  className={`h-4 w-4 rounded-full border transition ${
                    item.color === col ? 'scale-125 border-white' : 'border-white/30'
                  }`}
                  style={{ backgroundColor: col }}
                  aria-label="Cambiar color"
                />
              ))}
              <label
                title="Elegir cualquier color"
                className="relative flex h-4 w-4 cursor-pointer items-center justify-center rounded-full border border-white/50 shadow-sm transition hover:scale-110"
                style={{
                  background:
                    'conic-gradient(#f43f5e, #fbbf24, #22c55e, #38bdf8, #a855f7, #f43f5e)',
                }}
              >
                <span
                  className="h-2 w-2 rounded-full border border-white/80"
                  style={{ backgroundColor: item.color }}
                />
                <input
                  type="color"
                  value={item.color}
                  onChange={(e) => onUpdate({ color: e.target.value })}
                  className="sr-only"
                  aria-label="Selector de color personalizado"
                />
              </label>
            </div>
          )}

          <button
            type="button"
            onClick={onDuplicate}
            className="rounded-full bg-amber-400/20 p-1.5 text-amber-200 hover:bg-amber-400/35"
            title="Duplicar"
          >
            <Copy className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onDelete}
            className="rounded-full bg-red-500/25 p-1.5 text-red-200 hover:bg-red-500/40"
            title="Eliminar"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onDeselect}
            className="flex items-center gap-1 rounded-full bg-emerald-500/25 px-2.5 py-1 text-[10px] font-extrabold text-emerald-100 hover:bg-emerald-500/40 sm:text-[11px]"
            title="Terminar de editar"
          >
            <Check className="h-3.5 w-3.5" />
            <span>Listo</span>
          </button>
        </div>
      </div>

      {/* BOTTOM THUMB-FRIENDLY EDITOR DOCK (Clear, ergonomic sliders + nudge pad without blocking the 3D ornament!) */}
      <div className="pointer-events-none fixed inset-x-0 bottom-0 z-30 flex justify-center px-2.5 pb-[max(0.65rem,env(safe-area-inset-bottom))] md:inset-x-auto md:bottom-4 md:right-4 md:p-0">
        <div className="pointer-events-auto w-full max-w-md rounded-3xl border border-amber-200/25 bg-[#1b0d12]/94 p-2.5 shadow-[0_18px_50px_rgba(0,0,0,0.75)] backdrop-blur-xl md:w-[372px]">
          {/* Active Control Panel */}
          <div className="mb-2 px-1">
            {activeTab === 'move' && (
              <div className="flex items-center justify-between gap-2">
                <div className="text-[11px] leading-snug text-rose-100/85">
                  <div className="font-extrabold text-amber-100">Mover por la casita</div>
                  <div className="text-[10px] text-rose-100/65">
                    Usa las flechas o arrastra el adorno con tu dedo
                  </div>
                </div>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onNudge(-1, 0)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white active:scale-95"
                    aria-label="Mover izquierda"
                  >
                    <ArrowLeft className="h-4 w-4" />
                  </button>
                  <div className="flex flex-col gap-1">
                    <button
                      type="button"
                      onClick={() => onNudge(0, 1)}
                      className="flex h-7 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white active:scale-95"
                      aria-label="Mover arriba"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => onNudge(0, -1)}
                      className="flex h-7 w-9 items-center justify-center rounded-lg border border-white/15 bg-white/10 text-white active:scale-95"
                      aria-label="Mover abajo"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNudge(1, 0)}
                    className="flex h-9 w-9 items-center justify-center rounded-xl border border-white/15 bg-white/10 text-white active:scale-95"
                    aria-label="Mover derecha"
                  >
                    <ArrowRight className="h-4 w-4" />
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'scale' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-emerald-200">Tamaño del adorno</span>
                  <span className="font-mono text-white">{Math.round(draftScale * 100)}%</span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.max(0.4, Number((draftScale - 0.15).toFixed(2)));
                      setDraftScale(next);
                      onPreviewTransform({ scale: next });
                      commitNow({ scale: next });
                    }}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sm font-extrabold text-white active:scale-95"
                  >
                    −
                  </button>
                  <input
                    type="range"
                    min={0.4}
                    max={2.4}
                    step={0.05}
                    value={draftScale}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setDraftScale(next);
                      onPreviewTransform({ scale: next });
                      scheduleCommit({ scale: next });
                    }}
                    onPointerUp={() => commitNow({ scale: draftScale })}
                    onTouchEnd={() => commitNow({ scale: draftScale })}
                    className="h-2 w-full accent-emerald-400"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = Math.min(2.4, Number((draftScale + 0.15).toFixed(2)));
                      setDraftScale(next);
                      onPreviewTransform({ scale: next });
                      commitNow({ scale: next });
                    }}
                    className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-white/10 text-sm font-extrabold text-white active:scale-95"
                  >
                    +
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'rotate' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-amber-200">Girar horizontal</span>
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-white">{toDeg(draftRotY)}°</span>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftRotY(0);
                        onPreviewTransform({ rotationY: 0 });
                        commitNow({ rotationY: 0 });
                      }}
                      className="rounded-lg bg-white/10 px-2 py-0.5 text-[10px] text-amber-100 hover:bg-white/20"
                    >
                      0°
                    </button>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const next = Number((draftRotY - Math.PI / 4).toFixed(3));
                      setDraftRotY(next);
                      onPreviewTransform({ rotationY: next });
                      commitNow({ rotationY: next });
                    }}
                    className="rounded-xl bg-white/10 px-2.5 py-1.5 text-[10px] font-extrabold text-white active:scale-95"
                  >
                    -45°
                  </button>
                  <input
                    type="range"
                    min={-Math.PI}
                    max={Math.PI}
                    step={0.05}
                    value={draftRotY}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setDraftRotY(next);
                      onPreviewTransform({ rotationY: next });
                      scheduleCommit({ rotationY: next });
                    }}
                    onPointerUp={() => commitNow({ rotationY: draftRotY })}
                    onTouchEnd={() => commitNow({ rotationY: draftRotY })}
                    className="h-2 w-full accent-amber-400"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const next = Number((draftRotY + Math.PI / 4).toFixed(3));
                      setDraftRotY(next);
                      onPreviewTransform({ rotationY: next });
                      commitNow({ rotationY: next });
                    }}
                    className="rounded-xl bg-white/10 px-2.5 py-1.5 text-[10px] font-extrabold text-white active:scale-95"
                  >
                    +45°
                  </button>
                </div>
              </div>
            )}

            {activeTab === 'tilt' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-rose-200">Inclinar en 3D</span>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftRotX(0);
                      setDraftRotZ(0);
                      onPreviewTransform({ rotationX: 0, rotationZ: 0 });
                      commitNow({ rotationX: 0, rotationZ: 0 });
                    }}
                    className="flex items-center gap-1 rounded-lg bg-white/10 px-2 py-0.5 text-[10px] text-rose-100 hover:bg-white/20"
                  >
                    <RotateCcw className="h-2.5 w-2.5" />
                    Enderezar
                  </button>
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <div className="mb-0.5 flex justify-between text-[10px] text-rose-100/75">
                      <span>Adelante / Atrás</span>
                      <span>{toDeg(draftRotX)}°</span>
                    </div>
                    <input
                      type="range"
                      min={-1.57}
                      max={1.57}
                      step={0.05}
                      value={draftRotX}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setDraftRotX(next);
                        onPreviewTransform({ rotationX: next });
                        scheduleCommit({ rotationX: next });
                      }}
                      onPointerUp={() => commitNow({ rotationX: draftRotX })}
                      onTouchEnd={() => commitNow({ rotationX: draftRotX })}
                      className="h-2 w-full accent-rose-400"
                    />
                  </div>
                  <div>
                    <div className="mb-0.5 flex justify-between text-[10px] text-rose-100/75">
                      <span>Lados</span>
                      <span>{toDeg(draftRotZ)}°</span>
                    </div>
                    <input
                      type="range"
                      min={-1.57}
                      max={1.57}
                      step={0.05}
                      value={draftRotZ}
                      onChange={(e) => {
                        const next = Number(e.target.value);
                        setDraftRotZ(next);
                        onPreviewTransform({ rotationZ: next });
                        scheduleCommit({ rotationZ: next });
                      }}
                      onPointerUp={() => commitNow({ rotationZ: draftRotZ })}
                      onTouchEnd={() => commitNow({ rotationZ: draftRotZ })}
                      className="h-2 w-full accent-rose-400"
                    />
                  </div>
                </div>
              </div>
            )}

            {activeTab === 'depth' && (
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-[11px] font-bold">
                  <span className="text-sky-200">Pegar o sacar de la superficie</span>
                  <span className="text-[10px] text-sky-100/80">
                    {depthOffset === 0 ? 'Normal' : depthOffset > 0 ? 'Saliendo' : 'Metiendo'}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const pos = computeDepthPosition(-0.04);
                      depthBasePosRef.current = pos;
                      onPreviewTransform({ position: pos });
                      commitNow({ position: pos });
                    }}
                    className="rounded-xl bg-white/10 px-2.5 py-1.5 text-[10px] font-extrabold text-sky-100 active:scale-95"
                  >
                    Meter
                  </button>
                  <input
                    type="range"
                    min={-0.24}
                    max={0.24}
                    step={0.01}
                    value={depthOffset}
                    onPointerDown={() => {
                      depthBasePosRef.current = item.position;
                    }}
                    onTouchStart={() => {
                      depthBasePosRef.current = item.position;
                    }}
                    onChange={(e) => {
                      const delta = Number(e.target.value);
                      setDepthOffset(delta);
                      const pos = computeDepthPosition(delta);
                      onPreviewTransform({ position: pos });
                      scheduleCommit({ position: pos });
                    }}
                    onPointerUp={() => {
                      const pos = computeDepthPosition(depthOffset);
                      depthBasePosRef.current = pos;
                      setDepthOffset(0);
                      commitNow({ position: pos });
                    }}
                    onTouchEnd={() => {
                      const pos = computeDepthPosition(depthOffset);
                      depthBasePosRef.current = pos;
                      setDepthOffset(0);
                      commitNow({ position: pos });
                    }}
                    className="h-2 w-full accent-sky-400"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const pos = computeDepthPosition(0.04);
                      depthBasePosRef.current = pos;
                      onPreviewTransform({ position: pos });
                      commitNow({ position: pos });
                    }}
                    className="rounded-xl bg-white/10 px-2.5 py-1.5 text-[10px] font-extrabold text-sky-100 active:scale-95"
                  >
                    Sacar
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* 5 Clear Ergonomic Adjustment Tabs */}
          <div className="grid grid-cols-5 gap-1 rounded-2xl border border-white/10 bg-black/35 p-1">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setActiveTab(tab.id)}
                  className={`flex flex-col items-center justify-center gap-0.5 rounded-xl py-1.5 text-[10px] font-bold transition ${
                    active
                      ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow'
                      : 'text-rose-100/75 hover:bg-white/10'
                  }`}
                >
                  {tab.icon}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </>
  );
};
