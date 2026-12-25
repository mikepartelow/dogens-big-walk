import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MAX_WIDTH, title, wrapText, wrapWidth } from '../terminal-text.ts';
import { describeRoom, runCommand } from '../commands.ts';
import { gameAt, routes } from './helpers.ts';

const overlook =
  'Through a gap in the foliage you can see the creek below and the roofs along Figwood Drive. ' +
  'The trail bend is west. The cul-de-sac is east.';

test('wraps at spaces and never splits a word', () => {
  const wrapped = wrapText(overlook, 40);
  for (const row of wrapped.split('\n')) {
    assert.ok(row.length <= 40, `too long: ${row}`);
  }
  assert.equal(wrapped.replaceAll('\n', ' '), overlook);
  assert.ok(wrapped.includes('cul-de-sac'));
});

test('keeps short lines, line breaks and indents', () => {
  assert.equal(wrapText('short', 40), 'short');
  assert.equal(wrapText('one\ntwo', 40), 'one\ntwo');
  assert.equal(wrapText('  aaa bbb ccc', 9), '  aaa bbb\n  ccc');
});

test('a word longer than the width stays whole', () => {
  assert.equal(wrapText('a supercalifragilistic b', 10), 'a\nsupercalifragilistic\nb');
});

test('no wrapping when output is not a terminal', () => {
  assert.equal(wrapWidth({ isTTY: false, columns: 40 }), undefined);
  assert.equal(wrapText(overlook, undefined), overlook);
});

test('width follows the window, up to the readable maximum', () => {
  assert.equal(wrapWidth({ isTTY: true, columns: 60 }), 59);
  assert.equal(wrapWidth({ isTTY: true, columns: 200 }), MAX_WIDTH);
  assert.equal(wrapWidth({ isTTY: true }), MAX_WIDTH);
});

test('room titles are bold only in a terminal without NO_COLOR', () => {
  assert.equal(title('Ridge Overlook', { isTTY: false }, {}), 'Ridge Overlook');
  assert.equal(title('Ridge Overlook', { isTTY: true }, { NO_COLOR: '1' }), 'Ridge Overlook');
  assert.equal(title('Ridge Overlook', { isTTY: true }, {}), '\x1b[1mRidge Overlook\x1b[22m');
});

test('every room and its help wrap to 50 columns without losing a word', () => {
  for (const roomId of routes().keys()) {
    const game = gameAt(1, roomId);
    const outputs = [describeRoom(game), ...runCommand(game, 'help').output];
    for (const output of outputs) {
      const text = output.kind === 'room' ? output.lines.join('\n') : output.kind === 'text' ? output.text : '';
      const wrapped = wrapText(text, 50);
      assert.equal(wrapped.replace(/\s+/g, ' '), text.replace(/\s+/g, ' '), roomId);
      for (const row of wrapped.split('\n')) {
        assert.ok(row.length <= 50 || !row.trim().includes(' '), `${roomId}: ${row}`);
      }
    }
  }
});
