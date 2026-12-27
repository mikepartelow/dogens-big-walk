// The street picture without the drawing: where everyone stands in it, and how
// walking around in it becomes moves in the game. No page or canvas in here, so
// the tests can walk around in it too. web/street-page.ts draws it.
//
// The engine still makes every rule. The picture is divided into zones, one for
// each side of each stretch of road, and one each for the places without sides,
// like the plank and the porch. Walking around inside a zone is only for show.
// Stepping over into the next one is a move, so that's when the world gets its turn, and the
// game waits for the player here as it does in the text version.
import { createGame, type Action, type Direction, type NpcKind } from './game.ts';
import { runCommand } from './commands.ts';
import { seededRandom } from './saved-walk.ts';
import cornerContent from './content/generated/corner.json' with { type: 'json' };
import eggContent from './content/generated/egg.json' with { type: 'json' };
import dogenContent from './content/generated/dogen.json' with { type: 'json' };
import fogContent from './content/generated/fog.json' with { type: 'json' };
import npcContent from './content/generated/npcs.json' with { type: 'json' };
import roomContent from './content/generated/rooms.json' with { type: 'json' };
import streetContent from './content/generated/street.json' with { type: 'json' };

// Everywhere is one long drawing, and the page shows the part of it the player
// is in, one screen at a time. These are its own chunky pixels, and a place in it
// is where feet touch the ground. The first three screens are Figwood Drive, end
// to end. After a blank one, where people leaving the street can walk out of
// sight, come the screens for Lotus Lane, and then the trail: up the hill, and
// two more along the ridge. Home is last: the entryway, the garage and the front
// porch. Doors lead from one of those to another.
export const PICTURE = { width: 320, height: 168 };
export const DRAWING = { width: 4480, height: PICTURE.height };
const STREET_END = 960;
export const LOTUS = { hill: 1280, top: 1600, yard: 1920, coop: 2240 };
export const TRAIL = { hill: 2560, west: 2880, east: 3200 };
export const HOME = { entryway: 3520, garage: 3840, porch: 4160 };
// The box with Dogen's name on it, and the crack in the wall of the garage.
export const BOX = { x: HOME.garage + 232, y: 142, half: 22, deep: 12 };
export const CRACK = { x: HOME.garage + 48, y: 108 };
export const screenAt = (x: number) => Math.floor(x / PICTURE.width);
const STRETCH = 80; // how wide each stretch of the street is
const ROAD = { top: 91, middle: 113, bottom: 136, left: 20, right: 954 };
const FOOT = 164; // as far down the picture as anyone walks
// The ways off the street that are drawn, up the picture to the north or down it
// to the south, and how far they go.
const PATHS = {
  walkway: { left: 353, right: 367, end: FOOT },
  parkingSpace: { left: 445, right: 464, end: FOOT },
  plank: { left: 33, right: 47, end: 68 },
};

// Everywhere else is made of pieces, and a room can be in more than one. `sideOf`
// says which side of the road a spot is on, where there are two, and `rest` is
// where someone who typed their way there ends up. When they were in the room
// already, that's as near as it can be to where they `stood`.
type Spot = { x: number; y: number };
type Piece = {
  room: string; left: number; right: number; top: number; bottom: number;
  sideOf?: (spot: Spot) => string;
  rest: (side?: string, stood?: Spot) => Spot;
};
// Up and down the picture, with a side to the left and one to the right.
function upright(room: string, middle: number, half: number, top: number, bottom: number, [left, right] = ['west', 'east']): Piece {
  const beside = Math.round(half * 0.45);
  return {
    room, left: middle - half, right: middle + half, top, bottom,
    sideOf: ({ x }) => x < middle ? left : right,
    rest: (side, stood) => ({ x: middle + (side === left ? -beside : beside), y: stood?.y ?? Math.round((top + bottom) / 2) }),
  };
}
const lane = (room: string, screen: number, top: number, bottom: number) => upright(room, screen + 160, 44, top, bottom);
// Along the ridge, with the uphill side behind, or too narrow to have sides.
function level(room: string, left: number, right: number, middle: number, half: number): Piece {
  const narrow = half < 10;
  return {
    room, left, right, top: middle - half, bottom: middle + half,
    sideOf: narrow ? undefined : ({ y }) => y < middle ? 'uphill' : 'downhill',
    rest: (side, stood) => ({ x: stood?.x ?? Math.round((left + right) / 2), y: middle + (narrow ? 0 : side === 'uphill' ? -7 : 7) }),
  };
}
const open = (room: string, left: number, right: number, top: number, bottom: number, rest: Spot): Piece =>
  ({ room, left, right, top, bottom, rest: () => rest });

const CROSSING = 720; // a lane here lands on Lotus Lane where it crosses Figwood
const HALFWAY = 111; // two stretches fit on a screen, one above the other
const TOP = 58; // as far up the picture as anyone walks on Lotus Lane
const HILLTOP = 50; // and on the trail
export const RIDGE = 112; // the middle of the trail, along the ridge
const STEPS = 84; // and where it comes in to the cul-de-sac, over the steps
const WIDE = 17; // from the middle of the trail to its edge, with room for two
const NARROW = 6; // and where it's single track
const BEND = { x: TRAIL.west + 56, half: 20, end: TRAIL.west + 150 };
// Around the bend, the outside is the left and then the top.
const bend = (left: number, right: number, top: number, bottom: number): Piece => ({
  room: 'trailBend', left, right, top, bottom,
  sideOf: ({ x, y }) => x < BEND.x || y < RIDGE ? 'uphill' : 'downhill',
  rest: side => side === 'uphill' ? { x: BEND.x + 24, y: RIDGE - 7 } : { x: BEND.x + 24, y: RIDGE + 7 },
});
const PIECES: Piece[] = [
  lane('bridge', CROSSING, 50, ROAD.top),
  lane('lotusHill1', LOTUS.hill, HALFWAY, FOOT + 1),
  lane('lotusHill2', LOTUS.hill, TOP, HALFWAY),
  lane('lotusHill3', LOTUS.top, HALFWAY, FOOT + 1),
  open('culDeSac', LOTUS.top + 84, LOTUS.top + 236, 64, HALFWAY, { x: LOTUS.top + 160, y: 87 }),
  lane('cornerYard', LOTUS.yard, TOP, HALFWAY),
  lane('cornerYard', CROSSING, ROAD.bottom, FOOT + 1),
  lane('cornerYardEnd', LOTUS.yard, HALFWAY, FOOT + 1),
  open('coop', LOTUS.coop + 24, LOTUS.coop + 296, 108, FOOT + 1, { x: LOTUS.coop + 160, y: 126 }),
  open('coop', LOTUS.coop + 116, LOTUS.coop + 204, 60, 108, { x: LOTUS.coop + 160, y: 126 }),
  upright('uphillTrail', TRAIL.hill + 160, 22, HILLTOP, FOOT + 1, ['uphill', 'downhill']),
  bend(BEND.x - BEND.half, BEND.x + BEND.half, RIDGE - WIDE, FOOT + 1),
  bend(BEND.x - BEND.half, BEND.end, RIDGE - WIDE, RIDGE + WIDE),
  level('ridgeLog', BEND.end, TRAIL.east - 1, RIDGE, NARROW),
  level('ridgeClearing', TRAIL.east, TRAIL.east + 110, RIDGE, NARROW),
  level('ridge', TRAIL.east + 110, TRAIL.east + 240, RIDGE, NARROW),
  level('ridgeSteps', LOTUS.top + 1, LOTUS.top + 84, STEPS, 13),
  level('ridgeSteps', TRAIL.east + 240, TRAIL.east + 319, RIDGE, WIDE),
  open('entryway', HOME.entryway + 62, HOME.entryway + 290, 102, FOOT + 1, { x: HOME.entryway + 160, y: 124 }),
  open('garage', HOME.garage + 30, HOME.garage + 290, 104, FOOT + 1, { x: HOME.garage + 160, y: 130 }),
  open('porch', HOME.porch + 40, HOME.porch + 280, 124, FOOT + 1, { x: HOME.porch + 160, y: 140 }),
  open('porch', HOME.porch + 144, HOME.porch + 176, 106, 124, { x: HOME.porch + 160, y: 140 }),
];
const pieceAt = ({ x, y }: Spot) => PIECES.find(({ left, right, top, bottom }) => x >= left && x <= right && y >= top && y < bottom);

// The ways from one screen to another: the middle of the doorway and how far it
// reaches to each side, and where that comes out on the other screen.
type Door = { way: Direction; from: Spot; half: number; to: Spot; within: number };
const door = (way: Direction, x: number, y: number, half: number, toX: number, toY: number, within = half): Door =>
  ({ way, from: { x, y }, half, to: { x: toX, y: toY }, within });
const DOORS: Door[] = [
  door('north', CROSSING + 160, 50, 44, LOTUS.hill + 160, FOOT - 2),
  door('south', LOTUS.hill + 160, FOOT, 44, CROSSING + 160, 52),
  door('north', LOTUS.hill + 160, TOP, 44, LOTUS.top + 160, FOOT - 2),
  door('south', LOTUS.top + 160, FOOT, 44, LOTUS.hill + 160, TOP + 2),
  door('south', CROSSING + 160, FOOT, 44, LOTUS.yard + 160, TOP + 2),
  door('north', LOTUS.yard + 160, TOP, 44, CROSSING + 160, FOOT - 2),
  door('south', LOTUS.yard + 160, FOOT, 44, LOTUS.coop + 160, 62),
  door('north', LOTUS.coop + 160, 60, 44, LOTUS.yard + 160, FOOT - 2),
  door('north', 40, PATHS.plank.end, 8, TRAIL.hill + 160, FOOT - 2),
  door('south', TRAIL.hill + 160, FOOT, 22, 40, PATHS.plank.end + 2, 7),
  door('north', TRAIL.hill + 160, HILLTOP, 22, BEND.x, FOOT - 2, BEND.half),
  door('south', BEND.x, FOOT, BEND.half, TRAIL.hill + 160, HILLTOP + 2),
  door('east', TRAIL.east + 317, RIDGE, WIDE, LOTUS.top + 4, STEPS, 12),
  door('west', LOTUS.top + 3, STEPS, 13, TRAIL.east + 316, RIDGE),
  door('south', 360, FOOT, 8, HOME.porch + 160, 108, 14),
  door('north', HOME.porch + 160, 106, 17, 360, FOOT - 2, 6),
  door('south', HOME.porch + 160, FOOT, 13, HOME.entryway + 160, 104, 12),
  door('north', HOME.entryway + 160, 102, 13, HOME.porch + 160, FOOT - 2, 12),
  door('east', HOME.entryway + 290, 132, 16, HOME.garage + 33, 132, 16),
  door('west', HOME.garage + 30, 132, 18, HOME.entryway + 287, 132, 16),
  door('north', HOME.garage + 160, 104, 88, 454, FOOT - 2, 9),
  door('south', 454, FOOT, 12, HOME.garage + 160, 106),
];

const steps: Record<Direction, Spot> = {
  north: { x: 0, y: -1 }, south: { x: 0, y: 1 }, east: { x: 1, y: 0 }, west: { x: -1, y: 0 },
};
const STRIDE = { x: 3, y: 2 };

// Where one step leads, whether or not anyone can stand there, and whether it's
// through a door.
function stride(from: Spot, way: Direction): Spot & { jump?: boolean } {
  const next = { x: from.x + steps[way].x * STRIDE.x, y: from.y + steps[way].y * STRIDE.y };
  for (const { way: out, from: edge, half, to, within } of DOORS) {
    const past = (next.x - edge.x) * steps[way].x + (next.y - edge.y) * steps[way].y;
    const across = steps[way].x ? next.y - edge.y : next.x - edge.x;
    if (out === way && past > 0 && past <= 4 && Math.abs(across) <= half) {
      const off = Math.max(-within, Math.min(within, across));
      return steps[way].x ? { x: to.x, y: to.y + off, jump: true } : { x: to.x + off, y: to.y, jump: true };
    }
  }
  return next;
}

// Where the drawing shows a way on that nobody takes: the trail, at the end of
// the street.
const ONWARD = { left: 26, right: 54 };
type PathId = keyof typeof PATHS;
const isPath = (room: string): room is PathId => room in PATHS;

export type Zone = { room: string; side?: string };
const sameZone = (a?: Zone, b?: Zone) => a?.room === b?.room && a?.side === b?.side;

// The street from west to east, from the preserve to the far side of the stop.
const streetRooms = npcContent.routes.street.rooms;
const PRESERVE = streetRooms[0]; // no sides to it
export const centerOf = (room: string) => STRETCH / 2 + STRETCH * streetRooms.indexOf(room);

// Which part of the neighborhood this spot is in. Undefined where nobody can
// walk: lawns, the Camry and the ends of the drawing.
export function zoneAt({ x, y }: Spot): Zone | undefined {
  if (y >= ROAD.top && y < ROAD.bottom && x < STREET_END) {
    if (x < ROAD.left || x > ROAD.right) {
      return undefined;
    }
    const room = streetRooms[Math.floor(x / STRETCH)];
    return room === PRESERVE ? { room } : { room, side: y < ROAD.middle ? 'north' : 'south' };
  }
  const path = (Object.keys(PATHS) as PathId[]).find(id => {
    const { left, right, end } = PATHS[id];
    return x >= left && x <= right && (end > ROAD.bottom ? y >= ROAD.bottom && y <= end : y < ROAD.top && y >= end);
  });
  if (path) {
    return { room: path };
  }
  if (Math.abs(x - BOX.x) <= BOX.half && y <= BOX.y && y > BOX.y - BOX.deep) {
    return undefined; // Dogen's box
  }
  const piece = pieceAt({ x, y });
  return piece && (piece.sideOf ? { room: piece.room, side: piece.sideOf({ x, y }) } : { room: piece.room });
}

// What there is for Dogen to sniff (`stops` in dogen.yaml), and where: each thing's
// foot in the drawing, by the room and the side of the road. One that can be reached
// from more than one place is here more than once, and he goes to the nearest. The
// last number is for a thing he only goes to from one side: 1 to face east, -1 west.
type Sniffable = { room: string; side: string; thing: string; x: number; y: number; faces?: number };
const sniffAt = (room: string, side: string, ...spots: [string, number, number, number?][]): Sniffable[] =>
  spots.map(([thing, x, y, faces]) => ({ room, side, thing, x, y, faces }));
export const SNIFFABLE: Sniffable[] = [
  ...sniffAt('street', 'south', ['a bush', 384, 144]),
  ...sniffAt('street', 'north', ['the stone wall', 345, 90], ['the stone wall', 366, 90]),
  ...sniffAt('drivewayMouth', 'south', ['a rock', 482, 143, 1]),
  ...sniffAt('drivewayMouth', 'north', ['a bush', 440, 88]),
  ...sniffAt('figwood003', 'south', ['the library post', 524, 158], ['a bush', 550, 144]),
  ...sniffAt('figwood003', 'north', ['a bush', 503, 88], ['a rock', 552, 87]),
  ...sniffAt('figwood005', 'south', ['a bush', 634, 145], ['a rock', 566, 143]),
  ...sniffAt('figwood005', 'north', ['a bush', 616, 88]),
  ...sniffAt('figwood007', 'south', ['a rock', 703, 142], ['a bush', 652, 145]),
  ...sniffAt('figwood007', 'north', ['the hedge', 656, 90], ['the hedge', 700, 90]),
  ...sniffAt('figwood009', 'south', ['the fence', 760, 138], ['the fence', 790, 138]),
  ...sniffAt('figwood009', 'north', ['a bush', 744, 88], ['a rock', 786, 87]),
  ...sniffAt('figwoodWest1', 'south', ['a bush', 262, 144], ['a rock', 298, 142]),
  ...sniffAt('figwoodWest1', 'north', ['a bush', 304, 88]),
  ...sniffAt('figwoodWest2', 'south', ['a bush', 184, 144], ['a rock', 220, 142]),
  ...sniffAt('figwoodWest2', 'north', ['a rock', 192, 87]),
  ...sniffAt('figwoodWest3', 'south', ['a bush', 102, 144], ['a rock', 138, 142]),
  ...sniffAt('figwoodWest3', 'north', ['a bush', 142, 88]),
  ...sniffAt('stop', 'south', ['the stop sign', 823, 139, -1]),
  ...sniffAt('stop', 'north', ['the stop sign', 823, 91, -1]),
  ...sniffAt('stopEast', 'south', ['the stop sign', 937, 139, 1]),
  ...sniffAt('stopEast', 'north', ['the stop sign', 937, 91, 1]),
  ...sniffAt('cornerYard', 'west', ['the fence', LOTUS.yard + 103, 88, -1], ['the fence', CROSSING + 106, 152, -1]),
  ...sniffAt('cornerYard', 'east', ['a bush', LOTUS.yard + 217, 97, 1], ['a rock', LOTUS.yard + 216, 80, 1], ['a bush', 938, 162, 1], ['a rock', 936, 150, 1]),
  ...sniffAt('cornerYardEnd', 'west', ['the fence', LOTUS.yard + 103, 136, -1]),
  ...sniffAt('cornerYardEnd', 'east', ['a bush', LOTUS.yard + 217, 146, 1]),
  ...sniffAt('lotusHill1', 'west', ['the fence', LOTUS.hill + 104, 163, -1]),
  ...sniffAt('lotusHill1', 'east', ['a bush', LOTUS.hill + 217, 143, 1], ['a rock', LOTUS.hill + 216, 163, 1]),
  ...sniffAt('lotusHill2', 'west', ['a rock', LOTUS.hill + 105, 78, -1]),
  ...sniffAt('lotusHill2', 'east', ['a bush', LOTUS.hill + 217, 86, 1]),
  ...sniffAt('lotusHill3', 'west', ['a bush', LOTUS.top + 103, 142, -1]),
  ...sniffAt('lotusHill3', 'east', ['the gate post', LOTUS.top + 214, 163, 1]),
  ...sniffAt('culDeSac', 'any', ['the basketball pole', LOTUS.top + 161, 60], ['a bush', LOTUS.top + 244, 103, 1]),
  ...sniffAt('ridgeSteps', 'any', ['the bottom step', LOTUS.top + 18, 95, 1], ['the bottom step', TRAIL.east + 309, 122, 1], ['a bush', LOTUS.top + 4, 105, -1], ['a bush', TRAIL.east + 280, 92]),
  ...sniffAt('ridge', 'any', ['a bush', TRAIL.east + 146, 102], ['a rock', TRAIL.east + 214, 101]),
  ...sniffAt('ridgeClearing', 'any', ['a rock', TRAIL.east + 34, 101], ['a bush', TRAIL.east + 82, 102]),
  ...sniffAt('ridgeLog', 'any', ['the fallen log', TRAIL.west + 206, 126, 1], ['the fallen log', TRAIL.west + 263, 126, -1]),
  ...sniffAt('trailBend', 'any', ['a rock', TRAIL.west + 116, 91], ['a rock', TRAIL.west + 84, 151, -1], ['a bush', TRAIL.west + 84, 92], ['a bush', TRAIL.west + 112, 138]),
  ...sniffAt('uphillTrail', 'any', ['a bush', TRAIL.hill + 196, 90, 1], ['a bush', TRAIL.hill + 126, 146, -1], ['a rock', TRAIL.hill + 128, 88, -1], ['a rock', TRAIL.hill + 194, 142, 1]),
  ...sniffAt('plank', 'any', ['a rock', 54, 90, 1]),
  ...sniffAt('preserveEntrance', 'any', ['a bush', 20, 122, -1], ['a rock', 66, 112, 1]),
];

const laneOf = (side?: string) => side === 'north' ? 102 : 126;

export type Walker = Spot & { facing: Direction; walking: boolean };
export type Other = Walker & { kind: NpcKind; to: Spot; going: boolean };

// How far everyone gets in one tick of the clock. There are TICKS in a second.
export const TICKS = 20;
const OTHERS_STRIDE = 5;
// Dogen walks ahead of the player (Mike, 2026-12-26). Going up or down the
// picture he's to one side as well, so neither hides the other.
const AHEAD = { x: 19, y: 12, beside: 13 };
const ON_A_PATH = 7; // how far to one side, where there's less room
const HURRY = { x: 6, y: 4 }; // how fast he gets back in front
const UPSET_AT = 48; // how near someone gets who's too close
const SITS_AFTER = 3 * TICKS; // how long he stands around before he sits down
const WAITED = 'You wait a moment.';

// Who yells out of a house, how it starts, and whether the player is on their
// side of the road there.
const yellers = [
  { starts: [cornerContent.yelling.split('{')[0]], near: ({ room, side }: Zone) => (cornerContent.fence as Record<string, string>)[room] === side },
  { starts: Object.values(eggContent.mutter).map(text => text.split('{')[0]), near: ({ side }: Zone) => side === 'north' },
];

// The fog. The player stands in the middle of it, and Dogen is out ahead, the way
// the next place really is.
const IN_FOG = { x: 480, y: 118 };
const POUNCE = 24; // how long a lizard, a snake or the salamander takes to get away
const LEASH = 38; // as far as the player gets from Dogen while he's busy
const NEARBY = 28; // and how near they go to him
const STROLL = 30; // how long it takes to follow him to the next place
const { loop } = fogContent;
const exitsOf = (room: string) => Object.entries((roomContent.rooms as Record<string, { exits: Record<string, string> }>)[room].exits);
const leadsOn = (room: string) => exitsOf(room).find(([, to]) => to === loop[loop.indexOf(room) + 1])![0] as Direction;

// Once he's tired he pulls toward home after every move. That goes on the line at
// the bottom, and not in a window each time.
const isPull = (text: string) => dogenContent.homeward.pulls.some(line => line.split('{way}').every(part => text.includes(part)));

// What Dogen is doing while he's stopped goes there too, since the picture shows
// it. Only what surprises them gets a window: how a lunge or the dance begins, and
// whatever comes of marking the wrong hedge.
const { stops } = dogenContent;
const quietly = [
  stops.ready, stops.sniff.start, stops.sniff.fresh, ...stops.sniff.more, stops.sniff.mark, stops.sniff.again,
  ...stops.lizard.more, ...stops.snake.more, ...stops.salamander.more, ...stops.stick.more, stops.stick.done,
  ...[stops.sniff.wont, stops.sniff.wontMark, stops.lizard.wont, stops.snake.wont, stops.salamander.wont, stops.stick.wont].map(wont => `${stops.pushing} ${wont}`),
].map(line => new RegExp(`^${line.replace(/[.?]/g, '\\$&').replace(/\{(?:a|the)\}/gi, '[^.]+')}$`));
export const isQuiet = (text: string) => quietly.some(line => line.test(text));

const toward = (from: number, to: number, most: number) => from + Math.max(-most, Math.min(most, to - from));

export function createStreetWalk(seed: number, version?: () => string, { stops: withStops = true } = {}) {
  const game = createGame(seededRandom(seed), streetContent.start as Parameters<typeof createGame>[1], { poops: [], cars: false, stops: withStops, salamander: true });

  const zone = (): Zone => {
    const { id, side } = game.getScene();
    return { room: id, side };
  };
  const player: Walker = { x: HOME.entryway + 190, y: 132, facing: 'west', walking: false };
  const dogen: Walker = { x: HOME.entryway + 152, y: 130, facing: 'east', walking: false };
  let still = 0; // for how many ticks Dogen hasn't moved
  let others: Other[] = [];
  let route: (Spot & { jump?: boolean })[] = []; // where the player is walking to by themselves, after typing it
  const messages: string[] = []; // what the player has yet to read
  let murmur = ''; // a line not worth stopping for
  let over = false;
  // How thick the fog is on everything, and on the two of them, out of 16. It
  // closes in on them before it changes where they are. `drift` is how far
  // they've come through it.
  const fog = { level: 0, cover: 0, drift: { x: 0, y: 0 } };
  let changing: 'comes' | 'lifts' | undefined;
  let pounce = 0; // how much longer until whatever Dogen went for is gone
  // Where Dogen is while he's stopped, unless he's dancing, and what he's after.
  type Stopped = { at?: Spot & { facing?: Direction }; critter?: { kind: string; from: Spot; to: Spot } };
  let stopped: Stopped | undefined;
  let dance = 0; // how far around the player he has got
  let droppedAt: Spot = { x: 0, y: 0 }; // where he left the stick
  let stroll = 0; // for how many more ticks they're walking through it
  let ahead: Direction = 'east'; // which way Dogen is in it
  const inFog = () => Boolean(game.getScene().fog);

  const calming = () => game.getScene().dogen.calming > 0;
  const arrived = ({ x, y, to }: Other) => x === to.x && y === to.y;
  // Dogen has gone off into the house, which is how a walk ends or never begins.
  const indoors = () => ['home', 'refused'].includes(game.getScene().ended ?? '');
  const UPSTAIRS = { x: HOME.entryway - 14, y: 126 };
  // He's on his way to somewhere of his own.
  const setsOff = () => {
    const place = inFog() || dancing() ? undefined : elsewhere();
    return Boolean(place && (place.x !== dogen.x || place.y !== dogen.y));
  };
  const dancing = () => game.getScene().dogen.stop?.kind === 'stick';
  const busy = () => route.length > 0 || stroll > 0 || pounce > 0 || Boolean(game.getScene().dogen.stop && !stopped) || setsOff() || Boolean(changing) || !others.every(other => other.going || arrived(other));

  // Out of the drawing by the nearer end: down the trail, or on along the street.
  const outside = ({ x }: Spot): Spot => x < STREET_END / 2
    ? { x: centerOf(PRESERVE), y: PICTURE.height + 40 } : { x: STREET_END + STRETCH, y: laneOf('south') };

  let begun = false;
  // Sends everyone else to where the engine says they are now.
  function placeOthers() {
    const here = game.getOthers();
    const at = zone();
    // They walk around the player, not over them.
    const lane = (side?: string) => side === at.side && at.side && Math.abs(player.y - laneOf(side)) < 7
      ? laneOf(side) + (player.y > laneOf(side) ? -9 : 7) : laneOf(side);
    others = others.map(other => {
      const now = here.find(({ kind }) => kind === other.kind);
      if (!now) {
        // Gone from the neighborhood, so they walk on out of the drawing.
        return { ...other, to: other.going ? other.to : outside(other), going: true };
      }
      const to = { x: centerOf(now.room), y: lane(now.side) };
      if (calming() && sameZone(now, at)) {
        to.x = player.x + (other.x > player.x ? UPSET_AT : -UPSET_AT);
      }
      // One who was moved while the player couldn't see is just there now.
      const moved = Math.abs(to.x - other.x) > STRETCH * 1.5;
      return { ...other, ...(moved ? to : {}), to, going: false };
    });
    for (const { kind, room, side, heading } of here) {
      if (!others.some(other => other.kind === kind) && streetRooms.includes(room)) {
        const to = { x: centerOf(room), y: lane(side) };
        const atTheEnd = begun && [PRESERVE, streetRooms.at(-1)].includes(room);
        others.push({ kind, ...(atTheEnd ? outside(to) : to), to, facing: heading, walking: false, going: false });
      }
    }
    begun = true;
  }
  placeOthers();

  // Walks the player to wherever the engine has them, when that isn't where
  // they stand.
  function catchUp() {
    const from = zoneAt(player);
    const to = zone();
    if (!over && !inFog() && !changing && !sameZone(from, to)) {
      route = wayTo(to, from);
    }
  }

  // Where someone walking to this zone ends up.
  function restIn({ room, side }: Zone, from?: Zone): Spot {
    const stood = from?.room === room ? player : undefined;
    if (isPath(room)) {
      const { left, right, end } = PATHS[room];
      return { x: (left + right) / 2, y: end < ROAD.top ? ROAD.top - 14 : ROAD.bottom + 16 };
    }
    const pieces = PIECES.filter(piece => piece.room === room);
    const piece = (stood && pieces.find(({ left }) => screenAt(left) === screenAt(player.x))) ?? pieces[0];
    return piece ? piece.rest(side, stood) : { x: stood ? player.x : centerOf(room), y: laneOf(side) };
  }

  // The shortest way there over ground people walk on, a leg at a time: every
  // place they could step to, and then every place from there, until it's found.
  function wayTo(to: Zone, from?: Zone, goal = restIn(to, from)): typeof route {
    type Stop = Spot & { jump?: boolean; way?: Direction; before?: Stop };
    const stops: Stop[] = [{ x: player.x, y: player.y }];
    const been = new Set<string>();
    for (const stop of stops) {
      if (Math.abs(stop.x - goal.x) < STRIDE.x && Math.abs(stop.y - goal.y) < STRIDE.y) {
        const legs: typeof route = [goal];
        for (let at: Stop | undefined = stop; at?.before; at = at.before) {
          // Only where they turn, and both ends of a door.
          if (at.jump || at.way !== at.before.way || at.before.jump) {
            legs.unshift(...(at.jump ? [{ x: at.before.x, y: at.before.y }, { x: at.x, y: at.y, jump: true }] : [{ x: at.before.x, y: at.before.y }]));
          }
        }
        return legs;
      }
      for (const way of ['north', 'south', 'east', 'west'] as const) {
        const next = stride(stop, way);
        const room = zoneAt(next)?.room;
        const key = `${next.x},${next.y}`;
        if ((room === to.room || room === from?.room) && room && !been.has(key)) {
          been.add(key);
          stops.push({ ...next, way, before: stop });
        }
      }
    }
    return [{ ...goal, jump: true }];
  }

  // Yelling from a house is a surprise once. After that it doesn't stop a player
  // who's across the street from it (Mike, 2026-12-27).
  const heard = new Set<object>();
  function worthReading(text: string): boolean {
    const yeller = yellers.find(({ starts }) => starts.some(start => text.startsWith(start)));
    if (!yeller) {
      return true;
    }
    const surprise = !heard.has(yeller);
    heard.add(yeller);
    return surprise || yeller.near(zone());
  }

  // Turns to another screen, with Dogen still out in front.
  function turnTo(spot: Spot) {
    Object.assign(player, { x: spot.x, y: spot.y });
    if (onLeash()) {
      Object.assign(dogen, inFront());
      spotFrom(dogen);
    }
  }

  // Dogen has stopped or got going again, in the turn that just went by.
  function stopsOrGoes(before?: string) {
    const { stop } = game.getScene().dogen;
    if (!stop) {
      if (before === 'stick') {
        droppedAt = { x: dogen.x, y: dogen.y + 1 };
      }
      stopped = undefined;
      pounce = 0;
    } else if (!before) {
      stopped = undefined;
      pounce = ['lizard', 'snake', 'salamander'].includes(stop.kind) ? POUNCE : 0;
    }
  }

  // Finds the place for what he has stopped for, once it's clear where the player
  // is headed, and takes them there with him if it's too far for the leash.
  function findPlace({ kind, sniffs }: { kind: string; sniffs?: string }) {
    const here = zone();
    const base = route.at(-1) ?? player;
    const far = (one: Spot, other: Spot) => Math.hypot(one.x - other.x, one.y - other.y);
    const nearest = <S extends Spot>(spots: S[], to: Spot) => spots.reduce<S | undefined>((best, spot) => !best || far(spot, to) < far(best, to) ? spot : best, undefined);
    const sniffable = (thing: string) => {
      const all = SNIFFABLE.filter(spot => spot.room === here.room && spot.thing === thing && ['any', here.side].includes(spot.side));
      const onScreen = all.filter(({ x }) => screenAt(x) === screenAt(base.x));
      return nearest(onScreen.length ? onScreen : all, base)!;
    };
    // Beside something, with his nose to it, on whichever side is in the picture.
    const upTo = ({ x, y, faces = base.x <= x ? 1 : -1 }: Sniffable) => {
      const shows = screenAt(x - faces * 22) === screenAt(x);
      const way = shows ? faces : -faces;
      return { x: x - way * 13, y: y + 1, facing: way > 0 ? 'east' : 'west' } as const;
    };
    let goal: Spot | undefined = base;
    if (kind === 'stick') {
      // With room to dance all the way around.
      const left = screenAt(base.x) * PICTURE.width;
      const inside = { x: Math.max(left + 30, Math.min(left + PICTURE.width - 30, base.x)), y: base.y };
      goal = sameZone(zoneAt(inside), here) ? inside : base;
      stopped = {};
    } else {
      if (kind === 'sniff') {
        stopped = { at: upTo(sniffable(sniffs!)) };
      } else if (kind === 'salamander') {
        stopped = { at: CRACK, critter: { kind, from: { x: CRACK.x + 34, y: CRACK.y + 8 }, to: { x: CRACK.x, y: CRACK.y - 6 } } };
      } else if (kind === 'lizard' && here.room === 'street') {
        // The one in the sun, on top of the wall.
        const at = upTo(sniffable('the stone wall'));
        const run = at.facing === 'east' ? 1 : -1;
        stopped = { at, critter: { kind, from: { x: at.x + run * 12, y: 77 }, to: { x: at.x + run * 44, y: 77 } } };
      } else {
        stopped = lungesAhead(kind, base, here);
      }
      // Near enough, and not standing in front of him.
      const at = stopped.at!;
      const inView = ({ x, y }: Spot) => far({ x, y }, at) <= NEARBY && (Math.abs(x - at.x) >= 17 || y <= at.y - 12);
      const spots: Spot[] = [];
      for (let x = at.x - NEARBY; x <= at.x + NEARBY; x++) {
        for (let y = at.y - NEARBY; y <= at.y + NEARBY; y++) {
          if (inView({ x, y }) && sameZone(zoneAt({ x, y }), here)) {
            spots.push({ x, y });
          }
        }
      }
      // Behind him is best, out of the way of what he's looking at.
      const behind = spots.filter(({ x }) => at.facing === 'west' ? x >= at.x : x <= at.x);
      goal = inView(base) ? base : nearest(behind.length ? behind : spots, base);
    }
    if (goal && goal !== base) {
      route = wayTo(here, zoneAt(player), goal);
    }
  }

  // Something darts out in front of the player and off the nearer edge of the road,
  // and Dogen goes after it as far as he can.
  function lungesAhead(kind: string, base: Spot, here: Zone): Stopped {
    const ways = [...(route.length ? [] : [player.facing]), 'west', 'east', 'north', 'south'] as Direction[];
    const ahead = ways.map(way => ({ way, x: base.x + steps[way].x * 24, y: base.y + steps[way].y * 14 }))
      .find(spot => sameZone(zoneAt(spot), here) && screenAt(spot.x - 12) === screenAt(spot.x + 12)) ?? { way: ways[0], ...base };
    const toEdge = (way: Direction) => {
      let far = 0;
      while (far < 60 && zoneAt({ x: ahead.x + steps[way].x * far, y: ahead.y + steps[way].y * far })) {
        far += 2;
      }
      return far;
    };
    const off = (['north', 'south', 'west', 'east'] as const).reduce((best, way) => toEdge(way) < toEdge(best) ? way : best);
    const facing = steps[off].x ? off : steps[ahead.way].x ? ahead.way : base.x < ahead.x ? 'east' : 'west';
    const front = facing === 'east' ? 14 : -14;
    const from = { x: ahead.x + front, y: ahead.y - steps[off].y * 6 };
    return { at: { x: ahead.x, y: ahead.y, facing }, critter: { kind, from, to: { x: from.x + steps[off].x * 40, y: from.y + steps[off].y * 34 } } };
  }

  // Sets off whatever the fog did in the last turn: coming in, lifting, or
  // letting them through to the next place.
  function throughFog(before: Zone, wasInFog: boolean) {
    if (inFog() !== wasInFog) {
      changing = wasInFog ? 'lifts' : 'comes';
      route = [];
    } else if (wasInFog && zone().room !== before.room) {
      stroll = STROLL;
    }
  }

  // The fog a tick later. It comes in slowly, closes over the two of them, and
  // opens again with them in the middle of it. Lifting, it's all at once.
  function rollFog() {
    const full = 16;
    if (changing === 'comes' ? !inTheMiddle() : changing && !atHome()) {
      if (fog.level < full) {
        fog.level += 0.5;
      } else if (fog.cover < full) {
        fog.cover++;
      } else {
        const comes = changing === 'comes';
        turnTo(comes ? IN_FOG : { x: centerOf('street'), y: laneOf(zone().side) });
        if (comes) {
          others = []; // nobody else is in it
          ahead = leadsOn(zone().room);
          Object.assign(dogen, outAhead());
        }
      }
      return;
    }
    fog.cover = Math.max(0, fog.cover - 1);
    if (changing === 'lifts') {
      fog.level = Math.max(0, fog.level - 1);
    }
    if (!fog.cover) {
      changing = undefined;
    }
  }
  const inTheMiddle = () => player.x === IN_FOG.x && player.y === IN_FOG.y;
  const atHome = () => sameZone(zoneAt(player), zone());

  // Where Dogen is in the fog, and following him a little farther.
  const outAhead = (): Spot => steps[ahead].x ? { x: player.x + steps[ahead].x * AHEAD.x, y: player.y + 2 }
    : { x: player.x + AHEAD.beside, y: player.y + steps[ahead].y * AHEAD.y };
  function strollOn() {
    if (stroll) {
      stroll--;
      fog.drift.x += steps[ahead].x * STRIDE.x;
      fog.drift.y += steps[ahead].y * STRIDE.y;
      player.facing = ahead;
      if (!stroll) {
        ahead = leadsOn(zone().room);
      }
    }
    player.walking = stroll > 0;
    const to = outAhead();
    const [x, y] = [toward(dogen.x, to.x, HURRY.x), toward(dogen.y, to.y, HURRY.y)];
    dogen.walking = player.walking || x !== dogen.x || y !== dogen.y;
    dogen.facing = ahead;
    still = dogen.walking ? 0 : still;
    Object.assign(dogen, { x, y });
  }

  function tell(texts: string[]) {
    const said = texts.map(text => text.trim()).filter(Boolean)
      .map(text => text.startsWith(`${WAITED} `) ? text.slice(WAITED.length + 1) : text);
    const aside = (text: string) => isPull(text) || isQuiet(text) || (said.length === 1 && text === WAITED);
    murmur = said.find(aside) ?? murmur;
    messages.push(...said.filter(text => !aside(text)));
  }

  // Does something in the game, and shows what came of it. The picture already
  // shows moving, so the player reads only what else happened.
  function act(action: Action) {
    murmur = '';
    const before = zone();
    const wasCalming = calming();
    const wasInFog = inFog();
    const { stop } = game.getScene().dogen;
    const result = game.act(action);
    over = Boolean(game.getScene().ended);
    if (result.kind === 'message') {
      tell([result.text]);
    } else {
      const crossed = zone().room === before.room && !wasCalming && !wasInFog;
      tell((result.notes ?? []).slice(crossed ? 1 : 0).filter(worthReading));
    }
    throughFog(before, wasInFog);
    stopsOrGoes(stop?.kind);
    placeOthers();
  }

  function type(line: string) {
    murmur = '';
    const before = zone();
    const wasInFog = inFog();
    const { stop } = game.getScene().dogen;
    const comings = game.getScene().npcs.map(npc => npc.goneLine);
    const turn = runCommand(game, line, version);
    const now = zone();
    // Everyone in the picture can be seen coming and going.
    const inSight = [...game.getScene().npcs.map(npc => npc.line), ...comings];
    const moved = !sameZone(before, now);
    tell(turn.output.flatMap(block => block.kind === 'text'
      ? inSight.includes(block.text) || (moved && (/^You cross [^.]+\.$/.test(block.text) || !worthReading(block.text))) ? [] : [block.text]
      : moved ? [] : [block.paragraphs.join('\n\n')]));
    if (turn.about && !turn.over) {
      tell([turn.about.join('\n\n')]);
    }
    if (turn.quit) {
      tell(['The walk is over.']);
    }
    over = turn.over || turn.quit;
    throughFog(before, wasInFog);
    stopsOrGoes(stop?.kind);
    placeOthers();
    catchUp();
  }

  // One step of the player's own, with a move in the game when it leads into
  // another zone. False when they can't go that way.
  function step(way: Direction): boolean {
    let next = stride(player, way);
    if (!zoneAt(next) && steps[way].x && player.x > TRAIL.west) {
      // Where the trail narrows, its edge leads them in to the middle.
      next = { x: player.x, y: toward(player.y, RIDGE, STRIDE.y) };
    }
    const to = zoneAt(next);
    player.facing = way;
    if (!to) {
      // Where it looks as if there's a way on, the game says why there isn't.
      const onward = (next.x > ROAD.right && next.x < STREET_END)
        || (way === 'south' && next.x >= ONWARD.left && next.x <= ONWARD.right);
      if (onward) {
        act({ type: 'move', exit: way });
        catchUp();
      }
      return false;
    }
    const from = zone();
    const { at } = stopped ?? {};
    const apart = (spot: Spot) => at ? Math.hypot(spot.x - at.x, spot.y - at.y) : 0;
    if (sameZone(from, to) && apart(next) > LEASH && apart(next) > apart(player)) {
      // As far as the leash goes, until he's done.
      murmur = `${stops.pushing} ${game.getScene().dogen.stop!.wont}`;
      return false;
    }
    if (!sameZone(from, to)) {
      // The door between the entryway and the garage goes by name.
      const named = exitsOf(from.room).find(([exit, room]) => room === to.room && !(exit in steps))?.[0] as 'garage' | undefined;
      act(from.room === to.room ? { type: 'cross' } : { type: 'move', exit: named ?? way });
      // Coming off the trail onto the far side of the street.
      if (zone().room === to.room && zone().side !== to.side && !calming()) {
        act({ type: 'cross' });
      }
      if (!sameZone(zone(), to)) {
        catchUp();
        return false;
      }
    }
    if (next.jump) {
      turnTo(next);
    } else {
      Object.assign(player, { x: next.x, y: next.y });
    }
    return true;
  }

  // Where Dogen wants to be: out in front, whichever way the player is going.
  function inFront(): Spot {
    const { x, y } = steps[player.facing];
    if (x) {
      return { x: player.x + x * AHEAD.x, y: player.y + 2 };
    }
    const beside = (dogen.x < player.x ? -1 : 1) * (isPath(zone().room) || player.x > TRAIL.hill ? ON_A_PATH : AHEAD.beside);
    const ahead = { x: player.x + beside, y: player.y + y * AHEAD.y };
    // Not up on a lawn or a stone wall.
    return zoneAt(ahead) ? ahead : { ...ahead, y: player.y + y * 2 };
  }

  let spot: Spot = { x: dogen.x - player.x, y: dogen.y - player.y }; // where that is from the player
  const spotFrom = ({ x, y }: Spot) => { spot = { x: x - player.x, y: y - player.y }; };
  const onLeash = () => game.getScene().dogen.leashed && game.getScene().carrying.includes('leash');

  // Where Dogen is when he isn't out in front of the player: gone off into the
  // house, in his box, at the crack in the garage wall, or wherever he was when
  // the leash came off.
  function elsewhere(): Spot & { facing?: Direction } | undefined {
    const { stop, inBox, calming: upset } = game.getScene().dogen;
    if (indoors()) {
      return UPSTAIRS;
    }
    if (stop?.kind === 'stick') {
      // Never past the edge of the screen.
      const left = screenAt(player.x) * PICTURE.width;
      const x = player.x + Math.round(22 * Math.cos(dance / 9));
      return { x: Math.max(left + 10, Math.min(left + PICTURE.width - 10, x)), y: player.y + 1 + Math.round(8 * Math.sin(dance / 9)), facing: Math.sin(dance / 9) > 0 ? 'west' : 'east' };
    }
    if (stop && stopped) {
      const { at } = stopped;
      // He turns around to mark.
      return stop.marks ? { ...at!, facing: at!.facing === 'east' ? 'west' : 'east' } : at;
    }
    return inBox ? { x: BOX.x, y: BOX.y - 9 } : onLeash() ? undefined
      : upset && zone().room === 'entryway' ? { x: HOME.entryway + 146, y: 108 } : dogen;
  }

  function leadPlayer() {
    const upset = calming();
    const threat = others.filter(({ x }) => screenAt(x) === screenAt(player.x)).reduce<Other | undefined>((near, other) =>
      !near || Math.abs(other.x - player.x) < Math.abs(near.x - player.x) ? other : near, undefined);
    let to: Spot;
    const place = elsewhere();
    if (place) {
      to = { x: place.x, y: place.y };
      spotFrom(place);
    } else if (upset && threat) {
      to = { x: player.x + (threat.x > player.x ? AHEAD.x : -AHEAD.x), y: player.y + 2 };
    } else {
      // He stays put while the player does.
      if (player.walking) {
        spotFrom(inFront());
      }
      to = { x: player.x + spot.x, y: player.y + spot.y };
    }
    const x = toward(dogen.x, to.x, HURRY.x);
    const y = toward(dogen.y, to.y, HURRY.y);
    if (upset && threat) {
      dogen.facing = threat.x > player.x ? 'east' : 'west';
    } else if (Math.abs(to.x - dogen.x) > HURRY.x) {
      dogen.facing = to.x > dogen.x ? 'east' : 'west';
    } else if (player.walking && !place) {
      dogen.facing = player.facing;
    }
    if (place?.facing && (dancing() || (x === to.x && y === to.y))) {
      dogen.facing = place.facing;
    }
    dogen.walking = x !== dogen.x || y !== dogen.y;
    still = dogen.walking || upset || (player.walking && !place) ? 0 : still + 1;
    Object.assign(dogen, { x, y });
  }

  // Whatever he went for, on its way out of sight. It stays still for a moment first.
  function critter() {
    if (!pounce || !stopped?.critter) {
      return undefined;
    }
    const { kind, from, to } = stopped.critter;
    const left = Math.min(1, pounce / POUNCE * 1.5);
    return { kind, x: Math.round(to.x + (from.x - to.x) * left), y: Math.round(to.y + (from.y - to.y) * left), facing: to.x < from.x ? 'west' as const : 'east' as const };
  }

  // One tick of the clock, with the way the player is holding down, if any.
  // Returns false when walking on that way is no use, so the page can wait for
  // them to let go. The world doesn't get a turn from this: only the walking
  // that a turn has set off is played out.
  function tick(way?: Direction): boolean {
    let going = true;
    player.walking = false;
    const { stop } = game.getScene().dogen;
    if (stop && !stopped) {
      findPlace(stop);
      // They have to press the key again to pull him away.
      going = false;
    }
    if (stopped?.at && screenAt(stopped.at.x) === screenAt(player.x)) {
      pounce = Math.max(0, pounce - 1);
    }
    dance = dancing() ? dance + 1 : 0;
    if (changing) {
      rollFog();
      return true;
    }
    if (fog.level) {
      // Toward Dogen is the way on. Any other way comes back to him.
      if (way && !busy() && !messages.length) {
        player.facing = way;
        act(way === ahead ? { type: 'follow' } : { type: 'move', exit: way });
        going = false;
      }
      if (!changing) {
        strollOn();
      }
      return going;
    }
    const [to] = route;
    if (to?.jump) {
      turnTo(to);
      player.walking = true;
      route.shift();
    } else if (to) {
      const x = toward(player.x, to.x, STRIDE.x);
      const y = toward(player.y, to.y, STRIDE.y);
      player.facing = x > player.x ? 'east' : x < player.x ? 'west' : y < player.y ? 'north' : y > player.y ? 'south' : player.facing;
      Object.assign(player, { x, y, walking: true });
      if (x === to.x && y === to.y) {
        route.shift();
      }
    } else if (way && going && !over && !messages.length) {
      if (calming()) {
        // Whatever they try goes to calming him.
        if (!busy()) {
          act({ type: 'move', exit: way });
        }
        going = false;
      } else {
        going = player.walking = step(way);
      }
    }
    for (const other of others) {
      const x = toward(other.x, other.to.x, OTHERS_STRIDE);
      const y = toward(other.y, other.to.y, STRIDE.y);
      other.walking = x !== other.x || y !== other.y;
      if (x !== other.x) {
        other.facing = x > other.x ? 'east' : 'west';
      }
      // Whoever is upsetting him looks at him.
      if (calming() && other.x !== player.x && Math.abs(other.to.x - player.x) < UPSET_AT + 2 * STRIDE.x) {
        other.facing = other.x > player.x ? 'west' : 'east';
      }
      Object.assign(other, { x, y });
    }
    others = others.filter(other => !(other.going && arrived(other)));
    leadPlayer();
    return going;
  }

  return {
    tick,
    type,
    wait: () => act({ type: 'wait' }),
    // The next thing to read, once the walking it's about is done.
    message: () => busy() ? undefined : messages[0],
    dismiss: () => { messages.shift(); },
    get: () => {
      const { name, dogen: { mood, stop, inBox }, carrying, leashLocation, frontDoorOpen } = game.getScene();
      return { player, dogen: { ...dogen, upset: calming(), sitting: inBox || (still > SITS_AFTER && (!stop || stop.kind === 'salamander')), doing: stop && (stop.marks ? 'mark' as const : stop.kind), leash: onLeash(), inBox }, others, place: name, mood, busy: busy(), murmur, over, zone: zone(), carrying, things: { ...game.getThings(), leashOnHook: leashLocation === 'hook', frontDoorOpen, droppedAt, critter: critter() },
        fog: { ...fog, byTheCan: inFog() && !stroll && zone().room === 'plank' } };
    },
  };
}
