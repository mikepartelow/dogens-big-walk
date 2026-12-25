// What the neighbors leave on the porch after a quest: nothing until it's done,
// then a thank-you to be found on the way home, and never a score.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import cornerContent from '../content/generated/corner.json' with { type: 'json' };
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import playerContent from '../content/generated/player.json' with { type: 'json' };
import poopContent from '../content/generated/poop.json' with { type: 'json' };
import porchContent from '../content/generated/porch.json' with { type: 'json' };
import { createGame, loadMap, loadPorch } from '../game.ts';
import { describeRoom, fitParagraphs, runCommand, scoresLine } from '../commands.ts';
import { leaveHome, newMoodyGame, newScaryGame, seededRandom, seeds, walk, type Game } from './helpers.ts';

const { corner } = porchContent.treasures;
const say = (game: Game, line: string) => runCommand(game, line).replies[0];
const names = (game: Game) => game.getScene().looseItems.map(item => item.name);

// Around the loop with the toy, back to the corner to hand it over if `give`,
// and home to the foot of the walkway.
function backHome(seed: number, give = true, game = newScaryGame(seed, [])): { game: Game; toy: string } {
  leaveHome(game);
  assert.deepEqual(corner.filter(item => names(game).includes(item)), []);
  let toy = '';
  for (const exit of [...Array(4).fill('west'), ...Array(3).fill('north'), ...Array(5).fill('east'), ...Array(5).fill('south')]) {
    walk(game, exit);
    toy ||= game.getScene().looseItems.find(item => cornerContent.toys.some(toy => toy.toy.endsWith(item.name)))?.name ?? '';
    say(game, 'take toy');
  }
  if (give) {
    if (game.getScene().side !== 'south') {
      say(game, 'cross');
    }
    say(game, 'give toy to dogs');
  }
  walk(game, ...Array(6).fill('west'));
  return { game, toy };
}

test('nothing is on the porch until the dogs have their toy, and nobody says anything about it', () => {
  const { game } = backHome(1, false);
  assert.ok(!game.getScene().description.includes(porchContent.waiting));
  assert.equal(say(game, 'take note'), 'There is nothing by that name you can take.');
  walk(game, 'south', 'south');
  assert.deepEqual(names(game), []);
});

test('a thank-you note from the dog and a bag of treats are waiting, once', () => {
  for (const seed of seeds) {
    const { game, toy } = backHome(seed);
    assert.ok(game.getScene().description.includes(porchContent.waiting));
    const scores = scoresLine(game);
    walk(game, 'south');
    assert.ok(game.getScene().description.includes(porchContent.waiting));
    walk(game, 'south');
    assert.deepEqual(names(game), corner);
    const note = say(game, 'read note');
    assert.ok(note.includes(`finding my ${toy}`), note);
    assert.ok(cornerContent.names.some(name => note.includes(`Your friend, ${name.toUpperCase()}.`)), note);
    say(game, 'take note');
    assert.equal(say(game, 'read the note'), note, 'the same in your hand');
    say(game, 'take treats');
    assert.deepEqual(names(game), []);
    walk(game, 'north');
    assert.ok(!game.getScene().description.includes(porchContent.waiting));
    assert.equal(scoresLine(game), scores, 'a good deed is never scored');
  }
});

test('each present has its own line in the description', () => {
  const { game } = backHome(4);
  walk(game, 'south', 'south');
  const presents = game.getScene().looseItems.map(item => item.description);
  assert.equal(presents.length, corner.length);
  const room = describeRoom(game);
  assert.ok(room.kind === 'room' && room.paragraphs.includes(presents.join('\n')));
  assert.ok(room.kind === 'room' && presents.every(line => room.lines.includes(line)), 'and in the plain transcript');
  // With no room to spare, the list still starts on a line of its own.
  assert.deepEqual(fitParagraphs(['Here.', 'Ways on.', 'A note.\nA mug.'], () => false), ['Here. Ways on.\nA note.\nA mug.']);
});

test('the driveway shows there’s something on the porch, for whoever comes home by the garage', () => {
  const { game } = backHome(2);
  walk(game, 'east');
  assert.ok(game.getScene().description.includes(porchContent.waiting));
  walk(game, 'south');
  assert.ok(game.getScene().description.includes(porchContent.waiting));
});

test('every way of saying it takes, reads and gives the treasures', () => {
  const { game } = backHome(3);
  walk(game, 'south', 'south');
  const [note, treats] = [objectContent.portable['thank-you note'], objectContent.portable['bag of dog treats']];
  const fresh = () => {
    const { game } = backHome(3);
    walk(game, 'south', 'south');
    return game;
  };
  for (const [item, words] of [[note, ['thank-you note', ...note.aliases]], [treats, ['bag of dog treats', ...treats.aliases]]] as const) {
    for (const word of words) {
      for (const line of [`take ${word}`, `take the ${word}`, `pick up the ${word}`, `pick the ${word} up`, `grab ${word}`, `get the ${word}`]) {
        assert.equal(say(fresh(), line), item.takeText, line);
      }
    }
  }
  const read = say(game, 'x note');
  for (const line of ['read note', 'read the note', 'read thank you note', 'read the card', 'look at the note', 'examine the thank-you note', 'inspect letter']) {
    assert.equal(say(game, line), read, line);
  }
  assert.equal(say(game, 'give dogen a treat'), 'You don’t have the bag of dog treats.');
  say(game, 'take treats');
  for (const line of [
    'give dogen a treat', 'give dogen treat', 'give dogen the treats', 'give dogen treats', 'give dogen a dog treat', 'give dogen some treats', 'give dogen one of the treats', 'give dogen another treat',
    'give treat to dogen', 'give a treat to dogen', 'give the treats to dogen', 'give the dog treats to dogen', 'give him a treat', 'give the dog a treat', 'give a treat to the dog', 'give dogen his treat',
    'feed dogen', 'feed dogen a treat', 'feed the treats to dogen', 'feed dogen with a treat', 'offer dogen a treat', 'toss dogen a treat', 'throw a treat to dogen', 'treat dogen', 'reward dogen with a treat', 'give dogen a biscuit', 'give dogen the bag of dog treats',
  ]) {
    assert.equal(say(game, line), dogenContent.give.treat, line);
  }
  assert.ok(game.getScene().inventory.includes(treats.inventoryLabel), 'there are plenty');
});

test('Dogen lunges for the treats each time until you take them, and only you can give him one', () => {
  const { game } = backHome(5);
  walk(game, 'south');
  assert.equal(say(game, 'south'), dogenContent.lungesAt);
  assert.equal(game.getScene().dogen.stop, undefined);
  assert.equal(say(game, 'give dogen a treat'), 'You don’t have the bag of dog treats.');
  walk(game, 'north');
  assert.equal(say(game, 'south'), dogenContent.lungesAt);
  say(game, 'take treats');
  walk(game, 'north');
  assert.equal(say(game, 'south'), 'Front Porch', 'the note alone doesn’t interest him');
});

test('finding what a quest left cheers the player up, the first time only', () => {
  let found = 0;
  for (const seed of seeds) {
    const game = newMoodyGame(seed, [], { scaryCorner: true });
    // An animal outside the door is one way to a worse mood.
    say(game, 'open door');
    if (game.getScene().ended || !game.getScene().dogen.calming) {
      continue;
    }
    while (game.getScene().dogen.calming) {
      say(game, 'wait');
    }
    backHome(seed, true, game);
    const { mood } = game.getScene().player;
    assert.equal(mood, playerContent.changes.freakout);
    walk(game, 'south');
    const { replies } = runCommand(game, 'south');
    assert.ok(replies.includes(playerContent.better), replies.join(' '));
    const better = mood + playerContent.changes.porchTreasure;
    assert.equal(game.getScene().player.mood, better);
    walk(game, 'north', 'south');
    say(game, 'take note');
    assert.equal(game.getScene().player.mood, better);
    found++;
  }
  assert.ok(found > 3, `only ${found}`);
});

test('the first treat calms Dogen the most, and isn’t used up while he’s calm already', () => {
  // He poops outside 014 after the treats are in hand, twice, and gets yelled at.
  const game = createGame(seededRandom(1), [], { poops: [100, 105], playerMood: false });
  say(game, 'take bag');
  backHome(1, true, game);
  walk(game, 'south', 'south');
  say(game, 'take treats');
  say(game, 'give dogen a treat');
  walk(game, 'north', 'north', 'east', 'east', 'east', 'east');
  assert.equal(game.getScene().id, poopContent.dislikesDogs.room);
  if (game.getScene().side !== poopContent.dislikesDogs.side) {
    say(game, 'cross');
  }
  const yelledAt = () => {
    const { poopsMade } = game.getScene().dogen;
    for (let i = 0; i < 120 && game.getScene().dogen.poopsMade === poopsMade; i++) {
      say(game, 'wait');
    }
    return game.getScene().dogen.mood;
  };
  assert.equal(yelledAt(), poopContent.dislikesDogs.mood);
  say(game, 'give dogen a treat');
  assert.equal(game.getScene().dogen.mood, Math.max(0, poopContent.dislikesDogs.mood - dogenContent.give.treatCalms));
  say(game, 'pick up poop');
  const again = yelledAt();
  assert.ok(again > 0);
  assert.equal(say(game, 'give dogen a treat'), dogenContent.give.treat);
  assert.equal(game.getScene().dogen.mood, again - dogenContent.give.calms, 'the second one helps less');
});

test('a broken edit to porch.yaml is caught', () => {
  assert.doesNotThrow(() => loadPorch());
  assert.throws(() => loadPorch({ ...porchContent, treasures: { ...porchContent.treasures, corner: ['thank-you note', 'cake'] } }),
    /treasures lists “cake”[^]*“bag of dog treats” is a porchTreasure, but no quest leaves it/);
  assert.throws(() => loadPorch({ ...porchContent, seenFrom: ['lawn'] }), /seenFrom names “lawn”/);
  assert.throws(() => loadMap(undefined, { ...objectContent.portable, stick: { inventoryLabel: 'a stick', porchTreasure: true } }),
    /“stick” is placed in plank, but it only turns up on the porch/);
});
