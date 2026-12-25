// “Take all” takes everything that can be taken where the player is.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import { helpText, runCommand, takeableLine } from '../commands.ts';
import { bringEgg, followHome, gameAt, goTo, intoFog, leaveHome, newGame, newGameWithNpcs, routes, type Game } from './helpers.ts';

const say = (game: Game, line: string) => runCommand(game, line).replies[0];
const carrying = (game: Game) => game.getScene().carrying;
const entryway = ['leash', 'poo bag', 'hand sanitizer', 'box of dog treats'];
const nothing = 'There’s nothing here to take.';

test('take all in the entryway takes the leash, a bag, the sanitizer and the treats', () => {
  const game = newGame();
  const { leash, 'poo bag': bag, 'hand sanitizer': sanitizer, 'box of dog treats': treats } = objectContent.portable;
  assert.equal(say(game, 'take all'), [leash, bag, sanitizer, treats].map(item => item.takeText).join(' '));
  assert.deepEqual(carrying(game), entryway);
});

test('it can be said the ways a player might say it', () => {
  for (const line of ['take all', 'Take All', 'take everything', 'take it all', 'take them all', 'take all of it', 'take all of them',
    'take all of the things', 'take all the things', 'take all items', 'take all the items', 'take all the stuff', 'take all objects',
    'take every item', 'take everything here', 'take everything in the room', 'take everything i can', 'take everything with me',
    'take the lot', 'get all', 'get everything', 'grab all', 'grab everything', 'grab it all', 'grab all of the stuff', 'collect everything',
    'gather everything', 'gather up everything', 'pick up all', 'pick up everything', 'pick everything up', 'pick it all up',
    'pick them all up', 'pick up all of the items', 'pick up all the stuff here', 'scoop everything up', 'carry everything']) {
    const game = newGame();
    say(game, line);
    assert.deepEqual(carrying(game), entryway, line);
  }
});

test('some things can be left out', () => {
  for (const line of ['take all but the leash', 'take everything except the leash', 'take all except for leash', 'pick up everything but the leash',
    'grab everything other than the leash']) {
    const game = newGame();
    say(game, line);
    assert.deepEqual(carrying(game), ['poo bag', 'hand sanitizer', 'box of dog treats'], line);
  }
  const game = newGame();
  say(game, 'take all but the bags and the leash');
  assert.deepEqual(carrying(game), ['hand sanitizer', 'box of dog treats']);
  assert.equal(say(game, 'take all but the bags and the leash'), 'There’s nothing else here to take.');
});

test('all of one thing is still only that thing', () => {
  for (const line of ['take all the bags', 'take all bags', 'grab all the poo bags']) {
    const game = newGame();
    assert.match(say(game, line), /^One at a time\./, line);
    assert.deepEqual(carrying(game), ['poo bag'], line);
  }
});

test('everywhere, it takes just what the description box lists, and help offers it only then', () => {
  let one = 0;
  for (const roomId of routes().keys()) {
    const game = gameAt(1, roomId);
    const listed = game.getScene().looseItems.filter(item => !item.stays).map(item => item.name);
    const before = carrying(game);
    assert.equal(helpText(game).includes('take all'), listed.length > 0, roomId);
    const reply = say(game, 'take all');
    if (listed.length) {
      one += Number(listed.length === 1);
      assert.equal(new Set(carrying(game)).size, before.length + listed.length, roomId);
      assert.ok(game.getScene().looseItems.every(item => item.name === 'poo bag'), roomId);
    } else {
      assert.equal(reply, nothing, roomId);
      assert.deepEqual(carrying(game), before, roomId);
    }
  }
  assert.ok(one > 0);
});

test('on the porch it leaves Dogen’s water where it is', () => {
  const game = newGame();
  leaveHome(game);
  bringEgg(game);
  goTo(game, 'porch');
  assert.match(takeableLine(game)!, /slice of cake/);
  say(game, 'take all');
  assert.ok(carrying(game).includes('slice of cake'));
  assert.ok(!carrying(game).includes('bowl of water'));
  assert.equal(takeableLine(game), undefined);
  assert.equal(say(game, 'take all'), objectContent.portable['bowl of water'].stays);
});

test('while Dogen needs calming, it uses one turn and takes nothing', () => {
  // Open the door with Dogen loose until an animal is outside.
  for (let seed = 1; seed < 50; seed++) {
    const game = newGameWithNpcs(seed);
    say(game, 'open door');
    const { calming } = game.getScene().dogen;
    if (calming) {
      say(game, 'take all');
      assert.equal(game.getScene().dogen.calming, calming - 1);
      assert.deepEqual(carrying(game), []);
      return;
    }
  }
  assert.fail('no walk upset him');
});

test('in the fog it takes only what the player can see', () => {
  const game = newGame();
  leaveHome(game);
  bringEgg(game);
  intoFog(game);
  assert.ok(game.getScene().fog);
  let bags = 0;
  followHome(game, () => {
    const line = takeableLine(game);
    const before = carrying(game);
    const reply = say(game, 'take all');
    if (line) {
      bags++;
      assert.equal(line, 'You can take: poo bag.');
      assert.equal(reply, objectContent.portable['poo bag'].takeText);
    } else {
      assert.equal(reply, nothing);
      assert.deepEqual(carrying(game), before);
    }
  });
  assert.ok(bags > 0);
  assert.ok(!carrying(game).includes('stick') && !carrying(game).includes('pine cone'));
});
