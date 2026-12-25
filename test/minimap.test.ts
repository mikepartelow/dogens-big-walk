// Minimap tests: what the map shows (game.getMap) and how it is drawn
// (minimap.ts).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import roomContent from '../content/generated/rooms.json' with { type: 'json' };
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import { loadMap, loadPictures } from '../game.ts';
import { runCommand } from '../commands.ts';
import { MAP_COLUMNS, MAP_REACH, MAP_ROWS, renderMap } from '../minimap.ts';
import { gameAt, leaveHome, newGame, routes, seeds, walk, type Game } from './helpers.ts';

const draw = (game: Game) => renderMap(game.getMap(MAP_REACH));
const here = (game: Game) => game.getMap(MAP_REACH).cells.find(cell => cell.here)!;

// The 6 by 4 square around @, cut out of the drawing: the map centers @,
// so the square's corner is a fixed distance from the middle. Only for rooms
// that aren't part of a picture.
function square(game: Game): string[] {
  const [column, row] = { north: [2, 1], south: [2, 2], west: [2, 1], east: [3, 1], center: [2, 1],
    northwest: [2, 1], northeast: [3, 1], southwest: [2, 2], southeast: [3, 2] }[here(game).marker as string]!;
  const left = Math.floor(MAP_COLUMNS / 2) - column;
  const top = Math.floor(MAP_ROWS / 2) - row;
  return draw(game).slice(top, top + 4).map(line => line.slice(left, left + 6));
}

// A game that has been to every room, standing in the given one.
function seasoned(roomId: string, seed = seeds[0]): Game {
  const game = newGame(seed);
  runCommand(game, 'leash dogen');
  runCommand(game, 'open door');
  const goHome = () => {
    for (let i = 0; i < 40 && game.getScene().id !== 'entryway'; i++) {
      if (game.getScene().carBlocks) {
        runCommand(game, 'cross');
      }
      runCommand(game, 'go home');
    }
    // The door stays open, so there's an animal in the house each time.
    while (game.getScene().dogen.calming) {
      runCommand(game, 'wait');
    }
  };
  for (const route of routes().values()) {
    goHome();
    walk(game, ...route);
  }
  goHome();
  walk(game, ...routes().get(roomId)!);
  return game;
}

// A walk with no car parked in this room.
const clearSeed = (roomId: string) => seeds.find(seed => !here(gameAt(seed, roomId)).car)!;

test('the map is always the same size, with @ in the middle', () => {
  const lines = draw(newGame());
  assert.equal(lines.length, MAP_ROWS);
  assert.ok(lines.every(line => line.length === MAP_COLUMNS));
  assert.equal(lines[Math.floor(MAP_ROWS / 2)][Math.floor(MAP_COLUMNS / 2)], '@');
  assert.equal(renderMap(newGame().getMap(MAP_REACH), 40, 8).length, 8);
});

test('the street is two lines, one for each side, with @ on yours', () => {
  const game = newGame();
  leaveHome(game);
  assert.deepEqual(square(game), ['  ██  ', '══════', '══@═══', '  │  ▄']);
  runCommand(game, 'cross the street');
  assert.deepEqual(square(game), ['  ██  ', '══@═══', '══ ═══', '  │  ▄']);
});

test('stretches not walked yet show only as faint street, with nothing beside it', () => {
  const game = newGame();
  leaveHome(game);
  const middle = draw(game)[Math.floor(MAP_ROWS / 2)];
  assert.match(middle, /┄┄┄┄┄┄══@═══ {6}/, 'unwalked to the west, and the driveway opening to the east');
  assert.match(draw(game)[Math.floor(MAP_ROWS / 2) - 1], /┄┄┄┄┄┄══════┄┄┄┄┄┄/, 'both ways along Figwood are unwalked');
  const map = game.getMap(MAP_REACH);
  assert.ok(map.cells.filter(cell => !cell.seen).every(cell => !Object.keys(cell.lining).length));
});

test('a room is drawn only once you have been there', () => {
  const game = newGame();
  leaveHome(game);
  const seen = (g: Game) => g.getMap(MAP_REACH).cells.filter(cell => cell.seen).map(({ x, y }) => [x, y]);
  assert.deepEqual(seen(game), [[0, 0], [0, 1]], 'the street, and home south of it');
  runCommand(game, 'east');
  runCommand(game, 'west');
  assert.deepEqual(seen(game), [[0, 0], [1, 0], [0, 1]]);
});

test('the map reaches two rooms, and one setting narrows it to the rooms next door', () => {
  const game = seasoned('street');
  const far = game.getMap(2).cells.filter(cell => cell.seen).map(({ x, y }) => Math.abs(x) + Math.abs(y));
  assert.equal(Math.max(...far), 2);
  const near = game.getMap(1).cells.filter(cell => cell.seen).map(({ x, y }) => Math.abs(x) + Math.abs(y));
  assert.equal(Math.max(...near), 1);
});

test('Lotus Lane runs north to south, with houses on both sides and the creek under the bridge', () => {
  const hill = gameAt(clearSeed('lotusHill1'), 'lotusHill1');
  assert.deepEqual(square(hill), ['  ║║  ', '╱╲@║╱╲', '██║║██', '  ║║  ']);
  const bridge = gameAt(seeds[0], 'bridge');
  runCommand(bridge, 'cross');
  assert.deepEqual(square(bridge), ['  ║║  ', '≈≈║@≈≈', '≈≈║║≈≈', '  ║║  ']);
});

test('the four-way stop is one crossroads; its far side is the corner across Lotus Lane', () => {
  const stop = gameAt(seeds[0], 'stop');
  assert.deepEqual(square(stop), ['  ║║  ', '══╬╬⊘ ', '══@╬⊘ ', '┼┼║║  ']);
  const farSide = gameAt(seeds[0], 'stopEast');
  assert.deepEqual(square(farSide), ['  ║║  ', '══╬╬⊘ ', '══╬@⊘ ', '┼┼║║  ']);
});

test('houses have a roof over their walls on both sides of the street', () => {
  const rows = draw(seasoned('figwood007', clearSeed('figwood007'))).map(line => line.slice(13, 19));
  const street = rows.indexOf('══@═══') - 1;
  assert.deepEqual(rows.slice(street - 2, street + 4), ['  ╱╲  ', '  ██  ', '══════', '══@═══', '  ╱╲  ', '  ██  ']);
});

test('home is one picture: @ moves around the same house, driveway and Camry', () => {
  const { rooms } = roomContent.mapPictures.home;
  // The ball lies in the empty parking space until it's taken.
  const { mark, at: [ballColumn, ballRow] } = objectContent.portable['rubber squeaky ball'].mapMark;
  const drawing = roomContent.mapPictures.home.drawing.map((line, i) =>
    i === ballRow ? line.slice(0, ballColumn) + mark + line.slice(ballColumn + 1) : line);
  for (const [roomId, { at: [column, row] }] of Object.entries(rooms)) {
    const lines = draw(gameAt(seeds[0], roomId));
    const left = Math.floor(MAP_COLUMNS / 2) - column;
    const top = Math.floor(MAP_ROWS / 2) - row;
    drawing.forEach((line, i) => {
      const expected = i === row ? `${line.slice(0, column)}@${line.slice(column + 1)}` : line;
      assert.equal(lines[top + i].slice(left, left + line.length), expected, `${roomId} line ${i}`);
    });
  }
  const fromStreet = draw(gameAt(seeds[0], 'street')).join('\n');
  assert.ok(drawing.every(line => fromStreet.includes(line)), 'all of home fits on the map from the street');
});

test('the street line opens at the driveway and the walkway, on Dogen’s side only', () => {
  const [north, south] = [-1, 0].map(row => row + Math.floor(MAP_ROWS / 2));
  // Seen from 003, with the walkway two squares west and the driveway one.
  const lines = draw(seasoned('figwood003', clearSeed('figwood003')));
  const from = Math.floor(MAP_COLUMNS / 2) - 2 - 12;
  assert.equal(lines[north].slice(from, from + 18), '═'.repeat(18));
  assert.equal(lines[south].slice(from, from + 18), '══ ═══      ══@═══');
  const mouth = gameAt(seeds[0], 'drivewayMouth');
  assert.equal(square(mouth)[2], '  @   ', '@ stands in the opening');
});

test('the description says the driveway can be walked into, and it can', () => {
  const game = gameAt(seeds[0], 'drivewayMouth');
  assert.match(game.getScene().description, /driveway opens to the south/);
  runCommand(game, 'south');
  assert.equal(game.getScene().id, 'parkingSpace');
});

test('001 Lotus Lane is drawn whole, with its coop and chickens', () => {
  const { drawing, rooms: { coop: { at: [column, row] } } } = roomContent.mapPictures.coop;
  const lines = draw(gameAt(seeds[0], 'coop'));
  const left = Math.floor(MAP_COLUMNS / 2) - column;
  const top = Math.floor(MAP_ROWS / 2) - row;
  drawing.forEach((line, i) => {
    const expected = i === row ? `${line.slice(0, column)}@${line.slice(column + 1)}` : line;
    assert.equal(lines[top + i].slice(Math.max(0, left), left + line.length), expected.slice(Math.max(0, -left)), `line ${i}`);
  });
});

test('the cul-de-sac is one big circle with a basketball hoop, joined to the trail and Lotus Lane', () => {
  const { drawing, rooms: { culDeSac: { at: [column, row] } } } = roomContent.mapPictures.culDeSac;
  const lines = draw(seasoned('culDeSac', clearSeed('lotusHill3')));
  const left = Math.floor(MAP_COLUMNS / 2) - column;
  const top = Math.floor(MAP_ROWS / 2) - row;
  drawing.forEach((line, i) => {
    const expected = i === row ? `${line.slice(0, column)}@${line.slice(column + 1)}` : line;
    assert.equal(lines[top + i].slice(left, left + line.length), expected, `line ${i}`);
  });
  assert.equal(lines[top + 6].slice(left - 2, left + 1), '──╝', 'the trail’s uphill side');
  assert.equal(lines[top + 7].slice(left - 2, left + 1), '──═', 'the trail’s downhill side');
  assert.equal(lines[top + 9].slice(left + 9, left + 11), '║║', 'Lotus Lane');
});

test('Dogen sitting east of Lotus has his own mark', () => {
  assert.match(square(gameAt(seeds[0], 'stopEast'))[1], /⊘/);
});

test('the trail is thin lines that bend, with the creek on the downhill side', () => {
  const bend = seasoned('trailBend');
  assert.equal(bend.getScene().side, 'downhill');
  assert.deepEqual(square(bend), ['♣♣♣♣♣♣', '♣♣┌──┬', '♣♣│@─┘', '♣♣││≈≈'], 'downhill is the inside of the bend');
  const trail = gameAt(seeds[0], 'uphillTrail');
  runCommand(trail, 'cross');
  assert.equal(trail.getScene().side, 'uphill');
  assert.equal(here(trail).marker, 'west');
});

test('single track is one line, so the trail narrows and widens on the map', () => {
  const ridge = seasoned('ridge');
  assert.deepEqual(square(ridge), ['♣♣♣♣♣♣', '──@───', '≈≈≈≈≈≈', '      ']);
  const steps = seasoned('ridgeSteps');
  runCommand(steps, 'north');
  const middle = Math.floor(MAP_COLUMNS / 2);
  const [uphill, downhill] = [0, 1].map(row => draw(steps)[Math.floor(MAP_ROWS / 2) + row].slice(middle - 8, middle + 4));
  assert.equal(uphill, '──────┬─@──╝');
  assert.equal(downhill.slice(6), '└────═', 'two sides at the steps, up to the cul-de-sac');
  assert.doesNotMatch(downhill.slice(0, 6), /─/, 'one line west of them');
});

test('the way into single track is one faint line before you walk it', () => {
  const bend = gameAt(seeds[0], 'uphillTrail');
  runCommand(bend, 'north');
  assert.equal(bend.getScene().id, 'trailBend');
  runCommand(bend, 'cross');
  const middle = Math.floor(MAP_COLUMNS / 2);
  const rows = draw(bend).map(line => line.slice(middle));
  assert.equal(rows.filter(line => line.includes('┄')).length, 1);
});

test('the plank crosses the creek on one line, with water on both sides of it', () => {
  const plank = gameAt(seeds[0], 'plank');
  assert.deepEqual(square(plank), ['♣♣│≈≈≈', '≈≈@≈≈ ', '≈≈│≈≈ ', '♣♣│   ']);
  runCommand(plank, 'south');
  assert.match(draw(plank).join('\n'), /≈≈│≈≈.*\n.*≈≈│≈≈/, 'the water still shows from the preserve entrance');
});

test('the whole loop lines up: every room is in the same place whichever way you walk to it', () => {
  const rooms = roomContent.rooms as Record<string, { mapAt?: string }>;
  const drawn = Object.keys(rooms).filter(roomId => !rooms[roomId].mapAt && !(roomId in roomContent.mapPictures.home.rooms));
  // Every square of the map, counted from the preserve entrance's corner.
  const wholeMap = (roomId: string) => {
    const cells = seasoned(roomId).getMap(99).cells;
    const left = Math.min(...cells.map(cell => cell.x));
    const top = Math.min(...cells.map(cell => cell.y));
    return cells.map(cell => `${cell.x - left},${cell.y - top}`).sort();
  };
  const expected = wholeMap('street');
  assert.equal(new Set(expected).size, expected.length, 'no two rooms share a square');
  for (const roomId of drawn) {
    assert.deepEqual(wholeMap(roomId), expected, `from ${roomId}`);
  }
});

test('the trail is as long on the map as Figwood Drive, in fewer steps', () => {
  const cells = seasoned('street').getMap(99).cells;
  const top = Math.min(...cells.map(cell => cell.y));
  const width = (row: number) => {
    const xs = cells.filter(cell => cell.y === row).map(cell => cell.x);
    return Math.max(...xs) - Math.min(...xs);
  };
  assert.equal(width(top), width(0));
  const ridge = draw(seasoned('ridge'))[Math.floor(MAP_ROWS / 2)];
  assert.equal(ridge, `${'─'.repeat(15)}@${'─'.repeat(9)}┬${'─'.repeat(4)}`, 'unbroken, widening at the steps');
});

test('every room draws, with @ shown once on either side', () => {
  for (const roomId of routes().keys()) {
    const game = seasoned(roomId);
    assert.equal(draw(game).join('').split('@').length - 1, 1, roomId);
    if (game.getScene().side) {
      runCommand(game, 'cross');
      assert.equal(draw(game).join('').split('@').length - 1, 1, `${roomId} after crossing`);
    }
  }
});

test('the content check knows the map words', () => {
  type Rooms = Record<string, Record<string, unknown>>;
  const rooms = () => structuredClone(roomContent.rooms) as Rooms;
  const noSides = rooms();
  delete noSides.ridgeSteps.mapSides;
  assert.throws(() => loadMap(noSides), /ridgeSteps needs mapSides for its downhill side/);
  const lining = rooms();
  lining.ridge.mapLining = { north: 'shrubbery' };
  assert.throws(() => loadMap(lining), /ridge lines its north side with “shrubbery”/);
  const gap = rooms();
  gap.street.mapGaps = { south: [4, 3] };
  assert.throws(() => loadMap(gap), /street has a map gap to the south that doesn’t fit/);
  gap.street.mapGaps = { east: [0, 1] };
  assert.throws(() => loadMap(gap), /street has a map gap to the east, which is not a side of its road/);
  const obstacle = rooms();
  obstacle.street.mapObstacles = { east: 'dogen' };
  assert.throws(() => loadMap(obstacle), /street draws an obstacle to the east, which is not one of its blocked exits/);
  const span = rooms();
  span.trailBend.mapSpan = { east: 3 };
  assert.throws(() => loadMap(span), /(trailBend and ridgeLog|ridgeLog and trailBend) both set the mapSpan/);
  const picture = { top: 0, drawing: ['│ │'], rooms: { porch: { square: [0, 0], at: [1, 0] } } };
  assert.doesNotThrow(() => loadPictures({ picture }));
  assert.throws(() => loadPictures({ picture: { ...picture, rooms: { attic: { square: [0, 0], at: [1, 0] } } } }), /shows “attic”, which is not a room/);
  assert.throws(() => loadPictures({ picture: { ...picture, rooms: { porch: { square: [0, 0], at: [3, 0] } } } }), /“at” inside the drawing/);
});

test('the trail carries on south of the preserve entrance, but Dogen won’t take it', () => {
  const game = gameAt(seeds[0], 'plank');
  runCommand(game, 'south');
  assert.deepEqual(square(game), ['♣♣│   ', '♣♣@───', '♣♣│♠♠♠', '♣♣⊘   ']);
  const below = draw(game).slice(Math.floor(MAP_ROWS / 2) + 3).map(line => line.trim());
  assert.ok(below.length && below.every(line => line === '┆'), 'the path goes on past Dogen');
  const refusal = roomContent.rooms.preserveEntrance.blocked.south;
  assert.deepEqual(runCommand(game, 'south').replies, [refusal, 'Figwood Open Space Preserve']);
  // The way out from between the plank and a dog coming down the trail.
  runCommand(game, 'east');
  assert.equal(game.getScene().id, 'figwoodWest3');
});

test('a path can only carry on past a blocked exit', () => {
  const rooms = structuredClone(roomContent.rooms) as Record<string, Record<string, unknown>>;
  rooms.preserveEntrance.mapOnward = ['west'];
  assert.throws(() => loadMap(rooms), /preserveEntrance has a path carrying on to the west/);
});

test('the ball is on the map until it’s taken', () => {
  const game = newGame();
  const shown = () => draw(game).join('').includes('o');
  assert.ok(shown(), 'from inside the house');
  leaveHome(game);
  assert.ok(shown(), 'from the street');
  walk(game, 'east', 'south');
  assert.ok(shown(), 'standing beside it');
  runCommand(game, 'take ball');
  assert.ok(!shown(), 'gone once taken');
  walk(game, 'north');
  assert.ok(!shown());
});

// Which ways each line character runs. Every one has to meet something there.
const runs: Record<string, string> = {
  '═': 'ew', '║': 'ns', '╬': 'nsew', '╔': 'es', '╗': 'ws', '╚': 'en', '╝': 'wn', '╦': 'ews', '╠': 'nes',
  '─': 'ew', '│': 'ns', '┌': 'es', '┐': 'ws', '└': 'en', '┘': 'wn', '├': 'nes', '┬': 'ews',
};
const toward: Record<string, [number, number]> = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] };

test('no line on the map breaks off, wherever you walk, before and after you know the way', () => {
  const loop: Parameters<typeof walk>[1][] = [
    ...Array(4).fill('west'), 'north', 'north', 'north', ...Array(5).fill('east'), ...Array(5).fill('south'),
    'south', 'south', 'south', 'north', 'north', 'north', ...Array(6).fill('west'),
  ];
  const back: typeof loop = [...Array(6).fill('east'), ...Array(5).fill('north'), ...Array(5).fill('west'), 'south', 'south', 'south', ...Array(4).fill('east')];
  for (const ways of [[...loop, ...back], [...back, ...loop]]) {
    const game = newGame(seeds[0]);
    leaveHome(game);
    // The driveway's far curb meets a stretch of street that shows only once
    // the player has been to the driveway.
    walk(game, 'east', 'west');
    for (const way of ways) {
      walk(game, way);
      const view = game.getMap(99);
      // The driveway and the walkway open the street line on purpose.
      const lines = renderMap({ cells: view.cells.map(cell => ({ ...cell, gaps: {} })) }, 160, 100);
      lines.forEach((line, row) => [...line].forEach((char, column) => {
        for (const run of runs[char] ?? '') {
          const [dx, dy] = toward[run];
          assert.notEqual(lines[row + dy][column + dx], ' ', `${char} breaks off to the ${run}, seen from ${game.getScene().id}:\n${lines.filter(text => text.trim()).join('\n')}`);
        }
      }));
    }
  }
});

test('foliage, ivy and the creek run on unbroken beside the trail and the street', () => {
  const lines = renderMap(seasoned('street').getMap(99), 160, 100);
  const longest = (mark: string) => Math.max(...lines.map(line => Math.max(0, ...(line.match(new RegExp(`${mark}+`, 'g')) ?? []).map(run => run.length))));
  assert.equal(longest('♠'), 18, 'three stretches of ivy along Figwood Drive');
  assert.ok(longest('≈') >= 40, 'the creek below the ridge');
  assert.ok(longest('♣') >= 40, 'the foliage above it');
  // Beside the trail from the bend down to the preserve entrance, the only
  // break in the foliage is the creek itself, going under the plank.
  const west = lines.filter(line => /[♣≈]{2}[│├┌⊘]/.test(line)).map(line => line.match(/([♣≈]{2})[│├┌⊘]/)![1]);
  assert.match(west.join(''), /^♣+≈{4}♣+$/);
});
