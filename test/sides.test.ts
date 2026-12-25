// Sides of the road: the player is on one side of a street or the trail,
// keeps it while walking along, and can cross. Later a hazard on one side
// will make crossing matter; the squeaky board on the bridge is the first.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import eggContent from '../content/generated/egg.json' with { type: 'json' };
import roomContent from '../content/generated/rooms.json' with { type: 'json' };
import sightingContent from '../content/generated/sightings.json' with { type: 'json' };
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import { loadMap } from '../game.ts';
import { describeRoom, helpText, runCommand } from '../commands.ts';
import { gameAt, leaveHome, newGame, seeds, walk, type Game } from './helpers.ts';

const { figwood, lotus, trail } = roomContent.roads;
const squeak = sightingContent.squeakyBoard.squeak;

// A step without the man at 009 yelling, which comes with arriving at the stop.
// corner.test.ts covers him.
function step(game: Game, action: Parameters<Game['act']>[0]) {
  const result = game.act(action);
  if (result.kind !== 'moved') {
    return result;
  }
  const notes = result.notes?.filter(note => !note.startsWith('A man in the house yells')) ?? [];
  return notes.length ? { kind: 'moved', notes } : { kind: 'moved' };
}

test('coming up the walkway puts you on Dogen’s side of Figwood Drive', () => {
  const game = newGame();
  leaveHome(game);
  const scene = game.getScene();
  assert.equal(scene.id, 'street');
  assert.equal(scene.road, 'figwood');
  assert.equal(scene.side, 'south');
  assert.ok(scene.description.includes(figwood.sides.south));
});

test('crossing changes sides, and walking along keeps them', () => {
  const game = newGame();
  leaveHome(game);
  assert.deepEqual(game.act({ type: 'cross' }), { kind: 'moved', notes: ['You cross Figwood Drive.'] });
  assert.equal(game.getScene().side, 'north');
  assert.ok(game.getScene().description.includes(figwood.sides.north));
  walk(game, 'east', 'east', 'east', 'east', 'east');
  assert.equal(game.getScene().id, 'figwood009');
  assert.equal(game.getScene().side, 'north');
  walk(game, 'west', 'west', 'west', 'west', 'west', 'west', 'west');
  assert.equal(game.getScene().id, 'figwoodWest2');
  assert.equal(game.getScene().side, 'north');
  game.act({ type: 'cross' });
  assert.equal(game.getScene().side, 'south');
  // The west stretch has its own line for the preserve side.
  assert.ok(game.getScene().description.includes(roomContent.rooms.figwoodWest2.sideText.south));
});

test('going through to a side exit from the other side crosses first', () => {
  const game = newGame();
  leaveHome(game);
  game.act({ type: 'cross' });
  assert.deepEqual(game.act({ type: 'move', exit: 'south', through: true }), { kind: 'moved', notes: ['You cross Figwood Drive.'] });
  assert.equal(game.getScene().id, 'walkway');
  assert.equal(game.getScene().side, undefined);
});

test('stepping onto a road uses the side exit you came by, or the road’s start side', () => {
  const fromParking = gameAt(1, 'parkingSpace');
  walk(fromParking, 'north');
  assert.equal(fromParking.getScene().side, 'south');

  const fromPreserve = gameAt(1, 'preserveEntrance');
  walk(fromPreserve, 'east');
  assert.equal(fromPreserve.getScene().id, 'figwoodWest3');
  assert.equal(fromPreserve.getScene().side, figwood.start);

  const fromCulDeSac = gameAt(1, 'culDeSac');
  walk(fromCulDeSac, 'west');
  assert.equal(fromCulDeSac.getScene().side, trail.start);
  walk(fromCulDeSac, 'east', 'south');
  assert.equal(fromCulDeSac.getScene().side, lotus.start);
});

test('the trail’s ridge sides become east and west past the bend', () => {
  const steps = gameAt(1, 'ridgeSteps');
  steps.act({ type: 'cross' });
  assert.equal(steps.getScene().side, 'uphill');
  assert.ok(steps.getScene().description.includes(trail.sides.uphill));
  const game = gameAt(1, 'trailBend');
  game.act({ type: 'cross' });
  assert.ok(game.getScene().description.includes(roomContent.rooms.trailBend.sideText.uphill));
  walk(game, 'south');
  assert.equal(game.getScene().side, 'uphill');
  assert.ok(game.getScene().description.includes('You’re on the west side of the trail.'));
  game.act({ type: 'cross' });
  assert.ok(game.getScene().description.includes('You’re on the east side of the trail.'));
});

test('rooms off the roads have no sides', () => {
  const game = newGame();
  assert.equal(game.getScene().side, undefined);
  assert.deepEqual(game.act({ type: 'cross' }), { kind: 'message', text: 'There’s nothing to cross here.' });
});

test('crossing the trail works on the trail, and asking for the wrong road says so', () => {
  const game = gameAt(1, 'ridgeSteps');
  assert.equal(game.act({ type: 'cross', what: 'path' }).kind, 'moved');
  assert.equal(game.getScene().side, 'uphill');
  assert.deepEqual(game.act({ type: 'cross', what: 'street' }), { kind: 'message', text: 'There’s no street to cross here.' });

  const street = newGame();
  leaveHome(street);
  assert.deepEqual(street.act({ type: 'cross', what: 'trail' }), { kind: 'message', text: 'The trail isn’t here.' });
  assert.deepEqual(street.act({ type: 'cross', what: 'lotus lane' }), { kind: 'message', text: 'Lotus Lane isn’t here.' });
  assert.equal(street.getScene().side, 'south');
});

test('you can cross Lotus Lane at the stop, but Dogen won’t go farther east', () => {
  const game = gameAt(1, 'stop');
  game.act({ type: 'cross' });
  assert.equal(game.getScene().side, 'north');
  assert.deepEqual(step(game, { type: 'cross', what: 'lotus lane' }), { kind: 'moved' });
  assert.equal(game.getScene().id, 'stopEast');
  assert.equal(game.getScene().side, 'north');
  assert.deepEqual(game.act({ type: 'move', exit: 'east' }), { kind: 'message', text: roomContent.rooms.stopEast.blocked.east });
  assert.equal(game.getScene().id, 'stopEast');
  assert.deepEqual(step(game, { type: 'cross', what: 'lotus' }), { kind: 'moved' });
  assert.equal(game.getScene().id, 'stop');
  // Plain “cross” at the stop crosses Figwood Drive.
  assert.deepEqual(game.act({ type: 'cross' }), { kind: 'moved', notes: ['You cross Figwood Drive.'] });
});

test('the east side of Lotus Lane leads to the far side of the stop', () => {
  const fromYard = gameAt(1, 'cornerYard');
  fromYard.act({ type: 'cross' });
  assert.equal(fromYard.getScene().exits.north, 'stopEast');
  walk(fromYard, 'north');
  assert.equal(fromYard.getScene().id, 'stopEast');
  assert.equal(fromYard.getScene().side, 'south');
  // North from the south corner crosses Figwood, and north again reaches the
  // bridge's east side.
  assert.deepEqual(fromYard.act({ type: 'move', exit: 'north' }), { kind: 'moved', notes: ['You cross Figwood Drive.'] });
  assert.equal(fromYard.getScene().id, 'stopEast');
  walk(fromYard, 'north');
  assert.equal(fromYard.getScene().id, 'bridge');
  assert.equal(fromYard.getScene().side, 'east');
  walk(fromYard, 'south', 'south');
  assert.equal(fromYard.getScene().id, 'cornerYard');
  assert.equal(fromYard.getScene().side, 'east');
});

test('north twice from the home side of the stop crosses Figwood Drive, then takes the bridge', () => {
  const game = gameAt(1, 'stop');
  assert.equal(game.getScene().side, 'south');
  const result = game.act({ type: 'move', exit: 'north' });
  assert.deepEqual(result, { kind: 'moved', notes: ['You cross Figwood Drive.'] });
  assert.equal(game.getScene().id, 'stop');
  walk(game, 'north');
  assert.equal(game.getScene().id, 'bridge');
  assert.equal(game.getScene().side, 'west');
});

test('the squeaky board startles Dogen only when you walk the west side of the bridge', () => {
  const west = gameAt(1, 'bridge');
  assert.equal(west.getScene().side, 'west');
  assert.deepEqual(west.act({ type: 'move', exit: 'north' }), { kind: 'moved', notes: [squeak] });

  const east = gameAt(1, 'bridge');
  east.act({ type: 'cross' });
  assert.deepEqual(east.act({ type: 'move', exit: 'north' }), { kind: 'moved' });

  // Turning back the way you came doesn't reach the board.
  const back = gameAt(1, 'bridge');
  assert.deepEqual(step(back, { type: 'move', exit: 'south' }), { kind: 'moved' });

  // Coming downhill on the west side squeaks too. The east side stays quiet
  // and leads to the far side of the stop.
  const downhill = gameAt(1, 'lotusHill1');
  walk(downhill, 'south');
  assert.deepEqual(step(downhill, { type: 'move', exit: 'south' }), { kind: 'moved', notes: [squeak] });
  const downhillEast = gameAt(1, 'lotusHill1');
  downhillEast.act({ type: 'cross' });
  walk(downhillEast, 'south');
  assert.deepEqual(step(downhillEast, { type: 'move', exit: 'south' }), { kind: 'moved' });
  assert.equal(downhillEast.getScene().id, 'stopEast');
  assert.equal(downhillEast.getScene().side, 'north');
});

test('typed cross commands reach the game, with the crossing before the room', () => {
  const game = newGame();
  leaveHome(game);
  for (const line of ['cross', 'cross the street', 'cross over the road', 'Cross Figwood Drive']) {
    const { output } = runCommand(game, line);
    assert.deepEqual(output[0], { kind: 'text', text: 'You cross Figwood Drive.' });
    assert.equal(output[1].kind, 'room');
  }
  assert.deepEqual(runCommand(game, 'cross the trail').output, [{ kind: 'text', text: 'The trail isn’t here.' }]);
});

test('there is no switching sides of the trail on the plank', () => {
  const game = gameAt(seeds[0], 'plank');
  for (const line of ['cross', 'cross the trail', 'cross the street', 'east', 'west']) {
    runCommand(game, line);
    assert.equal(game.getScene().id, 'plank', line);
    assert.equal(game.getScene().side, undefined, line);
  }
  assert.doesNotMatch(helpText(game), /cross the/);
});

test('most of the ridge trail is single track: no crossing until either end', () => {
  const game = gameAt(seeds[0], 'trailBend');
  assert.equal(game.act({ type: 'cross' }).kind, 'moved');
  for (const stop of ['ridgeLog', 'ridgeClearing', 'ridge']) {
    walk(game, 'east');
    assert.equal(game.getScene().id, stop);
    assert.ok(game.getScene().description.includes(trail.singleTrack), stop);
    for (const line of ['cross', 'cross the trail']) {
      assert.deepEqual(runCommand(game, line).output, [{ kind: 'text', text: trail.singleTrack }], stop);
    }
    for (const line of ['north', 'south']) {
      assert.deepEqual(runCommand(game, line).output, [{ kind: 'text', text: 'You can’t go that way.' }], stop);
    }
    assert.equal(game.getScene().id, stop);
    assert.equal(game.getScene().side, undefined, stop);
    assert.doesNotMatch(helpText(game), /cross the/);
  }
  // The steps near the cul-de-sac are wide again. Single track has no side to
  // keep, so you come off it on the trail's start side.
  walk(game, 'east');
  assert.equal(game.getScene().id, 'ridgeSteps');
  assert.equal(game.getScene().side, trail.start);
  assert.equal(game.act({ type: 'cross' }).kind, 'moved');
  walk(game, 'west', 'west', 'west', 'west');
  assert.equal(game.getScene().id, 'trailBend');
  assert.equal(game.getScene().side, trail.start);
});

// Broken side edits stop the game with a message that says what to fix.
function brokenMap(edit: (rooms: any, roads: any) => void) {
  const rooms = structuredClone(roomContent.rooms);
  const roads = structuredClone(roomContent.roads);
  edit(rooms, roads);
  return () => loadMap(rooms, objectContent.portable, roads);
}

test('a side edit that doesn’t fit is caught', () => {
  assert.throws(brokenMap(rooms => { rooms.street.road = 'figwod'; }), /street is on road “figwod”/);
  assert.throws(brokenMap(rooms => { rooms.street.sideExits = { south: 'left' }; }), /street south leaves from side “left”/);
  assert.throws(brokenMap(rooms => { rooms.street.sideExits = { north: 'south' }; }), /side exit “north”, which is not one of its exits/);
  assert.throws(brokenMap(rooms => { rooms.walkway.sideText = { south: 'Hi.' }; }), /walkway has sideExits, exitsFromSide, sideNames or sideText but no road/);
  assert.throws(brokenMap(rooms => { rooms.stop.crossings = { lotus: 'up' }; }), /stop crosses lotus by “up”/);
  assert.throws(brokenMap(rooms => { rooms.bridge.exitsFromSide = { north: { south: 'stopEast' } }; }), /bridge has exitsFromSide for “north”/);
  assert.throws(brokenMap(rooms => { rooms.bridge.exitsFromSide = { east: { south: 'stopEats' } }; }), /leads to “stopEats”, which is not a room/);
  assert.throws(brokenMap(rooms => { rooms.walkway.singleTrack = true; }), /walkway is singleTrack, so it needs a road/);
  assert.throws(brokenMap(rooms => { rooms.lotusHill1.singleTrack = true; }), /lotusHill1 is singleTrack, so it needs a road/);
  assert.throws(brokenMap(rooms => { rooms.ridgeSteps.singleTrack = true; }), /ridgeSteps is singleTrack, so it has no sides/);
  assert.throws(brokenMap((_, roads) => { roads.trail.start = 'middle'; }), /Road trail starts on side “middle”/);
  assert.throws(brokenMap((_, roads) => { roads.trail.sides.middle = 'In the middle.'; }), /Road trail needs exactly two sides/);
});

test('a direction with no exit crosses the road toward that side', () => {
  for (const [room, out, back, name] of [
    ['figwood003', 'north', 'south', 'Figwood Drive'],
    ['lotusHill1', 'east', 'west', 'Lotus Lane'],
    ['bridge', 'e', 'w', 'Lotus Lane'],
    ['ridgeSteps', 'north', 'south', 'the trail'],
    ['uphillTrail', 'west', 'east', 'the trail'],
  ]) {
    const game = gameAt(1, room);
    const start = game.getScene().side;
    assert.deepEqual(runCommand(game, out).output[0], { kind: 'text', text: `You cross ${name}.` }, room);
    assert.equal(game.getScene().id, room);
    assert.notEqual(game.getScene().side, start);
    // Already on that side, so there's nowhere further to go.
    assert.deepEqual(runCommand(game, out).output, [{ kind: 'text', text: 'You can’t go that way.' }], room);
    runCommand(game, back);
    assert.equal(game.getScene().side, start);
  }
});

test('a direction toward the other side only crosses, even with an exit beyond', () => {
  for (const [room, startSide, direction, beyond] of [
    ['street', 'north', 'south', 'walkway'],
    ['drivewayMouth', 'north', 'south', 'parkingSpace'],
    ['stop', 'south', 'north', 'bridge'],
    ['stop', 'north', 'south', 'cornerYard'],
    ['stopEast', 'south', 'north', 'bridge'],
    ['stopEast', 'north', 'south', 'cornerYard'],
  ]) {
    const game = gameAt(1, room);
    if (game.getScene().side !== startSide) {
      game.act({ type: 'cross' });
    }
    assert.deepEqual(runCommand(game, direction).output[0], { kind: 'text', text: 'You cross Figwood Drive.' }, room);
    assert.equal(game.getScene().id, room);
    assert.equal(game.getScene().side, direction);
    runCommand(game, direction);
    assert.equal(game.getScene().id, beyond);
  }
});

test('naming the place still crosses and goes there', () => {
  const game = newGame();
  leaveHome(game);
  runCommand(game, 'north');
  runCommand(game, 'go to the walkway');
  assert.equal(game.getScene().id, 'walkway');
});

test('the name is the address on your side, and the replies always end with it', () => {
  // A walk with no cars in the way on the north side of Figwood.
  const clear = seeds.find(seed => {
    const game = newGame(seed);
    leaveHome(game);
    ['n', 'e', 'e', 'e', 'e'].forEach(line => runCommand(game, line));
    return game.getScene().id === 'figwood007';
  });
  const game = newGame(clear);
  const replies = (line: string) => runCommand(game, line).replies;
  const { mutter, lines } = eggContent;
  replies('leash dogen');
  assert.deepEqual(replies('open door'), ['You open the front door.', 'Entryway']);
  for (const [line, ...expected] of [
    ['n', 'Front Porch'],
    ['n', 'Front Walkway'],
    ['n', '001 Figwood Drive'],
    ['n', '008 Figwood Drive'],
    ['e', 'Across from the Driveway Mouth'],
    ['e', '010 Figwood Drive'],
    ['e', mutter.nearby.replace('{way}', 'east').replace('{line}', lines[0]), '012 Figwood Drive'],
    ['e', mutter.here.replace('{line}', lines[1]), '014 Figwood Drive'],
    ['s', '007 Figwood Drive'],
    ['s', 'You can’t go that way.', '007 Figwood Drive'],
    ['look', '007 Figwood Drive'],
  ]) {
    assert.deepEqual(replies(line), expected, line);
  }
});

test('crossing where both sides share a name still says you crossed', () => {
  const game = gameAt(1, 'bridge');
  assert.deepEqual(runCommand(game, 'e').replies, ['You cross Lotus Lane.', 'Wooden Road Bridge']);
});
