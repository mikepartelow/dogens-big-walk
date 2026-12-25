// Dogen's poops: when he goes, bagging it, what the neighbors say about one
// left behind, and what coming home without picking it up costs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import dogenContent from '../content/generated/dogen.json' with { type: 'json' };
import poopContent from '../content/generated/poop.json' with { type: 'json' };
import objectContent from '../content/generated/objects.json' with { type: 'json' };
import { createGame, loadPoop } from '../game.ts';
import { describeRoom, helpText, runCommand, scoresLine } from '../commands.ts';
import { goTo, leaveReady, newGame, newGameWithStops, returnToy, seededRandom, walk, type Game } from './helpers.ts';

const { pickUp, split, sanitizer, dislikesDogs } = poopContent;
const manySeeds = Array.from({ length: 200 }, (_, i) => i + 1);
const chides = (who: string) => poopContent.chide.map(line => line.replace('{who}', who));

function run(game: Game, ...lines: string[]): string[] {
  return lines.map(line => runCommand(game, line).replies).at(-1)!;
}

function roomLines(game: Game): string[] {
  const room = describeRoom(game);
  return room.kind === 'room' ? room.lines : [];
}

// Leashed, with this much from the shelf, at the foot of the walkway, with
// the door closed behind them so nothing is waiting indoors. Dogen
// goes on his `turn`th turn past the driveway.
function out(seed: number, supplies: string[], ...poops: number[]): Game {
  const game = newGame(seed, poops);
  run(game, ...supplies, 'leash dogen', 'open door', 'n', 'close door', 'n', 'n');
  return game;
}

// The same, standing outside 003 with a poop on the ground.
function pooped(seed: number, ...supplies: string[]): Game {
  const game = out(seed, supplies, 1);
  walk(game, 'east', 'east');
  assert.equal(game.getScene().id, 'figwood003');
  assert.deepEqual(roomLines(game).includes(poopContent.here), true);
  return game;
}

// From 003 home by the driveway, leaving full bags in the garbage can.
function homeByTheCan(game: Game) {
  walk(game, 'west', 'south');
  run(game, 'throw away bags');
  walk(game, 'south');
  run(game, 'go entryway');
}

test('he goes on every full walk, sometimes twice, and never by his own house', () => {
  const made: number[] = [];
  for (const seed of manySeeds) {
    const game = createGame(seededRandom(seed), undefined, { playerMood: false });
    run(game, 'leash dogen', 'open door', 'n', 'n', 'n');
    for (const exit of [...Array(4).fill('west'), ...Array(3).fill('north'), ...Array(5).fill('east'), ...Array(5).fill('south'), ...Array(5).fill('west')]) {
      const before = game.getScene().dogen.poopsMade;
      // Someone may have words about it: walking on again works.
      for (let tries = 0; game.act({ type: 'move', exit, through: true }).kind !== 'moved'; tries++) {
        assert.ok(tries < 40, `stuck going ${exit} from ${game.getScene().id}`);
        const { dogen, carBlocks } = game.getScene();
        if (dogen.stop) {
          game.act({ type: 'wait' });
        } else if (carBlocks) {
          game.act({ type: 'cross' });
        }
      }
      if (game.getScene().dogen.poopsMade > before) {
        assert.ok(!poopContent.never.includes(game.getScene().id));
        assert.ok(game.getScene().road);
      }
    }
    made.push(game.getScene().dogen.poopsMade);
  }
  assert.deepEqual([...new Set(made)].sort(), [1, 2]);
  const twice = made.filter(count => count === 2).length / made.length;
  assert.ok(twice > 0.4 && twice < 0.75, `${twice} twice`);
});

test('bags come one at a time, as many as you like, and the roll never runs out', () => {
  const game = newGame();
  const { takeText } = objectContent.portable['poo bag'];
  for (const line of ['take poo bag', 'take a bag', 'take another bag', 'pick up a poo bag', 'take some bags']) {
    assert.deepEqual(run(game, line), [takeText, 'Entryway'], line);
  }
  for (const line of ['take three bags', 'take 12 poo bags', 'take all the bags']) {
    assert.deepEqual(run(game, line), [`One at a time. ${takeText}`, 'Entryway'], line);
  }
  assert.equal(run(game, 'i')[0], 'You are carrying 8 poo bags.');
  assert.ok(game.getScene().looseItems.some(item => item.name === 'poo bag'));
  run(game, 'take sanitizer');
  assert.equal(run(game, 'take sanitizer')[0], 'You already have the hand sanitizer.');
});

test('every way of saying it picks up the poop, uses one bag and scores', () => {
  for (const line of ['pick up poop', 'pick up the poop', 'pick up', 'pick it up', 'pick poop up', 'clean up', 'clean it up', 'pick up after dogen', 'scoop poop',
    'scoop', 'bag it', 'bag the poop', 'take poop', 'get dogen’s poop', 'put poop in bag', 'use poo bag', 'pick up 💩']) {
    const game = pooped(1, 'take bag', 'take bag', 'take sanitizer');
    assert.equal(scoresLine(game), 'Dogen’s mood: good boy  Your mood: delighted  Poop 1/0');
    assert.match(helpText(game), /pick up poop/);
    const { turns } = game.getScene();
    const [reply] = run(game, line);
    assert.ok([pickUp.done, `${split.text} ${split.clean}`].includes(reply), `${line}: ${reply}`);
    assert.equal(scoresLine(game), 'Dogen’s mood: good boy  Your mood: delighted  Poop 1/1');
    assert.equal(game.getScene().turns, turns, 'it’s free');
    assert.deepEqual(game.getScene().inventory, ['one leash', 'a poo bag', 'hand sanitizer', 'a full poo bag']);
    assert.ok(!roomLines(game).includes(poopContent.here));
    assert.equal(run(game, line)[0], pickUp.none);
    assert.doesNotMatch(helpText(game), /pick up poop/);
  }
});

test('it takes a bag, and being on the same side', () => {
  const game = pooped(1);
  assert.equal(run(game, 'pick up poop')[0], pickUp.noBag);
  assert.doesNotMatch(helpText(game), /pick up poop/);
  run(game, 'cross');
  assert.ok(roomLines(game).includes('Dogen’s poop is on the other side of Figwood Drive.'));
  assert.equal(run(game, 'pick up poop')[0], 'It’s on the other side of Figwood Drive.');
});

test('a bag splits now and then, and sanitizer is what saves you', () => {
  let splits = 0;
  for (const seed of manySeeds) {
    const game = pooped(seed, 'take bag');
    const [reply] = run(game, 'pick up poop');
    assert.equal(scoresLine(game), 'Dogen’s mood: good boy  Your mood: delighted  Poop 1/1', 'it still gets picked up');
    assert.equal(game.getScene().messyHand, reply !== pickUp.done);
    if (reply === pickUp.done) {
      continue;
    }
    splits++;
    assert.equal(reply, `${split.text} ${split.messy}`);
    assert.match(run(game, 'i')[0], /One of your hands is a mess\.$/);
    assert.equal(run(game, 'use sanitizer')[0], sanitizer.none);
    // It's still on the shelf at home.
    homeByTheCan(game);
    run(game, 'take sanitizer');
    assert.match(helpText(game), /use hand sanitizer/);
    assert.equal(run(game, 'clean my hands')[0], sanitizer.used);
    assert.equal(run(game, 'use hand sanitizer')[0], sanitizer.notNeeded);

    const ready = pooped(seed, 'take bag', 'take sanitizer');
    assert.equal(run(ready, 'pick up poop')[0], `${split.text} ${split.clean}`);
    assert.equal(ready.getScene().messyHand, false);
  }
  assert.ok(splits > 10 && splits < 60, `${splits} splits`);
});

test('a neighbor has a word once when you walk off, and never when you cross', () => {
  for (const from of ['here', 'across']) {
    const game = pooped(2, 'take bag');
    if (from === 'across') {
      assert.equal(run(game, 'cross')[0], '010 Figwood Drive');
    }
    const { turns } = game.getScene();
    assert.ok(chides('The neighbor at 003').includes(run(game, 'west')[0]));
    assert.equal(game.getScene().id, 'figwood003');
    assert.equal(game.getScene().turns, turns, 'it costs no turn');
    run(game, 'west');
    assert.equal(game.getScene().id, 'drivewayMouth');
  }
  const game = pooped(2, 'take bag');
  run(game, 'pick up poop', 'west');
  assert.equal(game.getScene().id, 'drivewayMouth', 'nobody minds once it’s gone');
});

test('a neighbor stops you once on the way indoors, by either door', () => {
  for (const [way, stuck] of [[['south', 'south', 'south'], 'porch'], [['go home', 'go home', 'go home'], undefined]] as const) {
    const game = pooped(3);
    run(game, 'west', 'west', 'west', ...way);
    const { id } = game.getScene();
    assert.ok(!['entryway', 'garage'].includes(id), id);
    run(game, 'open door');
    if (stuck) {
      assert.equal(id, stuck);
      assert.match(run(game, 'south')[0], /left a poop outside 003 Figwood Drive\./);
    }
  }
  const garage = pooped(3);
  run(garage, 'west', 'west', 'south', 'south');
  assert.equal(garage.getScene().id, 'parkingSpace');
  run(garage, 'south');
  assert.equal(garage.getScene().id, 'garage', 'going in anyway works');
});

test('with no bags along, the dispenser by the plank gets you home', () => {
  const game = pooped(4);
  run(game, 'west');
  walk(game, 'west', 'west', 'west', 'west', 'west', 'west', 'north');
  assert.ok(roomLines(game).includes(objectContent.portable['poo bag'].visibleIn.plank));
  run(game, 'take bag');
  walk(game, 'south', ...Array(6).fill('east'));
  if (game.getScene().side === 'north') {
    run(game, 'cross');
  }
  run(game, 'pick up poop');
  assert.equal(scoresLine(game), 'Dogen’s mood: good boy  Your mood: delighted  Poop 1/1');
  homeByTheCan(game);
  assert.equal(game.getScene().id, 'entryway');
  assert.equal(runCommand(game, 'unleash dogen').over, true);
});

test('coming home with a poop left behind makes you a pariah, wherever it is', () => {
  for (const pickedUp of [false, true]) {
    const game = pooped(3, 'take bag');
    if (pickedUp) {
      run(game, 'pick up poop');
    }
    while (game.getScene().id !== 'drivewayMouth') {
      run(game, 'west');
    }
    run(game, 'south', 'throw away bag', 'south');
    assert.equal(game.getScene().id, pickedUp ? 'garage' : 'parkingSpace');
    run(game, 'go garage', 'go entryway');
    assert.equal(game.getScene().id, 'entryway');
    const [reply] = run(game, 'unleash dogen');
    assert.equal(reply.endsWith(dogenContent.pariah), !pickedUp, reply);
    assert.equal(game.getScene().ended, 'home');
  }
});

test('some of the quests aren’t enough to be forgiven', () => {
  let checked = 0;
  for (let seed = 1; seed <= 10; seed++) {
    const game = createGame(seededRandom(seed), undefined, { playerMood: false });
    leaveReady(game);
    returnToy(game);
    goTo(game, 'walkway');
    for (let i = 0; i < 40 && game.getScene().id !== 'entryway'; i++) {
      run(game, game.getScene().dogen.stop || game.getScene().dogen.calming ? 'wait' : 'south');
    }
    const { poopsMade, poopsPickedUp } = game.getScene().dogen;
    if (game.getScene().id !== 'entryway' || poopsMade === poopsPickedUp) {
      continue;
    }
    while (game.getScene().dogen.calming) {
      run(game, 'wait');
    }
    run(game, 'close door');
    const [ending] = run(game, 'unleash dogen');
    assert.ok(ending.endsWith(dogenContent.pariah), ending);
    assert.ok(!ending.includes(dogenContent.forgiven), ending);
    checked++;
  }
  assert.ok(checked > 0);
});

test('two left behind are both named', () => {
  const game = out(5, [], 1, 2);
  walk(game, 'east', 'east');
  run(game, 'cross', 'wait');
  run(game, 'west', 'west', 'west');
  if (game.getScene().id === 'drivewayMouth') {
    run(game, 'west');
  }
  run(game, 'south', 'south', 'south', 'open door');
  assert.match(run(game, 'south')[0], /left poops outside 003 Figwood Drive and outside 010 Figwood Drive\./);
});

test('the neighbor who doesn’t like dogs yells, and Dogen takes a while to settle', () => {
  const yell = dislikesDogs.yell.replace('{who}', 'The neighbor at 014');
  let yelled = 0;
  for (const seed of manySeeds) {
    // He goes on the first turn that ends outside 014, or across from it.
    const game = out(seed, [], 3);
    walk(game, 'east', 'east', 'east');
    if (game.getScene().side === 'south') {
      run(game, 'cross');
    }
    if (game.getScene().carBlocks) {
      continue;
    }
    const replies = run(game, 'east');
    assert.ok(replies.includes(poopContent.made) && replies.includes(yell), replies.join(' / '));
    assert.ok(roomLines(game).includes(poopContent.here));
    assert.equal(game.getScene().id, dislikesDogs.room);
    assert.equal(game.getScene().side, dislikesDogs.side);
    assert.equal(game.getScene().dogen.poopsMade, 1);
    assert.equal(game.getScene().dogen.mood, dislikesDogs.mood);
    assert.equal(game.getScene().dogen.calming, 0);
    const moods = [1, 2, 3, 4].map(() => {
      run(game, 'wait');
      return game.getScene().dogen.mood;
    });
    assert.deepEqual(moods, [2, 1, 0, 0]);
    yelled++;
  }
  assert.ok(yelled > 100);
});

test('they yell when he marks there too', () => {
  const yell = dislikesDogs.yell.replace('{who}', 'The neighbor at 014');
  let yelled = 0;
  for (const seed of manySeeds) {
    const game = newGameWithStops(seed);
    run(game, 'leash dogen', 'open door', 'n', 'n', 'n');
    for (let tries = 0; tries < 40 && game.getScene().id !== 'figwood009'; tries++) {
      const scene = game.getScene();
      const { mood } = scene.dogen;
      const line = scene.dogen.stop ? 'wait' : scene.side === 'south' || scene.carBlocks ? 'cross' : 'east';
      const [reply] = run(game, line);
      const outside = scene.id === dislikesDogs.room && scene.side === dislikesDogs.side;
      const marked = /Dogen marks /.test(reply);
      assert.equal(reply.includes(yell), marked && outside, reply);
      if (marked && outside) {
        yelled++;
        assert.equal(game.getScene().dogen.mood, Math.max(0, mood - 1) + dislikesDogs.mood);
      }
      if (scene.carBlocks && line === 'cross') {
        run(game, 'east');
      }
    }
  }
  assert.ok(yelled > 0);
});

// One step along Figwood Drive, on the north side unless a parked car is there.
// Waits instead if Dogen has stopped or is upset. Returns what they read.
function northSide(game: Game, way: 'east' | 'west'): string[] {
  const { dogen, side, carBlocks } = game.getScene();
  if (dogen.stop || dogen.calming) {
    return run(game, 'wait');
  }
  if (carBlocks === way) {
    return [...run(game, 'cross'), ...run(game, way)];
  }
  return run(game, side === 'south' ? 'cross' : way);
}

// Walks east until they're past 014, up its side of the street or crossing to
// it there. Returns what they read.
function pastNeighbor(game: Game, crossThere: boolean): string[] {
  run(game, 'leash dogen', 'open door', 'n', 'n', 'n');
  const read: string[] = [];
  for (let i = 0; i < 80 && game.getScene().id !== 'figwood009'; i++) {
    const { id, side, dogen, carBlocks } = game.getScene();
    const south = crossThere && id !== dislikesDogs.room && side === 'south' && !dogen.stop && !carBlocks;
    read.push(...south ? run(game, 'east') : northSide(game, 'east'));
  }
  assert.equal(game.getScene().id, 'figwood009');
  return read;
}

test('he pees outside 014 on almost every walk, whether they walk up or cross there', () => {
  const yell = dislikesDogs.yell.replace('{who}', 'The neighbor at 014');
  for (const crossThere of [false, true]) {
    let walks = 0;
    let peed = 0;
    for (const seed of manySeeds) {
      const read = pastNeighbor(newGameWithStops(seed), crossThere);
      const marks = read.filter(line => line.includes('Dogen marks the hedge.') && line.includes(yell)).length;
      assert.ok(marks <= 1, `seed ${seed}`);
      walks++;
      peed += marks;
    }
    assert.ok(peed / walks > 0.8 && peed < walks, `${peed} of ${walks}`);
  }
});

test('interrupted outside 014, he pees there the next time they come by', () => {
  let interrupted = 0;
  let peed = 0;
  for (const seed of manySeeds) {
    // Someone walks up on him while he's still sniffing the hedge.
    const game = createGame(seededRandom(seed), undefined, { playerMood: false, scaryCorner: false, looseDog: false, poops: [] });
    run(game, 'leash dogen', 'open door', 'n', 'n', 'n');
    let was = game.getScene();
    let cutShort = false;
    let away = false;
    for (let i = 0; i < 150; i++) {
      const { id, side, dogen } = game.getScene();
      const there = id === dislikesDogs.room && side === dislikesDogs.side;
      if (!cutShort && there && dogen.calming && was.dogen.stop?.kind === 'sniff' && !/marking|marked/.test(was.dogen.stop.doing)) {
        cutShort = true;
        interrupted++;
      }
      // Cut short again, they go away and come back once more.
      away = cutShort && !(there && dogen.calming) && (away || id === 'figwood003');
      was = game.getScene();
      // Until he's cut short, hang about outside the house.
      const linger = there && !cutShort;
      const replies = linger ? run(game, 'wait') : northSide(game, cutShort && !away ? 'west' : 'east');
      if (replies.some(line => line.includes('Dogen marks the hedge.'))) {
        peed += Number(cutShort);
        break;
      }
    }
  }
  assert.ok(interrupted >= 5 && peed >= interrupted * 0.9, `${peed} of ${interrupted}`);
});

// Home with full bags, outside the open front door.
function carryingFull(...poops: number[]): Game {
  const game = out(6, poops.map(() => 'take bag'), ...poops);
  while (game.getScene().dogen.poopsPickedUp < poops.length) {
    run(game, game.getScene().canPickUpPoop ? 'pick up poop' : game.getScene().id === 'figwoodWest2' ? 'e' : 'w');
  }
  while (game.getScene().id !== 'porch') {
    run(game, 'go home');
  }
  run(game, 'open door');
  return game;
}

test('full bags stay outside until they’re in the garbage can', () => {
  for (const [poops, count] of [[[1], 'one'], [[1, 2], 'many']] as const) {
    const game = carryingFull(...poops);
    for (let tries = 0; tries < 3; tries++) {
      assert.deepEqual(run(game, 'south'), [poopContent.indoors[count], 'Front Porch']);
    }
    assert.equal(run(game, 'throw away bag')[0], poopContent.throwAway.noCan);
    walk(game, 'north', 'north', 'east', 'south');
    assert.deepEqual(run(game, 'south'), [poopContent.indoors[count], 'Empty Parking Space'], 'nor by the garage');
    assert.match(helpText(game), /throw away poo bag/);
    assert.equal(run(game, 'throw away bag')[0], poopContent.throwAway[count]);
    assert.doesNotMatch(helpText(game), /throw away/);
    assert.deepEqual(game.getScene().inventory.filter(item => item.includes('full')), []);
    assert.equal(scoresLine(game).includes(`Poop ${poops.length}/${poops.length}`), true, 'the score stays');
    walk(game, 'south');
    assert.equal(game.getScene().id, 'garage');
  }
});

test('every way of saying it throws the bag away, and nothing else goes', () => {
  for (const line of ['throw away bag', 'throw bag away', 'throw out the full poo bag', 'put bag in garbage can', 'put the full bag in the trash',
    'drop the bag in the can', 'toss bag', 'drop full poo bag', 'throw poo bags in bin', 'get rid of the poop', 'put poop in garbage']) {
    const game = carryingFull(1);
    walk(game, 'north', 'north', 'east', 'south');
    assert.equal(run(game, line)[0], poopContent.throwAway.one, line);
    assert.equal(run(game, line)[0], poopContent.throwAway.none, line);
  }
  const game = newGame();
  run(game, 'leash dogen', 'go garage', 'n', 'take ball', 'take ball');
  assert.equal(run(game, 'put ball in garbage can')[0], poopContent.throwAway.notThat);
  assert.ok(game.getScene().carrying.includes('rubber squeaky ball'));
});

test('a full bag comes before the scolding for one left behind', () => {
  const game = out(6, ['take bag'], 1, 2);
  run(game, 'w', 'pick up poop', 'w', 'w');
  while (game.getScene().id !== 'porch') {
    run(game, 'go home');
  }
  run(game, 'open door');
  assert.equal(run(game, 'south')[0], poopContent.indoors.one);
  walk(game, 'north', 'north', 'east', 'south');
  run(game, 'throw away bag');
  assert.match(run(game, 'south')[0], /left a poop /);
});

test('a broken edit to poop.yaml is caught', () => {
  function broken(edit: (poop: any) => void) {
    const poop = structuredClone(poopContent);
    edit(poop);
    return () => loadPoop(poop);
  }
  assert.doesNotThrow(() => loadPoop());
  assert.throws(broken(p => { p.first = [9, 2]; }), /first is \[9, 2\]/);
  assert.throws(broken(p => { p.bagFails = 2; }), /bagFails is 2/);
  assert.throws(broken(p => { p.never = ['nowhere']; }), /“nowhere” is not a room/);
  assert.throws(broken(p => { p.elsewhere = {}; }), /cornerYardEnd needs a line under elsewhere/);
  assert.throws(broken(p => { p.homes.ridge = { south: 'Bill' }; }), /homes has “ridge” south/);
  assert.throws(broken(p => { p.dislikesDogs.side = 'west'; }), /dislikesDogs lives at “figwood007” west/);
});
