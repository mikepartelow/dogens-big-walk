// Bill has locked himself out of his Ferrari. The key comes from the neighbor at
// 014, and his thank you is a loud one. The lines come from content/ferrari.yaml.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import ferrariContent from '../content/generated/ferrari.json' with { type: 'json' };
import npcContent from '../content/generated/npcs.json' with { type: 'json' };
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import playerContent from '../content/generated/player.json' with { type: 'json' };
import poopContent from '../content/generated/poop.json' with { type: 'json' };
import porchContent from '../content/generated/porch.json' with { type: 'json' };
import { MAX_MOOD, loadFerrari } from '../game.ts';
import { runCommand } from '../commands.ts';
import { bringEgg, crossTo, followHome, gameAt, goTo, leaveReady, newGame, newMoodyGame, seeds, type Game } from './helpers.ts';

const { give, talk, here, examine, listen, room, side } = ferrariContent;
const { earplugs } = objectContent.portable;
const say = (game: Game, line: string) => runCommand(game, line).replies[0];
const carries = (game: Game, item: string) => game.getScene().carrying.includes(item);

// On Bill's side of the street, with his key.
function withKey(seed = 1, game = gameAt(seed, 'culDeSac')): Game {
  bringEgg(game);
  goTo(game, room);
  crossTo(game, side);
  assert.ok(carries(game, 'car key'));
  return game;
}

test('Bill gets his key, revs the engine, and Dogen freaks out', () => {
  for (const seed of seeds) {
    const game = withKey(seed);
    assert.ok(game.getScene().description.includes(here.before));
    assert.equal(say(game, 'x bill'), examine.before);
    assert.equal(say(game, 'x slim jim'), examine.slimJim);
    assert.equal(say(game, 'listen'), listen.before);
    assert.equal(say(game, 'talk to bill'), talk.before);
    assert.equal(say(game, 'give key to bill'), give.key);
    assert.equal(game.getScene().dogen.mood, MAX_MOOD);
    assert.equal(game.getScene().dogen.calming, npcContent.calmingTurns);
    while (game.getScene().dogen.calming) {
      say(game, 'wait');
    }
    assert.ok(!carries(game, 'car key'));
    followHome(game);
    goTo(game, room);
    assert.ok(game.getScene().description.includes(here.after));
    assert.equal(say(game, 'x bill'), examine.after);
    assert.equal(say(game, 'listen'), listen.after);
    goTo(game, 'porch');
    assert.ok(game.getScene().looseItems.some(({ name }) => name === porchContent.treasures.ferrari[0]));
  }
});

test('he’s out there from the start of the walk, wherever the Ferrari is', () => {
  for (const seed of seeds) {
    const game = gameAt(seed, room);
    assert.ok(game.getScene().description.includes(here.before));
    crossTo(game, side);
    assert.equal(say(game, 'unlock the ferrari'), give.noKey.before);
    assert.equal(say(game, 'give key to bill'), 'You don’t have that.');
    assert.equal(say(game, 'give leash to bill'), give.other.replace('{item}', 'leash'));
  }
});

test('every way of giving him the key works, and so does using it on the car', () => {
  const lines = ['give key to bill', 'give the key to bill', 'give bill the key', 'give bill his key', 'give bill key', 'give bill his car key', 'give the car key to bill', 'give him the key', 'give the key to him', 'give him his keys', 'hand bill the key', 'hand the key to bill', 'hand over the key',
    'offer bill the key', 'show bill the key', 'show the key to bill', 'return the key', 'return the key to bill', 'return bill’s key'.replace('bill’s ', ''), 'give key', 'give the key back', 'give the key back to bill', 'give bill back his key', 'bring bill the key', 'give the man the key', 'give the neighbor the key',
    'unlock ferrari', 'unlock the ferrari', 'unlock the car', 'unlock car with key', 'unlock the ferrari with the key', 'open the ferrari', 'open car', 'open the car door', 'open bill\'s car', 'open the door', 'use key', 'use the key', 'use the car key on the ferrari', 'use key on car', 'try the key', 'try the key in the door',
    'put the key in the door', 'put key in lock', 'put the key in the ignition', 'start the ferrari', 'turn the key'];
  for (const line of lines) {
    assert.equal(say(withKey(), line), give.key, line);
  }
});

test('from across the street he’s out of reach, and he only needs it once', () => {
  const game = withKey();
  say(game, 'cross');
  for (const line of ['give key to bill', 'use key', 'talk to bill']) {
    assert.equal(say(game, line), give.tooFar, line);
  }
  assert.ok(carries(game, 'car key'));
  say(game, 'cross');
  say(game, 'give key');
  while (game.getScene().dogen.calming) {
    say(game, 'wait');
  }
  followHome(game);
  goTo(game, room);
  crossTo(game, side);
  assert.equal(say(game, 'give bill the leash'), give.thanks);
  assert.equal(say(game, 'open the ferrari'), give.noKey.after);
  assert.equal(say(game, 'talk to bill'), talk.after);
});

test('the key can’t be lost on the way', () => {
  const lines = ['drop key', 'throw the key', 'throw away the key', 'give key to dogen', 'eat key', 'use key', 'put key in the garbage can', 'give key to walter', 'throw key over the fence', 'give key to dogs'];
  for (const place of ['figwood007', 'stop', 'parkingSpace', 'culDeSac', 'coop']) {
    const game = withKey();
    goTo(game, place);
    for (const line of lines) {
      say(game, line);
      assert.ok(carries(game, 'car key'), `${line} in ${place}`);
    }
  }
});

test('his thank you costs the player a little mood, and never the walk', () => {
  let nearly = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const game = newMoodyGame(seed);
    // Animals at the front door are a way to a bad mood.
    while (!game.getScene().ended && !game.getScene().frontDoorOpen) {
      say(game, 'open door');
    }
    if (game.getScene().ended) {
      continue;
    }
    leaveReady(game);
    withKey(seed, game);
    const { mood } = game.getScene().player;
    say(game, 'give key');
    assert.equal(game.getScene().ended, undefined);
    assert.equal(game.getScene().player.mood, Math.min(playerContent.limit - 1, mood + playerContent.changes.revving));
    nearly += Number(mood === playerContent.limit - 1);
  }
  assert.ok(nearly > 0);
});

test('leaving a poop on his side gets a word from the car', () => {
  const game = newGame(1, [30]);
  leaveReady(game);
  goTo(game, room);
  crossTo(game, side);
  while (!game.getScene().dogen.poopsMade) {
    say(game, 'wait');
  }
  assert.equal(say(game, 'west'), ferrariContent.chide);
  assert.ok(poopContent.homes[room as 'figwood005'].south);
});

test('the earplugs can be worn, for a moment', () => {
  const game = withKey();
  say(game, 'give key');
  goTo(game, 'porch');
  assert.equal(say(game, 'take earplugs'), earplugs.takeText);
  for (const line of ['wear earplugs', 'wear the earplugs', 'put in the earplugs', 'put in earplugs', 'put the earplugs in', 'put on the earplugs', 'put earplugs in my ears', 'use earplugs', 'use the ear plugs', 'put the earplugs on']) {
    assert.equal(say(game, line), earplugs.wearText, line);
  }
  assert.ok(carries(game, 'earplugs'));
});

test('a broken edit to ferrari.yaml is caught', () => {
  assert.doesNotThrow(() => loadFerrari());
  assert.throws(() => loadFerrari({ ...ferrariContent, item: 'cake' }), /item is “cake”/);
  assert.throws(() => loadFerrari({ ...ferrariContent, side: 'west' }), /side “west” of “figwood005”/);
});
