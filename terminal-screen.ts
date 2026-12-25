// The terminal's full-screen layout: the title bar along the very top, the room's description in a box at
// the top left, the map in a box at the top right, and below them the
// commands typed and the short replies. This file only lays the screen out
// as lines of text; walk.ts draws it and reads the keyboard.
//
// On a narrow window the map sits above the description. When the window
// is too small for both, the map steps aside until it grows again.
import { fitParagraphs } from './commands.ts';
import { MAP_COLUMNS, MAP_ROWS } from './minimap.ts';
import { MAX_WIDTH, wrapText } from './terminal-text.ts';

export type Screen = {
  // The title bar: the game's name on the left, Dogen's scores on the right.
  bar: { title: string; scores: string };
  title: string;
  // The description box's text, one paragraph per entry. Where space is short
  // the first ones run together.
  description: string[];
  // How far the description is scrolled, in lines.
  scroll: number;
  // Draws the map at the size the layout gives it.
  map: (columns: number, rows: number) => string[];
  // Commands and replies, oldest first. The newest that fit are shown.
  log: string[];
  // Styles the room's name, such as bold. Plain by default.
  styleTitle?: (title: string) => string;
  // Styles the whole title bar, such as reversed. Plain by default.
  styleBar?: (bar: string) => string;
};

export type Layout = {
  // One line for each row of the window but the last, which is the prompt's.
  lines: string[];
  // The furthest the description can scroll, and the scroll actually used.
  maxScroll: number;
  scroll: number;
  // The description box's height inside its frame, for paging.
  page: number;
  mode: 'side' | 'stacked' | 'noMap';
};

// Below these sizes the screen changes shape: side by side needs room for
// a readable description beside the map, stacked needs room for the map
// above it. The width used is one short of the window's, so 79 lets a standard
// 80-column window go side by side, where the description has more room.
export const SIDE_BY_SIDE = { columns: 79, rows: 20 };
export const STACKED = { columns: 40, rows: 24 };
const MIN_LOG = 4; // rows kept for replies
const ROOMY_LOG = 8; // rows kept for replies before spacing out the description
const STACKED_MAP_ROWS = 8;
const TOO_SMALL = 'Make the window bigger to see the map.';

export function layout(screen: Screen, columns: number, rows: number): Layout {
  // Stay one column short of the edge: some terminals wrap a line that
  // fills the last column.
  const width = Math.max(20, columns - 1);
  const mode = width >= SIDE_BY_SIDE.columns && rows >= SIDE_BY_SIDE.rows ? 'side'
    : width >= STACKED.columns && rows >= STACKED.rows ? 'stacked' : 'noMap';
  const room = Math.max(3, rows - 2 - MIN_LOG); // rows for the boxes under the title bar
  // Space between paragraphs may only use rows the replies can spare.
  const spare = Math.max(1, rows - 2 - ROOMY_LOG - 2);

  let top: string[];
  let maxScroll: number;
  let scroll: number;
  let page: number;
  if (mode === 'side') {
    const mapBox = MAP_COLUMNS + 4;
    const descWidth = width - mapBox - 1;
    const text = paragraphs(screen.description, descWidth - 4, Math.min(room - 2, Math.max(spare, MAP_ROWS)));
    const height = Math.max(3, Math.min(room, Math.max(text.length, MAP_ROWS) + 2));
    const desc = box(screen, text, descWidth, height);
    const map = frame(screen.map(MAP_COLUMNS, height - 2), mapBox);
    top = desc.lines.map((line, i) => `${line} ${map[i]}`);
    ({ maxScroll, scroll, page } = desc);
  } else if (mode === 'stacked') {
    const map = frame(screen.map(width - 4, STACKED_MAP_ROWS), width);
    const text = paragraphs(screen.description, width - 4, spare - map.length);
    const height = Math.max(3, Math.min(room - map.length, text.length + 2));
    const desc = box(screen, text, width, height);
    top = [...map, ...desc.lines];
    ({ maxScroll, scroll, page } = desc);
  } else {
    const note = [...wrapText(TOO_SMALL, width - 4).split('\n'), ''];
    const text = [...note, ...paragraphs(screen.description, width - 4, spare - note.length)];
    const height = Math.max(3, Math.min(room, text.length + 2));
    const desc = box(screen, text, width, height);
    top = desc.lines;
    ({ maxScroll, scroll, page } = desc);
  }

  const bar = titleBar(screen.bar, width);
  top.unshift(screen.styleBar ? screen.styleBar(bar) : bar);

  // The replies fill what's left, newest at the bottom, right above the
  // prompt.
  const logRows = Math.max(0, rows - 1 - top.length - 1);
  const log = screen.log.flatMap(line => wrapText(line, width).split('\n')).slice(-logRows || Infinity);
  const lines = [...top, '', ...(logRows ? log : [])];
  while (lines.length < rows - 1) {
    lines.splice(top.length + 1, 0, '');
  }
  return { lines: lines.slice(0, Math.max(0, rows - 1)), maxScroll, scroll, page, mode };
}

// The title bar's one line. When both don't fit, the scores stay, because
// they change and the game's name doesn't, with shorter labels if they need them.
function titleBar({ title, scores }: Screen['bar'], width: number): string {
  const gap = width - 2 - title.length - scores.length;
  const fit = scores.length <= width - 2 ? scores : scores.replace('Dogen’s mood', 'Dogen').replace('Your mood', 'You');
  const text = gap >= 2 ? title + ' '.repeat(gap) + scores : fit.padStart(width - 2);
  return ` ${text} `.slice(0, width);
}

// A page to read that takes the whole window under the title bar, for text too
// long for the replies. It starts at the top. When it doesn't fit, the last row
// says how to read on.
export function readingPage(screen: Pick<Screen, 'bar' | 'styleBar' | 'styleTitle'>, text: string[], from: number, columns: number, rows: number): Omit<Layout, 'mode'> {
  const width = Math.max(20, columns - 1);
  const wrapped = text.flatMap(line => wrapText(line, Math.min(width, MAX_WIDTH)).split('\n'));
  const room = Math.max(1, rows - 3); // under the title bar and a blank row, above the prompt
  const page = wrapped.length > room ? Math.max(1, room - 1) : room;
  const maxScroll = Math.max(0, wrapped.length - page);
  const scroll = Math.max(0, Math.min(maxScroll, from));
  const lines = wrapped.slice(scroll, scroll + page);
  while (lines.length < page) {
    lines.push('');
  }
  if (scroll < maxScroll) {
    lines.push(screen.styleTitle ? screen.styleTitle('▼ Enter for more') : '▼ Enter for more');
  } else if (page < room) {
    lines.push('');
  }
  const bar = titleBar(screen.bar, width);
  return { lines: [screen.styleBar ? screen.styleBar(bar) : bar, '', ...lines].slice(0, Math.max(0, rows - 1)), maxScroll, scroll, page };
}

// Wraps each paragraph to the width, with a blank line between paragraphs, as
// many of them as fit in the rows given.
function paragraphs(texts: string[], width: number, rows: number): string[] {
  const wrapped = (some: string[]) => some.flatMap((text, i) => [...(i ? [''] : []), ...wrapText(text, width).split('\n')]);
  return wrapped(fitParagraphs(texts, some => wrapped(some).length <= rows));
}

// The description box: the room's name in the top edge, then as much of the
// text as fits from the scroll position. When there's more, the bottom edge
// says how to see it.
function box(screen: Screen, text: string[], width: number, height: number) {
  const inner = width - 4;
  const page = height - 2;
  const maxScroll = Math.max(0, text.length - page);
  const scroll = Math.max(0, Math.min(maxScroll, screen.scroll));
  const name = screen.title.slice(0, Math.max(0, width - 6));
  const styled = screen.styleTitle ? screen.styleTitle(name) : name;
  const topEdge = `┌─ ${styled} ${'─'.repeat(Math.max(0, width - name.length - 5))}┐`;
  const hint = !maxScroll ? '' : scroll < maxScroll ? '▼ Enter for more' : '▲ Enter for the top';
  const mark = hint && ` ${screen.styleTitle ? screen.styleTitle(hint) : hint} `;
  const bottomEdge = `└${'─'.repeat(Math.max(0, width - 3 - (hint && hint.length + 2 || 0)))}${mark}─┘`;
  const body = Array.from({ length: page }, (_, i) => `│ ${(text[scroll + i] ?? '').padEnd(inner)} │`);
  return { lines: [topEdge, ...body, bottomEdge], maxScroll, scroll, page };
}

// A plain frame around the map.
function frame(map: string[], width: number): string[] {
  const inner = width - 4;
  return [
    `┌${'─'.repeat(width - 2)}┐`,
    ...map.map(line => `│ ${line.padEnd(inner).slice(0, inner)} │`),
    `└${'─'.repeat(width - 2)}┘`,
  ];
}
