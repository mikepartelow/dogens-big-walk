// The chickens are out of their coop. Feed in the coop brings them in, and
// closing it on them is the good deed. Feed anywhere else only brings them to
// where Dogen can lunge. The lines come from content/chickens.yaml.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import chickenContent from '../content/generated/chickens.json' with { type: 'json' };
import cornerContent from '../content/generated/corner.json' with { type: 'json' };
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import playerContent from '../content/generated/player.json' with { type: 'json' };
import porchContent from '../content/generated/porch.json' with { type: 'json' };
import { loadChickens } from '../game.ts';
import { helpText, runCommand, scoresLine } from '../commands.ts';
import { renderMap } from '../minimap.ts';
import { gameAt, leaveReady, newMoodyGame, newScaryGame, routes, seededRandom, seeds, walk, type Game } from './helpers.ts';

const { feed, door, here, lunge, chickens, coop } = chickenContent;
const caught = chickenContent.catch;
const say = (game: Game, line: string) => runCommand(game, line).replies[0];
const carriesFeed = (game: Game) => game.getScene().carrying.includes('chicken feed');

// From the cul-de-sac, Lotus Lane runs south past the stop to the coop.
const culDeSacToCoop = Array<'south'>(8).fill('south');
function bringFeed(seed = 1, game = gameAt(seed, 'culDeSac')): Game {
  assert.equal(say(game, 'take feed'), objectContent.portable['chicken feed'].takeText);
  walk(game, ...culDeSacToCoop);
  assert.equal(game.getScene().id, 'coop');
  return game;
}

test('the feed goes in the coop, the chickens run in, and closing it finishes the job', () => {
  for (const seed of seeds) {
    const game = bringFeed(seed);
    assert.ok(game.getScene().description.includes(here.loose));
    assert.equal(game.inspectObject('chickens'), chickens.loose);
    assert.equal(game.inspectObject('coop'), coop.loose);
    const scores = scoresLine(game);
    assert.equal(say(game, 'throw the feed in the coop'), feed.inCoop);
    assert.ok(!carriesFeed(game));
    assert.ok(game.getScene().description.includes(here.eating));
    assert.equal(game.inspectObject('chickens'), chickens.eating);
    assert.equal(game.inspectObject('coop'), coop.eating);
    assert.equal(say(game, 'close the coop'), door.closeIn);
    assert.ok(game.getScene().description.includes(here.safe));
    assert.equal(game.inspectObject('chickens'), chickens.safe);
    assert.equal(game.inspectObject('coop'), coop.safe);
    assert.equal(scoresLine(game), scores, 'a good deed is never scored');
    assert.equal(say(game, 'open the coop'), door.leaveIt);
    assert.equal(say(game, 'close the coop'), door.isClosed);
    assert.equal(say(game, 'feed the chickens'), feed.fed);
    assert.equal(say(game, 'take feed'), 'There is no chicken feed here.');
  }
});

test('every way of putting feed in the coop works', () => {
  const lines = [
    'put feed in coop', 'put the feed in the coop', 'put the chicken feed in the chicken coop', 'put chicken feed in coop', 'throw feed in coop', 'throw feed into the coop', 'toss the feed in the coop', 'toss feed inside the coop',
    'toss food into coop', 'pour the feed into the coop', 'pour feed through the coop door', 'dump the feed in the coop', 'dump the sack in the coop', 'empty the sack into the coop', 'drop the feed in the coop', 'place feed in the coop',
    'leave the feed in the coop', 'scatter feed in the coop', 'scatter chicken feed in the coop', 'sprinkle some feed in the coop', 'spread the corn in the coop', 'fling feed into the coop', 'chuck the feed in the coop',
    'put some feed in the coop', 'put a handful of feed in the coop', 'throw a handful of the feed into the coop', 'put the rest of the feed in the coop', 'put all the feed in the coop', 'put it in the coop', 'toss it in the coop',
    'throw feed in', 'toss the feed inside', 'put the feed in there', 'put the sack of feed in the coop', 'put the bag of chicken feed in the coop', 'put feed in the hen house', 'put the feed in the henhouse', 'put feed on the floor of the coop',
    'put feed in the feed pan', 'put feed in the pan', 'feed the chickens in the coop', 'feed chickens in coop', 'feed them in the coop', 'give the chickens feed in the coop', 'give the chickens some feed in the coop',
    'put feed for the chickens in the coop', 'put the feed in the coop for the chickens', 'scatter the feed for the chickens in the coop', 'make a trail of feed into the coop', 'lay a trail of feed to the coop',
    'lure the chickens into the coop', 'lure chickens into coop', 'lure the chickens into the coop with the feed', 'lure the chickens back into the coop with feed', 'use the feed to lure the chickens into the coop',
    'get the chickens into the coop with the feed', 'tempt the hens into the coop with corn', 'use feed in coop', 'throw the feed at the coop', 'put feed inside',
  ];
  for (const line of lines) {
    assert.equal(say(bringFeed(), line), feed.inCoop, line);
  }
});

test('feed anywhere else brings them to Dogen, who lunges, and never runs out', () => {
  const lines = [
    'feed', 'feed chickens', 'feed the chickens', 'feed chicken', 'feed hens', 'feed them', 'feed the feed to the chickens', 'feed the chickens the feed', 'feed the chickens corn', 'feed the chickens with the feed', 'feed the chickens some of the feed',
    'give food to chickens', 'give some food to the chickens', 'give the feed to the hens', 'give chickens food', 'give the chickens some feed', 'give the chickens the chicken feed', 'give chicken feed to the chickens', 'give the chicken food', 'give them feed',
    'give it to them', 'scatter the feed', 'scatter chicken feed', 'scatter feed on the ground', 'scatter the feed around', 'throw feed', 'toss the feed', 'throw food to the chickens', 'throw the chickens some feed', 'toss a handful of feed to the chickens',
    'throw feed at the chickens', 'sprinkle scratch for the chickens', 'pour out the feed', 'pour the feed out', 'empty the sack', 'drop the feed', 'put feed on the grass', 'put feed near the coop', 'put feed in front of the coop',
    'put the feed next to the coop', 'throw feed in the yard', 'lure the chickens with the feed', 'lure chickens', 'use the feed', 'offer the hens some corn',
  ];
  const game = bringFeed();
  for (const line of lines) {
    assert.equal(say(game, line), feed.inYard, line);
    assert.ok(carriesFeed(game), line);
  }
  assert.equal(say(game, 'put feed in coop'), feed.inCoop);
});

test('every way of closing and opening the coop works', () => {
  const closing = ['close coop', 'close the coop', 'shut the coop', 'close the chicken coop', 'close the coop door', 'close coop door', 'shut the coop’s door', 'close the door of the coop', 'close the door to the coop', 'close the door', 'close door',
    'shut the door', 'close the gate', 'shut the gate', 'latch the coop', 'latch the door', 'lock the coop', 'lock up the coop', 'close up the coop', 'close the coop up', 'close it', 'shut it', 'close', 'pull the door shut', 'pull the coop door closed',
    'swing the door shut', 'shut the chickens in', 'lock the chickens in the coop', 'shut the chickens in the coop', 'shut them in', 'close the door behind them', 'close the coop behind the chickens', 'close the henhouse', 'bolt the door', 'fasten the latch'];
  for (const line of closing) {
    const game = bringFeed();
    assert.equal(say(game, line), door.closeOut, line);
    assert.equal(say(game, 'open coop'), door.open, line);
    say(game, 'put feed in coop');
    assert.equal(say(game, line), door.closeIn, line);
  }
  for (const line of ['open coop', 'open the coop', 'open the coop door', 'open the door', 'open door', 'open the gate', 'open up the coop', 'unlatch the coop', 'unlatch the door', 'unlock the coop', 'open it', 'pull the door open', 'open the door to the coop']) {
    const game = gameAt(1, 'coop');
    assert.equal(say(game, line), door.isOpen, line);
    say(game, 'close coop');
    assert.equal(say(game, line), door.open, line);
  }
  // Away from the coop, the front door is still the front door.
  assert.equal(say(gameAt(1, 'porch'), 'close door'), 'You close the front door.');
  assert.equal(say(gameAt(1, 'street'), 'close the coop'), door.notHere);
});

test('closing the coop too early never gets the player stuck', () => {
  const game = bringFeed();
  say(game, 'close coop');
  assert.ok(game.getScene().description.includes(here.shutOut));
  assert.equal(game.inspectObject('coop'), coop.shutOut);
  assert.equal(game.inspectObject('hens'), chickens.shutOut);
  assert.equal(say(game, 'put feed in coop'), feed.closed);
  assert.ok(carriesFeed(game));
  say(game, 'open coop');
  assert.equal(say(game, 'put feed in coop'), feed.inCoop);
  assert.equal(say(game, 'close coop'), door.closeIn);
});

test('nothing done with the feed anywhere on the walk uses it up', () => {
  for (const room of routes().keys()) {
    if (room === 'coop' || room === 'entryway') {
      continue;
    }
    const game = gameAt(1, 'culDeSac');
    say(game, 'take feed');
    // The feed goes along to the room, by way of home.
    walk(game, ...Array<'south'>(5).fill('south'), ...Array<'west'>(6).fill('west'), 'south', 'south', 'south');
    walk(game, ...routes().get(room)!);
    for (const line of ['feed', 'feed chickens', 'feed dogen', 'give feed to dogen', 'feed dogen the feed', 'scatter the feed', 'throw the feed', 'throw away the feed', 'throw the feed away', 'put the feed in the garbage can', 'drop the feed',
      'feed rabbits', 'give feed to rabbits', 'throw feed over the fence', 'give feed to dogs', 'put feed in the library', 'eat the feed', 'dump the sack']) {
      say(game, line);
      assert.ok(carriesFeed(game), `${line} in ${room}`);
    }
  }
});

test('the chickens stay in the coop if the player walks off without closing it', () => {
  const game = bringFeed();
  say(game, 'put feed in coop');
  walk(game, 'north');
  const { replies } = runCommand(game, 'south');
  assert.ok(!replies.includes(lunge));
  assert.ok(game.getScene().description.includes(here.eating));
  assert.equal(say(game, 'close coop'), door.closeIn);
});

test('Dogen lunges at them every time he comes near, until they’re in, and it moves nobody’s mood', () => {
  const game = newMoodyGame(1);
  leaveReady(game);
  walk(game, ...routes().get('cornerYardEnd')!);
  const scores = scoresLine(game);
  for (let i = 0; i < 3; i++) {
    assert.ok(runCommand(game, 'south').replies.includes(lunge));
    assert.equal(game.getScene().dogen.calming, 0);
    assert.equal(game.getScene().dogen.stop, undefined);
    walk(game, 'north');
  }
  assert.equal(scoresLine(game), scores);
});

test('they can’t be caught or herded', () => {
  const lines = ['take chicken', 'take the chickens', 'pick up a chicken', 'grab a hen', 'get the chickens', 'catch the chickens', 'catch a chicken', 'chase the chickens', 'herd the chickens', 'herd the chickens into the coop',
    'put the chickens in the coop', 'put the chickens back in the coop', 'shoo the chickens into the coop', 'get the chickens in the coop', 'lead the chickens to the coop', 'round up the chickens', 'pick the chicken up', 'lure the chickens into the coop'];
  const game = gameAt(1, 'coop');
  for (const line of lines) {
    assert.equal(say(game, line), caught.out, line);
  }
  const done = bringFeed();
  say(done, 'put feed in coop');
  assert.equal(say(done, 'take chicken'), caught.in);
});

test('without the feed, or with something else, nothing happens', () => {
  const game = gameAt(1, 'coop');
  for (const line of ['feed chickens', 'give food to chickens', 'put feed in coop', 'feed']) {
    assert.equal(say(game, line), feed.none, line);
  }
  assert.equal(say(game, 'give the feed to the camry'), 'You can’t see that here.');
  assert.equal(say(game, 'give the pine cone to the chickens'), 'You don’t have the pine cone.');
  assert.equal(say(game, 'put the rock in the coop'), 'You don’t have that.');
  const ridge = gameAt(1, 'ridge');
  say(ridge, 'take pine cone');
  walk(ridge, 'east', 'east', ...culDeSacToCoop);
  for (const line of ['give pine cone to chickens', 'throw the pine cone in the coop', 'give the chickens the pine cone', 'feed the chickens the pine cone']) {
    assert.equal(say(ridge, line), feed.refuse.replace('{item}', 'pine cone'), line);
  }
  assert.ok(ridge.getScene().carrying.includes('pine cone'));
});

test('there is nothing to feed away from the coop', () => {
  const game = gameAt(1, 'culDeSac');
  say(game, 'take feed');
  assert.equal(say(game, 'feed'), 'There is nothing here to feed.');
  assert.equal(say(game, 'feed chickens'), 'You can’t see that here.');
});

test('things at the coop that aren’t about chickens still work there', () => {
  const game = gameAt(1, 'coop');
  assert.equal(say(game, 'throw away the bag'), say(gameAt(1, 'street'), 'throw away the bag'));
  assert.equal(say(game, 'pet dogen'), 'You pet Dogen.');
  assert.equal(say(game, 'give feed to dogen'), 'You don’t have the chicken feed.');
  assert.equal(say(game, 'take leash'), 'You already have the leash.');
  assert.equal(say(game, 'hang leash on coop'), 'That’s no place to hang the leash.');
});

test('help offers the coop door until the chickens are safe', () => {
  const game = bringFeed();
  assert.match(helpText(game), /close coop/);
  say(game, 'close coop');
  assert.match(helpText(game), /open coop/);
  say(game, 'open coop');
  say(game, 'put feed in coop');
  say(game, 'close coop');
  assert.doesNotMatch(helpText(game), /coop/);
});

test('the map shows the chickens until they’re in', () => {
  const draw = (game: Game) => renderMap(game.getMap(2), 60, 20).join('\n');
  const marks = new RegExp(`[${chickenContent.mapMarks}]`);
  const game = bringFeed();
  assert.match(draw(game), marks);
  say(game, 'put feed in coop');
  assert.doesNotMatch(draw(game), marks);
  assert.ok(draw(game).includes('▒▒'), 'the coop is still there');
});

// Home from the coop, to the foot of the walkway.
const coopToHome = [...Array<'north'>(3).fill('north'), ...Array<'west'>(6).fill('west')];

test('cookies are on the porch afterwards, and only then', () => {
  const early = bringFeed();
  say(early, 'put feed in coop');
  walk(early, ...coopToHome, 'south', 'south');
  assert.deepEqual(early.getScene().looseItems, []);
  assert.equal(say(early, 'take cookies'), 'There is nothing by that name you can take.');

  const game = bringFeed();
  say(game, 'put feed in coop');
  say(game, 'close coop');
  walk(game, ...coopToHome);
  assert.ok(game.getScene().description.includes(porchContent.waiting));
  walk(game, 'south', 'south');
  assert.deepEqual(game.getScene().looseItems.map(item => item.name), porchContent.treasures.chickens);
  const cookies = objectContent.portable['plate of cookies'];
  for (const line of ['eat cookie', 'eat a cookie', 'eat the cookies', 'eat one of the cookies', 'eat some cookies', 'have a cookie', 'have one of the cookies', 'try a cookie', 'taste the cookies', 'take a bite of a cookie']) {
    assert.equal(say(game, line), cookies.eatText, line);
  }
  assert.equal(say(game, 'x cookies'), cookies.detail);
  assert.equal(say(game, 'read the napkin'), cookies.detail);
  assert.equal(say(game, 'take the cookies'), cookies.takeText);
  assert.equal(say(game, 'eat another cookie'), cookies.eatText);
  assert.ok(game.getScene().inventory.includes(cookies.inventoryLabel));
  assert.equal(say(game, 'eat the leash'), 'You don’t want to eat the leash.');
});

test('finding the cookies cheers the player up', () => {
  let found = 0;
  for (const seed of seeds) {
    const game = newMoodyGame(seed);
    // An animal outside the door is one way to a worse mood.
    say(game, 'open door');
    if (game.getScene().ended || !game.getScene().dogen.calming) {
      continue;
    }
    while (game.getScene().dogen.calming) {
      say(game, 'wait');
    }
    leaveReady(game);
    walk(game, ...routes().get('culDeSac')!);
    bringFeed(seed, game);
    say(game, 'put feed in coop');
    say(game, 'close coop');
    walk(game, ...coopToHome, 'south');
    const { mood } = game.getScene().player;
    assert.ok(runCommand(game, 'south').replies.includes(playerContent.better));
    assert.equal(game.getScene().player.mood, mood + playerContent.changes.porchTreasure);
    found++;
  }
  assert.ok(found > 3, `only ${found}`);
});

test('both quests can be done on one walk, and both leave their things', () => {
  for (const seed of seeds) {
    const game = newScaryGame(seed, []);
    leaveReady(game);
    walk(game, 'north', 'north', 'north');
    for (const exit of [...Array(4).fill('west'), ...Array(3).fill('north'), ...Array(5).fill('east')]) {
      walk(game, exit);
      say(game, 'take toy');
    }
    say(game, 'take feed');
    walk(game, ...Array<'south'>(5).fill('south'));
    if (game.getScene().id === 'stopEast') {
      walk(game, 'west');
    }
    if (game.getScene().side !== cornerContent.fence.stop) {
      say(game, 'cross');
    }
    say(game, 'throw toy over the fence');
    walk(game, 'south', 'south', 'south');
    assert.equal(say(game, 'toss the feed in the coop'), feed.inCoop);
    assert.equal(say(game, 'close the coop'), door.closeIn);
    walk(game, 'north', 'north', 'north');
    while (game.getScene().id !== 'street') {
      walk(game, 'west');
    }
    walk(game, 'south', 'south');
    assert.deepEqual(game.getScene().looseItems.map(item => item.name), [...porchContent.treasures.corner, ...porchContent.treasures.chickens]);
  }
});

test('no order of random commands at the coop gets the player stuck', () => {
  const lines = ['feed chickens', 'close coop', 'open coop', 'scatter feed', 'take chicken', 'north', 'south', 'wait', 'eat feed', 'throw feed', 'give feed to dogen', 'throw away feed'];
  for (const seed of seeds) {
    const random = seededRandom(seed);
    const game = bringFeed(seed);
    for (let i = 0; i < 60; i++) {
      say(game, lines[Math.floor(random() * lines.length)]);
    }
    while (game.getScene().id !== 'coop') {
      walk(game, 'south');
    }
    say(game, 'open coop');
    assert.equal(say(game, 'put feed in coop'), feed.inCoop);
    assert.equal(say(game, 'close coop'), door.closeIn);
  }
});

test('a broken edit to chickens.yaml is caught', () => {
  assert.doesNotThrow(() => loadChickens());
  assert.throws(() => loadChickens({ ...chickenContent, item: 'cake' }), /item is “cake”, which is not a portable thing/);
  assert.throws(() => loadChickens({ ...chickenContent, mapMarks: '?' }), /mapMarks has characters/);
});
