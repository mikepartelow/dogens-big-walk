// About the game: the `about` command, and the same text once a walk ends.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { ABOUT_GO_BACK, endingParagraphs, GAME_TITLE, runCommand, scoresLine } from '../commands.ts';
import { readingPage } from '../terminal-screen.ts';
import aboutContent from '../content/generated/about.json' with { type: 'json' };
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import { newGame, newGameWithNpcs } from './helpers.ts';

const { paragraphs } = aboutContent;

test('about can be asked for in the ways a player might say it, for free', () => {
  for (const line of [
    'about', 'ABOUT', ' about ', 'about?', 'about this', 'about the game', 'about this game', 'about game', 'about dogen’s big walk', "about dogen's big walk",
    'about big walk', 'show about', 'read about', 'read the about page', 'look at the about page', 'show me the credits', 'credits', 'the credits',
    'tell me about this game', 'tell me about the game', 'tell me more about the game', 'read about the game', 'what is this?', 'what’s this game?',
    "what's this game about", 'what is the game about?', 'what is this about', 'what is dogen’s big walk?', 'who made this?', 'who wrote this game', 'who created the game',
  ]) {
    const game = newGame();
    const before = game.getScene();
    const turn = runCommand(game, line);
    assert.deepEqual(turn, { output: [], replies: [], quit: false, over: false, about: paragraphs }, line);
    assert.deepEqual(game.getScene(), before, line);
  }
});

test('about doesn’t take over what other commands say', () => {
  for (const line of ['look', 'help', 'version', 'walk about', 'who is dogen', 'tell him about the egg', 'read note', 'more']) {
    assert.equal(runCommand(newGame(), line).about, undefined, line);
  }
});

test('help offers about', () => {
  const [output] = runCommand(newGame(), 'help').output;
  assert.match(output.kind === 'text' ? output.text : '', /\babout\b/);
});

// Going around the block and home, without tiring him out.
function endWalk() {
  const game = newGame();
  const lines = ['leash dogen', 'open door', 'north', 'south', 'close door', 'unleash dogen'];
  return { game, turns: lines.map(line => runCommand(game, line)) };
}

test('it’s read once when the walk ends, and only then', () => {
  const { game, turns } = endWalk();
  assert.deepEqual(turns.map(turn => turn.over), [false, false, false, false, false, true]);
  assert.deepEqual(turns.map(turn => turn.about), [undefined, undefined, undefined, undefined, undefined, paragraphs]);
  const after = runCommand(game, 'look');
  assert.deepEqual([after.over, after.about], [true, undefined]);
  assert.deepEqual(runCommand(game, 'about').about, paragraphs, 'and it can still be asked for');
});

test('it’s read when the walk ends before it starts, too', () => {
  for (let seed = 0; seed < 30; seed++) {
    const turn = runCommand(newGameWithNpcs(seed), 'open door');
    assert.deepEqual(turn.about, turn.over ? paragraphs : undefined);
  }
});

function pageFor(text: string[], from: number, columns: number, rows: number) {
  const game = newGame();
  return readingPage({ bar: { title: GAME_TITLE, scores: scoresLine(game) } }, text, from, columns, rows);
}
const spaced = (texts: string[]) => texts.flatMap(text => ['', text]);

test('an ending is read in paragraphs, all of it at once in a standard terminal, with about right after', () => {
  const { turns } = endWalk();
  const { home, later, over, pariah, forgiven } = dogenContent;
  const [ending] = turns.at(-1)!.replies;
  assert.ok(ending.endsWith(`${home}\n\n${later.bored}`), ending);
  for (const [day, ...leftBehind] of [[later.bored], [later.tired], [later.bored, pariah], [later.tired, forgiven]]) {
    const replies = [[ending.replace(later.bored, day), ...leftBehind].join('\n\n'), over];
    const parts = endingParagraphs(replies);
    assert.deepEqual(parts.slice(1), [day, ...leftBehind, over]);
    const text = ['> unleash dogen', ...spaced([...parts, ...paragraphs, 'Press Enter for a new walk, or type quit.'])];
    const { lines, page } = pageFor(text, 0, 80, 24);
    // A blank line on both sides of every part.
    const shown = lines.join('\n').split('\n\n').map(part => part.replaceAll('\n', ' '));
    for (const part of [...parts, paragraphs[0]]) {
      assert.ok(shown.includes(part), part);
    }
    // Enter once shows the rest.
    const rest = pageFor(text, page - 1, 80, 24);
    assert.equal(rest.scroll, rest.maxScroll);
    assert.ok(rest.lines.includes('Press Enter for a new walk, or type quit.'));
  }
});

test('in a small window all of it can be read, a page at a time', () => {
  const text = ['> about', ...spaced([...paragraphs, ABOUT_GO_BACK])];
  for (const [columns, rows] of [[40, 24], [30, 10], [80, 8]]) {
    let read = '';
    let from = 0;
    for (;;) {
      const { lines, maxScroll, scroll, page } = pageFor(text, from, columns, rows);
      assert.equal(lines.length, rows - 1);
      assert.ok(lines.every(line => line.length < columns), `${columns}x${rows}`);
      assert.equal(lines.at(-1) === '▼ Enter for more', scroll < maxScroll);
      read += ` ${lines.slice(2).join(' ')}`;
      if (scroll === maxScroll) {
        break;
      }
      from = scroll + page;
    }
    for (const word of text.join(' ').split(/\s+/)) {
      assert.ok(read.includes(word), `${columns}x${rows}: ${word}`);
    }
  }
});

test('it gives nothing away', () => {
  assert.doesNotMatch(paragraphs.join(' '), /quest|tire|fog|goal|chicken|egg|\bkey\b|porch/i);
});

test('the plain transcript has it too', () => {
  const walk = execFileSync('node', ['walk.ts'], { input: 'about\nquit\n', encoding: 'utf8' });
  assert.ok(walk.includes(paragraphs.join('\n\n')));
});
