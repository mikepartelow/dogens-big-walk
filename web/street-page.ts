// The street picture in a browser: a screen in the manner of the adventure games
// of the 1980s. The arrow keys walk, anything typed goes on the line at the
// bottom, and what happens comes up in a window. street-walk.ts knows where
// everyone is, and street-art.ts draws them.
import { createStreetWalk, DRAWING, PICTURE, screenAt, TICKS } from './street-walk.ts';
import { drawText, LETTER, wrapText } from './pixel-font.ts';
import { box, dot, drawCast, drawFog, drawInFog, drawStreet, PALETTE, surface } from './street-art.ts';
import type { Direction } from './game.ts';
import dogenContent from './content/generated/dogen.json' with { type: 'json' };

const canvas = document.querySelector<HTMLCanvasElement>('canvas')!;
const input = document.querySelector<HTMLInputElement>('#command')!;
const spoken = document.querySelector<HTMLElement>('#spoken')!;
const version = document.querySelector<HTMLMetaElement>('meta[name=version]')!.content;

const BAR = 11; // the title bar's height
const screen = surface(PICTURE.width, BAR + PICTURE.height + 30);
canvas.width = screen.width;
canvas.height = screen.height;
const paint = canvas.getContext('2d')!;
const image = paint.createImageData(screen.width, screen.height);
// The canvas wants each pixel's red, green, blue and alpha, in that order.
const dots = new DataView(image.data.buffer);
const colors = PALETTE.map(color => parseInt(`${color.slice(1)}ff`, 16));

const street = surface(DRAWING.width, DRAWING.height);
drawStreet(street);
const picture = surface(DRAWING.width, DRAWING.height);

const newSeed = () => Math.floor(Math.random() * 2 ** 32);
let walk = createStreetWalk(newSeed(), () => version);

// The windows still to read, each a page of lines. The one on top is showing.
const LINE = 44;
const PAGE = 13;
let pages: string[][] = [];

// Opens the next window, or starts over when that was the end of the walk.
function nextWindow() {
  if (pages.length) {
    return;
  }
  const message = walk.message();
  if (message === undefined) {
    const { over, busy } = walk.get();
    if (over && !busy) {
      walk = createStreetWalk(newSeed(), () => version);
    }
    return;
  }
  const lines = wrapText(message, LINE);
  while (lines.length) {
    // Break a long one between paragraphs when there's a good place to.
    const gap = lines.length > PAGE ? lines.lastIndexOf('', PAGE) : -1;
    const page = lines.splice(0, gap > 4 ? gap : PAGE);
    if (lines[0] === '') {
      lines.shift();
    }
    pages.push(page);
  }
  spoken.textContent = message;
}

// Puts the window away.
function readOn() {
  pages.shift();
  if (!pages.length) {
    walk.dismiss();
    nextWindow();
  }
}

const write = (text: string, x: number, y: number, color: number) => drawText(text, x, y, (dx, dy) => dot(screen, dx, dy, color));

function drawWindow(lines: string[]) {
  const width = Math.max(...lines.map(line => line.length), 12) * LETTER.width + 15;
  const height = lines.length * LETTER.height + 14;
  const left = (screen.width - width) >> 1;
  const top = BAR + Math.max(4, (PICTURE.height - height) >> 1) - (lines.length < 6 ? 34 : 0);
  box(screen, left, top, width, height, 15);
  box(screen, left + 2, top + 2, width - 4, height - 4, 4);
  box(screen, left + 3, top + 3, width - 6, height - 6, 15);
  lines.forEach((line, i) => write(line, left + 8, top + 8 + i * LETTER.height, 0));
}

function draw(time: number) {
  const { player, dogen, others, place, mood, murmur, things, fog } = walk.get();
  const beat = Math.floor(time / 130);
  picture.pixels.set(street.pixels);
  drawCast(picture, { player, dogen, others, things }, beat);
  screen.pixels.fill(0);
  // Only the part the player is in. Walking off its edge turns to the next one.
  const left = screenAt(player.x) * PICTURE.width;
  if (fog.level) {
    // It's behind the two of them, until it closes over them too.
    drawFog(picture, left, fog.level, fog.drift, beat);
    drawInFog(picture, { player, dogen }, fog.byTheCan, beat);
    drawFog(picture, left, fog.cover, fog.drift, beat);
  }
  for (let y = 0; y < PICTURE.height; y++) {
    const from = y * DRAWING.width + left;
    screen.pixels.set(picture.pixels.subarray(from, from + PICTURE.width), (BAR + y) * screen.width);
  }
  box(screen, 0, 0, screen.width, BAR - 1, 15);
  // A long name for a place leaves less room for the mood, and then loses its end.
  const fits = (name: string, end: string) => (name.length + end.length + 3) * LETTER.width <= screen.width;
  const long = `Dogen’s mood: ${dogenContent.moods[mood]}`;
  const feeling = fits(place, long) ? long : long.replace('’s mood', '');
  write(fits(place, feeling) ? place : place.split(' · ')[0], 4, 1, 0);
  write(feeling, screen.width - feeling.length * LETTER.width - 3, 1, 0);
  // What's being typed, and only the end of it when it's long.
  const typed = input.value.slice(-(LINE + 5));
  const line = BAR + PICTURE.height + 2;
  write(`>${typed}`, 4, line, 15);
  if (!pages.length && Math.floor(time / 400) % 2 === 0) {
    box(screen, 4 + (typed.length + 1) * LETTER.width, line, 5, 8, 15);
  }
  wrapText(murmur, LINE + 8).forEach((text, i) => write(text, 4, line + 10 + i * LETTER.height, 7));
  if (pages.length) {
    drawWindow(pages[0]);
  }
  screen.pixels.forEach((color, i) => dots.setUint32(i * 4, colors[color]));
  paint.putImageData(image, 0, 0);
}

// The way each arrow key goes. The last one pressed counts, and one that was
// no use stops counting until it's pressed again.
const arrows: Record<string, Direction> = { ArrowUp: 'north', ArrowDown: 'south', ArrowLeft: 'west', ArrowRight: 'east' };
// A quick tap can be over before the clock ticks, so it's kept until then.
let held: string[] = [];
let tapped: string | undefined;
const letGo = () => { held = []; tapped = undefined; };

let last = 0;
let owed = 0;
function frame(time: number) {
  // A window that was in the background doesn't catch up on what it missed.
  owed = Math.min(owed + time - last, 200);
  last = time;
  for (; owed >= 1000 / TICKS; owed -= 1000 / TICKS) {
    if (!pages.length) {
      const key = held.at(-1) ?? tapped;
      tapped = undefined;
      if (!walk.tick(key ? arrows[key] : undefined)) {
        letGo();
      }
      nextWindow();
      if (pages.length) {
        letGo();
      }
    }
  }
  draw(time);
  requestAnimationFrame(frame);
}

addEventListener('keydown', event => {
  if (event.metaKey || event.ctrlKey || event.altKey) {
    return;
  }
  const { key } = event;
  if (pages.length) {
    if (['Enter', ' ', 'Escape'].includes(key) || key in arrows) {
      event.preventDefault();
      if (!event.repeat) {
        readOn();
      }
      return;
    }
    // Typing the next thing puts the window away too.
    if (key.length === 1) {
      while (pages.length) {
        readOn();
      }
    }
  }
  if (key in arrows) {
    event.preventDefault();
    if (!event.repeat) {
      held = [...held.filter(other => other !== key), key];
      tapped = key;
    }
  } else if (key === ' ' && !input.value) {
    event.preventDefault();
    if (!event.repeat && !walk.get().busy) {
      walk.wait();
    }
  }
  input.focus({ preventScroll: true });
});
addEventListener('keyup', event => {
  held = held.filter(key => key !== event.key);
});
addEventListener('blur', letGo);
addEventListener('pointerdown', event => {
  event.preventDefault();
  if (pages.length) {
    readOn();
  }
  input.focus({ preventScroll: true });
});

document.querySelector('form')!.addEventListener('submit', event => {
  event.preventDefault();
  const line = input.value.trim();
  // Everyone finishes walking before the next thing happens.
  if (line && !pages.length && !walk.get().busy) {
    input.value = '';
    walk.type(line);
    nextWindow();
  }
});

// As big as fits, in whole pixels of the display, so every one of ours is the
// same size.
function resize() {
  const ratio = devicePixelRatio || 1;
  const room = { width: innerWidth * ratio, height: (innerHeight - 40) * ratio };
  const scale = Math.max(1, Math.floor(Math.min(room.width / screen.width, room.height / screen.height)));
  canvas.style.width = `${screen.width * scale / ratio}px`;
  canvas.style.height = `${screen.height * scale / ratio}px`;
}
addEventListener('resize', resize);
resize();
input.focus();
requestAnimationFrame(frame);
