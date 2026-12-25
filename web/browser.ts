// The browser adapter. It keeps one game for the active walk and sends each
// typed line through the same command handling as the terminal. As in the
// terminal, the title bar, the room's description and the map stay in view at the top,
// and commands and replies scroll below.
import { ABOUT_GO_BACK, describeRoom, endingParagraphs, fitParagraphs, GAME_TITLE, readScroll, runCommand, scoresLine, takeableLine, type Turn } from './commands.ts';
import { newWalk, parseWalk, replay, type SavedWalk } from './saved-walk.ts';
import { MAP_COLUMNS, MAP_REACH, MAP_ROWS, renderMap } from './minimap.ts';

const transcript = document.querySelector<HTMLElement>('#transcript')!;
const scores = document.querySelector<HTMLElement>('#scores')!;
const room = document.querySelector<HTMLElement>('#room')!;
const map = document.querySelector<HTMLElement>('#map pre')!;
const form = document.querySelector<HTMLFormElement>('#command-form')!;
const input = document.querySelector<HTMLInputElement>('#command')!;
const restart = document.querySelector<HTMLButtonElement>('#restart')!;

// build.ts writes the version into the page.
const version = document.querySelector<HTMLMetaElement>('meta[name=version]')!.content;

document.querySelector('h1')!.textContent = GAME_TITLE;

// The walk is saved after every command, so a refresh or a closed window doesn't
// lose it. Some browsers won't store anything for a page opened from disk; then
// they ask before the page goes away instead.
const build = document.querySelector<HTMLMetaElement>('meta[name=build]')!.content;
const SAVED = 'dogens-big-walk';
let saving = true;
let walk = newWalk(build);
let { game } = replay(walk);
function save(saved: SavedWalk | undefined) {
  try {
    if (saved) {
      localStorage.setItem(SAVED, JSON.stringify(saved));
    } else {
      localStorage.removeItem(SAVED);
    }
    saving = true;
  } catch {
    saving = false;
  }
}

function load(): SavedWalk | undefined {
  try {
    return parseWalk(localStorage.getItem(SAVED));
  } catch {
    return undefined;
  }
}

addEventListener('beforeunload', event => {
  if (!saving && walk.lines.length && !form.hidden) {
    event.preventDefault();
  }
});

const history: string[] = [];
let historyIndex = 0;

function append(className: string, text: string, tag = 'p') {
  const element = document.createElement(tag);
  element.className = className;
  element.textContent = text;
  transcript.append(element);
  return element;
}

function element(tag: string, text: string) {
  const made = document.createElement(tag);
  made.textContent = text;
  return made;
}

// The mark at the foot of the description box, when some of it is hidden. It
// says how to read on, and can be clicked.
const more = document.createElement('button');
more.type = 'button';
more.id = 'more';
let shown = '';

function markMore() {
  more.textContent = atEnd() ? '▲ Enter for the top' : '▼ Enter for more';
}

function atEnd() {
  return room.scrollTop + room.clientHeight >= room.scrollHeight - 2;
}

// Scrolls the description most of a page, so there's a line or two to read on
// from. Reading on from the end goes back to the top. False when it all shows.
function read(way: 'more' | 'back' | 'top') {
  if (more.hidden) {
    return false;
  }
  const step = Math.max(30, room.clientHeight - more.offsetHeight - 40);
  room.scrollTop = way === 'top' || (way === 'more' && atEnd()) ? 0 : room.scrollTop + (way === 'more' ? step : -step);
  markMore();
  return true;
}

room.addEventListener('scroll', markMore);
more.addEventListener('click', () => {
  read('more');
  input.focus({ preventScroll: true });
});

// The title bar's scores, the description box and the map, as they are now.
function showRoom() {
  scores.replaceChildren(...scoresLine(game).split('  ').map(score => element('span', score)));
  const output = describeRoom(game);
  if (output.kind !== 'room') {
    return;
  }
  // The map comes first, because its width decides how the description wraps.
  // It's the same text as the terminal's map, with the player's @ in color.
  const rows = matchMedia('(max-width: 46rem)').matches ? 8 : MAP_ROWS;
  const [before, after = ''] = renderMap(game.getMap(MAP_REACH), MAP_COLUMNS, rows).join('\n').split('@');
  const you = element('b', '@');
  you.className = 'you';
  map.replaceChildren(before, you, after);
  const takeable = takeableLine(game);
  const was = room.scrollTop;
  // Drawn and measured until it fits, so nothing hides below the box's edge.
  const draw = (paragraphs: string[]) =>
    room.replaceChildren(element('h2', output.name), ...paragraphs.map(text => element('p', text)));
  draw(fitParagraphs([...output.paragraphs, ...(takeable ? [takeable] : [])], paragraphs => {
    draw(paragraphs);
    return room.scrollHeight <= room.clientHeight;
  }));
  // New text starts from the top; otherwise the player stays where they were.
  // The mark is only added when the text itself doesn't fit.
  const text = room.textContent!;
  more.hidden = room.scrollHeight <= room.clientHeight + 1;
  more.textContent = '▼';
  room.append(more);
  room.scrollTop = text === shown ? was : 0;
  shown = text;
  markMore();
}

function scrollToEnd() {
  transcript.lastElementChild?.scrollIntoView({ block: 'end' });
}

// What a command turned up, under the command itself. The details are in the
// description box, so the replies only say what happened and where you are.
function showTurn(line: string, turn: Turn) {
  history.push(line);
  historyIndex = history.length;
  const command = append('command', `> ${line}`);
  if (turn.over) {
    endingParagraphs(turn.replies).forEach(paragraph => append('ending', paragraph));
  } else {
    turn.replies.forEach(reply => append('reply', reply));
  }
  return command;
}

// Picks up the walk this browser saved, if there is one from this version of the
// game, and otherwise starts a new one.
function openPage() {
  const saved = load();
  if (saved && saved.build !== build) {
    startWalk();
    append('reply', 'The game has changed since your last walk, so this is a new one.');
    return;
  }
  if (!saved?.lines.length) {
    startWalk();
    return;
  }
  try {
    const { game: before, turns } = replay(saved, () => version);
    startWalk();
    [walk, game] = [saved, before];
    save(walk);
    // What they read about the game isn't part of the walk.
    turns.filter(({ turn }) => !turn.about).forEach(({ line, turn }) => showTurn(line, turn));
    showRoom();
    append('reply', 'Your walk is right where you left it.');
    scrollToEnd();
  } catch {
    startWalk();
  }
}

function startWalk() {
  walk = newWalk(build);
  ({ game } = replay(walk));
  save(undefined);
  transcript.replaceChildren();
  document.body.classList.remove('reading');
  append('reply', game.getScene().name);
  showRoom();
  form.hidden = false;
  restart.hidden = true;
  input.focus();
}

form.addEventListener('submit', event => {
  event.preventDefault();
  const line = input.value;
  input.value = '';
  // The boxes come back when the player is done reading about the game.
  if (document.body.classList.contains('reading')) {
    document.body.classList.remove('reading');
    showRoom();
    scrollToEnd();
    if (!line.trim()) {
      return;
    }
  }
  // Enter by itself reads on, and so does asking for more.
  const way = line.trim() ? readScroll(line) : 'more';
  if ((way && read(way)) || !line.trim()) {
    return;
  }
  const turn = runCommand(game, line, () => version);
  walk.lines.push(line);
  save(turn.quit || turn.over ? undefined : walk);
  const command = showTurn(line, turn);
  showRoom();
  // What the game says about itself gets the whole page: the boxes step aside.
  if (turn.about) {
    turn.about.forEach(paragraph => append('about', paragraph));
    if (!turn.over) {
      append('reply', ABOUT_GO_BACK);
    }
    document.body.classList.add('reading');
  }
  // The game says so itself when it ends.
  if (turn.quit) {
    append('reply', 'The walk is over.');
  }
  if (turn.quit || turn.over) {
    form.hidden = true;
    restart.hidden = false;
    restart.focus();
  }
  if (turn.about) {
    command.scrollIntoView({ block: 'start' });
  } else {
    scrollToEnd();
  }
});

// Page Up and Page Down scroll the description when some of it is hidden.
addEventListener('keydown', event => {
  if ((event.key === 'PageUp' || event.key === 'PageDown') && !more.hidden) {
    event.preventDefault();
    if (event.key === 'PageUp' || !atEnd()) {
      read(event.key === 'PageUp' ? 'back' : 'more');
    }
  }
});

// Up and down recall earlier commands, as in a terminal.
input.addEventListener('keydown', event => {
  if (event.key !== 'ArrowUp' && event.key !== 'ArrowDown') {
    return;
  }
  event.preventDefault();
  historyIndex = Math.max(0, Math.min(history.length, historyIndex + (event.key === 'ArrowUp' ? -1 : 1)));
  input.value = history[historyIndex] ?? '';
});

addEventListener('resize', showRoom);
restart.addEventListener('click', startWalk);
openPage();
