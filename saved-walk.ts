// Saving a walk, so an interface can bring it back after a refresh. The engine
// keeps a walk's state in many small variables, so instead of storing all of
// them this stores where the dice started and every line the player typed.
// Playing those lines again gives exactly the same walk.
//
// That only holds while the game's rules and text are the same, so a save also
// carries the build it was made with.
import { createGame } from './game.ts';
import { runCommand, type Turn } from './commands.ts';

export type SavedWalk = { build: string; seed: number; lines: string[] };

// mulberry32: a tiny, well-known 32-bit generator. The same seed gives the same
// walk. Good enough for games and tests, not for anything secret.
export function seededRandom(seed: number) {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function newWalk(build: string): SavedWalk {
  return { build, seed: Math.floor(Math.random() * 2 ** 32), lines: [] };
}

// Reads what was stored. Undefined for anything that isn't a walk.
export function parseWalk(stored: string | null): SavedWalk | undefined {
  try {
    const walk = JSON.parse(stored ?? '') as SavedWalk | null;
    return walk && typeof walk.build === 'string' && Number.isInteger(walk.seed)
      && Array.isArray(walk.lines) && walk.lines.every(line => typeof line === 'string') ? walk : undefined;
  } catch {
    return undefined;
  }
}

// The game as it was after the last line, and what each line turned up.
export function replay({ seed, lines }: SavedWalk, version?: () => string): { game: ReturnType<typeof createGame>; turns: { line: string; turn: Turn }[] } {
  const game = createGame(seededRandom(seed));
  return { game, turns: lines.map(line => ({ line, turn: runCommand(game, line, version) })) };
}
