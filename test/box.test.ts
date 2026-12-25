// The box in the garage with Dogen's name on it. He sits in it when he's told
// to, and that cheers everyone up (Mike, 2026-12-25).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import playerContent from '../content/generated/player.json' with { type: 'json' };
import { loadDogen } from '../game.ts';
import { describeRoom, runCommand } from '../commands.ts';
import { newGame, newGameWithStops, newMoodyGame, type Game } from './helpers.ts';

const { box, stops } = dogenContent;
const { better, changes } = playerContent;
const toGarage = ['leash dogen', 'go garage'];

function run(game: Game, ...lines: string[]): string[] {
  return lines.map(line => runCommand(game, line).replies).at(-1)!;
}

function inGarage(...first: string[]): Game {
  const game = newGame();
  run(game, ...first, ...toGarage);
  return game;
}

function roomLines(game: Game): string[] {
  const room = describeRoom(game);
  return room.kind === 'room' ? room.lines : [];
}

test('Dogen sits in the box when he’s told to, however it’s said', () => {
  for (const line of ['tell dogen to sit in box', 'tell dogen to sit in the box', 'Tell Dogen to sit in the DOGEN box.', 'tell him to sit in his box', 'ask dogen to get in the box',
    'ask the dog to please sit down in the box', 'tell dogen to go sit in the box', 'make dogen sit in the box', 'have him sit inside the box', 'get dogen to sit in the box', 'get dogen into the box',
    'let dogen sit in the box', 'dogen, sit in the box', 'dogen sit in your box', 'sit in the box, dogen', 'sit in box', 'get in the box', 'hop into the box dogen', 'dogen, into the box',
    'put dogen in the box', 'sit dogen in the box', 'lead dogen to the box', 'tell dogen to climb into the box marked dogen', 'tell dogen to sit in the box named DOGEN',
    'say "sit in the box" to dogen', 'point at the box', 'show dogen the box', 'show the box to dogen', 'tell dogen to use the box', 'tell dogen to lie down in the box']) {
    // The box of dog treats is a box too, but not this one.
    for (const game of [inGarage(), inGarage('take box of dog treats')]) {
      assert.deepEqual(run(game, line), [box.sits, 'Garage'], line);
      assert.equal(game.getScene().dogen.inBox, true);
      assert.deepEqual(run(game, line), [box.already, 'Garage'], line);
    }
  }
});

test('he gets out when he’s told to, or when they go', () => {
  for (const line of ['tell dogen to get out of the box', 'tell dogen to get out', 'dogen, get out of the box', 'get dogen out of the box', 'get out of the box', 'get out of the box, dogen',
    'take dogen out of the box', 'tell him to come out', 'come out dogen', 'tell dogen to leave the box', 'tell dogen to get up', 'dogen, stand up']) {
    const game = inGarage();
    run(game, 'tell dogen to sit in box');
    assert.deepEqual(run(game, line), [box.out, 'Garage'], line);
    assert.equal(game.getScene().dogen.inBox, false);
  }
  assert.equal(run(inGarage(), 'tell dogen to get out of the box')[0], box.notIn);
  for (const [line, place] of [['north', 'Empty Parking Space'], ['go out', 'Empty Parking Space'], ['go entryway', 'Entryway']]) {
    const game = inGarage();
    run(game, 'tell dogen to sit in box');
    assert.deepEqual(run(game, line), [box.out, place], line);
    assert.equal(game.getScene().dogen.inBox, false);
  }
});

test('the description and examining say who’s in the box', () => {
  const game = inGarage('take box of dog treats');
  assert.match(game.getScene().description, /box in here with DOGEN written/);
  const names = ['x box', 'x the box', 'look in the box', 'open the box', 'read box', 'x dogen box', 'look at dogen’s box', "x dogen's box", 'x box marked dogen', 'examine his box'];
  for (const line of names) {
    assert.equal(run(game, line)[0], box.empty, line);
  }
  assert.ok(!roomLines(game).includes(box.sitting));
  run(game, 'tell dogen to sit in box');
  for (const line of names) {
    assert.equal(run(game, line)[0], box.full, line);
  }
  assert.ok(roomLines(game).includes(box.sitting));
  assert.equal(run(game, 'x dogen')[0], box.sitting);
  assert.match(run(game, 'x box of dog treats')[0], /treats/);
});

test('it’s Dogen’s box, so it stays where it is and nothing else goes in it', () => {
  for (const line of ['take box', 'take the box', 'pick up the box', 'pick the box up', 'grab the dogen box', 'move box', 'put ball in the box', 'put the treats in the box']) {
    assert.equal(run(inGarage('take box of dog treats'), line)[0], box.leaveIt, line);
  }
});

test('there’s no box to sit in anywhere else, and the box of treats still works', () => {
  const game = newGame();
  assert.equal(run(game, 'tell dogen to sit in the box')[0], box.none);
  assert.match(run(game, 'take box')[0], /treats/);
  assert.equal(run(game, 'give dogen the box of treats')[0], dogenContent.give.treat);
});

test('he sits in it only once he’s done with the salamander', () => {
  const game = newGameWithStops(1);
  run(game, ...toGarage);
  assert.equal(run(game, 'tell dogen to sit in box')[0], stops.salamander.wont);
  assert.equal(game.getScene().dogen.inBox, false);
  while (game.getScene().dogen.stop) {
    run(game, 'wait');
  }
  assert.equal(run(game, 'tell dogen to sit in box')[0], box.sits);
});

// Someone upsets Dogen on the street, and then they come back by the garage.
// Another freakout right before the garage would hide what the box does.
function upsetThenGarage(stops: boolean, least = 3): Game {
  for (let seed = 1; seed <= 100; seed++) {
    const game = newMoodyGame(seed, [{ kind: 'husky', route: 'street', room: 'street', step: 1, side: 'south' }], { stops });
    run(game, 'leash dogen', 'open door', 'n', 'n', 'n');
    for (let i = 0; i < 200 && !game.getScene().ended && game.getScene().id !== 'parkingSpace'; i++) {
      const { dogen, player } = game.getScene();
      run(game, dogen.calming || dogen.stop || player.mood < least ? 'wait' : game.getScene().id === 'street' ? 'east' : 'south');
    }
    if (game.getScene().id === 'parkingSpace' && game.getScene().player.mood >= least && !game.getScene().dogen.stop) {
      return game;
    }
  }
  throw new Error('nobody ever upset him');
}

test('sitting in the box makes the player feel better once, and Dogen every time', () => {
  const game = upsetThenGarage(false);
  run(game, 'south');
  const { mood } = game.getScene().player;
  assert.deepEqual(run(game, 'tell dogen to sit in box'), [`${box.sits} ${better}`, 'Garage']);
  assert.equal(game.getScene().player.mood, mood + changes.box);
  assert.deepEqual(run(game, 'tell dogen to get out', 'tell dogen to sit in box'), [box.sits, 'Garage']);
  assert.equal(game.getScene().player.mood, mood + changes.box);
});

test('Dogen’s mood gets better in the box too', () => {
  // By the garage he has usually calmed down on his own. What's left is what
  // rubs off on him from a player who's nearly had enough.
  const game = upsetThenGarage(false, playerContent.rubsOff);
  run(game, 'pet dogen', 'pet dogen', 'south');
  assert.deepEqual([game.getScene().player.mood, game.getScene().dogen.mood], [playerContent.rubsOff, 1]);
  run(game, 'tell dogen to sit in box');
  assert.deepEqual([game.getScene().player.mood, game.getScene().dogen.mood], [playerContent.rubsOff + changes.box, 0]);
});

test('the salamander cheers the player up as much as a lizard', () => {
  assert.equal(changes.salamander, changes.lizard);
  const game = upsetThenGarage(true);
  const { mood } = game.getScene().player;
  const replies = run(game, 'south').join(' ');
  assert.ok(replies.includes(stops.salamander.start) && replies.includes(better), replies);
  assert.equal(game.getScene().player.mood, mood + changes.salamander);
});

test('a broken edit to the box is caught', () => {
  assert.throws(() => loadDogen({ ...dogenContent, box: { ...box, calms: 0.5 } }), /box.calms is 0.5/);
  assert.throws(() => loadDogen({ ...dogenContent, box: { ...box, room: 'pond' } }), /box.room is “pond”/);
});
