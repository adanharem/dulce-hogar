import React from 'react';
import { Candy, Compass, Move3d, Sparkles, X } from 'lucide-react';

interface QuickGuideModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export const QuickGuideModal: React.FC<QuickGuideModalProps> = ({ isOpen, onClose }) => {
  if (!isOpen) return null;

  const steps = [
    {
      icon: <Compass className="h-5 w-5 text-sky-300" />,
      title: '1. Gira y acércate',
      desc: 'Usa Mover (o desliza con un dedo en el aire) para ver la casita 360°, y pellizca o usa la rueda para acercarte.',
    },
    {
      icon: <Candy className="h-5 w-5 text-rose-300" />,
      title: '2. Personaliza y decora',
      desc: 'Elige el estilo de casita, agrega dulces tocando cualquier pared o techo, o dibuja glaseado 3D con la manga pastelera.',
    },
    {
      icon: <Move3d className="h-5 w-5 text-amber-300" />,
      title: '3. Ajusta libremente en 3D',
      desc: 'Toca Editar y selecciona cualquier adorno para arrastrarlo o usar los aros 3D: girar, inclinar, tamaño y sacar/meter.',
    },
  ];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
      <div className="relative w-full max-w-md rounded-3xl border border-amber-200/25 bg-[#1b0d12]/95 p-5 shadow-2xl sm:p-6">
        <button
          type="button"
          onClick={onClose}
          className="absolute right-4 top-4 rounded-full bg-white/10 p-1.5 text-white/75 hover:bg-white/20"
          aria-label="Cerrar guía"
        >
          <X className="h-4 w-4" />
        </button>

        <div className="mb-4 text-center">
          <div className="mx-auto mb-2 flex h-10 w-10 items-center justify-center rounded-2xl bg-gradient-to-br from-rose-500 to-amber-500 text-white shadow-lg">
            <Sparkles className="h-5 w-5" />
          </div>
          <h2 className="font-display text-xl font-bold text-[#fffaf5]">
            ¿Cómo armar su casita?
          </h2>
          <p className="mt-0.5 text-xs text-rose-100/70">
            Guía rápida en 3 pasos para empezar en segundos
          </p>
        </div>

        <div className="space-y-2.5">
          {steps.map((s) => (
            <div
              key={s.title}
              className="flex items-start gap-3 rounded-2xl border border-white/10 bg-white/[0.04] p-3"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-black/35">
                {s.icon}
              </div>
              <div>
                <div className="text-xs font-extrabold text-amber-100">{s.title}</div>
                <p className="mt-0.5 text-[11px] leading-relaxed text-rose-100/80">{s.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="mt-4 w-full rounded-2xl bg-gradient-to-r from-[#e11d48] via-[#be123c] to-[#d97706] py-3 text-sm font-extrabold text-white shadow-lg transition hover:brightness-110"
        >
          ¡Entendido, a decorar!
        </button>
      </div>
    </div>
  );
};
