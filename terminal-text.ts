// Terminal layout only: word wrapping and the room-title style. The engine
// and the browser never see this; the browser lets CSS wrap its text.

// Lines longer than this are hard to read, even in a wide window.
export const MAX_WIDTH = 80;

// The width to wrap at, or undefined when output is not a terminal (a pipe
// or a file), so scripts and transcripts get the text exactly as written.
export function wrapWidth(stream: { isTTY?: boolean; columns?: number }): number | undefined {
  if (!stream.isTTY) {
    return undefined;
  }
  if (!stream.columns) {
    return MAX_WIDTH;
  }
  // Stay one column short of the edge: some terminals wrap a line that
  // fills the last column, which leaves a blank line after it.
  return Math.max(20, Math.min(MAX_WIDTH, stream.columns - 1));
}

// Wraps each line of text at spaces so no word is split. A line that starts
// with spaces keeps that indent on its continuation lines. A word longer
// than the width stays whole on its own line.
export function wrapText(text: string, width: number | undefined): string {
  if (width === undefined) {
    return text;
  }
  return text
    .split('\n')
    .map((line) => wrapLine(line, width))
    .join('\n');
}

function wrapLine(line: string, width: number): string {
  if (line.length <= width) {
    return line;
  }
  const indent = /^ */.exec(line)![0];
  const words = line.slice(indent.length).split(/ +/).filter(Boolean);
  const rows: string[] = [];
  let row = indent;
  for (const word of words) {
    if (row.trim() === '') {
      row = indent + word;
    } else if (row.length + 1 + word.length <= width) {
      row += ' ' + word;
    } else {
      rows.push(row);
      row = indent + word;
    }
  }
  rows.push(row);
  return rows.join('\n');
}

// The title bar in reverse video, the way old text adventures drew theirs.
// NO_COLOR turns it off, as it does the bold below.
export function reversed(bar: string, stream: { isTTY?: boolean }, env = process.env): string {
  return !stream.isTTY || env.NO_COLOR ? bar : `\x1b[7m${bar}\x1b[27m`;
}

// Room titles in bold where the terminal can show it. NO_COLOR turns it off
// (https://no-color.org).
export function title(name: string, stream: { isTTY?: boolean }, env = process.env): string {
  if (!stream.isTTY || env.NO_COLOR) {
    return name;
  }
  return `\x1b[1m${name}\x1b[22m`;
}
