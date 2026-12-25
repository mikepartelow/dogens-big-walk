// Sightings: content/sightings.yaml decides who and what can appear in each
// room. These check that the game shows them where the file says, as often as
// it says, and that a typo in the file is caught when the game loads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import sightingContent from '../content/generated/sightings.json' with { type: 'json' };
import { loadSightings } from '../game.ts';
import { gameAt, routes } from './helpers.ts';

const walks = Array.from({ length: 200 }, (_, i) => i + 1);

// For each seed, the description of every room on that walk.
const descriptions = walks.map(seed => {
  const byRoom = new Map<string, string>();
  for (const roomId of routes().keys()) {
    byRoom.set(roomId, gameAt(seed, roomId).getScene().description);
  }
  return byRoom;
});

function roomsShowing(text: string, byRoom: Map<string, string>) {
  return [...byRoom].filter(([, description]) => description.includes(text)).map(([roomId]) => roomId);
}

test('each neighbor sighting appears only in its room, about as often as its chance', () => {
  for (const { room, chance, text } of sightingContent.neighbors) {
    let seen = 0;
    for (const byRoom of descriptions) {
      const rooms = roomsShowing(text, byRoom);
      assert.ok(rooms.every(roomId => roomId === room), `“${text}” showed up in ${rooms}`);
      seen += rooms.length;
    }
    // 200 walks: allow plenty of room for luck, but catch a chance that is
    // ignored or applied twice.
    const rate = seen / walks.length;
    assert.ok(Math.abs(rate - chance) < 0.15, `“${text}” appeared on ${rate} of walks, expected about ${chance}`);
  }
});

test('one wild animal appears at one preserve stop on every walk', () => {
  for (const byRoom of descriptions) {
    const sightings = sightingContent.wildlife.daytime.flatMap(text => roomsShowing(text, byRoom));
    assert.equal(sightings.length, 1);
    assert.ok(sightingContent.wildlife.stops.includes(sightings[0]));
  }
});

// These check that a typo in the file stops the game with a message that
// says what to fix.
function brokenSightings(edit: (sightings: any) => void) {
  const sightings = structuredClone(sightingContent);
  edit(sightings);
  return () => loadSightings(sightings);
}

test('the sightings file loads as it is', () => {
  assert.doesNotThrow(() => loadSightings());
});

test('a sightings edit with a bad room or chance is caught', () => {
  assert.throws(brokenSightings(s => { s.neighbors[0].room = 'figwoodWest9'; }),
    /names “figwoodWest9”, which is not a room/);
  assert.throws(brokenSightings(s => { s.neighbors[0].chance = 65; }),
    /has chance 65/);
  assert.throws(brokenSightings(s => { s.neighbors[0].chance = '0.4'; }),
    /has chance 0.4/);
  assert.throws(brokenSightings(s => { s.wildlife.stops.push('preserve'); }),
    /wildlife names “preserve”/);
});
