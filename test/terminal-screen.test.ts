// Terminal screen tests: the description box, the map box and the replies
// fit the window at every size, and change shape when it gets small.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { layout, type Screen } from '../terminal-screen.ts';
import { renderMap, MAP_REACH } from '../minimap.ts';
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import playerContent from '../content/generated/player.json' with { type: 'json' };
import { describeRoom, fitParagraphs, GAME_TITLE, scoresLine } from '../commands.ts';
import { gameAt, leaveHome, newGame, routes } from './helpers.ts';

function screenFor(overrides: Partial<Screen> = {}): Screen {
  const game = newGame();
  leaveHome(game);
  const room = describeRoom(game);
  return {
    bar: { title: GAME_TITLE, scores: scoresLine(game) },
    title: room.kind === 'room' ? room.name : '',
    description: room.kind === 'room' ? room.paragraphs : [],
    scroll: 0,
    map: (columns, rows) => renderMap(game.getMap(MAP_REACH), columns, rows),
    log: ['> open door', 'You open the front door.', '> north'],
    ...overrides,
  };
}

test('every size fills the window without running past its edge', () => {
  for (const [columns, rows] of [[120, 40], [100, 30], [80, 24], [79, 30], [60, 24], [40, 24], [39, 20], [30, 10]]) {
    const { lines } = layout(screenFor(), columns, rows);
    assert.equal(lines.length, rows - 1, `${columns}x${rows} leaves the last row for the prompt`);
    for (const line of lines) {
      assert.ok(line.length < columns, `${columns}x${rows}: ${line}`);
    }
  }
});

test('wide windows put the description and the map side by side', () => {
  const { lines, mode } = layout(screenFor(), 100, 30);
  assert.equal(mode, 'side');
  assert.match(lines[1], /^┌─ 001 Figwood Drive ─+┐ ┌─+┐$/);
  assert.ok(lines.some(line => line.includes('@')), 'the map is on screen');
});

test('a standard 80 by 24 window is wide enough for side by side', () => {
  assert.equal(layout(screenFor(), 80, 24).mode, 'side');
  assert.equal(layout(screenFor(), 79, 24).mode, 'stacked');
});

test('narrow windows stack the map above the description', () => {
  const { lines, mode } = layout(screenFor(), 60, 30);
  assert.equal(mode, 'stacked');
  const mapAt = lines.findIndex(line => line.includes('@'));
  const roomAt = lines.findIndex(line => line.includes('Figwood Drive'));
  assert.ok(mapAt < roomAt);
});

test('a window too small for the map says so, and the map comes back when it grows', () => {
  const small = layout(screenFor(), 36, 14);
  assert.equal(small.mode, 'noMap');
  assert.ok(!small.lines.join('\n').includes('@'));
  assert.match(small.lines.join(' '), /Make the window bigger to see/);
  assert.equal(layout(screenFor(), 100, 30).mode, 'side');
});

test('a long description scrolls, and the box says how', () => {
  const long = screenFor({ description: Array.from({ length: 30 }, (_, i) => `Paragraph ${i + 1}. ${'All of this is worth reading. '.repeat(4).trim()}`) });
  const first = layout(long, 100, 24);
  assert.ok(first.maxScroll > 0);
  assert.match(first.lines.find(line => line.startsWith('└'))!, /▼ Enter for more/);
  const last = layout({ ...long, scroll: 999 }, 100, 24);
  assert.equal(last.scroll, last.maxScroll);
  assert.match(last.lines.find(line => line.startsWith('└'))!, /▲ Enter for the top/);
  assert.ok(last.lines.some(line => line.includes('Paragraph 30.')));
});

test('a roomy window puts a blank line between paragraphs', () => {
  const description = ['First here.', 'Then the ways on.', 'Someone is coming.'];
  const { lines } = layout(screenFor({ description }), 120, 40);
  assert.deepEqual(lines.slice(2, 7).map(line => line.slice(2, 30).trim()), ['First here.', '', 'Then the ways on.', '', 'Someone is coming.']);
});

test('a small window runs the first paragraphs together, and only as many as it must', () => {
  const texts = ['one', 'two', 'three', 'four'];
  assert.deepEqual(fitParagraphs(texts, some => some.length <= 4), texts);
  assert.deepEqual(fitParagraphs(texts, some => some.length <= 3), ['one two', 'three', 'four']);
  assert.deepEqual(fitParagraphs(texts, () => false), ['one two three four']);
});

test('spacing out a room never hides any of it, or squeezes the replies', () => {
  for (const roomId of routes().keys()) {
    for (const seed of [1, 2, 3, 4, 5]) {
      const room = describeRoom(gameAt(seed, roomId));
      assert.ok(room.kind === 'room');
      assert.equal(room.paragraphs.join(' '), room.lines.join(' '), 'both say the same');
      for (const [columns, rows] of [[120, 40], [100, 30], [80, 24], [60, 30], [40, 24], [36, 14]]) {
        const where = `${roomId}, seed ${seed}, ${columns}x${rows}`;
        const spaced = layout(screenFor({ description: room.paragraphs }), columns, rows);
        const solid = layout(screenFor({ description: [room.lines.join(' ')] }), columns, rows);
        assert.equal(spaced.maxScroll, solid.maxScroll, where);
        assert.ok(spaced.page === solid.page || rows - 1 - 1 - (spaced.page + 2) - 1 >= 7, where);
      }
    }
  }
});

test('the newest replies sit at the bottom, right above the prompt', () => {
  const { lines } = layout(screenFor(), 100, 30);
  assert.equal(lines.at(-1), '> north');
  assert.equal(lines.at(-2), 'You open the front door.');
});

test('the title bar runs along the very top, name left and scores right', () => {
  for (const [columns, rows] of [[120, 40], [80, 30], [78, 24]]) {
    const { lines } = layout(screenFor(), columns, rows);
    assert.match(lines[0], /^ Dogen’s Big Walk +Dogen’s mood: good boy  Your mood: delighted  Poop 0\/0 $/);
    assert.equal(lines[0].length, columns - 1);
  }
  assert.match(layout(screenFor(), 62, 24).lines[0], /^ +Dogen’s mood: good boy  Your mood: delighted  Poop 0\/0 $/, 'the scores stay when both don’t fit');
  assert.match(layout(screenFor(), 45, 10).lines[0], /^ +Dogen: good boy  You: delighted  Poop 0\/0 $/, 'with shorter labels when they need them');
});

test('the title bar fits 80 columns whatever the moods are', () => {
  const longest = (moods: string[]) => moods.reduce((a, b) => (b.length > a.length ? b : a));
  const scores = `Dogen’s mood: ${longest(dogenContent.moods)}  Your mood: ${longest(playerContent.moods)}  Poop 2/2`;
  const { lines } = layout({ ...screenFor(), bar: { title: GAME_TITLE, scores } }, 80, 24);
  assert.ok(lines[0].startsWith(` ${GAME_TITLE}  `) && lines[0].endsWith(`${scores} `), lines[0]);
});

test('styling the title bar changes only the title bar', () => {
  const plain = layout(screenFor(), 100, 30).lines;
  const styled = layout(screenFor({ styleBar: bar => `<${bar}>` }), 100, 30).lines;
  assert.deepEqual(styled, [`<${plain[0]}>`, ...plain.slice(1)]);
});
