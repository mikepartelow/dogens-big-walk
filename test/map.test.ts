// Map rules: the neighborhood holds together as a place you can walk.
// These tests explore the map through the engine itself, the same way a
// player does, so they check the real exits rather than a copy of them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import roomContent from '../content/generated/rooms.json' with { type: 'json' };
import { loadMap } from '../game.ts';
import { leaveReady, newGame, walk, type Game } from './helpers.ts';

type Exit = keyof ReturnType<Game['getScene']>['exits'];

// One-way exits that are meant to be one-way, as "from>to" pairs. There are
// none today. Add a pair here, with a comment saying why, if a one-way path
// (a slide, a drop off a wall) ever becomes part of the design.
const oneWayExceptions = new Set<string>([]);

// Walk every exit from the entryway with the front door open, replaying the
// route from a fresh game each time. Returns each room's exits by room id.
function exploreMap() {
  const routes = new Map<string, Exit[]>([['entryway', []]]);
  const exits = new Map<string, Record<string, string>>();
  const queue = ['entryway'];
  while (queue.length) {
    const roomId = queue.shift()!;
    const game = newGame();
    leaveReady(game);
    walk(game, ...routes.get(roomId)!);
    const scene = game.getScene();
    assert.equal(scene.id, roomId, `replaying the route should reach ${roomId}`);
    exits.set(roomId, scene.exits as Record<string, string>);
    for (const [exit, destination] of Object.entries(scene.exits) as [Exit, string][]) {
      if (!routes.has(destination)) {
        routes.set(destination, [...routes.get(roomId)!, exit]);
        queue.push(destination);
      }
      // Check that the move actually lands where the exit says.
      const probe = newGame();
      leaveReady(probe);
      walk(probe, ...routes.get(roomId)!, exit);
      assert.equal(probe.getScene().id, destination, `${roomId} ${exit} should reach ${destination}`);
    }
  }
  return exits;
}

const map = exploreMap();
const contentRooms = roomContent.rooms as Record<string, { name: string; description: string }>;

test('every room in the content file is reachable from the entryway', () => {
  const unreachable = Object.keys(contentRooms).filter(roomId => !map.has(roomId));
  assert.deepEqual(unreachable, []);
});

test('every exit has a way back', () => {
  const oneWay: string[] = [];
  for (const [from, exits] of map) {
    for (const to of Object.values(exits)) {
      // Some exits depend on the side of the road, like the east side of
      // the bridge leading to the far side of the stop. Count those too.
      const sideExits = Object.values((contentRooms[to] as { exitsFromSide?: Record<string, Record<string, string>> }).exitsFromSide ?? {})
        .flatMap(exits => Object.values(exits));
      const back = [...Object.values(map.get(to) ?? {}), ...sideExits];
      if (!back.includes(from) && !oneWayExceptions.has(`${from}>${to}`)) {
        oneWay.push(`${from}>${to}`);
      }
    }
  }
  assert.deepEqual(oneWay, []);
});

test('every room has a name and a description', () => {
  for (const roomId of map.keys()) {
    const content = contentRooms[roomId];
    assert.ok(content, `${roomId} is missing from content/rooms.yaml`);
    assert.ok(content.name.trim(), `${roomId} has no name`);
    assert.ok(content.description.trim(), `${roomId} has no description`);
  }
});

test('the map has the 32 rooms of the current layout', () => {
  assert.equal(map.size, 32);
});

// content/rooms.yaml holds the map. These check that a typo in a map edit
// stops the game with a message that says what to fix.
function brokenMap(edit: (rooms: any) => void) {
  const rooms = structuredClone(roomContent.rooms);
  edit(rooms);
  return () => loadMap(rooms);
}

test('the map file loads as it is', () => {
  assert.doesNotThrow(() => loadMap());
});

test('a map edit that points nowhere is caught', () => {
  assert.throws(brokenMap(rooms => { rooms.street.exits.east = 'drivewayMuoth'; }),
    /street east leads to “drivewayMuoth”, which is not a room/);
  assert.throws(brokenMap(rooms => { rooms.street.exits.up = 'walkway'; }),
    /street has an exit named “up”/);
  assert.throws(brokenMap(rooms => { rooms.stopEast.exits.east = 'coop'; }),
    /stopEast east is both an exit and blocked/);
  assert.throws(brokenMap(rooms => { rooms.coop.parking = 'lots'; }),
    /coop has parking “lots”/);
  // A car blocks one side, so there has to be another side and a way past.
  for (const roomId of ['coop', 'street', 'trailBend']) {
    assert.throws(brokenMap(rooms => { rooms[roomId].parking = 'both'; }),
      new RegExp(`${roomId} has parking, so it needs a road, two exits opposite each other, and no sideExits`));
  }
});

test('every portable item is placed in exactly one room', () => {
  assert.throws(brokenMap(rooms => { delete rooms.plank.items; }),
    /“stick” isn’t placed in any room/);
  assert.throws(brokenMap(rooms => { rooms.coop.items = ['stick']; }),
    /“stick” is placed in both coop and plank/);
  assert.throws(brokenMap(rooms => { rooms.coop.items = ['frisbee']; }),
    /coop holds “frisbee”/);
});

test('items start in the rooms the map file lists', () => {
  const game = newGame();
  assert.deepEqual(game.getScene().looseItems.map(item => item.name), ['leash', 'poo bag', 'hand sanitizer', 'box of dog treats']);
  leaveReady(game);
  walk(game, 'garage', 'north');
  assert.deepEqual(game.getScene().looseItems.map(item => item.name), ['rubber squeaky ball']);
});
