// Rule tests: the fixed rules of the walk hold no matter how the random
// details fall. Each test runs across many seeds.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import { createGame } from '../game.ts';
import { describeRoom } from '../commands.ts';
import { leaveReady, gameAt, leaveHome, newGame, seededRandom, seeds, walk } from './helpers.ts';

test('the leash moves between the hook and your inventory', () => {
  for (const seed of seeds) {
    const game = newGame(seed);
    assert.equal(game.getScene().leashLocation, 'hook');
    assert.equal(game.inspectObject('hook'), objectContent.home.hookWithLeash);

    assert.equal(game.act({ type: 'takeLeash' }).kind, 'message');
    assert.equal(game.getScene().leashLocation, 'inventory');
    assert.ok(game.getScene().inventory.length === 1);
    assert.equal(game.inspectObject('hook'), objectContent.home.hookWithoutLeash);
    assert.equal(game.inspectObject('leash'), objectContent.portable.leash.carriedDetail);
    assert.deepEqual(game.act({ type: 'takeLeash' }), { kind: 'message', text: 'You already have the leash.' });

    // The leash can only go back on the hook in the entryway.
    leaveHome(game);
    assert.deepEqual(game.act({ type: 'returnLeash' }), { kind: 'message', text: 'There is no hook here.' });
    assert.equal(game.getScene().leashLocation, 'inventory');
  }
});

test('the closed front door blocks the way out and back in', () => {
  for (const seed of seeds) {
    const game = newGame(seed);
    assert.equal(game.getScene().frontDoorOpen, false);
    assert.equal(game.act({ type: 'move', exit: 'north' }).kind, 'message');
    assert.equal(game.getScene().id, 'entryway');

    leaveReady(game);
    walk(game, 'north');
    game.act({ type: 'frontDoor', open: false });
    assert.equal(game.act({ type: 'move', exit: 'south' }).kind, 'message');
    assert.equal(game.getScene().id, 'porch');
  }
});

// The reply to walking in on whoever came in by the open door.
const visitorLine = (animal: string) => dogenContent.visitor.replace('{animal}', animal);

test('leaving the front door open lets in a visitor, and Dogen sees it off', () => {
  for (const seed of seeds) {
    const comeHome = () => {
      const game = newGame(seed);
      leaveHome(game);
      walk(game, 'west', 'east', 'east', 'west', 'south', 'south');
      return { game, result: game.act({ type: 'move', exit: 'south' }) };
    };
    const { game, result } = comeHome();
    const [note] = (result as { notes: string[] }).notes;
    assert.ok(dogenContent.door.animals.map(visitorLine).includes(note), note);
    assert.equal(game.getScene().id, 'entryway');
    assert.equal(game.getScene().dogen.calming, dogenContent.door.calmingTurns);
    for (let i = 0; i < dogenContent.door.calmingTurns; i++) {
      game.act({ type: 'wait' });
    }
    assert.equal(game.getScene().dogen.calming, 0);
    // It's gone, so going out and straight back in finds nobody.
    walk(game, 'north');
    assert.deepEqual(game.act({ type: 'move', exit: 'south' }), { kind: 'moved' });
    // The same seed and route always bring the same visitor.
    assert.deepEqual(comeHome().result, result);
  }
});

test('the visitor is chosen once, on the first departure along the street', () => {
  // A random source that returns 0 the first time it is asked for a visitor
  // and 0.99 afterward, so a second choice would pick a different animal.
  for (const seed of seeds) {
    const base = seededRandom(seed);
    let choosing = false;
    let choices = 0;
    const game = createGame(() => (choosing ? (choices++ === 0 ? 0 : 0.99) : base()), [], { poops: [], playerMood: false, scaryCorner: false });
    leaveHome(game);
    choosing = true;
    walk(game, 'east', 'west', 'west', 'east', 'south', 'south');
    assert.deepEqual(game.act({ type: 'move', exit: 'south' }), { kind: 'moved', notes: [visitorLine('a cat')] });
  }
});

test('closing the front door keeps visitors out', () => {
  for (const seed of seeds) {
    const game = newGame(seed);
    leaveReady(game);
    walk(game, 'north');
    game.act({ type: 'frontDoor', open: false });
    walk(game, 'north', 'north', 'west', 'east', 'south', 'south');
    leaveReady(game);
    assert.deepEqual(game.act({ type: 'move', exit: 'south' }), { kind: 'moved' });
  }
});

test('Dogen crosses Lotus Lane but sits rather than go farther east on Figwood', () => {
  for (const seed of seeds) {
    const game = newGame(seed);
    leaveHome(game);
    walk(game, 'east', 'east', 'east', 'east', 'east', 'east', 'east');
    assert.equal(game.getScene().id, 'stopEast');
    assert.equal(game.getScene().exits.east, undefined);
    for (let attempt = 0; attempt < 3; attempt++) {
      const result = game.act({ type: 'move', exit: 'east' });
      assert.equal(result.kind, 'message');
      assert.match((result as { text: string }).text, /Dogen sits/);
      assert.equal(game.getScene().id, 'stopEast');
    }
    // North, south and west still work from the far side of the stop.
    walk(game, 'north', 'south', 'south', 'north', 'west', 'west');
    assert.equal(game.getScene().id, 'figwood009');
  }
});

test('the Camry blocks the shortcut from the walkway to the driveway', () => {
  const game = newGame();
  leaveReady(game);
  walk(game, 'north', 'north');
  const result = game.act({ type: 'move', exit: 'east' });
  assert.match((result as { text: string }).text, /Camry blocks the way/);
  assert.equal(game.getScene().id, 'walkway');
});

test('arriving at Bill’s house always mentions the Ferrari', () => {
  for (const seed of seeds) {
    const lines = (describeRoom(gameAt(seed, 'figwood005')) as { lines: string[] }).lines;
    assert.equal(lines.filter(line => line.includes('yellow Ferrari')).length, 1, `seed ${seed}`);
  }
});
