// The terminal adapter. In a terminal window the game takes over the whole
// screen: the title bar, the room's description and the map stay at the top, and
// commands and replies scroll below (see terminal-screen.ts). When output
// goes to a pipe or a file, it prints the walk as a plain transcript
// instead, so scripts and tests see the text exactly as written. Command
// parsing lives in commands.ts so the browser plays the same.
import { createInterface } from 'node:readline';
import { createGame } from './game.ts';
import { ABOUT_GO_BACK, describeRoom, endingParagraphs, GAME_TITLE, isQuit, readScroll, runCommand, scoresLine, takeableLine, type Output } from './commands.ts';
import { MAP_REACH, renderMap } from './minimap.ts';
import { layout, readingPage, type Screen } from './terminal-screen.ts';
import { readVersion } from './version.ts';
import { reversed, title, wrapText, wrapWidth } from './terminal-text.ts';

let game = createGame();

if (process.stdout.isTTY && process.stdin.isTTY) {
  await playOnScreen();
} else {
  await playTranscript();
}

// A plain transcript: rooms and replies, one after another.
async function playTranscript() {
  const input = createInterface({ input: process.stdin, output: process.stdout });
  function print(output: Output) {
    const width = wrapWidth(process.stdout);
    if (output.kind === 'room') {
      const body = output.lines.map((line) => wrapText(line, width)).join('\n');
      console.log(`\n${title(output.name, process.stdout)}\n${body}`);
    } else {
      console.log(wrapText(output.text, width));
    }
  }
  print(describeRoom(game));
  for await (const line of input) {
    const turn = runCommand(game, line, readVersion);
    if (turn.quit) {
      break;
    }
    turn.output.forEach(print);
    turn.about?.forEach(text => print({ kind: 'text', text: `\n${text}` }));
    if (turn.over) {
      break;
    }
  }
  input.close();
}

// The full-screen game. The whole screen is drawn again after every command
// and whenever the window changes size.
function playOnScreen(): Promise<void> {
  const { stdout } = process;
  const input = createInterface({ input: process.stdin, output: stdout, terminal: true, prompt: '> ' });
  const log: string[] = [game.getScene().name];
  let scroll = 0;
  let page = 1;
  let maxScroll = 0;
  let shown = '';
  let over = false;
  // Text that has the whole screen for now, instead of the boxes and replies.
  let reading: string[] | undefined;

  function screen(): Screen {
    const room = describeRoom(game);
    const takeable = takeableLine(game);
    return {
      bar: { title: GAME_TITLE, scores: scoresLine(game) },
      title: room.kind === 'room' ? room.name : '',
      description: [...(room.kind === 'room' ? room.paragraphs : []), ...(takeable ? [takeable] : [])],
      scroll,
      map: (columns, rows) => renderMap(game.getMap(MAP_REACH), columns, rows),
      log,
      styleTitle: name => title(name, stdout),
      styleBar: bar => reversed(bar, stdout),
    };
  }

  function draw() {
    const next = screen();
    if (reading) {
      const result = readingPage(next, reading, scroll, stdout.columns || 80, stdout.rows || 24);
      ({ scroll, page, maxScroll } = result);
      show(result.lines);
      return;
    }
    // New text starts from the top.
    const text = [next.title, ...next.description].join('\n');
    if (text !== shown) {
      shown = text;
      scroll = next.scroll = 0;
    }
    const result = layout(next, stdout.columns || 80, stdout.rows || 24);
    ({ scroll, page, maxScroll } = result);
    show(result.lines);
  }

  // Home, clear, the screen, then the prompt on the last row.
  function show(lines: string[]) {
    stdout.write(`\x1b[H\x1b[2J${lines.join('\r\n')}\x1b[${stdout.rows || 24};1H\x1b[2K`);
    input.prompt(true);
  }

  // Scrolls the description a page, keeping one line in view to read on from.
  // Reading on from the end goes back to the top.
  function read(way: 'more' | 'back' | 'top') {
    const step = Math.max(1, page - 1);
    scroll = way === 'top' || (way === 'more' && scroll >= maxScroll) ? 0 : scroll + (way === 'more' ? step : -step);
    draw();
  }

  // The game draws on the terminal's alternate screen, so quitting puts
  // back whatever was in the window before.
  stdout.write('\x1b[?1049h');
  const restore = () => stdout.write('\x1b[?1049l');

  return new Promise(resolve => {
    input.on('line', line => {
      // Enter reads to the end of a page before it does anything else.
      if (reading && !line.trim() && scroll < maxScroll) {
        read('more');
        return;
      }
      // After the end, the last screen stays up until the player answers.
      if (over && !isQuit(line)) {
        game = createGame();
        over = false;
        reading = undefined;
        scroll = 0;
        log.splice(0, log.length, game.getScene().name);
        draw();
        return;
      }
      // Then it goes back to the walk, and so does any command.
      if (reading) {
        reading = undefined;
        scroll = 0;
        if (!line.trim()) {
          draw();
          return;
        }
      }
      // Enter by itself reads on, and so does asking for more. It's not a
      // command, so it takes no time and leaves the replies alone.
      const way = line.trim() ? readScroll(line) : 'more';
      if (way && (maxScroll || !line.trim())) {
        read(way);
        return;
      }
      const turn = runCommand(game, line, readVersion);
      if (turn.quit) {
        input.close();
        return;
      }
      if (turn.output.some(output => output.kind === 'room')) {
        scroll = 0;
      }
      // The details are in the description box, so the replies only say
      // what happened and where you are.
      const said = [`> ${line.trim()}`, ...turn.replies];
      log.push('', ...said);
      over = turn.over;
      if (turn.about) {
        const last = over ? 'Press Enter for a new walk, or type quit.' : ABOUT_GO_BACK;
        const [command, ...replies] = said;
        const ending = over ? endingParagraphs(replies) : replies;
        reading = [command, ...[...ending, ...turn.about, last].flatMap(text => ['', text])];
        scroll = 0;
      }
      log.splice(0, Math.max(0, log.length - 500));
      draw();
    });
    process.stdin.on('keypress', (_, key: { name?: string } | undefined) => {
      if (key?.name === 'pageup' || key?.name === 'pagedown') {
        if (key.name === 'pageup' || scroll < maxScroll) {
          read(key.name === 'pageup' ? 'back' : 'more');
        }
      }
    });
    input.on('SIGINT', () => input.close());
    input.on('close', () => {
      restore();
      resolve();
    });
    stdout.on('resize', draw);
    draw();
  });
}
