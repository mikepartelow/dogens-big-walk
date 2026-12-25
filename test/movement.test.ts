// Natural-language movement: “go out”, “go left”, “go towards street”.
// These run typed lines through runCommand, the same path the terminal and
// the browser use, and check where the player ends up.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { runCommand } from '../commands.ts';
import { loadMap } from '../game.ts';
import roomContent from '../content/generated/rooms.json' with { type: 'json' };
import { gameAt, newGame, type Game } from './helpers.ts';

function type(game: Game, ...lines: string[]) {
  return lines.map(line => runCommand(game, line).output[0]);
}

function replyTo(game: Game, line: string): string {
  const output = runCommand(game, line).output[0];
  assert.equal(output.kind, 'text', `“${line}” should reply, not move`);
  return output.kind === 'text' ? output.text : '';
}

test('in and out use the room’s aliases', () => {
  const game = newGame();
  type(game, 'leash dogen', 'open door', 'go out');
  assert.equal(game.getScene().id, 'porch');
  type(game, 'in');
  assert.equal(game.getScene().id, 'entryway');
  type(game, 'go garage', 'go outside');
  assert.equal(game.getScene().id, 'parkingSpace');
  type(game, 'go inside', 'go in');
  assert.equal(game.getScene().id, 'entryway');
});

test('going out through the closed front door still needs it open', () => {
  const game = newGame();
  assert.match(replyTo(game, 'go out'), /front door is closed/);
  assert.equal(game.getScene().id, 'entryway');
});

test('in and out with no alias say so instead of moving', () => {
  const game = gameAt(1, 'figwood005');
  assert.equal(replyTo(game, 'go out'), 'There’s no obvious way out from here.');
  assert.equal(game.getScene().id, 'figwood005');
});

test('left, right and back turn from the direction of the last step', () => {
  const game = gameAt(1, 'walkway');
  type(game, 'north');            // heading north onto Figwood Drive
  type(game, 'go left');          // west
  assert.equal(game.getScene().id, 'figwoodWest1');
  type(game, 'go back');          // east again
  assert.equal(game.getScene().id, 'street');
  type(game, 'go right');         // heading east, right is south
  assert.equal(game.getScene().id, 'walkway');
  type(game, 'straight ahead');   // still south
  assert.equal(game.getScene().id, 'porch');
  type(game, 'turn around');      // north
  assert.equal(game.getScene().id, 'walkway');
});

test('a left turn at the four-way stop leads over the bridge', () => {
  const game = gameAt(1, 'figwood009');
  type(game, 'east', 'go left');  // the bridge is on the far corner, so cross first
  assert.equal(game.getScene().id, 'stop');
  assert.equal(game.getScene().side, 'north');
  type(game, 'go left');
  assert.equal(game.getScene().id, 'bridge');
  const back = gameAt(1, 'figwood009');
  type(back, 'east', 'right');
  assert.equal(back.getScene().id, 'cornerYard');
});

test('a turn with no way through says which direction that was', () => {
  const game = gameAt(1, 'figwood003');
  assert.equal(replyTo(game, 'go right'), 'You’re heading east, so right is south. You can’t go that way.');
});

test('n, s, e and w are short for the compass directions, with or without go', () => {
  const game = newGame();
  for (const line of ['leash dogen', 'open door', 'n', 'go n', 'N', 'e', 'w', 's']) {
    type(game, line);
  }
  assert.equal(game.getScene().id, 'walkway');
});

test('a turn into a blocked exit gets that exit’s refusal', () => {
  // East of Lotus Lane, Dogen won't go further along Figwood Drive.
  const game = gameAt(1, 'stop');
  type(game, 'east');
  assert.equal(game.getScene().id, 'stopEast');
  assert.match(replyTo(game, 'go straight'), /Dogen sits/);
  assert.equal(game.getScene().id, 'stopEast');
});

test('left and right before the walk starts ask for a compass direction', () => {
  assert.match(replyTo(newGame(), 'go left'), /haven’t set off/);
});

test('go street, go towards the street and go to the street all work', () => {
  for (const line of ['go street', 'go towards street', 'go towards the street', 'go to the street', 'head toward the road']) {
    const game = gameAt(1, 'walkway');
    type(game, line);
    assert.equal(game.getScene().id, 'street', line);
  }
});

test('a far-off place takes one step along the shortest way there', () => {
  const game = gameAt(1, 'porch');
  type(game, 'go towards the street');
  assert.equal(game.getScene().id, 'walkway');
  const far = gameAt(1, 'street');
  const visited = [];
  for (let i = 0; i < 4; i++) {
    type(far, 'go towards the preserve');
    visited.push(far.getScene().id);
  }
  assert.deepEqual(visited, ['figwoodWest1', 'figwoodWest2', 'figwoodWest3', 'preserveEntrance']);
});

test('go home walks back to the entryway', () => {
  const game = gameAt(1, 'figwood003');
  for (let i = 0; i < 10 && game.getScene().id !== 'entryway'; i++) {
    type(game, 'go home');
  }
  assert.equal(game.getScene().id, 'entryway');
  assert.equal(replyTo(game, 'go home'), 'You’re already here.');
});

test('whole words of a room’s name work as places', () => {
  const game = gameAt(1, 'figwood003');
  type(game, 'go 005');
  assert.equal(game.getScene().id, 'figwood005');
  const bridge = gameAt(1, 'stop');
  type(bridge, 'go to the bridge');
  assert.equal(bridge.getScene().id, 'bridge');
  type(bridge, 'uphill');
  assert.equal(bridge.getScene().id, 'lotusHill1');
});

test('go garage from the empty parking space goes through the bay', () => {
  const game = gameAt(1, 'parkingSpace');
  type(game, 'go garage');
  assert.equal(game.getScene().id, 'garage');
});

test('an alias can point at a blocked exit', () => {
  const game = gameAt(1, 'walkway');
  assert.match(replyTo(game, 'go driveway'), /Camry blocks the way/);
});

test('a place reached equally two ways asks which', () => {
  const game = gameAt(1, 'stop');
  assert.equal(replyTo(game, 'go road'), 'That could mean north or west.');
});

test('an unknown place says so', () => {
  const game = gameAt(1, 'street');
  assert.equal(replyTo(game, 'go to the moon'), 'You don’t see a way to “moon” from here.');
});

test('a bad alias in the map file is caught', () => {
  const rooms = structuredClone(roomContent.rooms) as any;
  rooms.coop.aliases = { out: 'west' };
  assert.throws(() => loadMap(rooms), /coop alias “out” points at west/);
  const shouty = structuredClone(roomContent.rooms) as any;
  shouty.coop.called = ['The Coop'];
  assert.throws(() => loadMap(shouty), /coop is called “The Coop”/);
});
