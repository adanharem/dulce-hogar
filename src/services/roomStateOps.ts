import type { RoomPatchOp, RoomState } from '../types/game';

/**
 * Pure, immutable state transition function for optimistic updates and tests.
 */
export function applyRoomOps(prev: RoomState, ops: RoomPatchOp[], now = Date.now()): RoomState {
  let houseConfig = prev.houseConfig;
  let houseTitle = prev.houseTitle;
  let participants = prev.participants;
  let decorations = prev.decorations;
  let icingStrokes = prev.icingStrokes;
  let reactions = prev.reactions;
  let mutated = false;

  for (const op of ops) {
    switch (op.op) {
      case 'set_house_config':
        houseConfig = { ...houseConfig, ...op.patch };
        mutated = true;
        break;

      case 'set_house_title':
        houseTitle = op.title.trim().slice(0, 60) || 'Nuestro Dulce Hogar';
        mutated = true;
        break;

      case 'add_decor':
        if (!decorations.some((d) => d.id === op.item.id)) {
          decorations = [...decorations, op.item];
          participants = participants.map((p) =>
            p.id === op.item.placedBy ? { ...p, itemsPlaced: (p.itemsPlaced || 0) + 1 } : p
          );
          mutated = true;
        }
        break;

      case 'update_decor':
        decorations = decorations.map((d) => (d.id === op.id ? { ...d, ...op.patch } : d));
        mutated = true;
        break;

      case 'remove_decor': {
        const target = decorations.find((d) => d.id === op.id);
        if (target) {
          decorations = decorations.filter((d) => d.id !== op.id);
          participants = participants.map((p) =>
            p.id === target.placedBy && p.itemsPlaced > 0
              ? { ...p, itemsPlaced: p.itemsPlaced - 1 }
              : p
          );
          mutated = true;
        }
        break;
      }

      case 'add_stroke':
        if (!icingStrokes.some((s) => s.id === op.stroke.id)) {
          icingStrokes = [...icingStrokes, op.stroke];
          mutated = true;
        }
        break;

      case 'remove_stroke':
        if (icingStrokes.some((s) => s.id === op.id)) {
          icingStrokes = icingStrokes.filter((s) => s.id !== op.id);
          mutated = true;
        }
        break;

      case 'clear_all_decor':
        decorations = [];
        icingStrokes = [];
        participants = participants.map((p) => ({ ...p, itemsPlaced: 0 }));
        mutated = true;
        break;

      case 'replace_house':
        houseConfig = { ...houseConfig, ...op.houseConfig };
        decorations = op.decorations;
        icingStrokes = op.icingStrokes;
        participants = participants.map((p) => ({
          ...p,
          itemsPlaced: op.decorations.filter((d) => d.placedBy === p.id).length,
        }));
        mutated = true;
        break;

      case 'send_reaction':
        reactions = [...reactions.slice(-24), op.reaction];
        mutated = true;
        break;

      case 'update_profile':
        participants = participants.map((p) =>
          p.id === op.participantId ? { ...p, ...op.patch } : p
        );
        mutated = true;
        break;

      case 'heartbeat':
        participants = participants.map((p) =>
          p.id === op.participantId
            ? {
                ...p,
                lastSeen: now,
                activity: op.activity,
                ...(op.cursorPos !== undefined ? { cursorPos: op.cursorPos } : {}),
              }
            : p
        );
        break;
    }
  }

  return {
    ...prev,
    houseConfig,
    houseTitle,
    participants,
    decorations,
    icingStrokes,
    reactions,
    version: mutated ? prev.version + 1 : prev.version,
    updatedAt: mutated ? now : prev.updatedAt,
  };
}
