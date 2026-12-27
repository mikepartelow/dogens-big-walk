// The street picture: walking around in it with the arrow keys has to come to
// the same thing as typing the moves, and where the player is drawn always has
// to be where the game has them.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { createStreetWalk, BOX, CRACK, DRAWING, isQuiet, screenAt, SNIFFABLE, zoneAt } from '../street-walk.ts';
import { canDraw, wrapText } from '../web/pixel-font.ts';
import { dogenPicture } from '../web/dogen-art.ts';
import { PALETTE, surface, drawCast, drawStreet, loose, things, toys, toySpots } from '../web/street-art.ts';
import type { Direction } from '../game.ts';
import { seededRandom, seeds } from './helpers.ts';
import cornerContent from '../content/generated/corner.json' with { type: 'json' };
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import fogContent from '../content/generated/fog.json' with { type: 'json' };
import roomContent from '../content/generated/rooms.json' with { type: 'json' };

type Walk = ReturnType<typeof createStreetWalk>;

// A walk that has got as far as the foot of the walkway. Dogen stops for nothing
// on the way unless a test asks for it, so he can't hold up a test of something else.
function outside(seed: number, stops = false): Walk {
  const walk = createStreetWalk(seed, undefined, { stops });
  for (const line of ['leash dogen', 'open door', 'north', 'north', 'north']) {
    walk.type(line);
    settle(walk);
  }
  return walk;
}

// Lets everyone finish walking, and reads whatever comes up.
function settle(walk: Walk): string[] {
  const read: string[] = [];
  for (let i = 0; i < 400; i++) {
    walk.tick();
    const message = walk.message();
    if (message !== undefined) {
      read.push(message);
      walk.dismiss();
    }
  }
  return read;
}

// Holds an arrow key until `done`, or until it's no use.
function hold(walk: Walk, way: Direction, done: () => boolean = () => false): string[] {
  for (let i = 0; i < 300 && !done() && walk.tick(way); i++);
  return settle(walk);
}
const at = (walk: Walk) => ({ ...walk.get().zone });
const husky = (walk: Walk) => walk.get().others.find(({ kind }) => kind === 'husky')?.x;

test('at the foot of the walkway, the husky is on the way', () => {
  for (const seed of seeds) {
    const walk = outside(seed);
    assert.deepEqual(settle(walk), []);
    assert.deepEqual(at(walk), { room: 'street', side: 'south' });
    assert.deepEqual(zoneAt(walk.get().player), at(walk));
    assert.equal(screenAt(husky(walk)!), screenAt(walk.get().player.x));
  }
});

test('walking around on the spot and crossing are free, and walking on is a turn', () => {
  const walk = outside(1);
  const start = husky(walk);
  hold(walk, 'north');
  assert.deepEqual(at(walk), { room: 'street', side: 'north' });
  assert.equal(husky(walk), start);
  hold(walk, 'east', () => at(walk).room !== 'street');
  assert.deepEqual(at(walk), { room: 'drivewayMouth', side: 'north' });
  assert.equal(husky(walk), start! - 80);
});

test('the world waits while the player does nothing', () => {
  const walk = outside(1);
  const start = husky(walk);
  settle(walk);
  assert.equal(husky(walk), start);
  walk.wait();
  assert.deepEqual(settle(walk), []);
  assert.equal(walk.get().murmur, 'You wait a moment.');
  assert.equal(husky(walk), start! - 80);
});

test('Dogen freaks out when the husky comes too close, and the next two tries calm him', () => {
  const walk = outside(1);
  walk.wait();
  settle(walk);
  walk.wait();
  assert.match(settle(walk).join(' '), /^The husky is too close\. Dogen freaks out\./);
  assert.ok(walk.get().dogen.upset);
  const { x, y } = walk.get().player;
  assert.equal(hold(walk, 'west').length, 1);
  assert.ok(walk.get().dogen.upset);
  assert.equal(hold(walk, 'west').length, 1);
  assert.ok(!walk.get().dogen.upset);
  assert.deepEqual([walk.get().player.x, walk.get().player.y], [x, y]);
});

test('from across the street the husky goes by', () => {
  const walk = outside(1);
  hold(walk, 'north');
  for (let i = 0; i < 4; i++) {
    walk.wait();
    assert.deepEqual(settle(walk), []);
  }
  assert.ok(!walk.get().dogen.upset);
  assert.ok(husky(walk)! < walk.get().player.x - 80);
});

test('typing a move walks the player there', () => {
  const walk = outside(1);
  for (const [line, zone] of [
    ['cross the street', { room: 'street', side: 'north' }],
    // The husky has to go by first.
    ['wait', { room: 'street', side: 'north' }],
    ['wait', { room: 'street', side: 'north' }],
    ['go east', { room: 'drivewayMouth', side: 'north' }],
    ['go to the empty parking space', { room: 'parkingSpace', side: undefined }],
    ['north', { room: 'drivewayMouth', side: 'south' }],
    ['west', { room: 'street', side: 'south' }],
    ['go home', { room: 'walkway', side: undefined }],
  ] as const) {
    walk.type(line);
    settle(walk);
    assert.deepEqual(at(walk), zone, line);
    const { room, side } = zoneAt(walk.get().player)!;
    assert.deepEqual({ room, side }, zone, line);
  }
});

test('things can be taken, and looking shows the room', () => {
  const walk = outside(1);
  hold(walk, 'north');
  walk.type('look');
  assert.match(settle(walk).join('\n'), /low stone wall/);
  for (let i = 0; i < 3; i++) {
    walk.type('wait');
    settle(walk);
  }
  walk.type('go to the empty parking space');
  settle(walk);
  walk.type('go to the empty parking space');
  settle(walk);
  walk.type('take the ball');
  settle(walk);
  assert.ok(walk.get().carrying.includes('rubber squeaky ball'));
});

const opposite = { north: 'south', south: 'north', east: 'west', west: 'east' } as const;
// The player is drawn where the game has them.
function inPlace(walk: Walk, note?: string) {
  const { room, side } = zoneAt(walk.get().player)!;
  assert.deepEqual({ room, side }, at(walk), note);
}

test('a walk starts indoors, and Dogen has to be leashed to come along', () => {
  const walk = createStreetWalk(5);
  assert.deepEqual(settle(walk), []);
  assert.equal(at(walk).room, 'entryway');
  assert.ok(walk.get().things.leashOnHook && !walk.get().things.frontDoorOpen);
  // He stays where he is, whatever the player does.
  const { x, y } = walk.get().dogen;
  assert.match(hold(walk, 'east', () => walk.get().player.x > 3800).join(' '), /^$/);
  hold(walk, 'south', () => walk.get().player.y >= 132);
  assert.match(hold(walk, 'east').join(' '), /Don’t leave him/);
  assert.equal(at(walk).room, 'entryway');
  assert.deepEqual([walk.get().dogen.x, walk.get().dogen.y, walk.get().dogen.leash], [x, y, false]);
  walk.type('leash dogen');
  settle(walk);
  assert.ok(walk.get().dogen.leash && !walk.get().things.leashOnHook);
  // The front door is shut until it's opened.
  hold(walk, 'west', () => walk.get().player.x <= 3681);
  assert.deepEqual(hold(walk, 'north'), ['The front door is closed.']);
  walk.type('open the door');
  settle(walk);
  assert.ok(walk.get().things.frontDoorOpen);
  walkTo(walk, 'north', 'porch');
  inPlace(walk);
  hold(walk, 'west', () => walk.get().player.x <= 4320);
  walkTo(walk, 'north', 'walkway');
  walkTo(walk, 'north', 'street');
  inPlace(walk);
  // And back in.
  hold(walk, 'west', () => walk.get().player.x <= 361);
  walkTo(walk, 'south', 'walkway');
  walkTo(walk, 'south', 'porch');
  walkTo(walk, 'south', 'entryway');
  inPlace(walk);
});

test('the garage has a salamander and the box marked DOGEN', () => {
  const walk = createStreetWalk(5);
  typed(walk, 'leash dogen');
  walk.type('go garage');
  // It gets away while the player watches, before they read about it.
  let seen = 0;
  while (walk.message() === undefined && seen < 200) {
    walk.tick();
    seen += walk.get().things.critter ? 1 : 0;
  }
  assert.ok(seen > 5 && seen < 200);
  assert.match(settle(walk).join(' '), /salamander/);
  assert.deepEqual([walk.get().dogen.x, walk.get().dogen.y], [CRACK.x, CRACK.y]);
  // Dogen won't go until he's done.
  hold(walk, 'west', () => walk.get().player.x < 3872);
  hold(walk, 'south', () => walk.get().player.y > 130);
  assert.deepEqual(hold(walk, 'west'), []);
  assert.match(walk.get().murmur, /crack in the wall/);
  assert.equal(at(walk).room, 'garage');
  typed(walk, 'wait, wait');
  typed(walk, 'tell dogen to sit in the box');
  assert.ok(walk.get().dogen.inBox && walk.get().dogen.sitting);
  assert.equal(walk.get().dogen.x, BOX.x);
  // Out through the bay, by the arrow keys. He gets out and leads.
  walk.type('go to the entryway');
  settle(walk);
  inPlace(walk);
  assert.ok(!walk.get().dogen.inBox);
  walk.type('garage');
  settle(walk);
  walkTo(walk, 'north', 'parkingSpace');
  inPlace(walk);
  walkTo(walk, 'south', 'garage');
  inPlace(walk);
});

test('a walk ends indoors, with the door closed and the leash off', () => {
  const walk = outside(1);
  typed(walk, 'go home, south, south');
  assert.equal(at(walk).room, 'entryway');
  assert.ok(!walk.get().over);
  assert.match(typed(walk, 'close the door, unleash dogen'), /Dogen runs inside\.\n\n/);
  assert.ok(walk.get().over);
  assert.ok(walk.get().dogen.x < 3520, 'he has gone');
});

test('opening the door before he is leashed can end the walk, or upset him', () => {
  const ends = new Set<string>();
  for (const seed of seeds) {
    const walk = createStreetWalk(seed);
    typed(walk, 'open door');
    const { over, dogen, things } = walk.get();
    ends.add(over ? 'refused' : dogen.upset ? 'upset' : 'nothing');
    assert.equal(over, dogen.x < 3520);
    assert.equal(things.frontDoorOpen, !dogen.upset);
  }
  assert.ok(ends.has('refused') && ends.has('upset'));
});

test('everywhere in the game is in the picture', () => {
  const drawn = new Set<string>();
  for (let x = 0; x < DRAWING.width; x += 3) {
    for (let y = 0; y < DRAWING.height; y += 3) {
      drawn.add(zoneAt({ x, y })?.room ?? '');
    }
  }
  assert.deepEqual(Object.keys(roomContent.rooms).filter(room => !drawn.has(room)), []);
});

test('wherever the keys lead, the player is drawn where the game has them', () => {
  const ways: Direction[] = ['north', 'south', 'east', 'west'];
  const lines = ['wait', 'cross', 'go home', 'east', 'west', 'north', 'south', 'look', 'take all', 'pet dogen', 'go to 003', 'south', 'garage', 'open door'];
  for (const seed of seeds) {
    const random = seededRandom(seed);
    const walk = outside(seed);
    // A third of them start on Lotus Lane, and a third on the trail.
    if (seed % 3 === 2) {
      ['cross', 'wait', 'wait', 'wait', 'west', 'west', 'west', 'west', 'north', 'north', 'north', 'east'].forEach(line => {
        walk.type(line);
        settle(walk);
      });
    } else if (seed % 3) {
      ['cross', 'east', 'east', 'east', 'east', 'east', 'east', 'north', 'north', 'north'].forEach(line => {
        walk.type(line);
        settle(walk);
      });
    }
    for (let i = 0; i < 80 && !walk.get().over; i++) {
      if (random() < 0.3) {
        walk.type(lines[Math.floor(random() * lines.length)]);
      } else {
        const way = ways[Math.floor(random() * 4)];
        for (let ticks = random() * 40; ticks > 0 && walk.tick(way); ticks--);
      }
      settle(walk);
      if (!walk.get().over) {
        const { room, side } = zoneAt(walk.get().player)!;
        assert.deepEqual({ room, side }, at(walk), `seed ${seed}, after ${i}`);
        const { player, dogen } = walk.get();
        assert.ok(!dogen.leash || at(walk).room === 'garage' || Math.hypot(player.x - dogen.x, player.y - dogen.y) < 32, `Dogen is on the leash, seed ${seed}, after ${i}`);
      }
    }
  }
});

test('there is a letter for everything the player can read', () => {
  const read = (value: unknown): string[] => typeof value === 'string' ? [value]
    : value && typeof value === 'object' ? Object.values(value).flatMap(read) : [];
  // The rooms' pictures are for the text game's map.
  for (const name of readdirSync('content/generated')) {
    const { mapPictures, ...content } = JSON.parse(readFileSync(`content/generated/${name}`, 'utf8'));
    const missing = [...new Set(read(content).join(''))].filter(letter => letter !== '\n' && !canDraw(letter));
    // Marks on the map aren't text either.
    assert.deepEqual(missing.filter(letter => /[\p{L}\p{N}\p{P}]/u.test(letter)), [], name);
  }
});

test('lines wrap between words', () => {
  assert.deepEqual(wrapText('one two three\n\nfour', 8), ['one two', 'three', '', 'four']);
});

test('the pictures use only the sixteen colors', () => {
  for (const { picture } of Object.values(things)) {
    assert.ok(picture.every(row => /^[0-9A-F.]+$/.test(row) && row.length === picture[0].length));
  }
  const on = surface(DRAWING.width, DRAWING.height);
  drawStreet(on);
  for (const facing of ['north', 'south', 'east', 'west'] as const) {
    for (const upset of [true, false]) {
      for (let beat = 0; beat < 4; beat++) {
        const who = { x: 100, y: 120, facing, walking: true };
        drawCast(on, { player: who, dogen: { ...who, upset, sitting: false, leash: true }, others: [who], things: { loose: [], coop: { open: true, chickensIn: true }, keyGiven: true } }, beat);
      }
    }
  }
  assert.ok(on.pixels.every(color => color < PALETTE.length));
});

test('quitting asks first, and then the walk is over', () => {
  const walk = outside(1);
  walk.type('quit');
  settle(walk);
  assert.ok(!walk.get().over);
  walk.type('yes');
  assert.deepEqual(settle(walk), ['The walk is over.']);
  assert.ok(walk.get().over);
});

test('the walk ends when the player is fed up, and the ending can be read', () => {
  const walk = outside(1);
  const read: string[] = [];
  // Standing in the husky's way for as long as it takes.
  for (let i = 0; i < 300 && !walk.get().over; i++) {
    walk.wait();
    read.push(...settle(walk));
  }
  assert.ok(walk.get().over);
  assert.match(read.at(-1)!, /\n\n/);
});

test('Dogen sits down when nothing is happening, and gets up to walk', () => {
  const walk = createStreetWalk(1);
  assert.ok(!walk.get().dogen.sitting);
  settle(walk);
  assert.ok(walk.get().dogen.sitting);
  typed(walk, 'leash dogen');
  assert.ok(walk.get().dogen.sitting);
  walk.tick('west');
  assert.ok(!walk.get().dogen.sitting);
});

test('Dogen is drawn whole, whatever he is doing', () => {
  for (const facing of ['north', 'south', 'east', 'west'] as const) {
    for (const [walking, upset, sitting] of [[false, false, false], [true, false, false], [false, true, false], [false, false, true]]) {
      for (let beat = 0; beat < 4; beat++) {
        const picture = dogenPicture({ facing, walking, upset, sitting }, beat);
        assert.ok(picture.every(row => /^[0-9A-F.]+$/.test(row) && row.length === picture[0].length));
      }
    }
  }
});

// Walks to a place along the street, waiting for whoever is in the way.
function walkTo(walk: Walk, way: Direction, room: string): string[] {
  const read: string[] = [];
  for (let i = 0; i < 30 && at(walk).room !== room; i++) {
    const { room: from } = at(walk);
    read.push(...hold(walk, way, () => at(walk).room !== from));
  }
  assert.equal(at(walk).room, room);
  return read;
}

test('all of Figwood Drive can be walked, a screen at a time', () => {
  const walk = outside(2);
  const screen = () => screenAt(walk.get().player.x);
  assert.equal(screen(), 1);
  hold(walk, 'north');
  walkTo(walk, 'east', 'figwood005');
  assert.equal(screen(), 1);
  walkTo(walk, 'east', 'stopEast');
  assert.equal(screen(), 2);
  assert.match(hold(walk, 'east').join(' '), /Dogen sits/);
  walkTo(walk, 'west', 'figwoodWest1');
  assert.equal(screen(), 0);
  walkTo(walk, 'west', 'preserveEntrance');
  settle(walk);
});

test('the trail goes up to the plank, and Dogen refuses to go south', () => {
  const walk = outside(2);
  hold(walk, 'north');
  walkTo(walk, 'west', 'preserveEntrance');
  hold(walk, 'west', () => walk.get().player.x <= 41);
  assert.match(hold(walk, 'south').join(' '), /Dogen sits/);
  assert.deepEqual(at(walk).room, 'preserveEntrance');
  hold(walk, 'north', () => at(walk).room === 'plank');
  assert.equal(at(walk).room, 'plank');
  walk.type('take the stick');
  settle(walk);
  assert.ok(walk.get().carrying.length > 1);
  walkTo(walk, 'north', 'uphillTrail');
  assert.equal(at(walk).side, zoneAt(walk.get().player)!.side);
});

// Types a list of commands, a line each or with commas, and reads what comes up.
function typed(walk: Walk, lines: string): string {
  return lines.split(', ').flatMap(line => {
    walk.type(line);
    return settle(walk);
  }).join('\n');
}
const across = 'cross, east, east, east, east, east, east'; // from home to the stop, past the husky

test('the arrow keys go up Lotus Lane to the cul-de-sac and back, a screen at a time', () => {
  const walk = outside(2);
  const screen = () => screenAt(walk.get().player.x);
  hold(walk, 'north');
  walkTo(walk, 'east', 'stop');
  hold(walk, 'east', () => walk.get().player.x > 850);
  const screens = [];
  for (const room of ['bridge', 'lotusHill1', 'lotusHill2', 'lotusHill3', 'culDeSac']) {
    walkTo(walk, 'north', room);
    screens.push(screen());
  }
  assert.deepEqual(screens, [2, 4, 4, 5, 5]);
  hold(walk, 'east', () => walk.get().player.x > 1600 + 135);
  walkTo(walk, 'south', 'bridge');
  assert.equal(screen(), 2);
  // On the left of the bridge, which is where the squeaky board is.
  assert.equal(at(walk).side, 'west');
  assert.match(walkTo(walk, 'south', 'stop').join(' '), /squeak/i);
  // The dogs behind the fence at 009.
  hold(walk, 'south', () => at(walk).side === 'south');
  assert.match(hold(walk, 'south').join(' '), /too scared/);
  assert.deepEqual(at(walk), { room: 'stop', side: 'south' });
});

test('yelling from across the street comes up once', () => {
  const walk = outside(2);
  assert.match(typed(walk, across), /014[^]*yells/);
  // 009 is on the south side and 014 on the north.
  assert.equal(typed(walk, 'east, west'), '');
  assert.match(typed(walk, 'south, west'), /^A man in the house yells[^\n]*$/);
  assert.equal(typed(walk, 'west, west, east'), '');
  assert.match(typed(walk, 'north, listen'), /014/);
});

test('the trail goes all the way around, and is single track along the ridge', () => {
  const walk = outside(2);
  const screens: number[] = [];
  const go = (way: Direction, room: string) => {
    walkTo(walk, way, room);
    const { room: drawn, side } = zoneAt(walk.get().player)!;
    assert.deepEqual({ room: drawn, side }, at(walk));
    screens.push(screenAt(walk.get().player.x));
  };
  hold(walk, 'north');
  walkTo(walk, 'west', 'preserveEntrance');
  hold(walk, 'west', () => walk.get().player.x <= 41);
  go('north', 'plank');
  go('north', 'uphillTrail');
  // Holding the key on a side keeps to it, around the bend too.
  hold(walk, 'west', () => at(walk).side === 'uphill');
  assert.equal(at(walk).side, 'uphill');
  go('north', 'trailBend');
  assert.equal(at(walk).side, 'uphill');
  hold(walk, 'north');
  go('east', 'ridgeLog');
  assert.equal(at(walk).side, undefined);
  walk.type('cross the trail');
  assert.match(settle(walk).join(' '), /single track/);
  go('east', 'ridgeClearing');
  go('east', 'ridge');
  walk.type('take the pine cone');
  settle(walk);
  assert.ok(walk.get().carrying.includes('pine cone'));
  go('east', 'ridgeSteps');
  hold(walk, 'north');
  assert.equal(at(walk).side, 'uphill');
  go('east', 'culDeSac');
  assert.deepEqual(screens, [0, 8, 9, 9, 10, 10, 10, 5]);
  // And back, by typing.
  for (const [line, room] of [['west', 'ridgeSteps'], ['west', 'ridge'], ['west', 'ridgeClearing'], ['west', 'ridgeLog'], ['west', 'trailBend'], ['downhill', 'uphillTrail'], ['cross the trail', 'uphillTrail'], ['south', 'plank'], ['south', 'preserveEntrance']]) {
    walk.type(line);
    settle(walk);
    assert.equal(at(walk).room, room, line);
    const { room: drawn, side } = zoneAt(walk.get().player)!;
    assert.deepEqual({ room: drawn, side }, at(walk), line);
  }
});

// Plays the first four quests, by typing, up to Bill's engine.
function fourQuests(walk: Walk, seed: number) {
  // The husky may be in the way, so try until each step is made.
  const go = (lines: string) => lines.split(', ').forEach(line => {
    const [way, room] = line.split(' ');
    for (let i = 0; i < 12 && at(walk).room !== room; i++) {
      typed(walk, way);
    }
    assert.equal(at(walk).room, room, `seed ${seed}, ${line}`);
    const { room: drawn, side } = zoneAt(walk.get().player)!;
    assert.deepEqual({ room: drawn, side }, at(walk), line);
    if (cornerContent.toyRooms.includes(room) && !walk.get().carrying.includes('dog toy')) {
      typed(walk, 'take all');
    }
  });
  typed(walk, 'cross, wait, wait, wait, wait');
  go('west figwoodWest1, west figwoodWest2, west figwoodWest3, west preserveEntrance, north plank, north uphillTrail, north trailBend, east ridgeLog, east ridgeClearing, east ridge, east ridgeSteps, east culDeSac');
  assert.ok(walk.get().carrying.includes('dog toy'));
  typed(walk, 'take the feed');
  go('south lotusHill3, south lotusHill2, south lotusHill1, south bridge, south stop');
  const cross = (side: string) => {
    for (let i = 0; i < 6 && (at(walk).side !== side || walk.get().dogen.upset); i++) {
      typed(walk, at(walk).side === side ? 'wait' : 'cross');
    }
    assert.equal(at(walk).side, side);
  };
  cross('south');
  assert.match(typed(walk, 'throw the toy over the fence'), /barking stops/);
  go('south cornerYard, south cornerYardEnd, south coop');
  assert.ok(!walk.get().things.coop.chickensIn);
  typed(walk, 'put the feed in the coop, close the coop, take the egg');
  assert.deepEqual(walk.get().things.coop, { open: false, chickensIn: true });
  assert.ok(walk.get().carrying.includes('egg'));
  go('north cornerYardEnd, north cornerYard, north stop, west figwood009, west figwood007');
  cross('north');
  typed(walk, 'give walter the egg, give him the egg');
  assert.ok(walk.get().carrying.includes('car key'));
  go('west figwood005');
  cross('south');
  typed(walk, 'give bill the key');
  assert.ok(walk.get().things.keyGiven);
}

test('all five quests can be done in the picture, and Dogen leads the way out of the fog', () => {
  for (const seed of [2, 3, 4]) {
    const walk = outside(seed);
    fourQuests(walk, seed);
    assert.equal(walk.get().fog.level, 0);
    const read: string[] = [];
    for (let i = 0; i < 4 && !walk.get().fog.level; i++) {
      walk.wait();
      read.push(...settle(walk));
    }
    // What calmed him is still read before the fog.
    assert.ok(read.at(-2) && read.at(-1)!.startsWith('By the time Dogen is calm again'), read.join('\n'));
    const { fog, place, others } = walk.get();
    assert.deepEqual([fog.level, fog.cover, place, others], [16, 0, 'Fog', []]);
    // Dogen is out ahead, and walking toward him follows him.
    const lead = (): Direction => {
      const { player, dogen } = walk.get();
      return Math.abs(dogen.x - player.x) > 15 ? (dogen.x > player.x ? 'east' : 'west') : dogen.y < player.y ? 'north' : 'south';
    };
    assert.equal(lead(), 'east');
    const there = at(walk);
    assert.ok(fogContent.lost.includes(hold(walk, opposite[lead()])[0]));
    assert.deepEqual(at(walk), there);
    const arrivals: string[] = [];
    const ways: Direction[] = [];
    for (let i = 0; i < 40 && walk.get().fog.level; i++) {
      const way = lead();
      const [first] = i % 2 ? hold(walk, way) : (walk.type('follow dogen'), settle(walk));
      if (fogContent.places.some(({ arrive }) => arrive === first)) {
        arrivals.push(first);
        ways.push(way);
      } else if (walk.get().fog.level) {
        walk.wait();
        settle(walk);
      } else {
        assert.equal(first, fogContent.lifts);
      }
      assert.equal(walk.get().fog.byTheCan, at(walk).room === 'plank');
    }
    assert.deepEqual(arrivals, fogContent.places.map(({ arrive }) => arrive));
    assert.deepEqual(ways, ['east', 'east', 'east', 'north', 'north', 'north', 'west', 'west', 'west', 'west', 'south', 'south', 'east']);
    // The sun is out, at the foot of the walkway.
    assert.equal(at(walk).room, 'street');
    assert.deepEqual(zoneAt(walk.get().player), at(walk));
    // He pulls toward home from here on, but not in a window.
    assert.deepEqual(hold(walk, 'east', () => at(walk).room === 'drivewayMouth'), []);
    assert.match(walk.get().murmur, /^Dogen .*(home|west|tired)/);
    // Home, past what the neighbors have left on the porch.
    typed(walk, 'west, south, south');
    assert.equal(at(walk).room, 'porch');
    const presents = walk.get().things.loose.filter(({ room }) => room === 'porch').map(({ item }) => item);
    assert.equal(presents.length, 7);
    assert.ok(presents.every(item => item in loose), presents.join());
    typed(walk, 'take all');
    assert.deepEqual(walk.get().things.loose.filter(({ room }) => room === 'porch').map(({ item }) => item), ['bowl of water']);
    // Something may have come in by the front door, which was left open.
    typed(walk, 'south, wait, wait, wait');
    assert.match(typed(walk, 'close door, unleash dogen'), /sound asleep/);
    assert.ok(walk.get().over);
  }
});

test('everything lying around has a picture', () => {
  assert.deepEqual(Object.keys(toySpots).sort(), [...cornerContent.toyRooms].sort());
  for (const { toy } of cornerContent.toys) {
    assert.ok(toys[toy.split(' ').at(-1)!], toy);
  }
  for (const picture of [...Object.values(loose).map(thing => thing.picture), ...Object.values(toys)]) {
    assert.ok(picture.every(row => /^[0-9A-F.]+$/.test(row) && row.length === picture[0].length), picture.join('\n'));
  }
});

test('Dogen walks ahead of the player, whichever way they go', () => {
  const walk = outside(1);
  hold(walk, 'north');
  for (const [way, axis, sign] of [['east', 'x', 1], ['west', 'x', -1], ['east', 'x', 1], ['south', 'y', 1], ['north', 'y', -1]] as const) {
    for (let i = 0; i < 12; i++) {
      walk.tick(way);
    }
    const { player, dogen } = walk.get();
    assert.ok((dogen[axis] - player[axis]) * sign > 1, way);
    settle(walk);
  }
});

test('everything Dogen sniffs has a place in the picture', () => {
  const spots = dogenContent.stops.sniff.spots as Record<string, Record<string, string[]>>;
  for (const [room, sides] of Object.entries(spots)) {
    for (const [side, names] of Object.entries(sides)) {
      const reach = side !== 'any' ? [side] : room === 'stop' || room === 'stopEast' ? ['north', 'south'] : ['any'];
      for (const at of reach) {
        assert.deepEqual([...new Set(SNIFFABLE.filter(spot => spot.room === room && spot.side === at).map(({ thing }) => thing))].sort(), [...names].sort(), `${room}, ${at}`);
      }
    }
  }
});

test('what Dogen is doing while he stops goes on the bottom lines, and fits', () => {
  const { stops } = dogenContent;
  const things = Object.values(stops.sniff.spots).flatMap(sides => Object.values(sides).flat());
  const lines = [stops.ready, stops.sniff.start, stops.sniff.fresh, ...stops.sniff.more, ...stops.stick.more, stops.stick.done, ...stops.snake.more, `${stops.pushing} ${stops.stick.wont}`];
  for (const line of lines) {
    for (const thing of things) {
      const text = line.replace('{a}', thing).replace('{the}', thing.replace(/^an? /, 'the '));
      assert.ok(isQuiet(text), text);
      assert.ok(wrapText(text, 52).length <= 2, text);
    }
  }
  assert.ok(!isQuiet(stops.stick.start) && !isQuiet(stops.lizard.start));
  assert.ok(!isQuiet('Dogen marks the hedge. Somebody yells.'));
});

test('Dogen stops along the way, in reach of the player, and only waiting gets him going', () => {
  const seen = new Set<string>();
  const critters = new Set<string>();
  for (const seed of seeds.slice(0, 12)) {
    const random = seededRandom(seed);
    const walk = outside(seed, true);
    for (let i = 0; i < 40 && !walk.get().over; i++) {
      if (random() < 0.4) {
        walk.type(['north', 'south', 'east', 'west', 'cross'][Math.floor(random() * 5)]);
      } else {
        const way = (['north', 'south', 'east', 'west'] as const)[Math.floor(random() * 4)];
        for (let ticks = 0; ticks < 40 && walk.tick(way); ticks++);
      }
      for (let ticks = 0; ticks < 60; ticks++) {
        walk.tick();
        critters.add(walk.get().things.critter?.kind ?? '');
      }
      settle(walk);
      let waits = 0;
      while (walk.get().dogen.doing) {
        const note = `seed ${seed}, after ${i}`;
        const { player, dogen, busy } = walk.get();
        seen.add(dogen.doing!);
        assert.ok(!busy, note);
        assert.equal(screenAt(dogen.x), screenAt(player.x), note);
        assert.ok(Math.hypot(player.x - dogen.x, player.y - dogen.y) < 42, note);
        inPlace(walk, note);
        if (!waits) {
          // However hard the player pulls.
          const from = at(walk);
          for (const way of ['east', 'west'] as const) {
            hold(walk, way);
            assert.deepEqual(at(walk), from, note);
            const { player, dogen } = walk.get();
            assert.ok(Math.hypot(player.x - dogen.x, player.y - dogen.y) < 42, note);
          }
        }
        walk.wait();
        settle(walk);
        assert.ok(waits++ < 12, note);
      }
    }
  }
  assert.deepEqual(['lizard', 'mark', 'sniff', 'snake', 'stick'].filter(kind => !seen.has(kind)), []);
  assert.ok(critters.has('lizard') && critters.has('snake'));
});

test('the stick Dogen danced with lies where he dropped it', () => {
  for (const seed of seeds.slice(0, 5)) {
    const walk = outside(seed, true);
    typed(walk, 'cross');
    let danced = false;
    for (let i = 0; i < 60 && !(danced && !walk.get().dogen.doing); i++) {
      danced ||= walk.get().dogen.doing === 'stick';
      typed(walk, walk.get().dogen.doing || walk.get().dogen.upset ? 'wait' : i % 12 < 6 ? 'west' : 'east');
    }
    assert.ok(danced, `seed ${seed}`);
    const { things: { loose: lying, droppedAt }, player } = walk.get();
    assert.ok(lying.some(({ item }) => item === 'short stick'));
    assert.ok(Math.hypot(droppedAt.x - player.x, droppedAt.y - player.y) < 32);
    if (!walk.get().dogen.upset) {
      typed(walk, 'take the stick');
      assert.ok(walk.get().carrying.includes('short stick'));
    }
  }
});
