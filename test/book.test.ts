// The copy of Zen Mind, Beginner’s Mind in the little free library: taking it,
// reading it, and the ways a player might say either.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import poopContent from '../content/generated/poop.json' with { type: 'json' };
import { helpText, runCommand } from '../commands.ts';
import { gameAt, walk, type Game } from './helpers.ts';

const { book } = objectContent.portable;
const say = (game: Game, line: string) => runCommand(game, line).replies[0];
const carrying = (game: Game) => game.getScene().carrying.includes('book');
const atLibrary = () => gameAt(1, 'figwood003');

const names = [
  'book', 'the book', 'a book', 'zen book', 'the zen book', 'library book', 'the book about zen', 'zen', 'zen mind', 'zen mind beginners mind',
  'zen mind, beginner’s mind', "Zen Mind, Beginner's Mind", '“Zen Mind, Beginner’s Mind”', "\"zen mind, beginner's mind\"", 'zen mind and beginner’s mind',
  'beginner’s mind', 'the copy of zen mind', 'a copy of zen mind, beginner’s mind', 'the zen mind book',
];

test('reading it is enlightening', () => {
  const game = atLibrary();
  assert.equal(say(game, 'read book'), 'Ah. Enlightening.');
  assert.equal(say(game, 'take book'), book.takeText);
  assert.ok(game.getScene().inventory.includes(book.inventoryLabel));
  walk(game, 'east');
  const { turns } = game.getScene();
  assert.equal(say(game, 'read book'), 'Ah. Enlightening.');
  assert.equal(say(game, 'read book'), 'Ah. Enlightening.', 'as often as you like');
  assert.equal(game.getScene().turns, turns, 'and it’s free');
});

test('it can be called by its title, or just the book', () => {
  for (const name of names) {
    for (const line of [`take ${name}`, `pick up ${name}`, `grab ${name}`, `borrow ${name}`, `take ${name} from the library`, `get ${name} out of the little free library`]) {
      const game = atLibrary();
      assert.equal(say(game, line), book.takeText, line);
      assert.ok(carrying(game), line);
      assert.equal(say(game, `read ${name}`), book.readText, name);
      assert.equal(say(game, `look at ${name}`), book.carriedDetail, name);
    }
  }
});

test('taking and reading can be said the ways a player might say them', () => {
  for (const line of ['take out the book', 'pick the book up', 'pick a book', 'pick out a book', 'choose a book', 'take a book', 'take one book', 'take the books', 'remove the book from the library', 'take all']) {
    const game = atLibrary();
    say(game, line);
    assert.ok(carrying(game), line);
  }
  const game = atLibrary();
  say(game, 'take book');
  for (const line of ['read', 'read it', 'read my book', 'read this book', 'read from the book', 'read some of the book', 'read a page of the book', 'read the book again', 'read the book aloud',
    'read the book to dogen', 'read to dogen', 'read it to him', 'open the book', 'open up the book', 'flip through the book', 'leaf through the book', 'study zen mind', 'browse the book', 'have a read of the book', 'look in the book', 'look through the book', 'please read the book', 'read the book!']) {
    assert.equal(say(game, line), book.readText, line);
  }
});

test('looking at it isn’t reading it, and the library is still the library', () => {
  const game = atLibrary();
  assert.ok(game.getScene().looseItems.some(({ name, description }) => name === 'book' && description === book.visibleText));
  assert.equal(say(game, 'examine book'), book.detail);
  for (const line of ['examine library', 'read library', 'x little free library']) {
    assert.equal(say(game, line), objectContent.scenery['little free library'].detail, line);
  }
  say(game, 'take book');
  assert.ok(!game.getScene().looseItems.some(({ name }) => name === 'book'));
  assert.equal(say(game, 'take book'), 'You already have the book.');
  assert.equal(say(game, 'give the book to dogen'), dogenContent.give.other.replace('{item}', 'book'));
  assert.ok(carrying(game));
});

test('there’s nothing to read without it, and help offers it only once you have it', () => {
  const game = gameAt(1, 'figwood007');
  assert.equal(say(game, 'read'), 'What do you want to examine?');
  assert.equal(say(game, 'read book'), 'You can’t see that here.');
  assert.equal(say(game, 'take book'), 'There is no book here.');
  const library = atLibrary();
  assert.ok(!helpText(library).includes('read book'));
  say(library, 'take book');
  assert.ok(helpText(library).includes('read book'));
});

test('it can’t be put back, however the player tries', () => {
  const game = atLibrary();
  say(game, 'take book');
  for (const line of ['put the book back', 'put book back', 'put back the book', 'put it back', 'return the book', 'return it', 'return book to library', 'return the book to the little free library',
    'put the book in the library', 'put the book back in the library', 'put it back in the library', 'put the book on the shelf', 'put the book back on the top shelf', 'put the book back where i found it',
    'put zen mind, beginner’s mind back', "put Zen Mind, Beginner's Mind in the library", 'return zen mind', 'leave the book', 'leave the book here', 'leave the book in the library', 'drop the book', 'drop the book off at the library',
    'put the book down', 'put down the book', 'donate the book', 'donate the book to the library', 'give the book back', 'give the book to the library', 'give the library the book', 'give the library its book back',
    'take the book back', 'take the book back to the library', 'bring back the book', 'replace the book', 'please return the book', 'get rid of the book']) {
    assert.equal(say(game, line), 'Maybe you should keep that. It’s nothing special.', line);
    assert.ok(carrying(game), line);
  }
  walk(game, 'east');
  assert.equal(say(game, 'return the book'), poopContent.throwAway.notThat, 'the library isn’t here');
  assert.ok(carrying(game));
});

test('putting it back doesn’t take over other commands', () => {
  const game = atLibrary();
  assert.equal(say(game, 'return the book'), 'You don’t have the book.');
  assert.equal(say(game, 'take the book back'), book.takeText, 'without it, that’s taking it');
  assert.equal(say(game, 'take the book from the library'), 'You already have the book.');
  assert.equal(say(game, 'give the book to dogen'), dogenContent.give.other.replace('{item}', 'book'));
  assert.ok(say(game, 'hang the leash on the library').startsWith(objectContent.scenery['little free library'].hangText));
});
