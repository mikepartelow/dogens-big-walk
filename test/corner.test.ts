// The scary corner: three big dogs behind the fence at 009 that nobody sees,
// someone in the house who keeps yelling one's name, a way south that Dogen is
// too scared to go, and the lost toy in the preserve that settles it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import cornerContent from '../content/generated/corner.json' with { type: 'json' };
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import { createGame, loadCorner, loadMap } from '../game.ts';
import { runCommand } from '../commands.ts';
import { MAP_REACH, renderMap } from '../minimap.ts';
import { gameAt, leaveHome, newScaryGame, routes, seededRandom, seeds, walk, type Game } from './helpers.ts';

const { give, refusal, toys, toyRooms, heardFrom, names, breeds } = cornerContent;
const manySeeds = Array.from({ length: 200 }, (_, i) => i + 1);
type Exit = Parameters<typeof walk>[1];

const say = (game: Game, line: string) => runCommand(game, line).replies[0];
const toStop: Exit[] = Array(6).fill('east');
// Around the loop from the foot of the walkway, west first, and back to the stop.
const loopToStop: Exit[] = [...Array(4).fill('west'), ...Array(3).fill('north'), ...Array(5).fill('east'), ...Array(5).fill('south')];

// A walk with nobody else out, at the foot of the walkway.
function quietWalk(seed: number): Game {
  const game = newScaryGame(seed, []);
  leaveHome(game);
  return game;
}

const yellIn = (text: string) => /A man in the house yells out into the yard, “([A-Z]+)! (.+?)”/.exec(text)?.slice(1, 3);

const toyHere = (game: Game) => game.getScene().looseItems.find(item => toys.some(({ toy }) => toy.endsWith(item.name)));

// Around the loop to the stop, on the fence's side, picking up the toy on the
// way. Returns the toy and the name on it.
function withToy(seed: number): { game: Game; toy: string; name: string; room: string; seed: number } {
  const game = quietWalk(seed);
  let toy = '';
  let name = '';
  let room = '';
  for (const exit of loopToStop) {
    walk(game, exit);
    const found = toyHere(game);
    if (found) {
      room = game.getScene().id;
      toy = found.name;
      name = names.find(name => found.description.includes(name.toUpperCase()))!;
      assert.equal(say(game, `take ${toy}`), `You pick up the ${toy}.`);
    }
  }
  assert.ok(toy && name, `seed ${seed}: no toy on the loop`);
  if (game.getScene().side !== 'south') {
    game.act({ type: 'cross' });
  }
  assert.equal(game.getScene().id, 'stop');
  return { game, toy, name, room, seed };
}

// A walk where the toy is this one.
function walkWith(toy: string) {
  for (const seed of manySeeds) {
    const found = withToy(seed);
    if (found.toy === toy) {
      return found;
    }
  }
  throw new Error(`no walk has the ${toy}`);
}

test('three big dogs are heard wherever the corner is near, each by its own bark, and never seen', () => {
  const drawn = new Set<string>();
  for (const seed of seeds) {
    for (const roomId of routes().keys()) {
      const { description } = gameAt(seed, roomId).getScene();
      const barks = Object.values(breeds).filter(bark => description.includes(bark));
      assert.equal(barks.length, heardFrom.includes(roomId) ? 3 : 0, roomId);
      barks.forEach(bark => drawn.add(bark));
    }
  }
  assert.equal(drawn.size, Object.keys(breeds).length);
});

test('someone yells the same name every time you’re near, and it changes from walk to walk', () => {
  const heard = new Set<string>();
  for (const seed of manySeeds) {
    const game = quietWalk(seed);
    const yells: string[][] = [];
    for (const exit of [...toStop, 'east', 'west', 'west', 'west', 'east'] as Exit[]) {
      // Whichever way they get there, the player reads it in the replies.
      if (game.getScene().carBlocks === exit) {
        say(game, 'cross');
      }
      const { replies } = runCommand(game, exit);
      const yell = yellIn(replies.join(' '));
      assert.equal(Boolean(yell), heardFrom.includes(game.getScene().id), `${game.getScene().id}: ${replies}`);
      if (yell) {
        yells.push(yell);
      }
    }
    assert.equal(new Set(yells.map(([name]) => name)).size, 1);
    assert.ok(new Set(yells.map(([, line]) => line)).size > 1, 'they yell different things');
    heard.add(yells[0][0]);
  }
  assert.equal(heard.size, names.length);
});

test('Dogen won’t go south from the stop, on either side of Lotus Lane, however you say it', () => {
  for (const seed of seeds) {
    const game = quietWalk(seed);
    walk(game, ...toStop);
    for (const across of [false, true]) {
      if (across) {
        walk(game, 'east');
      }
      const { id, turns } = game.getScene();
      for (const line of ['south', 's', 'go south', 'go coop', 'go to the chickens']) {
        const reply = say(game, line);
        assert.ok(reply.startsWith(refusal) && yellIn(reply), `${line} at ${id}: ${reply}`);
      }
      assert.deepEqual([game.getScene().id, game.getScene().turns], [id, turns]);
    }
  }
});

test('the toy is in the preserve, with that name on it, and every toy, name and place comes up', () => {
  const seen = { toys: new Set<string>(), names: new Set<string>(), rooms: new Set<string>() };
  for (const seed of manySeeds) {
    const { game, toy, name, room } = withToy(seed);
    assert.ok(toyRooms.includes(room));
    assert.equal(yellIn(say(game, 'listen'))![0], name.toUpperCase(), 'it’s the name he yells');
    assert.ok(game.getScene().inventory.some(item => item.includes(toy) && item.includes(name.toUpperCase())));
    assert.ok(game.inspectObject(toy).includes(name.toUpperCase()));
    seen.toys.add(toy);
    seen.names.add(name);
    seen.rooms.add(room);
  }
  assert.deepEqual([seen.toys.size, seen.names.size, seen.rooms.size], [toys.length, names.length, toyRooms.length]);
});

test('with their toy back the dogs go quiet, and the way south is open for the rest of the walk', () => {
  for (const seed of seeds) {
    const { game, toy, name } = withToy(seed);
    const { turns } = game.getScene();
    const reply = say(game, `throw ${toy} over the fence`);
    assert.ok(reply.startsWith(give.toy.replace('{the toy}', `the ${toy}`)), reply);
    assert.ok(reply.includes(name.toUpperCase()));
    assert.equal(game.getScene().turns, turns, 'it’s free');
    assert.ok(!game.getScene().inventory.some(item => item.includes(toy)));
    walk(game, 'south', 'south', 'south');
    assert.equal(game.getScene().id, 'coop');
    walk(game, 'north', 'north', 'north', 'west', 'east');
    assert.ok(game.getScene().description.includes(cornerContent.quiet));
    const [called, line] = yellIn(say(game, 'listen'))!;
    assert.equal(called, name.toUpperCase());
    assert.ok(cornerContent.praise.includes(line), 'the yelling goes on, kindly');
    walk(game, 'south');
    assert.equal(say(game, `give ${toy} to dogs`), give.given);
  }
});

test('every way of saying it gives each toy to the dogs', () => {
  for (const { toy: full, words } of toys) {
    const toy = full.replace(/^an? /, '');
    const last = toy.split(' ').at(-1)!;
    const probe = walkWith(toy);
    const name = probe.name.toLowerCase();
    const breed = probe.game.getScene().cornerDogs![1];
    const phrasings = [
      ...[toy, last, 'toy', 'dog toy', 'it', `${name}'s toy`, `${name}’s ${last}`, ...words].flatMap(word => [`give ${word} to the dogs`, `throw the ${word} over the fence`].map(line => line.replace('the it', 'it').replace(`the ${name}`, name))),
      ...['give', 'throw', 'toss', 'chuck', 'offer', 'return', 'hand', 'lob', 'feed', 'show'].flatMap(verb =>
        [`${verb} ${last} to dogs`, `${verb} the ${last} to the dogs`, `${verb} dogs ${last}`, `${verb} the dogs the ${last}`, `${verb} the dogs their ${last}`, `${verb} ${name} his ${last}`, `${verb} ${name} the ${last}`, `${verb} the ${last} to ${name}`]),
      `throw ${last}`, `throw the ${last}`, `give back the ${last}`, `give the ${last} back`, `return ${last}`, `give the ${last} back to ${name}`,
      `give the dog the ${last}`, `give the dog his ${last}`, `give ${last} to the dog`, `give the ${last} to the three big dogs`, `give the big dogs their ${last}`,
      `give the ${last} to them`, `give them the ${last}`, `give it to them`, `give it to ${name}`, `throw it over the fence to the dogs`, `throw the ${last} over the fence to ${name}`,
      `throw the ${last} to the dogs behind the fence`, `throw ${last} over`, `throw ${last} over fence`, `toss the ${last} into the yard`, `put the ${last} in the yard`, `drop the ${last} over the fence`,
      `push the ${last} under the fence`, `throw the ${last} at the dogs`, `throw the ${last} for the dogs`, `distract the dogs with the ${last}`, `distract ${name} with ${last}`,
      `give the ${breed} the ${last}`, `give the ${last} to the ${breed}`, `use ${last} on dogs`, `Give The ${last} To ${name}`,
    ];
    for (const phrasing of phrasings) {
      const { game } = withToy(probe.seed);
      const reply = say(game, phrasing);
      assert.ok(reply.startsWith(give.toy.replace('{the toy}', `the ${toy}`)), `${phrasing}: ${reply}`);
    }
  }
});

test('every way of saying it takes the toy', () => {
  for (const { toy: full, words } of toys) {
    const toy = full.replace(/^an? /, '');
    const { seed, name } = walkWith(toy);
    const last = toy.split(' ').at(-1)!;
    const own = name.toLowerCase();
    for (const thing of [toy, `the ${toy}`, last, `the ${last}`, 'toy', 'the toy', 'dog toy', `${own}'s ${last}`, `${own}’s toy`, `the dog's toy`, `the dogs' toy`, ...words]) {
      for (const line of [`take ${thing}`, `pick up ${thing}`, `pick ${thing} up`, `grab ${thing}`, `get ${thing}`]) {
        const game = quietWalk(seed);
        for (const exit of loopToStop) {
          if (!toyHere(game)) {
            walk(game, exit);
          }
        }
        assert.equal(say(game, line), `You pick up the ${toy}.`, line);
      }
    }
  }
});

test('nothing but their own toy will do', () => {
  const { game } = withToy(3);
  const ball = quietWalk(1);
  walk(ball, 'east', 'south');
  say(ball, 'take ball');
  walk(ball, 'north', ...toStop.slice(1));
  if (ball.getScene().side !== 'south') {
    ball.act({ type: 'cross' });
  }
  for (const line of ['give ball to dogs', 'throw the ball over the fence', 'throw the dogs the ball', 'throw the squeaky ball to the dogs']) {
    assert.equal(say(ball, line), give.ball, line);
  }
  assert.ok(ball.getScene().inventory.includes('a rubber squeaky ball'));
  assert.equal(say(ball, 'give the dog the ball'), dogenContent.give.ball, 'the dog is Dogen');
  assert.equal(say(ball, 'give rope to the dogs'), 'You don’t have that.');
  assert.ok(say(ball, 'south').startsWith(refusal));
  say(game, 'give toy to dogen');
  assert.ok(game.getScene().inventory.some(item => item.includes('that says')), 'Dogen gives it back');
  assert.ok(say(game, 'south').startsWith(refusal));
});

test('the fence has to be within reach', () => {
  const { game, toy } = withToy(1);
  say(game, 'cross');
  assert.equal(say(game, `give ${toy} to the dogs`), give.tooFar);
  walk(game, 'east');
  assert.equal(say(game, `throw ${toy} over the fence`), give.tooFar);
  walk(game, 'west', 'west');
  if (game.getScene().side !== 'south') {
    say(game, 'cross');
  }
  assert.equal(game.getScene().id, 'figwood009');
  assert.notEqual(say(game, `throw ${toy} over the fence`), give.tooFar);
  assert.ok(game.getScene().description.includes(cornerContent.quiet));
});

test('away from the corner there are no dogs to give it to, and the toy keeps to itself until you find it', () => {
  const game = quietWalk(1);
  for (const { toy } of toys) {
    assert.equal(say(game, `take ${toy.split(' ').at(-1)}`), 'There is nothing by that name you can take.');
  }
  const found = withToy(1);
  walk(found.game, 'north');
  assert.equal(say(found.game, `give ${found.toy} to ${found.name}`), 'You can’t see that here.');
  assert.ok(found.game.getScene().inventory.some(item => item.includes(found.toy)));
});

test('listening and looking at the corner', () => {
  const { game, name } = withToy(2);
  assert.match(say(game, 'listen'), new RegExp(`^Loud barking .*“${name.toUpperCase()}!`));
  for (const line of ['x dogs', 'look at the dogs', `x ${name}`, `examine ${game.getScene().cornerDogs![1]}`]) {
    assert.equal(say(game, line), cornerContent.examine.dogs, line);
  }
  assert.equal(say(game, 'x fence'), cornerContent.examine.fence);
  say(game, 'give toy to dogs');
  assert.equal(say(game, 'x dogs'), cornerContent.examine.dogsQuiet);
  assert.match(say(game, 'listen'), /^The barking at 009 has stopped/);
});

test('the fence shows on the map at the corner, before the player can get past it', () => {
  const game = quietWalk(1);
  walk(game, ...toStop);
  assert.match(renderMap(game.getMap(MAP_REACH)).join('\n'), /┼┼║║/);
});

test('the fence is one unbroken line on the map, from the stop to the end of the yard', () => {
  const { game } = withToy(1);
  say(game, 'give toy to dogs');
  walk(game, 'south', 'south');
  const map = renderMap(game.getMap(MAP_REACH));
  // A piece at the stop, then four lines for each stretch of the yard.
  const fenced = map.flatMap((line, row) => line.includes('┼┼') && !line.includes('╬') ? [row] : []);
  assert.deepEqual(fenced, Array.from({ length: 9 }, (_, i) => fenced[0] + i));
});

// Everything on at once, the way it's played: go around until the toy turns up,
// give it back, and get to the coop.
test('an ordinary walk can get past the corner', () => {
  let solved = 0;
  for (const seed of manySeeds) {
    const game = createGame(seededRandom(seed), undefined, { playerMood: false });
    say(game, 'leash dogen');
    say(game, 'open door');
    for (const exit of ['north', 'north', 'north', ...loopToStop, 'south', 'south', 'south'] as Exit[]) {
      // Down the east side of the bridge is the far side of the stop.
      while (game.getScene().id === 'stopEast') {
        say(game, game.getScene().dogen.stop ? 'wait' : 'west');
      }
      const from = game.getScene().id;
      for (let tries = 0; game.getScene().id === from; tries++) {
        assert.ok(tries < 60, `seed ${seed}: stuck going ${exit} from ${from}`);
        const { dogen, carBlocks, side, inventory } = game.getScene();
        if (toyHere(game)) {
          say(game, 'take toy');
        }
        if (dogen.stop) {
          say(game, 'wait');
        } else if (exit === 'south' && from === 'stop' && inventory.some(item => item.includes('that says'))) {
          say(game, side === 'south' ? 'throw toy over fence' : 'cross');
        } else {
          say(game, carBlocks === exit ? 'cross' : exit);
        }
      }
    }
    assert.equal(game.getScene().id, 'coop');
    solved++;
  }
  assert.equal(solved, manySeeds.length);
});

test('a broken edit to corner.yaml is caught', () => {
  const broken = (edit: (corner: any) => void) => {
    const corner = structuredClone(cornerContent);
    edit(corner);
    return () => loadCorner(corner);
  };
  assert.doesNotThrow(() => loadCorner());
  assert.throws(broken(c => { c.toyRooms.push('park'); }), /toyRooms names “park”, which is not a room/);
  assert.throws(broken(c => { c.fence.stop = 'west'; }), /fence is on side “west” of stop/);
  assert.throws(broken(c => { c.tooScared.stop = 'up'; }), /going up from stop, which is not an exit/);
  assert.throws(broken(c => { c.breeds = {}; }), /breeds needs at least three/);
  assert.throws(broken(c => { c.names = []; }), /names needs at least one/);
  assert.throws(broken(c => { c.barking = 'Woof.'; }), /barking needs \{dogs\}/);
  assert.throws(broken(c => { c.toys[0].tag = 'No name.'; }), /a chewed-up rope.*needs a look, and a tag with \{name\}/);
  assert.throws(() => loadMap(undefined, { ...objectContent.portable, stick: { inventoryLabel: 'a stick', cornerToy: true } }),
    /“stick” is placed in plank, but corner.yaml says where it can be/);
});
