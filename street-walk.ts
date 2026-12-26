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
import npcContent from './content/generated/npcs.json' with { type: 'json' };
import streetContent from './content/generated/street.json' with { type: 'json' };

// All of Figwood Drive is one long drawing, and the page shows the part of it
// the player is in, one screen at a time. These are its own chunky pixels, and a
// place in it is where feet touch the ground.
export const PICTURE = { width: 320, height: 168 };
export const DRAWING = { width: 960, height: PICTURE.height };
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
// Where the drawing shows a way on that nobody can take in it: the trail south,
// and Lotus Lane both ways.
const ONWARD = [{ way: 'south', left: 26, right: 54 }, { way: 'south', left: 836, right: 924 }, { way: 'north', left: 836, right: 924 }];
type PathId = keyof typeof PATHS;
const isPath = (room: string): room is PathId => room in PATHS;

type Spot = { x: number; y: number };
export type Zone = { room: string; side?: string };
const sameZone = (a?: Zone, b?: Zone) => a?.room === b?.room && a?.side === b?.side;

// The street from west to east, from the preserve to the far side of the stop.
const streetRooms = npcContent.routes.street.rooms;
const PRESERVE = streetRooms[0]; // no sides to it
export const centerOf = (room: string) => STRETCH / 2 + STRETCH * streetRooms.indexOf(room);

// Which part of the neighborhood this spot is in. Undefined where nobody can
// walk: lawns, the Camry and the ends of the drawing.
export function zoneAt({ x, y }: Spot): Zone | undefined {
  if (x < ROAD.left || x > ROAD.right) {
    return undefined;
  }
  if (y >= ROAD.top && y < ROAD.bottom) {
    const room = streetRooms[Math.floor(x / STRETCH)];
    return room === PRESERVE ? { room } : { room, side: y < ROAD.middle ? 'north' : 'south' };
  }
  const path = (Object.keys(PATHS) as PathId[]).find(id => {
    const { left, right, end } = PATHS[id];
    return x >= left && x <= right && (end > ROAD.bottom ? y >= ROAD.bottom && y <= end : y < ROAD.top && y >= end);
  });
  return path && { room: path };
}

const laneOf = (side?: string) => side === 'north' ? 102 : 126;

export type Walker = Spot & { facing: Direction; walking: boolean };
export type Other = Walker & { kind: NpcKind; to: Spot; going: boolean };

// How far everyone gets in one tick of the clock. There are TICKS in a second.
export const TICKS = 20;
const STRIDE = { x: 3, y: 2 };
const OTHERS_STRIDE = 5;
// Dogen walks ahead of the player (Mike, 2026-12-26). Going up or down the
// picture he's to one side as well, so neither hides the other.
const AHEAD = { x: 19, y: 12, beside: 13 };
const ON_A_PATH = 7; // how far to one side, where there's less room
const HURRY = { x: 6, y: 4 }; // how fast he gets back in front
const UPSET_AT = 48; // how near someone gets who's too close
const SITS_AFTER = 3 * TICKS; // how long he stands around before he sits down
const WAITED = 'You wait a moment.';

const steps: Record<Direction, Spot> = {
  north: { x: 0, y: -1 }, south: { x: 0, y: 1 }, east: { x: 1, y: 0 }, west: { x: -1, y: 0 },
};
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
  let route: Spot[] = []; // where the player is walking to by themselves, after typing it
  const messages: string[] = []; // what the player has yet to read
  let murmur = ''; // a line not worth stopping for
  let over = false;

  const calming = () => game.getScene().dogen.calming > 0;
  const arrived = ({ x, y, to }: Other) => x === to.x && y === to.y;
  const busy = () => route.length > 0 || !others.every(other => other.going || arrived(other));

  // Out of the drawing by the nearer end: down the trail, or on along the street.
  const outside = ({ x }: Spot): Spot => x < DRAWING.width / 2
    ? { x: centerOf(PRESERVE), y: PICTURE.height + 40 } : { x: DRAWING.width + STRETCH, y: laneOf('south') };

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
  // they stand. They keep to the ground people walk on.
  function catchUp() {
    const from = zoneAt(player);
    const to = zone();
    if (over || sameZone(from, to)) {
      return;
    }
    route = [];
    const north = (path: PathId) => PATHS[path].end < ROAD.top;
    const byTheRoad = (path: PathId) => ({ x: (PATHS[path].left + PATHS[path].right) / 2, y: north(path) ? ROAD.top + 4 : ROAD.bottom - 4 });
    if (from && isPath(from.room)) {
      route.push({ ...byTheRoad(from.room), x: player.x });
    }
    if (isPath(to.room)) {
      route.push(byTheRoad(to.room), { ...byTheRoad(to.room), y: north(to.room) ? ROAD.top - 14 : ROAD.bottom + 16 });
    } else {
      route.push({ x: from?.room === to.room ? player.x : centerOf(to.room), y: laneOf(to.side) });
    }
  }

  function tell(texts: string[]) {
    const plain = texts.map(text => text.trim()).filter(Boolean);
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
    const result = game.act(action);
    if (undrawn()) {
      return;
    }
    deeds.push(action);
    over = Boolean(game.getScene().ended);
    if (result.kind === 'message') {
      tell([result.text]);
    } else {
      const crossed = zone().room === before.room;
      tell((result.notes ?? []).slice(crossed ? 1 : 0));
    }
    placeOthers();
  }

  function type(line: string) {
    murmur = '';
    const before = zone();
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
      ? inSight.includes(block.text) || (moved && /^You cross [^.]+\.$/.test(block.text)) ? [] : [block.text]
      : moved ? [] : [block.paragraphs.join('\n\n')]));
    if (turn.about && !turn.over) {
      tell([turn.about.join('\n\n')]);
    }
    if (turn.quit) {
      tell(['The walk is over.']);
    }
    over = turn.over || turn.quit;
    placeOthers();
    catchUp();
  }

  // One step of the player's own, with a move in the game when it leads into
  // another zone. False when they can't go that way.
  function step(way: Direction): boolean {
    const next = { x: player.x + steps[way].x * STRIDE.x, y: player.y + steps[way].y * STRIDE.y };
    const to = zoneAt(next);
    player.facing = way;
    if (!to) {
      // Where it looks as if there's a way on, the game says why there isn't.
      const here = zone();
      const onward = isPath(here.room) ? next.y > FOOT || next.y < PATHS.plank.end
        : next.x > ROAD.right || ONWARD.some(({ way: on, left, right }) => on === way && next.x >= left && next.x <= right);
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
    Object.assign(player, next);
    return true;
  }

  // Where Dogen wants to be: out in front, whichever way the player is going.
  function inFront(): Spot {
    const { x, y } = steps[player.facing];
    if (x) {
      return { x: player.x + x * AHEAD.x, y: player.y + 2 };
    }
    const beside = (dogen.x < player.x ? -1 : 1) * (isPath(zone().room) ? ON_A_PATH : AHEAD.beside);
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
    const [to] = route;
    if (to) {
      const x = toward(player.x, to.x, STRIDE.x);
      const y = toward(player.y, to.y, STRIDE.y);
      player.facing = x > player.x ? 'east' : x < player.x ? 'west' : y < player.y ? 'north' : 'south';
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
      return { player, dogen: { ...dogen, upset: calming(), sitting: still > SITS_AFTER }, others, place: name, mood, busy: busy(), murmur, over, zone: zone(), carrying };
    },
  };
}
