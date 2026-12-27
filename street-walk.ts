// The street picture without the drawing: where everyone stands in it, and how
// walking around in it becomes moves in the game. No page or canvas in here, so
// the tests can walk around in it too. web/street-page.ts draws it.
//
// The engine still makes every rule. The picture is divided into zones, one for
// each side of each stretch of the street, and one each for the walkway, the
// parking space and the plank. Walking around inside a zone is only for show. Stepping over
// into the next one is a move, so that's when the world gets its turn, and the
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
// two more along the ridge. Doors lead from one of those to another.
export const PICTURE = { width: 320, height: 168 };
export const DRAWING = { width: 3520, height: PICTURE.height };
const STREET_END = 960;
export const LOTUS = { hill: 1280, top: 1600, yard: 1920, coop: 2240 };
export const TRAIL = { hill: 2560, west: 2880, east: 3200 };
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
  const piece = pieceAt({ x, y });
  return piece && (piece.sideOf ? { room: piece.room, side: piece.sideOf({ x, y }) } : { room: piece.room });
}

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
const STROLL = 30; // how long it takes to follow him to the next place
const { loop } = fogContent;
const exitsOf = (room: string) => Object.entries((roomContent.rooms as Record<string, { exits: Record<string, string> }>)[room].exits);
const leadsOn = (room: string) => exitsOf(room).find(([, to]) => to === loop[loop.indexOf(room) + 1])![0] as Direction;

// Once he's tired he pulls toward home after every move. That goes on the line at
// the bottom, and not in a window each time.
const isPull = (text: string) => dogenContent.homeward.pulls.some(line => line.split('{way}').every(part => text.includes(part)));

const toward = (from: number, to: number, most: number) => from + Math.max(-most, Math.min(most, to - from));

export function createStreetWalk(seed: number, version?: () => string) {
  // What the player has done, so a walk out of the picture can be taken back by
  // playing it again without the last step.
  type Deed = string | Action;
  const deeds: Deed[] = [...streetContent.opening];
  function newGame() {
    const game = createGame(seededRandom(seed), streetContent.start as Parameters<typeof createGame>[1], { poops: [], cars: false });
    deeds.forEach(deed => typeof deed === 'string' ? runCommand(game, deed, version) : game.act(deed));
    return game;
  }
  let game = newGame();
  let edges = 0;
  const edge = () => streetContent.edge[edges++ % streetContent.edge.length];

  const zone = (): Zone => {
    const { id, side } = game.getScene();
    return { room: id, side };
  };
  const player: Walker = { x: PATHS.walkway.left + 7, y: laneOf('south'), facing: 'north', walking: false };
  const dogen: Walker = { x: player.x - AHEAD.beside, y: player.y - AHEAD.y, facing: 'west', walking: false };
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
  let stroll = 0; // for how many more ticks they're walking through it
  let ahead: Direction = 'east'; // which way Dogen is in it
  const inFog = () => Boolean(game.getScene().fog);

  const calming = () => game.getScene().dogen.calming > 0;
  const arrived = ({ x, y, to }: Other) => x === to.x && y === to.y;
  const busy = () => route.length > 0 || stroll > 0 || Boolean(changing) || !others.every(other => other.going || arrived(other));

  // Out of the drawing by the nearer end: down the trail, or on along the street.
  const outside = ({ x }: Spot): Spot => x < STREET_END / 2
    ? { x: centerOf(PRESERVE), y: PICTURE.height + 40 } : { x: STREET_END + STRETCH, y: laneOf('south') };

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
        const atTheEnd = deeds.length > streetContent.opening.length && [PRESERVE, streetRooms.at(-1)].includes(room);
        others.push({ kind, ...(atTheEnd ? outside(to) : to), to, facing: heading, walking: false, going: false });
      }
    }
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
  function wayTo(to: Zone, from?: Zone): typeof route {
    const goal = restIn(to, from);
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
    Object.assign(dogen, inFront());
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
    const said = texts.map(text => text.trim()).filter(Boolean);
    const plain = said.filter(text => !isPull(text));
    murmur = said.find(isPull) ?? murmur;
    if (plain.length === 1 && plain[0] === WAITED) {
      murmur = WAITED;
    } else {
      messages.push(...plain.map(text => text.startsWith(`${WAITED} `) ? text.slice(WAITED.length + 1) : text));
    }
  }

  // Takes back a walk to somewhere that isn't drawn.
  function undrawn(): boolean {
    const { id, ended } = game.getScene();
    if (ended || streetContent.rooms.includes(id)) {
      return false;
    }
    game = newGame();
    messages.push(edge());
    return true;
  }

  // Does something in the game, and shows what came of it. The picture already
  // shows moving, so the player reads only what else happened.
  function act(action: Action) {
    murmur = '';
    const before = zone();
    const wasCalming = calming();
    const wasInFog = inFog();
    const result = game.act(action);
    if (undrawn()) {
      return;
    }
    deeds.push(action);
    over = Boolean(game.getScene().ended);
    if (result.kind === 'message') {
      tell([result.text]);
    } else {
      const crossed = zone().room === before.room && !wasCalming && !wasInFog;
      tell((result.notes ?? []).slice(crossed ? 1 : 0).filter(worthReading));
    }
    throughFog(before, wasInFog);
    placeOthers();
  }

  function type(line: string) {
    murmur = '';
    const before = zone();
    const wasInFog = inFog();
    const comings = game.getScene().npcs.map(npc => npc.goneLine);
    const turn = runCommand(game, line, version);
    const now = zone();
    if (!turn.over && undrawn()) {
      return;
    }
    deeds.push(line);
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
      const here = zone();
      const onward = isPath(here.room) ? next.y > FOOT
        : (next.x > ROAD.right && next.x < STREET_END) || (way === 'south' && next.x >= ONWARD.left && next.x <= ONWARD.right);
      if (onward) {
        act({ type: 'move', exit: way });
        catchUp();
      }
      return false;
    }
    const from = zone();
    if (!sameZone(from, to)) {
      act(from.room === to.room ? { type: 'cross' } : { type: 'move', exit: way });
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
  function leadPlayer() {
    const upset = calming();
    const threat = others.reduce<Other | undefined>((near, other) =>
      !near || Math.abs(other.x - player.x) < Math.abs(near.x - player.x) ? other : near, undefined);
    let to: Spot;
    if (upset && threat) {
      to = { x: player.x + (threat.x > player.x ? AHEAD.x : -AHEAD.x), y: player.y + 2 };
    } else {
      // He stays put while the player does.
      if (player.walking) {
        const { x, y } = inFront();
        spot = { x: x - player.x, y: y - player.y };
      }
      to = { x: player.x + spot.x, y: player.y + spot.y };
    }
    const x = toward(dogen.x, to.x, HURRY.x);
    const y = toward(dogen.y, to.y, HURRY.y);
    if (upset && threat) {
      dogen.facing = threat.x > player.x ? 'east' : 'west';
    } else if (Math.abs(to.x - dogen.x) > HURRY.x) {
      dogen.facing = to.x > dogen.x ? 'east' : 'west';
    } else if (player.walking) {
      dogen.facing = player.facing;
    }
    dogen.walking = x !== dogen.x || y !== dogen.y;
    still = dogen.walking || upset || player.walking ? 0 : still + 1;
    Object.assign(dogen, { x, y });
  }

  // One tick of the clock, with the way the player is holding down, if any.
  // Returns false when walking on that way is no use, so the page can wait for
  // them to let go. The world doesn't get a turn from this: only the walking
  // that a turn has set off is played out.
  function tick(way?: Direction): boolean {
    let going = true;
    player.walking = false;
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
    } else if (way && !over && !messages.length) {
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
      const { name, dogen: { mood }, carrying } = game.getScene();
      return { player, dogen: { ...dogen, upset: calming(), sitting: still > SITS_AFTER }, others, place: name, mood, busy: busy(), murmur, over, zone: zone(), carrying, things: game.getThings(),
        fog: { ...fog, byTheCan: inFog() && !stroll && zone().room === 'plank' } };
    },
  };
}
