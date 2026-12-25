// The ordinary ways a player might say things: each has to do what the plain
// command does. Two games from the same seed get one phrasing each.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runCommand } from '../commands.ts';
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import poopContent from '../content/generated/poop.json' with { type: 'json' };
import { gameAt, leaveReady, newGame, newGameWithStops, type Game } from './helpers.ts';

function same(start: () => Game, plain: string, others: string[]) {
  const wanted = start();
  const { replies } = runCommand(wanted, plain);
  assert.doesNotMatch(replies[0], /^Try look/, plain);
  assert.notEqual(replies[0], dogenContent.notUnderstood.unknown, plain);
  for (const line of others) {
    const game = start();
    assert.deepEqual(runCommand(game, line).replies, replies, line);
    assert.deepEqual(game.getScene(), wanted.getScene(), line);
  }
}

const onStreet = () => gameAt(3, 'figwoodWest2');
const atHome = () => newGame(3);
const readyToGo = () => { const game = newGame(3); leaveReady(game); return game; };

test('any way of walking takes a compass direction', () => {
  same(onStreet, 'west', ['go west', 'walk west', 'walk w', 'head west', 'move west', 'run west', 'keep going west', 'walk back west', 'go to the west', 'head toward the west',
    'go westward', 'turn west', 'take dogen west', 'walk dogen west', 'please walk west', 'Walk west.']);
  same(onStreet, 'go left', ['turn left', 'walk left', 'go to the left']);
  same(onStreet, 'go back', ['turn back', 'go back the way i came']);
  same(onStreet, 'go ahead', ['continue', 'keep walking', 'keep going', 'carry on']);
  same(onStreet, 'go home', ['walk home', 'head home', 'go back home', 'run home', 'go to the house', 'enter the house', 'home']);
  same(onStreet, 'go', ['walk down the street', 'go along the road', 'walk dogen', 'walk the dog', 'take dogen for a walk', 'go for a walk']);
});

test('leaving, coming in and crossing', () => {
  same(readyToGo, 'go out', ['leave', 'leave the house', 'go out the door', 'walk dogen', 'walk the dog', 'take dogen for a walk', 'take the dog out', 'go for a walk with dogen', 'go outside', 'step outside']);
  same(readyToGo, 'go garage', ['enter garage', 'enter the garage', 'go into the garage', 'go through the garage']);
  same(onStreet, 'cross the street', ['go across', 'go across the street', 'walk across the road', 'switch sides', 'change sides of the street', 'go to the other side', 'cross to the other side of the street', 'walk over to the other side']);
  const plank = () => gameAt(3, 'plank');
  same(plank, 'go ahead', ['cross the plank', 'cross plank', 'cross the creek', 'walk over the plank', 'walk across the plank', 'cross over the plank']);
});

test('up and down are the hill where there is one', () => {
  const hill = () => gameAt(3, 'lotusHill2');
  same(hill, 'uphill', ['up', 'go up']);
  same(hill, 'downhill', ['down', 'go down', 'walk down']);
  assert.deepEqual(runCommand(atHome(), 'go up').replies, ['There’s no obvious way up from here.', 'Entryway']);
});

test('the front door', () => {
  same(readyToGo, 'close door', ['shut door', 'shut the door', 'close the front door', 'shut the front door behind me', 'close the door behind us']);
  const leashed = () => { const game = newGame(3); runCommand(game, 'leash dogen'); return game; };
  same(leashed, 'open door', ['open the front door', 'unlock the door', 'open up the door', 'open the door please']);
});

test('looking and examining', () => {
  same(onStreet, 'look', ['l', 'look west', 'look to the west', 'look down the street', 'look outside', 'where am i', 'where am I?', 'search']);
  same(atHome, 'examine dogen', ['look dogen', 'check dogen', 'l at dogen', 'watch dogen']);
  same(atHome, 'examine hook', ['look on the hook', 'search the hook', 'look closely at the hook', 'check out the hook']);
  same(atHome, 'examine me', ['x myself', 'x self', 'look at yourself', 'who am i', 'how do i feel']);
  same(() => gameAt(3, 'plank'), 'examine garbage can', ['look in the garbage can', 'open the garbage can', 'look inside garbage can']);
  same(onStreet, 'inventory', ['i', 'inv', 'check inventory', 'check my pockets', 'what am i carrying', 'what do i have?', 'show inventory']);
  same(onStreet, 'listen', ['listen for birds', 'listen to the street']);
});

test('waiting, and calming Dogen', () => {
  const sniffing = () => {
    for (let seed = 1; ; seed++) {
      const game = newGameWithStops(seed);
      leaveReady(game);
      for (const way of ['north', 'north', 'north', 'west', 'west', 'west']) {
        runCommand(game, way);
        if (game.getScene().dogen.stop) {
          return game;
        }
      }
    }
  };
  same(sniffing, 'wait', ['z', 'rest', 'stay', 'stand still', 'sit down', 'pause', 'wait here']);
  same(atHome, 'pet dogen', ['good boy', 'good dog', 'say good boy', 'kiss dogen', 'calm dogen down', 'comfort him']);
  same(atHome, 'call dogen', ['tell dogen to sit', 'dogen, sit', 'dogen come', 'come here dogen', 'heel', 'come on']);
});

test('several things can be taken at once', () => {
  const game = atHome();
  runCommand(game, 'take the bag, sanitizer and the leash');
  assert.deepEqual(game.getScene().carrying.filter(name => name !== 'poo bag').sort(), ['hand sanitizer', 'leash']);
  assert.ok(game.getScene().carrying.includes('poo bag') || game.getScene().inventory.includes('a poo bag'));
});

test('dropping something is refused by name, not with help', () => {
  const game = readyToGo();
  for (const line of ['drop leash', 'drop the leash', 'put down the leash', 'put the leash down', 'let go of the leash', 'let go of dogen']) {
    assert.equal(runCommand(game, line).replies[0], poopContent.throwAway.notThat, line);
  }
  assert.equal(runCommand(game, 'drop the ball').replies[0], 'You don’t have that.');
});

test('quit asks first, and only yes ends the walk', () => {
  const { ask, stay } = dogenContent.quitting;
  for (const line of ['quit', 'q', 'Quit.', 'quit game', 'end the walk', 'bye', 'restart', 'start over', 'new game']) {
    for (const answer of ['yes', 'y', 'Yes!', 'sure', 'quit']) {
      const game = onStreet();
      const asked = runCommand(game, line);
      assert.deepEqual([asked.replies, asked.quit], [[ask], false], line);
      assert.equal(runCommand(game, answer).quit, true, `${line}, ${answer}`);
    }
  }
  for (const answer of ['no', 'n', 'never mind', 'not yet']) {
    const game = onStreet();
    const before = game.getScene();
    runCommand(game, 'quit');
    assert.deepEqual(runCommand(game, answer).replies, [stay], answer);
    assert.deepEqual(game.getScene(), before, answer);
    assert.equal(runCommand(game, 'yes').quit, false, 'the question is over');
  }
});

test('doing something else instead of answering carries on with the walk', () => {
  const game = onStreet();
  runCommand(game, 'quit');
  assert.equal(runCommand(game, 'west').quit, false);
  assert.equal(game.getScene().id, 'figwoodWest3');
  assert.equal(runCommand(game, 'yes').quit, false);
  assert.deepEqual(runCommand(game, 'quit').replies, [dogenContent.quitting.ask]);
});
