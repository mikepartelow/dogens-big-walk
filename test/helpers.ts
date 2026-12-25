// Shared helpers for the tests. A seeded random source makes every walk in a
// test repeatable: the same seed gives the same parking, sightings and visitor.
import roomContent from '../content/generated/rooms.json' with { type: 'json' };
import { createGame, type Action, type NpcStart } from '../game.ts';
import { seededRandom } from '../saved-walk.ts';

export type Game = ReturnType<typeof createGame>;

export { seededRandom };

// Nobody else out and no poops, so a test of anything else can't be
// interrupted by them. `poops` is the turns on the streets when Dogen goes.
// The player never gets fed up in any of these but newMoodyGame.
export function newGame(seed = 1, poops: number[] = []): Game {
  return createGame(seededRandom(seed), [], { poops, playerMood: false, scaryCorner: false });
}

// A walk with others out: whoever the seed picks, or the ones in `starts`.
export function newGameWithNpcs(seed = 1, ...starts: NpcStart[]): Game {
  return createGame(seededRandom(seed), starts.length ? starts : undefined, { poops: [], playerMood: false, scaryCorner: false });
}

// The walk a player gets, with the dogs on the corner barking and Dogen too
// scared to go south, but with only `starts` out if there are any. The helpers
// above and below leave that way open.
export function newScaryGame(seed = 1, starts?: NpcStart[]): Game {
  return createGame(seededRandom(seed), starts, { poops: [], playerMood: false });
}

// A walk with nobody else out, or only the ones in `starts`, where Dogen stops
// to sniff and play.
export function newGameWithStops(seed = 1, ...starts: NpcStart[]): Game {
  return createGame(seededRandom(seed), starts, { stops: true, poops: [], playerMood: false, scaryCorner: false });
}

// A player with a mood, who can get fed up. Otherwise the same quiet walk as
// newGame, with the ones in `starts` out, unless `options` adds more.
export function newMoodyGame(seed = 1, starts: NpcStart[] = [], options: { stops?: boolean; poops?: number[]; scaryCorner?: boolean } = {}): Game {
  return createGame(seededRandom(seed), starts, { poops: [], scaryCorner: false, ...options });
}

export const seeds = Array.from({ length: 20 }, (_, i) => i + 1);

// Apply moves one at a time and fail loudly if any of them doesn't move. Each
// one takes its exit, crossing the road first if the exit is on the far side.
// A parked car in the way is walked around: cross, go past it, cross back.
export function walk(game: Game, ...exits: Extract<Action, { type: 'move' }>['exit'][]) {
  for (const exit of exits) {
    const around = game.getScene().carBlocks === exit;
    if (around) {
      game.act({ type: 'cross' });
    }
    const result = game.act({ type: 'move', exit, through: true });
    if (result.kind !== 'moved') {
      throw new Error(`Could not go ${exit} from ${game.getScene().id}: ${result.text}`);
    }
    if (around) {
      game.act({ type: 'cross' });
    }
  }
}

// Put Dogen on his leash, then open the front door. In that order: the other
// way around, what's outside decides what happens.
export function leaveReady(game: Game) {
  game.act({ type: 'leashDogen' });
  game.act({ type: 'frontDoor', open: true });
}

// From the entryway, open the door and walk to the foot of the walkway.
export function leaveHome(game: Game) {
  leaveReady(game);
  walk(game, 'north', 'north', 'north');
}

type Exit = Extract<Action, { type: 'move' }>['exit'];
let shortestRoutes: Map<string, Exit[]> | undefined;

// A shortest route from the entryway (front door open) to every room,
// found once by trying every exit.
export function routes(): Map<string, Exit[]> {
  if (shortestRoutes) {
    return shortestRoutes;
  }
  const found = new Map<string, Exit[]>([['entryway', []]]);
  const queue = ['entryway'];
  while (queue.length) {
    const roomId = queue.shift()!;
    const game = newGame();
    leaveReady(game);
    walk(game, ...found.get(roomId)!);
    for (const [exit, destination] of Object.entries(game.getScene().exits) as [Exit, string][]) {
      if (!found.has(destination)) {
        found.set(destination, [...found.get(roomId)!, exit]);
        queue.push(destination);
      }
    }
  }
  return (shortestRoutes = found);
}

// A fresh game for this seed, standing in the given room.
export function gameAt(seed: number, roomId: string): Game {
  const game = newGame(seed);
  leaveReady(game);
  walk(game, ...routes().get(roomId)!);
  return game;
}

// Walks to a room by the shortest way from wherever the player is, waiting
// whenever Dogen needs it. Gives up if the walk ends. `onArrival` runs in every
// room on the way.
const exitsOf = (roomId: string) => Object.entries((roomContent.rooms as Record<string, { exits: Record<string, string> }>)[roomId].exits) as [Exit, string][];
export function goTo(game: Game, target: string, onArrival: () => void = () => {}) {
  for (let i = 0; i < 400 && game.getScene().id !== target && !game.getScene().ended; i++) {
    const { id, dogen, fog, carBlocks } = game.getScene();
    if (fog) {
      followHome(game);
      continue;
    }
    if (dogen.calming || dogen.stop) {
      game.act({ type: 'wait' });
      continue;
    }
    const first = new Map<string, Exit | undefined>([[id, undefined]]);
    for (const [from, exit] of first) {
      for (const [way, to] of exitsOf(from)) {
        if (!first.has(to)) {
          first.set(to, exit ?? way);
        }
      }
    }
    const exit = first.get(target)!;
    if (carBlocks === exit) {
      game.act({ type: 'cross' });
    }
    // A refusal is someone in the way, or a word from a neighbor.
    if (game.act({ type: 'move', exit, through: true }).kind === 'message') {
      game.act({ type: 'wait' });
    }
    if (game.getScene().id !== id) {
      onArrival();
    }
  }
}

// Gets on this side of the road.
export function crossTo(game: Game, side: string) {
  if (game.getScene().side !== side) {
    game.act({ type: 'cross' });
  }
}

// Does something once Dogen is calm enough to let the player, and again until
// it has worked. Moving on for a moment helps when someone is standing there.
function doIt(game: Game, room: string, side: string | undefined, action: Action, done: () => boolean) {
  for (let i = 0; i < 20 && !done() && !game.getScene().ended; i++) {
    goTo(game, i % 4 === 3 ? 'stop' : room);
    while (game.getScene().dogen.calming || game.getScene().dogen.stop) {
      game.act({ type: 'wait' });
    }
    if (side && game.getScene().id === room) {
      crossTo(game, side);
    }
    game.act(action);
  }
}
const carrying = (game: Game, item: string) => game.getScene().carrying.includes(item);

// Does the chicken quest, from wherever the player is. After that there's an egg
// outside the coop.
export function bringChickensIn(game: Game) {
  doIt(game, 'culDeSac', undefined, { type: 'takeItem', object: 'chicken feed' }, () => carrying(game, 'chicken feed'));
  doIt(game, 'coop', undefined, { type: 'feedChickens', inCoop: true }, () => !carrying(game, 'chicken feed'));
  game.act({ type: 'coopDoor', open: false });
}

// Does that and then the egg quest, which leaves the player with Bill's key.
export function bringEgg(game: Game) {
  bringChickensIn(game);
  doIt(game, 'coop', undefined, { type: 'takeItem', object: 'egg' }, () => carrying(game, 'egg'));
  doIt(game, 'figwood007', 'north', { type: 'knock' }, () => carrying(game, 'car key'));
}

// Finds the corner dogs' toy on the trail and gives it back.
export function returnToy(game: Game) {
  const lookFor = () => game.act({ type: 'takeItem', object: 'toy' });
  for (let i = 0; i < 5 && !carrying(game, 'dog toy') && !game.getScene().ended; i++) {
    for (const room of ['preserveEntrance', 'trailBend', 'culDeSac']) {
      goTo(game, room, lookFor);
    }
  }
  doIt(game, 'stop', 'south', { type: 'giveCornerDogs', object: 'toy' }, () => !carrying(game, 'dog toy'));
}

// With Bill's key in hand, gives it to him. Fog comes in once Dogen is calm.
export function giveKey(game: Game) {
  doIt(game, 'figwood005', 'south', { type: 'giveTo', who: 'bill', object: 'car key' }, () => !carrying(game, 'car key'));
}

// Calms Dogen after Bill's thank you, until the fog is there.
export function intoFog(game: Game) {
  giveKey(game);
  while (game.getScene().dogen.calming) {
    game.act({ type: 'wait' });
  }
}

// Follows Dogen through the fog to the foot of the walkway, keeping any full poo
// bags. \`each\` runs before every step.
export function followHome(game: Game, each: () => void = () => {}) {
  for (let i = 0; i < 60 && game.getScene().fog; i++) {
    each();
    const { asking, held } = game.getScene().fog!;
    game.act(asking ? { type: 'lighten', yes: false } : { type: held ? 'wait' : 'follow' });
  }
}
