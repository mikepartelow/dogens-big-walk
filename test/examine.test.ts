// Examining: `examine`, `inspect`, `look at` and `x` all describe what is in
// front of the player, by its full name or part of it.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import sightingContent from '../content/generated/sightings.json' with { type: 'json' };
import { runCommand } from '../commands.ts';
import { loadSightings } from '../game.ts';
import { gameAt, seeds, type Game } from './helpers.ts';

function reply(game: Game, line: string): string {
  const [output] = runCommand(game, line).output;
  assert.equal(output?.kind, 'text', `${line} should reply with text`);
  return output.kind === 'text' ? output.text : '';
}

const library = objectContent.scenery['little free library'].detail;

test('every way of saying examine works, with or without “the”', () => {
  const game = gameAt(1, 'figwood003');
  for (const line of [
    'look at little free library', 'examine little free library', 'inspect little free library',
    'x little free library', 'examine the little free library', 'LOOK AT  the Little Free Library',
  ]) {
    assert.equal(reply(game, line), library, line);
  }
});

test('part of a name is enough', () => {
  const game = gameAt(1, 'figwood003');
  for (const line of ['examine library', 'x free library', 'look at the library']) {
    assert.equal(reply(game, line), library, line);
  }
  assert.equal(reply(gameAt(1, 'ridge'), 'examine cone'), objectContent.portable['pine cone'].detail);
  assert.equal(reply(gameAt(1, 'figwood007'), 'examine bench'), objectContent.scenery['woodworking bench'].detail);
});

test('a singular or plural finds the thing', () => {
  assert.equal(reply(gameAt(1, 'figwood005'), 'examine cat'), objectContent.scenery.cats.detail);
  assert.equal(reply(gameAt(1, 'lotusHill2'), 'look at rabbit'), objectContent.scenery.rabbits.detail);
});

test('the camry and the ferrari are each “car” where they are', () => {
  assert.equal(reply(gameAt(1, 'walkway'), 'examine camry'), objectContent.scenery.camry.detail);
  assert.equal(reply(gameAt(1, 'walkway'), 'examine car'), objectContent.scenery.camry.detail);
  assert.equal(reply(gameAt(1, 'figwood005'), 'examine car'), objectContent.scenery.ferrari.detail);
});

test('things elsewhere are out of sight', () => {
  assert.equal(reply(gameAt(1, 'entryway'), 'examine library'), 'You can’t see that here.');
  assert.equal(reply(gameAt(1, 'entryway'), 'x zebra'), 'You can’t see that here.');
});

test('something the room mentions but nobody described gets a plain answer', () => {
  assert.equal(reply(gameAt(1, 'figwood003'), 'examine shelves'), 'You can’t see that here.');
  assert.equal(reply(gameAt(1, 'culDeSac'), 'examine turnaround'), 'Nothing about that stands out.');
  assert.equal(reply(gameAt(1, 'coop'), 'look at straw'), 'Nothing about that stands out.');
});

test('Dogen can be examined wherever you are with him', () => {
  assert.equal(reply(gameAt(1, 'figwood003'), 'examine dogen'), 'Dogen is on his leash. He looks back at you.');
});

test('examine with nothing to examine asks what', () => {
  assert.equal(reply(gameAt(1, 'entryway'), 'examine'), 'What do you want to examine?');
  assert.equal(reply(gameAt(1, 'entryway'), 'x'), 'What do you want to examine?');
});

test('people and things in a sighting can be examined only when they show up', () => {
  for (const neighbor of sightingContent.neighbors) {
    for (const [name, detail] of Object.entries(neighbor.examine ?? {})) {
      let shown = 0;
      for (const seed of seeds) {
        const game = gameAt(seed, neighbor.room);
        const here = game.getScene().description.includes(neighbor.text);
        const seen = reply(game, `examine ${name}`);
        if (here) {
          shown++;
          assert.equal(seen, detail, `examine ${name}, seed ${seed}`);
        } else {
          assert.notEqual(seen, detail, `examine ${name}, seed ${seed}`);
        }
      }
      if (neighbor.chance >= 0.25) {
        assert.ok(shown > 0, `${name} never showed up in ${seeds.length} walks`);
      }
    }
  }
});

test('Theo can be examined during trumpet practice', () => {
  let practicing = 0;
  for (const seed of seeds) {
    const game = gameAt(seed, 'figwood003');
    const here = game.getScene().description.includes(sightingContent.trumpet.practicing);
    const theo = reply(game, 'look at theo');
    const trumpet = reply(game, 'examine trumpet');
    if (here) {
      practicing++;
      assert.equal(theo, sightingContent.trumpet.examine.theo);
      assert.equal(trumpet, sightingContent.trumpet.examine.trumpet);
    } else {
      assert.equal(theo, 'You can’t see that here.');
    }
  }
  assert.ok(practicing > 0);
});

test('a sighting with an empty examine detail is caught', () => {
  const broken = structuredClone(sightingContent);
  (broken.neighbors[0].examine as Record<string, string | undefined>).patti = '';
  assert.throws(() => loadSightings(broken), /has no detail for examining “patti”/);
});
