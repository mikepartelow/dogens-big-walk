// Help tests: the help reply lists only commands that can work where the
// player is standing. Also what the game says when it can't tell what was typed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import { runCommand } from '../commands.ts';
import { gameAt, goTo, leaveReady, newGame, newGameWithNpcs, routes, seeds, type Game } from './helpers.ts';

function help(game: Game): string {
  const [output] = runCommand(game, 'help').output;
  assert.equal(output.kind, 'text');
  return output.text;
}

test('put leash on hook is offered only in the entryway while you hold the leash', () => {
  const game = newGame();
  assert.doesNotMatch(help(game), /put leash on hook/);
  runCommand(game, 'take leash');
  assert.match(help(game), /put leash on hook/);
  runCommand(game, 'leash dogen');
  runCommand(game, 'open door');
  runCommand(game, 'north');
  assert.doesNotMatch(help(game), /put leash on hook/);
  runCommand(game, 'south');
  runCommand(game, 'put leash on hook');
  assert.doesNotMatch(help(game), /put leash on hook/);
});

test('the door command offered is the one that would work', () => {
  const game = newGame();
  assert.match(help(game), /open door/);
  assert.doesNotMatch(help(game), /close door/);
  runCommand(game, 'leash dogen');
  runCommand(game, 'open door');
  assert.match(help(game), /close door/);
  assert.doesNotMatch(help(game), /open door/);
  runCommand(game, 'north');
  assert.match(help(game), /close door/);
  runCommand(game, 'north');
  assert.doesNotMatch(help(game), /door/);
});

test('in every room, help names no exits but points to look, and each offered command works', () => {
  for (const seed of seeds.slice(0, 5)) {
    for (const roomId of routes().keys()) {
      const game = gameAt(seed, roomId);
      const scene = game.getScene();
      const text = help(game);
      for (const exit of ['north', 'south', 'east', 'west', 'garage', 'entryway']) {
        assert.doesNotMatch(text, new RegExp(`\\b${exit}\\b`), `${roomId}: ${text}`);
      }
      assert.match(text, /^Try look,/);
      assert.equal(text.includes('take <object>'), scene.looseItems.length > 0, `${roomId}: ${text}`);
      if (/close door/.test(text)) {
        assert.equal(runCommand(game, 'close door').output[0].kind, 'text');
        assert.equal(game.getScene().frontDoorOpen, false, roomId);
      }
    }
  }
});

test('version says what the interface passes in, and takes no turn', () => {
  const game = newGame();
  assert.deepEqual(runCommand(game, 'version', () => 'abc1234').replies, ['Dogen’s Big Walk, version abc1234.']);
  assert.equal(game.getScene().turns, 0);
});

const replyTo = (game: Game, line: string) => runCommand(game, line).replies[0];
const { unknown, magic } = dogenContent.notUnderstood;

test('any way of asking for help gets the list', () => {
  const list = help(newGame());
  for (const line of ['help', 'Help!', 'help me', 'please help', 'i need help', 'h', '?', '??', 'commands', 'the commands', 'list commands', 'list the commands', 'show me the commands',
    'what can i do', 'What can I do here?', 'what do i do', 'what do I do now?', 'what should i do next', 'what now', 'hint', 'give me a hint', 'instructions', 'show help',
    'how do i play', 'how to play', 'how do you play this game', 'how does this work', 'i’m stuck', "i'm stuck", 'im lost']) {
    assert.equal(replyTo(newGame(), line), list, line);
  }
});

test('a command the game doesn’t understand says so, everywhere, and is free', () => {
  for (const roomId of routes().keys()) {
    const game = gameAt(3, roomId);
    const before = game.getScene();
    for (const line of ['dance', 'jump', 'asdf', 'hello there everyone', 'climb the wall', 'save']) {
      assert.equal(replyTo(game, line), unknown, `${roomId}: ${line}`);
    }
    assert.deepEqual(game.getScene(), before, roomId);
  }
  // An empty line isn’t a command.
  assert.deepEqual(runCommand(newGame(), '  ').output, []);
});

test('an action with nothing named asks what', () => {
  for (const verb of ['take', 'get', 'grab', 'drop', 'give', 'open', 'close', 'eat', 'throw', 'put', 'hang', 'use', 'wave']) {
    assert.equal(replyTo(newGame(), verb), `What do you want to ${verb}?`);
  }
});

test('nothing happens when the player says xyzzy, however they say it', () => {
  for (const line of ['xyzzy', 'XYZZY', 'xyzzy!', 'say xyzzy', 'say “xyzzy”', 'say "xyzzy!"', "shout 'xyzzy'", 'whisper xyzzy', 'cast xyzzy', 'type xyzzy', 'say xyzzy to dogen',
    'say the magic word xyzzy', 'say the magic word', 'magic word', 'plugh', 'say plugh', 'plover']) {
    const game = gameAt(3, 'figwoodWest2');
    const before = game.getScene();
    assert.equal(replyTo(game, line), magic, line);
    assert.deepEqual(game.getScene(), before, line);
  }
});

test('while Dogen needs calming, none of these uses up a turn', () => {
  const game = newGameWithNpcs(1, { kind: 'husky', route: 'trail', room: 'preserveEntrance', step: 1, side: 'uphill' });
  leaveReady(game);
  goTo(game, 'plank');
  for (let i = 0; i < 200 && !game.getScene().dogen.calming; i++) {
    runCommand(game, 'wait');
  }
  const before = game.getScene();
  assert.ok(before.dogen.calming > 0);
  for (const line of ['help', 'dance', 'take', 'xyzzy']) {
    runCommand(game, line);
  }
  assert.deepEqual(game.getScene(), before);
});
