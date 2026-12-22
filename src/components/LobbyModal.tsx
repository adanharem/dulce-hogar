import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Camera,
  Heart,
  Home,
  KeyRound,
  Lock,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import type { ParticipantProfile, PresetAvatarId } from '../types/game';
import { PRESET_AVATARS } from '../data/catalog';
import {
  compressImageToDataUrl,
  getOrCreateParticipantId,
  roomClient,
  type SavedSession,
} from '../services/roomClient';
import { AvatarBadge } from './PartnerAvatar';

interface LobbyModalProps {
  initialRoomCode?: string;
  initialProfile?: ParticipantProfile | null;
  savedSession?: SavedSession | null;
  isEditingProfileOnly?: boolean;
  onCloseEdit?: () => void;
  onResumeSession?: () => Promise<void>;
  onCreateRoom: (
    profile: Omit<ParticipantProfile, 'slot' | 'activity' | 'lastSeen' | 'itemsPlaced'>,
    houseTitle: string
  ) => Promise<void>;
  onJoinRoom: (
    code: string,
    profile: Omit<ParticipantProfile, 'slot' | 'activity' | 'lastSeen' | 'itemsPlaced'>
  ) => Promise<void>;
  onStartSolo: (
    profile: Omit<ParticipantProfile, 'slot' | 'activity' | 'lastSeen' | 'itemsPlaced'>,
    houseTitle: string
  ) => void;
  onUpdateProfile?: (
    patch: Partial<
      Pick<ParticipantProfile, 'name' | 'avatarType' | 'presetAvatar' | 'photoDataUrl' | 'accentColor'>
    >
  ) => void;
}

export const LobbyModal: React.FC<LobbyModalProps> = ({
  initialRoomCode = '',
  initialProfile,
  savedSession,
  isEditingProfileOnly = false,
  onCloseEdit,
  onResumeSession,
  onCreateRoom,
  onJoinRoom,
  onStartSolo,
  onUpdateProfile,
}) => {
  const [mode, setMode] = useState<'create' | 'join'>(initialRoomCode ? 'join' : 'create');
  const [name, setName] = useState(initialProfile?.name || savedSession?.profile.name || '');
  const [houseTitle, setHouseTitle] = useState('Nuestro Dulce Hogar');
  const [roomCode, setRoomCode] = useState(initialRoomCode);
  const [avatarType, setAvatarType] = useState<'preset' | 'photo'>(
    initialProfile?.avatarType || savedSession?.profile.avatarType || 'preset'
  );
  const [presetAvatar, setPresetAvatar] = useState<PresetAvatarId>(
    initialProfile?.presetAvatar ||
      savedSession?.profile.presetAvatar ||
      (initialRoomCode ? 'ginger_girl' : 'ginger_boy')
  );
  const [photoDataUrl, setPhotoDataUrl] = useState<string | undefined>(
    initialProfile?.photoDataUrl || savedSession?.profile.photoDataUrl
  );
  const [accentColor, setAccentColor] = useState(
    initialProfile?.accentColor || savedSession?.profile.accentColor || '#fb7185'
  );
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [dbWarning, setDbWarning] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (isEditingProfileOnly) return;
    let cancelled = false;
    roomClient.checkHealth().then((res) => {
      if (!cancelled && !res.ok) {
        setDbWarning(res.error || 'Base de datos no conectada.');
      }
    });
    return () => {
      cancelled = true;
    };
  }, [isEditingProfileOnly]);

  const handlePhotoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    try {
      const dataUrl = await compressImageToDataUrl(file);
      setPhotoDataUrl(dataUrl);
      setAvatarType('photo');
    } catch (err: any) {
      setError(err?.message || 'No se pudo cargar la foto.');
    }
  };

  const buildProfilePayload = () => ({
    id: initialProfile?.id || getOrCreateParticipantId(),
    name: name.trim() || (mode === 'join' ? 'Mi Amor' : 'Corazón'),
    avatarType,
    presetAvatar,
    photoDataUrl,
    accentColor,
  });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (isEditingProfileOnly && onUpdateProfile && onCloseEdit) {
      onUpdateProfile({
        name: name.trim() || initialProfile?.name || 'Mi Amor',
        avatarType,
        presetAvatar,
        photoDataUrl,
        accentColor,
      });
      onCloseEdit();
      return;
    }

    const profile = buildProfilePayload();
    setBusy(true);
    try {
      if (mode === 'create') {
        await onCreateRoom(profile, houseTitle.trim() || 'Nuestro Dulce Hogar');
      } else {
        if (!roomCode.trim()) {
          setError('Escribe el código de 6 letras que te envió tu pareja.');
          setBusy(false);
          return;
        }
        await onJoinRoom(roomCode.trim().toUpperCase(), profile);
      }
    } catch (err: any) {
      setError(err?.message || 'Ocurrió un problema al conectar. Intenta de nuevo.');
    } finally {
      setBusy(false);
    }
  };

  const displayName = name.trim() || 'Tu nombre';

  return (
    <div
      className={`fixed inset-0 z-50 flex flex-col justify-end md:flex-row md:items-center ${
        isEditingProfileOnly
          ? 'items-center justify-center bg-black/55 p-4 backdrop-blur-sm'
          : 'pointer-events-none md:justify-between md:p-8 lg:p-14'
      }`}
    >
      {/* Subtle atmospheric gradient only behind text side (keeps 3D house 100% sharp!) */}
      {!isEditingProfileOnly && (
        <div className="pointer-events-none fixed inset-0 bg-gradient-to-t from-[#12070b]/90 via-transparent to-[#0a0f22]/55 md:bg-gradient-to-r md:from-[#0b0e1e]/60 md:via-transparent md:to-[#14080d]/70" />
      )}

      {/* Left / Top Editorial Hero Showcase (visible over open 3D world) */}
      {!isEditingProfileOnly && (
        <div className="pointer-events-none relative z-10 mb-auto px-5 pt-4 text-center md:mb-auto md:mt-2 md:max-w-[380px] md:px-0 md:pt-0 md:text-left">
          <div className="inline-flex items-center gap-2 rounded-full border border-amber-200/25 bg-[#1b0d12]/70 px-3.5 py-1 text-[10px] font-extrabold tracking-[0.18em] text-amber-200 uppercase shadow-lg backdrop-blur-md sm:text-[11px]">
            <Sparkles className="h-3 w-3 text-amber-300" />
            Navidad en pareja • 3D en vivo
          </div>

          <h1 className="font-display mt-2.5 text-2xl font-bold leading-[1.12] tracking-tight text-[#fffaf4] drop-shadow-[0_4px_24px_rgba(0,0,0,0.7)] sm:text-3xl lg:text-[42px]">
            Construyan su{' '}
            <span className="bg-gradient-to-r from-rose-300 via-amber-200 to-rose-200 bg-clip-text text-transparent">
              Dulce Hogar
            </span>
            , juntos.
          </h1>

          <p className="mt-2 hidden max-w-sm text-xs leading-relaxed text-rose-100/85 drop-shadow md:block lg:text-sm">
            Elijan el estilo de su cabaña, decoren con más de 30 dulces y glaseado 3D en tiempo real y guarden su postal navideña.
          </p>

          <div className="mt-3.5 hidden flex-wrap gap-1.5 md:flex">
            {['🏠 6 estilos 3D', '🎨 Manga pastelera', '📸 Polaroid HD'].map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-white/15 bg-black/40 px-2.5 py-1 text-[11px] font-bold text-rose-50/95 backdrop-blur-md"
              >
                {tag}
              </span>
            ))}
          </div>
        </div>
      )}

      {/* Sleek Glassmorphic Command Card */}
      <div
        className={`pointer-events-auto custom-scroll relative z-10 w-full overflow-y-auto border border-amber-100/20 bg-[#170b10]/86 shadow-[0_24px_80px_rgba(0,0,0,0.75)] ring-1 ring-inset ring-white/10 backdrop-blur-2xl ${
          isEditingProfileOnly
            ? 'max-h-[92vh] max-w-[430px] rounded-[28px] p-5 sm:p-6'
            : 'max-h-[68vh] rounded-t-[30px] px-4 pb-[max(1rem,env(safe-area-inset-bottom))] pt-5 md:max-h-[92vh] md:w-[420px] md:shrink-0 md:rounded-[30px] md:p-6'
        }`}
      >
        {/* Top Close Button when editing profile */}
        {isEditingProfileOnly && onCloseEdit && (
          <button
            type="button"
            onClick={onCloseEdit}
            className="absolute right-4 top-4 rounded-full bg-white/10 p-1.5 text-white/75 transition hover:bg-white/20"
            aria-label="Cerrar"
          >
            <X className="h-4 w-4" />
          </button>
        )}

        {/* Interactive Couple Preview Header */}
        <div className="mb-4 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex items-center -space-x-2">
              <div className="relative z-10">
                <AvatarBadge
                  participant={{
                    name: displayName,
                    avatarType,
                    presetAvatar,
                    photoDataUrl,
                    accentColor,
                  }}
                  size="md"
                />
              </div>
              <div className="flex h-9 w-9 items-center justify-center rounded-full border-2 border-dashed border-rose-300/45 bg-rose-500/15 text-rose-300 sm:h-10 sm:w-10">
                <Heart className="h-4 w-4 fill-rose-400/80 text-rose-300" />
              </div>
            </div>
            <div>
              <div className="font-display text-base font-bold text-[#fffaf4] sm:text-lg">
                {isEditingProfileOnly ? 'Tu Perfil' : displayName}
              </div>
              <div className="text-[11px] text-rose-100/65">
                {isEditingProfileOnly
                  ? 'Personaliza tu avatar o foto'
                  : mode === 'create'
                  ? 'Prepara tu sala e invita a tu pareja'
                  : 'Conéctate con el código de tu pareja'}
              </div>
            </div>
          </div>
        </div>

        {/* Resume Previous Session Banner */}
        {!isEditingProfileOnly && savedSession && onResumeSession && (
          <button
            type="button"
            disabled={busy}
            onClick={async () => {
              setBusy(true);
              setError('');
              try {
                await onResumeSession();
              } catch (err: any) {
                setError(err?.message || 'No se pudo reconectar a la sala anterior.');
              } finally {
                setBusy(false);
              }
            }}
            className="mb-3.5 flex w-full items-center justify-between rounded-2xl border border-emerald-300/35 bg-emerald-500/15 px-3.5 py-2.5 text-left transition hover:bg-emerald-500/25"
          >
            <div>
              <div className="text-xs font-extrabold text-emerald-100">
                Continuar en sala {savedSession.roomCode}
              </div>
              <div className="text-[10px] text-emerald-200/80">
                Como {savedSession.profile.name}
              </div>
            </div>
            <ArrowRight className="h-4 w-4 text-emerald-200" />
          </button>
        )}

        {/* Backend Diagnostic Warning */}
        {!isEditingProfileOnly && dbWarning && (
          <div className="mb-3.5 flex items-start gap-2 rounded-2xl border border-amber-300/35 bg-amber-500/15 px-3 py-2 text-[11px] text-amber-100">
            <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-300" />
            <span>{dbWarning} Puedes usar el Modo Práctica mientras tanto.</span>
          </div>
        )}

        {/* Sleek Segmented Mode Switcher */}
        {!isEditingProfileOnly && (
          <div className="mb-4 grid grid-cols-2 rounded-2xl border border-white/10 bg-black/35 p-1">
            <button
              type="button"
              onClick={() => {
                setMode('create');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
                mode === 'create'
                  ? 'bg-white/15 text-white shadow-inner ring-1 ring-white/20'
                  : 'text-rose-100/60 hover:text-white'
              }`}
            >
              <Home className="h-3.5 w-3.5 text-amber-300" />
              Crear sala
            </button>
            <button
              type="button"
              onClick={() => {
                setMode('join');
                setError('');
              }}
              className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-extrabold transition ${
                mode === 'join'
                  ? 'bg-white/15 text-white shadow-inner ring-1 ring-white/20'
                  : 'text-rose-100/60 hover:text-white'
              }`}
            >
              <KeyRound className="h-3.5 w-3.5 text-rose-300" />
              Tengo código
            </button>
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {/* Name + Upload Photo Row */}
          <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-3">
            <div className="flex items-center gap-2.5">
              <div className="flex-1">
                <label className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-amber-200/80">
                  Tu nombre o apodo
                </label>
                <input
                  type="text"
                  maxLength={24}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Ej. Fátima, Adán..."
                  className="w-full rounded-xl border border-white/12 bg-black/35 px-3 py-2 text-sm text-white placeholder-white/30 outline-none transition focus:border-amber-300/70"
                />
              </div>

              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="mt-4 flex shrink-0 items-center gap-1.5 rounded-xl border border-amber-200/30 bg-amber-400/12 px-3 py-2 text-xs font-bold text-amber-100 transition hover:bg-amber-400/22"
              >
                <Upload className="h-3.5 w-3.5 text-amber-300" />
                <span>{photoDataUrl ? 'Otra foto' : 'Tu foto'}</span>
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handlePhotoUpload}
                className="hidden"
              />
            </div>

            {/* Clean Avatar Strip + Frame Color (no ugly scrollbar!) */}
            <div className="mt-2.5 flex items-center justify-between gap-2 border-t border-white/10 pt-2.5">
              <div className="no-scrollbar flex items-center gap-1 overflow-x-auto py-0.5">
                {PRESET_AVATARS.map((av) => {
                  const selected = avatarType === 'preset' && presetAvatar === av.id;
                  return (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => {
                        setPresetAvatar(av.id);
                        setAvatarType('preset');
                      }}
                      title={av.label}
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border text-base transition ${
                        selected
                          ? 'scale-105 border-amber-300 bg-amber-400/20 shadow-sm'
                          : 'border-white/5 bg-white/[0.04] opacity-75 hover:opacity-100'
                      }`}
                    >
                      {av.emoji}
                    </button>
                  );
                })}
              </div>

              <div className="flex shrink-0 items-center gap-1.5 pl-1">
                {['#fb7185', '#fbbf24', '#34d399', '#38bdf8'].map((col) => (
                  <button
                    key={col}
                    type="button"
                    onClick={() => setAccentColor(col)}
                    className={`h-3.5 w-3.5 rounded-full border transition ${
                      accentColor === col
                        ? 'scale-125 border-white shadow'
                        : 'border-transparent opacity-55 hover:opacity-90'
                    }`}
                    style={{ backgroundColor: col }}
                    aria-label="Color de marco"
                  />
                ))}
              </div>
            </div>
          </div>

          {/* House Name OR Invite Code */}
          {!isEditingProfileOnly && mode === 'create' && (
            <div>
              <label className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-amber-200/80">
                Nombre del letrero de su casita
              </label>
              <input
                type="text"
                maxLength={32}
                value={houseTitle}
                onChange={(e) => setHouseTitle(e.target.value)}
                placeholder="Nuestro Dulce Hogar"
                className="w-full rounded-xl border border-white/12 bg-black/35 px-3.5 py-2 text-sm text-white placeholder-white/30 outline-none transition focus:border-amber-300/70"
              />
            </div>
          )}

          {!isEditingProfileOnly && mode === 'join' && (
            <div>
              <label className="mb-1 block text-[10px] font-extrabold uppercase tracking-wider text-amber-200/80">
                Código de invitación
              </label>
              <input
                type="text"
                maxLength={10}
                value={roomCode}
                onChange={(e) => setRoomCode(e.target.value.toUpperCase())}
                placeholder="AMOR24"
                className="w-full rounded-xl border border-amber-300/40 bg-black/45 px-4 py-2.5 text-center font-mono text-lg font-extrabold tracking-[0.28em] text-amber-200 uppercase placeholder-white/20 outline-none transition focus:border-amber-300"
              />
            </div>
          )}

          {error && (
            <div className="rounded-xl border border-red-400/40 bg-red-500/20 px-3 py-2 text-xs font-semibold text-red-100">
              {error}
            </div>
          )}

          {/* Primary Satin CTA */}
          <div className="flex gap-2 pt-0.5">
            <button
              type="submit"
              disabled={busy}
              className="flex flex-1 items-center justify-center gap-2 rounded-2xl bg-gradient-to-r from-[#e11d48] via-[#be123c] to-[#d97706] px-5 py-3 text-sm font-extrabold text-white shadow-[0_1px_0_rgba(255,255,255,0.28)_inset,0_12px_28px_-6px_rgba(225,29,72,0.55)] transition hover:brightness-110 active:scale-[0.99] disabled:opacity-60"
            >
              <Sparkles className="h-4 w-4 text-amber-200" />
              {busy
                ? 'Conectando...'
                : isEditingProfileOnly
                ? 'Guardar perfil'
                : mode === 'create'
                ? 'Crear Casita y Código'
                : 'Entrar juntos'}
            </button>

            {isEditingProfileOnly && onCloseEdit && (
              <button
                type="button"
                onClick={onCloseEdit}
                className="rounded-2xl border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold text-white/80 hover:bg-white/10"
              >
                Cancelar
              </button>
            )}
          </div>

          {/* Secondary Footer */}
          {!isEditingProfileOnly && (
            <div className="flex items-center justify-between border-t border-white/10 pt-2.5 text-[11px] text-rose-100/60">
              <span className="inline-flex items-center gap-1">
                <Lock className="h-3 w-3 text-emerald-300/80" />
                Sala privada segura
              </span>
              <button
                type="button"
                onClick={() => onStartSolo(buildProfilePayload(), houseTitle)}
                className="inline-flex items-center gap-1 rounded-full border border-white/15 bg-white/5 px-3 py-1 font-bold text-amber-200 transition hover:bg-white/10"
              >
                <Camera className="h-3 w-3" />
                Probar solo/a
              </button>
            </div>
          )}
        </form>
      </div>
    </div>
  );
};
