// Reading on when a description is longer than its box: the ways to ask for
// more, and what they must leave alone.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readScroll, runCommand } from '../commands.ts';
import { leaveHome, newGame } from './helpers.ts';

test('the natural ways to ask for more all read on', () => {
  for (const line of ['more', 'More', 'read more', 'show more', 'show me more', 'see the rest', 'read the rest', 'read the rest of the description',
    'scroll', 'scroll down', 'scroll the description down', 'scroll the text', 'page down', 'next page', 'keep reading', 'read on', 'continue']) {
    assert.equal(readScroll(line), 'more', line);
  }
  for (const line of ['scroll up', 'scroll back', 'scroll back up', 'scroll the text up', 'page up', 'previous page']) {
    assert.equal(readScroll(line), 'back', line);
  }
  for (const line of ['top', 'the top', 'scroll to top', 'scroll to the top', 'go to the top', 'scroll back to the top']) {
    assert.equal(readScroll(line), 'top', line);
  }
});

test('ordinary commands never scroll', () => {
  for (const line of ['', 'look', 'read', 'read note', 'read the note', 'go back', 'back', 'go on', 'uphill', 'go down', 'take more bags', 'look up', 'west', 'wait', 'take stick']) {
    assert.equal(readScroll(line), undefined, line);
  }
});

test('asking for more takes no time, and says so when nothing is hidden', () => {
  const game = newGame();
  leaveHome(game);
  const { turns, id } = game.getScene();
  const turn = runCommand(game, 'read more');
  assert.deepEqual(turn.replies, ['That’s all there is to read here.']);
  assert.equal(game.getScene().turns, turns);
  assert.equal(game.getScene().id, id);
});
