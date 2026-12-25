// Hanging the leash: besides the hook by the door, the leash can hang on
// scenery that content/objects.yaml marks hangable, and it stays there until
// the player comes back for it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import { loadScenery } from '../game.ts';
import { describeRoom, runCommand } from '../commands.ts';
import { leaveReady, newGame, routes, seeds, walk, type Game } from './helpers.ts';

type Thing = { aliases?: string[]; seenFrom: string[]; hangable?: boolean; hangText?: string; hangingText?: string; takeBackText?: string };
const scenery = objectContent.scenery as Record<string, Thing>;
const hangable = Object.entries(scenery).filter(([, thing]) => thing.hangable);

// Take the leash in the entryway, then walk to the room.
function carryLeashTo(seed: number, roomId: string): Game {
  const game = newGame(seed);
  game.act({ type: 'takeLeash' });
  leaveReady(game);
  walk(game, ...routes().get(roomId)!);
  return game;
}

function say(game: Game, line: string) {
  const [output] = runCommand(game, line).output;
  return output.kind === 'room' ? output.lines.join('\n') : output.kind === 'text' ? output.text : '';
}

function roomLines(game: Game) {
  const room = describeRoom(game);
  return room.kind === 'room' ? room.lines : [];
}

test('the library and the branch are hangable', () => {
  assert.ok(scenery['little free library'].hangable);
  assert.ok(scenery.hedge.hangable);
});

test('every hangable thing holds the leash until you take it back', () => {
  for (const seed of seeds) {
    for (const [name, thing] of hangable) {
      for (const word of [name, ...(thing.aliases ?? [])]) {
        const room = thing.seenFrom[0];
        const game = carryLeashTo(seed, room);
        const hangingText = thing.hangingText ?? `The leash hangs on the ${name}.`;
        // Dogen stays on the leash out here, and the reply says so.
        const hungText = `${thing.hangText ?? `You hang the leash on the ${name}.`} ${dogenContent.otherEnd}`;
        const takeBackText = thing.takeBackText ?? `You take the leash off the ${name}.`;

        assert.equal(say(game, `hang leash on ${word}`), hungText);
        assert.equal(game.getScene().leashLocation, name);
        assert.deepEqual(game.getScene().inventory, []);
        assert.ok(roomLines(game).includes(hangingText));
        assert.equal(game.inspectObject('leash'), hangingText);
        assert.equal(say(game, `put the leash on the ${word}`), `The leash is already on the ${word}.`);

        // Dogen is still on it, so you can't go anywhere until you take it back.
        assert.equal(say(game, 'take leash'), takeBackText);
        assert.equal(say(game, `hang the leash over the ${word}`), hungText);
        assert.ok(roomLines(game).includes(dogenContent.otherEnd));
        for (const line of ['west', 'east', 'cross', 'go home']) {
          assert.equal(say(game, line), dogenContent.stay, line);
          assert.equal(game.getScene().id, room);
        }
        assert.equal(game.getScene().leashLocation, name);
        assert.equal(say(game, `take the leash off the ${word}`), takeBackText);
        assert.equal(game.getScene().leashLocation, 'inventory');
        assert.ok(!roomLines(game).includes(dogenContent.otherEnd));
        walk(game, 'west');
      }
    }
  }
});

test('the hook is empty while the leash is on Dogen', () => {
  const game = newGame();
  say(game, 'leash dogen');
  assert.equal(game.inspectObject('hook'), objectContent.home.hookWithoutLeash);
  assert.ok(roomLines(game).includes(objectContent.home.emptyHook));
});

test('the leash goes back on the hook with or without naming it', () => {
  for (const line of ['put leash back on hook', 'hang up the leash', 'hang leash', 'hang leash on hook']) {
    const game = newGame();
    game.act({ type: 'takeLeash' });
    assert.equal(say(game, line), 'You hang the leash back on the hook.', line);
    assert.equal(game.getScene().leashLocation, 'hook');
  }
});

test('the leash only hangs on hangable things you can see', () => {
  const game = carryLeashTo(1, 'figwood003');
  assert.equal(say(game, 'hang leash on hedge'), 'You can’t see that here.');
  assert.equal(say(game, 'hang leash on hook'), 'There is no hook here.');
  assert.equal(say(game, 'hang leash on moon'), 'You can’t see that here.');
  assert.equal(say(game, 'hang leash'), 'Hang the leash on what?');

  const porch = carryLeashTo(1, 'porch');
  assert.equal(say(porch, 'put leash on doormat'), 'That’s no place to hang the leash.');
  assert.equal(porch.getScene().leashLocation, 'inventory');
});

test('leash text on something not marked hangable is caught', () => {
  const objects = structuredClone(objectContent) as any;
  objects.scenery.doormat.hangText = 'You drape the leash over the mat.';
  assert.throws(() => loadScenery(objects), /doormat has leash text but is not marked hangable/);
});

test('examining a thing that holds the leash mentions the leash', () => {
  const words: Record<string, string[]> = { 'little free library': ['library', 'little free library'], hedge: ['hedge', 'branch'] };
  for (const seed of seeds) {
    for (const [name, thing] of hangable) {
      const detail = (objectContent.scenery as Record<string, { detail: string }>)[name].detail;
      const hangingText = thing.hangingText ?? `The leash hangs on the ${name}.`;
      const game = carryLeashTo(seed, thing.seenFrom[0]);
      for (const word of words[name] ?? [name]) {
        assert.equal(say(game, `examine ${word}`), detail, `examine ${word} before`);
      }
      say(game, `hang leash on ${name}`);
      for (const word of words[name] ?? [name]) {
        for (const verb of ['examine', 'look at', 'x']) {
          assert.equal(say(game, `${verb} ${word}`), `${detail} ${hangingText}`, `${verb} ${word} with the leash`);
        }
      }
      say(game, 'take leash');
      assert.equal(say(game, `examine ${name}`), detail);
    }
  }
});
