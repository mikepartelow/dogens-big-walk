// Dogen stopping on the walk: to sniff and mark, to lunge at a lizard or a
// snake, and to dance with a stick. Only waiting gets him moving again, or now and then a
// waved stick.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import sightingContent from '../content/generated/sightings.json' with { type: 'json' };
import { loadDogen, loadSightings } from '../game.ts';
import { describeRoom, helpText, runCommand } from '../commands.ts';
import { newGame, newGameWithNpcs, newGameWithStops, type Game } from './helpers.ts';

const { stops, distract } = dogenContent;
const { sniff, lizard, snake, salamander, stick } = stops;
const manySeeds = Array.from({ length: 200 }, (_, i) => i + 1);
const toStreet = ['leash dogen', 'open door', 'n', 'n', 'n'];
const loop = 'wwwwnnneeeeessssswwwwww';

// Types the lines and returns the replies to the last one.
function run(game: Game, ...lines: string[]): string[] {
  return lines.map(line => runCommand(game, line).replies).at(-1)!;
}

const stopOf = (game: Game) => game.getScene().dogen.stop;

function roomLines(game: Game): string[] {
  const room = describeRoom(game);
  return room.kind === 'room' ? room.lines : [];
}

// Walks the route a letter at a time, waiting for Dogen whenever he stops.
// `stopped` is called as each stop begins, with the replies, and can play some
// of it. Returns what the player read on the way.
function walkWith(game: Game, route: string, stopped: (replies: string[]) => void = () => {}): string[] {
  const read: string[] = [];
  const type = (line: string) => {
    const before = stopOf(game);
    const replies = run(game, line);
    read.push(...replies);
    if (!before && stopOf(game)) {
      stopped(replies);
    }
    for (let i = 0; stopOf(game); i++) {
      assert.ok(i < 12, 'patience always works');
      read.push(...run(game, 'wait'));
    }
  };
  toStreet.forEach(type);
  const names: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };
  for (const way of route) {
    const from = game.getScene().id;
    for (let i = 0; game.getScene().id === from; i++) {
      assert.ok(i < 10, `stuck at ${from}`);
      if (game.getScene().carBlocks === names[way]) {
        type('cross');
      }
      type(way);
    }
  }
  return read;
}

// The first walk where Dogen stops for this, at the moment he does.
function stoppedFor(kind: 'sniff' | 'lizard' | 'snake' | 'stick'): Game {
  for (const seed of manySeeds) {
    const game = newGameWithStops(seed);
    try {
      walkWith(game, loop, () => {
        if (stopOf(game)!.kind === kind) {
          throw game;
        }
      });
    } catch (thrown) {
      if (thrown === game) {
        return game;
      }
      throw thrown;
    }
  }
  throw new Error(`he never stops for ${kind}`);
}

test('Dogen dances with a stick once on every walk around the loop, always on a street', () => {
  for (const seed of manySeeds) {
    const game = newGameWithStops(seed);
    let dances = 0;
    walkWith(game, loop, replies => {
      if (stopOf(game)!.kind === 'stick') {
        dances++;
        assert.ok(replies.includes(stick.start));
        assert.match(game.getScene().road!, /figwood|lotus/);
        assert.equal(run(game, 'x stick')[0], stick.detail);
      }
    });
    assert.equal(dances, 1, `seed ${seed}`);
  }
});

test('he sniffs, marks, sniffs that too and lunges at lizards and snakes, a few times a walk', () => {
  const counts = { sniff: 0, lizard: 0, snake: 0, salamander: 0, stick: 0, stare: 0 };
  let marks = 0;
  let again = 0;
  for (const seed of manySeeds) {
    const game = newGameWithStops(seed);
    const read = walkWith(game, loop, () => counts[stopOf(game)!.kind]++);
    marks += read.filter(line => /Dogen marks /.test(line)).length;
    again += read.filter(line => line.includes(sniff.again)).length;
    assert.ok(!read.some(line => /[{}]/.test(line)), 'every line is filled in');
  }
  const perWalk = (counts.sniff + counts.lizard + counts.snake + counts.stick) / manySeeds.length;
  assert.ok(perWalk > 2 && perWalk < 6, `${perWalk} stops a walk`);
  assert.ok(counts.sniff > counts.lizard && counts.lizard > 0 && counts.sniff > counts.snake && counts.snake > 0, JSON.stringify(counts));
  assert.ok(marks > again && again > 0 && marks < counts.sniff);
});

for (const kind of ['sniff', 'lizard', 'snake', 'stick'] as const) {
  test(`nothing but waiting gets him moving: ${kind}`, () => {
    const game = stoppedFor(kind);
    run(game, 'take ball');
    const { id, side, turns } = game.getScene();
    const { doing } = stopOf(game)!;
    const { wont } = stops[kind];
    assert.ok(roomLines(game).includes(doing));
    assert.equal(run(game, 'x dogen')[0], doing);
    const ways = Object.keys(game.getScene().exits);
    for (const line of [...ways.map(way => `go ${way}`), ...(side ? ['cross'] : [])]) {
      assert.equal(run(game, line)[0], `${stops.pushing} ${wont}`, line);
    }
    assert.equal(run(game, 'say his name')[0], `${distract.name} ${wont}`);
    assert.equal(run(game, 'pull leash')[0], `${distract.leash} ${wont}`);
    const scene = game.getScene();
    assert.deepEqual([scene.id, scene.side, scene.turns, scene.dogen.mood], [id, side, turns, 0], 'none of that takes a turn');
    assert.equal(stopOf(game)!.doing, doing);
    let last = '';
    while (stopOf(game)) {
      last = run(game, 'wait')[0];
    }
    assert.equal(last, `You wait a moment. ${kind === 'stick' ? stick.done : stops.ready}`);
    assert.ok(!roomLines(game).includes(doing));
    assert.ok(game.getScene().turns > turns);
  });
}

test('snakes cross the trail in the preserve and nowhere else, and never upset Dogen', () => {
  const rooms = new Set<string>();
  for (const seed of manySeeds) {
    const game = newGameWithStops(seed);
    walkWith(game, loop, replies => {
      if (stopOf(game)!.kind === 'snake') {
        const { id, dogen } = game.getScene();
        rooms.add(id);
        assert.ok(replies.includes(snake.start));
        assert.deepEqual([dogen.mood, dogen.calming], [0, 0]);
      }
    });
  }
  assert.deepEqual([...rooms].sort(), [...snake.rooms].sort());
});

test('the snake can be examined in any natural words until Dogen moves on', () => {
  const game = stoppedFor('snake');
  for (const line of ['x snake', 'x the snake', 'examine snake', 'examine the snake', 'look at snake', 'look at the snake']) {
    assert.equal(run(game, line)[0], snake.detail, line);
  }
  while (stopOf(game)) {
    run(game, 'wait');
  }
  assert.equal(run(game, 'x snake')[0], 'You can’t see that here.');
});

test('you can pick up the stick once he drops it, and wave it', () => {
  const { visibleText, takeText, carriedDetail } = objectContent.portable['short stick'];
  const game = stoppedFor('stick');
  assert.equal(run(game, 'take stick')[0], stick.holding);
  while (stopOf(game)) {
    run(game, 'wait');
  }
  assert.ok(roomLines(game).includes(visibleText));
  assert.equal(run(game, 'take stick')[0], takeText);
  assert.ok(!roomLines(game).includes(visibleText));
  assert.equal(run(game, 'x stick')[0], carriedDetail);
  assert.equal(run(game, 'i')[0], 'You are carrying one leash and a short stick.');
  assert.match(helpText(game), /wave stick/);
  assert.equal(run(game, 'wave stick')[0], distract.stick);
  assert.equal(run(game, 'take stick')[0], 'You already have the short stick.');
});

test('a freakout in the middle of a dance leaves the stick there too, and the plank keeps its own', () => {
  let interrupted = 0;
  for (const seed of manySeeds) {
    const game = newGameWithNpcs(seed);
    run(game, ...toStreet);
    for (let i = 0; i < 40; i++) {
      const dancing = stopOf(game)?.kind === 'stick';
      run(game, stopOf(game) || game.getScene().dogen.calming ? 'wait' : ['e', 'w'][(seed + (i >> 2)) % 2]);
      if (dancing && game.getScene().dogen.calming) {
        interrupted++;
        assert.ok(game.getScene().looseItems.some(({ name }) => name === 'short stick'));
        break;
      }
    }
  }
  assert.ok(interrupted > 0);
  for (const seed of manySeeds.slice(0, 40)) {
    const game = newGameWithStops(seed);
    walkWith(game, 'eeeewwwwwwwwn', () => {
      if (stopOf(game)!.kind === 'stick') {
        while (stopOf(game)) {
          run(game, 'wait');
        }
        run(game, 'take stick');
      }
    });
    assert.equal(run(game, 'take stick')[0], 'You pick up the stick.');
    assert.equal(run(game, 'i')[0], 'You are carrying one leash, a stick, and a short stick.');
  }
});

test('the ball and the stick can be tried on him once you have them, and the ball never works', () => {
  const game = newGameWithStops(1);
  assert.equal(run(game, 'squeak ball')[0], distract.noBall);
  assert.equal(run(game, 'wave stick at dogen')[0], distract.noStick);
  // Down the driveway for the ball, then to the plank for the stick.
  let tried = 0;
  for (const seed of manySeeds.slice(0, 40)) {
    const walk = newGameWithStops(seed);
    walkWith(walk, 'es');
    run(walk, 'take ball');
    const { wont } = sniff;
    assert.equal(run(walk, 'squeak ball')[0], distract.ball);
    assert.match(helpText(walk), /squeak ball/);
    const names: Record<string, string> = { n: 'north', w: 'west' };
    for (const way of 'nwwwwwn') {
      for (const from = walk.getScene().id; walk.getScene().id === from;) {
        if (walk.getScene().carBlocks === names[way]) {
          run(walk, 'cross');
        }
        run(walk, way);
        if (stopOf(walk)?.kind === 'sniff') {
          tried++;
          assert.equal(run(walk, 'squeak the ball at dogen')[0], `${distract.ball} ${wont}`);
        }
        while (stopOf(walk)) {
          run(walk, 'wait');
        }
      }
    }
    run(walk, 'take stick');
    assert.equal(run(walk, 'wave the stick at him')[0], distract.stick);
    assert.match(helpText(walk), /wave stick/);
  }
  assert.ok(tried > 0);
});

test('waving a stick sometimes gets him going again, but only the first wave of each stop can', () => {
  let worked = 0;
  let failed = 0;
  for (const seed of manySeeds) {
    const game = newGameWithStops(seed);
    let hasStick = false;
    walkWith(game, 'eeeewwwwwwww', () => {
      const stop = stopOf(game)!;
      if (!hasStick) {
        // The first stick is the one he drops.
        if (stop.kind === 'stick') {
          while (stopOf(game)) {
            run(game, 'wait');
          }
          run(game, 'take stick');
          hasStick = true;
        }
        return;
      }
      const { turns } = game.getScene();
      const [reply] = run(game, 'wave stick');
      assert.equal(game.getScene().turns, turns, 'it’s free');
      if (stopOf(game)) {
        failed++;
        for (let i = 0; i < 20; i++) {
          assert.equal(run(game, 'wave stick')[0], reply);
        }
        assert.deepEqual(stopOf(game), stop);
      } else {
        worked++;
        assert.equal(reply, `${distract.stick} ${stops.ready}`);
      }
    });
  }
  const rate = worked / (worked + failed);
  assert.ok(worked + failed > 100 && rate > 0.2 && rate < 0.46, `${worked} of ${worked + failed}`);
});

test('every way of saying it tries something on him', () => {
  const game = newGame();
  run(game, 'leash dogen');
  for (const line of ['dogen', 'dogen!', 'come on, dogen', 'say dogen', 'say “dogen”', 'say his name', 'call dogen', 'call his name', 'call out to him', 'talk to dogen']) {
    assert.equal(run(game, line)[0], `${distract.name} ${distract.looks}`, line);
  }
  for (const line of ['pull leash', 'tug on the leash', 'pull dogen', 'tug', 'drag him']) {
    assert.equal(run(game, line)[0], `${distract.leash} ${distract.looks}`, line);
  }
  for (const line of ['squeak ball', 'squeeze the squeaky ball', 'squeak the rubber squeaky ball at dogen']) {
    assert.equal(run(game, line)[0], distract.noBall, line);
  }
  for (const line of ['wave stick', 'shake the stick at dogen', 'wave the stick around']) {
    assert.equal(run(game, line)[0], distract.noStick, line);
  }
});

test('pulling the leash needs Dogen on it and the leash in hand', () => {
  const game = newGame();
  assert.equal(run(game, 'pull leash')[0], dogenContent.leash.notOn);
  run(game, 'leash dogen', 'open door', 'n', 'n', 'n', 'e', 'e', 'hang leash on library');
  assert.equal(run(game, 'pull leash')[0], dogenContent.leash.noLeash);
});

test('the lizard at 008 is there until Dogen gets to that side', () => {
  const sunningText = sightingContent.neighbors.find(({ lungeFrom }) => lungeFrom)!.text;
  let lunges = 0;
  for (const seed of manySeeds) {
    const game = newGameWithStops(seed);
    walkWith(game, '');
    const there = game.getScene().description.includes(sunningText);
    const [first, second] = run(game, 'cross');
    const lunged = [first, second].includes(lizard.sunning);
    assert.equal(lunged, there, `seed ${seed}`);
    if (lunged) {
      lunges++;
      assert.ok(!game.getScene().description.includes(sunningText));
      assert.equal(run(game, 'x lizard')[0], 'You can’t see that here.');
      while (stopOf(game)) {
        run(game, 'wait');
      }
      assert.ok(!run(game, 'cross', 'cross').includes(lizard.sunning), 'only once');
    }
  }
  assert.ok(lunges > 0);
});

test('he’s likelier to sniff where a dog has just been', () => {
  const freshLine = /A dog must have just peed there/;
  let followed = 0;
  let sniffed = 0;
  for (const seed of manySeeds) {
    // A pug, which he ignores, going west along the player's side ahead of them.
    const game = newGameWithStops(seed, { kind: 'pug', route: 'street', room: 'street', step: -1, side: 'south' });
    const read = walkWith(game, 'wwww');
    followed++;
    sniffed += read.some(line => freshLine.test(line)) ? 1 : 0;
    assert.ok(!walkWith(newGameWithStops(seed), 'wwww').some(line => freshLine.test(line)), 'not with no dogs out');
  }
  assert.ok(sniffed > followed / 3, `${sniffed} of ${followed}`);
});

test('someone can walk up while he’s stopped, and then he freaks out and forgets it', () => {
  let caught = 0;
  for (const seed of manySeeds) {
    const game = newGameWithNpcs(seed);
    run(game, ...toStreet);
    for (let i = 0; i < 80; i++) {
      const stopped = stopOf(game);
      const replies = run(game, stopped || game.getScene().dogen.calming ? 'wait' : ['e', 'w', 'n', 's'][(seed + i * 7) % 4]);
      if (replies.some(reply => reply.includes('Dogen freaks out'))) {
        assert.equal(stopOf(game), undefined);
        assert.equal(game.getScene().dogen.mood, 10);
        caught += stopped ? 1 : 0;
      }
    }
  }
  assert.ok(caught > 0);
});

test('someone he ignores while he’s stopped comes after what he’s doing, and reads well', () => {
  const lines = new Set<string>();
  for (const seed of manySeeds) {
    // Coming up behind them, from a little further back each time.
    for (const room of ['figwood003', 'figwood005', 'figwood007', 'figwood009'] as const) {
      const game = newGameWithStops(seed, { kind: 'mexicanHairless', route: 'street', room, step: -1, side: 'south' });
      walkWith(game, 'wwww').forEach(line => lines.add(line));
    }
  }
  const met = [...lines].filter(line => line.includes('ignores the'));
  assert.ok(met.includes(`You wait a moment. ${sniff.again} He ignores the Mexican hairless.`), met.join('\n'));
  for (const line of met) {
    assert.match(line, /(Dogen|He) ignores the Mexican hairless\.$/);
    assert.doesNotMatch(line, /(^|[.!?]”? )Dogen [^.!?]*[.!?] Dogen ignores/, 'his name doesn’t start two sentences in a row');
    assert.doesNotMatch(line, /Neither does [^.]*\. He ignores/, 'it’s Dogen who ignores the dog, not the bush');
  }
});

test('Dogen pounces at the salamander the first time he’s in the garage, and only then', () => {
  const lengths = new Set<number>();
  for (const seed of manySeeds) {
    const game = newGameWithStops(seed);
    assert.deepEqual(run(game, 'leash dogen', 'go garage'), [salamander.start, 'Garage']);
    assert.deepEqual([stopOf(game)!.kind, stopOf(game)!.doing], ['salamander', salamander.doing]);
    assert.ok(roomLines(game).includes(salamander.doing));
    for (const line of ['north', 'go entryway']) {
      assert.equal(run(game, line)[0], `${stops.pushing} ${salamander.wont}`, line);
    }
    let waits = 0;
    let last = '';
    while (stopOf(game)) {
      last = run(game, 'wait')[0];
      waits++;
    }
    lengths.add(waits);
    assert.equal(last, `You wait a moment. ${stops.ready}`);
    assert.deepEqual(run(game, 'go entryway', 'go garage'), ['Garage'], 'only once');
    assert.equal(stopOf(game), undefined);
  }
  assert.deepEqual([...lengths].sort(), [salamander.least, salamander.most]);
});

test('the salamander is there for whoever comes home by the garage too', () => {
  const game = newGameWithStops(1);
  run(game, ...toStreet, 'e');
  while (stopOf(game)) {
    run(game, 'wait');
  }
  assert.deepEqual(run(game, 's', 's'), [salamander.start, 'Garage']);
});

test('the salamander and the crack can be examined in natural words until Dogen moves on', () => {
  const game = newGameWithStops(1);
  run(game, 'leash dogen', 'go garage');
  for (const [detail, names] of [[salamander.detail, ['salamander']], [salamander.crack, ['crack', 'wall', 'crack in the wall']]] as const) {
    for (const name of names) {
      for (const line of [`x ${name}`, `x the ${name}`, `examine ${name}`, `look at the ${name}`, `inspect the ${name}`]) {
        assert.equal(run(game, line)[0], detail, line);
      }
    }
  }
  while (stopOf(game)) {
    run(game, 'wait');
  }
  assert.equal(run(game, 'x salamander')[0], 'You can’t see that here.');
});

test('he never stops at home, but for the salamander', () => {
  for (const seed of manySeeds) {
    const game = newGameWithStops(seed);
    for (const line of ['leash dogen', 'go garage', 'n', 's', 'go entryway', 'open door', 'n', 'n', 's', 's']) {
      run(game, line);
      if (stopOf(game)) {
        assert.equal(stopOf(game)!.kind, 'salamander');
      }
      while (stopOf(game)) {
        run(game, 'wait');
      }
    }
  }
});

test('a broken edit to the stops is caught', () => {
  function broken(edit: (dogen: any) => void) {
    const dogen = structuredClone(dogenContent);
    edit(dogen);
    return () => loadDogen(dogen);
  }
  assert.throws(broken(d => { d.stops.chance = 20; }), /stops.chance is 20/);
  assert.throws(broken(d => { d.stops.sniff.dislikesDogs = 9; }), /sniff.dislikesDogs is 9/);
  assert.throws(broken(d => { d.stops.sniff.most = 0; }), /sniff goes from 1 to 0/);
  assert.throws(broken(d => { d.stops.stick.after = [5, 3]; }), /stick.after goes from 5 to 3/);
  assert.throws(broken(d => { d.stops.stick.more = []; }), /stick needs at least one line/);
  assert.throws(broken(d => { d.stops.lizard.rooms = ['pond']; }), /“pond”, which is not a room/);
  assert.throws(broken(d => { d.stops.snake.rooms = ['pond']; }), /“pond”, which is not a room/);
  assert.throws(broken(d => { d.stops.salamander.room = 'pond'; }), /“pond”, which is not a room/);
  assert.throws(broken(d => { d.stops.snake.weight = 0; }), /snake each need a weight/);
  assert.throws(broken(d => { d.stops.sniff.spots.ridge = { north: ['a bush'] }; }), /something to sniff on side “north”/);
  assert.throws(broken(d => { d.stops.sniff.spots.ridge = { any: ['bush'] }; }), /Start it with a, an or the/);
  const sightings = structuredClone(sightingContent) as any;
  sightings.neighbors.find((neighbor: any) => neighbor.lungeFrom).lungeFrom = 'up';
  assert.throws(() => loadSightings(sightings), /lungeFrom “up”/);
});
