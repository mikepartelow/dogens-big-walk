// Dogen at the start and end of the walk: what happens when the front door
// opens before he's on his leash, going nowhere without him, and coming home.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import npcContent from '../content/generated/npcs.json' with { type: 'json' };
import { loadDogen } from '../game.ts';
import { describeRoom, helpText, runCommand, scoresLine } from '../commands.ts';
import { gameAt, newGame, newGameWithNpcs, type Game } from './helpers.ts';

const { door, leash, stay, home, over, later } = dogenContent;
const manySeeds = Array.from({ length: 300 }, (_, i) => i + 1);

// Types the lines and returns the replies to the last one.
function run(game: Game, ...lines: string[]): string[] {
  return lines.map(line => runCommand(game, line).replies).at(-1)!;
}

function roomLines(game: Game): string[] {
  const room = describeRoom(game);
  return room.kind === 'room' ? room.lines : [];
}

const vehicleLines = door.vehicles.map(vehicle => door.vehicle.replace('{vehicle}', vehicle));
const animalLines = door.animals.map(animal => door.animal.replace('{animal}', animal));

// Every seed's walk with the door opened on a loose Dogen, by what was outside.
function opened() {
  const found = { nothing: [] as Game[], vehicle: [] as Game[], animal: [] as Game[] };
  for (const seed of manySeeds) {
    const game = newGame(seed);
    const [reply] = run(game, 'open door');
    const kind = reply === door.nothing ? 'nothing' : vehicleLines.includes(reply) ? 'vehicle' : animalLines.includes(reply) ? 'animal' : undefined;
    assert.ok(kind, reply);
    found[kind].push(game);
  }
  return found;
}

test('something is usually outside when the door opens on a loose Dogen', () => {
  const { nothing, vehicle, animal } = opened();
  assert.ok(nothing.length > 0 && nothing.length < manySeeds.length / 4, `${nothing.length} with nothing`);
  assert.ok(vehicle.length > nothing.length && animal.length > nothing.length);
});

test('with nothing outside Dogen just sits there, and you can still leash him and go', () => {
  for (const game of opened().nothing) {
    assert.equal(game.getScene().frontDoorOpen, true);
    assert.deepEqual(run(game, 'north'), [stay, 'Entryway']);
    run(game, 'leash dogen');
    assert.deepEqual(run(game, 'north'), ['Front Porch']);
  }
});

test('a loud vehicle ends the game before the walk begins', () => {
  for (const game of opened().vehicle) {
    assert.equal(game.getScene().ended, 'refused');
    assert.ok(!roomLines(game).includes(dogenContent.here), 'he’s upstairs');
    for (const line of ['leash dogen', 'north', 'look', 'wait']) {
      const turn = runCommand(game, line);
      assert.deepEqual([turn.replies, turn.over], [[over], true], line);
    }
    assert.equal(game.getScene().id, 'entryway');
    assert.equal(runCommand(game, 'quit').quit, true);
  }
});

test('an animal gets the door closed again, and Dogen takes calming before anything else', () => {
  const calming = npcContent.calming as Record<string, string[]>;
  for (const game of opened().animal) {
    assert.equal(game.getScene().frontDoorOpen, false);
    for (let left = door.calmingTurns; left > 0; left--) {
      const [reply] = run(game, 'leash dogen');
      assert.ok(calming[left].includes(reply), reply);
      assert.doesNotMatch(reply, /leash/, 'he isn’t on it');
    }
    assert.deepEqual(run(game, 'leash dogen'), [expected.pickedUp, 'Entryway']);
    assert.deepEqual(run(game, 'open door'), ['You open the front door.', 'Entryway']);
  }
});

const expected = { pickedUp: `You lift the leash off the hook. ${leash.on}` };

test('on his leash, the door just opens', () => {
  for (const seed of manySeeds) {
    assert.deepEqual(run(newGame(seed), 'leash dogen', 'open door'), ['You open the front door.', 'Entryway']);
  }
});

test('you can’t leave without Dogen, by either door, and carrying the leash isn’t enough', () => {
  const game = newGame();
  run(game, 'take leash');
  assert.deepEqual(run(game, 'go garage'), [stay, 'Entryway']);
  assert.deepEqual(run(game, 'north'), ['The front door is closed.', 'Entryway']);
  run(game, 'leash dogen');
  assert.deepEqual(run(game, 'go garage'), ['Garage']);
});

test('every way of saying it leashes and unleashes him', () => {
  for (const line of ['leash dogen', 'leash', 'leash up', 'leash him up', 'put leash on dogen', 'put the leash on him', 'clip the leash to dogen',
    'attach leash to the dog', 'put dogen on his leash', 'put on dogen’s leash']) {
    const game = newGame();
    assert.deepEqual(run(game, line), [expected.pickedUp, 'Entryway'], line);
    assert.equal(game.getScene().dogen.leashed, true);
    assert.deepEqual(run(game, line), [leash.already, 'Entryway'], line);
  }
  for (const line of ['unleash dogen', 'unleash', 'remove leash', 'remove the leash from dogen', 'unclip dogen', 'take leash off',
    'take the leash off dogen', 'take leash off of him', 'take off leash', 'take off dogen\'s leash', 'let dogen off the leash', 'take him off leash']) {
    const game = newGame();
    assert.deepEqual(run(game, line), [leash.notOn, 'Entryway'], line);
    assert.deepEqual(run(game, 'leash dogen', line), [leash.off, 'Entryway'], line);
    assert.equal(game.getScene().ended, undefined, 'they haven’t been out yet');
    assert.equal(game.getScene().leashLocation, 'inventory');
  }
});

test('the leash stays on until you’re home with the door closed', () => {
  for (const room of ['porch', 'garage', 'figwood003', 'ridge']) {
    assert.equal(run(gameAt(1, room), 'unleash dogen')[0], leash.outside, room);
  }
  const game = newGame();
  run(game, 'leash dogen', 'open door', 'n', 's');
  for (const line of ['unleash dogen', 'hang leash', 'put leash on hook']) {
    assert.deepEqual(run(game, line), [leash.doorOpen, 'Entryway'], line);
    assert.equal(game.getScene().dogen.leashed, true);
    assert.equal(game.getScene().leashLocation, 'inventory');
  }
});

test('coming home, closing the door and taking the leash off ends the game', () => {
  for (const [line, reply] of [['unleash dogen', leash.off], ['hang leash', leash.offToHook], ['put leash on hook', leash.offToHook]]) {
    const game = newGame();
    run(game, 'leash dogen', 'open door', 'n', 'n', 'n', 's', 's', 's', 'close door');
    assert.equal(game.getScene().ended, undefined);
    const turn = runCommand(game, line);
    assert.deepEqual([turn.replies, turn.over], [[`${reply} ${home}\n\n${later.bored}`, over], true]);
    assert.deepEqual(turn.output.at(-1), { kind: 'text', text: over });
    assert.equal(game.getScene().ended, 'home');
    assert.equal(game.getScene().dogenLine, undefined, 'he ran inside');
  }
});

test('coming home through the garage counts too', () => {
  const game = newGame();
  run(game, 'leash dogen', 'go garage', 'go entryway');
  assert.equal(runCommand(game, 'unleash dogen').over, false, 'the garage isn’t a walk');
  run(game, 'leash dogen', 'go garage', 'north', 'south', 'go entryway');
  assert.equal(game.getScene().id, 'entryway');
  assert.equal(runCommand(game, 'unleash dogen').over, true);
});

test('help offers the leash only as it would work', () => {
  const game = newGame();
  assert.doesNotMatch(helpText(game), /leash/);
  run(game, 'take leash');
  assert.match(helpText(game), /, leash Dogen/);
  run(game, 'leash dogen');
  assert.match(helpText(game), /unleash Dogen, put leash on hook/);
  run(game, 'open door');
  assert.doesNotMatch(helpText(game), /leash/);
});

test('his mood starts calm, goes to 10 when he’s upset, and comes down as you calm him', () => {
  const { vehicle, animal, nothing } = opened();
  const mood = (game: Game) => game.getScene().dogen.mood;
  assert.equal(scoresLine(newGame()), 'Dogen’s mood: good boy  Your mood: delighted  Poop 0/0');
  assert.ok(nothing.every(game => mood(game) === 0));
  assert.ok(vehicle.every(game => mood(game) === 10));
  for (const game of animal) {
    const moods = [mood(game)];
    while (game.getScene().dogen.calming) {
      run(game, 'open door');
      moods.push(mood(game));
    }
    assert.deepEqual(moods, [10, 7, 4, 0]);
  }
});

test('meeting someone he freaks out about shows in his mood', () => {
  let freakouts = 0;
  for (const seed of manySeeds.slice(0, 40)) {
    const game = newGameWithNpcs(seed);
    run(game, 'leash dogen', 'open door', 'n', 'n', 'n');
    for (let i = 0; i < 60 && !game.getScene().dogen.calming; i++) {
      run(game, 'wait');
      assert.equal(game.getScene().dogen.mood, game.getScene().dogen.calming ? 10 : 0);
    }
    if (game.getScene().dogen.calming) {
      freakouts++;
      run(game, 'wait');
      assert.equal(game.getScene().dogen.mood, 5);
      run(game, 'wait');
      assert.equal(game.getScene().dogen.mood, 0);
    }
  }
  assert.ok(freakouts > 0);
});

test('a broken edit to dogen.yaml is caught', () => {
  function broken(edit: (dogen: any) => void) {
    const dogen = structuredClone(dogenContent);
    edit(dogen);
    return () => loadDogen(dogen);
  }
  assert.doesNotThrow(() => loadDogen());
  assert.throws(broken(d => { d.door.outside.nothing = 0; }), /door.outside needs nothing, vehicle, animal/);
  assert.throws(broken(d => { d.door.vehicles = []; }), /at least one of vehicles/);
  assert.throws(broken(d => { d.door.animal = 'Oh no.'; }), /at least one of animals/);
  assert.throws(broken(d => { d.door.calmingTurns = 0; }), /door.calmingTurns is 0/);
});
