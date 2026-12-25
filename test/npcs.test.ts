// Who else is out: they move when the player spends a turn. Getting too close
// to one Dogen freaks out about costs two turns of calming him, and he ignores
// the rest. The biggest tests play many walks to check that Dogen can never be
// trapped.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import npcContent from '../content/generated/npcs.json' with { type: 'json' };
import roomContent from '../content/generated/rooms.json' with { type: 'json' };
import { loadNpcs, type NpcKind, type NpcStart } from '../game.ts';
import { runCommand } from '../commands.ts';
import { MAP_REACH, renderMap } from '../minimap.ts';
import { newGameWithNpcs, newScaryGame, seededRandom, type Game } from './helpers.ts';

const { calmingTurns } = npcContent;
const kinds = npcContent.kinds as Record<NpcKind, { reaction: string; who: string; mark: string; walker?: boolean; routes?: string[] }>;
const allKinds = Object.keys(kinds) as NpcKind[];
const freakouts = allKinds.filter(kind => kinds[kind].reaction === 'freakout');
const ignored = allKinds.filter(kind => kinds[kind].reaction === 'ignore');
// The lines as they read for a husky, which most tests here use.
const text = Object.fromEntries(Object.entries(npcContent.text).flatMap(([name, line]) => typeof line === 'string'
  ? [[name, line.replace('{who}', 'A husky and its walker').replace('{are}', 'are').replace(/^{the}/, 'The husky')]] : [])) as Record<string, string>;
// The lines for a calming turn, by how many are left counting this one.
const calming = npcContent.calming as Record<string, string[]>;
const calmingLines = (left: number) => calming[Math.min(left, Object.keys(calming).length)];
const manySeeds = Array.from({ length: 300 }, (_, i) => i + 1);
// The one in sight that Dogen freaks out about. There's never more than one.
function dogOf(game: Game) {
  const seen = game.getScene().npcs.filter(npc => freakouts.some(kind => kind === npc.kind));
  assert.ok(seen.length < 2, `both in sight: ${seen.map(npc => npc.line).join(' ')}`);
  return seen[0];
}
const drawn = (game: Game) => renderMap(game.getMap(MAP_REACH)).join('\n');

// Types the lines and returns the replies to the last one.
function run(game: Game, ...lines: string[]): string[] {
  return lines.map(line => runCommand(game, line).replies).at(-1)!;
}

// The walk from the front door to 001 Figwood takes three turns.
const toStreet = ['leash dogen', 'open door', 'n', 'n', 'n'];

// At 001, on Dogen's side, with the dog two stops east at 003 and coming
// this way. It started at 009 and nobody has parked in its way.
function dogComingAt001(side: string): Game {
  for (const seed of manySeeds) {
    const game = newGameWithNpcs(seed, { kind: 'husky', route: 'street', room: 'figwood009', step: -1, side });
    run(game, ...toStreet);
    const dog = dogOf(game);
    if (dog?.distance === 2 && dog.coming === (side === 'south' ? 'yourSide' : 'otherSide')) {
      return game;
    }
  }
  throw new Error('no walk has a clear street');
}

// At the ridge clearing, with the dog two stops east at the wooden steps. It
// starts at the corner yard and comes around by Lotus Lane; parked cars can
// hold it up, so look for a walk where it's on time.
function dogComingOnTheRidge(): Game {
  for (const seed of manySeeds) {
    const game = newGameWithNpcs(seed, { kind: 'husky', route: 'trail', room: 'cornerYard', step: 1, side: 'west' });
    run(game, ...toStreet, 'w', 'w', 'w', 'w', 'n', 'n', 'n', 'e', 'e');
    if (dogOf(game)?.distance === 2 && dogOf(game)?.direction === 'east') {
      return game;
    }
  }
  throw new Error('no walk meets the dog on the ridge');
}

test('the dog moves when you walk or wait, and nothing else takes a turn', () => {
  const game = dogComingAt001('south');
  const { line } = dogOf(game)!;
  const { turns } = game.getScene();
  for (const free of ['look', 'inventory', 'listen', 'x wall', 'help', 'dance', 'cross', 'cross', 'go up']) {
    run(game, free);
    assert.equal(game.getScene().turns, turns, `“${free}” should be free`);
    assert.equal(dogOf(game)!.distance, 2);
  }
  assert.equal(dogOf(game)!.line, line, 'back on the same side, so the same line');
  run(game, 'wait');
  assert.equal(game.getScene().turns, turns + 1);
  assert.equal(dogOf(game)!.distance, 1);
  run(game, 'w');
  assert.equal(game.getScene().turns, turns + 2);
});

test('a dog on your side is too close: Dogen freaks out, and your next turns go to calming him', () => {
  const game = dogComingAt001('south');
  run(game, 'wait');
  assert.deepEqual(run(game, 'wait'), [`You wait a moment. ${text.tooClose}`, text.besideYou, '001 Figwood Drive']);
  for (let left = calmingTurns; left > 0; left--) {
    assert.ok(calmingLines(left).includes(run(game, 'go w')[0]), `a line for ${left} turns left`);
    // Looking is free, so it neither uses up a turn nor is refused.
    assert.deepEqual(run(game, 'inventory'), ['You are carrying one leash.', '001 Figwood Drive']);
  }
  assert.equal(game.getScene().id, 'street');
  assert.notEqual(dogOf(game)?.distance, 0, 'they kept walking while you calmed him');
  run(game, 'go w');
  assert.equal(game.getScene().id, 'figwoodWest1');
});

test('crossing the street and waiting lets them go by', () => {
  const game = dogComingAt001('south');
  assert.match(dogOf(game)!.line, /on your side/);
  assert.match(run(game, 'cross')[0], /on the other side/, 'crossing says the dog is no longer on your side');
  run(game, 'wait');
  assert.deepEqual(run(game, 'wait'), ['You wait a moment.', text.acrossFromYou, '008 Figwood Drive']);
  assert.match(run(game, 'wait')[1], /heading away/);
  run(game, 'wait');
  assert.deepEqual(run(game, 'wait'), ['You wait a moment.', text.gone, '008 Figwood Drive']);
});

test('crossing into the husky is too close as well', () => {
  const game = dogComingAt001('north');
  run(game, 'wait', 'wait');
  assert.equal(dogOf(game)!.line, text.acrossFromYou);
  assert.deepEqual(run(game, 'cross'), [text.tooClose, text.besideYou, '008 Figwood Drive']);
});

test('going home by name waits for a dog on that side instead of walking into it', () => {
  const game = dogComingAt001('south');
  run(game, 'cross', 'wait', 'wait');
  assert.equal(run(game, 'go home')[0], text.staySafe);
  run(game, 'wait', 'go home');
  assert.equal(game.getScene().id, 'walkway');
});

test('walking past each other on the same side counts as too close', () => {
  const game = dogComingAt001('south');
  run(game, 'wait');
  const replies = run(game, 'e');
  assert.equal(game.getScene().id, 'drivewayMouth');
  assert.equal(replies[0], text.tooClose);
});

test('on single track you go back to where you can cross', () => {
  const game = dogComingOnTheRidge();
  assert.equal(game.getScene().id, 'ridgeClearing');
  assert.equal(dogOf(game)!.coming, 'noSides');
  run(game, 'w', 'w');
  assert.equal(game.getScene().id, 'trailBend');
  assert.equal(dogOf(game)!.coming, 'yourSide');
  run(game, 'cross', 'wait', 'wait');
  assert.equal(dogOf(game)!.line, text.acrossFromYou);
  run(game, 'e');
  assert.equal(game.getScene().id, 'ridgeLog');
});

test('a dog coming down to the plank carries on south, so south and then east gets you clear', () => {
  const game = newGameWithNpcs(1, { kind: 'husky', route: 'trail', room: 'ridge', step: -1 });
  run(game, ...toStreet, 'w', 'w', 'w', 'w');
  while (!dogOf(game)) {
    run(game, 'wait');
  }
  assert.equal(game.getScene().id, 'preserveEntrance');
  assert.equal(dogOf(game)!.coming, 'noSides');
  run(game, 'e', 'wait');
  // It's on the plank or the entrance now. It never follows onto Figwood.
  for (let i = 0; i < 3; i++) {
    run(game, 'wait');
    assert.notEqual(dogOf(game)?.distance, 0);
  }
});

test('the map marks the husky on its side of the street', () => {
  const game = dogComingAt001('south');
  run(game, 'wait');
  assert.match(drawn(game), /@═[^\n]*d/);
  run(game, 'cross', 'wait');
  // Across from you, right below @.
  const lines = drawn(game).split('\n');
  const row = lines.findIndex(line => line.includes('@'));
  assert.equal(lines[row + 1][lines[row].indexOf('@')], 'd');
});

test('routes keep to roads and trails, so the chicken coop and home are always safe', () => {
  for (const { rooms } of Object.values(npcContent.routes)) {
    for (const safe of ['coop', 'walkway', 'porch', 'entryway', 'garage', 'parkingSpace']) {
      assert.ok(!rooms.includes(safe), `${safe} is on a route`);
    }
  }
});

test('the dog starts in different places from walk to walk', () => {
  // How many turns of waiting at the street before it shows up, or not.
  const waits = manySeeds.map(seed => {
    const game = newGameWithNpcs(seed);
    run(game, ...toStreet);
    let turns = 0;
    while (!dogOf(game) && turns < 60) {
      run(game, 'wait');
      turns++;
    }
    return `${turns} ${dogOf(game)?.direction}`;
  });
  assert.ok(new Set(waits).size > 20, `only ${new Set(waits).size} different starts`);
});

const directions = ['north', 'south', 'east', 'west'];

// One command that keeps away from the one Dogen freaks out about, using only what the player
// can see: cross if it's coming on your side, walk away where you can't
// cross, move along if it's waiting for you to, and otherwise wait.
function stayAway(game: Game) {
  const { exits, heading, carBlocks, tooScared } = game.getScene();
  const otherDog = dogOf(game);
  if (otherDog!.coming === 'yourSide') {
    run(game, 'cross');
  } else if (otherDog!.coming === 'noSides' || otherDog!.line.includes('waiting for you')) {
    const ways = Object.keys(exits).filter(exit => directions.includes(exit) && exit !== otherDog!.direction && exit !== carBlocks && exit !== tooScared);
    assert.ok(ways.length, `nowhere to go from ${game.getScene().id}`);
    run(game, ways.find(way => way === heading) ?? ways[0]);
  } else {
    run(game, 'wait');
  }
}

// Three that Dogen freaks out about, each starting anywhere on a route.
function threeFreakouts(random: () => number): NpcStart[] {
  const roll = <T>(list: readonly T[]) => list[Math.floor(random() * list.length)];
  const sides: Record<string, string[]> = { figwood: ['south', 'north'], lotus: ['west', 'east'], trail: ['downhill', 'uphill'] };
  return (['husky', 'corgi', 'tallMan'] as const).map(kind => {
    const route = roll(['trail', 'street'] as const);
    const room = roll(npcContent.routes[route].rooms);
    const { road, singleTrack } = (roomContent.rooms as any)[room];
    return { kind, route, room, step: roll([1, -1] as const), side: road && !singleTrack ? roll(sides[road]) : undefined };
  });
}

// The one exception is while Dogen has stopped to sniff or play: he won't get
// out of the way (Mike, 2026-12-23).
//
// Wander at random until one Dogen freaks out about is this close, then keep
// away from it.
for (const reactAt of [2, 1]) {
  for (const three of [false, true]) {
    test(`Dogen is never trapped: you can always keep away, starting ${reactAt === 2 ? 'two stops' : 'one stop'} away, ${three ? 'with three to avoid' : 'on an ordinary walk'}`, () => {
      let sightings = 0;
      for (const seed of manySeeds) {
        const random = seededRandom(seed + 1000);
        const starts = three ? threeFreakouts(random) : [];
        // Half the walks have the way south from the stop shut by the dogs on
        // the corner, and half have it open.
        const game = seed % 2 ? newGameWithNpcs(seed, ...starts) : newScaryGame(seed, three ? starts : undefined);
        run(game, ...toStreet);
        for (let i = 0; i < 300; i++) {
          const before = game.getScene();
          const dog = dogOf(game);
          if (before.dogen.stop) {
            run(game, 'wait');
            continue;
          }
          if (dog && dog.distance <= reactAt) {
            sightings++;
            stayAway(game);
          } else if (dog) {
            // Not worried yet, but not walking into it either.
            run(game, 'wait');
          } else {
            const ways = Object.keys(before.exits);
            run(game, random() < 0.2 ? 'cross' : `go ${ways[Math.floor(random() * ways.length)]}`);
          }
          assert.ok(!dogOf(game)?.line.includes('right beside you'),
            `seed ${seed}, step ${i}: caught at ${game.getScene().id} from ${before.id}, after “${dog?.line}”`);
        }
      }
      assert.ok(sightings > 1000, `only ${sightings} sightings`);
    });
  }
}

test('two that Dogen freaks out about are never in sight at once, and nobody jumps', () => {
  for (const seed of manySeeds) {
    const random = seededRandom(seed + 2000);
    const game = newGameWithNpcs(seed, ...threeFreakouts(random));
    run(game, ...toStreet);
    const last = new Map<string, { room: string; turn: number }>();
    for (let i = 0; i < 200; i++) {
      const ways = [...Object.keys(game.getScene().exits).map(exit => `go ${exit}`), 'wait', 'cross'];
      run(game, ways[Math.floor(random() * ways.length)]);
      dogOf(game); // checks there's only one
      const { npcs, turns } = game.getScene();
      for (const { kind, room } of npcs) {
        const seen = last.get(kind);
        if (seen) {
          assert.ok(stopsBetween(seen.room, room) <= turns - seen.turn, `seed ${seed}: ${kind} from ${seen.room} to ${room}`);
        }
        last.set(kind, { room, turn: turns });
      }
    }
  }
});

// Walks from the foot of the walkway, one letter a stop, crossing for parked
// cars. Calls `look` after every command.
function walkRoute(game: Game, route: string, look: () => void) {
  for (const line of toStreet) {
    run(game, line);
    look();
  }
  walkOn(game, route, look);
}

function walkOn(game: Game, route: string, look: () => void) {
  const names: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };
  for (const way of route) {
    const from = game.getScene().id;
    // Calming Dogen can use up a few tries.
    for (let tries = 0; game.getScene().id === from; tries++) {
      assert.ok(tries < 5 * (calmingTurns + 1), `stuck at ${from}`);
      // Only waiting gets Dogen moving once he stops.
      while (game.getScene().dogen.stop) {
        run(game, 'wait');
        look();
      }
      if (game.getScene().carBlocks === names[way]) {
        run(game, 'cross');
        look();
      }
      run(game, way);
      look();
    }
  }
}

for (const [name, route] of [
  ['the loop, west first', 'wwwwnnneeeeessssswwwwww'],
  ['the loop, east first', 'eeeeeennnnnwwwwwssseeee'],
  ['the chicken coop and back', 'eeeeeesssnnnwwwwww'],
]) {
  test(`every walk meets someone Dogen freaks out about: ${name}`, () => {
    const firsts = new Set<number>();
    for (const seed of manySeeds) {
      const game = newGameWithNpcs(seed);
      let first: number | undefined;
      const last = new Map<string, { room: string; turn: number }>();
      walkRoute(game, route, () => {
        const otherDog = dogOf(game);
        const { turns } = game.getScene();
        if (!otherDog) {
          return;
        }
        if (otherDog.coming || otherDog.distance === 0) {
          first ??= turns;
        }
        // It never turns up somewhere it couldn't have walked to.
        const seen = last.get(otherDog.kind);
        if (seen) {
          assert.ok(stopsBetween(seen.room, otherDog.room) <= turns - seen.turn, `seed ${seed}: ${seen.room} to ${otherDog.room}`);
        }
        last.set(otherDog.kind, { room: otherDog.room, turn: turns });
      });
      assert.ok(first !== undefined, `seed ${seed} never met one`);
      firsts.add(first);
    }
    assert.ok(firsts.size > 5, 'it shows up at different times from walk to walk');
  });
}

// The fewest stops between two rooms.
function stopsBetween(from: string, to: string): number {
  const all: Record<string, { exits: Record<string, string>; exitsFromSide?: Record<string, Record<string, string>> }> = roomContent.rooms as any;
  const found = new Map([[from, 0]]);
  for (const [room, steps] of found) {
    for (const exits of [all[room].exits, ...Object.values(all[room].exitsFromSide ?? {})]) {
      Object.values(exits).filter(next => !found.has(next)).forEach(next => found.set(next, steps + 1));
    }
  }
  return found.get(to)!;
}

test('each calming line for the turns in play gets its chance', () => {
  const seen = new Set<string>();
  for (const seed of manySeeds) {
    const game = newGameWithNpcs(seed, { kind: 'husky', route: 'street', room: 'figwoodWest3', step: 1, side: 'south' });
    if (run(game, ...toStreet)[0] === text.tooClose) {
      for (let left = calmingTurns; left > 0; left--) {
        seen.add(run(game, 'wait')[0]);
      }
    }
  }
  const lines = Array.from({ length: calmingTurns }, (_, i) => calmingLines(i + 1)).flat();
  assert.deepEqual([...seen].sort(), [...new Set(lines)].sort());
});

test('while you calm Dogen the dog never comes back at him, and you always get to act afterward', () => {
  let meetings = 0;
  for (const seed of manySeeds) {
    const game = newGameWithNpcs(seed);
    const random = seededRandom(seed);
    run(game, ...toStreet);
    for (let i = 0; i < 300; i++) {
      const ways = [...Object.keys(game.getScene().exits), 'wait'];
      const way = ways[Math.floor(random() * ways.length)];
      const replies = run(game, way === 'wait' ? way : `go ${way}`);
      if (replies.some(reply => reply.includes('Dogen freaks out'))) {
        meetings++;
        const { turns } = game.getScene();
        for (let left = calmingTurns; left > 0; left--) {
          const replies = run(game, 'wait');
          // The off-leash dog's owner may have something to add.
          assert.ok(calmingLines(left).some(line => replies[0].startsWith(line)), `seed ${seed}, step ${i}`);
          assert.ok(!replies.some(reply => reply.includes('Dogen freaks out')));
        }
        assert.equal(game.getScene().turns, turns + calmingTurns);
        assert.notEqual(dogOf(game)?.distance === 0 && dogOf(game)!.line.includes('right beside'), true, 'they have moved on');
      }
    }
  }
  assert.ok(meetings > 100, `only ${meetings} meetings`);
});

test('each walk has one to three that Dogen freaks out about, three rarely, and at least one he ignores', () => {
  const seen = new Set<NpcKind>();
  let surprises = 0;
  const walks: Record<number, number> = { 1: 0, 2: 0, 3: 0 };
  const surprising: NpcKind[] = ['blackLab', 'malinois', 'mexicanHairless'];
  for (const seed of manySeeds) {
    const cast = castOf(seed);
    const count = cast.filter(kind => freakouts.includes(kind)).length;
    walks[count]++;
    assert.equal(cast.length, Math.max(npcContent.out, count + 1));
    assert.ok(count >= 1 && count <= 3 && cast.some(kind => ignored.includes(kind)), `seed ${seed}: ${cast}`);
    // Someone has to be able to meet the player on the trail.
    assert.ok(cast.some(kind => freakouts.includes(kind) && !kinds[kind].routes), `seed ${seed}: ${cast}`);
    cast.forEach(kind => seen.add(kind));
    surprises += Number(cast.some(kind => surprising.includes(kind)));
  }
  assert.deepEqual([...seen].sort(), [...allKinds].sort(), 'everyone turns up on some walk');
  assert.ok(surprises > 15 && surprises < 90, `${surprises} of 300 walks have a surprise`);
  assert.ok(walks[1] > 90 && walks[2] > 90 && walks[3] > 10 && walks[3] < 50, JSON.stringify(walks));
});

// Everyone who turns up while the player wanders around the neighborhood.
function castOf(seed: number): NpcKind[] {
  const game = newGameWithNpcs(seed);
  const random = seededRandom(seed);
  const cast = new Set<NpcKind>();
  run(game, ...toStreet);
  for (let i = 0; i < 1500 && cast.size < npcContent.out + 1; i++) {
    const ways = Object.keys(game.getScene().exits);
    run(game, game.getScene().dogen.stop ? 'wait' : `go ${ways[Math.floor(random() * ways.length)]}`);
    game.getScene().npcs.forEach(({ kind }) => kind !== 'looseDog' && cast.add(kind));
  }
  return [...cast];
}

const at = (kind: NpcKind, side: string): Game => {
  for (const seed of manySeeds) {
    const game = newGameWithNpcs(seed, { kind, route: 'street', room: 'figwood009', step: -1, side });
    run(game, ...toStreet);
    if (game.getScene().npcs[0]?.distance === 2 && game.getScene().npcs[0].coming === (side === 'south' ? 'yourSide' : 'otherSide')) {
      return game;
    }
  }
  throw new Error('no walk has a clear street');
};

test('Dogen reacts to each kind the way Mike said', () => {
  for (const kind of allKinds) {
    const game = at(kind, 'south');
    const far = game.getScene().npcs[0].line;
    assert.doesNotMatch(far, /[{}]|Dogen/, 'you can see who it is, but not how Dogen will take it');
    run(game, 'wait');
    const [reply] = run(game, 'wait');
    run(game, 'w');
    if (freakouts.includes(kind)) {
      assert.match(reply, /^You wait a moment\. The .+ is too close\. Dogen freaks out\.$/);
      assert.equal(game.getScene().id, 'street', 'calming him takes a turn');
    } else {
      assert.match(reply, /^You wait a moment\. Dogen ignores the .+\.$/);
      assert.equal(game.getScene().id, 'figwoodWest1', 'nothing holds you up');
    }
    assert.doesNotMatch(reply, /[{}]/);
  }
});

test('the hat changes from walk to walk, stays the same during one, and shows from far away', () => {
  const hats = new Set<string>();
  for (const seed of manySeeds) {
    const game = newGameWithNpcs(seed);
    const seen = new Set<string>();
    run(game, ...toStreet);
    walkOn(game, 'wwwwnnneeeeessssswwwwww', () => {
      for (const { kind, line } of game.getScene().npcs.filter(npc => npc.kind === 'tallMan')) {
        seen.add(/^A tall man in (.+?) is /.exec(line)![1]);
        assert.ok(run(game, 'x tall man')[0].includes([...seen][0]), kind);
      }
    });
    assert.ok(seen.size < 2);
    seen.forEach(hat => hats.add(hat));
  }
  assert.deepEqual([...hats].sort(), [...npcContent.hats].sort());
});

test('dogs, people and the turkey each have a mark on the map', () => {
  for (const [kind, mark] of [['pug', 'd'], ['oldWoman', 'p'], ['cyclist', 'p'], ['turkey', 't']] as const) {
    const game = at(kind, 'south');
    run(game, 'wait');
    assert.match(drawn(game), new RegExp(`@═[^\\n]*${mark}`));
  }
});

test('examining someone takes any part of their name, and asks when two answer to it', () => {
  const start = { route: 'street', room: 'drivewayMouth', step: -1 } as const;
  const game = newGameWithNpcs(1, { ...start, kind: 'largePoodle', side: 'south' }, { ...start, kind: 'smallPoodle', side: 'north' });
  run(game, 'leash dogen', 'open door', 'n', 'n');
  assert.equal(game.getScene().npcs.length, 2);
  assert.match(run(game, 'x poodle')[0], /^Which do you mean: the large poodle or the small poodle\?$/);
  assert.match(run(game, 'x small poodle')[0], /loaf of bread/);
  assert.match(run(game, 'x dog')[0], /^Which do you mean/);
});

test('breeds keep their capitals when the game asks which one', () => {
  const start = { route: 'street', room: 'drivewayMouth', step: -1 } as const;
  const game = newGameWithNpcs(1, { ...start, kind: 'germanShepherd', side: 'south' }, { ...start, kind: 'shihTzu', side: 'north' });
  run(game, 'leash dogen', 'open door', 'n', 'n');
  assert.match(run(game, 'x dog')[0], /^Which do you mean: the German shepherd dog or the Shih Tzu dog\?$/);
});

// These check that a typo in the file stops the game with a message that
// says what to fix.
function broken(edit: (npcs: any) => void) {
  const npcs = structuredClone(npcContent);
  edit(npcs);
  return () => loadNpcs(npcs);
}

test('a broken edit to npcs.yaml is caught', () => {
  assert.doesNotThrow(() => loadNpcs());
  assert.throws(broken(d => { d.routes.trail.rooms[1] = 'plonk'; }), /goes through “plonk”, which is not a room/);
  assert.throws(broken(d => { d.routes.street.rooms.splice(3, 1); }), /from figwoodWest2 to street, which is not next door/);
  assert.throws(broken(d => { d.routes.street.after = 'up'; }), /carries on “up”/);
  assert.throws(broken(d => { d.awayTurns = 0; }), /awayTurns is 0/);
  assert.throws(broken(d => { delete d.calming[2]; }), /calming has no line for when 2 turns are left/);
  assert.throws(broken(d => { d.out = 1; }), /out is 1/);
  assert.throws(broken(d => { d.hats = []; }), /at least one hat/);
  assert.throws(broken(d => { d.freakouts[0] = 5; }), /freakouts needs whole numbers of 1 or more/);
  assert.throws(broken(d => { d.kinds.pug.reaction = 'bark'; }), /pug has reaction “bark”/);
  assert.throws(broken(d => { d.kinds.cyclist.routes = ['creek']; }), /cyclist takes route “creek”/);
  assert.throws(broken(d => { d.kinds.pug.who = 'the pug'; }), /Start it with a or an/);
});
