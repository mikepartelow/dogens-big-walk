// The goal of a day walk, which is tiring Dogen out, and the player's mood,
// which can end the walk early.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import poopContent from '../content/generated/poop.json' with { type: 'json' };
import playerContent from '../content/generated/player.json' with { type: 'json' };
import { loadDogen, loadPlayer } from '../game.ts';
import { helpText, runCommand, scoresLine } from '../commands.ts';
import { bringEgg, followHome, goTo, intoFog, leaveReady, newGame, newMoodyGame, newScaryGame, returnToy, type Game } from './helpers.ts';

const { later, home, over } = dogenContent;
const { feelings, enough, better, changes, rubsOff } = playerContent;
const toStreet = ['leash dogen', 'open door', 'n', 'n', 'n'];

function run(game: Game, ...lines: string[]): string[] {
  return lines.map(line => runCommand(game, line).replies).at(-1)!;
}

test('doing all five quests tires Dogen out, and the ones before the fog don’t', () => {
  for (const seed of [1, 2, 3, 4, 5]) {
    const game = newScaryGame(seed, []);
    leaveReady(game);
    const goHome = () => {
      goTo(game, 'entryway');
      // The door was left open, so there's a visitor to calm Dogen down from.
      run(game, 'wait', 'wait', 'wait');
      const replies = run(game, 'close door', 'unleash dogen');
      assert.equal(game.getScene().ended, 'home');
      return replies[0];
    };
    returnToy(game);
    bringEgg(game);
    assert.equal(run(game, 'x dogen')[0], dogenContent.detail.leashed);
    if (seed === 1) {
      assert.ok(goHome().endsWith(`${home}\n\n${later.bored}`));
      continue;
    }
    intoFog(game);
    followHome(game);
    assert.equal(run(game, 'x dogen')[0], dogenContent.detail.tired);
    assert.doesNotMatch(helpText(game), /tire/);
    assert.ok(goHome().endsWith(`${home}\n\n${later.tired}`));
  }
});

test('however far you walk, it’s the quests that count', () => {
  const game = newGame();
  leaveReady(game);
  for (let i = 0; i < 4; i++) {
    goTo(game, 'culDeSac');
    goTo(game, 'preserveEntrance');
  }
  goTo(game, 'entryway');
  run(game, 'wait', 'wait', 'wait');
  assert.ok(run(game, 'close door', 'unleash dogen')[0].endsWith(`${home}\n\n${later.bored}`));
});

// A husky who comes up to the player on the street, so Dogen freaks out.
const husky = { kind: 'husky', route: 'street', room: 'figwood005', step: -1, side: 'south' } as const;

// Lets the husky walk up again and again until the game is over. Returns the
// last replies and how the player felt after each freakout before that.
function untilFedUp(game: Game) {
  const felt: string[] = [];
  run(game, 'leash dogen', 'open door');
  let replies: string[] = [];
  while (game.getScene().id !== 'street') {
    replies = run(game, 'n');
  }
  for (let i = 0; i < 400 && !game.getScene().ended; i++) {
    if (replies.join(' ').includes('Dogen freaks out')) {
      felt.push(replies.join(' '));
    }
    replies = run(game, 'wait');
  }
  return { replies, felt };
}

test('the fourth time Dogen is upset, the player has had enough and the game is over', () => {
  const game = newMoodyGame(1, [husky]);
  assert.equal(run(game, 'x me')[0], feelings[0]);
  const { replies, felt } = untilFedUp(game);
  assert.equal(felt.length, 3);
  assert.ok(felt[0].includes(`Dogen freaks out. ${feelings[1]}`), felt[0]);
  assert.ok(felt[1].includes(`Dogen freaks out. ${feelings[5]}`), felt[1]);
  assert.ok(felt[2].includes(`Dogen freaks out. ${feelings[7]}`), felt[2]);
  assert.ok(replies[0].endsWith(`Dogen freaks out. ${enough.out}\n\n${later.bored}`), replies[0]);
  assert.equal(replies.at(-1), over);
  const { ended, id, player } = game.getScene();
  assert.deepEqual([ended, id, player.mood], ['fedUp', 'entryway', playerContent.limit]);
  assert.deepEqual(run(game, 'wait'), [over]);
});

test('enough animals at the front door will do it too, without leaving home', () => {
  let fedUp = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const game = newMoodyGame(seed);
    let replies: string[] = [];
    while (!game.getScene().ended && !game.getScene().frontDoorOpen) {
      replies = run(game, 'open door');
    }
    if (game.getScene().ended === 'fedUp') {
      fedUp++;
      assert.ok(replies[0].endsWith(`${enough.home}\n\n${later.noWalk}`), replies[0]);
    }
  }
  assert.ok(fedUp > 0);
});

test('waiting never costs the player any of their mood', () => {
  const game = newMoodyGame(1);
  run(game, ...toStreet);
  for (let i = 0; i < 200; i++) {
    run(game, 'wait');
  }
  assert.equal(game.getScene().player.mood, 0);
  assert.equal(game.getScene().ended, undefined);
});

// Calms Dogen and then lets him settle for as long as he likes.
function settle(game: Game): number {
  for (let i = 0; i < 12 && !game.getScene().ended; i++) {
    run(game, 'wait');
  }
  return game.getScene().dogen.mood;
}

test('once the player’s mood is bad enough, Dogen never quite settles', () => {
  // Animals at the door are a way to upset him that comes only when asked for.
  let grumpy = 0;
  for (let seed = 1; seed <= 100; seed++) {
    const game = newMoodyGame(seed);
    while (!game.getScene().ended && !game.getScene().frontDoorOpen) {
      run(game, 'open door');
      if (game.getScene().dogen.calming) {
        while (game.getScene().dogen.calming) {
          run(game, 'wait');
        }
        const bad = game.getScene().player.mood >= rubsOff;
        grumpy += Number(bad);
        assert.equal(settle(game), bad ? 1 : 0);
      }
    }
  }
  assert.ok(grumpy > 0);
});

test('the stick dance cheers the player up', () => {
  let danced = 0;
  for (let seed = 1; seed <= 40; seed++) {
    // The husky upsets Dogen first, so there's something to cheer up from.
    const game = newMoodyGame(seed, [husky], { stops: true });
    run(game, ...toStreet);
    for (let i = 0; i < 80 && !game.getScene().ended; i++) {
      const { player, dogen, exits, carBlocks } = game.getScene();
      const way = ['west', 'east'].find(way => way in exits && way !== carBlocks);
      const reply = run(game, dogen.stop || dogen.calming || !way ? 'wait' : i % 12 < 6 ? way : 'east').join(' ');
      if (reply.includes('around with it') && player.mood) {
        danced++;
        assert.equal(game.getScene().player.mood, Math.max(0, player.mood + changes.stick));
        assert.ok(reply.includes(better), reply);
      }
    }
  }
  assert.ok(danced > 3, `${danced} dances`);
});

test('petting Dogen cheers the player up twice a game, and works while he’s upset', () => {
  const game = newMoodyGame(1, [husky]);
  assert.equal(run(game, 'pet dogen')[0], dogenContent.pet, 'nothing to cheer up from, so it doesn’t count');
  run(game, ...toStreet);
  while (!game.getScene().dogen.calming) {
    run(game, 'wait');
  }
  const { turns, dogen: { calming }, player: { mood } } = game.getScene();
  assert.equal(run(game, 'pet dogen')[0], `${dogenContent.pet} ${better}`);
  assert.equal(run(game, 'pet him')[0], `${dogenContent.pet} ${better}`);
  assert.equal(run(game, 'scratch his ears')[0], dogenContent.pet);
  assert.equal(game.getScene().player.mood, mood + 2 * changes.petting);
  assert.deepEqual([game.getScene().turns, game.getScene().dogen.calming], [turns, calming], 'it’s free, and doesn’t calm him');
});

test('Dogen tosses the ball in the air, which cheers the player up once', () => {
  const game = newMoodyGame(1, [husky]);
  assert.equal(run(game, 'give dogen the ball')[0], dogenContent.distract.noBall);
  run(game, 'leash dogen', 'go garage', 'n', 'take ball', 'n', 'w');
  while (!game.getScene().player.mood || game.getScene().dogen.calming) {
    run(game, 'wait');
  }
  const { mood } = game.getScene().player;
  assert.equal(run(game, 'throw ball to dogen')[0], `${dogenContent.give.ball} ${better}`);
  assert.equal(run(game, 'give him the squeaky ball')[0], dogenContent.give.ball);
  assert.equal(game.getScene().player.mood, mood + changes.ballToss);
  assert.match(run(game, 'i')[0], /ball/, 'you still have it');
});

test('he dances with a stick you give him, which cheers you up once', () => {
  const { give, distract } = dogenContent;
  for (let seed = 1; ; seed++) {
    const game = newMoodyGame(seed, [{ kind: 'husky', route: 'trail', room: 'uphillTrail', step: -1, side: 'uphill' }]);
    assert.equal(run(game, 'give dogen stick')[0], distract.noStick);
    run(game, ...toStreet);
    for (let i = 0; i < 20 && game.getScene().id !== 'plank'; i++) {
      run(game, game.getScene().dogen.calming ? 'wait' : game.getScene().carBlocks ? 'cross' : 'preserveEntrance' === game.getScene().id ? 'n' : 'w');
    }
    while (game.getScene().dogen.calming) {
      run(game, 'wait');
    }
    if (!game.getScene().player.mood || game.getScene().id !== 'plank') {
      assert.ok(seed < 50, 'no walk met the husky');
      continue;
    }
    run(game, 'take stick');
    const { mood } = game.getScene().player;
    assert.equal(run(game, 'give dogen stick')[0], `${give.stick} ${better}`);
    assert.equal(run(game, 'give the stick to him')[0], give.stick);
    assert.equal(game.getScene().player.mood, Math.max(0, mood + changes.stickGift));
    assert.match(run(game, 'i')[0], /stick/, 'you still have it');
    break;
  }
});

test('anything you carry can be offered to him, and you keep it', () => {
  const { give } = dogenContent;
  const game = newGame();
  assert.equal(run(game, 'give dogen the sanitizer')[0], 'You don’t have the hand sanitizer.');
  assert.equal(run(game, 'give dogen a sandwich')[0], 'You don’t have that.');
  run(game, 'take bag', 'take sanitizer');
  for (const line of ['give dogen a poo bag', 'give him the bag', 'offer poo bag to dogen', 'show the dog a bag']) {
    assert.equal(run(game, line)[0], give.other.replace('{item}', 'poo bag'), line);
  }
  assert.match(run(game, 'i')[0], /poo bag/);
  assert.equal(run(game, 'give him a hug')[0], dogenContent.pet);
});

test('petting and the ball never get him moving again', () => {
  let stops = 0;
  for (let seed = 1; seed <= 20; seed++) {
    const game = newMoodyGame(seed, [], { stops: true });
    run(game, 'leash dogen', 'go garage', 'n', 'take ball', 'n');
    for (let i = 0; i < 6; i++) {
      run(game, 'e');
      const { stop } = game.getScene().dogen;
      if (stop) {
        stops++;
        run(game, 'pet dogen');
        assert.notEqual(run(game, 'give ball to dogen')[0], dogenContent.give.ball);
        assert.deepEqual(game.getScene().dogen.stop, stop);
      }
    }
  }
  assert.ok(stops > 5);
});

test('a lizard lunge cheers the player up', () => {
  let lunges = 0;
  for (let seed = 1; seed <= 60; seed++) {
    const game = newMoodyGame(seed, [husky], { stops: true });
    run(game, ...toStreet);
    for (let i = 0; i < 40 && !game.getScene().player.mood; i++) {
      run(game, 'wait');
    }
    while (game.getScene().dogen.calming) {
      run(game, 'wait');
    }
    const { mood } = game.getScene().player;
    const reply = run(game, 'cross').join(' ');
    if (mood && reply.includes(dogenContent.stops.lizard.sunning)) {
      lunges++;
      assert.equal(game.getScene().player.mood, mood + changes.lizard);
      assert.ok(reply.includes(better), reply);
    }
  }
  assert.ok(lunges > 0);
});

test('a snake cheers the player up as much as a lizard', () => {
  assert.equal(changes.snake, changes.lizard);
  let lunges = 0;
  for (let seed = 1; seed <= 200; seed++) {
    // One freakout on the street first, so there's something to cheer up from.
    const game = newMoodyGame(seed, [husky], { stops: true });
    run(game, ...toStreet);
    for (let i = 0; i < 40 && !game.getScene().player.mood; i++) {
      run(game, 'wait');
    }
    for (const way of ['west', 'west', 'west', 'west', 'north', 'north', 'north']) {
      const from = game.getScene().id;
      for (let i = 0; i < 30 && game.getScene().id === from; i++) {
        const { dogen, player, carBlocks } = game.getScene();
        if (dogen.stop || dogen.calming) {
          run(game, 'wait');
          continue;
        }
        if (carBlocks === way) {
          run(game, 'cross');
        }
        const reply = run(game, way).join(' ');
        if (player.mood && reply.includes(dogenContent.stops.snake.start) && !game.getScene().dogen.calming) {
          lunges++;
          assert.equal(game.getScene().player.mood, player.mood + changes.snake);
          assert.ok(reply.includes(better), reply);
        }
      }
    }
  }
  assert.ok(lunges > 0);
});

test('a split bag without sanitizer costs the player some mood', () => {
  let split = 0;
  for (let seed = 1; seed <= 200; seed++) {
    for (const sanitizer of [true, false]) {
      const game = newMoodyGame(seed, [], { poops: [1] });
      run(game, 'take bag', ...(sanitizer ? ['take sanitizer'] : []), ...toStreet, 'e', 'e');
      if (!game.getScene().canPickUpPoop) {
        continue;
      }
      const [reply] = run(game, 'pick up poop');
      const messy = reply.includes('nothing to clean it off with');
      split += Number(messy);
      assert.equal(game.getScene().player.mood, messy ? changes.messyHand : 0);
    }
  }
  assert.ok(split > 0);
});

test('the angry neighbor costs the player some mood, and other people don’t', () => {
  const { room, side } = poopContent.dislikesDogs;
  let yelled = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const game = newMoodyGame(seed, [], { poops: [3] });
    run(game, ...toStreet, 'cross');
    for (let i = 0; i < 12 && game.getScene().id !== room; i++) {
      run(game, game.getScene().carBlocks ? 'cross' : 'east');
    }
    if (game.getScene().dogen.poopsMade && game.getScene().player.mood) {
      yelled++;
      assert.deepEqual([game.getScene().id, game.getScene().side, game.getScene().player.mood], [room, side, changes.yelledAt]);
    }
  }
  assert.ok(yelled > 0);
  const quiet = newMoodyGame(1, [{ ...husky, kind: 'pug' }]);
  run(quiet, ...toStreet);
  for (let i = 0; i < 60; i++) {
    run(quiet, 'wait');
  }
  assert.equal(quiet.getScene().player.mood, 0);
});

test('a broken edit to the numbers is caught', () => {
  assert.doesNotThrow(() => loadPlayer());
  assert.throws(() => loadPlayer({ ...playerContent, limit: 0 }), /limit is 0/);
  assert.throws(() => loadPlayer({ ...playerContent, rubsOff: 0 }), /rubsOff is 0/);
  assert.throws(() => loadPlayer({ ...playerContent, changes: { ...changes, stick: 0.5 } }), /changes.stick is 0.5/);
  assert.throws(() => loadPlayer({ ...playerContent, times: { petting: -1 } }), /times.petting is -1/);
  assert.throws(() => loadPlayer({ ...playerContent, feelings: { 1: 'Fine.' } }), /feelings needs a line for 0/);
  assert.throws(() => loadDogen({ ...dogenContent, give: { ...dogenContent.give, treatCalms: 0.5 } }), /treatCalms is 0.5/);
});

test('the title bar has a word for each mood, and fine turns into “fine” for both', () => {
  const { moods } = playerContent;
  assert.deepEqual([moods.slice(3, 5), dogenContent.moods.slice(3, 5)], [['fine', '“fine”'], ['fine', '“fine”']]);
  assert.throws(() => loadPlayer({ ...playerContent, moods: moods.slice(1) }), /moods has 10 words/);
  assert.throws(() => loadDogen({ ...dogenContent, moods: [...moods, 'more'] }), /moods has 12 words/);
  // Dogen at his worst after a freakout, and the player three points down.
  const game = newMoodyGame(1, [{ kind: 'husky', route: 'trail', room: 'preserveEntrance', step: 1, side: 'uphill' }]);
  leaveReady(game);
  goTo(game, 'plank');
  for (let i = 0; i < 200 && !game.getScene().dogen.calming; i++) {
    runCommand(game, 'wait');
  }
  const { dogen, player } = game.getScene();
  assert.equal(dogen.mood, 10);
  assert.equal(scoresLine(game), `Dogen’s mood: freaking out  Your mood: ${moods[player.mood]}  Poop 0/0`);
});
