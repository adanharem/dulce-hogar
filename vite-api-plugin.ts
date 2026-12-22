import type { Plugin, ViteDevServer } from 'vite';

/**
 * Local Vite dev middleware implementing the exact same /api/room.php contract
 * as the production PHP + MySQL backend so multi-tab / LAN-device testing works
 * immediately during development without needing XAMPP started first.
 */

interface DevRoom {
  code: string;
  version: number;
  createdAt: number;
  updatedAt: number;
  houseTitle: string;
  participants: any[];
  houseConfig: Record<string, any>;
  decorations: any[];
  icingStrokes: any[];
  reactions: any[];
}

const rooms = new Map<string, DevRoom>();
const tempPhotos = new Map<
  string,
  { buf: Buffer; mime: string; ext: 'jpg' | 'png'; name: string; expiresAt: number }
>();

function readRawBuffer(req: any, maxBytes: number): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const chunks: Buffer[] = [];
    let total = 0;
    req.on('data', (chunk: Buffer) => {
      const b = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      total += b.length;
      if (total > maxBytes) {
        reject(new Error('Payload too large'));
        return;
      }
      chunks.push(b);
    });
    req.on('end', () => resolve(Buffer.concat(chunks)));
    req.on('error', reject);
  });
}

const DEFAULT_HOUSE_CONFIG = {
  houseStyle: 'classic',
  doughFlavor: 'gingerbread',
  roofStyle: 'shingles',
  roofColor: '#9c2d38',
  doorStyle: 'arched',
  windowStyle: 'arched',
  windowGlowColor: '#ffbe55',
  yardBase: 'snow',
  atmosphere: 'starry',
  snowLevel: 'icicles',
  snowfallIntensity: 65,
  lightingMode: 'night',
  hasSmoke: true,
  hasRoofLights: true,
  roofLightsColorMode: 'warm',
  coupleSignText: 'Nuestro Dulce Hogar',
};

function generateRoomCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return rooms.has(code) ? generateRoomCode() : code;
}

function readJsonBody(req: any): Promise<any> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk: unknown) => {
      raw += String(chunk);
      if (raw.length > 2_500_000) {
        reject(new Error('Payload too large'));
      }
    });
    req.on('end', () => {
      try {
        resolve(raw ? JSON.parse(raw) : {});
      } catch (e) {
        reject(e);
      }
    });
    req.on('error', reject);
  });
}

function sendJson(res: any, status: number, data: unknown) {
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(data));
}

function applyPatchToRoom(room: DevRoom, opObj: any) {
  const now = Date.now();
  switch (opObj.op) {
    case 'set_house_config':
      room.houseConfig = { ...room.houseConfig, ...(opObj.patch || {}) };
      room.version++;
      room.updatedAt = now;
      break;
    case 'set_house_title':
      room.houseTitle = String(opObj.title || 'Nuestro Dulce Hogar').slice(0, 60);
      room.version++;
      room.updatedAt = now;
      break;
    case 'add_decor':
      if (opObj.item && !room.decorations.some((d) => d.id === opObj.item.id)) {
        room.decorations.push(opObj.item);
        const owner = room.participants.find((p) => p.id === opObj.item.placedBy);
        if (owner) owner.itemsPlaced = (owner.itemsPlaced || 0) + 1;
        room.version++;
        room.updatedAt = now;
      }
      break;
    case 'update_decor': {
      const idx = room.decorations.findIndex((d) => d.id === opObj.id);
      if (idx !== -1) {
        room.decorations[idx] = { ...room.decorations[idx], ...(opObj.patch || {}) };
        room.version++;
        room.updatedAt = now;
      }
      break;
    }
    case 'remove_decor': {
      const target = room.decorations.find((d) => d.id === opObj.id);
      if (target) {
        room.decorations = room.decorations.filter((d) => d.id !== opObj.id);
        const owner = room.participants.find((p) => p.id === target.placedBy);
        if (owner && owner.itemsPlaced > 0) owner.itemsPlaced--;
        room.version++;
        room.updatedAt = now;
      }
      break;
    }
    case 'add_stroke':
      if (opObj.stroke && !room.icingStrokes.some((s) => s.id === opObj.stroke.id)) {
        room.icingStrokes.push(opObj.stroke);
        room.version++;
        room.updatedAt = now;
      }
      break;
    case 'remove_stroke':
      if (room.icingStrokes.some((s) => s.id === opObj.id)) {
        room.icingStrokes = room.icingStrokes.filter((s) => s.id !== opObj.id);
        room.version++;
        room.updatedAt = now;
      }
      break;
    case 'clear_all_decor':
      room.decorations = [];
      room.icingStrokes = [];
      room.participants.forEach((p) => {
        p.itemsPlaced = 0;
      });
      room.version++;
      room.updatedAt = now;
      break;
    case 'replace_house':
      if (opObj.houseConfig) {
        room.houseConfig = { ...room.houseConfig, ...opObj.houseConfig };
      }
      room.decorations = Array.isArray(opObj.decorations) ? opObj.decorations : [];
      room.icingStrokes = Array.isArray(opObj.icingStrokes) ? opObj.icingStrokes : [];
      room.participants.forEach((p) => {
        p.itemsPlaced = room.decorations.filter((d: any) => d.placedBy === p.id).length;
      });
      room.version++;
      room.updatedAt = now;
      break;
    case 'send_reaction':
      if (opObj.reaction) {
        room.reactions = [...room.reactions.slice(-24), opObj.reaction];
        room.version++;
        room.updatedAt = now;
      }
      break;
    case 'update_profile': {
      const p = room.participants.find((x) => x.id === opObj.participantId);
      if (p) {
        Object.assign(p, opObj.patch || {});
        room.version++;
        room.updatedAt = now;
      }
      break;
    }
    case 'heartbeat': {
      const p = room.participants.find((x) => x.id === opObj.participantId);
      if (p) {
        p.lastSeen = now;
        if (typeof opObj.activity === 'string') p.activity = opObj.activity;
        if (opObj.cursorPos !== undefined) p.cursorPos = opObj.cursorPos;
      }
      break;
    }
  }
}

export function devRoomApiPlugin(): Plugin {
  return {
    name: 'dev-room-api',
    configureServer(server: ViteDevServer) {
      server.middlewares.use('/api/room.php', async (req, res, next) => {
        try {
          const url = new URL(req.url || '/', 'http://localhost');
          const action = url.searchParams.get('action') || '';

          if (req.method === 'GET' && action === 'health') {
            return sendJson(res, 200, { ok: true, backend: 'vite-dev' });
          }

          if (req.method === 'POST' && action === 'prepare_photo') {
            const buf = await readRawBuffer(req, 4_718_592);
            const isJpg = buf.length > 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
            const isPng =
              buf.length > 8 &&
              buf[0] === 0x89 &&
              buf[1] === 0x50 &&
              buf[2] === 0x4e &&
              buf[3] === 0x47;
            if (!isJpg && !isPng) {
              return sendJson(res, 400, { error: 'Solo se admiten imágenes JPG o PNG.' });
            }
            const ext: 'jpg' | 'png' = isPng ? 'png' : 'jpg';
            const token = Array.from({ length: 32 }, () =>
              Math.floor(Math.random() * 16).toString(16)
            ).join('');
            const rawName = (url.searchParams.get('name') || 'casita-jengibre')
              .replace(/[^a-zA-Z0-9_-]+/g, '-')
              .replace(/^-+|-+$/g, '') || 'casita-jengibre';
            const safeName = rawName.slice(0, 48);
            const now = Date.now();
            for (const [k, v] of tempPhotos.entries()) {
              if (v.expiresAt < now) tempPhotos.delete(k);
            }
            tempPhotos.set(token, {
              buf,
              mime: ext === 'png' ? 'image/png' : 'image/jpeg',
              ext,
              name: safeName,
              expiresAt: now + 180_000,
            });
            return sendJson(res, 200, {
              ok: true,
              url: `./api/room.php?action=photo&token=${token}&ext=${ext}&name=${encodeURIComponent(safeName)}`,
            });
          }

          if ((req.method === 'GET' || req.method === 'HEAD') && action === 'photo') {
            const token = url.searchParams.get('token') || '';
            const entry = tempPhotos.get(token);
            if (!entry || entry.expiresAt < Date.now()) {
              return sendJson(res, 404, { error: 'Foto temporal expirada.' });
            }
            res.statusCode = 200;
            res.setHeader('Content-Type', entry.mime);
            res.setHeader('Content-Disposition', `attachment; filename="${entry.name}.${entry.ext}"`);
            res.setHeader('Content-Length', String(entry.buf.length));
            res.setHeader('Cache-Control', 'private, max-age=120');
            if (req.method === 'GET') {
              res.end(entry.buf);
            } else {
              res.end();
            }
            return;
          }

          if (req.method === 'GET' && action === 'state') {
            const code = (url.searchParams.get('code') || '').trim().toUpperCase();
            const since = Number(url.searchParams.get('since') || '0');
            const room = rooms.get(code);
            if (!room) {
              return sendJson(res, 404, { error: 'Sala no encontrada. Verifica el código.' });
            }
            if (since > 0 && room.version === since) {
              return sendJson(res, 200, {
                unchanged: true,
                version: room.version,
                participants: room.participants,
              });
            }
            return sendJson(res, 200, { unchanged: false, room });
          }

          if (req.method === 'POST') {
            const body = await readJsonBody(req);

            if (action === 'create') {
              const code = generateRoomCode();
              const now = Date.now();
              const profile = body.profile || {};
              const initial = body.initialState || null;
              const pid = profile.id || `p_${Math.random().toString(36).slice(2, 10)}`;
              const initialDecor = Array.isArray(initial?.decorations)
                ? initial.decorations.map((d: any) => ({ ...d, placedBy: pid }))
                : [];
              const initialStrokes = Array.isArray(initial?.icingStrokes)
                ? initial.icingStrokes.map((s: any) => ({ ...s, drawnBy: pid }))
                : [];

              const participant = {
                id: pid,
                slot: 1,
                name: String(profile.name || 'Amor 1').slice(0, 28),
                avatarType: profile.avatarType === 'photo' ? 'photo' : 'preset',
                presetAvatar: profile.presetAvatar || 'ginger_boy',
                photoDataUrl: profile.photoDataUrl || undefined,
                accentColor: profile.accentColor || '#fb7185',
                activity: 'Preparando la masa...',
                cursorPos: null,
                lastSeen: now,
                itemsPlaced: initialDecor.length,
              };
              const houseTitle = String(body.houseTitle || 'Nuestro Dulce Hogar').slice(0, 60);
              const room: DevRoom = {
                code,
                version: 1,
                createdAt: now,
                updatedAt: now,
                houseTitle,
                participants: [participant],
                houseConfig: {
                  ...DEFAULT_HOUSE_CONFIG,
                  coupleSignText: houseTitle.slice(0, 32),
                  ...(initial?.houseConfig || {}),
                },
                decorations: initialDecor,
                icingStrokes: initialStrokes,
                reactions: [],
              };
              rooms.set(code, room);
              return sendJson(res, 200, { room, participant });
            }

            if (action === 'join') {
              const code = String(body.code || '').trim().toUpperCase();
              const room = rooms.get(code);
              if (!room) {
                return sendJson(res, 404, { error: 'No encontramos ninguna casita con ese código.' });
              }
              const now = Date.now();
              const profile = body.profile || {};
              let existing = room.participants.find((p) => p.id === profile.id);
              if (existing) {
                existing.name = String(profile.name || existing.name).slice(0, 28);
                existing.avatarType = profile.avatarType === 'photo' ? 'photo' : 'preset';
                existing.presetAvatar = profile.presetAvatar || existing.presetAvatar;
                if (profile.photoDataUrl) existing.photoDataUrl = profile.photoDataUrl;
                existing.accentColor = profile.accentColor || existing.accentColor;
                existing.lastSeen = now;
                existing.activity = '¡Volvió a la cocina!';
                room.version++;
                return sendJson(res, 200, { room, participant: existing });
              }

              // Allow up to 2 partners; if slot 2 is disconnected > 2 min, replace or reject nicely
              const activeOthers = room.participants.filter((p) => now - p.lastSeen < 120_000);
              if (room.participants.length >= 2 && activeOthers.length >= 2) {
                return sendJson(res, 409, {
                  error: 'Esta casita ya tiene a las 2 personas conectadas. Si cambiaste de dispositivo, pide un código nuevo o espera un momento.',
                });
              }

              const slot = room.participants.some((p) => p.slot === 1) ? 2 : 1;
              const participant = {
                id: profile.id || `p_${Math.random().toString(36).slice(2, 10)}`,
                slot,
                name: String(profile.name || 'Amor 2').slice(0, 28),
                avatarType: profile.avatarType === 'photo' ? 'photo' : 'preset',
                presetAvatar: profile.presetAvatar || 'ginger_girl',
                photoDataUrl: profile.photoDataUrl || undefined,
                accentColor: profile.accentColor || '#fbbf24',
                activity: '¡Se unió a decorar!',
                cursorPos: null,
                lastSeen: now,
                itemsPlaced: 0,
              };

              if (room.participants.length >= 2) {
                room.participants[1] = participant;
              } else {
                room.participants.push(participant);
              }
              room.version++;
              room.updatedAt = now;
              return sendJson(res, 200, { room, participant });
            }

            if (action === 'patch') {
              const code = String(body.code || '').trim().toUpperCase();
              const room = rooms.get(code);
              if (!room) {
                return sendJson(res, 404, { error: 'Sala no encontrada.' });
              }
              const ops = Array.isArray(body.ops) ? body.ops : body.op ? [body] : [];
              for (const opObj of ops) {
                applyPatchToRoom(room, opObj);
              }
              return sendJson(res, 200, {
                ok: true,
                version: room.version,
                room,
              });
            }
          }

          next();
        } catch (err: any) {
          sendJson(res, 500, { error: err?.message || 'Error en el servidor local' });
        }
      });
    },
  };
}
