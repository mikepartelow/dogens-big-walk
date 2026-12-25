// Shared command handling for every text interface. It turns one typed line
// into game actions and returns what the player should read. Each interface
// decides how to show that output: the terminal prints it, the browser adds it
// to the transcript.
import { createGame, type Action, type Distraction } from './game.ts';
import objectContent from './content/generated/objects.json' with { type: 'json' };
import dogenContent from './content/generated/dogen.json' with { type: 'json' };
import chickenContent from './content/generated/chickens.json' with { type: 'json' };
import aboutContent from './content/generated/about.json' with { type: 'json' };
import playerContent from './content/generated/player.json' with { type: 'json' };
import poopContent from './content/generated/poop.json' with { type: 'json' };

type Game = ReturnType<typeof createGame>;

// A room block is shown with its name as a heading. `lines` is for the plain
// transcript; `paragraphs` is the same text for the description box, which
// spaces them out. A text block is a single reply to the player's command.
export type Output =
  | { kind: 'room'; name: string; lines: string[]; paragraphs: string[] }
  | { kind: 'text'; text: string };

// `output` is everything the command turned up, for a plain transcript.
// `replies` is the short version for the full-screen interfaces, where the
// room has its own box: the replies, then where the player is now. `over` is
// true once the game has ended, when the interface offers a new walk. `about` is
// what the game says about itself, one entry per paragraph: when the player asks,
// and once when the game ends. It comes last, and is too long for the replies'
// few lines, so the full-screen interfaces give it the whole screen.
export type Turn = { output: Output[]; replies: string[]; quit: boolean; over: boolean; about?: string[] };

// The last line under it in the middle of a walk, for those interfaces.
export const ABOUT_GO_BACK = aboutContent.goBack;

// Help lists only the commands that can work where the player stands: the
// door where it is in reach, take when something here can be picked up, and
// the hook while the leash is off it. It never names exits: look shows them,
// so the player finds the way themselves.
export function helpText(game: Game): string {
  const scene = game.getScene();
  const commands: string[] = ['look', 'look at <object>', ...(scene.fog ? [] : ['go <direction or place>']), 'listen', 'wait'];
  if (scene.fog) {
    commands.push('follow Dogen');
  }
  if (scene.id === 'entryway' || scene.id === 'porch') {
    commands.push(scene.frontDoorOpen ? 'close door' : 'open door');
  }
  if (scene.coop && (scene.coop.open || !scene.coop.chickensIn)) {
    commands.push(scene.coop.open ? 'close coop' : 'open coop');
  }
  if (scene.side) {
    commands.push(scene.road === 'trail' ? 'cross the trail' : 'cross the street');
  }
  if (scene.looseItems.some(item => !item.stays)) {
    commands.push('take <object>', 'take all');
  }
  if (scene.canPickUpPoop) {
    commands.push('pick up poop');
  }
  if (scene.canThrowAway) {
    commands.push('throw away poo bag');
  }
  if (scene.canCleanHand) {
    commands.push('use hand sanitizer');
  }
  if (scene.leashLocation === 'inventory' && !scene.dogen.leashed) {
    commands.push('leash Dogen');
  } else if (scene.canUnleash) {
    commands.push('unleash Dogen');
  }
  if (scene.id === 'entryway' && scene.leashLocation === 'inventory' && (scene.canUnleash || !scene.dogen.leashed)) {
    commands.push('put leash on hook');
  } else if (scene.leashLocation === 'inventory' && scene.canHangLeash) {
    commands.push('hang leash on <object>');
  }
  // What the player can try on Dogen. Little of it moves him, so help offers it
  // without saying what it's for.
  commands.push('pet Dogen');
  if (scene.dogen.stop) {
    commands.push('call Dogen');
  }
  if (scene.carrying.includes('rubber squeaky ball')) {
    commands.push('squeak ball', 'give ball to Dogen');
  }
  if (scene.carrying.some(name => name === 'stick' || name === 'short stick')) {
    commands.push('wave stick', 'give stick to Dogen');
  }
  if (scene.carrying.some(name => name === 'box of dog treats' || name === 'bag of dog treats')) {
    commands.push('give treat to Dogen');
  }
  if (scene.carrying.includes('book')) {
    commands.push('read book');
  }
  if (scene.carrying.includes('plate of cookies')) {
    commands.push('eat cookie');
  }
  if (scene.carrying.includes('slice of cake')) {
    commands.push('eat cake');
  }
  commands.push('inventory', 'about', 'version', 'quit');
  const list = new Intl.ListFormat('en', { type: 'disjunction' }).format(commands);
  return `Try ${list}.${scene.fog ? '' : ' Look around to find the ways out.'}`;
}

// The title bar, the same in both interfaces: the game's name on the left and
// these scores on the right. Both moods run from 0, the calmest, to 10, and each has
// a word for every step (Mike, 2026-12-25). Two spaces divide the scores. Poop is how
// many Dogen has made, then how many the player has picked up.
export const GAME_TITLE = 'Dogen’s Big Walk';

export function scoresLine(game: Game): string {
  const { dogen: { mood, poopsMade, poopsPickedUp }, player } = game.getScene();
  return `Dogen’s mood: ${dogenContent.moods[mood]}  Your mood: ${playerContent.moods[player.mood]}  Poop ${poopsMade}/${poopsPickedUp}`;
}

export function describeRoom(game: Game): Output {
  const scene = game.getScene();
  // What belongs together shares a paragraph: the things lying here, Dogen and
  // his poops, the door, the cars. Everyone in sight gets their own.
  const door: string[] = [];
  if (scene.id === 'entryway' && scene.leashLocation !== 'hook') {
    door.push(objectContent.home.emptyHook);
  }
  if (scene.id === 'entryway' || scene.id === 'porch') {
    door.push(scene.frontDoorOpen ? objectContent.home.openDoor : objectContent.home.closedDoor);
  }
  // On the porch each thing gets its own line, because five quests' worth of
  // presents is hard to read run together.
  const lying = scene.looseItems.map(item => item.description);
  const groups = [
    scene.id === 'porch' && lying.length ? [lying.join('\n')] : lying,
    [...(scene.dogenLine ? [scene.dogenLine] : []), ...scene.poopLines],
    door,
    scene.parkedCars,
    ...scene.npcs.map(npc => [npc.line]),
  ].filter(group => group.length);
  return {
    kind: 'room',
    name: scene.name,
    lines: [scene.description, ...groups.flat().flatMap(line => line.split('\n'))],
    paragraphs: [...scene.paragraphs, ...groups.map(group => group.join(' '))],
  };
}

// The description box's paragraphs, for a box where they may not all fit.
// White space must never push text out of view, so when there isn't room the
// first ones run together, only as many as it takes. `fits` says whether the
// box can show some paragraphs without scrolling.
export function fitParagraphs(paragraphs: string[], fits: (paragraphs: string[]) => boolean): string[] {
  let fitted = paragraphs;
  while (fitted.length > 1 && !fits(fitted)) {
    // A list keeps its lines, so what's before it stays off the first one.
    fitted = [fitted[0] + (fitted[1].includes('\n') ? '\n' : ' ') + fitted[1], ...fitted.slice(2)];
  }
  return fitted;
}

// The things here that can be picked up, said plainly, for the room's
// description box. Undefined when there's nothing to take.
export function takeableLine(game: Game): string | undefined {
  const names = game.getScene().looseItems.filter(item => !item.stays).map(item => item.name);
  return names.length ? `You can take: ${new Intl.ListFormat('en').format(names)}.` : undefined;
}

// What the player reads when the walk ends, one paragraph per entry. Both
// interfaces put space between them.
export function endingParagraphs(replies: string[]): string[] {
  return replies.flatMap(reply => reply.split('\n\n'));
}

function text(value: string): Output {
  return { kind: 'text', text: value };
}

function perform(game: Game, action: Action): Output | Output[] {
  const result = game.act(action);
  if (result.kind === 'message') {
    return text(result.text);
  }
  // Notes from the way, like crossing the street, come before the room.
  return [...(result.notes ?? []).map(text), describeRoom(game)];
}

// Any of these words, the longest first.
const anyOf = (words: readonly string[]) => `(?:${[...words].sort((a, b) => b.length - a.length).join('|')})`;

// “the chickens”, “some food”: the article doesn't change what is meant.
function noun(words: string): string {
  return words.replace(/^(?:the|some|a|an) /, '');
}

// Picking up after Dogen: pick up poop, pick it up, clean up, scoop the poop,
// bag it, take the poop, put the poop in a bag, use a bag.
const poop = '(?:(?:the|his|dogen[’\']s|that) )?(?:poop|poo|💩)';
const pickingUpPoop = new RegExp(`^(?:${[
  `(?:pick|clean|scoop)(?: (?:it|that|${poop}))? up`,
  `(?:pick|clean|scoop) up (?:it|that|${poop}|after (?:dogen|him|the dog))`,
  `(?:scoop|bag)(?: up)?(?: (?:it|that|${poop}))?`,
  `(?:take|get|grab|collect) ${poop}`,
  `put (?:it|${poop}) (?:in|into) (?:a |the )?(?:poop? )?bag`,
  'use (?:a |the )?(?:poop? )?bag',
].join('|')})$`);
// Getting rid of full bags: throw away the bag, throw the bags out, put the
// full bag in the garbage can, toss the bags.
const garbage = '(?:the )?(?:garbage|trash|rubbish)?(?: ?(?:can|bin))?';
const throwingAway = [
  /^(?:throw|toss) (?:away|out) (.+)$/,
  /^(?:throw|toss) (.+) (?:away|out)$/,
  new RegExp(`^(?:throw|toss|put|drop|dump|place|stick) (.+) (?:in|into|in to|inside) (?!the $)${garbage}$`),
  /^(?:throw|toss|drop|dump|trash|discard|dispose of|get rid of) ((?:.+ )?(?:bags?|poop?))$/,
];
// Answering whether to lighten the load, at the garbage can in the fog.
const themAll = '(?:it|them|everything|all of (?:it|them)|it all|them all|(?:the |my )?(?:full )?(?:poop? )?bags?|(?:the |my )?load)';
const sayingYes = new RegExp(`^(?:(?:yes|y|yeah|yep|yup|sure|ok|okay|please|yes please|of course|do it|definitely|i do)(?:[,.!]? .+)?|(?:lighten|drop|dump|throw|toss|leave|empty|put|set|put down|set down|let go|let go of|get rid of|throw away|throw out)(?: ${themAll})?(?: (?:away|out|down|go|(?:in|into) .+))?)$`);
const sayingNo = new RegExp(`^(?:(?:no|n|nope|nah|no thanks|no thank you|not now|not yet|don[’\']t)(?:[,.!]? .+)?|(?:keep|hold on to|hang on to|carry|hold) ${themAll})$`);
const cleaningHand = /^(?:use|put on|apply) (?:the |some )?(?:hand )?sanitizer(?: on .+)?$|^(?:clean|sanitize|wash|wipe) (?:my |your )?hands?$/;

// Leashing and unleashing: leash dogen, put the leash on dogen, clip the leash
// to him, put him on the leash; unleash dogen, remove the leash, take the leash
// off dogen, take off his leash, let him off the leash.
const him = '(?:dogen|him|the dog|dog)';
const theLeash = '(?:(?:the|his|dogen[’\']s) )?leash';
const leashWays = [
  `leash(?: up)?(?: ${him})?(?: up)?`,
  `(?:put|clip|attach|hook|snap|fasten) (?:${theLeash}|it) (?:on|onto|to) ${him}`,
  `(?:put|clip|hook) ${him} (?:on|onto|to) ${theLeash}`,
  `(?:put|clip) on ${theLeash}`,
];
const unleashWays = [
  `unleash(?: ${him})?`,
  `(?:remove|unclip|unhook|detach|undo) (?:${theLeash}|${him})(?: from ${him})?`,
  `take ${theLeash} off(?: of)?(?: ${him})?`,
  `take ${theLeash} from ${him}`,
  `take off ${theLeash}`,
  `(?:take|let) ${him} off(?: of)?(?: ${theLeash})?`,
];
const says = (ways: string[]) => new RegExp(`^(?:${ways.join('|')})$`);
const leashing = says(leashWays);
const unleashing = says(unleashWays);

// Petting Dogen, and giving him things: pet dogen, scratch his ears, give him a
// hug, give dogen the stick, throw the ball to him, play with the ball.
const petting = says([
  `(?:pet|pat|stroke|scratch|hug|cuddle)(?: ${him})?`,
  `give ${him} (?:a |some )?(?:pets?|pat|scratch|scratches|hug|belly rub)`,
  '(?:pet|pat|stroke|scratch|rub) (?:his|dogen[’\']s) (?:head|ears?|back|belly|chin)',
]);

// The box in the garage with Dogen's name on it: tell dogen to sit in the box,
// dogen, get in your box, put him in the box, sit in the box; tell him to get
// out of the box, get him out. It has to be said before “dogen, sit”, which only
// calls him, and “sit”, which waits.
const asking = '(?:tell|ask|order|command|get|make|have|let|invite|help|encourage|persuade|convince|want|say to)';
const dogenBox = '(?:(?:the|his|your|that|this|a|dogen[’\']s) )?(?:(?:empty|cardboard|dogen) )*box(?: (?:marked|named|called|labell?ed|that says|with) .+)?';
const intoBox = `(?:in|into|in to|inside|inside of|on|onto|to|toward|towards|over to|at) ${dogenBox}`;
const settles = '(?:sit|get|go|hop|jump|climb|step|lie|lay|be|stay|settle|curl up|squeeze|move|walk|run|come|rest|nap|sleep|wait)(?: (?:down|back|up|over|right))?';
const sittingInBox = says([
  `(?:${asking} ${him}|${him},?) (?:to )?(?:please )?(?:go )?(?:and )?(?:${settles} )?${intoBox}`,
  `(?:go )?${settles} ${intoBox}(?:,? ${him})?`,
  `(?:put|place|set|sit|seat|lead|guide|bring|take|walk|send|coax|lure|push|lift|drop|point|direct) ${him}(?: (?:down|back|over))? ${intoBox}`,
  `(?:point|gesture) ${intoBox}(?: (?:for|to) ${him})?`,
  `say [“"']?(?:sit|get|go)(?: down)? ${intoBox}[”"']?(?: to ${him})?`,
  `${asking} ${him} to use ${dogenBox}`,
]);
const showingBox = says([`(?:show|give|offer) ${him} ${dogenBox}`, `(?:show|give|offer) ${dogenBox} to ${him}`, `use ${dogenBox}`]);
const leaves = '(?:get|come|go|step|hop|jump|climb|move|stand|be)';
const outOfBox = `(?:out of|out from|off|off of|from|up from) ${dogenBox}`;
const leavingBox = says([
  `(?:(?:${asking} ${him}|${him},?) (?:to )?)?(?:please )?(?:${leaves}(?: (?:back|up))? )?${outOfBox}(?:,? ${him})?`,
  `(?:leave|exit) ${dogenBox}(?:,? ${him})?`, `(?:${asking} ${him}|${him},?) (?:to )?(?:leave|exit) ${dogenBox}`,
  `(?:take|lift|bring|lead|pull|call|coax|lure|move) ${him}(?: back)? ${outOfBox}`,
]);
// While he's in it, the box goes without saying.
const gettingUp = says([
  `(?:${asking} ${him}|${him},?) (?:to )?(?:(?:${leaves} )?(?:out|up)|stand)`, `${leaves} (?:out|up),? ${him}`, `(?:take|lift|bring|pull) ${him} out`,
]);
const handlingBox = says([
  `(?:take|pick up|grab|get|collect|carry|steal|move|push|pull|lift|drag|kick|fold|flatten|close|shut|empty|throw away|throw out|tip|turn over) ${dogenBox}`, `pick ${dogenBox} up`,
  `(?:put|place|drop|leave|throw|toss|stick|hide) .+ (?:in|into|inside) ${dogenBox}`,
]);
function boxAction(game: Game, line: string): Action | undefined {
  const { id, dogen: { inBox } } = game.getScene();
  const here = id === dogenContent.box.room;
  if (sittingInBox.test(line) || (here && showingBox.test(line))) {
    return { type: 'box', how: 'sit' };
  }
  if ((here && leavingBox.test(line)) || (inBox && gettingUp.test(line))) {
    return { type: 'box', how: 'out' };
  }
  return here && handlingBox.test(line) ? { type: 'box', how: 'leaveIt' } : undefined;
}

const hands = '(?:give|offer|throw|toss|hand|pass|show|bring|feed)';
const giving = [
  new RegExp(`^${hands} (.+) (?:to|for|at) ${him}$`),
  new RegExp(`^${hands} ${him} (.+)$`),
  new RegExp(`^(?:throw|toss|play)(?: with)? ((?:the |a )?(?:.+ )?(?:ball|stick))(?: with ${him})?$`),
];

// Saying what it's for: squeak the ball to calm dogen, calm him down with a treat.
const calm = '(?:calm|soothe|comfort|settle|relax)';
const toCalmHim = new RegExp(` to ${calm} ${him}(?: down)?$`);
giving.push(new RegExp(`^${calm} ${him}(?: down)? with (.+)$`));

const treats = '(?:(?:one|some|another|a few)(?: of)? |a |the |his )*(?:dog )?(?:treats?|biscuits?)';
const treating = says([
  `(?:feed|treat|reward) ${him}`,
  `(?:feed|treat|reward|${calm}) ${him}(?: down)? with ${treats}`,
  `${hands} ${him} ${treats}`,
  `${hands} ${treats} (?:to|for|at) ${him}`,
]);

// Giving something to the dogs behind the corner fence: throw the rope over the
// fence, give killer his rope, toss the dogs their football, give it back. Only
// where they can be heard. “The dog” is Dogen, unless it's their toy.
const offering = '(?:give|offer|hand|pass|throw|toss|chuck|lob|hurl|fling|pitch|return|feed|show|bring|slide|push|shove|put|drop|send|use)';
const cornerFence = '(?:(?:the|their|that) )?(?:(?:tall|corner|dogs?[’\']?) )?(?:fence|yard)';
function cornerAction(game: Game, command: string): Action | undefined {
  const names = game.getScene().cornerDogs;
  if (!names) {
    return undefined;
  }
  const kinds = `(?:(?:three|3|other|big|large|huge|giant|barking|corner|scary|loud|mean) )*(?:dogs?|doggies|${names.map(name => `${name}s?`).join('|')})`;
  const who = `(?:(?:(?:the|those|these|that) )?${kinds}|them)`;
  const ways: { way: RegExp; object: number; to?: number }[] = [
    { way: new RegExp(`^${offering} (.+?) (?:to|for|at|toward|towards|near|on|with) (${who})(?: (?:over|behind|through|in|at) .+)?$`), object: 1, to: 2 },
    { way: new RegExp(`^${offering} (.+?) (?:over|through|under|across|past|behind|into|in|inside|on|onto|at|to|by) (?:to )?${cornerFence}(?: (?:to|for|at) .+)?$`), object: 1 },
    { way: new RegExp(`^(?:distract|feed|calm|calm down|quiet) (${who}) with (.+)$`), object: 2, to: 1 },
    { way: new RegExp(`^${offering} (?:back )?(${who}) (?:back )?(.+)$`), object: 2, to: 1 },
  ];
  // Without saying where, only their toy can be meant.
  const bare = new RegExp(`^${offering} (?:back |over )?(.+?)(?: over| back over)?$`).exec(command);
  const overIt = new RegExp(` (?:over|through|under|across|past) ${cornerFence}$`);
  const tidy = (words: string) => noun(words.replace(overIt, '').replace(/^back /, '').replace(/ back$/, '')).replace(/^(?:his|her|their|its|your|my|this|that) (?=.)/, '');
  for (const { way, object, to } of ways) {
    const match = way.exec(command);
    if (match) {
      const thing = tidy(match[object]);
      if (to && /^(?:the |that )?dog$/.test(match[to]) && !game.namesToy(thing)) {
        continue;
      }
      return { type: 'giveCornerDogs', object: thing };
    }
  }
  return bare && !dogenNamed.test(command) && game.namesToy(tidy(bare[1])) ? { type: 'giveCornerDogs', object: tidy(bare[1]) } : undefined;
}
const dogenNamed = /\b(?:dogen|him)\b/;

// Giving something to someone standing here, or talking to them: give the egg
// to the neighbor, offer him an egg, leave the egg on the doorstep, knock on the
// door, talk to walter. “Him” is Dogen, unless it's the thing that person wants.
const handing = '(?:give|offer|hand|pass|bring|show|return|deliver|lend|present|take|donate|sell)';
const talking = '(?:(?:talk|speak|chat|say hello|say hi|wave|call|call out|shout)(?: (?:to|with|at))?|greet|ask|tell|hail|hello|hi)';
const knocking = /^(?:knock|rap|bang)(?: (?:on|at) .+)?$|^(?:ring|press|push|use) (?:the |his |walter[’']s )?(?:(?:door ?)?bell)$|^(?:go|walk) (?:up )?to (?:the |his |walter[’']s )(?:front )?door$/;
function personAction(game: Game, command: string): Action | undefined {
  if (knocking.test(command) && game.getScene().id !== 'entryway' && game.getScene().id !== 'porch') {
    return { type: 'knock' };
  }
  if (game.getScene().people.some(({ id }) => id === 'bill') && openingFerrari.test(command)) {
    return { type: 'openFerrari' };
  }
  for (const { id, words, wants } of game.getScene().people) {
    const named = `(?:the |that |this )?${anyOf(words)}`;
    const them = `(?:${named}|him|her|them)`;
    const tidy = (object: string) => noun(object.replace(/ back$/, '')).replace(/^(?:his|her|their|my) /, '');
    const isWanted = (object: string) => game.namesItem(tidy(object), wants);
    const object = new RegExp(`^${handing} (.+?) (?:back )?(?:to|for) (${them})$`).exec(command)?.slice(1)
      ?? new RegExp(`^${handing} (${them}) (?:back )?(.+)$`).exec(command)?.slice(1).reverse();
    if (object && !(command.startsWith('take ') && !/ to | for /.test(command)) && (new RegExp(`^${named}$`).test(object[1]) || isWanted(object[0]))) {
      return { type: 'giveTo', who: id, object: tidy(object[0]) };
    }
    // Without saying who, or saying only where.
    const bare = [/^(?:give|offer|hand over|hand|deliver|return|present|give away) (.+?)(?: over| back)?$/,
      /^(?:put|leave|set|place|deliver|drop|drop off|bring|take|pass|hand) (.+?) (?:off )?(?:on|at|in|by|to|through|near|inside|into|outside) .+$/].map(way => way.exec(command)).find(match => match && isWanted(match[1]));
    if (bare) {
      return { type: 'giveTo', who: id, object: tidy(bare[1]) };
    }
    if (new RegExp(`^${talking} ${named}(?: .+)?$`).test(command) || new RegExp(`^(?:talk|speak|say hello|say hi|hello|hi|talk to ${them})$`).test(command)) {
      return { type: 'talk', who: id };
    }
  }
  return undefined;
}

const theFerrari = '(?:the |his |bill[’\']s |that )?(?:yellow )?(?:ferrari|car|lock|ignition)(?:[’\']s)?(?: (?:door|lock|ignition|window))?';
const theKey = '(?:the |a |that |bill[’\']s |his )?(?:car )?keys?';
const openingFerrari = says([
  `(?:open|unlock|start|start up|turn on) (?:${theFerrari}|(?:the )?door)(?: up)?(?: (?:with|using) .+)?`,
  `(?:use|try|turn|insert)(?: out)? ${theKey}(?: (?:on|in|into|with|to|for) .+)?`,
  `(?:put|stick|place|insert) ${theKey} (?:in|into|on) .+`,
]);

// Wearing: put in the earplugs, wear earplugs, use the earplugs.
const wearing = /^(?:wear|put on|put in|use|try on|insert) (?:the |my |your |some )?((?:pairs? of )?ear ?plugs?)(?: .+)?$|^put (?:the |my |your )?(ear ?plugs?) (?:in|on)(?: .+)?$/;

// Letting Dogen lead: follow dogen, let him lead the way, go where he goes,
// trust dogen, give him some slack. In the fog he's out ahead, so going ahead or
// carrying on is following him too.
const leads = '(?:lead|lead on|guide|go|go first|go ahead|choose|decide|pick|drive|navigate|walk|show|take)';
const following = says([
  `(?:follow|follow after|go after|walk after)(?: (?:${him}|${theLeash}|(?:his|dogen[’\']s) (?:lead|nose)|along|behind|on))*`,
  `(?:keep|start) following(?: ${him})?`,
  `let ${him} ${leads}(?: (?:me|us|on|the way|first|ahead|home|where.*|which way.*|it))*`,
  `(?:go|walk|come|move|head|continue|carry on|keep going) (?:along )?(?:with|behind|after|toward|towards|to) ${him}`,
  `(?:go|walk|head) (?:where|wherever|the way|which way) (?:${him}|he) (?:goes|leads|wants|is going|pulls|is pulling|says|went)(?: to go)?`,
  `(?:trust|believe|believe in)(?: in)? ${him}(?: to .+)?`,
  `(?:give ${him} (?:some |more |a little |the )?(?:slack|leash|lead)|(?:loosen|relax|slacken)(?: ${theLeash})?)`,
  `(?:dogen,? )?(?:lead|lead on|lead the way|after you|show (?:me|us) the way|take (?:me|us) home|lead (?:me|us) home|go home)(?:,? dogen)`,
  '(?:dogen,? )(?:lead|lead on|lead the way|after you|show (?:me|us) the way|take (?:me|us) home|lead (?:me|us) home|go home)',
  'lead the way|lead on|after you',
]);
const carryingOn = /^(?:(?:go|walk|move|head|keep) )?(?:ahead|forward|forwards|straight|straight ahead|on|onward|onwards|going|walking|moving|along)$|^(?:walk|carry on|go)$/;

// Trying to get Dogen's attention: squeak the ball, wave the stick at him, say
// his name, pull on the leash.
const atHim = `(?: (?:at|to|for|near|in front of) ${him})?`;
const distractions: [Distraction, RegExp][] = [
  ['ball', says([`(?:squeak|squeeze) (?:the )?(?:(?:rubber )?(?:squeaky )?(?:rubber )?ball|it)${atHim}`, `squeak${atHim}`])],
  ['stick', says([`(?:wave|shake|wiggle) (?:the |a )?(?:forked |short )?stick(?: around)?${atHim}`])],
  ['name', says([
    '(?:(?:hey|here|come|come on|come here|let[’\']s go),? )?dogen!?',
    `(?:say|call|call out|shout|yell|whisper)(?: to)? (?:${him}|[“"']?dogen[!.]?[”"']?|(?:his|dogen[’']s) name)`,
    `(?:talk|speak) to ${him}`,
  ])],
  ['leash', says([`(?:pull|tug|yank)(?: (?:on|at))?(?: (?:${theLeash}|${him}))?`, `drag ${him}`])],
];

// Feeding can be said several ways: feed the chickens, feed the food to the
// chickens, give food to the chickens, give the chickens food, scatter the
// feed in the coop, scatter the feed.
function feedAction(command: string): Action | undefined {
  let match = command.match(/^feed (.+) to (.+)$/);
  if (match) {
    return { type: 'feed', object: noun(match[1]), target: noun(match[2]) };
  }
  if (command === 'feed') {
    return { type: 'feed' };
  }
  match = command.match(/^feed (.+)$/);
  if (match) {
    return { type: 'feed', target: noun(match[1]) };
  }
  match = command.match(/^(?:give|offer|throw|toss|scatter|sprinkle|shake|pour|put) (.+?) (?:to|for|into|in|at|through) (.+)$/);
  if (match) {
    return { type: 'feed', object: noun(match[1]), target: noun(match[2]) };
  }
  match = command.match(/^give (?:the )?(\w+) (.+)$/);
  if (match) {
    return { type: 'feed', target: match[1], object: noun(match[2]) };
  }
  match = command.match(/^(?:scatter|sprinkle) (.+)$/);
  if (match) {
    return { type: 'feed', object: noun(match[1]) };
  }
  return undefined;
}

// The chickens and their coop. Feed can go in the coop (throw the feed in the
// coop, pour it through the door, lure the chickens into the coop with the
// feed), or anywhere else out there (feed the chickens, scatter the feed), and
// the coop can be opened and closed. Only the coop's own words work elsewhere.
const birds = `(?:(?:the|those|these|all the|all of the|every|a|some|loose|escaped) )*${anyOf(chickenContent.words.chickens)}`;
const theCoop = '(?:the |their )?(?:(?:chicken )?coop(?:[’\']s)?|hen ?house|chicken house)(?: (?:door|gate|latch))?';
const coopDoorway = `(?:${theCoop}|(?:the )?(?:door|gate|latch) (?:of|to|on) ${theCoop})`;
const closingWords = '(?:close|shut|latch|lock|fasten|secure|bolt)';
const openingWords = '(?:open|unlatch|unlock|unfasten|unbolt)';
const afterDoor = `(?: (?:up|shut|closed|again|properly|tight|tightly|behind (?:them|${birds})|on (?:them|${birds})))*`;
const closingCoop = says([`${closingWords}(?: up)? ${coopDoorway}${afterDoor}`, `(?:pull|push|swing) ${coopDoorway} (?:shut|closed|to)`]);
const openingCoop = says([`${openingWords}(?: up)? ${coopDoorway}${afterDoor}`, `(?:pull|push|swing) ${coopDoorway} open`]);
// These could be another door, or something else, away from the coop.
const closingHere = says([`${closingWords}(?: up)? (?:(?:the )?(?:door|gate|latch)|it)${afterDoor}`, '(?:pull|push|swing) (?:the )?(?:door|gate) (?:shut|closed|to)',
  `${closingWords}(?: up)? (?:them|${birds})(?: (?:up|in|inside|(?:in|inside) ${theCoop}))?`, `${closingWords}(?: up)?`]);
const openingHere = says([`${openingWords}(?: up)? (?:(?:the )?(?:door|gate|latch)|it)${afterDoor}`, '(?:pull|push|swing) (?:the )?(?:door|gate) open']);
const catching = new RegExp(`^(?:take|catch|chase|herd|shoo|round up|gather|gather up|corral|drive|lead|push|put|move|grab|scare|usher|guide|bring|return|carry|help|lift|throw|toss|place) (?:up )?(?:them|${birds})(?: (?:up|in|inside|away|around|back|(?:back )?(?:in|into|to|inside|toward|towards) .+))?$`);

const feeding = '(?:feed|give|offer|throw|toss|scatter|sprinkle|shake|pour|put|dump|drop|place|leave|empty|spread|fling|chuck|lob|hurl|pitch|tip|set|sling|spill|strew|lay|make|use|hand|show|stick|shove|send)';
const inside = '(?:in|into|in to|inside|within|through|onto|on|to|toward|towards|at|over|under|for|near|beside|by|next to|outside|outside of|in front of|around|along|across|with)';
// “a handful of the feed” and “the rest of it” are only the feed.
const amount = /^(?:(?:a |some |the |all |my |your )*(?:handful|handfuls|bit|little|pinch|trail|line|path|pile|rest|lot|lots|bunch|contents|some|all|more|most)(?: (?:bit|little|more))?(?: of)? )?(?:the |my |your |this |that |some )?/;
// Taking an egg out of the coop, or from under the chickens.
const stealing = new RegExp(`^(?:take|steal|reach|remove|look for|find)(?: .+)? (?:from|in|into|inside|out of|under|off) (?:.+ )?(?:${theCoop}|${birds}|(?:the )?(?:straw|nest|nests|nesting box))$|^steal .+$`);
function coopAction(game: Game, line: string): Action | undefined {
  // “Give the chicken food” and “give the chicken food to them” come to the same.
  const command = line.replace(/\bchicken (feed|food|scratch)\b/g, '$1');
  const { coop, carrying } = game.getScene();
  if (closingCoop.test(command) || (coop && closingHere.test(command))) {
    return { type: 'coopDoor', open: false };
  }
  if (openingCoop.test(command) || (coop && openingHere.test(command))) {
    return { type: 'coopDoor', open: true };
  }
  if (!coop) {
    return undefined;
  }
  // “In front of the coop” isn't in it.
  const inCoop = (place: string) => !/\b(?:near|beside|by|next to|outside|in front of|around)\b/.test(place)
    && new RegExp(`\\b(?:coop|hen ?house|chicken house|straw|feed pan|pan|in there)\\b|^(?:in|into|inside|through) (?:it|the (?:door|doorway|gate))$|^(?:in|inside)$`).test(place);
  const feed = (object: string | undefined, place = ''): Action => {
    const thing = object?.trim().replace(amount, '');
    // “It” is the feed when they have it.
    return { type: 'feedChickens', object: !thing || /^(?:it|them|this|that)$/.test(thing) ? undefined : thing, inCoop: inCoop(place) };
  };
  // Luring them takes the feed, said or not.
  const lure = new RegExp(`^(?:lure|tempt|entice|coax|attract|call|bait|get|take|lead|bring) (?:them|${birds})(.*)$`).exec(command)
    ?? new RegExp(`^use (?:.+) to (?:lure|tempt|entice|coax|attract|get|lead|bring) (?:them|${birds})(.*)$`).exec(command);
  if (lure && (!/^(?:get|take|lead|bring) /.test(command) || / with /.test(lure[1]))) {
    const [, where, tool] = /^(.*?)(?: (?:with|using) (.+))?$/.exec(lure[1].trim() ? lure[1] : '')!;
    return carrying.includes(chickenContent.item) || tool ? feed(tool, where.trim().replace(/^back /, '')) : { type: 'catchChickens' };
  }
  if (catching.test(command)) {
    return { type: 'catchChickens' };
  }
  // Feed them, feed them corn, feed them in the coop, give them some feed.
  const toThem = new RegExp(`^${feeding} (?:them|${birds})(?: (?:with )?((?!(?:in|into|inside|near|outside)\\b).+?))??(?: ((?:in|into|inside|near|outside)(?: .+)?))?$`).exec(command);
  if (toThem) {
    return feed(toThem[1], toThem[2]);
  }
  if (command === 'feed') {
    return feed(undefined);
  }
  if (stealing.test(command)) {
    return { type: 'takeFromCoop' };
  }
  // Throw the feed in the coop, scatter feed on the ground. Something offered
  // to anyone else here goes the ordinary way.
  const somewhere = new RegExp(`^${feeding}(?: out)? (.+?) ((?:out )?(?:back )?${inside} .+|in|inside|in there|out|down|around|there|everywhere)$`).exec(command);
  if (somewhere) {
    const [, object, place] = somewhere;
    return inCoop(place) || outThere.test(place) ? feed(object, place) : undefined;
  }
  const bare = new RegExp(`^${feeding}(?: out)? (.+)$`).exec(command);
  return bare && game.namesItem(bare[1].replace(amount, ''), chickenContent.item) ? feed(bare[1]) : undefined;
}
const outThere = new RegExp(`\\b(?:them|${anyOf(chickenContent.words.chickens)}|coop|ground|grass|yard|lawn|lane|road|street|pavement|flower ?bed|floor|dirt)\\b|^(?:in|inside|out|down|around|there|everywhere)$`);

// The off-leash dog and its far-off owner, only while they're around: yell at
// the owner, tell them he's not friendly, “mine isn't!”, call your dog; shoo the
// dog, pet the samoyed, give the other dog a treat. “The dog” is Dogen, unless
// it's something nobody would do to him.
const owner = '(?:(?:the|that|its|his|your|loose|friendly|other|dog|dog[’\']s) )*(?:owner|person|human|someone|stranger|guy|woman|man|lady|walker)';
const calling = '(?:talk|speak|yell|shout|call|call out|holler|scream|wave|shake (?:my |your )?fist|gesture|reply|respond)';
const answer = '(?:no|nope|stop|hey|hello|(?:no,? |but |well,? |hey,? |sorry,? )*(?:he|she|mine|ours|this one|dogen|my dog|your dog|the dog|it)(?:[’\']s| is| isn[’\']t| isnt| doesn[’\']t| does| hates| has| needs| bites| freaks)\\b.*'
  + '|(?:please )?(?:(?:call|get|grab|leash|hold|control|catch|recall|come get|come and get|call off|put) )(?:back )?your (?:dog|samoyed)\\b.*|(?:use|get) (?:a|your) leash|where(?:[’\']s| is) (?:your|the) leash)';
const answeringOwner = says([
  `${calling}(?: back)?(?: (?:to|at|for|with))? (?:${owner}|them)(?: .+)?`,
  `(?:tell|ask|warn|beg|answer|greet|scold) (?:${owner}|them)(?: .+)?`,
  `(?:yell|shout|call|call out|holler|scream|reply|respond|answer)(?: back)?`,
  `(?:(?:say|yell|shout|call|call out|holler|scream|reply|answer)(?: back)?(?: that)?,? )?[“"']?${answer}[!.]*[”"']?`,
]);
const looseDogNamed = /\b(?:(?:loose|off-leash|off leash|unleashed|other|friendly|white|fluffy|strange|that) )+dog\b|\b(?:samoyed|sammy)\b/;
const stoppingDog = /^(?:shoo|scare|chase|catch|grab|stop|block|fend off|push|kick|avoid|dodge)(?: (?:away|off|back))?(?: (?:it|(?:(?:the|this) )?dog))?(?: (?:away|off|back))?$/;
function looseDogAction(game: Game, line: string): Action | undefined {
  if (!game.getScene().looseDog || /^(?:look|examine|inspect|x|read|follow)\b/.test(line)) {
    return undefined;
  }
  return answeringOwner.test(line) ? { type: 'looseDog', to: 'owner' }
    : looseDogNamed.test(line) || stoppingDog.test(line) ? { type: 'looseDog', to: 'dog' } : undefined;
}

// Taking whatever is here: take all, take everything, pick it all up, grab all
// of the stuff, take everything but the leash. “Take all the bags” is only bags.
const things = '(?:things?|items?|objects?|stuff|lot)';
const everything = `(?:everything(?: else)?|every (?:single )?${things}|the lot|(?:it|them|[’\']em|these|those|this|that) all|(?:all|both)(?: of)?(?: (?:it|this|that|them|these|those|(?:(?:the|these|those|this|that|my) )?(?:other )?${things}))?)`;
const takingAll = new RegExp(`^(?:(?:take|get|grab|collect|gather|carry|pick|scoop)(?: up)?) ${everything}(?: up)?(?: with (?:me|you))?`
  + '(?: (?:(?:that[’\']s |that is |i see |from |in |around |over )?here|(?:that )?i can(?: (?:see|take|carry|get))?|in sight|(?:in|from|on|off) (?:the |this )?(?:room|entryway|place|porch|ground)))?'
  + '(?:,? (?:but|except|besides|apart from|aside from|other than)(?: for)? (.+))?$');

// The book in the little free library, by its title: zen mind, beginner's mind,
// a copy of “Zen Mind”, the zen book, the library book. It's all “book” to the
// rest of the parser, which would trip on the comma.
const zenMind = 'zen mind(?:[,:;]? (?:(?:and|&) )?beginner[’\']?s?[’\']? mind)?';
const bookTitle = new RegExp(`(?<=^| )(?:(?:copy of|book called) )?(?:the )?[“"‘']?(?:${zenMind}|beginner[’']?s?[’']? mind|zen book|library(?:[’']s)? books?|book (?:about|on|of) zen|zen)[”"’']?(?: book)?(?= |$)`);
// Borrowing it: borrow the book, take out a book, choose a book.
const borrowing = /^(?:borrow|take out|pull out|pick|pick out|choose|select|remove) (?=(?:the |a |that )?books?\b)(?!.* up$)/;
// Putting it back: put the book back, return it, leave the book in the library,
// donate the book, give the library its book back. “It” is the book only at the
// library, and only when it's clear where it's going.
const theBook = '(?:(?:the|my|a|that|this|its|your) )?books?';
const theShelf = '(?:the |its |that )?(?:(?:little )?(?:free )?library|(?:(?:top|library|book) ?)?shelf|cabinet|place|spot)|where (?:i|you) (?:got|found) (?:it|this|that)|where it (?:was|came from|belongs|goes)';
const intoLibrary = `(?: back)?(?: (?:in|into|inside|on|onto|to|at|with|for))? (?:${theShelf})`;
const placing = '(?:put|place|set|stick|slide|slip|tuck|drop|leave|give|take|bring|deposit|shelve|deliver)';
const puttingBack = says([
  `${placing} back (?:${theBook}|it)(?:${intoLibrary})?`,
  `${placing} (?:${theBook}|it) (?:back|away)(?:${intoLibrary}| here| there)?`,
  `${placing}(?: off)? (?:${theBook}|it)(?: off)?${intoLibrary}`,
  `(?:return|donate|reshelve|re-shelve|replace|drop off) (?:${theBook}|it)(?:${intoLibrary}| here| there)?`,
  `(?:give|offer) (?:${theShelf}) (?:back )?(?:${theBook}|it)(?: back)?`,
  `(?:drop|leave|put down|set down|discard|shelve|let go of|get rid of) ${theBook}(?: here| there| behind| down)?`,
  `(?:put|set|lay) ${theBook} down(?: here| there)?`,
]);
function returning(game: Game, line: string): boolean {
  const { id, carrying } = game.getScene();
  return puttingBack.test(line)
    // “take the book back” is only taking it, without the book in hand.
    && (carrying.includes('book') || !/^(?:take|bring) /.test(line))
    && (/\bbooks?\b/.test(line) || (id === 'figwood003' && carrying.includes('book')));
}

// Reading: open the book, leaf through it; read the book, read from it.
const openingBook = /^(?:open|look (?:in|inside|into|through)|open up|leaf through|flip through|thumb through|page through|browse|skim|peruse|study|crack open) (?=(?:(?:the|my|a|that|this|your) )?books?\b)/;
const reading = /^(?:read(?: (?:from|in|through|out))?|(?:have|take) a read of)(?: (?:some|a bit|a page|a little|a few pages|a chapter|more|all) (?:of|from))?(?: (?!(?:aloud|out loud|to|again)\b)(?:(?:the|my|a|that|this|your) )?(.+?))?(?: (?:aloud|out loud|(?:aloud |out loud )?to (?:dogen|him|the dog|myself)|again))?$/;

// Eating: eat a cookie, have one of the cookies, try the cookies.
const eating = /^(?:eat|taste|nibble|bite|munch|devour|munch on|nibble on|bite into) (?:(?:one|some|another|all|a few|a bite|a bit)(?: of)? )?(?:the |a |my |an )?(.+)$/;
const havingSome = /^(?:have|try|enjoy|take a bite of|have a bite of) (?:(?:one|some|another|a few)(?: of)? )?(?:the |a |my )?(cookies?|(?:(?:slice|piece) of )?(?:lemon )?cake)$/;

// “go out”, “go left”, “go towards street”: the engine finds the exit. When a
// left or right turn hits a dead end, say which way that was, since the
// player may not have noticed which way they were facing.
function goTo(game: Game, phrase: string): Output | Output[] {
  const way = game.findWay(phrase);
  if (way.kind === 'message') {
    return text(way.text);
  }
  const result = game.act({ type: 'move', exit: way.exit, through: way.through });
  if (result.kind === 'moved') {
    return [...(result.notes ?? []).map(text), describeRoom(game)];
  }
  if (way.relative && result.text === 'You can’t go that way.') {
    return text(`You’re heading ${way.relative.heading}, so ${way.relative.word} is ${way.exit}. You can’t go that way.`);
  }
  return text(result.text);
}

// Words that mean a way to go even without “go” in front.
const bareWays = /^(?:in|inside|out|outside|left|right|back|ahead|forward|straight|straight ahead|uphill|downhill|turn around|exit)$/;

// Other ways to say a command, each turned into the one the rest of this file
// reads. They're tried in order and the first that fits is used, so a phrase
// means one thing. In `to`, $1 is what the brackets caught.
const goWords = '(?:go|walk|head|move|run|jog|stroll|wander|travel|proceed|continue|keep going|keep walking|set off|turn|take (?:him|dogen|the dog)|walk (?:him|dogen|the dog))';
const compassWay = '(north|south|east|west)(?:ward|wards|erly)?';
const doorWay = '(?:the |my )?(?:front )?door(?: behind (?:me|us|you))?';
const wholeWalk = new RegExp(`^(?:(?:go|take) (?:out )?(?:for|on) (?:a|the|our) walk(?: with ${him})?|(?:walk|take out) ${him}(?: out(?:side)?)?|take ${him} (?:out|outside|(?:out )?(?:for|on) (?:a|the|his) walk)|(?:start|begin) (?:the |a |our )?walk)$`);
const otherWords: [RegExp, string][] = [
  // Going.
  [new RegExp(`^${goWords}(?: back| on| over| down| up)?(?: (?:to|toward|towards))?(?: the)? ${compassWay}$`), 'go $1'],
  [new RegExp(`^${goWords} (?:to (?:the|my|your) )?(left|right)$`), 'go $1'],
  [/^(?:turn back|go back the way (?:i|we|you) came|retrace (?:my|your) steps)$/, 'go back'],
  [/^(?:continue|carry on|keep (?:going|walking|moving)|proceed|go on|walk on)$/, 'go ahead'],
  // That could be either way, so it asks which.
  [new RegExp(`^${goWords} (?:straight )?(?:along|down|up) (?:the )?(?:street|road|trail|path|lane)$`), 'go'],
  [/^(?:up|down)$/, 'go $&'],
  [/^(?:(?:go|walk|run|head|come|return|get)(?: back)? )?(?:to )?(?:home|(?:the|my|our) house)$|^(?:enter|go in|go into|go inside) (?:the |my |our )?house$/, 'go home'],
  [/^(?:leave|leave (?:the |my )?(?:house|home|room)|exit (?:the |my )?house|go (?:out of|out|through) (?:the |my )?(?:house|(?:front )?door)|step out|step outside)$/, 'go out'],
  [/^(?:enter|go into|go in|go inside|step into|walk into|go through) (?:the |my )?(garage|entryway|coop)$/, 'go $1'],
  [/^(?:run|jog|stroll|wander|travel|return|come)(?: back)? (?:to|toward|towards) (.+)$/, 'go to $1'],
  [/^(?:go|walk|run|get|step) across$|^(?:switch|change|swap) sides?(?: of the (?:street|road|trail|lane))?$|^(?:go|walk|cross|move|get|switch|change)(?: over)? to (?:the )?(?:other|far|opposite) side(?: of the (?:street|road|trail|lane))?$/, 'cross'],
  [/^(?:go|walk|run|get) across (?:the )?(.+)$/, 'cross $1'],
  // Looking.
  [/^l$|^(?:where am i|where are we|look (?:out|outside|up|down|ahead|both ways|(?:to the )?(?:north|south|east|west|left|right)|(?:up|down|along|across) (?:the )?(?:street|road|trail|path|lane)|for .+)|search|look about|observe)$/, 'look'],
  [/^(?:x|examine|inspect|look at|check) (?:myself|self|yourself|you|my mood|my feelings)$|^(?:who am i|how am i|how am i doing|how do i feel|check mood)$/, 'examine me'],
  [/^(?:check inventory|check (?:my |your )?pockets?|look in (?:my |your )?pockets?|inv|invent|my stuff|items|what (?:am i|are you|do i|do you) (?:carrying|holding|have)(?: with me)?|what have i got|(?:show|open|list|view|look at)(?: me)?(?: my)? (?:inventory|stuff|things|items))$/, 'inventory'],
  [/^l (.+)$/, 'look $1'],
  [/^(?:look|peek|peer|search)(?: (?:in|inside|into|under|behind|on|over|through|around|closely at|again at))+ (?:the )?(.+)$/, 'examine $1'],
  [/^(?:search|check out|check|study|view|observe|watch|open) (?:the )?((?:garbage|trash) (?:can|bin)|can|shelf|(?:dogen(?:[’']s)? )?box)$/, 'examine $1'],
  [/^(?:search|check out|check|study|view|observe|watch|look) (?!at\b|around\b)(?:the )?(.+)$/, 'examine $1'],
  // Waiting.
  [/^(?:z|zzz|rest|pause|stop|stay|stand still|stand here|hold still|stay (?:here|put|still)|sit|sit down|do nothing|take a break|have a rest|hang on|hold on)$/, 'wait'],
  // The front door.
  [new RegExp(`^(?:shut|close) (?:up )?${doorWay}$`), 'close door'],
  [new RegExp(`^(?:unlock|unlatch|open)(?: up)? ${doorWay}$`), 'open door'],
  // Dogen. “Good boy” comes with a pat.
  [new RegExp(`^(?:kiss|snuggle|praise|reassure|love|nuzzle|boop) ${him}$|^(?:say |tell ${him} )?(?:what a |he[’']s a |you[’']re a )?good (?:boy|dog|dogen)(?:,? dogen)?$`), 'pet dogen'],
  [new RegExp(`^(?:tell|ask|order|command) ${him} to .+$|^dogen,? (?:sit|stay|come|heel|come here|down|stop|let[’']s go|come on|move|hurry up)$|^(?:sit|stay|come|heel|come here|come on|move|hurry up|hurry),? (?:dogen|boy)$|^(?:come|heel|come on|here boy)$`), 'call dogen'],
  [new RegExp(`^play(?: a game)?(?: of)? (?:fetch|catch)(?: with ${him})?$|^(?:bounce|kick|play with) (?:the )?ball$`), 'give dogen ball'],
  [/^use (?:the |my )?((?:rubber )?(?:squeaky )?ball)$/, 'squeak ball'],
  [/^use (?:the |my |a )?stick$/, 'wave stick'],
  [new RegExp(`^(?:use|give|offer) (?:the |a |some |my )?(?:dog )?treats?$`), 'give dogen treat'],
  [/^(?:use|clip|attach|clip on|fasten) (?:the |his |my )?leash$/, 'leash dogen'],
  [/^let go(?: of (?:him|dogen|it))?$/, 'drop leash'],
];

// The line in the words the rest of the parser knows.
function inPlainWords(game: Game, line: string): string {
  const { id, dogen: { calming, stop }, carrying } = game.getScene();
  // Walking the dog is the whole game, so say it anywhere: out of the house, or
  // “where to?” once they're out.
  if (wholeWalk.test(line)) {
    return id === 'entryway' || id === 'garage' ? 'go out' : 'go';
  }
  // Someone who's upset is calmed by waiting with him.
  if (new RegExp(`^${calm}(?: down)?(?: ${him})?(?: down)?$`).test(line)) {
    return calming ? 'wait' : 'pet dogen';
  }
  if (new RegExp(`^play(?: with ${him})?$`).test(line)) {
    return !stop && !carrying.includes('rubber squeaky ball') && carrying.some(name => name === 'stick' || name === 'short stick') ? 'give dogen stick' : 'give dogen ball';
  }
  // The plank is the way over the creek, whichever way the player is headed.
  if (id === 'plank' && /^(?:cross|go over|walk over|go across|walk across)(?: over)? (?:the )?(?:plank|creek|bridge|water|stream|ditch)$/.test(line)) {
    return 'go ahead';
  }
  // The coop has its own words for the door and what's inside.
  if (game.getScene().coop && /\b(?:door|gate|latch|coop)\b/.test(line) && !/^(?:enter|go|look|search|check|peek|peer|watch|view|study)\b/.test(line)) {
    return line;
  }
  const other = otherWords.find(([way]) => way.test(line));
  return other ? line.replace(...other) : line;
}

// Asking what there is to do: help, ?, commands, what can i do here, hint, i'm stuck.
const askingHelp = says([
  '\\?+', 'h', '(?:please )?(?:help|assist)(?: me)?(?: out)?', '(?:i )?(?:need|want) (?:some )?help', 'i[’\']?(?: a)?m (?:stuck|lost|confused)',
  '(?:(?:show|list|see|give|tell)(?: me)? )?(?:all )?(?:the |a |some )?(?:commands?|command list|verbs|help|hints?|clues?|instructions|options|controls|menu)',
  'what (?:can|do|should|could) (?:i|we) (?:do|say|type|try)(?: here| now| next)?', 'what (?:now|next)', 'what are (?:the|my) (?:commands|options)',
  '(?:how (?:do|can) (?:i|you)|how to) play(?: (?:this|the game|this game))?', 'how does (?:this|it|the game|this game) work',
]);
// An action with nothing named to do it to.
const bareAction = /^(?:take|get|grab|drop|give|open|close|eat|throw|put|hang|use|wave)$/;
// The magic word from Adventure, and its two others: xyzzy, say xyzzy, cast “xyzzy”.
const magicWord = /^(?:(?:say|speak|type|try|whisper|shout|yell|chant|utter|cast|use) )?(?:the magic words? )?["“‘']?(?:xyzzy|plugh|plover)[!.?]*["”’']?(?: (?:to|at) .+)?[!.?]*$|^(?:say )?(?:the )?magic words?$/;

// Normalize the line, then map it to one action, inspection, or view.
function respond(game: Game, line: string): Output | Output[] | undefined {
  if (magicWord.test(line)) {
    return text(dogenContent.notUnderstood.magic);
  }
  if (askingHelp.test(line)) {
    return text(helpText(game));
  }
  const withBox = boxAction(game, line);
  if (withBox) {
    return perform(game, withBox);
  }
  const toLooseDog = looseDogAction(game, line);
  if (toLooseDog) {
    return perform(game, toLooseDog);
  }
  if (pickingUpPoop.test(line)) {
    return perform(game, { type: 'pickUpPoop' });
  }
  if (returning(game, line)) {
    return perform(game, { type: 'putBack', object: 'book' });
  }
  const thrown = throwingAway.map(way => way.exec(line)).find(Boolean);
  if (thrown) {
    return perform(game, { type: 'throwAway', object: thrown[1] });
  }
  if (cleaningHand.test(line)) {
    return perform(game, { type: 'useSanitizer' });
  }
  const { fog } = game.getScene();
  if (following.test(line) || (fog && carryingOn.test(line))) {
    return perform(game, { type: 'follow' });
  }
  if (fog?.asking) {
    if (sayingYes.test(line)) {
      return perform(game, { type: 'lighten', yes: true });
    }
    if (sayingNo.test(line)) {
      return perform(game, { type: 'lighten', yes: false });
    }
  }
  // “pick up the ball”, “grab the ball” and “get the ball” are “take the ball”.
  const said = inPlainWords(game, line);
  const command = said.replace(/^(?:pick up|grab|get(?! rid )|collect|gather(?= .*\beggs?\b)|reach (?:in |through the wire )?for) /, 'take ').replace(/^pick (.+) up$/, 'take $1');
  const exit = command.replace(/^go\s+/, '');
  // “take the bags and the sanitizer” takes one and then the other.
  const list = /^take (?!all |every)(.+)$/.exec(command)?.[1].split(/,? and |, /) ?? [];
  if (list.length > 1 && !/ (?:to|for|in|into|with|but|except) /.test(command)) {
    // Calming Dogen takes the turn whatever the player asked for, so ask once.
    return (game.getScene().dogen.calming ? list.slice(0, 1) : list).flatMap(item => respond(game, `take ${item}`) ?? []);
  }

  if (command === 'look' || command === 'look around') {
    return describeRoom(game);
  }
  if (/^listen(?: .+)?$/.test(command)) {
    return perform(game, { type: 'listen' });
  }
  // Wait, wait for dogen, wait a bit.
  if (/^wait(?: .+)?$/.test(command)) {
    return perform(game, { type: 'wait' });
  }
  const read = reading.exec(command);
  const readText = read && game.readObject(read[1]);
  if (readText) {
    return text(readText);
  }
  // Examining: look at, examine, inspect, read, or x for short.
  const examine = /^(?:look at|examine|inspect|read|x)(?: (?:(?:the|a|an) )?(.+))?$/.exec(command);
  if (examine) {
    return text(examine[1] ? game.inspectObject(examine[1]) : 'What do you want to examine?');
  }
  // i is short for inventory.
  if (command === 'inventory' || command === 'i') {
    const { inventory, messyHand } = game.getScene();
    const carrying = inventory.length ? `You are carrying ${new Intl.ListFormat('en').format(inventory)}.` : 'Your inventory is empty.';
    return text(messyHand ? `${carrying} ${poopContent.messyHand}` : carrying);
  }
  const worn = wearing.exec(command);
  if (worn) {
    return perform(game, { type: 'wear', object: worn[1] ?? worn[2] });
  }
  const toSomeone = personAction(game, command);
  if (toSomeone) {
    return perform(game, toSomeone);
  }
  const atCoop = coopAction(game, command);
  if (atCoop) {
    return perform(game, atCoop);
  }
  const all = takingAll.exec(command);
  if (all) {
    const except = all[1]?.split(/,? and |, /).map(name => name.replace(/^(?:the|a|an|my|his|that|this) /, ''));
    return perform(game, { type: 'takeItem', except });
  }
  const eaten = eating.exec(command) ?? havingSome.exec(command);
  if (eaten) {
    return perform(game, { type: 'eat', object: eaten[1] });
  }
  if (/^(open|close) (?:the )?(?:front )?door$/.test(command)) {
    return perform(game, { type: 'frontDoor', open: command.startsWith('open ') });
  }
  const cross = command.match(/^cross(?: over)?(?: (?:the )?(.+))?$/);
  if (cross) {
    return perform(game, { type: 'cross', what: cross[1] });
  }
  if (leashing.test(command)) {
    return perform(game, { type: 'leashDogen' });
  }
  if (unleashing.test(command)) {
    return perform(game, { type: 'unleashDogen' });
  }
  // “take leash off the branch” takes the leash, wherever it hangs here.
  if (/^take (?:the )?leash (?:off|from|down from) /.test(command)) {
    return perform(game, { type: 'takeLeash' });
  }
  if (command.startsWith('take ')) {
    // “take three bags” takes one, and says so.
    const [, count, object] = /^take (?:(\d+|two|three|four|five|six|ten|all(?: the)?|several|a few|some|the|a|an|another|one|more) )?(.+)$/.exec(command)!;
    const several = count !== undefined && !/^(?:1|some|the|a|an|another|one|more)$/.test(count);
    // “the egg from the coop” is the egg.
    return perform(game, { type: 'takeItem', object: object.replace(/ (?:from|off|out of|off of) .+$| back$/, ''), several });
  }
  // “hang leash on library”, “put the leash back on the hook”, “hang up the
  // leash”. With nothing named, the leash goes on the hook in the entryway.
  const hang = /^(?:hang|put) (?:up )?(?:the )?leash(?: back| up)?(?: (?:on|onto|over|from) (?:the )?(.+))?$/.exec(command);
  if (hang && (hang[1] || command.startsWith('hang '))) {
    return perform(game, { type: 'hangLeash', on: hang[1] });
  }
  const toCornerDogs = cornerAction(game, command);
  if (toCornerDogs) {
    return perform(game, toCornerDogs);
  }
  if (petting.test(command)) {
    return perform(game, { type: 'pet' });
  }
  // “feed dogen” and “give dogen one of the treats” mean the dog treats.
  const offer = command.replace(toCalmHim, '');
  if (treating.test(offer)) {
    return perform(game, { type: 'give', object: 'dog treats' });
  }
  const given = giving.map(way => way.exec(offer)).find(Boolean);
  if (given) {
    return perform(game, { type: 'give', object: noun(given[1].replace(/^(?:his|dogen[’\']s) /, '')) });
  }
  const distraction = distractions.find(([, ways]) => ways.test(offer));
  if (distraction) {
    return perform(game, { type: 'distract', how: distraction[0] });
  }
  const feed = feedAction(command);
  if (feed) {
    return perform(game, feed);
  }
  if (exit === 'north' || exit === 'south' || exit === 'east' || exit === 'west') {
    return perform(game, { type: 'move', exit });
  }
  // The garage and entryway doors are exits in the two rooms they join.
  // Elsewhere “go garage” names a place, like any other place name.
  if (exit === 'garage' || exit === 'entryway') {
    return exit in game.getScene().exits || exit === command
      ? perform(game, { type: 'move', exit })
      : goTo(game, exit);
  }
  if (/^(?:go|walk|head|move)\b/.test(command)) {
    return goTo(game, command.replace(/^(?:go|walk|head|move)\s*/, ''));
  }
  if (bareWays.test(command)) {
    return goTo(game, command.replace(/^turn around$/, 'around').replace(/^exit$/, 'out'));
  }
  const dropped = /^(?:drop|put down|set down|leave|let go of|discard) (?:the |my |a |his )?(.+?)(?: here| down)?$|^put (?:the |my |a )?(.+) down$/.exec(command);
  if (dropped) {
    const object = dropped[1] ?? dropped[2];
    const { carrying } = game.getScene();
    const has = carrying.some(name => game.namesItem(object, name)) || (carrying.includes('dog toy') && game.namesToy(object));
    return text(has ? poopContent.throwAway.notThat : 'You don’t have that.');
  }
  if (bareAction.test(line)) {
    return text(dogenContent.notUnderstood.bare.replace('{verb}', line));
  }
  return line ? text(dogenContent.notUnderstood.unknown) : undefined;
}

// Reading on when the description is longer than its box: more, read more,
// scroll down, next page; and back up again. Only the interface knows what its
// box can show, so it scrolls, and asks runCommand only when nothing is hidden.
const theText = '(?: (?:the |this )?(?:text|description|desc|page|box|screen))?';
const readingOn = says([
  `(?:(?:(?:read|show|see|view|tell)(?: me)?(?: (?:some|the))? )?more|(?:(?:read|show|see|view|tell)(?: me)? )(?:the )?rest|the rest)(?: (?:of )?(?:the |this )?(?:text|description|desc|page|box))?`,
  `(?:scroll|page)${theText}(?: (?:down|on|further|more))?`,
  '(?:next|down) (?:a )?page', '(?:page ?down|pgdn|keep reading|read on|continue|continue reading)',
]);
const readingBack = says([
  `(?:scroll|page)${theText} (?:back )?up`, `(?:scroll|page)${theText} back`, '(?:previous|up|last) (?:a )?page', '(?:page ?up|pgup|less)',
]);
const readingTop = says([`(?:(?:scroll|go|page)${theText}(?: back)? (?:up )?to )?(?:the )?top(?: of (?:the )?(?:text|description|desc|page|box))?`]);
export function readScroll(line: string): 'more' | 'back' | 'top' | undefined {
  const command = line.trim().toLowerCase().replace(/\s+/g, ' ');
  return readingOn.test(command) ? 'more' : readingTop.test(command) ? 'top' : readingBack.test(command) ? 'back' : undefined;
}

// Ending the walk: quit, q, bye, start over. It can't be undone, so in the middle
// of a walk the game asks first (Mike, 2026-12-24). `leaving` holds the games
// waiting for that answer.
const quitting = /^(?:quit|q|bye|goodbye|(?:quit|end|stop|exit|leave) (?:the |this )?(?:game|walk)|stop playing|restart|restart (?:the )?(?:game|walk)|start over|start again|(?:start )?(?:a )?new (?:game|walk))$/;
export const isQuit = (line: string) => quitting.test(tidyLine(line));
const quitYes = /^(?:y|yes|yeah|yep|yup|sure|ok|okay|yes please|please|i do|definitely)$/;
const quitNo = /^(?:n|no|nope|nah|no thanks|no thank you|not yet|stay|never mind|nevermind|cancel|keep (?:playing|walking|going))$/;
const leaving = new WeakSet<Game>();
const tidyLine = (line: string) => line.trim().toLowerCase().replace(/\s+/g, ' ').replace(/(?<=\w)[.!?]+$/, '').replace(/^please (?=.)|(?<=.),? please$/g, '');

// Asking about the game itself: about, about this game, tell me about the game,
// what is this game about, who made this, credits.
const thisGame = '(?:(?:(?:this|the) )?(?:game|adventure|text adventure)|this|it|(?:the game )?(?:dogen[’\']?s )?big walk)';
const askingAbout = says([
  `(?:(?:show|read|see|view|open|display|look at)(?: me)? )?(?:the )?(?:about|credits)(?: (?:page|text|screen|section|${thisGame}))?`,
  `(?:tell me|read|learn|know)(?: (?:more|something|all))? about ${thisGame}`,
  `(?:what is|what[’\']s|whats) (?:${thisGame}(?: (?:about|all about))?|about)`,
  `who (?:made|wrote|created|built|programmed|designed) ${thisGame}`,
]);

const directionLetters: Record<string, string> = { n: 'north', s: 'south', e: 'east', w: 'west' };

// `version` says which version this is. Only the interface knows, so it passes
// that in.
export function runCommand(game: Game, line: string, version: () => string = () => 'unknown'): Turn {
  // “n” and “go n” are short for north, and so on, unless it answers a question.
  const typed = tidyLine(line);
  const quitAsked = leaving.delete(game);
  if (isQuit(line) || (quitAsked && quitYes.test(typed))) {
    if (quitAsked || game.getScene().ended) {
      return { output: [], replies: [], quit: true, over: false };
    }
    leaving.add(game);
    return { output: [text(dogenContent.quitting.ask)], replies: [dogenContent.quitting.ask], quit: false, over: false };
  }
  if (quitAsked && quitNo.test(typed)) {
    return { output: [text(dogenContent.quitting.stay)], replies: [dogenContent.quitting.stay], quit: false, over: false };
  }
  const command = typed === 'n' && game.getScene().fog?.asking ? 'no'
    : typed.replace(/^((?:go|walk|head|move) )?([nsew])$/, (_, verb = '', letter: string) => verb + directionLetters[letter]);
  if (command === 'version') {
    const reply = `Dogen’s Big Walk, version ${version()}.`;
    return { output: [text(reply)], replies: [reply], quit: false, over: Boolean(game.getScene().ended) };
  }
  const before = game.getScene();
  // Reading about the game is free, and leaves the walk just as it was.
  if (askingAbout.test(command.replace(/ ?[?!.]+$/, ''))) {
    return { output: [], replies: [], quit: false, over: Boolean(before.ended), about: aboutContent.paragraphs };
  }
  if (!before.ended && command !== 'continue' && readScroll(command)) {
    const reply = 'That’s all there is to read here.';
    return { output: [text(reply)], replies: [reply], quit: false, over: false };
  }
  const output = [respond(game, command.replace(bookTitle, 'book').replace(borrowing, 'take ').replace(openingBook, 'read ')) ?? []].flat();
  const { id, name, npcs, turns, ended, fog } = game.getScene();
  if (ended) {
    // Asking for anything after the end gets only the last line.
    const last = before.ended ? [text(dogenContent.over)] : [...output, text(dogenContent.over)];
    return { output: last, replies: last.flatMap(block => block.kind === 'text' ? [block.text] : []), quit: false, over: true, ...(before.ended ? {} : { about: aboutContent.paragraphs }) };
  }
  // Crossing to another address says so by itself, so leave out “You cross”.
  const crossed = id === before.id && name !== before.name && !fog;
  const texts = output.flatMap(block => block.kind === 'text' ? [block.text] : []).slice(crossed ? 1 : 0);
  // Someone in sight is news after every turn, and whenever crossing changes
  // which side they're on. Dropping out of sight is news too. A room's
  // description already names everyone in sight.
  const near = npcs.filter(npc => turns !== before.turns || npc.line !== before.npcs.find(({ kind }) => kind === npc.kind)?.line)
    .map(npc => npc.line);
  const gone = fog ? [] : before.npcs.filter(({ kind }) => !npcs.some(npc => npc.kind === kind)).map(npc => npc.goneLine);
  const inRoom = output.some(block => block.kind === 'room');
  output.push(...(inRoom ? gone : [...near, ...gone]).map(text));
  return { output, replies: [...texts, ...near, ...gone, name], quit: false, over: false };
}
