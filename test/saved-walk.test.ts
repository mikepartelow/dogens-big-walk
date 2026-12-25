// A saved walk is its seed and its lines, played again.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createGame } from '../game.ts';
import { describeRoom, runCommand } from '../commands.ts';
import { newWalk, parseWalk, replay, seededRandom } from '../saved-walk.ts';
import { seeds } from './helpers.ts';

const words = ['north', 'south', 'east', 'west', 'wait', 'cross', 'take all', 'quit', 'no', 'open door', 'pick up poop', 'pet dogen', 'throw it over the fence', 'nonsense'];

test('a walk comes back exactly as it was, at every point', () => {
  for (const seed of seeds) {
    const pick = seededRandom(seed + 1000);
    const walk = { build: 'a', seed, lines: [] as string[] };
    const game = createGame(seededRandom(seed));
    const turns = ['leash dogen', 'open door', 'north', 'north', 'north', ...Array.from({ length: 60 }, () => words[Math.floor(pick() * words.length)])]
      .map(line => { walk.lines.push(line); return { line, turn: runCommand(game, line) }; });
    const back = replay(parseWalk(JSON.stringify(walk))!);
    assert.deepEqual(back.turns, turns);
    assert.deepEqual(back.game.getScene(), game.getScene());
    // And it goes on the same way from there.
    for (const line of ['wait', 'west', 'wait', 'east']) {
      assert.deepEqual(runCommand(back.game, line), runCommand(game, line));
      assert.deepEqual(describeRoom(back.game), describeRoom(game));
    }
  }
});

test('anything stored that isn’t a walk is ignored', () => {
  for (const stored of [null, '', 'null', '{', '[]', '{"build":"a"}', '{"build":"a","seed":1,"lines":[1]}', '{"build":"a","seed":"1","lines":[]}']) {
    assert.equal(parseWalk(stored), undefined, String(stored));
  }
  const walk = newWalk('a');
  assert.deepEqual(parseWalk(JSON.stringify(walk)), walk);
});
