import test from 'node:test';
import assert from 'node:assert/strict';
import { applyRoomOps } from './roomStateOps.ts';
import type { RoomState } from '../types/game.ts';

function makeRoom(): RoomState {
  return {
    code: 'AMOR24',
    version: 1,
    createdAt: 1000,
    updatedAt: 1000,
    houseTitle: 'Dulce Hogar',
    participants: [
      {
        id: 'p1',
        slot: 1,
        name: 'Adán',
        avatarType: 'preset',
        presetAvatar: 'ginger_boy',
        accentColor: '#fb7185',
        activity: 'Decorando',
        lastSeen: 1000,
        itemsPlaced: 0,
      },
      {
        id: 'p2',
        slot: 2,
        name: 'Sofía',
        avatarType: 'preset',
        presetAvatar: 'ginger_girl',
        accentColor: '#fbbf24',
        activity: 'Glaseando',
        lastSeen: 1000,
        itemsPlaced: 0,
      },
    ],
    houseConfig: {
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
      coupleSignText: 'Dulce Hogar',
    },
    decorations: [],
    icingStrokes: [],
    reactions: [],
  };
}

test('add_decor increments version and owner itemsPlaced without duplicates', () => {
  const base = makeRoom();
  const item = {
    id: 'd1',
    type: 'strawberry' as const,
    position: [0, 1, 1] as [number, number, number],
    normal: [0, 0, 1] as [number, number, number],
    rotationY: 0,
    rotationX: 0.25,
    rotationZ: -0.1,
    orientationMode: 'upright' as const,
    scale: 1,
    color: '#e11d48',
    placedBy: 'p2',
    createdAt: 2000,
  };

  const next = applyRoomOps(base, [
    { op: 'add_decor', item },
    { op: 'add_decor', item }, // duplicate id ignored
  ], 2000);

  assert.equal(next.decorations.length, 1);
  assert.equal(next.decorations[0].type, 'strawberry');
  assert.equal(next.decorations[0].orientationMode, 'upright');
  assert.equal(next.version, 2);
  assert.equal(next.participants[1].itemsPlaced, 1);
  assert.equal(next.participants[0].itemsPlaced, 0);

  const tilted = applyRoomOps(next, [
    { op: 'update_decor', id: 'd1', patch: { rotationX: 1.1, orientationMode: 'surface' } },
  ], 3000);
  assert.equal(tilted.decorations[0].rotationX, 1.1);
  assert.equal(tilted.decorations[0].orientationMode, 'surface');
});

test('remove_decor decrements itemsPlaced and clear_all_decor resets counts', () => {
  const base = makeRoom();
  const item1 = {
    id: 'd1',
    type: 'candycane' as const,
    position: [0, 1, 1] as [number, number, number],
    normal: [0, 0, 1] as [number, number, number],
    rotationY: 0,
    scale: 1,
    color: '#e11d48',
    placedBy: 'p1',
    createdAt: 2000,
  };
  const item2 = { ...item1, id: 'd2', placedBy: 'p2' };

  const added = applyRoomOps(base, [
    { op: 'add_decor', item: item1 },
    { op: 'add_decor', item: item2 },
  ]);
  assert.equal(added.participants[0].itemsPlaced, 1);
  assert.equal(added.participants[1].itemsPlaced, 1);

  const removed = applyRoomOps(added, [{ op: 'remove_decor', id: 'd1' }]);
  assert.equal(removed.decorations.length, 1);
  assert.equal(removed.participants[0].itemsPlaced, 0);
  assert.equal(removed.participants[1].itemsPlaced, 1);

  const cleared = applyRoomOps(removed, [{ op: 'clear_all_decor' }]);
  assert.equal(cleared.decorations.length, 0);
  assert.equal(cleared.participants[1].itemsPlaced, 0);
});

test('heartbeat updates presence without bumping room version', () => {
  const base = makeRoom();
  const next = applyRoomOps(
    base,
    [{ op: 'heartbeat', participantId: 'p1', activity: 'Glaseando', cursorPos: [1, 2, 3] }],
    5555
  );
  assert.equal(next.version, base.version);
  assert.equal(next.participants[0].lastSeen, 5555);
  assert.deepEqual(next.participants[0].cursorPos, [1, 2, 3]);
});

test('reactions cap at 25 entries', () => {
  let state = makeRoom();
  const ops = Array.from({ length: 30 }, (_, i) => ({
    op: 'send_reaction' as const,
    reaction: {
      id: `r${i}`,
      fromId: 'p1',
      fromName: 'Adán',
      emoji: '❤️',
      createdAt: i,
    },
  }));
  state = applyRoomOps(state, ops, 9000);
  assert.equal(state.reactions.length, 25);
  assert.equal(state.reactions[0].id, 'r5');
  assert.equal(state.reactions[24].id, 'r29');
});

test('replace_house restores backup config, decorations, strokes and recalculates owner counts', () => {
  const base = makeRoom();
  const next = applyRoomOps(base, [
    {
      op: 'replace_house',
      houseConfig: { ...base.houseConfig, houseStyle: 'alpine', doughFlavor: 'cocoa' },
      decorations: [
        {
          id: 'b1',
          type: 'strawberry',
          position: [0, 1, 1],
          normal: [0, 0, 1],
          rotationY: 0,
          orientationMode: 'upright',
          scale: 1,
          color: '#e11d48',
          placedBy: 'p1',
          createdAt: 1000,
        },
        {
          id: 'b2',
          type: 'candyheart',
          position: [1, 1, 1],
          normal: [0, 0, 1],
          rotationY: 0,
          orientationMode: 'upright',
          scale: 1,
          color: '#f43f5e',
          placedBy: 'p2',
          createdAt: 1001,
        },
      ],
      icingStrokes: [],
    },
  ], 9500);

  assert.equal(next.houseConfig.houseStyle, 'alpine');
  assert.equal(next.decorations.length, 2);
  assert.equal(next.participants[0].itemsPlaced, 1);
  assert.equal(next.participants[1].itemsPlaced, 1);
});

test('add_stroke supports sprinkles with custom or multicolor sprinkleColor and chips scatter', () => {
  const base = makeRoom();
  const next = applyRoomOps(base, [
    {
      op: 'add_stroke',
      stroke: {
        id: 's_sprinkles',
        points: [[0, 1, 1], [0.5, 1, 1]],
        normals: [[0, 0, 1], [0, 0, 1]],
        color: '#fffaf5',
        sprinkleColor: 'multicolor',
        width: 0.07,
        style: 'sprinkles',
        drawnBy: 'p1',
        createdAt: 4000,
      },
    },
    {
      op: 'add_stroke',
      stroke: {
        id: 's_chips',
        points: [[0, 2, 1], [0.2, 2, 1]],
        normals: [[0, 1, 0], [0, 1, 0]],
        color: '#4a2515',
        width: 0.06,
        style: 'chips',
        drawnBy: 'p2',
        createdAt: 4001,
      },
    },
  ], 4100);

  assert.equal(next.icingStrokes.length, 2);
  assert.equal(next.icingStrokes[0].style, 'sprinkles');
  assert.equal(next.icingStrokes[0].sprinkleColor, 'multicolor');
  assert.equal(next.icingStrokes[1].style, 'chips');
  assert.equal(next.icingStrokes[1].color, '#4a2515');
});
