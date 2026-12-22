import type { ParticipantProfile, PresetAvatarId, RoomPatchOp, RoomState } from '../types/game';
import { DEFAULT_HOUSE_CONFIG } from '../data/catalog';

const STORAGE_PID_KEY = 'dulce_hogar_pid';
const STORAGE_SOLO_KEY = 'dulce_hogar_solo_room';
const STORAGE_SESSION_KEY = 'dulce_hogar_last_session';

export interface SavedProfileDraft {
  id: string;
  name: string;
  avatarType: 'preset' | 'photo';
  presetAvatar: PresetAvatarId;
  photoDataUrl?: string;
  accentColor: string;
}

export interface SavedSession {
  roomCode: string;
  profile: SavedProfileDraft;
  savedAt: number;
}

export function getOrCreateParticipantId(): string {
  try {
    let id = sessionStorage.getItem(STORAGE_PID_KEY);
    if (!id) {
      id = `p_${Math.random().toString(36).slice(2, 10)}_${Date.now().toString(36)}`;
      sessionStorage.setItem(STORAGE_PID_KEY, id);
    }
    return id;
  } catch {
    return `p_${Math.random().toString(36).slice(2, 10)}`;
  }
}

export function saveLastSession(roomCode: string, profile: SavedProfileDraft) {
  try {
    const data: SavedSession = {
      roomCode,
      profile,
      savedAt: Date.now(),
    };
    localStorage.setItem(STORAGE_SESSION_KEY, JSON.stringify(data));
  } catch {
    // ignore storage quota errors
  }
}

export function loadLastSession(): SavedSession | null {
  try {
    const raw = localStorage.getItem(STORAGE_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedSession;
    if (!parsed?.roomCode || !parsed?.profile?.id) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function clearLastSession() {
  try {
    localStorage.removeItem(STORAGE_SESSION_KEY);
  } catch {
    // ignore
  }
}

export async function compressImageToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
    reader.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Formato de imagen no compatible.'));
      img.onload = () => {
        const size = 192;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la foto.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.82));
      };
      img.src = String(reader.result);
    };
    reader.readAsDataURL(file);
  });
}

async function apiFetch<T>(url: string, init?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers || {}),
    },
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data?.error || `Error ${res.status} al conectar con la sala.`);
  }
  return data as T;
}

export const roomClient = {
  async checkHealth(): Promise<{ ok: boolean; backend?: string; error?: string }> {
    try {
      const res = await fetch('./api/room.php?action=health');
      const data = await res.json().catch(() => ({}));
      if (!res.ok || !data?.ok) {
        return {
          ok: false,
          error: data?.error || 'El servidor PHP/MySQL aún no responde correctamente.',
        };
      }
      return { ok: true, backend: data.backend };
    } catch {
      return {
        ok: false,
        error: 'No hay conexión con ./api/room.php.',
      };
    }
  },

  async createRoom(
    profile: Omit<ParticipantProfile, 'slot' | 'activity' | 'lastSeen' | 'itemsPlaced'>,
    houseTitle: string,
    initialState?: Pick<RoomState, 'houseConfig' | 'decorations' | 'icingStrokes'>
  ): Promise<{ room: RoomState; participant: ParticipantProfile }> {
    return apiFetch('./api/room.php?action=create', {
      method: 'POST',
      body: JSON.stringify({ profile, houseTitle, initialState }),
    });
  },

  async joinRoom(
    code: string,
    profile: Omit<ParticipantProfile, 'slot' | 'activity' | 'lastSeen' | 'itemsPlaced'>
  ): Promise<{ room: RoomState; participant: ParticipantProfile }> {
    return apiFetch('./api/room.php?action=join', {
      method: 'POST',
      body: JSON.stringify({ code: code.trim().toUpperCase(), profile }),
    });
  },

  async fetchState(
    code: string,
    sinceVersion: number
  ): Promise<
    | { unchanged: true; version: number; participants: ParticipantProfile[] }
    | { unchanged: false; room: RoomState }
  > {
    return apiFetch(
      `./api/room.php?action=state&code=${encodeURIComponent(code)}&since=${sinceVersion}`
    );
  },

  async patchRoom(code: string, ops: RoomPatchOp[]): Promise<{ ok: boolean; version: number; room: RoomState }> {
    return apiFetch('./api/room.php?action=patch', {
      method: 'POST',
      body: JSON.stringify({ code, ops }),
    });
  },

  async preparePhotoDownloadUrl(blob: Blob, safeFileName: string): Promise<string> {
    const res = await fetch(
      `./api/room.php?action=prepare_photo&name=${encodeURIComponent(safeFileName)}`,
      {
        method: 'POST',
        headers: {
          'Content-Type': blob.type || 'image/jpeg',
        },
        body: blob,
      }
    );
    const data = await res.json().catch(() => ({}));
    if (!res.ok || !data?.url) {
      throw new Error(data?.error || 'No se pudo preparar la descarga.');
    }
    return String(data.url);
  },

  createSoloRoom(
    profile: Omit<ParticipantProfile, 'slot' | 'activity' | 'lastSeen' | 'itemsPlaced'>,
    houseTitle: string
  ): { room: RoomState; participant: ParticipantProfile } {
    const existing = this.loadSoloRoom();
    const now = Date.now();
    const participant: ParticipantProfile = {
      ...profile,
      slot: 1,
      activity: 'Modo Práctica',
      lastSeen: now,
      itemsPlaced: existing?.decorations.length || 0,
    };
    const room: RoomState = existing
      ? {
          ...existing,
          participants: [participant],
          updatedAt: now,
        }
      : {
          code: 'SOLO',
          version: 1,
          createdAt: now,
          updatedAt: now,
          houseTitle: houseTitle || 'Nuestro Dulce Hogar',
          participants: [participant],
          houseConfig: {
            ...DEFAULT_HOUSE_CONFIG,
            coupleSignText: (houseTitle || 'Nuestro Dulce Hogar').slice(0, 32),
          },
          decorations: [],
          icingStrokes: [],
          reactions: [],
        };
    this.saveSoloRoom(room);
    return { room, participant };
  },

  loadSoloRoom(): RoomState | null {
    try {
      const raw = localStorage.getItem(STORAGE_SOLO_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as RoomState;
      return parsed?.code === 'SOLO' ? parsed : null;
    } catch {
      return null;
    }
  },

  saveSoloRoom(room: RoomState) {
    try {
      localStorage.setItem(STORAGE_SOLO_KEY, JSON.stringify(room));
    } catch {
      // ignore storage quota errors
    }
  },
};
