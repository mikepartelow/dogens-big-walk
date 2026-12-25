// The last quest. Once Bill has his key and Dogen is calm, fog comes in, and the
// only way home is to follow Dogen. The lines come from content/fog.yaml.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import fogContent from '../content/generated/fog.json' with { type: 'json' };
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import playerContent from '../content/generated/player.json' with { type: 'json' };
import poopContent from '../content/generated/poop.json' with { type: 'json' };
import { createGame, loadFog } from '../game.ts';
import { describeRoom, helpText, runCommand, scoresLine } from '../commands.ts';
import { MAP_REACH, renderMap } from '../minimap.ts';
import { bringEgg, followHome, gameAt, goTo, intoFog, leaveReady, newGame, newMoodyGame, returnToy, seededRandom, seeds, walk, type Game } from './helpers.ts';

const { ahead, bin, cantSee, comes, lifts, loop, lost, notYet, places, pull, waits } = fogContent;
const { mug } = objectContent.portable;
const say = (game: Game, line: string) => runCommand(game, line).replies[0];
const reads = (game: Game, line: string) => runCommand(game, line).replies.join(' ');
const box = (game: Game) => (describeRoom(game) as { lines: string[] }).lines.join(' ');
const drawn = (game: Game) => renderMap(game.getMap(MAP_REACH), 30, 14).join('').trim();

function foggy(seed = 1, game = gameAt(seed, 'culDeSac')): Game {
  bringEgg(game);
  intoFog(game);
  assert.ok(game.getScene().fog);
  return game;
}

// Follows Dogen as far as this place.
function foggyAt(room: string, game = foggy()): Game {
  for (let i = 0; i < 60 && game.getScene().id !== room; i++) {
    say(game, game.getScene().fog!.held ? 'wait' : 'follow dogen');
  }
  assert.equal(game.getScene().id, room);
  return game;
}

// A walk with this many full bags, in the fog.
function foggyWithBags(count: number): Game {
  const game = newGame(1, [1, 2].slice(0, count));
  leaveReady(game);
  for (let i = 0; i < count; i++) {
    say(game, 'take poo bag');
  }
  say(game, 'take hand sanitizer');
  walk(game, 'north', 'north', 'north', 'east', 'east');
  for (let i = 0; i < 40 && game.getScene().dogen.poopsPickedUp < count; i++) {
    say(game, 'pick up poop');
    if (game.getScene().dogen.poopsPickedUp < count) {
      say(game, i % 2 ? 'west' : 'east');
      say(game, 'pick up poop');
    }
  }
  assert.equal(game.getScene().dogen.poopsPickedUp, count);
  return foggy(1, game);
}

test('fog comes in once Dogen is calm, and takes the map and the ways out with it', () => {
  for (const seed of seeds) {
    const game = gameAt(seed, 'culDeSac');
    bringEgg(game);
    goTo(game, 'figwood005');
    if (game.getScene().side !== 'south') {
      say(game, 'cross');
    }
    say(game, 'give key to bill');
    assert.equal(game.getScene().fog, undefined);
    say(game, 'wait');
    const { replies } = runCommand(game, 'wait');
    // How he calmed down, and then the fog.
    assert.ok(!replies[0].includes('fog') && replies.includes(comes), replies.join(' '));
    assert.equal(replies.at(-1), fogContent.name);
    assert.equal(drawn(game), '@');
    assert.deepEqual(game.getScene().exits, {});
    assert.ok(box(game).includes(ahead));
    assert.equal(game.getScene().dogen.mood, 0);
  }
});

test('following Dogen leads all the way around and home, and the fog lifts', () => {
  for (const seed of seeds) {
    const game = foggy(seed);
    for (const { room, arrive, here, holds } of places) {
      assert.ok(reads(game, 'follow dogen').includes(arrive), room);
      assert.equal(game.getScene().id, room);
      assert.ok(box(game).includes(here), room);
      assert.equal(drawn(game), '@');
      for (const line of holds?.lines ?? []) {
        assert.ok(box(game).includes(holds!.doing));
        assert.equal(say(game, 'follow dogen'), holds!.wont);
        assert.equal(say(game, 'west'), holds!.wont);
        assert.equal(say(game, 'wait'), line);
      }
      assert.ok(box(game).includes(ahead));
    }
    assert.ok(reads(game, 'follow dogen').includes(lifts));
    const { id, side, fog } = game.getScene();
    assert.deepEqual([id, side, fog], ['street', 'south', undefined]);
    assert.ok(drawn(game).length > 100, 'the map is back');
    walk(game, 'south');
    assert.ok(reads(game, 'south').includes('Front Porch'));
    assert.ok(game.getScene().looseItems.some(({ name }) => name === 'mug'));
  }
});

test('choosing a way gets nowhere, however it’s said, and costs nothing', () => {
  const lines = ['north', 'south', 'e', 'w', 'go n', 'go west', 'go home', 'go left', 'left', 'go back', 'turn around', 'go to the street', 'go towards the preserve', 'go garage', 'garage', 'cross', 'cross the street', 'walk east', 'go inside', 'out'];
  for (const place of [undefined, 'figwood007', 'ridge', 'plank', 'figwoodWest3']) {
    const game = place ? foggyAt(place) : foggy();
    const { id, turns } = game.getScene();
    for (const line of lines) {
      assert.ok(lost.includes(say(game, line)), line);
    }
    assert.deepEqual([game.getScene().id, game.getScene().turns], [id, turns]);
  }
});

test('every way of letting Dogen lead works', () => {
  const lines = ['follow', 'follow dogen', 'follow him', 'follow the dog', 'follow the leash', 'follow his lead', 'follow dogen’s lead', 'follow along', 'follow behind dogen', 'keep following dogen', 'go with dogen', 'go with him', 'walk with dogen', 'go to dogen', 'go toward dogen', 'walk behind dogen', 'go after dogen',
    'let dogen lead', 'let him lead', 'let the dog lead', 'let dogen lead the way', 'let dogen lead me home', 'let him go first', 'let dogen decide', 'let dogen choose', 'let dogen choose the way', 'let dogen take me home', 'let dogen show me the way', 'go where dogen goes', 'go wherever he goes', 'go where he goes',
    'trust dogen', 'trust him', 'trust in dogen', 'give dogen slack', 'give dogen some slack', 'give him more leash', 'loosen the leash', 'lead the way, dogen', 'lead the way', 'dogen, lead the way', 'lead on', 'after you, dogen', 'after you', 'take me home, dogen', 'go home dogen',
    'go ahead', 'ahead', 'forward', 'go forward', 'keep going', 'keep walking', 'walk on', 'carry on', 'walk', 'go straight', 'go on'];
  for (const line of lines) {
    const game = foggyAt('ridge');
    say(game, line);
    assert.equal(game.getScene().id, 'ridgeClearing', line);
  }
});

test('out of the fog, he’s the one following', () => {
  const game = gameAt(1, 'street');
  const { id, turns } = game.getScene();
  for (const line of ['follow dogen', 'let dogen lead', 'trust dogen']) {
    assert.equal(say(game, line), notYet, line);
  }
  assert.deepEqual([game.getScene().id, game.getScene().turns], [id, turns]);
});

test('waiting never leads anywhere by itself, and the leash is no help', () => {
  const game = foggy();
  for (let i = 0; i < 10; i++) {
    assert.ok(waits.includes(say(game, 'wait')));
  }
  assert.equal(say(game, 'pull the leash'), pull);
  assert.equal(say(game, 'pet dogen'), dogenContent.pet);
  assert.equal(game.getScene().id, 'figwood005');
});

test('listening finds something in every place', () => {
  const game = foggy();
  assert.equal(say(game, 'listen'), fogContent.listen);
  for (const { room, listen } of places) {
    foggyAt(room, game);
    const heard = say(game, 'listen');
    assert.equal(heard.replace(/[A-Z]{3,}/, '{name}'), listen);
    assert.doesNotMatch(heard, /\{/);
  }
});

test('nothing out there can be seen, taken or talked to', () => {
  const lines = ['take stick', 'take pine cone', 'take feed', 'take mug', 'talk to bill', 'open the ferrari', 'knock', 'knock on the door', 'open coop', 'close door', 'throw ball over the fence', 'hang leash on library', 'hang leash on branch', 'pick up poop', 'feed the chickens', 'x bill', 'x fence', 'x dogs', 'x stone wall', 'x creek'];
  for (const { room } of [{ room: undefined }, ...places]) {
    const game = room ? foggyAt(room) : foggy();
    const before = game.getScene();
    for (const line of lines) {
      const reply = say(game, line);
      assert.ok([cantSee, 'There is nothing by that name you can take.', 'Nothing about that stands out.', dogenContent.notUnderstood.unknown].includes(reply) || /^There is no .+ here\.$/.test(reply), `${line} at ${room}: ${reply}`);
    }
    assert.deepEqual(game.getScene().carrying, before.carrying);
    assert.deepEqual([before.npcs, before.parkedCars, before.people, before.poopLines], [[], [], [], []]);
  }
});

test('help offers following him, and no directions', () => {
  const game = foggy();
  assert.match(helpText(game), /follow Dogen/);
  assert.doesNotMatch(helpText(game), /go <|cross|ways out|quest/);
  followHome(game);
  assert.doesNotMatch(helpText(game), /follow/);
});

test('at the garbage can, a player with full bags is asked to lighten their load', () => {
  const yes = ['yes', 'y', 'ok', 'sure', 'yes please', 'yes, throw them away', 'throw them away', 'throw away the bags', 'throw bags away', 'throw away the full poo bags', 'put the bags in the garbage can', 'put them in the can', 'drop them', 'drop the bags', 'lighten my load', 'lighten load', 'let go', 'toss them', 'get rid of them', 'put them down'];
  const no = ['no', 'n', 'nope', 'no thanks', 'keep them', 'keep the bags', 'hold on to them', 'not now'];
  const start = () => foggyAt('plank', foggyWithBags(2));
  const game = start();
  for (const line of ['follow dogen', 'follow dogen']) {
    assert.equal(say(game, line), `${bin.still} ${bin.ask.replace('{bags}', '2 full poo bags')}`);
  }
  for (const [lines, reply, left] of [[yes, bin.yes, false], [no, bin.no, true]] as const) {
    for (const line of lines) {
      const game = start();
      assert.equal(say(game, line), reply, line);
      assert.equal(game.getScene().inventory.some(label => label.includes('full poo bag')), left, line);
      assert.ok(scoresLine(game).includes('Poop 2/2'));
      say(game, 'follow dogen');
      assert.equal(game.getScene().id, 'preserveEntrance');
    }
  }
  const one = foggyWithBags(1);
  foggyAt('uphillTrail', one);
  assert.ok(reads(one, 'follow dogen').includes(bin.askOne));
});

test('nobody is asked about bags they don’t have, and spare ones are still there to take', () => {
  const game = foggyAt('uphillTrail');
  assert.doesNotMatch(reads(game, 'follow dogen'), /\?/);
  assert.equal(say(game, 'throw away the bag'), poopContent.throwAway.none);
  assert.equal(say(game, 'take poo bag'), objectContent.portable['poo bag'].takeText);
  assert.equal(say(game, 'x garbage can'), bin.things.can);
});

test('the garbage can by the plank works on any other day, too', () => {
  const game = newGame(1, [1]);
  leaveReady(game);
  say(game, 'take poo bag');
  walk(game, 'north', 'north', 'north', 'west');
  while (!game.getScene().dogen.poopsPickedUp) {
    say(game, 'pick up poop');
    say(game, 'wait');
  }
  goTo(game, 'plank');
  assert.match(box(game), /garbage can/);
  assert.match(helpText(game), /throw away poo bag/);
  assert.equal(say(game, 'throw away the bag'), poopContent.throwAway.one);
});

test('the walk ends on a high note: both moods at 0, nobody left to upset him, and any poops forgiven', () => {
  const left = new Set<number>();
  for (let seed = 1; seed <= 40; seed++) {
    const game = createGame(seededRandom(seed), undefined, { scaryCorner: true });
    leaveReady(game);
    returnToy(game);
    bringEgg(game);
    intoFog(game);
    if (game.getScene().ended) {
      continue;
    }
    const mood = game.getScene().player.mood;
    followHome(game, () => assert.equal(game.getScene().player.mood, mood));
    assert.deepEqual([game.getScene().player.mood, game.getScene().dogen.mood], [0, 0]);
    assert.ok(box(game).includes(dogenContent.homeward.here.replace('{way}', 'south')));
    for (let i = 0; i < 30; i++) {
      say(game, 'wait');
      assert.equal(game.getScene().dogen.calming, 0);
    }
    // Any poops still out there get their word at the door. Nothing else does.
    for (let i = 0; i < 12 && game.getScene().id !== 'entryway'; i++) {
      say(game, 'south');
    }
    if (game.getScene().id === 'entryway') {
      assert.equal(game.getScene().dogen.calming, 0, 'no visitor');
      say(game, 'close door');
      const { poopsMade, poopsPickedUp } = game.getScene().dogen;
      const ending = say(game, 'unleash dogen');
      assert.ok(ending.includes(dogenContent.later.tired));
      assert.equal(ending.includes(dogenContent.forgiven), poopsMade > poopsPickedUp, ending);
      assert.ok(!ending.includes(dogenContent.pariah), ending);
      left.add(poopsMade - poopsPickedUp);
    }
  }
  assert.ok(left.has(1) && left.has(2), 'one left behind, and two');
});

test('the fog can’t end the walk, however bad the player’s mood is', () => {
  for (const seed of seeds) {
    const game = newMoodyGame(seed);
    leaveReady(game);
    foggy(seed, game);
    followHome(game);
    assert.equal(game.getScene().ended, undefined);
    assert.ok(playerContent.changes.fogLifts <= -playerContent.limit);
  }
});

test('the mug can be taken and read by any of its names', () => {
  const start = () => {
    const game = foggy();
    followHome(game);
    walk(game, 'south', 'south');
    return game;
  };
  assert.match(mug.detail, /GOOD DOGen/);
  for (const word of ['mug', ...mug.aliases, 'good dogen mug', 'sana’s mug']) {
    const game = start();
    assert.equal(say(game, `x ${word}`), mug.detail, word);
    assert.equal(say(game, `take the ${word}`), mug.takeText, word);
    assert.equal(say(game, `read ${word}`), mug.carriedDetail, word);
  }
});

// Everything on at once, for a player who takes no care at all: whatever goes
// wrong, the five quests can still be finished as long as nobody gets fed up.
test('an ordinary walk can finish all five quests', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const game = createGame(seededRandom(seed), undefined, { playerMood: false });
    leaveReady(game);
    returnToy(game);
    bringEgg(game);
    intoFog(game);
    followHome(game);
    assert.equal(game.getScene().id, 'street', `seed ${seed}`);
    assert.equal(say(game, 'x dogen'), dogenContent.detail.tired, `seed ${seed}`);
  }
});

test('once all five are done Dogen pulls toward home, and never holds the player back', () => {
  const game = gameAt(1, 'street');
  returnToy(game);
  foggy(1, game);
  let last = '';
  while (game.getScene().fog) {
    last = reads(game, game.getScene().fog!.held ? 'wait' : 'follow dogen');
  }
  // He's tired from the moment it lifts, and the reply and the description say so.
  assert.ok(last.includes(fogContent.lifts));
  assert.ok(last.includes(dogenContent.homeward.lifted.replace('{way}', 'south')));
  assert.match(dogenContent.homeward.lifted, /tired/);
  assert.ok(box(game).includes(dogenContent.homeward.here.replace('{way}', 'south')));
  const pulls = new RegExp(dogenContent.homeward.pulls.map(line => line.replace('{way}', '(\\w+)')).join('|'));
  assert.match(reads(game, 'east'), pulls);
  assert.equal(game.getScene().id, 'drivewayMouth');
  walk(game, 'west', 'south');
  assert.ok(reads(game, 'south').includes(dogenContent.homeward.door));
});

test('a broken edit to fog.yaml is caught', () => {
  assert.doesNotThrow(() => loadFog());
  assert.throws(() => loadFog({ ...fogContent, loop: loop.filter(room => room !== 'bridge') }), /loop goes from “stop” to “lotusHill1”/);
  assert.throws(() => loadFog({ ...fogContent, loop: ['moon', ...loop] }), /loop goes from “moon” to “street”/);
  assert.throws(() => loadFog({ ...fogContent, places: places.toReversed() }), /not further along the loop/);
  assert.throws(() => loadFog({ ...fogContent, lost: [] }), /lost needs at least one/);
});
