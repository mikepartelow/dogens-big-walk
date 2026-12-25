// Calming Dogen on purpose, with the ball, a stick or a treat, takes a point off
// the player's mood (Mike, 2026-12-24).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import npcContent from '../content/generated/npcs.json' with { type: 'json' };
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import playerContent from '../content/generated/player.json' with { type: 'json' };
import fogContent from '../content/generated/fog.json' with { type: 'json' };
import poopContent from '../content/generated/poop.json' with { type: 'json' };
import { helpText, runCommand } from '../commands.ts';
import { loadDogen } from '../game.ts';
import { bringEgg, goTo, leaveReady, newMoodyGame, type Game } from './helpers.ts';

const { give, distract } = dogenContent;
const { changes, better } = playerContent;
const say = (game: Game, line: string) => runCommand(game, line).replies[0];
const moods = (game: Game) => [game.getScene().dogen.mood, game.getScene().player.mood];
const calmingLines = Object.values(npcContent.calming).flat();

// Takes the treats, the ball and the stick, then waits for the husky.
function upset(...take: string[]): Game {
  const game = newMoodyGame(1, [{ kind: 'husky', route: 'trail', room: 'preserveEntrance', step: 1, side: 'uphill' }]);
  for (const line of ['take leash', 'leash dogen', 'take treats']) {
    if (line !== 'take treats' || take.includes('treats')) {
      say(game, line);
    }
  }
  goTo(game, 'parkingSpace');
  if (take.includes('ball')) {
    say(game, 'take ball');
  }
  goTo(game, 'plank');
  if (take.includes('stick')) {
    say(game, 'take stick');
  }
  for (let i = 0; i < 200 && !game.getScene().dogen.calming; i++) {
    say(game, 'wait');
  }
  assert.equal(game.getScene().dogen.calming, npcContent.calmingTurns);
  assert.ok(game.getScene().player.mood > 1);
  return game;
}

const ways = {
  treats: {
    reply: give.upset.treat,
    lines: ['give dogen a treat', 'give treat to dogen', 'give the treats to dogen', 'give him a treat', 'feed dogen', 'feed him a treat', 'offer the dog a biscuit', 'toss dogen a treat', 'give dogen the box of treats', 'reward dogen with a treat', 'calm dogen with a treat', 'calm him down with the treats', 'give him a treat to calm him down'],
  },
  ball: {
    reply: give.upset.ball,
    lines: ['give dogen the ball', 'give ball to dogen', 'give him the squeaky ball', 'throw the ball to dogen', 'toss him the ball', 'offer dogen the rubber ball', 'give dogen his ball', 'calm dogen with the ball'],
  },
  squeak: {
    reply: distract.ball,
    lines: ['squeak ball', 'squeak the ball', 'squeeze the squeaky ball', 'squeak the ball at dogen', 'squeak ball for him', 'squeak the ball to calm dogen', 'squeak it'],
  },
  stick: {
    reply: give.upset.stick,
    lines: ['give dogen stick', 'give the stick to dogen', 'give him a stick', 'offer the dog the stick', 'throw dogen the stick', 'calm him down with the stick'],
  },
};

for (const [how, { reply, lines }] of Object.entries(ways)) {
  test(`while he’s freaking out, ${how} takes that turn and a point off your mood`, () => {
    for (const line of lines) {
      const game = upset(how === 'squeak' ? 'ball' : how);
      for (let left = npcContent.calmingTurns; left > 0; left--) {
        const { turns, player: { mood } } = game.getScene();
        const said = say(game, line);
        assert.ok(said.startsWith(`${reply} `) && said.endsWith(better) && calmingLines.some(calming => said.includes(calming)), `${line}: ${said}`);
        assert.equal(game.getScene().player.mood, mood + changes.calming, line);
        assert.deepEqual([game.getScene().dogen.calming, game.getScene().turns], [left - 1, turns + 1], line);
      }
      const settled = moods(game);
      assert.equal(settled[0], 0);
      if (how === 'squeak' || how === 'treats') {
        say(game, line);
        assert.deepEqual(moods(game), settled, 'he’s calm, so there’s nothing to calm');
      }
    }
  });
}

test('without them, or with anything else, calming him doesn’t change your mood', () => {
  const game = upset();
  const { mood } = game.getScene().player;
  assert.ok(calmingLines.includes(say(game, 'squeak ball')));
  assert.ok(calmingLines.includes(say(game, 'give dogen a treat')));
  assert.equal(game.getScene().player.mood, mood);
});

test('the ball’s cute toss is still there for later', () => {
  const game = upset('ball');
  say(game, 'give dogen the ball');
  say(game, 'wait');
  const { mood } = game.getScene().player;
  assert.equal(say(game, 'give dogen the ball'), `${give.ball} ${better}`);
  assert.equal(game.getScene().player.mood, Math.max(0, mood + changes.ballToss));
});

test('when he’s only bothered, a squeak takes a point off each of you, and it’s free', () => {
  const { room, side } = poopContent.dislikesDogs;
  let bothered = 0;
  for (let seed = 1; seed <= 40; seed++) {
    const game = newMoodyGame(seed, [], { poops: [5] });
    say(game, 'leash dogen');
    goTo(game, 'parkingSpace');
    say(game, 'take ball');
    goTo(game, room);
    if (game.getScene().side !== side) {
      say(game, 'cross');
    }
    for (let i = 0; i < 10 && !game.getScene().dogen.mood; i++) {
      say(game, 'wait');
    }
    const { turns, dogen, player } = game.getScene();
    if (dogen.mood && player.mood && !dogen.calming) {
      bothered++;
      assert.equal(say(game, 'squeak ball'), `${distract.ball} ${better}`);
      assert.deepEqual(moods(game), [dogen.mood - give.calms, player.mood + changes.calming]);
      assert.equal(game.getScene().turns, turns);
    }
  }
  assert.ok(bothered > 0);
});

test('the treats are in the entryway, by any of their names, and never run out', () => {
  const box = objectContent.portable['box of dog treats'];
  for (const word of ['box of dog treats', ...box.aliases]) {
    for (const line of [`take ${word}`, `take the ${word}`, `pick up the ${word}`, `grab ${word}`]) {
      const game = newMoodyGame();
      assert.equal(say(game, line), box.takeText, line);
    }
  }
  const game = newMoodyGame();
  assert.ok(!helpText(game).includes('give treat'));
  assert.equal(say(game, 'give dogen a treat'), 'You don’t have the box of dog treats.');
  assert.equal(say(game, 'x treats'), box.detail);
  say(game, 'take treats');
  assert.equal(say(game, 'x treats'), box.carriedDetail);
  assert.match(helpText(game), /give treat to Dogen/);
  for (let i = 0; i < 5; i++) {
    assert.equal(say(game, 'give dogen a treat'), give.treat);
  }
  assert.match(say(game, 'i'), /a box of dog treats/);
});

// Waits at the plank for the husky, trying `line` whenever it's in sight. Says
// whether they met without a freakout.
function meets(seed: number, line?: string): boolean {
  const game = newMoodyGame(seed, [{ kind: 'husky', route: 'trail', room: 'uphillTrail', step: -1, side: 'uphill' }]);
  say(game, 'take leash');
  say(game, 'leash dogen');
  say(game, 'take treats');
  goTo(game, 'parkingSpace');
  say(game, 'take ball');
  goTo(game, 'plank');
  say(game, 'take stick');
  for (let i = 0; i < 300; i++) {
    const { dogen, npcs } = game.getScene();
    if (dogen.calming) {
      // Calm him, and wait for the next time.
      say(game, 'wait');
      continue;
    }
    const inSight = npcs.length > 0;
    if (line && inSight) {
      const { turns } = game.getScene();
      for (let j = 0; j < 5; j++) {
        say(game, line);
      }
      assert.equal(game.getScene().turns, turns, 'it’s free');
    }
    const { mood } = game.getScene().player;
    const said = runCommand(game, 'wait').replies.join(' ');
    if (said.includes('but Dogen looks back at you')) {
      assert.deepEqual([game.getScene().dogen.calming, game.getScene().player.mood], [0, mood], said);
      return true;
    }
    if (game.getScene().dogen.calming) {
      return false;
    }
  }
  return assert.fail(`nobody came, seed ${seed}`);
}

for (const [how, { lines: [line] }] of Object.entries(ways)) {
  test(`${how} beforehand averts a freakout about half the time`, () => {
    const walks = 200;
    const averted = Array.from({ length: walks }, (_, seed) => meets(seed + 1, line)).filter(Boolean).length;
    assert.ok(Math.abs(averted / walks - give.averts) < 0.12, `${averted} of ${walks}`);
  });
}

test('doing nothing, or petting him, never averts one', () => {
  for (let seed = 1; seed <= 40; seed++) {
    assert.equal(meets(seed), false);
    assert.equal(meets(seed, 'pet dogen'), false);
  }
});

test('trying it with nobody in sight doesn’t count', () => {
  for (let seed = 1; seed <= 40; seed++) {
    const game = newMoodyGame(seed, [{ kind: 'husky', route: 'trail', room: 'uphillTrail', step: -1, side: 'uphill' }]);
    say(game, 'take leash');
    say(game, 'leash dogen');
    say(game, 'take treats');
    goTo(game, 'plank');
    for (let i = 0; i < 300 && !game.getScene().dogen.calming; i++) {
      if (!game.getScene().npcs.length) {
        say(game, 'give dogen a treat');
      }
      assert.doesNotMatch(say(game, 'wait'), /but Dogen looks back/);
    }
  }
});

test('the fog still comes in when it was a treat that calmed him', () => {
  const game = newMoodyGame();
  say(game, 'take treats');
  leaveReady(game);
  bringEgg(game);
  goTo(game, 'figwood005');
  if (game.getScene().side !== 'south') {
    say(game, 'cross');
  }
  say(game, 'give bill the key');
  while (game.getScene().dogen.calming) {
    const { replies } = runCommand(game, 'give dogen a treat');
    const said = replies.join(' ');
    assert.ok(said.startsWith(give.upset.treat), said);
    assert.equal(said.includes(fogContent.comes), !game.getScene().dogen.calming, said);
  }
  assert.ok(game.getScene().fog);
});

test('a broken edit to the numbers is caught', () => {
  assert.throws(() => loadDogen({ ...dogenContent, give: { ...give, calms: -1 } }), /give.calms is -1/);
  assert.throws(() => loadDogen({ ...dogenContent, give: { ...give, averts: 2 } }), /give.averts is 2/);
});
