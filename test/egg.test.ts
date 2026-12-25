// The neighbor at 014 is one egg short, and there's one lying outside the coop once the
// chickens are in. If Dogen freaks out on the way it's a close call. The
// lines come from content/egg.yaml.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import eggContent from '../content/generated/egg.json' with { type: 'json' };
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import poopContent from '../content/generated/poop.json' with { type: 'json' };
import porchContent from '../content/generated/porch.json' with { type: 'json' };
import { loadEgg } from '../game.ts';
import { runCommand, scoresLine, takeableLine } from '../commands.ts';
import { bringChickensIn, crossTo, gameAt, goTo, leaveHome, newGame, newGameWithNpcs, seededRandom, seeds, type Game } from './helpers.ts';

const { give, knock, here, examine } = eggContent;
const { egg, 'car key': key, 'bowl of water': water, 'slice of cake': cake } = objectContent.portable;
const say = (game: Game, line: string) => runCommand(game, line).replies[0];
const carries = (game: Game, item: string) => game.getScene().carrying.includes(item);

// The chickens are in, and the player is outside 014 with an egg.
function withEgg(seed = 1): Game {
  const game = gameAt(seed, 'culDeSac');
  bringChickensIn(game);
  assert.equal(say(game, 'take egg'), egg.takeText);
  goTo(game, 'figwood007');
  crossTo(game, 'north');
  return game;
}

test('an egg for the neighbor brings his name, a key, and something on the porch', () => {
  for (const seed of seeds) {
    const game = withEgg(seed);
    assert.ok(game.getScene().description.includes(here.before));
    assert.equal(say(game, 'x neighbor'), examine.before);
    assert.equal(say(game, 'x walter'), 'You can’t see that here.', 'nobody has said his name');
    const scores = scoresLine(game);
    assert.equal(say(game, 'give egg to neighbor'), give.egg);
    assert.equal(scoresLine(game), scores, 'a good deed is never scored');
    assert.ok(!carries(game, 'egg') && carries(game, 'car key'));
    assert.ok(game.getScene().description.includes(here.after));
    assert.equal(say(game, 'x walter'), examine.after);
    assert.equal(say(game, 'x key'), key.carriedDetail);
    goTo(game, 'coop');
    assert.deepEqual(game.getScene().looseItems, [], 'no more eggs');
    goTo(game, 'porch');
    assert.ok(porchContent.treasures.egg.every(item => game.getScene().looseItems.some(({ name }) => name === item)));
  }
});

test('there’s no egg until the chickens are in, and its name gives nothing away', () => {
  const game = gameAt(1, 'coop');
  for (const word of ['egg', 'car key', 'key']) {
    assert.equal(say(game, `take ${word}`), 'There is nothing by that name you can take.');
  }
});

test('every way of taking the egg works', () => {
  for (const line of ['take egg', 'take the egg', 'take an egg', 'get egg', 'grab the egg', 'pick up the egg', 'pick the egg up', 'collect the egg', 'gather the eggs', 'gather eggs', 'take eggs', 'take the warm egg', 'take the egg from the flower bed', 'take egg out of the grass', 'reach for the egg']) {
    const game = gameAt(1, 'culDeSac');
    bringChickensIn(game);
    assert.equal(say(game, line).replace('One at a time. ', ''), egg.takeText, line);
  }
});

test('the eggs in the coop aren’t for taking', () => {
  const game = gameAt(1, 'culDeSac');
  bringChickensIn(game);
  assert.match(game.getScene().looseItems[0].description, /outside the coop/);
  for (const line of ['take the egg from the coop', 'take an egg from the chickens', 'take egg out of the straw', 'steal an egg', 'steal an egg from the coop', 'get an egg from inside the coop', 'reach into the coop', 'take an egg from under the hen', 'grab an egg out of the nest']) {
    assert.equal(say(game, line), eggContent.stealing, line);
    assert.ok(!carries(game, 'egg'), line);
  }
});

test('every way of giving it to him works, and so does knocking', () => {
  const lines = ['give egg to neighbor', 'give the egg to the neighbor', 'give the neighbor the egg', 'give neighbor egg', 'give the man an egg', 'give an egg to the man', 'give him the egg', 'give the egg to him', 'offer him the egg', 'hand the egg to the baker',
    'hand over the egg', 'give egg', 'give the egg', 'offer egg', 'deliver the egg', 'bring the neighbor the egg', 'bring egg to 014', 'give the egg to 014', 'give egg to man at 014', 'put the egg on the windowsill', 'put egg on doorstep', 'leave the egg at the door', 'leave egg on the porch', 'set the egg on the sill',
    'hand the egg through the window', 'knock', 'knock on door', 'knock on the door', 'knock at 014', 'ring the doorbell', 'ring doorbell', 'ring the bell', 'talk to the neighbor', 'talk to man', 'go to the door'];
  for (const line of lines) {
    assert.equal(say(withEgg(), line), give.egg, line);
  }
});

test('without the egg, with something else, or from across the street, he keeps waiting', () => {
  const game = withEgg();
  say(game, 'cross');
  assert.equal(say(game, 'give egg to neighbor'), give.tooFar);
  assert.equal(say(game, 'knock'), give.tooFar);
  say(game, 'cross');
  assert.equal(say(game, 'give leash to neighbor'), give.other.replace('{item}', 'leash'));
  assert.equal(say(game, 'give dogen the egg'), 'You offer Dogen the egg. He looks back at you. You keep it.');
  assert.ok(carries(game, 'egg'));
  say(game, 'give egg');
  assert.equal(say(game, 'give leash to walter'), give.thanks);
  assert.equal(say(game, 'talk to walter'), knock.after);
  assert.equal(say(game, 'give egg to walter'), 'You don’t have the egg.');
  const early = gameAt(1, 'figwood007');
  crossTo(early, 'north');
  assert.equal(say(early, 'knock on the door'), knock.before);
});

test('you hear him complain each time you walk near his house, until he has it', () => {
  const { mutter, lines } = eggContent;
  const complaint = (replies: string[]) => lines.find(line => replies.join(' ').includes(`“${line}”`));
  assert.ok(lines.every(line => /\begg/.test(line)), 'every line says what he needs');
  const game = gameAt(1, 'figwood005');
  const heard = new Set<string>();
  // Past his house and back, on each side of the street.
  for (const [side, text] of [['south', mutter.across], ['north', mutter.here]]) {
    crossTo(game, side as 'north' | 'south');
    for (let i = 0; i < 3; i++) {
      for (const [way, expected] of [
        ['east', text], ['east', mutter.nearby.replace('{way}', 'west')],
        ['west', text], ['west', mutter.nearby.replace('{way}', 'east')],
      ]) {
        const { replies } = runCommand(game, way);
        const line = complaint(replies);
        assert.ok(line && replies.join(' ').includes(expected.replace('{line}', line)), replies.join(' '));
        heard.add(line);
        assert.ok(complaint([say(game, 'listen')]), 'listening hears him too');
      }
    }
  }
  assert.equal(heard.size, lines.length);
  assert.equal(complaint(runCommand(game, 'west').replies), undefined, 'not from farther away');
  const done = withEgg();
  say(done, 'give egg');
  for (const way of ['east', 'west', 'west']) {
    assert.doesNotMatch(runCommand(done, way).replies.join(' '), /kitchen window/);
    assert.doesNotMatch(say(done, 'listen'), /kitchen window/);
  }
});

test('a freakout is a close call for the egg, and it never breaks', () => {
  let calls = 0;
  for (const seed of seeds) {
    const game = newGameWithNpcs(seed, { kind: 'husky', route: 'street', room: 'figwood009', step: 1, side: 'south' });
    leaveHome(game);
    bringChickensIn(game);
    say(game, 'take egg');
    goTo(game, 'stop');
    for (let i = 0; i < 60; i++) {
      const reply = runCommand(game, 'wait').replies.join(' ');
      assert.equal(eggContent.closeCalls.some(line => reply.includes(line)), reply.includes('Dogen freaks out'));
      calls += Number(reply.includes('Dogen freaks out'));
      assert.ok(carries(game, 'egg'));
    }
  }
  assert.ok(calls > 5, `${calls}`);
});

test('nothing else uses the egg up, wherever it’s tried', () => {
  const lines = ['eat egg', 'drop egg', 'throw the egg', 'throw away the egg', 'break the egg', 'give egg to dogen', 'feed the egg to dogen', 'throw egg over the fence', 'give egg to dogs', 'put egg in the coop', 'feed egg to chickens', 'put the egg in the garbage can', 'give egg to bill', 'cook the egg'];
  for (const room of ['coop', 'stop', 'parkingSpace', 'figwood005', 'culDeSac']) {
    const game = withEgg();
    goTo(game, room);
    for (const line of lines) {
      say(game, line);
      assert.ok(carries(game, 'egg'), `${line} in ${room}`);
    }
  }
});

test('once he has his egg he never yells about Dogen again', () => {
  const yells = (egg: boolean) => {
    const game = newGame(1, [200]);
    leaveHome(game);
    if (egg) {
      bringChickensIn(game);
      say(game, 'take egg');
    }
    goTo(game, 'figwood007');
    crossTo(game, 'north');
    if (egg) {
      say(game, 'give egg');
    }
    let replies = '';
    for (let i = 0; i < 250 && !game.getScene().dogen.poopsMade; i++) {
      replies = runCommand(game, 'wait').replies.join(' ');
    }
    assert.ok(replies.includes(poopContent.made));
    // Leaving it there still gets a word, by name.
    assert.equal(game.act({ type: 'move', exit: 'east' }).kind, 'message');
    return replies.includes('Get that dog out of here');
  };
  assert.ok(yells(false));
  assert.ok(!yells(true));
});

test('the cake can be eaten, and the water is Dogen’s', () => {
  const game = withEgg();
  say(game, 'give egg');
  goTo(game, 'porch');
  assert.doesNotMatch(takeableLine(game)!, /water/);
  for (const line of ['take water', 'take the bowl', 'pick up the bowl of water', 'get the water bowl']) {
    assert.equal(say(game, line), water.stays, line);
  }
  for (const line of ['give dogen water', 'give water to dogen', 'give dogen the water', 'give him the bowl of water', 'offer dogen some water', 'give the bowl to dogen']) {
    assert.equal(say(game, line), water.dogenText, line);
  }
  for (const line of ['eat cake', 'eat the cake', 'eat a piece of cake', 'eat the slice of cake', 'eat some lemon cake', 'have some cake', 'try the cake', 'have a bite of cake', 'take a bite of the cake']) {
    assert.equal(say(game, line), cake.eatText, line);
  }
  assert.equal(say(game, 'take cake'), cake.takeText);
  say(game, 'take cookies');
  goTo(game, 'walkway');
  assert.ok(!game.getScene().description.includes(porchContent.waiting), 'the bowl alone isn’t news');
});

test('no order of random commands gets the player stuck', () => {
  const lines = ['take egg', 'north', 'south', 'east', 'west', 'cross', 'wait', 'eat egg', 'give egg to dogen', 'open coop', 'knock'];
  for (const seed of seeds) {
    const random = seededRandom(seed);
    const game = gameAt(seed, 'culDeSac');
    bringChickensIn(game);
    for (let i = 0; i < 80; i++) {
      say(game, lines[Math.floor(random() * lines.length)]);
    }
    if (!carries(game, 'car key')) {
      if (!carries(game, 'egg')) {
        goTo(game, 'coop');
        assert.equal(say(game, 'take egg'), egg.takeText);
      }
      goTo(game, 'figwood007');
      crossTo(game, 'north');
      assert.equal(say(game, 'give egg'), give.egg);
    }
  }
});

test('a broken edit to egg.yaml is caught', () => {
  assert.doesNotThrow(() => loadEgg());
  assert.throws(() => loadEgg({ ...eggContent, item: 'cake' }), /item is “cake”, which objects.yaml doesn’t mark fromQuest/);
  assert.throws(() => loadEgg({ ...eggContent, closeCalls: [] }), /closeCalls needs at least one/);
  assert.throws(() => loadEgg({ ...eggContent, lines: [] }), /at least one of lines/);
  assert.throws(() => loadEgg({ ...eggContent, heardFrom: { figwood005: 'west' } }), /his house is west of “figwood005”/);
});
