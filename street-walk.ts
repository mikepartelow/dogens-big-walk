// The street picture without the drawing: where everyone stands in it, and how
// walking around in it becomes moves in the game. No page or canvas in here, so
// the tests can walk around in it too. web/street-page.ts draws it.
//
// The engine still makes every rule. The picture is divided into zones, one for
// each side of each stretch of the street, and one each for the walkway and the
// parking space. Walking around inside a zone is only for show. Stepping over
// into the next one is a move, so that's when the world gets its turn, and the
// game waits for the player here as it does in the text version.
import { createGame, type Action, type Direction, type NpcKind } from './game.ts';
import { runCommand } from './commands.ts';
import { seededRandom } from './saved-walk.ts';
import npcContent from './content/generated/npcs.json' with { type: 'json' };
import streetContent from './content/generated/street.json' with { type: 'json' };

// The picture, in its own chunky pixels. A place in it is where feet touch the ground.
export const PICTURE = { width: 320, height: 168 };
const STRETCH = 80; // how wide each stretch of the street is
const ROAD = { top: 91, middle: 113, bottom: 136, left: 5, right: 314 };
const FOOT = 164; // as far down the picture as anyone walks
// The ways off the street at the bottom of the picture.
const PATHS = { walkway: { left: 113, right: 127, from: 'street' }, parkingSpace: { left: 205, right: 224, from: 'drivewayMouth' } };
type PathId = keyof typeof PATHS;
const isPath = (room: string): room is PathId => room in PATHS;

type Spot = { x: number; y: number };
export type Zone = { room: string; side?: string };
const sameZone = (a?: Zone, b?: Zone) => a?.room === b?.room && a?.side === b?.side;

// The street from west to east. Only some of it is in the picture, and the rest
// carries on past the edges at the same scale.
const streetRooms = npcContent.routes.street.rooms;
const firstShown = streetRooms.findIndex(room => streetContent.rooms.includes(room));
export const centerOf = (room: string) => STRETCH / 2 + STRETCH * (streetRooms.indexOf(room) - firstShown);

// Which part of the neighborhood this spot is in. Undefined where nobody can
// walk: lawns, the Camry and the edges of the picture.
export function zoneAt({ x, y }: Spot): Zone | undefined {
  if (x < ROAD.left || x > ROAD.right || y < ROAD.top || y > FOOT) {
    return undefined;
  }
  if (y < ROAD.bottom) {
    return { room: streetRooms[firstShown + Math.floor(x / STRETCH)], side: y < ROAD.middle ? 'north' : 'south' };
  }
  const path = (Object.keys(PATHS) as PathId[]).find(id => x >= PATHS[id].left && x <= PATHS[id].right);
  return path && { room: path };
}

const laneOf = (side?: string) => side === 'north' ? 102 : 126;

export type Walker = Spot & { facing: Direction; walking: boolean };
export type Other = Walker & { kind: NpcKind; to: Spot; going: boolean };

// How far everyone gets in one tick of the clock. There are TICKS in a second.
export const TICKS = 20;
const STRIDE = { x: 3, y: 2 };
const OTHERS_STRIDE = 5;
const LEASH = { x: 23, y: 5 };
const BESIDE = 18; // where Dogen walks when they're going up or down the picture
const UPSET_AT = 56; // how near someone gets who's too close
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
  const dogen: Walker = { x: player.x - LEASH.x, y: player.y + 2, facing: 'east', walking: false };
  let still = 0; // for how many ticks Dogen hasn't moved
  let others: Other[] = [];
  let route: Spot[] = []; // where the player is walking to by themselves, after typing it
  const messages: string[] = []; // what the player has yet to read
  let murmur = ''; // a line not worth stopping for
  let over = false;

  const calming = () => game.getScene().dogen.calming > 0;
  const busy = () => route.length > 0 || others.some(other => other.x !== other.to.x);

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
        // Gone from the neighborhood, so they walk on out of the picture.
        return { ...other, to: { ...other.to, x: other.facing === 'west' ? -STRETCH : PICTURE.width + STRETCH }, going: true };
      }
      const to = { x: centerOf(now.room), y: lane(now.side) };
      if (calming() && sameZone(now, at)) {
        to.x = player.x + (other.x > player.x ? UPSET_AT : -UPSET_AT);
      }
      return { ...other, to, going: false };
    });
    for (const { kind, room, side, heading } of here) {
      if (!others.some(other => other.kind === kind) && streetRooms.includes(room)) {
        const spot = { x: centerOf(room), y: lane(side) };
        others.push({ kind, ...spot, to: spot, facing: heading, walking: false, going: false });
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
    const byTheRoad = (path: PathId) => ({ x: (PATHS[path].left + PATHS[path].right) / 2, y: ROAD.bottom - 4 });
    if (from && isPath(from.room)) {
      route.push({ ...byTheRoad(from.room), x: player.x });
    }
    if (isPath(to.room)) {
      route.push(byTheRoad(to.room), { ...byTheRoad(to.room), y: ROAD.bottom + 16 });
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

  // Does something in the game, and shows what came of it. The picture already
  // shows moving, so the player reads only what else happened.
  function act(action: Action) {
    murmur = '';
    const before = zone();
    const result = game.act(action);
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
    if (!turn.over && !streetContent.rooms.includes(now.room)) {
      game = newGame();
      messages.push(edge());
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
      const out = next.x < ROAD.left || next.x > ROAD.right || next.y > FOOT;
      if (out) {
        messages.push(edge());
      }
      return false;
    }
    const from = zone();
    if (!sameZone(from, to)) {
      act(from.room === to.room ? { type: 'cross' } : { type: 'move', exit: way });
      if (!sameZone(zone(), to)) {
        catchUp();
        return false;
      }
    }
    Object.assign(player, next);
    return true;
  }

  function followPlayer() {
    const upset = calming();
    const threat = others.reduce<Other | undefined>((near, other) =>
      !near || Math.abs(other.x - player.x) < Math.abs(near.x - player.x) ? other : near, undefined);
    let { x, y } = dogen;
    if (upset && threat) {
      const side = threat.x > player.x ? 1 : -1;
      x = toward(x, player.x + side * LEASH.x, 5);
      y = toward(y, player.y + 2, 3);
      dogen.facing = side === 1 ? 'east' : 'west';
    } else {
      const dx = player.x - x;
      if (Math.abs(dx) > LEASH.x) {
        x = toward(x, player.x - Math.sign(dx) * LEASH.x, 4);
      }
      // Walking up or down the picture he stays beside the player, not on them.
      const beside = Math.abs(dx) <= LEASH.x && player.walking && steps[player.facing].x === 0;
      if (beside) {
        x = toward(x, player.x - (Math.sign(dx) || 1) * BESIDE, 2);
      }
      const dy = player.y + 2 - y;
      if (Math.abs(dy) > LEASH.y) {
        y = toward(y, player.y + 2 - Math.sign(dy) * LEASH.y, 3);
      }
      if (beside) {
        dogen.facing = player.facing;
      } else if (x !== dogen.x) {
        dogen.facing = x > dogen.x ? 'east' : 'west';
      } else if (y === dogen.y && (dogen.facing === 'north' || dogen.facing === 'south')) {
        dogen.facing = dx > 0 ? 'east' : 'west';
      }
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
      other.walking = x !== other.x;
      if (other.walking) {
        other.facing = x > other.x ? 'east' : 'west';
      }
      // Whoever is upsetting him looks at him.
      if (calming() && other.x !== player.x && Math.abs(other.to.x - player.x) === UPSET_AT) {
        other.facing = other.x > player.x ? 'west' : 'east';
      }
      Object.assign(other, { x, y });
    }
    others = others.filter(other => !(other.going && other.x === other.to.x));
    followPlayer();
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
