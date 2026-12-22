import React from 'react';
import { Copy, Heart, Sparkles, UserPlus } from 'lucide-react';
import type { ParticipantProfile } from '../types/game';
import { PRESET_AVATARS } from '../data/catalog';

interface AvatarBadgeProps {
  participant: Pick<ParticipantProfile, 'avatarType' | 'presetAvatar' | 'photoDataUrl' | 'name' | 'accentColor'>;
  size?: 'sm' | 'md' | 'lg';
}

export const AvatarBadge: React.FC<AvatarBadgeProps> = ({ participant, size = 'md' }) => {
  const preset = PRESET_AVATARS.find((a) => a.id === participant.presetAvatar) || PRESET_AVATARS[0];
  const dims =
    size === 'sm'
      ? 'h-7 w-7 text-sm'
      : size === 'lg'
      ? 'h-14 w-14 text-2xl'
      : 'h-8 w-8 sm:h-10 sm:w-10 text-base sm:text-lg';

  return (
    <div
      className={`relative shrink-0 overflow-hidden rounded-full border-2 shadow-md ${dims} flex items-center justify-center bg-gradient-to-br ${preset.bg}`}
      style={{ borderColor: participant.accentColor || preset.ring }}
    >
      {participant.avatarType === 'photo' && participant.photoDataUrl ? (
        <img
          src={participant.photoDataUrl}
          alt={participant.name}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true" className="select-none leading-none">
          {preset.emoji}
        </span>
      )}
    </div>
  );
};

interface PartnerCardsBarProps {
  participants: ParticipantProfile[];
  myId: string;
  roomCode: string;
  onEditMyProfile: () => void;
  onCopyInvite: () => void;
}

export const PartnerCardsBar: React.FC<PartnerCardsBarProps> = ({
  participants,
  myId,
  roomCode,
  onEditMyProfile,
  onCopyInvite,
}) => {
  const now = Date.now();
  const sorted = [...participants].sort((a, b) => a.slot - b.slot);
  const p1 = sorted[0];
  const p2 = sorted[1];

  const renderPerson = (p: ParticipantProfile | undefined) => {
    if (!p) {
      return (
        <button
          type="button"
          onClick={onCopyInvite}
          className="group flex items-center gap-1.5 rounded-full border border-dashed border-rose-300/40 bg-white/5 py-0.5 pl-0.5 pr-2 text-left transition hover:border-rose-300/80 hover:bg-white/10 sm:gap-2 sm:py-1 sm:pl-1 sm:pr-3"
          title="Copiar invitación para tu pareja"
        >
          <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-rose-500/20 text-rose-200 sm:h-9 sm:w-9">
            <UserPlus className="h-3.5 w-3.5" />
          </div>
          <div className="min-w-0 max-w-[46px] sm:max-w-[92px]">
            <div className="truncate text-[10px] font-bold text-rose-100 sm:text-[11px]">
              {roomCode === 'SOLO' ? 'Solo/a' : 'Invitar'}
            </div>
            <div className="flex items-center gap-0.5 text-[9px] text-rose-200/75">
              <Copy className="hidden h-2.5 w-2.5 sm:inline" />
              <span className="truncate">{roomCode === 'SOLO' ? 'Práctica' : roomCode}</span>
            </div>
          </div>
        </button>
      );
    }

    const isMe = p.id === myId;
    const isOnline = isMe || now - p.lastSeen < 18000;

    return (
      <button
        type="button"
        onClick={isMe ? onEditMyProfile : undefined}
        className={`flex items-center gap-1.5 rounded-full py-0.5 pl-0.5 pr-2 text-left transition sm:gap-2 sm:py-1 sm:pl-1 sm:pr-2.5 ${
          isMe ? 'cursor-pointer hover:bg-white/10' : 'cursor-default'
        }`}
        title={isMe ? 'Editar tu nombre o foto' : p.name}
      >
        <div className="relative">
          <AvatarBadge participant={p} size="md" />
          <span
            className={`absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#1b0d12] ${
              isOnline ? 'bg-emerald-400' : 'bg-amber-400/70'
            }`}
          />
        </div>
        <div className="min-w-0 max-w-[46px] sm:max-w-[115px]">
          <div className="truncate text-[11px] font-extrabold text-[#fffaf5] sm:text-xs">
            {p.name}
          </div>
          <div className="truncate text-[9px] text-amber-200/80 sm:text-[10px]">
            {p.itemsPlaced || 0} {p.itemsPlaced === 1 ? 'dulce' : 'dulces'}
          </div>
        </div>
      </button>
    );
  };

  return (
    <div className="flex items-center gap-1 rounded-full border border-white/15 bg-[#1b0d12]/80 p-1 shadow-xl backdrop-blur-md sm:gap-1.5">
      {renderPerson(p1)}
      <div className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-rose-500/20 sm:h-6 sm:w-6">
        {p1 && p2 ? (
          <Heart className="h-3 w-3 fill-rose-400 text-rose-400 animate-gentle-pulse sm:h-3.5 sm:w-3.5" />
        ) : (
          <Sparkles className="h-3 w-3 text-amber-200" />
        )}
      </div>
      {renderPerson(p2)}
    </div>
  );
};
