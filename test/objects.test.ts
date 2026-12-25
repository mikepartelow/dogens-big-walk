// Objects: content/objects.yaml describes what the player can take and what
// they can only look at. These check that the game follows the file, and that
// a typo in the file is caught when the game loads.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import { runCommand } from '../commands.ts';
import { loadScenery } from '../game.ts';
import { gameAt, newGame, routes } from './helpers.ts';

const scenery = objectContent.scenery as Record<string, { aliases?: string[]; seenFrom: string[]; detail: string }>;
const portable = objectContent.portable as Record<string, { aliases?: string[]; takeText?: string; droppedByDogen?: boolean; cornerToy?: boolean; porchTreasure?: boolean; fromQuest?: boolean }>;

test('scenery can be looked at from the rooms it lists, and nowhere else', () => {
  for (const [name, thing] of Object.entries(scenery)) {
    for (const word of [name, ...(thing.aliases ?? [])]) {
      for (const roomId of routes().keys()) {
        const seen = gameAt(1, roomId).inspectObject(word);
        if (thing.seenFrom.includes(roomId)) {
          assert.equal(seen, thing.detail, `look at ${word} in ${roomId}`);
        } else {
          assert.notEqual(seen, thing.detail, `look at ${word} in ${roomId}`);
        }
      }
    }
  }
});

test('scenery cannot be taken', () => {
  for (const [name, thing] of Object.entries(scenery)) {
    const game = gameAt(1, thing.seenFrom[0]);
    assert.deepEqual(game.act({ type: 'takeItem', object: name }),
      { kind: 'message', text: 'There is nothing by that name you can take.' });
  }
});

test('taking an item replies with its takeText, or the usual line', () => {
  // The one Dogen drops isn't anywhere yet, and the corner dogs' toy is
  // different on every walk, and porch treasures and a quest's own things wait for
  // the quest. They're in stops.test.ts, corner.test.ts, porch.test.ts and the
  // tests of each quest.
  for (const [name, item] of Object.entries(portable).filter(([, item]) => !item.droppedByDogen && !item.cornerToy && !item.porchTreasure && !item.fromQuest)) {
    // The leash is on Dogen by the time you're anywhere, so take it at the start.
    const start = [...routes().keys()].find(roomId =>
      gameAt(1, roomId).getScene().looseItems.some(loose => loose.name === name));
    const game = start ? gameAt(1, start) : newGame();
    assert.deepEqual(game.act({ type: 'takeItem', object: name }),
      { kind: 'message', text: item.takeText ?? `You pick up the ${name}.` });
  }
});

function brokenObjects(edit: (objects: any) => void) {
  const objects = structuredClone(objectContent);
  edit(objects);
  return () => loadScenery(objects);
}

test('the objects file loads as it is', () => {
  assert.doesNotThrow(() => loadScenery());
});

test('an objects edit with a bad room or a shared word is caught', () => {
  assert.throws(brokenObjects(o => { o.scenery.doormat.seenFrom = ['frontPorch']; }),
    /doormat is seen from “frontPorch”, which is not a room/);
  assert.throws(brokenObjects(o => { delete o.scenery.doormat.seenFrom; }),
    /doormat has no seenFrom rooms/);
  assert.throws(brokenObjects(o => { o.scenery.camry.aliases.push('ball'); }),
    /“ball” names both rubber squeaky ball and camry/);
  assert.throws(brokenObjects(o => { o.portable.stick.mapMark = { mark: '//', at: [0, 0] }; }), /stick has a mapMark that doesn’t fit/);
  assert.throws(brokenObjects(o => { o.scenery.doormat.aliases = ['camry']; }),
    /“camry” names both doormat and camry in porch/);
  assert.doesNotThrow(brokenObjects(o => { o.scenery.chair.aliases = ['car']; }));
  assert.throws(brokenObjects(o => { delete o.scenery.parrot.detail; }),
    /parrot has no detail/);
});

test('i is short for inventory', () => {
  const game = newGame();
  assert.deepEqual(runCommand(game, 'i').output, [{ kind: 'text', text: 'Your inventory is empty.' }]);
  runCommand(game, 'take leash');
  assert.deepEqual(runCommand(game, 'I').output, runCommand(game, 'inventory').output);
  assert.deepEqual(runCommand(game, 'i').output, [{ kind: 'text', text: 'You are carrying one leash.' }]);
});
