// “He's friendly!” (Mike, 2026-12-25): the off-leash dog that comes once on every
// walk, whatever the player does about it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import friendlyContent from '../content/generated/friendly.json' with { type: 'json' };
import npcContent from '../content/generated/npcs.json' with { type: 'json' };
import playerContent from '../content/generated/player.json' with { type: 'json' };
import { createGame, loadFriendly, type NpcKind } from '../game.ts';
import { runCommand } from '../commands.ts';
import { MAP_REACH, renderMap } from '../minimap.ts';
import { bringEgg, goTo, intoFog, returnToy, seededRandom, type Game } from './helpers.ts';

const run = (game: Game, ...lines: string[]) => lines.map(line => runCommand(game, line).replies).at(-1)!;
const manySeeds = Array.from({ length: 200 }, (_, i) => i + 1);
const toStreet = ['leash dogen', 'open door', 'n', 'n', 'n'];
const loose = (game: Game) => game.getScene().npcs.find(npc => npc.kind === 'looseDog');
const { calmingTurns } = npcContent;

// Nobody else out, no stops: just the loose dog.
function quietGame(seed: number, options = {}): Game {
  return createGame(seededRandom(seed), [], { poops: [], scaryCorner: false, looseDog: true, ...options });
}

// On Figwood Drive, with the loose dog in sight and coming.
function dogComing(seed = 1, options = {}): Game {
  const game = quietGame(seed, options);
  run(game, ...toStreet);
  for (let i = 0; i < 20 && !loose(game); i++) {
    run(game, 'wait');
  }
  assert.ok(loose(game), 'it never came');
  return game;
}

// Follows a route a letter at a time, waiting whenever Dogen needs it, and
// counts the times the loose dog comes.
function walkCounting(game: Game, route: string): number {
  let times = 0;
  let here = false;
  const look = () => {
    const now = Boolean(loose(game));
    times += Number(now && !here);
    here = now;
  };
  for (const way of route) {
    const from = game.getScene().id;
    for (let tries = 0; game.getScene().id === from && tries < 40 && !game.getScene().ended; tries++) {
      const { dogen, carBlocks } = game.getScene();
      if (dogen.stop || dogen.calming) {
        run(game, 'wait');
      } else {
        if (carBlocks?.startsWith(way)) {
          run(game, 'cross');
        }
        run(game, way);
      }
      look();
    }
    assert.notEqual(game.getScene().id, from, `stuck at ${from}`);
  }
  return times;
}

for (const [name, route] of [
  ['the loop, west first', 'wwwwnnneeeeessssswwwwwwss'],
  ['the loop, east first', 'eeeeeennnnnwwwwwssseeeess'],
  ['as far as the stop and back', 'eeeeeewwwwwwss'],
  ['the street and straight home', 'ss'],
  ['next door and home', 'wess'],
  ['home by the driveway', 'es'],
]) {
  test(`every walk has the loose dog, once: ${name}`, () => {
    const starts = new Set<string>();
    for (const seed of manySeeds) {
      const game = createGame(seededRandom(seed), undefined, { poops: [], scaryCorner: false, playerMood: false });
      run(game, ...toStreet);
      assert.equal(walkCounting(game, route), 1, `seed ${seed}`);
      starts.add(String(game.getScene().turns));
    }
  });
}

test('it has always come and gone before the fog', () => {
  for (const seed of manySeeds.slice(0, 40)) {
    const game = createGame(seededRandom(seed), undefined, { poops: [], playerMood: false });
    let seen = 0;
    const act = game.act;
    game.act = action => {
      const before = Boolean(loose(game));
      const result = act(action);
      seen += Number(!before && Boolean(loose(game)));
      return result;
    };
    run(game, ...toStreet);
    returnToy(game);
    bringEgg(game);
    intoFog(game);
    assert.ok(game.getScene().fog, `seed ${seed} never got to the fog`);
    assert.equal(seen, 1, `seed ${seed}`);
    assert.equal(loose(game), undefined);
    goTo(game, 'plank');
    assert.equal(seen, 1, 'and never comes back');
  }
});

test('the owner is heard as it comes, and it gets there on the next turn', () => {
  const game = quietGame(1);
  run(game, ...toStreet);
  let replies: string[] = [];
  while (!loose(game)) {
    replies = run(game, 'wait');
  }
  assert.match(replies[0], /“He’s friendly!”/);
  assert.match(replies[1], /galloping straight at you/);
  replies = run(game, 'wait');
  assert.match(replies[0], /Dogen hates it, and barks at it quite viciously\. The Samoyed stops in its tracks\. “He’s friendly!”/);
  assert.equal(game.getScene().dogen.calming, calmingTurns);
  for (let left = calmingTurns; left > 0; left--) {
    replies = run(game, 'wait');
    assert.match(replies[0], / calls the owner/);
  }
  assert.match(replies.join(' '), /decides it doesn’t need a new friend today after all/);
  assert.equal(loose(game), undefined);
  assert.doesNotMatch(run(game, 'wait').join(' '), /samoyed|owner/i);
});

test('the map marks it like any other dog', () => {
  let marked = 0;
  for (const seed of manySeeds.slice(0, 30)) {
    const game = quietGame(seed);
    run(game, ...toStreet, 'w', 'w', 'e', 'e');
    while (!loose(game)) {
      run(game, 'wait');
    }
    const drawing = renderMap(game.getMap(MAP_REACH)).join('\n');
    // Only where the player has been, or next door to it.
    marked += Number(loose(game)!.direction === 'west' && drawing.includes('d'));
  }
  assert.ok(marked > 5, `only ${marked}`);
});

test('crossing or walking away doesn’t help, and crossing is still free', () => {
  for (const way of ['cross', 'e', 'w']) {
    const game = dogComing();
    const { turns } = game.getScene();
    const replies = run(game, way);
    if (way === 'cross') {
      assert.match(replies.join(' '), /changes sides/);
      assert.equal(game.getScene().turns, turns);
      run(game, 'wait');
    }
    assert.equal(loose(game)!.distance, 0);
    assert.equal(game.getScene().dogen.calming, calmingTurns);
  }
});

test('it gets there before the player can get indoors, and only once', () => {
  for (const route of [['s', 's'], ['e', 's']]) {
    const game = quietGame(3);
    run(game, ...toStreet, ...route);
    if (!loose(game)) {
      run(game, 's');
    }
    while (loose(game)?.distance && game.getScene().id !== 'porch' && route[0] === 's') {
      run(game, 's');
    }
    if (loose(game)?.distance) {
      assert.match(run(game, 'go in')[0], /gets there first\. The Samoyed bounds right up/);
    }
    assert.equal(game.getScene().dogen.calming, calmingTurns);
    run(game, 'wait', 'wait', 'go in');
    assert.ok(['entryway', 'garage'].includes(game.getScene().id), game.getScene().id);
  }
});

test('a treat beforehand sometimes averts it', () => {
  const outcomes = { averted: 0, freakout: 0 };
  for (const seed of manySeeds) {
    const game = quietGame(seed);
    run(game, 'take treats', ...toStreet);
    while (!loose(game)) {
      run(game, 'wait');
    }
    run(game, 'give dogen a treat', 'give dogen a treat');
    const replies = run(game, 'wait').join(' ');
    if (game.getScene().dogen.calming) {
      outcomes.freakout++;
    } else {
      outcomes.averted++;
      assert.match(replies, /looks back at you instead.+doesn’t need a new friend/);
      assert.equal(game.getScene().player.mood, 0);
    }
  }
  assert.ok(outcomes.averted > 60 && outcomes.freakout > 60, JSON.stringify(outcomes));
});

test('the player can’t avoid it, so it costs them no mood', () => {
  const game = dogComing();
  run(game, 'wait');
  assert.equal(playerContent.changes.friendly, 0);
  assert.equal(game.getScene().player.mood, 0);
  assert.equal(game.getScene().dogen.mood, 10);
});

test('the player can answer the owner any way they like, for free, and it changes nothing', () => {
  for (const calming of [false, true]) {
    const game = dogComing();
    if (calming) {
      run(game, 'wait');
    }
    const before = game.getScene();
    for (const line of ['yell at owner', 'yell at the owner', 'shout to the owner', 'call out to the dog’s owner', "talk to the dog's owner", 'talk to owner',
      'tell the owner he’s not friendly', 'tell them no', 'ask the owner to call the dog', 'yell', 'shout back', 'answer', 'mine isn’t', "mine isn't!", 'mine is not friendly',
      'he isn’t', "he's not friendly", 'dogen is not friendly', "but mine isn't", "yell mine isn't", 'say "mine isn\'t"', 'shout that dogen isn’t friendly',
      'mine hates samoyeds', 'call your samoyed', 'call your dog', 'call your dog!', 'please call your dog', 'grab your dog', 'get your dog', 'put your dog on a leash', 'leash your dog', 'no', 'stop', 'wave at the owner']) {
      assert.match(run(game, line)[0], /^You call out/, line);
    }
    for (const line of ['pet the loose dog', 'pet loose dog', 'pet the samoyed', 'pet samoyed', 'shoo the samoyed', 'give the samoyed a treat', 'give a treat to the samoyed', 'throw ball for samoyed', 'grab the samoyed', 'pet the white dog', 'bark at the samoyed', 'shoo', 'shoo the dog', 'shoo dog', 'shoo the dog away', 'chase the loose dog away', 'catch the dog', 'grab the dog', 'stop the dog',
      'give the loose dog a treat', 'give a treat to the other dog', 'throw the ball for the loose dog', 'leash the loose dog', 'talk to the friendly dog']) {
      assert.equal(run(game, line)[0], friendlyContent.ignores, line);
    }
    assert.match(run(game, 'listen')[0], /He’s friendly!/);
    for (const line of ['x dog', 'x samoyed', 'examine the samoyed', 'look at the samoyed', 'x white dog', 'examine the loose dog', 'look at the off-leash dog']) {
      assert.equal(run(game, line)[0], friendlyContent.detail, line);
    }
    for (const line of ['x owner', 'examine the owner', 'x dog owner', "look at the dog's owner"]) {
      assert.equal(run(game, line)[0], friendlyContent.owner, line);
    }
    assert.equal(game.getScene().turns, before.turns);
    assert.equal(game.getScene().dogen.calming, before.dogen.calming);
    assert.equal(game.getScene().player.mood, before.player.mood);
  }
});

test('Dogen’s own commands still mean Dogen while it’s around, and none of its words work before', () => {
  const game = dogComing();
  assert.match(run(game, 'pet dogen')[0], /^You pet Dogen/);
  assert.match(run(game, 'pet the dog')[0], /^You pet Dogen/);
  assert.match(run(game, 'call dogen')[0], /^You say his name/);
  assert.match(run(game, 'help')[0], /^Try /);
  const quiet = quietGame(1);
  run(quiet, ...toStreet);
  assert.equal(run(quiet, "mine isn't")[0], dogenContent.notUnderstood.unknown);
  assert.equal(run(quiet, 'x loose dog')[0], 'You can’t see that here.');
});

test('nobody else Dogen freaks out about turns up while it’s around, and nobody in sight vanishes', () => {
  const freaksOut = (kind: string) => npcContent.kinds[kind as NpcKind]?.reaction === 'freakout';
  for (const seed of manySeeds) {
    const random = seededRandom(seed + 500);
    const game = createGame(seededRandom(seed), undefined, { poops: [], playerMood: false, scaryCorner: false });
    run(game, ...toStreet);
    for (let i = 0; i < 60; i++) {
      const before = game.getScene();
      const ways = Object.keys(before.exits).filter(way => way !== 'entryway' && way !== 'garage');
      run(game, before.dogen.stop || random() < 0.2 ? 'wait' : `go ${ways[Math.floor(random() * ways.length)]}`);
      const { npcs } = game.getScene();
      const others = npcs.filter(({ kind }) => freaksOut(kind)).map(({ kind }) => kind);
      if (npcs.some(({ kind }) => kind === 'looseDog') && before.npcs.some(({ kind }) => kind === 'looseDog')) {
        assert.ok(others.every(kind => before.npcs.some(npc => npc.kind === kind)), `seed ${seed}, step ${i}: ${others}`);
      }
    }
  }
});

test('a broken edit to friendly.yaml is caught', () => {
  const broken = (edit: (friendly: any) => void) => () => {
    const friendly = structuredClone(friendlyContent);
    edit(friendly);
    loadFriendly(friendly);
  };
  assert.doesNotThrow(() => loadFriendly());
  assert.throws(broken(f => { f.after = [9, 2]; }), /after needs two whole numbers/);
  assert.throws(broken(f => { f.calls = []; }), /calls needs at least one line/);
  assert.throws(broken(f => { f.mark = 'dog'; }), /Use one character/);
});
