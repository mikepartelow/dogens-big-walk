// Parked cars: a car on the street blocks its side of one stretch, so the
// player crosses to get past it, and the other side is always open.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import roomContent from '../content/generated/rooms.json' with { type: 'json' };
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import { runCommand } from '../commands.ts';
import { MAP_REACH, renderMap } from '../minimap.ts';
import { gameAt, newGame, seeds, walk, type Game } from './helpers.ts';

const { parking } = objectContent;
const parkingRooms = Object.entries(roomContent.rooms).filter(([, room]) => 'parking' in room).map(([roomId]) => roomId);
const manySeeds = Array.from({ length: 200 }, (_, i) => i + 1);

// The car drawn at the player's own square, if one is parked there.
const carHere = (game: Game) => game.getMap(1).cells.find(cell => cell.here)!.car;

// The first walk where a car of this kind stands on this side of the room.
function gameWithCar(roomId: string, side: string, kind = 'car'): Game {
  const seed = manySeeds.find(seed => {
    const car = carHere(gameAt(seed, roomId));
    return car?.kind === kind && car.side === side;
  });
  assert.ok(seed, `no walk has a ${kind} on the ${side} side of ${roomId}`);
  return gameAt(seed, roomId);
}

const drawn = (game: Game) => renderMap(game.getMap(MAP_REACH)).join('\n');

test('a car on your side blocks the way on, and crossing gets you past it', () => {
  const game = gameWithCar('figwood007', 'south');
  assert.equal(game.getScene().side, 'south');
  assert.ok(game.getScene().parkedCars.includes(parking.car.near.replace('{direction}', 'east')));
  assert.deepEqual(runCommand(game, 'east').replies, [parking.car.refusal, '007 Figwood Drive']);
  assert.equal(game.getScene().id, 'figwood007');
  runCommand(game, 'cross');
  assert.deepEqual(game.getScene().parkedCars, [parking.car.opposite]);
  runCommand(game, 'east');
  assert.equal(game.getScene().id, 'figwood009');
});

test('the way back from a car stays open, and so does crossing back in front of it', () => {
  const game = gameWithCar('figwood007', 'south');
  runCommand(game, 'cross');
  runCommand(game, 'cross');
  assert.equal(game.getScene().carBlocks, 'east', 'crossing twice doesn’t get you past it');
  runCommand(game, 'west');
  assert.equal(game.getScene().id, 'figwood005');
});

test('from the other direction the same car blocks the other way', () => {
  const game = gameWithCar('figwood007', 'south');
  ['cross', 'east', 'cross', 'west'].forEach(line => runCommand(game, line));
  assert.equal(game.getScene().id, 'figwood007');
  assert.equal(game.getScene().carBlocks, 'west');
});

test('going to a place by name is blocked too', () => {
  const game = gameWithCar('lotusHill1', 'west');
  assert.deepEqual(runCommand(game, 'uphill').replies[0], parking.car.refusal);
  assert.deepEqual(runCommand(game, 'go to the trail').replies[0], parking.car.refusal);
});

test('the Ferrari blocks Dogen’s side when it is on the street, and nothing from the driveway', () => {
  const street = gameWithCar('figwood005', 'south', 'ferrari');
  assert.deepEqual(street.getScene().parkedCars, [parking.ferrari.near.replace('{direction}', 'east')]);
  assert.equal(runCommand(street, 'east').replies[0], parking.ferrari.refusal);
  runCommand(street, 'cross');
  assert.deepEqual(street.getScene().parkedCars, [parking.ferrari.opposite]);

  const inDriveway = manySeeds.map(seed => gameAt(seed, 'figwood005')).filter(game => carHere(game)?.kind !== 'ferrari');
  assert.ok(inDriveway.length);
  for (const game of inDriveway) {
    // It's only in the driveway because a car is parked across from it.
    assert.deepEqual(game.getScene().parkedCars, [parking.ferrariDriveway, parking.car.opposite]);
    assert.deepEqual(carHere(game), { kind: 'car', side: 'north' });
    assert.equal(game.getScene().carBlocks, undefined);
    runCommand(game, 'east');
    assert.equal(game.getScene().id, 'figwood007');
  }
});

test('one side is always open: on every walk, from either end, at least one side lets you through', () => {
  for (const roomId of parkingRooms) {
    let cars = 0;
    for (const seed of manySeeds) {
      const blocked = ['same', 'other'].filter(which => {
        const game = gameAt(seed, roomId);
        if (which === 'other') {
          runCommand(game, 'cross');
        }
        return game.getScene().carBlocks;
      });
      assert.ok(blocked.length <= 1, `seed ${seed} blocks both sides at ${roomId}`);
      cars += blocked.length;
    }
    if (roomId === 'figwood005') {
      assert.equal(cars, manySeeds.length, 'the Ferrari, or the car that sends it to the driveway');
    } else {
      assert.ok(cars > 0 && cars < manySeeds.length, `${roomId} has a car on some walks and not others`);
    }
  }
});

test('every walk can go the length of both streets and back, crossing only for cars', () => {
  const legs = [
    ['figwoodWest3', ['east', 9], 'stop'], ['stop', ['west', 9], 'figwoodWest3'],
    ['bridge', ['north', 4], 'culDeSac'], ['culDeSac', ['south', 4], 'bridge'],
    ['stop', ['south', 3], 'coop'],
  ] as const;
  for (const seed of manySeeds) {
    for (const [from, [direction, steps], to] of legs) {
      const game = gameAt(seed, from);
      for (let i = 0; i < steps; i++) {
        if (game.getScene().carBlocks === direction) {
          runCommand(game, 'cross');
        }
        runCommand(game, direction);
      }
      assert.equal(game.getScene().id, to, `seed ${seed}, ${from} to ${to}`);
    }
  }
});

test('cars stay where they are for the whole walk', () => {
  const game = gameWithCar('figwood007', 'south');
  const before = carHere(game);
  walk(game, 'west', 'west', 'east', 'east');
  assert.equal(game.getScene().id, 'figwood007');
  assert.deepEqual(carHere(game), before);
});

test('the map draws the car on its side, with @ at the end you came from', () => {
  const game = gameWithCar('figwood007', 'south');
  assert.match(drawn(game), /══════[^\n]*\n[^\n]*═@●●══/);
  ['cross', 'east', 'cross', 'west'].forEach(line => runCommand(game, line));
  assert.match(drawn(game), /══●●@═/);
  runCommand(game, 'cross');
  assert.match(drawn(game), /════@═[^\n]*\n[^\n]*══●●══/);

  const ferrari = gameWithCar('figwood005', 'south', 'ferrari');
  assert.match(drawn(ferrari), /═@◉◉══/);

  // On Lotus Lane the car stands up and down the street.
  const lane = drawn(gameWithCar('lotusHill1', 'west')).split('\n').map(line => line.slice(13, 19));
  const you = lane.findIndex(line => line[2] === '@');
  assert.deepEqual([1, 2].map(up => lane[you - up][2]), ['●', '●'], 'coming uphill, the car is ahead');
});

test('a car in a stretch you haven’t walked is not on the map yet', () => {
  for (const seed of seeds) {
    const game = newGame(seed);
    ['leash dogen', 'open door', 'n', 'n', 'n', 'e'].forEach(line => runCommand(game, line));
    assert.ok(game.getMap(MAP_REACH).cells.every(cell => cell.seen || !cell.car));
  }
});
