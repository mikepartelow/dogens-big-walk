// The two SVG maps tag each place a room stands for with data-rooms="id ...".
// This catches a room added to content/rooms.yaml that was never drawn, and
// a tag left behind after a room was renamed or removed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import rooms from '../content/generated/rooms.json' with { type: 'json' };

const maps = ['neighborhood-map.svg', 'front-door-map.svg'];

function taggedRooms(): Set<string> {
  const ids = new Set<string>();
  for (const file of maps) {
    for (const match of readFileSync(file, 'utf8').matchAll(/data-rooms="([^"]*)"/g)) {
      for (const id of match[1].split(/\s+/).filter(Boolean)) ids.add(id);
    }
  }
  return ids;
}

const roomIds = Object.keys(rooms.rooms);

test('every room is tagged on one of the SVG maps', () => {
  const tagged = taggedRooms();
  const missing = roomIds.filter((id) => !tagged.has(id));
  assert.deepEqual(missing, [],
    `Not on the maps: ${missing.join(', ')}. Draw them and tag the label with data-rooms.`);
});

test('every data-rooms tag on the SVG maps names a real room', () => {
  const unknown = [...taggedRooms()].filter((id) => !roomIds.includes(id));
  assert.deepEqual(unknown, [], `Tags with no room in rooms.yaml: ${unknown.join(', ')}`);
});
