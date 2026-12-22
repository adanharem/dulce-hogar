import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Eye,
  EyeOff,
  Hand,
  Heart,
  HelpCircle,
  LogOut,
  MoreHorizontal,
  MousePointerClick,
  Music,
  Paintbrush,
  PartyPopper,
  RotateCcw,
  Send,
  Share2,
  Sparkles,
  Undo2,
  Volume2,
  VolumeX,
} from 'lucide-react';
import type {
  ActiveToolMode,
  DecorTypeId,
  HouseConfig,
  IcingStroke,
  LoveReaction,
  ParticipantProfile,
  PipingTipStyle,
  PlacedDecorItem,
  RoomPatchOp,
  RoomState,
} from './types/game';
import { DEFAULT_HOUSE_CONFIG, DECOR_CATALOG, QUICK_LOVE_REACTIONS } from './data/catalog';
import {
  clearLastSession,
  loadLastSession,
  roomClient,
  saveLastSession,
  type SavedSession,
} from './services/roomClient';
import { applyRoomOps } from './services/roomStateOps';
import { soundFx } from './services/soundEffects';
import { GingerbreadCanvas, type GingerbreadCanvasHandle } from './three/GingerbreadCanvas';
import { PartnerCardsBar } from './components/PartnerAvatar';
import { LobbyModal } from './components/LobbyModal';
import { ToolDock } from './components/ToolDock';
import { SelectedItemBar } from './components/SelectedItemBar';
import { PhotoStudioModal } from './components/PhotoStudioModal';
import { QuickGuideModal } from './components/QuickGuideModal';

interface FloatingHeart {
  id: string;
  emoji: string;
  fromName: string;
  message?: string;
  leftPct: number;
}

type SyncStatus = 'synced' | 'syncing' | 'reconnecting' | 'solo';

type UndoAction =
  | { kind: 'remove_decor'; id: string }
  | { kind: 'remove_stroke'; id: string }
  | { kind: 'restore_decor'; item: PlacedDecorItem }
  | {
      kind: 'restore_transform';
      id: string;
      patch: Partial<
        Pick<
          PlacedDecorItem,
          'position' | 'normal' | 'rotationX' | 'rotationY' | 'rotationZ' | 'orientationMode' | 'color' | 'scale'
        >
      >;
    };

interface ConfirmDialogState {
  title: string;
  message: string;
  confirmLabel: string;
  onConfirm: () => void;
}

export function App() {
  const urlRoom = new URLSearchParams(window.location.search).get('room')?.toUpperCase() || '';

  const [room, setRoom] = useState<RoomState | null>(null);
  const [myId, setMyId] = useState<string>('');
  const [editingProfile, setEditingProfile] = useState(false);
  const [savedSession, setSavedSession] = useState<SavedSession | null>(() => loadLastSession());
  const [syncStatus, setSyncStatus] = useState<SyncStatus>('synced');

  const [toolMode, setToolMode] = useState<ActiveToolMode>('place');
  const [selectedDecorType, setSelectedDecorType] = useState<DecorTypeId>('candycane');
  const [selectedDecorColor, setSelectedDecorColor] = useState<string>('#e11d48');
  const [selectedItemId, setSelectedItemId] = useState<string | null>(null);

  const [icingColor, setIcingColor] = useState('#fffaf5');
  const [sprinkleColor, setSprinkleColor] = useState('multicolor');
  const [icingWidth, setIcingWidth] = useState(0.06);
  const [icingStyle, setIcingStyle] = useState<PipingTipStyle>('smooth');
  const lastRealIcingStyleRef = useRef<PipingTipStyle>('smooth');

  const [soundEnabled, setSoundEnabled] = useState(true);
  const [musicPlaying, setMusicPlaying] = useState(false);
  const [zenMode, setZenMode] = useState(false);
  const [photoStudioOpen, setPhotoStudioOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [isCelebrating, setIsCelebrating] = useState(false);
  const [toast, setToast] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const [confirmDialog, setConfirmDialog] = useState<ConfirmDialogState | null>(null);
  const [inviteModalUrl, setInviteModalUrl] = useState<string | null>(null);
  const [promotingSolo, setPromotingSolo] = useState(false);
  const [lovePopoverOpen, setLovePopoverOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [loveNoteInput, setLoveNoteInput] = useState('');
  const [floatingHearts, setFloatingHearts] = useState<FloatingHeart[]>([]);
  const [activeLoveBanner, setActiveLoveBanner] = useState<{
    id: string;
    emoji: string;
    fromName: string;
    message: string;
  } | null>(null);
  const [undoStack, setUndoStack] = useState<UndoAction[]>([]);

  const toastTimerRef = useRef<number | null>(null);
  const loveBannerTimerRef = useRef<number | null>(null);
  const celebrateTimerRef = useRef<number | null>(null);
  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    setToast({ text, tone });
    if (toastTimerRef.current) window.clearTimeout(toastTimerRef.current);
    toastTimerRef.current = window.setTimeout(() => setToast(null), 2800);
  }, []);

  const canvasRef = useRef<GingerbreadCanvasHandle>(null);
  const roomRef = useRef<RoomState | null>(null);
  roomRef.current = room;
  const seenReactionsRef = useRef<Set<string>>(new Set());
  const pendingOpsCountRef = useRef<number>(0);
  const retryQueueRef = useRef<RoomPatchOp[]>([]);

  const isSolo = room?.code === 'SOLO';

  const triggerFloatingReaction = useCallback((reaction: LoveReaction) => {
    const uid = `${reaction.id}_${Math.random().toString(36).slice(2, 6)}`;
    setFloatingHearts((prev) => [
      ...prev.slice(-14),
      {
        id: uid,
        emoji: reaction.emoji,
        fromName: reaction.fromName,
        message: reaction.message,
        leftPct: 18 + Math.random() * 64,
      },
    ]);
    setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => h.id !== uid));
    }, 4500);

    if (reaction.message && reaction.message.trim().length > 0) {
      setActiveLoveBanner({
        id: uid,
        emoji: reaction.emoji,
        fromName: reaction.fromName,
        message: reaction.message.trim(),
      });
      if (loveBannerTimerRef.current) window.clearTimeout(loveBannerTimerRef.current);
      loveBannerTimerRef.current = window.setTimeout(() => {
        setActiveLoveBanner(null);
      }, 6500);
    }
  }, []);

  // Auto-reconnect on refresh when URL ?room= matches saved session
  useEffect(() => {
    if (room || !urlRoom || !savedSession) return;
    if (savedSession.roomCode === urlRoom && savedSession.roomCode !== 'SOLO') {
      roomClient
        .joinRoom(savedSession.roomCode, savedSession.profile)
        .then((res) => {
          setMyId(res.participant.id);
          setRoom(res.room);
          setSyncStatus('synced');
          res.room.reactions.forEach((r) => seenReactionsRef.current.add(r.id));
        })
        .catch(() => {
          // Leave user on LobbyModal so they can see or pick another room
        });
    }
  }, [room, urlRoom, savedSession]);

  useEffect(() => {
    if (!room) return;
    for (const r of room.reactions) {
      if (!seenReactionsRef.current.has(r.id)) {
        seenReactionsRef.current.add(r.id);
        if (r.fromId !== myId) {
          soundFx.playHeartChime();
          triggerFloatingReaction(r);
        }
      }
    }
  }, [room, myId, triggerFloatingReaction]);

  const dispatchOps = useCallback(async (ops: RoomPatchOp[]) => {
    const cur = roomRef.current;
    if (!cur) return;

    setRoom((prev) => {
      if (!prev) return prev;
      const next = applyRoomOps(prev, ops);
      if (prev.code === 'SOLO') {
        roomClient.saveSoloRoom(next);
      }
      return next;
    });

    if (cur.code === 'SOLO') {
      setSyncStatus('solo');
      return;
    }

    pendingOpsCountRef.current++;
    setSyncStatus('syncing');
    const opsToSend = [...retryQueueRef.current, ...ops];
    retryQueueRef.current = [];

    try {
      const res = await roomClient.patchRoom(cur.code, opsToSend);
      if (res?.room && pendingOpsCountRef.current <= 1) {
        setRoom(res.room);
      }
      setSyncStatus('synced');
    } catch {
      // Queue non-heartbeat ops for retry on next sync cycle
      const nonHeartbeats = opsToSend.filter((o) => o.op !== 'heartbeat');
      retryQueueRef.current = [...retryQueueRef.current, ...nonHeartbeats].slice(-30);
      setSyncStatus('reconnecting');
    } finally {
      pendingOpsCountRef.current = Math.max(0, pendingOpsCountRef.current - 1);
    }
  }, []);

  // Polling + retry queue flush
  useEffect(() => {
    if (!room || isSolo) return;

    let cancelled = false;
    const poll = async () => {
      if (cancelled || document.visibilityState === 'hidden') return;
      const cur = roomRef.current;
      if (!cur || cur.code === 'SOLO') return;

      // Flush queued ops first if any failed earlier
      if (retryQueueRef.current.length > 0 && pendingOpsCountRef.current === 0) {
        const queued = [...retryQueueRef.current];
        retryQueueRef.current = [];
        try {
          const patched = await roomClient.patchRoom(cur.code, queued);
          if (!cancelled && patched?.room) {
            setRoom(patched.room);
            setSyncStatus('synced');
          }
          return;
        } catch {
          retryQueueRef.current = queued;
          if (!cancelled) setSyncStatus('reconnecting');
          return;
        }
      }

      if (pendingOpsCountRef.current > 0) return;

      try {
        const res = await roomClient.fetchState(cur.code, cur.version);
        if (cancelled) return;
        setSyncStatus('synced');
        if (res.unchanged) {
          setRoom((prev) => (prev ? { ...prev, participants: res.participants } : prev));
        } else if (res.room && pendingOpsCountRef.current === 0) {
          setRoom((prev) => (!prev || res.room.version >= prev.version ? res.room : prev));
        }
      } catch {
        if (!cancelled) setSyncStatus('reconnecting');
      }
    };

    const interval = setInterval(poll, 850);
    return () => {
      cancelled = true;
      clearInterval(interval);
    };
  }, [room?.code, isSolo]);

  useEffect(() => {
    if (!room || isSolo || !myId) return;
    const labelMap: Record<ActiveToolMode, string> = {
      orbit: 'Admirando',
      place: 'Decorando',
      piping: 'Glaseando',
      select: 'Editando',
    };

    const timer = setInterval(() => {
      if (document.visibilityState === 'hidden') return;
      roomClient
        .patchRoom(room.code, [
          {
            op: 'heartbeat',
            participantId: myId,
            activity: labelMap[toolMode],
          },
        ])
        .catch(() => {});
    }, 4500);

    return () => clearInterval(timer);
  }, [room?.code, isSolo, myId, toolMode]);

  const persistSessionAndSetUrl = (code: string, participant: ParticipantProfile) => {
    saveLastSession(code, {
      id: participant.id,
      name: participant.name,
      avatarType: participant.avatarType,
      presetAvatar: participant.presetAvatar,
      photoDataUrl: participant.photoDataUrl,
      accentColor: participant.accentColor,
    });
    setSavedSession(loadLastSession());
    const url = new URL(window.location.href);
    if (code === 'SOLO') {
      url.searchParams.delete('room');
    } else {
      url.searchParams.set('room', code);
    }
    window.history.replaceState({}, '', url.toString());
  };

  const handleCreateRoom = async (
    profile: Omit<ParticipantProfile, 'slot' | 'activity' | 'lastSeen' | 'itemsPlaced'>,
    houseTitle: string
  ) => {
    const res = await roomClient.createRoom(profile, houseTitle);
    setMyId(res.participant.id);
    setRoom(res.room);
    setSyncStatus('synced');
    persistSessionAndSetUrl(res.room.code, res.participant);
  };

  const handleJoinRoom = async (
    code: string,
    profile: Omit<ParticipantProfile, 'slot' | 'activity' | 'lastSeen' | 'itemsPlaced'>
  ) => {
    const res = await roomClient.joinRoom(code, profile);
    setMyId(res.participant.id);
    setRoom(res.room);
    setSyncStatus('synced');
    res.room.reactions.forEach((r) => seenReactionsRef.current.add(r.id));
    persistSessionAndSetUrl(res.room.code, res.participant);
  };

  const handleResumeSavedSession = async () => {
    if (!savedSession) return;
    if (savedSession.roomCode === 'SOLO') {
      handleStartSolo(savedSession.profile, 'Nuestro Dulce Hogar');
      return;
    }
    await handleJoinRoom(savedSession.roomCode, savedSession.profile);
  };

  const handleStartSolo = (
    profile: Omit<ParticipantProfile, 'slot' | 'activity' | 'lastSeen' | 'itemsPlaced'>,
    houseTitle: string
  ) => {
    const res = roomClient.createSoloRoom(profile, houseTitle);
    setMyId(res.participant.id);
    setRoom(res.room);
    setSyncStatus('solo');
    persistSessionAndSetUrl('SOLO', res.participant);
  };

  const handlePromoteSoloToCouple = async () => {
    if (!room || room.code !== 'SOLO' || promotingSolo) return;
    const me = room.participants.find((p) => p.id === myId) || room.participants[0];
    if (!me) return;
    setPromotingSolo(true);
    try {
      const res = await roomClient.createRoom(
        {
          id: me.id,
          name: me.name,
          avatarType: me.avatarType,
          presetAvatar: me.presetAvatar,
          photoDataUrl: me.photoDataUrl,
          accentColor: me.accentColor,
        },
        room.houseConfig.coupleSignText || room.houseTitle,
        {
          houseConfig: room.houseConfig,
          decorations: room.decorations,
          icingStrokes: room.icingStrokes,
        }
      );
      setMyId(res.participant.id);
      setRoom(res.room);
      setSyncStatus('synced');
      persistSessionAndSetUrl(res.room.code, res.participant);
      const shareUrl = `${window.location.origin}${window.location.pathname}?room=${res.room.code}`;
      const msg = `🎄💖 ¡Mira la casita de jengibre que empecé para nosotros!\nÚnete aquí: ${shareUrl}\nCódigo: ${res.room.code}`;
      navigator.clipboard?.writeText(msg).catch(() => {});
      showToast('💌 Sala creada y enlace copiado para tu pareja');
    } catch (err: any) {
      showToast(
        err?.message || 'No se pudo conectar con MySQL/PHP para crear la sala compartida.',
        'error'
      );
    } finally {
      setPromotingSolo(false);
    }
  };

  const handleLeaveRoom = () => {
    clearLastSession();
    setSavedSession(null);
    setRoom(null);
    setSelectedItemId(null);
    setUndoStack([]);
    setZenMode(false);
    retryQueueRef.current = [];
    const url = new URL(window.location.href);
    url.searchParams.delete('room');
    window.history.replaceState({}, '', url.toString());
  };

  const handleCopyInvite = async () => {
    if (!room || isSolo) return;
    const shareUrl = `${window.location.origin}${window.location.pathname}?room=${room.code}`;
    const msg = `🎄💖 ¡Ven a armar nuestra casita de jengibre conmigo!\nEntra aquí: ${shareUrl}\nCódigo: ${room.code}`;
    try {
      await navigator.clipboard.writeText(msg);
      showToast('💌 Invitación copiada para tu pareja');
    } catch {
      setInviteModalUrl(shareUrl);
    }
  };

  const handlePlaceDecor = useCallback(
    (position: [number, number, number], normal: [number, number, number]) => {
      const id = `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const meta = DECOR_CATALOG.find((d) => d.type === selectedDecorType);
      const item: PlacedDecorItem = {
        id,
        type: selectedDecorType,
        position,
        normal,
        rotationY: 0,
        rotationX: 0,
        rotationZ: 0,
        orientationMode: meta?.defaultOrientation || 'upright',
        scale: meta?.defaultScale || 1,
        color: selectedDecorColor,
        placedBy: myId,
        createdAt: Date.now(),
      };
      soundFx.playPop();
      setUndoStack((s) => [...s.slice(-25), { kind: 'remove_decor', id }]);
      dispatchOps([{ op: 'add_decor', item }]);
    },
    [selectedDecorType, selectedDecorColor, myId, dispatchOps]
  );

  const handleTransformDecor = useCallback(
    (
      id: string,
      patch: Partial<
        Pick<
          PlacedDecorItem,
          'position' | 'normal' | 'rotationX' | 'rotationY' | 'rotationZ' | 'orientationMode' | 'color' | 'scale'
        >
      >
    ) => {
      const prevItem = roomRef.current?.decorations.find((d) => d.id === id);
      if (prevItem) {
        setUndoStack((s) => [
          ...s.slice(-25),
          {
            kind: 'restore_transform',
            id,
            patch: {
              position: prevItem.position,
              normal: prevItem.normal,
              rotationX: prevItem.rotationX || 0,
              rotationY: prevItem.rotationY || 0,
              rotationZ: prevItem.rotationZ || 0,
              orientationMode: prevItem.orientationMode || 'surface',
              color: prevItem.color,
              scale: prevItem.scale,
            },
          },
        ]);
      }
      dispatchOps([{ op: 'update_decor', id, patch }]);
    },
    [dispatchOps]
  );

  const handleAddIcingStroke = useCallback(
    (points: [number, number, number][], normals: [number, number, number][]) => {
      const id = `s_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
      const isChips = icingStyle === 'chips';
      const stroke: IcingStroke = {
        id,
        points,
        normals,
        color: isChips ? selectedDecorColor : icingColor,
        ...(icingStyle === 'sprinkles' ? { sprinkleColor } : {}),
        width: icingWidth,
        style: icingStyle,
        drawnBy: myId,
        createdAt: Date.now(),
      };
      if (isChips) {
        soundFx.playPop();
      } else {
        soundFx.playIcingFinish();
      }
      setUndoStack((s) => [...s.slice(-25), { kind: 'remove_stroke', id }]);
      dispatchOps([{ op: 'add_stroke', stroke }]);
    },
    [icingColor, sprinkleColor, selectedDecorColor, icingWidth, icingStyle, myId, dispatchOps]
  );

  const handleUndo = () => {
    const last = undoStack[undoStack.length - 1];
    if (!last) return;
    setUndoStack((s) => s.slice(0, -1));
    if (last.kind === 'remove_decor') {
      soundFx.playRemove();
      if (selectedItemId === last.id) setSelectedItemId(null);
      dispatchOps([{ op: 'remove_decor', id: last.id }]);
    } else if (last.kind === 'remove_stroke') {
      soundFx.playRemove();
      dispatchOps([{ op: 'remove_stroke', id: last.id }]);
    } else if (last.kind === 'restore_decor') {
      soundFx.playPop();
      dispatchOps([{ op: 'add_decor', item: last.item }]);
    } else if (last.kind === 'restore_transform') {
      soundFx.playPop();
      dispatchOps([
        {
          op: 'update_decor',
          id: last.id,
          patch: last.patch,
        },
      ]);
    }
  };

  const handleSendReaction = (emoji: string, customMessage?: string) => {
    const me = room?.participants.find((p) => p.id === myId);
    const reaction: LoveReaction = {
      id: `r_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`,
      fromId: myId,
      fromName: me?.name || 'Tu amor',
      emoji,
      message: customMessage?.trim() || undefined,
      createdAt: Date.now(),
    };
    seenReactionsRef.current.add(reaction.id);
    soundFx.playHeartChime();
    triggerFloatingReaction(reaction);
    dispatchOps([{ op: 'send_reaction', reaction }]);
  };

  const handleCursorMove = useCallback(
    (pos: [number, number, number] | null) => {
      if (!roomRef.current || roomRef.current.code === 'SOLO' || !myId) return;
      roomClient
        .patchRoom(roomRef.current.code, [
          {
            op: 'heartbeat',
            participantId: myId,
            activity: toolMode === 'piping' ? 'Glaseando' : toolMode === 'place' ? 'Decorando' : 'Mirando',
            cursorPos: pos,
          },
        ])
        .catch(() => {});
    },
    [myId, toolMode]
  );

  const handleExportHouse = () => {
    if (!room) return;
    const payload = {
      format: 'dulce-hogar-v1',
      exportedAt: new Date().toISOString(),
      houseTitle: room.houseTitle,
      houseConfig: room.houseConfig,
      decorations: room.decorations,
      icingStrokes: room.icingStrokes,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const slug = (room.houseConfig.coupleSignText || 'casita-jengibre')
      .toLowerCase()
      .replace(/[^a-z0-9]+/gi, '-');
    a.download = `${slug}-respaldo.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const handleImportHouse = async (file: File) => {
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (
        !parsed ||
        parsed.format !== 'dulce-hogar-v1' ||
        !parsed.houseConfig ||
        !Array.isArray(parsed.decorations) ||
        !Array.isArray(parsed.icingStrokes)
      ) {
        showToast('El archivo no es un respaldo válido de Dulce Hogar.', 'error');
        return;
      }
      setSelectedItemId(null);
      dispatchOps([
        {
          op: 'replace_house',
          houseConfig: { ...DEFAULT_HOUSE_CONFIG, ...parsed.houseConfig },
          decorations: parsed.decorations.slice(0, 350),
          icingStrokes: parsed.icingStrokes.slice(0, 200),
        },
      ]);
      soundFx.playHeartChime();
      showToast('✨ Respaldo de casita cargado correctamente');
    } catch {
      showToast('No se pudo leer el archivo de respaldo.', 'error');
    }
  };

  const myProfile = room?.participants.find((p) => p.id === myId) || null;
  const selectedItem = room?.decorations.find((d) => d.id === selectedItemId) || null;

  const actionPill = (
    <div className="pointer-events-auto flex max-w-[calc(100vw-16px)] items-center gap-0.5 rounded-full border border-white/15 bg-[#1b0d12]/90 p-1 shadow-xl backdrop-blur-xl sm:gap-1">
      {(
        [
          ['orbit', 'Mover', <Hand key="h" className="h-3.5 w-3.5" />],
          ['place', 'Poner', <Sparkles key="p" className="h-3.5 w-3.5" />],
          ['piping', 'Glasear', <Paintbrush key="g" className="h-3.5 w-3.5" />],
          ['select', 'Editar', <MousePointerClick key="s" className="h-3.5 w-3.5" />],
        ] as const
      ).map(([m, label, icon]) => (
        <button
          key={m}
          type="button"
          onClick={() => {
            setToolMode(m);
            if (m === 'piping' && icingStyle === 'chips') {
              setIcingStyle(lastRealIcingStyleRef.current);
            }
            if (m !== 'select') setSelectedItemId(null);
          }}
          className={`flex items-center gap-1 rounded-full px-2 py-1.5 text-[10px] font-bold transition sm:px-3 sm:text-[11px] ${
            toolMode === m
              ? 'bg-gradient-to-r from-rose-500 to-amber-500 text-white shadow'
              : 'text-rose-100/75 hover:bg-white/10'
          }`}
        >
          {icon}
          <span>{label}</span>
        </button>
      ))}

      {undoStack.length > 0 && (
        <button
          type="button"
          onClick={handleUndo}
          className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-amber-200 hover:bg-white/10"
          title="Deshacer"
        >
          <Undo2 className="h-3.5 w-3.5" />
        </button>
      )}

      <div className="mx-0.5 h-4 w-px shrink-0 bg-white/15" />

      <div className="relative shrink-0">
        <button
          type="button"
          onClick={() => setLovePopoverOpen((v) => !v)}
          className="flex h-7 items-center gap-1 rounded-full bg-rose-500/25 px-2 text-[10px] font-bold text-rose-200 transition hover:bg-rose-500/40 sm:px-2.5 sm:text-[11px]"
          title="Enviar amor"
        >
          <Heart className="h-3.5 w-3.5 fill-rose-400 text-rose-400" />
          <span className="hidden sm:inline">Amor</span>
        </button>

        {lovePopoverOpen && (
          <div className="absolute bottom-11 right-0 w-60 rounded-2xl border border-white/15 bg-[#1b0d12]/95 p-3 shadow-2xl backdrop-blur-xl">
            <div className="mb-2 flex justify-between gap-1">
              {QUICK_LOVE_REACTIONS.map((r) => (
                <button
                  key={r.emoji}
                  type="button"
                  onClick={() => {
                    handleSendReaction(r.emoji);
                    setLovePopoverOpen(false);
                  }}
                  title={r.label}
                  className="flex h-9 w-9 items-center justify-center rounded-xl bg-white/5 text-lg transition hover:scale-110 hover:bg-rose-500/25"
                >
                  {r.emoji}
                </button>
              ))}
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!loveNoteInput.trim()) return;
                handleSendReaction('💌', loveNoteInput);
                setLoveNoteInput('');
                setLovePopoverOpen(false);
              }}
              className="flex items-center gap-1.5"
            >
              <input
                type="text"
                maxLength={36}
                value={loveNoteInput}
                onChange={(e) => setLoveNoteInput(e.target.value)}
                placeholder="Nota dulce..."
                className="w-full rounded-xl border border-white/15 bg-black/35 px-2.5 py-1.5 text-xs text-white placeholder-white/40 outline-none focus:border-rose-400"
              />
              <button
                type="submit"
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-xl bg-rose-500 text-white hover:bg-rose-400"
                aria-label="Enviar nota"
              >
                <Send className="h-3.5 w-3.5" />
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );

  const hasCheckedGuideRef = useRef(false);
  useEffect(() => {
    if (!room || editingProfile || hasCheckedGuideRef.current) return;
    hasCheckedGuideRef.current = true;
    try {
      if (localStorage.getItem('dulce_hogar_guide_seen') !== '1') {
        setGuideOpen(true);
      }
    } catch {
      // ignore storage errors
    }
  }, [room, editingProfile]);

  const dismissGuide = () => {
    setGuideOpen(false);
    try {
      localStorage.setItem('dulce_hogar_guide_seen', '1');
    } catch {
      // ignore storage errors
    }
  };

  // Desktop keyboard shortcuts (Ctrl+Z undo, Delete/Backspace remove selected, 1-4 tools, Esc close)
  const shortcutRef = useRef<{
    enabled: boolean;
    undoCount: number;
    selectedItem: PlacedDecorItem | null;
    zenMode: boolean;
    lovePopoverOpen: boolean;
    mobileMenuOpen: boolean;
    handleUndo: () => void;
    deleteSelected: (item: PlacedDecorItem) => void;
    clearOverlays: () => void;
    setTool: (m: ActiveToolMode) => void;
    exitZen: () => void;
  }>({
    enabled: false,
    undoCount: 0,
    selectedItem: null,
    zenMode: false,
    lovePopoverOpen: false,
    mobileMenuOpen: false,
    handleUndo: () => {},
    deleteSelected: () => {},
    clearOverlays: () => {},
    setTool: () => {},
    exitZen: () => {},
  });

  shortcutRef.current = {
    enabled: Boolean(room && !editingProfile && !photoStudioOpen && !guideOpen && !confirmDialog && !isCelebrating),
    undoCount: undoStack.length,
    selectedItem,
    zenMode,
    lovePopoverOpen,
    mobileMenuOpen,
    handleUndo,
    deleteSelected: (item: PlacedDecorItem) => {
      soundFx.playRemove();
      setUndoStack((s) => [...s.slice(-25), { kind: 'restore_decor', item }]);
      dispatchOps([{ op: 'remove_decor', id: item.id }]);
      setSelectedItemId(null);
    },
    clearOverlays: () => {
      if (lovePopoverOpen) setLovePopoverOpen(false);
      else if (mobileMenuOpen) setMobileMenuOpen(false);
      else if (inviteModalUrl) setInviteModalUrl(null);
      else if (selectedItemId) setSelectedItemId(null);
      else if (zenMode) setZenMode(false);
    },
    setTool: (m: ActiveToolMode) => {
      setToolMode(m);
      if (m === 'piping' && icingStyle === 'chips') {
        setIcingStyle(lastRealIcingStyleRef.current);
      }
      if (m !== 'select') setSelectedItemId(null);
    },
    exitZen: () => setZenMode(false),
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }

      if (e.key === 'Escape') {
        shortcutRef.current.clearOverlays();
        return;
      }

      if (!shortcutRef.current.enabled) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        if (shortcutRef.current.undoCount > 0) {
          e.preventDefault();
          shortcutRef.current.handleUndo();
        }
        return;
      }

      if ((e.key === 'Delete' || e.key === 'Backspace') && shortcutRef.current.selectedItem) {
        e.preventDefault();
        shortcutRef.current.deleteSelected(shortcutRef.current.selectedItem);
        return;
      }

      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        if (e.key === '1') shortcutRef.current.setTool('orbit');
        else if (e.key === '2') shortcutRef.current.setTool('place');
        else if (e.key === '3') shortcutRef.current.setTool('piping');
        else if (e.key === '4') shortcutRef.current.setTool('select');
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const handleCelebrateFinish = () => {
    if (!room || isCelebrating) return;
    setSelectedItemId(null);
    setLovePopoverOpen(false);
    setMobileDrawerOpen(false);
    setMobileMenuOpen(false);
    setZenMode(false);
    setIsCelebrating(true);
    soundFx.playCelebrationFanfare();
    handleSendReaction('🎉', '¡Terminamos nuestra casita!');

    const emojis = ['🎉', '💖', '✨', '🎄', '🏠', '🥂', '❄️', '💝'];
    const me = room.participants.find((p) => p.id === myId);
    const burst: FloatingHeart[] = emojis.map((emoji, idx) => ({
      id: `cel_${Date.now()}_${idx}`,
      emoji,
      fromName: idx === 0 ? me?.name || 'Dulce Hogar' : '',
      leftPct: 10 + ((idx * 11 + Math.random() * 6) % 80),
    }));
    setFloatingHearts((prev) => [...prev.slice(-6), ...burst]);
    window.setTimeout(() => {
      setFloatingHearts((prev) => prev.filter((h) => !h.id.startsWith('cel_')));
    }, 4200);

    if (celebrateTimerRef.current) window.clearTimeout(celebrateTimerRef.current);
    celebrateTimerRef.current = window.setTimeout(() => {
      setIsCelebrating(false);
      setPhotoStudioOpen(true);
    }, 3600);
  };

  return (
    <div className="relative h-full w-full overflow-hidden bg-[#131d38]">
      <GingerbreadCanvas
        ref={canvasRef}
        houseConfig={room?.houseConfig || DEFAULT_HOUSE_CONFIG}
        decorations={room?.decorations || []}
        icingStrokes={room?.icingStrokes || []}
        participants={room?.participants || []}
        myId={myId}
        toolMode={zenMode || isCelebrating ? 'orbit' : toolMode}
        selectedDecorType={selectedDecorType}
        selectedDecorColor={selectedDecorColor}
        selectedItemId={zenMode || isCelebrating ? null : selectedItemId}
        icingColor={icingStyle === 'chips' ? selectedDecorColor : icingColor}
        sprinkleColor={sprinkleColor}
        icingWidth={icingWidth}
        icingStyle={icingStyle}
        isLobbyOpen={!room || editingProfile}
        isCelebrating={isCelebrating}
        onPlaceDecor={handlePlaceDecor}
        onTransformDecor={handleTransformDecor}
        onSelectItem={(id) => {
          setSelectedItemId(id);
          if (id) setToolMode('select');
        }}
        onAddIcingStroke={handleAddIcingStroke}
        onCursorMove={handleCursorMove}
      />

      {/* Floating Love Reactions Overlay */}
      <div className="pointer-events-none fixed inset-0 z-40 overflow-hidden">
        {floatingHearts.map((h) => (
          <div
            key={h.id}
            className="animate-float-heart absolute bottom-24 flex flex-col items-center"
            style={{ left: `${h.leftPct}%` }}
          >
            <span className="text-4xl drop-shadow-lg">{h.emoji}</span>
            {h.fromName && (
              <span className="mt-1 rounded-full bg-rose-950/90 px-3 py-0.5 text-[11px] font-bold text-rose-100 shadow-lg">
                {h.fromName}
                {h.message ? `: ${h.message}` : ''}
              </span>
            )}
          </div>
        ))}
      </div>

      {/* Persistent Readable Love Message Banner (6.5s) */}
      {activeLoveBanner && (
        <button
          type="button"
          onClick={() => setActiveLoveBanner(null)}
          className="fixed left-1/2 top-16 z-40 flex max-w-[90vw] -translate-x-1/2 items-center gap-2 rounded-2xl border border-rose-300/45 bg-[#2a0f19]/92 px-4 py-2.5 text-left shadow-2xl backdrop-blur-xl transition hover:scale-[1.01] sm:top-20"
          title="Toca para cerrar"
        >
          <span className="text-xl leading-none">{activeLoveBanner.emoji}</span>
          <div className="min-w-0">
            <div className="text-[10px] font-extrabold uppercase tracking-wider text-rose-300">
              Mensaje de {activeLoveBanner.fromName}
            </div>
            <div className="text-xs font-bold text-[#fffaf5] sm:text-sm">
              {activeLoveBanner.message}
            </div>
          </div>
        </button>
      )}

      {/* Finish Celebration Overlay Banner */}
      {room && isCelebrating && (
        <div className="pointer-events-none fixed inset-x-0 top-6 z-40 flex justify-center px-4">
          <div className="rounded-3xl border border-amber-300/45 bg-gradient-to-r from-[#2c101b]/95 via-[#3d1522]/95 to-[#2c101b]/95 px-6 py-4 text-center shadow-2xl backdrop-blur-xl">
            <div className="inline-flex items-center gap-1.5 rounded-full bg-amber-400/15 px-3 py-0.5 text-[11px] font-extrabold uppercase tracking-wider text-amber-200">
              <Sparkles className="h-3.5 w-3.5" />
              ¡Casita Terminada!
            </div>
            <h2 className="mt-1.5 font-display text-xl font-extrabold text-white sm:text-2xl">
              {room.houseConfig.coupleSignText || room.houseTitle}
            </h2>
            <p className="mt-0.5 text-xs font-semibold text-rose-100/80">
              Abriendo su Postal Navideña en un momento...
            </p>
          </div>
        </div>
      )}

      {/* Zen Mode Restore Pill */}
      {room && zenMode && !isCelebrating && (
        <button
          type="button"
          onClick={() => setZenMode(false)}
          className="fixed right-4 top-4 z-30 flex items-center gap-1.5 rounded-full border border-white/20 bg-[#1b0d12]/75 px-3.5 py-2 text-xs font-bold text-white shadow-xl backdrop-blur-md transition hover:bg-[#1b0d12]"
        >
          <Eye className="h-4 w-4 text-amber-300" />
          Mostrar controles
        </button>
      )}

      {/* Active Room HUD */}
      {room && !zenMode && !isCelebrating && (
        <>
          <header className="pointer-events-none fixed left-0 right-0 top-0 z-30 flex items-center justify-between gap-1.5 p-2 sm:gap-2 sm:p-4">
            <div className="pointer-events-auto flex min-w-0 shrink items-center gap-2">
              <PartnerCardsBar
                participants={room.participants}
                myId={myId}
                roomCode={room.code}
                onEditMyProfile={() => setEditingProfile(true)}
                onCopyInvite={handleCopyInvite}
              />

              {!isSolo && (
                <span
                  title={
                    syncStatus === 'synced'
                      ? 'Sincronizado en tiempo real'
                      : syncStatus === 'syncing'
                      ? 'Guardando cambios...'
                      : 'Reconectando...'
                  }
                  className={`hidden items-center gap-1.5 rounded-full border px-2.5 py-1 text-[10px] font-bold backdrop-blur-md lg:inline-flex ${
                    syncStatus === 'reconnecting'
                      ? 'border-amber-300/40 bg-amber-950/70 text-amber-200'
                      : 'border-emerald-300/25 bg-emerald-950/50 text-emerald-200'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      syncStatus === 'reconnecting'
                        ? 'animate-ping bg-amber-400'
                        : syncStatus === 'syncing'
                        ? 'bg-sky-300'
                        : 'bg-emerald-400'
                    }`}
                  />
                  {syncStatus === 'reconnecting'
                    ? 'Reconectando...'
                    : syncStatus === 'syncing'
                    ? 'Guardando'
                    : 'En vivo'}
                </span>
              )}
            </div>

            <div className="pointer-events-auto relative flex shrink-0 items-center gap-1 sm:gap-1.5">
              {/* Desktop inline actions (hidden on narrow phones so top bar NEVER collides!) */}
              <div className="hidden items-center gap-1.5 sm:flex">
                {isSolo ? (
                  <button
                    type="button"
                    disabled={promotingSolo}
                    onClick={handlePromoteSoloToCouple}
                    className="flex items-center gap-1 rounded-full border border-rose-300/40 bg-rose-500/20 px-3 py-2 text-xs font-extrabold text-rose-100 backdrop-blur-md transition hover:bg-rose-500/35"
                    title="Convertir esta casita en sala compartida para invitar a tu pareja"
                  >
                    <Share2 className="h-3.5 w-3.5 text-rose-300" />
                    <span>{promotingSolo ? 'Creando...' : 'Invitar pareja'}</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={handleCopyInvite}
                    className="flex items-center gap-1.5 rounded-full border border-white/15 bg-[#1b0d12]/78 px-3 py-2 text-xs font-extrabold text-amber-100 shadow-lg backdrop-blur-md transition hover:bg-white/10"
                    title="Copiar invitación"
                  >
                    {toast?.tone === 'success' && toast.text.includes('Invitación') ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5 text-amber-300" />
                    )}
                    <span className="font-mono tracking-wider">{room.code}</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={() => {
                    const next = !soundEnabled;
                    setSoundEnabled(next);
                    soundFx.setEnabled(next);
                    if (!next) setMusicPlaying(false);
                  }}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#1b0d12]/80 text-rose-100 backdrop-blur-md transition hover:bg-white/15"
                  title={soundEnabled ? 'Silenciar' : 'Sonido'}
                >
                  {soundEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    const playing = soundFx.toggleMusic();
                    setMusicPlaying(playing);
                    if (playing) setSoundEnabled(true);
                  }}
                  className={`flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-md transition ${
                    musicPlaying
                      ? 'border-amber-300/60 bg-amber-500/25 text-amber-200'
                      : 'border-white/15 bg-[#1b0d12]/80 text-rose-100 hover:bg-white/15'
                  }`}
                  title={musicPlaying ? 'Pausar música navideña' : 'Música navideña suave'}
                >
                  <Music className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => canvasRef.current?.resetCamera()}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#1b0d12]/78 text-rose-100 backdrop-blur-md transition hover:bg-white/15"
                  title="Centrar vista"
                >
                  <RotateCcw className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setZenMode(true)}
                  className="hidden h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#1b0d12]/78 text-rose-100 backdrop-blur-md transition hover:bg-white/15 md:flex"
                  title="Vista limpia (ocultar botones)"
                >
                  <EyeOff className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={() => setGuideOpen(true)}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#1b0d12]/78 text-rose-100 backdrop-blur-md transition hover:bg-white/15"
                  title="Guía rápida"
                >
                  <HelpCircle className="h-4 w-4" />
                </button>

                <button
                  type="button"
                  onClick={handleCelebrateFinish}
                  className="flex items-center gap-1.5 rounded-full border border-amber-300/40 bg-amber-500/20 px-3 py-2 text-xs font-extrabold text-amber-100 backdrop-blur-md transition hover:bg-amber-500/35"
                  title="Celebrar que terminaron su casita y guardar postal"
                >
                  <PartyPopper className="h-3.5 w-3.5 text-amber-300" />
                  <span>¡Terminamos!</span>
                </button>

                <button
                  type="button"
                  onClick={handleLeaveRoom}
                  className="flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#1b0d12]/80 text-rose-100/80 backdrop-blur-md transition hover:bg-red-500/25 hover:text-white"
                  title="Salir de esta sala"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>

              {/* Mobile compact "..." overflow menu */}
              <div className="relative sm:hidden">
                <button
                  type="button"
                  onClick={() => setMobileMenuOpen((v) => !v)}
                  className="flex h-8 w-8 items-center justify-center rounded-full border border-white/15 bg-[#1b0d12]/85 text-rose-100 backdrop-blur-md"
                  aria-label="Más opciones"
                >
                  <MoreHorizontal className="h-4 w-4" />
                </button>

                {mobileMenuOpen && (
                  <div className="absolute right-0 top-10 w-48 rounded-2xl border border-white/15 bg-[#1b0d12]/95 p-1.5 text-xs font-bold text-rose-50 shadow-2xl backdrop-blur-xl">
                    {isSolo ? (
                      <button
                        type="button"
                        disabled={promotingSolo}
                        onClick={() => {
                          setMobileMenuOpen(false);
                          handlePromoteSoloToCouple();
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-rose-200 hover:bg-white/10"
                      >
                        <Share2 className="h-3.5 w-3.5" />
                        <span>{promotingSolo ? 'Creando sala...' : 'Invitar pareja'}</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          handleCopyInvite();
                        }}
                        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-amber-200 hover:bg-white/10"
                      >
                        <Copy className="h-3.5 w-3.5" />
                        <span>Copiar código ({room.code})</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() => {
                        const next = !soundEnabled;
                        setSoundEnabled(next);
                        soundFx.setEnabled(next);
                        if (!next) setMusicPlaying(false);
                        setMobileMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-white/10"
                    >
                      {soundEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                      <span>{soundEnabled ? 'Silenciar sonido' : 'Activar sonido'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        const playing = soundFx.toggleMusic();
                        setMusicPlaying(playing);
                        if (playing) setSoundEnabled(true);
                        setMobileMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-amber-100 hover:bg-white/10"
                    >
                      <Music className="h-3.5 w-3.5 text-amber-300" />
                      <span>{musicPlaying ? 'Pausar música' : 'Música navideña'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        canvasRef.current?.resetCamera();
                        setMobileMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-white/10"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>Centrar casita</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setZenMode(true);
                        setMobileMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-white/10"
                    >
                      <EyeOff className="h-3.5 w-3.5" />
                      <span>Vista limpia</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setGuideOpen(true);
                        setMobileMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left hover:bg-white/10"
                    >
                      <HelpCircle className="h-3.5 w-3.5 text-amber-300" />
                      <span>Guía rápida</span>
                    </button>

                    <button
                      type="button"
                      onClick={handleCelebrateFinish}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-amber-200 hover:bg-amber-500/15"
                    >
                      <PartyPopper className="h-3.5 w-3.5 text-amber-300" />
                      <span>¡Terminamos! 🎉</span>
                    </button>

                    <div className="my-1 h-px bg-white/10" />

                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        handleLeaveRoom();
                      }}
                      className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-left text-red-300 hover:bg-red-500/20"
                    >
                      <LogOut className="h-3.5 w-3.5" />
                      <span>Salir de sala</span>
                    </button>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => setPhotoStudioOpen(true)}
                className="flex items-center gap-1 rounded-full bg-gradient-to-r from-rose-500 to-amber-500 px-3 py-1.5 text-[11px] font-extrabold text-white shadow-lg shadow-rose-950/60 transition hover:brightness-110 active:scale-95 sm:gap-1.5 sm:px-4 sm:py-2 sm:text-xs"
              >
                <Camera className="h-3.5 w-3.5 sm:h-4 sm:w-4" />
                <span>Foto</span>
              </button>
            </div>
          </header>

          {/* In-app Toast Notification */}
          {toast && (
            <div
              className={`fixed left-1/2 top-16 z-50 -translate-x-1/2 rounded-full border px-4 py-1.5 text-xs font-bold shadow-xl backdrop-blur-md ${
                toast.tone === 'error'
                  ? 'border-red-300/40 bg-red-950/92 text-red-100'
                  : 'border-emerald-300/40 bg-emerald-950/92 text-emerald-100'
              }`}
            >
              {toast.text}
            </div>
          )}

          {/* Active Candy / Brush Indicator Pill */}
          {!selectedItem && toolMode === 'place' && !mobileDrawerOpen && (
            <div className="pointer-events-none fixed left-1/2 top-14 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-white/15 bg-[#1b0d12]/78 px-3 py-1 text-[11px] font-bold text-rose-50 shadow-lg backdrop-blur-md sm:top-20">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/50"
                style={{ backgroundColor: selectedDecorColor }}
              />
              <span>{DECOR_CATALOG.find((d) => d.type === selectedDecorType)?.emoji || '🍬'}</span>
              <span className="max-w-[130px] truncate sm:max-w-none">
                {DECOR_CATALOG.find((d) => d.type === selectedDecorType)?.name || 'Dulce'}
              </span>
              <span className="text-[10px] text-amber-200/80">• toca la casita</span>
            </div>
          )}

          {!selectedItem && toolMode === 'piping' && icingStyle === 'chips' && !mobileDrawerOpen && (
            <div className="pointer-events-none fixed left-1/2 top-14 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-amber-300/30 bg-[#1b0d12]/82 px-3 py-1 text-[11px] font-bold text-amber-50 shadow-lg backdrop-blur-md sm:top-20">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/50"
                style={{ backgroundColor: selectedDecorColor }}
              />
              <span>🍫</span>
              <span>Espolvorear chispitas</span>
              <span className="text-[10px] text-amber-200/80">• toca o desliza</span>
            </div>
          )}

          {!selectedItem && toolMode === 'piping' && icingStyle === 'sprinkles' && !mobileDrawerOpen && (
            <div className="pointer-events-none fixed left-1/2 top-14 z-20 flex -translate-x-1/2 items-center gap-1.5 rounded-full border border-rose-300/30 bg-[#1b0d12]/82 px-3 py-1 text-[11px] font-bold text-rose-50 shadow-lg backdrop-blur-md sm:top-20">
              <span
                className="h-2.5 w-2.5 shrink-0 rounded-full border border-white/50"
                style={{ backgroundColor: icingColor }}
              />
              <span>✨</span>
              <span>Glaseado con chispitas</span>
              <span className="text-[10px] text-amber-200/80">• desliza en la casa</span>
            </div>
          )}

          {/* Selected Item Contextual Controls */}
          {selectedItem && (
            <SelectedItemBar
              item={selectedItem}
              onPreviewTransform={(patch) =>
                canvasRef.current?.previewDecorTransform(selectedItem.id, patch)
              }
              onUpdate={(patch) => handleTransformDecor(selectedItem.id, patch)}
              onNudge={(dx, dy) => {
                const res = canvasRef.current?.nudgeDecor(selectedItem.id, dx, dy);
                if (res) {
                  handleTransformDecor(selectedItem.id, res);
                }
              }}
              onDuplicate={() => {
                const dupId = `d_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
                const dup: PlacedDecorItem = {
                  ...selectedItem,
                  id: dupId,
                  position: [
                    selectedItem.position[0] + 0.25,
                    selectedItem.position[1],
                    selectedItem.position[2] + 0.12,
                  ],
                  placedBy: myId,
                  createdAt: Date.now(),
                };
                soundFx.playPop();
                setUndoStack((s) => [...s.slice(-25), { kind: 'remove_decor', id: dupId }]);
                dispatchOps([{ op: 'add_decor', item: dup }]);
                setSelectedItemId(dupId);
              }}
              onDelete={() => {
                soundFx.playRemove();
                setUndoStack((s) => [...s.slice(-25), { kind: 'restore_decor', item: selectedItem }]);
                dispatchOps([{ op: 'remove_decor', id: selectedItem.id }]);
                setSelectedItemId(null);
              }}
              onDeselect={() => setSelectedItemId(null)}
            />
          )}

          {/* Sleek Customization Dock */}
          <ToolDock
            houseConfig={room.houseConfig}
            toolMode={toolMode}
            selectedDecorType={selectedDecorType}
            selectedDecorColor={selectedDecorColor}
            icingColor={icingColor}
            sprinkleColor={sprinkleColor}
            icingWidth={icingWidth}
            icingStyle={icingStyle}
            mobileOpen={mobileDrawerOpen}
            hideMobileBar={Boolean(selectedItem)}
            onMobileOpenChange={setMobileDrawerOpen}
            mobileTopSlot={actionPill}
            onChangeHouseConfig={(patch: Partial<HouseConfig>) =>
              dispatchOps([{ op: 'set_house_config', patch }])
            }
            onChangeToolMode={(m) => {
              setToolMode(m);
              if (m !== 'select') setSelectedItemId(null);
            }}
            onSelectDecorCatalogItem={(type, defColor) => {
              setSelectedDecorType(type);
              setSelectedDecorColor(defColor);
              setToolMode('place');
              setSelectedItemId(null);
            }}
            onChangeDecorColor={setSelectedDecorColor}
            onChangeIcingColor={setIcingColor}
            onChangeSprinkleColor={setSprinkleColor}
            onChangeIcingWidth={setIcingWidth}
            onChangeIcingStyle={(s) => {
              if (s !== 'chips') {
                lastRealIcingStyleRef.current = s;
              }
              setIcingStyle(s);
            }}
            onStartChipScatter={() => {
              if (selectedDecorType !== 'chocochip') {
                setSelectedDecorType('chocochip');
                setSelectedDecorColor('#4a2515');
              }
              setIcingStyle('chips');
              setToolMode('piping');
              setSelectedItemId(null);
            }}
            onUndoLastStroke={() => {
              const lastStroke = room.icingStrokes[room.icingStrokes.length - 1];
              if (lastStroke) {
                soundFx.playRemove();
                dispatchOps([{ op: 'remove_stroke', id: lastStroke.id }]);
              }
            }}
            onClearAllDecor={() => {
              setConfirmDialog({
                title: '¿Limpiar toda la decoración?',
                message: 'Se quitarán los dulces y trazos de glaseado actuales de la sala.',
                confirmLabel: 'Sí, limpiar todo',
                onConfirm: () => {
                  soundFx.playRemove();
                  setSelectedItemId(null);
                  setUndoStack([]);
                  dispatchOps([{ op: 'clear_all_decor' }]);
                  setConfirmDialog(null);
                  showToast('Casita lista para volver a decorar');
                },
              });
            }}
            onExportHouse={handleExportHouse}
            onImportHouse={handleImportHouse}
          />

          {/* Desktop Floating Action Pill (hidden while item editor dock is open to avoid overlap) */}
          {!selectedItem && (
            <div className="pointer-events-none fixed bottom-4 right-4 z-20 hidden md:flex">
              {actionPill}
            </div>
          )}
        </>
      )}

      {/* Lobby / Profile Edit Modal */}
      {(!room || editingProfile) && (
        <LobbyModal
          initialRoomCode={urlRoom}
          initialProfile={myProfile}
          savedSession={savedSession}
          isEditingProfileOnly={editingProfile}
          onCloseEdit={() => setEditingProfile(false)}
          onResumeSession={handleResumeSavedSession}
          onCreateRoom={handleCreateRoom}
          onJoinRoom={handleJoinRoom}
          onStartSolo={handleStartSolo}
          onUpdateProfile={(patch) => {
            if (!myId) return;
            dispatchOps([{ op: 'update_profile', participantId: myId, patch }]);
            if (myProfile) {
              saveLastSession(room?.code || 'SOLO', {
                id: myProfile.id,
                name: patch.name ?? myProfile.name,
                avatarType: patch.avatarType ?? myProfile.avatarType,
                presetAvatar: patch.presetAvatar ?? myProfile.presetAvatar,
                photoDataUrl: patch.photoDataUrl ?? myProfile.photoDataUrl,
                accentColor: patch.accentColor ?? myProfile.accentColor,
              });
            }
          }}
        />
      )}

      {/* Photo Studio Modal */}
      {room && (
        <PhotoStudioModal
          isOpen={photoStudioOpen}
          participants={room.participants}
          houseTitle={room.houseConfig.coupleSignText || room.houseTitle}
          roomCode={room.code}
          decorCount={room.decorations.length}
          captureHouseImage={(w, h) => canvasRef.current?.captureSnapshot(w, h) || ''}
          onSetCameraPreset={(p) => canvasRef.current?.setCameraPreset(p)}
          onClose={() => setPhotoStudioOpen(false)}
        />
      )}

      {/* First-time Quick Guide Modal */}
      <QuickGuideModal isOpen={guideOpen} onClose={dismissGuide} />

      {/* In-App Confirmation Dialog */}
      {confirmDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-xs rounded-3xl border border-white/15 bg-[#1b0d12]/95 p-5 text-center shadow-2xl">
            <h3 className="font-display text-lg font-bold text-white">{confirmDialog.title}</h3>
            <p className="mt-1.5 text-xs text-rose-100/80">{confirmDialog.message}</p>
            <div className="mt-4 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDialog(null)}
                className="flex-1 rounded-2xl border border-white/15 bg-white/5 py-2 text-xs font-bold text-white/80 hover:bg-white/10"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDialog.onConfirm}
                className="flex-1 rounded-2xl bg-red-500 py-2 text-xs font-extrabold text-white hover:bg-red-400"
              >
                {confirmDialog.confirmLabel}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Manual Invite Link Fallback Modal (if Clipboard API unavailable on HTTP) */}
      {inviteModalUrl && room && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/65 p-4 backdrop-blur-sm">
          <div className="w-full max-w-sm rounded-3xl border border-amber-300/30 bg-[#1b0d12]/95 p-5 text-center shadow-2xl">
            <h3 className="font-display text-lg font-bold text-white">Invita a tu pareja</h3>
            <p className="mt-1 text-xs text-rose-100/80">
              Comparte este código o enlace directo:
            </p>
            <div className="mt-3 rounded-2xl border border-amber-300/30 bg-black/40 py-2 font-mono text-xl font-extrabold tracking-[0.25em] text-amber-200">
              {room.code}
            </div>
            <input
              type="text"
              readOnly
              value={inviteModalUrl}
              onFocus={(e) => e.currentTarget.select()}
              className="mt-2.5 w-full rounded-xl border border-white/15 bg-black/35 px-3 py-2 text-xs text-rose-100 outline-none"
            />
            <button
              type="button"
              onClick={() => setInviteModalUrl(null)}
              className="mt-4 w-full rounded-2xl bg-gradient-to-r from-rose-500 to-amber-500 py-2.5 text-xs font-extrabold text-white"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
