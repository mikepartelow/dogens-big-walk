// Everything drawn in the street picture: the whole neighborhood, looking north
// from home, in the sixteen colors a computer had in 1988. The background is drawn
// once by code, and whoever is walking around comes from the little pictures
// below, one letter or digit a pixel. All of it was made for this game.
import type { Direction } from './game.ts';
import { BOX, CRACK, HOME, LOTUS, PICTURE, RIDGE, SNIFFABLE, TRAIL } from '../street-walk.ts';
import { dogenPicture, type DogenPose } from './dogen-art.ts';
import { drawText } from './pixel-font.ts';

// The EGA palette, in its usual order, so a pixel's hex digit is its color.
export const PALETTE = ['#000000', '#0000aa', '#00aa00', '#00aaaa', '#aa0000', '#aa00aa', '#aa5500', '#aaaaaa',
  '#555555', '#5555ff', '#55ff55', '#55ffff', '#ff5555', '#ff55ff', '#ffff55', '#ffffff'];
const BLACK = 0, BLUE = 1, GREEN = 2, CYAN = 3, RED = 4, BROWN = 6, GRAY = 7, DARK = 8, SKY = 9, LEAF = 10, PALE = 11, PINK = 12, YELLOW = 14, WHITE = 15;

// A drawing surface where each byte is the color of one pixel.
export type Surface = { width: number; height: number; pixels: Uint8Array };
export function surface(width: number, height: number): Surface {
  return { width, height, pixels: new Uint8Array(width * height) };
}

export function dot(on: Surface, x: number, y: number, color: number) {
  if (x >= 0 && x < on.width && y >= 0 && y < on.height) {
    on.pixels[y * on.width + x] = color;
  }
}

export function box(on: Surface, left: number, top: number, width: number, height: number, color: number) {
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      dot(on, x, y, color);
    }
  }
}

// Two colors in a fine pattern read as one in between. `much` is how much of the
// second, in sixteenths.
const pattern = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];
const mixed = (x: number, y: number, one: number, two: number, much: number) => pattern[(y & 3) * 4 + (x & 3)] < much ? two : one;
function mix(on: Surface, left: number, top: number, width: number, height: number, one: number, two: number, much = 8) {
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      dot(on, x, y, mixed(x, y, one, two, much));
    }
  }
}

// Scatter that comes out the same every time.
const speck = (x: number, y: number) => {
  const n = Math.imul(x * 374761393 + y * 668265263, 1274126177);
  return ((n ^ (n >>> 15)) >>> 0) % 100;
};

function leaves(on: Surface, x: number, y: number, wide: number, high: number, dark = GREEN, light = LEAF) {
  for (let dy = -high; dy <= high; dy++) {
    for (let dx = -wide; dx <= wide; dx++) {
      const edge = (dx / wide) ** 2 + (dy / high) ** 2 + (speck(x + dx, y + dy) - 50) / 260;
      if (edge < 1) {
        const lit = (dx / wide) * 0.5 + (dy / high) < -0.15;
        const shade = speck(x + dx * 3, y + dy * 5);
        dot(on, x + dx, y + dy, lit ? (shade < 38 ? light : dark) : (shade < 24 ? BLACK : shade < 34 ? light : dark));
      }
    }
  }
}

function tree(on: Surface, x: number, foot: number, high: number, wide: number) {
  box(on, x - 2, foot - high, 4, high, BROWN);
  box(on, x + 1, foot - high, 1, high, BLACK);
  leaves(on, x, foot - high, wide, Math.round(wide * 0.8));
}

function windowAt(on: Surface, x: number, y: number, width: number, height: number) {
  box(on, x - 1, y - 1, width + 2, height + 2, WHITE);
  box(on, x, y, width, height, BLUE);
  for (let i = 0; i < Math.min(width, height); i++) {
    dot(on, x + i, y + height - 1 - i, PALE);
  }
  box(on, x + (width >> 1), y, 1, height, WHITE);
}

function door(on: Surface, x: number, foot: number, color: number) {
  box(on, x - 1, foot - 23, 13, 23, WHITE);
  box(on, x, foot - 22, 11, 22, color);
  box(on, x + 2, foot - 19, 7, 6, BLACK);
  dot(on, x + 9, foot - 10, YELLOW);
}

// Small things in windows and on porches.
const rabbit = ['....66.', '....66.', '...6606', '.666666', 'F66666.', '.66.66.'];
const parrot = ['.44..', '4F4..', '644..', '.424.', '.229.', '..99.', '...9.'];
const bowser = ['6.....6', '66...66', '6666666', '606F606', '66FFF66', '.FF0FF.', '..FFF..'];
const chair = ['6....', '6....', '6....', '66666', '6...6', '6...6'];
const cat = (n: number) => ['8.8', '888', 'E8E', '888'].map(row => row.replaceAll('8', ['0', '7', 'F', '6', '8'][n]));

type House = { left: number; width: number; foot: number; high: number; wall: [number, number, number]; roof: [number, number, number]; siding: boolean };
function house(on: Surface, { left, width, foot, high, wall, roof, siding }: House) {
  const top = foot - high;
  mix(on, left, top, width, high, ...wall);
  if (siding) {
    for (let y = top + 3; y < foot; y += 4) {
      box(on, left, y, width, 1, wall[1]);
    }
  }
  box(on, left + width - 1, top, 1, high, DARK);
  const rise = 17;
  for (let i = 0; i < rise; i++) {
    const y = top - i;
    mix(on, left - 5 + i, y, width + 10 - i * 2, 1, ...roof);
    if (i % 4 === 1) {
      for (let x = left - 5 + i; x < left + width + 5 - i; x++) {
        if ((x + i) % 5) {
          dot(on, x, y, roof[1]);
        }
      }
    }
  }
  box(on, left - 5, top + 1, width + 10, 1, WHITE);
  box(on, left - 4, top + 2, width + 8, 1, BLACK);
}

function bush(on: Surface, x: number, foot: number, wide: number) {
  leaves(on, x, foot - Math.round(wide * 0.6), wide, Math.round(wide * 0.7));
}

// A strip of lawn, with some longer grass in it.
function lawn(on: Surface, left: number, top: number, width: number, height: number, much: number) {
  mix(on, left, top, width, height, GREEN, LEAF, much);
  for (let y = top + 1; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      if (speck(x, y) < 6) {
        dot(on, x, y, speck(y, x) < 52 ? LEAF : BLACK);
      }
    }
  }
}

function road(on: Surface, left: number, top: number, width: number, height: number) {
  box(on, left, top, width, height, GRAY);
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      if (speck(x, y) < 3) {
        dot(on, x, y, speck(y, x) < 70 ? DARK : WHITE);
      }
    }
  }
}

// A trail of packed dirt, with a ragged edge.
function trail(on: Surface, middle: number, top: number, bottom: number, wide: number) {
  for (let y = top; y < bottom; y++) {
    const left = middle - wide - speck(y, 5) % 3;
    mix(on, left, y, middle + wide + speck(y, 6) % 3 - left, 1, BROWN, YELLOW, 4);
  }
}

// The same, going along: `at` gives its middle and how far it is to the edge.
function trailAlong(on: Surface, left: number, right: number, at: (x: number) => [middle: number, half: number]) {
  for (let x = left; x < right; x++) {
    const [middle, half] = at(x);
    const top = Math.round(middle - half - speck(x, 5) % 3);
    const high = Math.round(middle + half + speck(x, 6) % 3) - top;
    mix(on, x, top, 1, high, BROWN, YELLOW, 4);
    dot(on, x, top + high, BLACK);
  }
}

// Small stones, on a trail.
function gravel(on: Surface, left: number, top: number, width: number, height: number) {
  for (let y = top; y < top + height; y++) {
    for (let x = left; x < left + width; x++) {
      if (speck(x, y) < 3 && on.pixels[y * on.width + x] === BROWN) {
        dot(on, x, y, speck(y, x) < 50 ? BLACK : GRAY);
      }
    }
  }
}

function path(on: Surface, left: number, foot: number) {
  mix(on, left, foot, 10, 89 - foot, GRAY, WHITE, 6);
}

function driveway(on: Surface, left: number, width: number) {
  mix(on, left, 136, width, on.height - 136, WHITE, GRAY, 6);
  box(on, left - 1, 137, 1, on.height, DARK);
  box(on, left + width, 137, 1, on.height, DARK);
}

function flowers(on: Surface, left: number, right: number, top: number, high: number) {
  for (let x = left; x < right; x += 6) {
    const y = top + speck(x, 4) % high;
    box(on, x, y, 1, 4, GREEN);
    box(on, x - 1, y - 1, 3, 2, [PINK, WHITE, YELLOW][speck(x, 2) % 3]);
  }
}

// Foliage too thick to walk through, with poison ivy in it.
function thicket(on: Surface, left: number, right: number, foot: number) {
  for (let x = left; x < right; x += 9) {
    leaves(on, x, foot - 15 + speck(x, 1) % 5, 12, 15, GREEN, GREEN);
  }
  for (let x = left + 4; x < right - 4; x += 11) {
    const y = foot - 21 + speck(x, 7) % 15;
    for (const [dx, dy] of [[0, -2], [-3, 1], [3, 1]]) {
      box(on, x + dx - 1, y + dy - 1, 3, 2, speck(x, dx) < 60 ? RED : PINK);
    }
  }
}

// Sky, hills and trees, and lawn below them. Each cloud is where it is and how wide.
function backdrop(on: Surface, start: number, width: number, clouds: number[][]) {
  const end = start + width;
  // The sky is paler near the hills.
  for (let y = 0; y < 48; y++) {
    mix(on, start, y, width, 1, SKY, PALE, Math.min(15, Math.round(y / 2.6)));
  }
  for (const [x, y, wide] of clouds) {
    for (let dy = -4; dy <= 3; dy++) {
      for (let dx = -wide; dx <= wide; dx++) {
        if ((dx / wide) ** 2 + (dy / 4.5) ** 2 < 1) {
          dot(on, x + dx, y + dy, dy === 3 ? GRAY : WHITE);
        }
      }
    }
  }
  // The ridge, and then trees.
  for (let x = start; x < end; x++) {
    const ridge = Math.round(25 - 8 * Math.sin((x - 240) / 71 + 0.7) - 3 * Math.sin((x - 240) / 23));
    for (let y = ridge; y < 60; y++) {
      dot(on, x, y, mixed(x, y, GREEN, CYAN, y === ridge ? 12 : 6));
    }
  }
  for (let x = start - 4; x < end + 8; x += 13) {
    leaves(on, x, 45 + speck(x, 3) % 7, 11, 9 + speck(x, 9) % 5, GREEN, GREEN);
  }
  lawn(on, start, 56, width, 33, 5);
}

// All of Figwood Drive, from the preserve in the west to the far side of the
// stop. Each stretch is 80 wide, and the page shows four of them at a time.
// There's no sidewalk here: the lawns come right down to the road.
function drawFigwood(on: Surface) {
  const width = 960;
  backdrop(on, 0, width, [[52, 12, 15], [152, 8, 20], [170, 11, 14], [292, 9, 19], [310, 12, 14], [416, 6, 13], [430, 9, 20], [536, 13, 15], [690, 8, 18], [704, 12, 13], [850, 7, 16], [905, 13, 20]]);

  // The preserve, where the street ends. The trail goes up over the creek on an
  // old plank.
  trail(on, 40, 40, 89, 7);
  for (let x = 0; x < 78; x++) {
    const top = 63 + Math.round(Math.sin(x / 9));
    box(on, x, top, 1, 9, GRAY);
    mix(on, x, top + 2, 1, 5, BLUE, PALE, 4);
  }
  box(on, 32, 61, 17, 13, BROWN);
  box(on, 32, 61, 1, 13, BLACK);
  box(on, 48, 61, 1, 13, BLACK);
  for (let y = 64; y < 74; y += 4) {
    box(on, 35 + y % 7, y, 8, 1, BLACK);
  }
  for (const [x, foot, wide] of [[5, 60, 12], [22, 54, 9], [58, 55, 9], [74, 60, 11], [7, 90, 9], [70, 88, 10]]) {
    bush(on, x, foot, wide);
  }
  // The poo bag dispenser.
  box(on, 28, 72, 1, 12, DARK);
  box(on, 26, 68, 5, 6, GREEN);
  box(on, 27, 71, 3, 1, WHITE);

  // 002, where Patti gardens.
  house(on, { left: 90, width: 58, foot: 72, high: 30, wall: [PINK, WHITE, 9], roof: [DARK, GRAY, 4], siding: true });
  door(on, 113, 72, BLUE);
  windowAt(on, 95, 49, 12, 12);
  windowAt(on, 130, 49, 12, 12);
  path(on, 114, 72);
  bush(on, 98, 75, 7);
  flowers(on, 90, 112, 78, 7);
  flowers(on, 128, 154, 74, 11);

  // 004. There's a parrot in the window.
  house(on, { left: 170, width: 60, foot: 71, high: 30, wall: [GRAY, WHITE, 5], roof: [BLUE, BLACK, 6], siding: false });
  door(on, 211, 71, BROWN);
  windowAt(on, 177, 46, 24, 14);
  stamp(on, parrot, 192, 59);
  path(on, 212, 71);
  bush(on, 178, 75, 8);
  bush(on, 197, 75, 7);

  // 006: Nora's, with the path and the sprinkler.
  house(on, { left: 248, width: 58, foot: 72, high: 30, wall: [YELLOW, WHITE, 8], roof: [RED, BLACK, 5], siding: true });
  door(on, 271, 72, GREEN);
  windowAt(on, 253, 49, 12, 12);
  windowAt(on, 288, 49, 12, 12);
  path(on, 272, 72);
  bush(on, 256, 75, 8);
  bush(on, 296, 75, 8);
  box(on, 288, 80, 1, 5, DARK);
  box(on, 286, 79, 5, 2, BLACK);

  // 008, behind its low stone wall.
  house(on, { left: 330, width: 62, foot: 70, high: 30, wall: [WHITE, GRAY, 3], roof: [DARK, BLACK, 6], siding: false });
  door(on, 355, 70, RED);
  windowAt(on, 336, 47, 13, 12);
  windowAt(on, 373, 47, 13, 12);
  bush(on, 341, 74, 7);
  bush(on, 381, 74, 7);
  mix(on, 326, 77, 70, 11, GRAY, DARK, 3);
  for (let row = 0; row < 3; row++) {
    const y = 77 + row * 4;
    box(on, 326, y, 70, 1, row ? DARK : WHITE);
    for (let x = 328 + row * 4; x < 396; x += 9 + (x % 3)) {
      box(on, x, y + 1, 1, 3, DARK);
    }
  }
  box(on, 326, 88, 70, 1, BLACK);

  // Trees across from the driveway.
  tree(on, 421, 80, 28, 15);
  tree(on, 453, 77, 24, 13);
  bush(on, 437, 82, 8);
  bush(on, 471, 82, 6);

  // 010, where Theo practices.
  house(on, { left: 490, width: 62, foot: 72, high: 30, wall: [CYAN, GRAY, 8], roof: [BROWN, BLACK, 5], siding: true });
  door(on, 532, 72, WHITE);
  windowAt(on, 497, 48, 22, 13);
  path(on, 533, 72);
  bush(on, 502, 76, 9);
  bush(on, 519, 76, 7);

  // 012. Every one of the eight cats is watching the street.
  house(on, { left: 568, width: 64, foot: 71, high: 30, wall: [BROWN, RED, 6], roof: [DARK, BLACK, 4], siding: false });
  door(on, 595, 71, CYAN);
  for (const left of [572, 610]) {
    windowAt(on, left, 46, 18, 14);
    box(on, left, 46, 18, 14, BLUE);
    box(on, left, 53, 18, 1, WHITE);
    [0, 1, 2, 3].forEach(i => stamp(on, cat((i + left) % 5), left + 5 + (i % 2) * 9, i < 2 ? 53 : 60));
  }
  path(on, 596, 71);
  bush(on, 574, 75, 6);
  bush(on, 624, 75, 7);

  // 014, very neat. One branch sticks out of the hedge, at dog height.
  house(on, { left: 650, width: 60, foot: 70, high: 30, wall: [WHITE, YELLOW, 3], roof: [GREEN, BLACK, 7], siding: true });
  door(on, 675, 70, BLACK);
  windowAt(on, 655, 47, 13, 12);
  windowAt(on, 692, 47, 13, 12);
  path(on, 676, 70);
  for (const [left, wide] of [[646, 27], [689, 25]]) {
    mix(on, left, 76, wide, 11, GREEN, LEAF, 3);
    box(on, left, 76, wide, 1, LEAF);
    box(on, left, 87, wide, 1, BLACK);
    box(on, left + wide - 1, 77, 1, 10, BLACK);
  }
  line(on, 714, 83, 722, 80, 0, BROWN);
  box(on, 719, 78, 2, 2, LEAF);
  box(on, 722, 80, 3, 2, LEAF);

  // 016: Bowser is in the window, and there's a chair on the porch.
  house(on, { left: 732, width: 64, foot: 71, high: 30, wall: [SKY, WHITE, 10], roof: [RED, DARK, 6], siding: true });
  door(on, 760, 71, RED);
  windowAt(on, 737, 46, 18, 14);
  stamp(on, bowser, 746, 60);
  box(on, 776, 50, 1, 21, WHITE);
  box(on, 795, 50, 1, 21, WHITE);
  mix(on, 756, 71, 41, 3, GRAY, WHITE, 8);
  box(on, 756, 74, 41, 1, BLACK);
  stamp(on, chair, 786, 72);
  mix(on, 761, 75, 10, 14, GRAY, WHITE, 6);
  bush(on, 740, 75, 7);
  tree(on, 813, 80, 26, 12);
  tree(on, 947, 79, 27, 13);

  // The road, and the lawns on Dogen's side.
  road(on, 0, 89, width, 48);
  box(on, 0, 89, width, 1, DARK);
  for (let x = 66; x < 826; x += 20) {
    box(on, x, 112, 11, 2, YELLOW);
    box(on, x, 114, 11, 1, DARK);
  }
  box(on, 0, 136, width, 1, DARK);
  lawn(on, 0, 137, width, on.height - 137, 6);

  // The street gives out at the preserve, and the trail carries on south.
  trail(on, 40, 89, on.height, 13);
  for (let y = 92; y < 168; y += 13) {
    leaves(on, 4, y, 13, 11, GREEN, GREEN);
  }
  thicket(on, 0, 22, 170);
  thicket(on, 66, 330, 168);
  for (const y of [94, 107, 120, 133]) {
    box(on, 57, y - 6, 3, 7, BROWN);
    box(on, 57, y - 6, 3, 1, YELLOW);
    box(on, 57, y + 1, 3, 1, BLACK);
  }

  // The walkway home, laid in slabs.
  mix(on, 351, 136, 19, on.height - 136, WHITE, GRAY, 4);
  box(on, 350, 137, 1, on.height, DARK);
  box(on, 370, 137, 1, on.height, DARK);
  for (let y = 145; y < on.height; y += 10) {
    box(on, 351, y, 19, 1, DARK);
  }

  // The driveway: the Camry has one half, and the other is empty.
  driveway(on, 402, 76);
  box(on, 441, 138, 1, on.height, DARK);
  mix(on, 448, 146, 12, 4, GRAY, DARK, 5);

  // 003's front garden.
  bush(on, 494, 168, 11);
  bush(on, 552, 169, 12);
  flowers(on, 485, 560, 158, 8);

  // Bill's driveway at 005, and Ellis's at 007.
  driveway(on, 574, 52);
  bush(on, 566, 169, 8);
  bush(on, 638, 168, 11);
  driveway(on, 664, 34);
  tree(on, 714, 172, 22, 13);

  // Lotus Lane crosses at the stop. It goes down to the wooden bridge, and past
  // the long fence at 009.
  road(on, 832, 62, 96, on.height - 62);
  box(on, 831, 62, 1, 27, DARK);
  box(on, 928, 62, 1, 27, DARK);
  box(on, 831, 137, 1, on.height, DARK);
  box(on, 928, 137, 1, on.height, DARK);
  for (const [top, bottom] of [[64, 84], [142, 168]]) {
    for (let y = top; y < bottom; y += 9) {
      box(on, 879, y, 2, 5, YELLOW);
    }
  }
  box(on, 834, 87, 44, 2, WHITE);
  box(on, 882, 138, 44, 2, WHITE);
  box(on, 827, 115, 3, 20, WHITE);
  box(on, 930, 91, 3, 20, WHITE);
  // The bridge, with the creek under it and the street going on up the hill.
  for (let x = 796; x < width; x++) {
    mix(on, x, 53 + Math.round(Math.sin(x / 9)), 1, 6, BLUE, PALE, 4);
  }
  for (let y = 30; y < 47; y++) {
    const narrower = Math.round((47 - y) * 0.8);
    box(on, 836 + narrower, y, 88 - narrower * 2, 1, GRAY);
    if (y % 8 < 4) {
      box(on, 879, y, 2, 1, YELLOW);
    }
  }
  for (let y = 46; y < 63; y++) {
    box(on, 832, y, 96, 1, y % 4 === 1 ? DARK : BROWN);
  }
  // The board that squeaks, on the left, doesn't lie flat.
  box(on, 840, 53, 34, 4, YELLOW);
  box(on, 840, 57, 34, 1, BLACK);
  box(on, 840, 54, 34, 2, BROWN);
  for (const x of [829, 928]) {
    box(on, x, 41, 3, 22, YELLOW);
    for (let y = 41; y < 63; y += 7) {
      box(on, x - 1, y, 5, 3, BROWN);
      box(on, x - 1, y + 3, 5, 1, BLACK);
    }
  }
  for (let x = 726; x < 826; x += 6) {
    box(on, x, 143, 5, on.height - 143, BROWN);
    box(on, x + 1, 142, 3, 1, BROWN);
    box(on, x + 5, 144, 1, on.height - 144, BLACK);
    dot(on, x + 2, 147, BLACK);
  }
  box(on, 726, 151, 99, 1, BLACK);
  bush(on, 946, 168, 12);
}

// Lotus Lane going up the middle of a screen, from `top` to `bottom`.
function laneUp(on: Surface, left: number, top: number, bottom: number) {
  road(on, left + 112, top, 96, bottom - top);
  box(on, left + 111, top, 1, bottom - top, DARK);
  box(on, left + 208, top, 1, bottom - top, DARK);
  for (let y = top + 4; y < bottom; y += 13) {
    box(on, left + 159, y, 2, 7, YELLOW);
  }
}

// Where it goes on up the hill, narrower the farther it gets.
function laneAway(on: Surface, left: number, top: number, bottom: number) {
  for (let y = top; y < bottom; y++) {
    const narrower = Math.round((bottom - y) * 1.6);
    box(on, left + 112 + narrower, y, 96 - narrower * 2, 1, GRAY);
    if (y % 6 < 3) {
      box(on, left + 159, y, 2, 1, YELLOW);
    }
  }
}

// From a front door across to the lane.
function sidePath(on: Surface, from: number, to: number, foot: number) {
  mix(on, Math.min(from, to), foot + 1, Math.abs(to - from), 5, GRAY, WHITE, 6);
}

// Solid boards, taller than a person.
function fence(on: Surface, left: number, right: number, top: number, bottom: number) {
  for (let x = left; x < right; x += 6) {
    box(on, x, top + 1, 5, bottom - top - 1, BROWN);
    box(on, x + 1, top, 3, 1, BROWN);
    box(on, x + 5, top + 2, 1, bottom - top - 2, BLACK);
    dot(on, x + 2, top + 5, BLACK);
  }
  box(on, left, top + 9, right - left - 1, 1, BLACK);
}

// 003 to 006, up the hill from the bridge.
function drawHill(on: Surface, left: number) {
  backdrop(on, left, 320, [[left + 60, 10, 17], [left + 76, 13, 13], [left + 262, 8, 19]]);
  lawn(on, left, 88, 320, 80, 5);
  laneAway(on, left, 34, 58);
  laneUp(on, left, 58, 168);

  // 005, where Sana makes mugs, and has set some out by the road.
  house(on, { left: left + 22, width: 62, foot: 97, high: 28, wall: [WHITE, SKY, 5], roof: [BROWN, RED, 6], siding: true });
  door(on, left + 62, 97, SKY);
  windowAt(on, left + 29, 75, 22, 12);
  sidePath(on, left + 62, left + 111, 97);
  bush(on, left + 34, 101, 7);
  box(on, left + 88, 84, 19, 2, BROWN);
  box(on, left + 89, 86, 2, 9, BROWN);
  box(on, left + 104, 86, 2, 9, BROWN);
  [WHITE, CYAN, PINK, YELLOW].forEach((color, i) => {
    box(on, left + 89 + i * 5, 80, 3, 4, color);
    dot(on, left + 92 + i * 5, 81, color);
  });

  // 006, with the rabbits' run in front.
  house(on, { left: left + 238, width: 62, foot: 93, high: 28, wall: [LEAF, WHITE, 11], roof: [DARK, BLACK, 5], siding: true });
  door(on, left + 247, 93, BROWN);
  windowAt(on, left + 270, 71, 22, 12);
  sidePath(on, left + 209, left + 256, 93);
  box(on, left + 262, 92, 42, 14, LEAF);
  stamp(on, rabbit, left + 275, 104);
  stamp(on, rabbit, left + 291, 105, true);
  for (let x = left + 262; x <= left + 304; x += 3) {
    box(on, x, 92, 1, 14, GRAY);
  }
  box(on, left + 262, 91, 43, 1, BROWN);
  box(on, left + 262, 106, 43, 1, BROWN);

  // 003, and the creekside fence with its gauge.
  house(on, { left: left + 20, width: 62, foot: 150, high: 29, wall: [YELLOW, BROWN, 3], roof: [BLUE, DARK, 6], siding: false });
  door(on, left + 60, 150, RED);
  windowAt(on, left + 27, 127, 13, 12);
  windowAt(on, left + 43, 127, 11, 12);
  sidePath(on, left + 60, left + 111, 150);
  bush(on, left + 32, 153, 7);
  for (let x = left; x < left + 104; x += 8) {
    box(on, x, 158, 2, 10, WHITE);
  }
  box(on, left, 160, 104, 2, WHITE);
  box(on, left, 165, 104, 2, WHITE);
  box(on, left + 84, 151, 6, 17, YELLOW);
  for (let y = 153; y < 168; y += 3) {
    box(on, left + 84, y, y % 2 ? 4 : 2, 1, BLACK);
  }

  // 004. A chain takes the rain down from the roof to a bowl.
  house(on, { left: left + 236, width: 62, foot: 150, high: 29, wall: [PINK, GRAY, 9], roof: [GREEN, BLACK, 6], siding: true });
  door(on, left + 246, 150, WHITE);
  windowAt(on, left + 272, 127, 18, 12);
  sidePath(on, left + 209, left + 256, 150);
  for (let y = 124; y < 152; y += 3) {
    box(on, left + 303, y, 1, 2, YELLOW);
  }
  box(on, left + 298, 152, 11, 2, CYAN);
  box(on, left + 299, 154, 9, 2, BLUE);
  bush(on, left + 280, 154, 8);
}

// 007 and 008, and the cul-de-sac at the top.
function drawHilltop(on: Surface, left: number) {
  backdrop(on, left, 320, [[left + 100, 9, 20], [left + 214, 12, 15], [left + 230, 8, 12]]);
  lawn(on, left, 88, 320, 80, 5);
  // The trail comes in along the ridge, over some wooden steps. No two of them
  // are the same height.
  for (const x of [6, 20, 36, 52, 68]) {
    bush(on, left + x, 72, 10);
  }
  trailAlong(on, left, left + 84, () => [84, 14]);
  for (const [i, high] of [3, 7, 2, 5, 1].entries()) {
    const x = left + 18 + i * 11;
    box(on, x, 71 - high, 9, 28, BROWN);
    box(on, x, 71 - high, 9, 1, YELLOW);
    box(on, x + 2, 77 - high + i, 5, 1, BLACK);
    box(on, x + 9, 72 - high, 1, 27, BLACK);
    box(on, x, 98 - high, 9, high + 1, BLACK);
  }
  tree(on, left + 284, 84, 30, 15);
  tree(on, left + 306, 90, 26, 12);
  laneUp(on, left, 100, 168);
  for (let y = 56; y <= 114; y++) {
    const wide = Math.round(94 * Math.sqrt(Math.max(0, 1 - ((y - 85) / 29) ** 2)));
    if (wide) {
      road(on, left + 160 - wide, y, wide * 2, 1);
      if (y < 103) {
        dot(on, left + 160 - wide, y, DARK);
        dot(on, left + 159 + wide, y, DARK);
      }
    }
  }
  // The hoop, at the far curb.
  box(on, left + 160, 30, 2, 28, DARK);
  box(on, left + 149, 24, 24, 15, WHITE);
  box(on, left + 150, 25, 22, 13, GRAY);
  box(on, left + 149, 24, 24, 1, BLACK);
  box(on, left + 157, 30, 8, 6, WHITE);
  box(on, left + 156, 39, 10, 1, RED);
  for (let y = 40; y < 46; y++) {
    for (let x = 157; x < 165; x += 2) {
      dot(on, left + x + y % 2, y, WHITE);
    }
  }

  // 007. The bench on Howard's porch faces downhill.
  house(on, { left: left + 18, width: 66, foot: 152, high: 29, wall: [GRAY, WHITE, 9], roof: [RED, BLACK, 7], siding: true });
  door(on, left + 66, 152, GREEN);
  windowAt(on, left + 25, 129, 24, 11);
  mix(on, left + 14, 152, 74, 3, BROWN, YELLOW, 5);
  box(on, left + 14, 155, 74, 1, BLACK);
  box(on, left + 26, 143, 24, 1, BROWN);
  box(on, left + 26, 146, 24, 2, BROWN);
  box(on, left + 27, 143, 1, 9, BROWN);
  box(on, left + 48, 143, 1, 9, BROWN);
  sidePath(on, left + 66, left + 111, 155);

  // 008. Avery keeps a boot brush by the gate.
  house(on, { left: left + 240, width: 62, foot: 150, high: 29, wall: [CYAN, WHITE, 6], roof: [DARK, GRAY, 4], siding: false });
  door(on, left + 250, 150, YELLOW);
  windowAt(on, left + 275, 127, 18, 12);
  sidePath(on, left + 209, left + 262, 150);
  bush(on, left + 284, 154, 8);
  for (let x = left + 214; x < left + 318; x += 5) {
    if (x < left + 219 || x > left + 232) {
      box(on, x, 157, 2, 9, WHITE);
      box(on, x, 159, 5, 1, WHITE);
      box(on, x, 163, 5, 1, WHITE);
    }
  }
  box(on, left + 221, 163, 9, 2, BROWN);
  for (let x = left + 221; x < left + 230; x += 2) {
    box(on, x, 161, 1, 2, YELLOW);
  }
}

// Down from the stop, along the yard at 009. Nobody can see into it.
function drawYard(on: Surface, left: number) {
  backdrop(on, left, 320, [[left + 40, 9, 16], [left + 190, 11, 20], [left + 206, 8, 13]]);
  lawn(on, left, 88, 320, 80, 5);
  laneAway(on, left, 40, 58);
  laneUp(on, left, 58, 168);
  // The trees in the yard, and the fence around it.
  for (let y = 58; y < 134; y += 11) {
    for (let x = 4; x < 90; x += 17) {
      leaves(on, left + x + speck(x, y) % 6, y, 13, 11, GREEN, LEAF);
    }
  }
  for (let y = 48; y < 146; y += 7) {
    box(on, left + 96, y, 7, 6, BROWN);
    box(on, left + 96, y, 7, 1, YELLOW);
    box(on, left + 96, y + 6, 7, 1, BLACK);
    box(on, left + 103, y, 1, 7, BLACK);
  }
  fence(on, left, left + 104, 122, 154);

  // 002, and Ruth's porch swing.
  house(on, { left: left + 230, width: 70, foot: 104, high: 31, wall: [WHITE, PINK, 5], roof: [BLUE, BLACK, 5], siding: true });
  door(on, left + 240, 104, GREEN);
  windowAt(on, left + 264, 79, 26, 11);
  mix(on, left + 226, 104, 78, 3, GRAY, WHITE, 8);
  box(on, left + 226, 107, 78, 1, BLACK);
  for (const x of [262, 292]) {
    box(on, left + x, 76, 1, 20, DARK);
  }
  box(on, left + 262, 91, 31, 1, BROWN);
  box(on, left + 262, 96, 31, 2, BROWN);
  sidePath(on, left + 209, left + 250, 107);
  bush(on, left + 312, 110, 8);
  tree(on, left + 254, 158, 30, 16);
  tree(on, left + 296, 164, 26, 14);
  flowers(on, left + 220, left + 246, 122, 10);
}

// Where Lotus Lane ends, outside 001. The coop and the chickens are drawn with
// everyone else.
function drawCoopYard(on: Surface, left: number) {
  backdrop(on, left, 320, [[left + 80, 11, 19], [left + 250, 8, 16], [left + 264, 12, 12]]);
  lawn(on, left, 88, 320, 80, 5);
  laneAway(on, left, 40, 58);
  laneUp(on, left, 58, 112);
  for (let y = 112; y < 122; y++) {
    const wide = Math.round(48 * Math.sqrt(1 - ((y - 112) / 10) ** 2));
    road(on, left + 160 - wide, y, wide * 2, 1);
  }
  house(on, { left: left + 10, width: 92, foot: 100, high: 34, wall: [WHITE, YELLOW, 7], roof: [RED, BROWN, 6], siding: true });
  door(on, left + 50, 100, BLUE);
  windowAt(on, left + 17, 74, 22, 14);
  windowAt(on, left + 72, 74, 22, 14);
  sidePath(on, left + 50, left + 111, 100);
  // Somebody's flower bed, with the chickens' work in it.
  mix(on, left + 34, 130, 66, 13, BROWN, BLACK, 5);
  flowers(on, left + 38, left + 98, 130, 8);
  tree(on, left + 308, 96, 32, 14);
  bush(on, left + 12, 106, 8);
  for (let x = 206; x < 312; x += 3) {
    const y = 104 + speck(x, 8) % 12;
    box(on, left + x, y, 3, 1, YELLOW);
  }
}

// The trail up from the plank, through the trees. The creek is down to the right.
function drawTrailUp(on: Surface, left: number) {
  backdrop(on, left, 320, [[left + 70, 10, 16], [left + 240, 8, 20], [left + 256, 12, 13]]);
  lawn(on, left, 60, 320, 108, 4);
  for (let y = 64; y < on.height; y++) {
    // The creek, coming down beside it.
    const x = left + 262 + Math.round(Math.sin(y / 13) * 8 - (y - 64) / 5);
    const wide = 8 + Math.round((y - 64) / 9);
    box(on, x - 2, y, wide + 4, 1, y % 5 ? GRAY : DARK);
    mix(on, x, y, wide, 1, BLUE, PALE, 4);
  }
  const middle = (y: number) => left + 160 + Math.round(Math.sin(y / 15) * 4);
  // It goes out of sight between the trees at the top.
  for (let y = 36; y < on.height; y++) {
    const half = y < 58 ? 8 + (y - 36) * 0.75 : 25;
    const start = Math.round(middle(y) - half - speck(y, 5) % 3);
    const wide = Math.round(middle(y) + half + speck(y, 6) % 3) - start;
    mix(on, start, y, wide, 1, BROWN, YELLOW, 4);
    dot(on, start + wide, y, BLACK);
  }
  gravel(on, left + 125, 40, 70, 128);
  for (const [x, foot, high, wide] of [[24, 84, 34, 17], [66, 78, 30, 15], [106, 74, 30, 14], [212, 72, 28, 13], [292, 86, 34, 17],
    [44, 116, 38, 19], [98, 110, 34, 16], [308, 126, 36, 17], [16, 152, 40, 19], [78, 156, 42, 20]]) {
    tree(on, left + x, foot, high, wide);
  }
  for (const [x, foot, wide] of [[118, 92, 9], [120, 128, 10], [122, 164, 11], [204, 96, 8], [206, 134, 9], [206, 166, 10], [50, 164, 12]]) {
    bush(on, left + x, foot, wide);
  }
}

// The ridge, two screens of it: the bend, where the trail comes up from below, the
// fallen log, the clearing, the overlook, and the near end of the steps. It's wide
// at both ends, and single track between.
function drawRidge(on: Surface, left: number) {
  const width = 640;
  const bend = left + 56;
  backdrop(on, left, width, [[left + 90, 9, 18], [left + 230, 12, 14], [left + 372, 8, 21], [left + 392, 12, 14], [left + 540, 10, 17]]);
  lawn(on, left, 60, width, 108, 4);
  // The foliage behind, which thins out at the clearing.
  for (let x = left - 4; x < left + width + 8; x += 12) {
    const thin = x > left + 326 && x < left + 420;
    if (!thin) {
      leaves(on, x, 78 + speck(x, 1) % 7, 13, 15, GREEN, GREEN);
      leaves(on, x + 6, 90 + speck(x, 2) % 4, 10, 8);
    }
  }
  for (const x of [20, 84, 128, 176, 226, 268, 306, 436, 478, 530, 588, 628]) {
    tree(on, left + x, 88 + speck(x, 4) % 5, 36 + speck(x, 6) % 8, 15);
  }
  // Down past the trail is the creek, and past that the far side of the roofs on
  // Dogen's side of Figwood Drive.
  for (let x = left + 84; x < left + width; x++) {
    // It turns down the hill at the bend, the same as the trail.
    const top = 146 + Math.round(Math.sin(x / 19) * 2 + Math.max(0, left + 124 - x) ** 2 / 60);
    box(on, x, top - 1, 1, 9, GRAY);
    mix(on, x, top, 1, 6, BLUE, PALE, 4);
  }
  for (const [x, wide, one, two] of [[196, 30, BLUE, BLACK], [276, 34, RED, BLACK], [348, 40, BROWN, RED], [452, 34, DARK, BLACK], [508, 32, GREEN, BLACK], [574, 34, RED, DARK]]) {
    for (let i = 0; i < 9; i++) {
      mix(on, left + x + i, 167 - i, wide - i * 2, 1, one, two, 5);
    }
  }
  // Home, with the white Camry beside it.
  box(on, left + 394, 161, 15, 7, WHITE);
  box(on, left + 396, 158, 11, 4, WHITE);
  box(on, left + 397, 159, 9, 2, BLUE);
  box(on, left + 394, 165, 15, 1, GRAY);

  // The trail.
  for (let y = RIDGE; y < on.height; y++) {
    const start = bend - 22 - speck(y, 5) % 3;
    mix(on, start, y, bend + 22 + speck(y, 6) % 3 - start, 1, BROWN, YELLOW, 4);
  }
  const from = left + 150;
  const to = left + 560;
  trailAlong(on, bend - 22, left + width, x => {
    const wide = Math.max(0, 1 - (x - from + 24) / 24, 1 - (to + 24 - x) / 24);
    return [RIDGE + 1, 9 + 11 * Math.min(1, wide)];
  });
  mix(on, bend - 20, RIDGE + 14, 40, 12, BROWN, YELLOW, 4);
  gravel(on, bend - 24, RIDGE - 22, width, 77);
  // Foliage around the outside of the bend.
  for (const [x, foot, wide] of [[6, 112, 13], [22, 98, 11], [12, 138, 14], [18, 166, 14]]) {
    bush(on, left + x, foot, wide);
  }
  // And along the edge, but for the clearing and a gap at the overlook.
  for (const [x, wide] of [[94, 8], [122, 10], [146, 8], [172, 9], [290, 9], [312, 8], [434, 8], [452, 10], [528, 10], [550, 8], [582, 9], [612, 10]]) {
    bush(on, left + x, 143 + speck(x, 3) % 4, wide);
  }
  // The bottom step, where the ridge comes to an end. The others are around the corner.
  box(on, left + 630, 90, 10, 36, BROWN);
  box(on, left + 630, 90, 10, 1, YELLOW);
  box(on, left + 630, 126, 10, 3, BLACK);

  // The log, worn smooth on top.
  const log = left + 206;
  box(on, log, 126, 56, 10, BROWN);
  mix(on, log, 126, 56, 3, BROWN, YELLOW, 9);
  box(on, log + 2, 136, 54, 1, BLACK);
  for (const [x, y, wide] of [[8, 131, 12], [26, 133, 9], [40, 130, 11]]) {
    box(on, log + x, y, wide, 1, BLACK);
  }
  leaves(on, log + 57, 131, 4, 6, YELLOW, YELLOW);
  box(on, log + 56, 129, 3, 4, BROWN);
}

// Floorboards, running away from us toward the middle of the back wall.
function boards(on: Surface, left: number, top: number, width: number, one: number, two: number, much = 4) {
  const middle = left + width / 2;
  for (let y = top; y < on.height; y++) {
    const spread = 1 + (y - top) / 90;
    for (let x = left; x < left + width; x++) {
      const across = (x - middle) / spread + 400;
      dot(on, x, y, across % 16 < 1 / spread ? BLACK : mixed(x, y, one, two, much + Math.floor(across / 16) % 3 * 2));
    }
  }
}

// What's outside, through a doorway: the street, and the houses across it.
function outdoors(on: Surface, left: number, top: number, width: number, foot: number) {
  for (let y = top; y < foot; y++) {
    const up = foot - y;
    const [one, two, much] = up > 44 ? [SKY, PALE, 8] : up > 34 ? [GREEN, CYAN, 6] : up > 24 ? [GREEN, LEAF, 4] : up > 14 ? [GRAY, DARK, 1] : [GREEN, LEAF, 6];
    mix(on, left, y, width, 1, one, two, much);
  }
}

// A side wall, from the back corner out to the edge of the screen.
function sideWall(on: Surface, corner: number, edge: number, floor: number, one: number, two: number, much: number) {
  const out = Math.sign(edge - corner);
  for (let x = corner; x !== edge; x += out) {
    const foot = Math.min(on.height, floor + Math.round(Math.abs(x - corner) * 2.1));
    mix(on, x, 0, 1, foot, one, two, much);
    box(on, x, foot - 4, 1, 4, WHITE);
    dot(on, x, foot, BLACK);
  }
  box(on, corner, 0, 1, floor, DARK);
}

// The entryway, looking out: the front door, with the hook to one side of it and
// the shelf to the other. The stairs go up on the left, and the garage is
// through the door on the right.
function drawEntryway(on: Surface, left: number) {
  const floor = 98;
  mix(on, left, 0, 320, floor, YELLOW, WHITE, 11);
  for (let x = left + 4; x < left + 320; x += 16) {
    for (let y = 6; y < floor - 8; y += 14) {
      box(on, x + (y % 28 < 14 ? 0 : 8), y, 2, 2, CYAN);
    }
  }
  box(on, left, floor - 6, 320, 6, WHITE);
  box(on, left, floor - 7, 320, 1, GRAY);
  box(on, left, floor, 320, 1, BLACK);
  boards(on, left, floor + 1, 320, BROWN, YELLOW);

  // The stairs, and their rail.
  for (let i = 0; i < 7; i++) {
    const x = left + 58 - i * 10;
    const top = floor + 14 - i * 15;
    box(on, left, top, x - left, 15, WHITE);
    mix(on, left, top, x - left, 4, RED, BROWN, 6);
    box(on, left, top + 4, x - left, 1, BLACK);
    box(on, x - 1, top, 1, 15, DARK);
  }
  for (let i = 0; i < 6; i++) {
    const x = left + 54 - i * 10;
    box(on, x, floor - 20 - i * 15, 2, 34, BROWN);
  }
  line(on, left + 56, floor - 21, left, floor - 105, 0, BROWN);
  line(on, left + 56, floor - 20, left, floor - 104, 0, BROWN);
  line(on, left + 56, floor - 19, left, floor - 103, 0, BLACK);
  box(on, left + 54, floor - 24, 5, 40, BROWN);
  box(on, left + 58, floor - 24, 1, 40, BLACK);

  // The hook, the shelf and the frame of the front door. The door itself moves.
  box(on, left + 126, 57, 7, 9, BROWN);
  box(on, left + 129, 60, 1, 5, YELLOW);
  dot(on, left + 130, 65, YELLOW);
  box(on, left + 142, 38, 36, floor - 38, WHITE);
  box(on, left + 141, 38, 1, floor - 38, DARK);
  box(on, left + 178, 38, 1, floor - 38, DARK);
  box(on, left + 188, 68, 58, 3, BROWN);
  box(on, left + 188, 71, 58, 1, BLACK);
  for (const x of [193, 238]) {
    box(on, left + x, 72, 2, 5, BROWN);
  }
  // The roll of poo bags never runs out.
  box(on, left + 193, 58, 9, 10, GREEN);
  box(on, left + 193, 58, 9, 1, LEAF);
  box(on, left + 196, 61, 3, 4, BLACK);
  box(on, left + 201, 65, 3, 7, GREEN);

  // The door to the garage, in the side wall.
  sideWall(on, left + 288, left + 320, floor, YELLOW, WHITE, 6);
  for (let x = left + 294; x < left + 316; x++) {
    const top = 36 - Math.round((x - left - 294) * 0.6);
    const foot = floor + Math.round((x - left - 288) * 2.1);
    box(on, x, top, 1, foot - top, x < left + 296 || x > left + 313 ? WHITE : DARK);
    if (x >= left + 296 && x <= left + 313) {
      mix(on, x, top + 3, 1, foot - top - 3, BLACK, DARK, 5);
    }
  }

  // A rug.
  for (let y = 134; y < 154; y++) {
    const wide = 44 + Math.round((y - 134) * 0.6);
    mix(on, left + 160 - wide, y, wide * 2, 1, BLUE, y % 6 < 2 ? RED : BLUE, 8);
    box(on, left + 160 - wide, y, 3, 1, YELLOW);
    box(on, left + 157 + wide, y, 3, 1, YELLOW);
  }
}

// The garage, looking out through the open bay to the driveway. There's nothing
// in it but the box, and the box moves with Dogen.
function drawGarage(on: Surface, left: number) {
  const floor = 100;
  mix(on, left, 0, 320, floor, GRAY, WHITE, 5);
  for (let y = 8; y < floor; y += 9) {
    box(on, left, y, 320, 1, GRAY);
    for (let x = left + (y % 2 ? 4 : 14); x < left + 320; x += 20) {
      box(on, x, y, 1, 9, GRAY);
    }
  }
  road(on, left, floor, 320, on.height - floor);
  // The bay, with the door rolled up above it.
  outdoors(on, left + 72, 26, 176, floor);
  house(on, { left: left + 96, width: 50, foot: 72, high: 20, wall: [CYAN, GRAY, 8], roof: [BROWN, BLACK, 5], siding: true });
  tree(on, left + 176, 74, 20, 11);
  tree(on, left + 224, 75, 22, 12);
  // The driveway, and the Camry in its half of it.
  for (let y = 86; y < floor; y++) {
    const wide = 60 + (y - 86) * 2;
    mix(on, left + 160 - wide, y, wide * 2, 1, WHITE, GRAY, 6);
  }
  box(on, left + 80, 72, 46, 22, WHITE);
  box(on, left + 85, 64, 36, 9, WHITE);
  box(on, left + 88, 66, 30, 7, BLUE);
  box(on, left + 80, 84, 46, 2, GRAY);
  box(on, left + 82, 78, 8, 4, RED);
  box(on, left + 116, 78, 8, 4, RED);
  box(on, left + 97, 80, 12, 4, YELLOW);
  box(on, left + 83, 92, 7, 5, BLACK);
  box(on, left + 116, 92, 7, 5, BLACK);
  for (let y = 14; y < 26; y += 4) {
    box(on, left + 68, y, 184, 3, WHITE);
    box(on, left + 68, y + 3, 184, 1, DARK);
  }
  box(on, left + 68, 26, 4, floor - 26, DARK);
  box(on, left + 248, 26, 4, floor - 26, DARK);
  // Light from outside, on the concrete.
  for (let y = floor; y < floor + 34; y++) {
    const wide = 88 + Math.round((y - floor) * 0.7);
    for (let x = left + 160 - wide; x < left + 160 + wide; x++) {
      if (mixed(x, y, 0, 1, Math.max(0, 9 - Math.floor((y - floor) / 4)))) {
        dot(on, x, y, WHITE);
      }
    }
  }
  box(on, left, floor, 72, 1, BLACK);
  box(on, left + 248, floor, 72, 1, BLACK);

  // The crack, just wide enough for a salamander.
  const crack = CRACK.x;
  line(on, crack, floor - 1, crack - 3, floor - 9, 0, BLACK);
  line(on, crack + 1, floor - 1, crack - 2, floor - 9, 0, BLACK);
  line(on, crack - 3, floor - 9, crack + 2, floor - 17, 0, BLACK);
  line(on, crack + 2, floor - 17, crack, floor - 24, 0, DARK);

  // The door back into the house.
  sideWall(on, left + 32, left - 1, floor, GRAY, WHITE, 2);
  for (let x = left + 5; x < left + 27; x++) {
    const top = 36 - Math.round((left + 26 - x) * 0.6);
    const foot = floor + Math.round((left + 32 - x) * 2.1);
    box(on, x, top, 1, foot - top, WHITE);
    if (x >= left + 7 && x <= left + 24) {
      mix(on, x, top + 3, 1, foot - top - 3, YELLOW, WHITE, 6);
      mix(on, x, foot - 12, 1, 12, BROWN, YELLOW, 6);
    }
  }
}

// The front porch, looking out over the walkway to the street. The house is behind
// us, so there's only the bottom of its wall, with the front door in it.
function drawPorch(on: Surface, left: number) {
  backdrop(on, left, 320, [[left + 60, 9, 18], [left + 210, 12, 15], [left + 226, 8, 20]]);
  // Across the street, 008 and its wall, and the trees next to it.
  house(on, { left: left + 118, width: 52, foot: 64, high: 22, wall: [WHITE, GRAY, 3], roof: [DARK, BLACK, 6], siding: false });
  box(on, left + 139, 48, 9, 16, RED);
  box(on, left + 124, 49, 9, 8, BLUE);
  box(on, left + 155, 49, 9, 8, BLUE);
  mix(on, left + 112, 66, 66, 6, GRAY, DARK, 4);
  box(on, left + 112, 66, 66, 1, WHITE);
  house(on, { left: left + 28, width: 48, foot: 65, high: 21, wall: [YELLOW, WHITE, 8], roof: [RED, BLACK, 5], siding: true });
  box(on, left + 48, 49, 9, 16, GREEN);
  box(on, left + 33, 50, 8, 8, BLUE);
  box(on, left + 63, 50, 8, 8, BLUE);
  tree(on, left + 206, 68, 22, 12);
  tree(on, left + 238, 66, 20, 11);
  tree(on, left + 296, 68, 24, 13);
  road(on, left, 73, 320, 14);
  box(on, left, 73, 320, 1, DARK);
  for (let x = left + 4; x < left + 320; x += 16) {
    box(on, x, 79, 9, 1, YELLOW);
  }
  box(on, left, 86, 320, 1, DARK);
  lawn(on, left, 87, 320, 40, 6);
  // The walkway, and the driveway past it with the Camry.
  for (let y = 87; y < 116; y++) {
    const wide = 9 + Math.round((y - 87) * 0.22);
    mix(on, left + 160 - wide, y, wide * 2, 1, y % 8 ? WHITE : DARK, GRAY, y % 8 ? 4 : 0);
    const out = Math.round((y - 87) * 0.6);
    mix(on, left + 196, y, 84 + out, 1, WHITE, GRAY, 6);
  }
  stamp(on, things.camry.picture, left + 220, 118);
  stamp(on, garbageCan, left + 288, 106);
  bush(on, left + 24, 118, 13);
  bush(on, left + 58, 117, 11);
  bush(on, left + 96, 118, 12);
  bush(on, left + 300, 119, 11);

  // The rail, the steps down between its two halves, and the floor.
  boards(on, left, 118, 320, GRAY, DARK, 0);
  box(on, left, 118, 320, 1, BLACK);
  for (const [from, to] of [[4, 138], [182, 316]]) {
    for (let x = left + from + 4; x < left + to; x += 9) {
      box(on, x, 103, 2, 16, WHITE);
      box(on, x + 2, 103, 1, 16, GRAY);
    }
    box(on, left + from, 100, to - from, 3, WHITE);
    box(on, left + from, 103, to - from, 1, DARK);
    for (const x of [from, to - 5]) {
      box(on, left + x, 97, 5, 24, WHITE);
      box(on, left + x + 4, 97, 1, 24, GRAY);
    }
  }
  for (let i = 0; i < 3; i++) {
    const wide = 17 + i;
    mix(on, left + 160 - wide, 107 + i * 4, wide * 2, 4, GRAY, WHITE, 8);
    box(on, left + 160 - wide, 110 + i * 4, wide * 2, 1, DARK);
  }

  // The doormat, curled at one corner.
  mix(on, left + 142, 148, 36, 9, BROWN, YELLOW, 5);
  box(on, left + 142, 157, 36, 1, BLACK);
  for (let x = 146; x < 166; x += 3) {
    box(on, left + x, 151, 2, 3, BLACK);
  }
  box(on, left + 171, 148, 7, 4, YELLOW);
  box(on, left + 170, 152, 8, 1, BLACK);
  // The wall of the house.
  mix(on, left, 163, 320, 5, WHITE, GRAY, 5);
  box(on, left, 162, 320, 1, BLACK);
}

// Everything that stays put.
export function drawStreet(on: Surface) {
  drawFigwood(on);
  drawHill(on, LOTUS.hill);
  drawHilltop(on, LOTUS.top);
  drawYard(on, LOTUS.yard);
  drawCoopYard(on, LOTUS.coop);
  drawTrailUp(on, TRAIL.hill);
  drawRidge(on, TRAIL.west);
  drawEntryway(on, HOME.entryway);
  drawPorch(on, HOME.porch);
  drawGarage(on, HOME.garage);
  // Dogen's bushes and rocks. The other things he sniffs are drawn already.
  for (const { thing, x, y } of SNIFFABLE) {
    if (thing === 'a rock') {
      stamp(on, rock, x, y);
    } else if (thing === 'a bush') {
      bush(on, x, y, 7);
      box(on, x - 5, y, 11, 1, BLACK);
    }
  }
}

const rock = ['...7777....', '.77FF7778..', '77F7777788.', '77777778880', '87777788880', '.888888800.'];

const garbageCan = [
  '...0000...',
  '.00888800.',
  '0888888880',
  '0777777770',
  '.08787870.',
  '.08787870.',
  '.08787870.',
  '.08787870.',
  '.08787870.',
  '.08787870.',
  '.08787870.',
  '.08888880.',
  '..000000..',
];
const stopSign = [
  '..44444..', '.4444444.', '444444444', '4F4F4F4F4', '444444444', '.4444444.', '..44444..',
  ...Array<string>(20).fill('....F8...'),
];

// Things that people can walk behind. Each is drawn with its foot at `foot`.
type Thing = { x: number; foot: number; picture: string[] };
export const things: Record<string, Thing> = {
  westStopSign: { x: 823, foot: 145, picture: stopSign },
  northwestStopSign: { x: 823, foot: 90, picture: stopSign },
  eastStopSign: { x: 937, foot: 90, picture: stopSign },
  southeastStopSign: { x: 937, foot: 145, picture: stopSign },
  ferrari: { x: 604, foot: 170, picture: [
    '..........88888888888888..........',
    '........88EEEEEEEEEEEEEE88........',
    '.......8E1111111111111111E8.......',
    '......8E111B1111111111B111E8......',
    '.....8EE11BB111111111BB1111EE8....',
    '...88EEEEEEEEEEEEEEEEEEEEEEEE888..',
    '..8EEEEEEEEEEEEEEEEEEEEEEEEEEEEE8.',
    '..8EEE8888888888888888888888EEEE8.',
    '..8EE444E44488888888888444E444EE8.',
    '..8EE444E444EEEEEEEEEEE444E444EE8.',
    '..86EEEEEEEEEEE8FFF8EEEEEEEEEEE68.',
    '..86666666666668FFF86666666666668.',
    '..800000888888888888888888000008..',
    '...00000..77..........77..00000...',
    '...00000..................00000...',
  ] },
  parkCan: { x: 18, foot: 86, picture: garbageCan },
  camry: { x: 422, foot: 176, picture: [
    '......8888888888888888888888......',
    '....88FFFFFFFFFFFFFFFFFFFFFF88....',
    '...8FF1111111111111111111111FF8...',
    '..8FF111B11111111111111B11111FF8..',
    '..8F11BB1111111111111BB1111111F8..',
    '..8FFFFFFFFFFFFFFFFFFFFFFFFFFFF8..',
    '..8FFFFFFFFFFFFFFFFFFFFFFFFFFFF8..',
    '..8FFFFFFFFFFFFFFFFFFFFFFFFFFFF8..',
    '..8FFFFFFFFFFFFFFFFFFFFFFFFFFFF8..',
    '..8FFFFFFFFFFFFFFFFFFFFFFFFFFFF8..',
    '..87FFFFFFFFFFFFFFFFFFFFFFFFFF78..',
    '..887777777777777777777777777788..',
    '..8F81111111111111111111111118F8..',
    '888F8111B1111111111111B1111118F888',
    '8FF8F81BB11111111111BB1111118F8FF8',
    '888F81BB11111111111BB111111118F888',
    '..8F8111111111111111111111118FF8..',
    '.8FFFF8888888888888888888888FFFF8.',
    '.8FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF8.',
    '.8FFFFFFFFFFFFFFFFFFFFFFFFFFFFFF8.',
    '.8FFF7FFFFFFFFFFFFFFFFFFFFFF7FFF8.',
    '.8FFF7FFFFFFFFFFFFFFFFFFFFFF7FFF8.',
    '.8FFFF7FFFFFFFFFFFFFFFFFFFF7FFFF8.',
    '.8FFFFF77777777777777777777FFFFF8.',
    '.8EEEFF8888888FF44FF8888888FFEEE8.',
    '.8EEEEF0808080FF44FF0808080FEEEE8.',
    '.8FFFFF8888888FFFFFF8888888FFFFF8.',
    '.87777777777777777777777777777778.',
    '.8FFFFFFFF880000000000088FFFFFFF8.',
    '.8FFFFFFFF80EEEEEEEEEEE08FFFFFFF8.',
    '.87777777788000000000008877777778.',
    '.80000888888888888888888888800008.',
    '..0000......................0000..',
  ] },
  garbageCan: { x: 471, foot: 163, picture: garbageCan },
  library: { x: 524, foot: 165, picture: [
    '.......44.......',
    '.....444444.....',
    '...4444444444...',
    '.44404440444044.',
    '4444444444444444',
    '.66666666666666.',
    '.6EEEEEEEEEEEE6.',
    '.6E1C2F4E9A14E6.',
    '.6E1C2F4E9A14E6.',
    '.6E1C2F4E9A14E6.',
    '.66666666666666.',
    '.6EEEEEEEEEEEE6.',
    '.6E42F196CE2EE6.',
    '.6E42F196CE2EE6.',
    '.66666666666666.',
    '.00000000000000.',
    '......6660......',
    '......6660......',
    '......6660......',
    '......6660......',
    '......6660......',
    '......6660......',
    '......6660......',
    '.....A666A......',
  ] },
};

// Things the player can take, by their names in objects.yaml, and where each lies
// until they do.
export const loose: Record<string, Thing> = {
  'rubber squeaky ball': { x: 458, foot: 158, picture: ['.444.', '4CC44', '4C444', '44444', '.444.'] },
  stick: { x: 58, foot: 82, picture: ['.6....6', '..6..6.', '...66..', '66666..', '......6'] },
  'pine cone': { x: TRAIL.east + 196, foot: 127, picture: ['..6..', '.686.', '68686', '86868', '.686.'] },
  'chicken feed': { x: LOTUS.top + 218, foot: 96, picture: [
    '..E....E..', '...EEEE...', '...6666...', '..EEEEEE..', '.EEEEEEEE.', '.EE4444EE.', '.EE4EE4EE.', '.EE4444EE.', '.EEEEEEEE.', '.6EEEEEE6.', '..666666..',
  ] },
  'hand sanitizer': { x: HOME.entryway + 212, foot: 68, picture: ['..0..', '.000.', '..B..', '.BBB.', 'BFFFB', 'BFFFB', 'BBBBB', 'BBBBB'] },
  'box of dog treats': { x: HOME.entryway + 230, foot: 68, picture: [
    '444444444444', '4EEEEEEEEEE4', '4EFFEEEEFFE4', '4EFFFFFFFFE4', '4EFFEEEEFFE4', '4EEEEEEEEEE4', '444444444444', '444444444444', '444444444444',
  ] },
  // What the neighbors leave on the porch.
  'thank-you note': { x: HOME.porch + 146, foot: 151, picture: ['FFFFFFFF.', 'F9F99F9FF', 'FFFFFFFFF', 'F99F9FFFF'] },
  'bag of dog treats': { x: HOME.porch + 166, foot: 153, picture: ['..6666..', '...44...', '.CC44CC.', '..6666..', '.666666.', '66FFFF66', '66FFFF66', '.666666.'] },
  'plate of cookies': { x: HOME.porch + 202, foot: 156, picture: ['....FFFF....', '..FFFFFFFF..', '.F66FFFF66F.', '666666666666', 'BFFFFFFFFFFB', '.BBBBBBBBBB.'] },
  'slice of cake': { x: HOME.porch + 118, foot: 156, picture: ['...FBBF...', '.FB....BF.', 'F..EEEF..F', 'B..EEEE..B', 'B..FFFF..B', 'B..EEEE..B', 'FFFFFFFFFF'] },
  'bowl of water': { x: HOME.porch + 226, foot: 158, picture: ['.1BBBBBB1.', '9111111119', '9FFFFFFFF9', '.99999999.'] },
  mug: { x: HOME.porch + 184, foot: 160, picture: ['FFFFFF..', 'F8FFFFFF', 'FFF8FF.F', 'F8FFFFFF', 'FFFFFF..'] },
  earplugs: { x: HOME.porch + 90, foot: 100, picture: ['................AAA...AAA', '................AAA...AAA', '.C..C...........AAA...AAA', '.C..C...........AAA...AAA'] },
  egg: { x: LOTUS.coop + 216, foot: 112, picture: ['.FF.', 'FFFF', 'FFF7', '.77.'] },
};

// Where the big dogs' toy can be: the rooms in corner.yaml.
export const toySpots: Record<string, { x: number; foot: number }> = {
  preserveEntrance: { x: 66, foot: 128 },
  uphillTrail: { x: TRAIL.hill + 194, foot: 114 },
  trailBend: { x: TRAIL.west + 88, foot: 141 },
  ridgeLog: { x: TRAIL.west + 186, foot: 130 },
  ridgeClearing: { x: TRAIL.east + 46, foot: 130 },
  ridgeSteps: { x: LOTUS.top + 32, foot: 105 },
};

// It's different on each walk.
export const toys: Record<string, string[]> = {
  rope: ['F........F', '.F7F7F7FF.', 'F.7F7F7F.F'],
  football: ['..6666..', '.666666.', '66FFFF66', '.66.666.', '..6.66..'],
  log: ['.44444444.', '4C444.4444', '4444444444', '.44.44444.'],
  bone: ['FF.....FF', 'FFFFFFFFF', '.FFFFFFF.', 'FFFFFFFF.', 'FF......'.padEnd(9, '.')],
  tire: ['..0000..', '.008800.', '008..800', '008..800', '.008800.', '..0000..'],
  pin: ['...FF..', '...44..', '..FFFF.', '.FFFFFF', '.FFFFFF', '..FFFF.'],
  hubcap: ['..FFFF..', '.F7887F.', 'F78FF87F', '.F7887..', '..FF....'],
  boot: ['.6666....', '.6666....', '.666666..', '.66666677', '.00000000'],
  hose: ['.444444..', '44....44.', '44.EE.44.', '.44...444', '......EE.'],
  barbell: ['11....11', '11111111', '11111111', '11....11'],
  puck: ['.000000.', '0088880.', '000000..', '.0000...'],
};

// A body and the legs under it. The legs take turns: standing, then one step
// and the other.
type Figure = { body: string[]; legs: string[][] };

const husky: Figure = {
  body: [
    '...................8..8....',
    '..................88.88....',
    '..................888888...',
    '.8888.............8F88F8...',
    '888888............8F9FF88..',
    '88FF88...........88FFFFF00.',
    '88FF8............888FFFF0..',
    '.888....888888888888FFF....',
    '.88888888888888888888FF....',
    '..888888888888888888FF.....',
    '...8887788888888888FF......',
    '...88777777777788FFFF......',
    '...877FFFFFFFFFFFFFF.......',
    '...877FFFFFFFFFFFFFF.......',
    '...7FFFFFFFFFFFFFFF........',
    '...7FF...FFFFF.FFF.........',
  ],
  legs: [
    ['...7FF.FF...FF.FF..........', '...7F..FF...FF.FF..........', '...7F..FF...FF.FF..........', '...7F..FF...FF.FF..........', '...7F..FF...FF.FF..........', '...7FF.FFF..FFFFFF.........'],
    ['..7FF...FF.FFF..FF.........', '..7F.....FFFF....FF........', '.7F......FFF......FF.......', '.7F......FFF......FF.......', '.7F......FF.......FF.......', '.7FF.....FFF......FFF......'],
    ['...7FFFF...FFFFF...........', '....7FFF....FFFF...........', '....7FFF....FFF............', '....7FFF....FFF............', '....7FF.....FFF............', '....7FFFF...FFFFF..........'],
  ],
};

// The player: nobody in particular, in a red cap and a blue jacket.
const playerSide: Figure = {
  body: [
    '...44444....',
    '..4444444...',
    '..444444444.',
    '..66CCCC....',
    '..66CC0C....',
    '..66CCCCC...',
    '...6CCCC....',
    '....CCC.....',
    '...1999.....',
    '..119999....',
    '..1199999...',
    '..1119999...',
    '..1111999...',
    '..11119999..',
    '..199111999.',
    '..1999111CC.',
    '..1999999CC.',
    '..1199999...',
    '..1111111...',
    '..1111111...',
    '..1111111...',
  ],
  legs: [
    ['..111111....', '..111111....', '..111111....', '...11111....', '...1111.....', '...1111.....', '...1111.....', '...1111.....', '...1111.....', '...1111.....', '...0000.....', '...000000...'],
    ['..1111111...', '..1111111...', '..111.111...', '..111..111..', '.111...111..', '.111....111.', '.11.....111.', '111......11.', '111......111', '11.......11.', '00.......00.', '000......000'],
    ['..111111....', '..111111....', '..111111....', '...11111....', '...11111....', '....1111....', '....1111....', '...11111....', '..111111....', '..00.111....', '..0..000....', '.....00000..'],
  ],
};
const playerFront: Figure = {
  body: [
    '....4444....',
    '...444444...',
    '..44444444..',
    '..CCCCCCCC..',
    '..6C0CC0C6..',
    '..6CCCCCC6..',
    '...CC44CC...',
    '....CCCC....',
    '...19FF91...',
    '..1999F9991.',
    '.199999F9991',
    '.199999F9991',
    '.19199F99191',
    '.19199F99191',
    '.191999F9191',
    '.CC1999F91CC',
    '.CC1999F91CC',
    '...19999991.',
    '...11111111.',
    '...1111111..',
    '...1111111..',
  ],
  legs: [
    ['...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.111..', '...000.000..', '..0000.0000.'],
    ['...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.111..', '...000.111..', '..0000.111..', '.......000..', '.......0000.'],
    ['...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.111..', '...111.000..', '...111.0000.', '...000......', '..0000......'],
  ],
};
const playerBack: Figure = {
  body: playerFront.body.map((row, i) => i < 2 ? row : [
    '...444444...', '..66666666..', '..66666666..', '..66666666..', '...666666...', '....CCCC....', '...199991...', '..199999991.', '.19999999991',
    '.19999999991', '.19199999191', '.19199999191', '.19199999191', '.CC1999991CC', '.CC1999991CC', '...19999991.', '...11111111.', '...1111111..', '...1111111..'][i - 2]),
  legs: playerFront.legs,
};

// Whoever has the husky: also nobody in particular, in green.
const walkerSide: Figure = {
  body: playerSide.body.map((row, i) => i < 3
    ? ['....EEEE....', '..EEEEEEE...', '..EEEEEEEE..'][i]
    : row.replace(/6/g, 'E').replace(/1/g, i < 18 ? '2' : '6').replace(/9/g, 'A')),
  legs: playerSide.legs.map(legs => legs.map(row => row.replace(/1/g, '6'))),
};

// Bill, with white hair and a light blue sweater.
const bill: Figure = {
  body: playerSide.body.map((row, i) => (i < 3 ? row.replace(/4/g, i ? 'F' : '.') : row)
    .replace(/6/g, 'F').replace(/1/g, i < 18 ? '3' : '8').replace(/9/g, 'B')),
  legs: playerSide.legs.map(legs => legs.map(row => row.replace(/1/g, '8'))),
};

// Draws a picture with the middle of its bottom edge at a spot.
function stamp(on: Surface, picture: string[], x: number, foot: number, flipped = false) {
  const width = Math.max(...picture.map(row => row.length));
  const left = Math.round(x - width / 2);
  picture.forEach((row, dy) => [...row].forEach((pixel, dx) => {
    if (pixel !== '.') {
      dot(on, left + (flipped ? width - 1 - dx : dx), foot - picture.length + dy, parseInt(pixel, 16));
    }
  }));
}

function line(on: Surface, x1: number, y1: number, x2: number, y2: number, sag: number, color: number) {
  const steps = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1), 1);
  for (let i = 0; i <= steps; i++) {
    const t = i / steps;
    dot(on, Math.round(x1 + (x2 - x1) * t), Math.round(y1 + (y2 - y1) * t + sag * 4 * t * (1 - t)), color);
  }
}

function shadow(on: Surface, x: number, foot: number, wide: number) {
  for (let dy = -1; dy <= 1; dy++) {
    for (let dx = -wide; dx <= wide; dx++) {
      if ((dx / wide) ** 2 + (dy / 1.8) ** 2 < 1 && (x + dx + foot + dy) % 2 === 0) {
        dot(on, x + dx, foot + dy, BLACK);
      }
    }
  }
}

const pose = ({ body, legs }: Figure, walking: boolean, beat: number) => [...body, ...legs[walking ? [1, 0, 2, 0][beat % 4] : 0]];

const chickens = [
  { x: 48, y: 142, color: 'F' }, { x: 84, y: 138, color: '6' }, { x: 118, y: 156, color: '4' },
  { x: 196, y: 150, color: 'F' }, { x: 238, y: 126, color: '6' }, { x: 276, y: 146, color: 'F' }, { x: 214, y: 164, color: '8' },
];
const chicken = (color: string, pecking: boolean) => (pecking
  ? ['.........', 'c........', 'cc....c..', '.cccccccr', '.cccccccy', '..cccc...', '...y.y...']
  : ['......r..', 'c.....cc.', 'cc...cc.y', '.ccccccr.', '.cccccc..', '..cccc...', '...y.y...'])
  .map(row => row.replaceAll('c', color).replaceAll('r', '4').replaceAll('y', 'E'));

// A little wooden house with a wire front, and its door to the left.
function drawCoop(on: Surface, x: number, foot: number, { open, chickensIn }: Cast['things']['coop']) {
  const left = x - 32;
  box(on, left, foot - 32, 64, 32, BROWN);
  for (let y = foot - 28; y < foot; y += 5) {
    box(on, left, y, 64, 1, BLACK);
  }
  for (let i = 0; i < 13; i++) {
    mix(on, left - 4 + i, foot - 32 - i, 72 - i * 2, 1, RED, BLACK, 5);
  }
  box(on, left - 4, foot - 32, 72, 1, WHITE);
  // The door, and the dark inside.
  box(on, left + 5, foot - 22, 13, 22, open ? BLACK : YELLOW);
  if (open) {
    box(on, left - 7, foot - 22, 11, 22, YELLOW);
    box(on, left - 7, foot - 11, 11, 1, BROWN);
  } else {
    box(on, left + 5, foot - 11, 13, 1, BROWN);
    box(on, left + 16, foot - 13, 4, 2, BLACK);
  }
  // Straw, and whoever is home, behind the wire.
  box(on, left + 23, foot - 24, 37, 21, BLACK);
  mix(on, left + 23, foot - 7, 37, 4, YELLOW, BROWN, 6);
  if (chickensIn) {
    ['F', '6', '4', 'F', '6'].forEach((color, i) => stamp(on, chicken(color, i % 2 === 0), left + 29 + i * 6, foot - 4 - (i % 2) * 6, i % 3 === 0));
  }
  for (let y = 0; y < 21; y++) {
    for (let dx = 0; dx < 37; dx++) {
      if ((dx + y) % 6 === 0 || (dx - y + 60) % 6 === 0) {
        dot(on, left + 23 + dx, foot - 24 + y, GRAY);
      }
    }
  }
}

type Standing = { x: number; y: number; facing: Direction; walking: boolean };
export type Cast = {
  player: Standing;
  dogen: Standing & { upset: boolean; sitting: boolean; leash: boolean; inBox?: boolean; doing?: DogenPose['doing'] };
  others: Standing[];
  // What's lying around, and how it is with the chickens and Bill.
  things: { loose: { item: string; name: string; room: string }[]; coop: { open: boolean; chickensIn: boolean }; keyGiven: boolean;
    leashOnHook?: boolean; frontDoorOpen?: boolean;
    // Where Dogen left his stick, and whatever is getting away from him.
    droppedAt?: { x: number; y: number }; critter?: { kind: string; x: number; y: number; facing: Direction } };
};

// The fog, over one screen of the drawing. `thick` is out of 16, and it goes by the
// other way as they come through it. There's a little shape to it, so that
// the player can tell they're getting somewhere.
export function drawFog(on: Surface, left: number, thick: number, drift: { x: number; y: number }, beat: number) {
  for (let y = 0; y < PICTURE.height; y++) {
    for (let x = 0; x < PICTURE.width; x++) {
      if (thick >= 16 || pattern[(y & 3) * 4 + (x & 3)] < thick) {
        const [far, down] = [x + drift.x + beat / 6, (y + drift.y) * 2.2];
        const shape = Math.sin(far / 31 + Math.sin(down / 43) * 1.4) + Math.sin(down / 27 + Math.sin(far / 57) * 1.7);
        dot(on, left + x, y, mixed(x, y, WHITE, GRAY, Math.round(4 + shape * 3)));
      }
    }
  }
}

// What there is in the middle of it: the player, Dogen and the leash, and the
// garbage can when they're next to it.
export function drawInFog(on: Surface, { player, dogen }: Pick<Cast, 'player' | 'dogen'>, byTheCan: boolean, beat: number) {
  const layers = theTwoOfThem(player, dogen, beat);
  if (byTheCan) {
    layers.push({ foot: player.y - 3, draw: () => stamp(on, garbageCan, player.x - 17, player.y - 3) });
  }
  drawLayers(on, layers);
}

type Layer = { foot: number; draw: (on: Surface) => void };
const drawLayers = (on: Surface, layers: Layer[]) => layers.sort((a, b) => a.foot - b.foot).forEach(({ draw }) => draw(on));

function theTwoOfThem(player: Cast['player'], dogen: Cast['dogen'], beat: number): Layer[] {
  const west = dogen.facing === 'west';
  const sideways = dogen.facing === 'east' || west;
  const hop = dogen.upset && beat % 2 ? 2 : 0;
  const layers: Layer[] = [
    { foot: dogen.y, draw: on => {
      if (!dogen.inBox) {
        shadow(on, dogen.x, dogen.y, sideways ? 7 : 4);
      }
      stamp(on, dogenPicture(dogen, beat), dogen.x, dogen.y - hop, west);
    } },
    { foot: player.y, draw: on => {
      const figure = player.facing === 'north' ? playerBack : player.facing === 'south' ? playerFront : playerSide;
      shadow(on, player.x, player.y, 7);
      stamp(on, pose(figure, player.walking, beat), player.x, player.y, player.facing === 'west');
    } },
  ];
  // The leash, from his collar back to the player's hand.
  if (dogen.leash) {
    const handSide = player.facing === 'west' ? -4 : player.facing === 'east' ? 4 : dogen.x < player.x ? -5 : 5;
    layers.push({ foot: dogen.y - 0.5, draw: on =>
      line(on, player.x + handSide, player.y - 17, dogen.x + (sideways ? (west ? -2 : 2) : 0), dogen.y - 9 - hop, dogen.upset ? 0 : 3, PINK) });
  }
  return layers;
}

// What gets away from him, facing west.
const critters: Record<string, string[]> = {
  salamander: ['.4..4.......', '4E444.......', '444444444...', '.4..4...444.', '..........44'],
  lizard: ['.6..6......', '6066666....', '66E6E66666.', '.6..6....66'],
  snake: ['.22....22....', '2022..2EE2..2', 'E..2222..2222'],
};
const droppedStick = ['......66', '666666..', '..6.....'];

// What moves at home: the leash on its hook, the front door from both sides, the
// two halves of Dogen's box.
function atHome({ leashOnHook, frontDoorOpen }: Pick<Cast['things'], 'leashOnHook' | 'frontDoorOpen'>, inBox: boolean): Layer[] {
  const layers: Layer[] = [];
  const inside = HOME.entryway + 146;
  layers.push({ foot: 1, draw: on => {
    if (frontDoorOpen) {
      // The porch, and the street past its steps. The door stands open against the wall.
      outdoors(on, inside, 42, 28, 98);
      mix(on, inside, 88, 28, 10, GRAY, WHITE, 8);
      box(on, inside + 8, 74, 12, 14, WHITE);
      for (const x of [0, 21]) {
        box(on, inside + x, 78, 7, 2, WHITE);
        box(on, inside + x + 2, 80, 2, 8, WHITE);
      }
      box(on, inside - 9, 40, 8, 60, RED);
      box(on, inside - 10, 40, 1, 60, BLACK);
      box(on, inside - 7, 46, 4, 16, BROWN);
      box(on, inside - 7, 68, 4, 22, BROWN);
    } else {
      box(on, inside, 42, 28, 56, RED);
      box(on, inside, 42, 28, 1, BLACK);
      windowAt(on, inside + 6, 47, 16, 11);
      for (const x of [4, 16]) {
        box(on, inside + x, 66, 8, 26, BROWN);
        box(on, inside + x, 66, 8, 1, BLACK);
      }
      box(on, inside + 24, 70, 2, 3, YELLOW);
    }
    if (leashOnHook) {
      for (const [x, y, high] of [[127, 65, 28], [132, 65, 28], [128, 93, 1], [129, 94, 2], [131, 93, 1]]) {
        box(on, HOME.entryway + x, y, 1, high, PINK);
      }
      box(on, HOME.entryway + 129, 95, 2, 3, YELLOW);
    }
  } });
  const outside = HOME.porch + 146;
  layers.push({ foot: 1, draw: on => {
    box(on, outside - 2, 162, 32, 6, WHITE);
    box(on, outside, 162, 28, 6, frontDoorOpen ? BLACK : RED);
    if (frontDoorOpen) {
      mix(on, outside, 164, 28, 4, BROWN, YELLOW, 5);
    } else {
      box(on, outside, 164, 28, 1, BROWN);
    }
  } });
  const { x, y, half } = BOX;
  layers.push({ foot: y - 11, draw: on => {
    box(on, x - half, y - 18, half * 2, 14, BLACK);
    box(on, x - half, y - 19, half * 2, 1, BROWN);
    box(on, x - half - 5, y - 17, 5, 2, BROWN);
    box(on, x + half, y - 17, 5, 2, BROWN);
  } }, { foot: inBox ? y : y - 7, draw: on => {
    mix(on, x - half, y - 13, half * 2, 13, BROWN, YELLOW, 7);
    box(on, x - half, y - 13, half * 2, 1, YELLOW);
    box(on, x - half, y, half * 2, 1, BLACK);
    drawText('DOGEN', x - 14, y - 10, (dx, dy) => dot(on, dx, dy, BLACK));
  } });
  return layers;
}

// Draws everyone, and the things they can walk behind, from the far side of the
// street to the near one. `beat` counts up as time goes by.
export function drawCast(on: Surface, { player, dogen, others, things: { loose: lying, coop, keyGiven, droppedAt, critter, ...home } }: Cast, beat: number) {
  const layers: Layer[] = [
    ...Object.values(things),
    ...lying.flatMap(({ item, name, room }) => item === 'dog toy'
      ? { ...toySpots[room], picture: toys[name.split(' ').at(-1)!] }
      : item === 'short stick' ? { x: droppedAt!.x, foot: droppedAt!.y, picture: droppedStick } : loose[item] ?? []),
  ].map(({ x, foot, picture }) => ({ foot, draw: () => stamp(on, picture, x, foot) }));

  if (lying.some(({ item }) => item === 'rubber squeaky ball')) {
    // The empty parking space can be seen from the garage and the porch.
    const { picture } = loose['rubber squeaky ball'];
    layers.push({ foot: 1, draw: () => {
      stamp(on, picture, HOME.garage + 190, 97);
      stamp(on, picture, HOME.porch + 264, 97);
    } });
  }
  if (critter) {
    const { kind, x, y, facing } = critter;
    layers.push({ foot: y, draw: () => stamp(on, critters[kind], x, y, facing === 'east') });
  }
  layers.push(...atHome(home, Boolean(dogen.inBox)));
  layers.push({ foot: 105, draw: () => drawCoop(on, LOTUS.coop + 252, 105, coop) });
  if (!coop.chickensIn) {
    chickens.forEach(({ x, y, color }, i) => {
      // Each wanders a little, stops to scratch, and turns around.
      const time = beat + i * 37;
      const at = LOTUS.coop + x + Math.round(9 * Math.sin(time / (9 + i)));
      layers.push({ foot: y, draw: () => stamp(on, chicken(color, time % 11 < 3), at, y, Math.cos(time / (9 + i)) < 0) });
    });
  }

  // Bill, working a slim jim down the window of his own Ferrari.
  layers.push({ foot: keyGiven ? 171 : 163, draw: () => {
    if (keyGiven) {
      // At the wheel at last, going nowhere.
      stamp(on, ['.FFF.', 'FFFFF', 'FFFFF', '.FFF.'], 598, 163);
      return;
    }
    stamp(on, pose(bill, false, 0), 582, 163);
    const push = Math.floor(beat / 4) % 3;
    line(on, 588, 144 - push, 594, 157 - push, 0, DARK);
  } });

  layers.push(...theTwoOfThem(player, dogen, beat));

  for (const { x, y, facing, walking } of others) {
    const back = facing === 'west' ? 1 : -1;
    layers.push({ foot: y, draw: () => {
      shadow(on, x + back * 26, y, 7);
      shadow(on, x, y, 11);
      stamp(on, pose(walkerSide, walking, beat), x + back * 26, y, facing === 'west');
      line(on, x + back * 22, y - 17, x - back * 4, y - 12, 2, YELLOW);
      stamp(on, pose(husky, walking, beat), x, y, facing === 'west');
    } });
  }
  drawLayers(on, layers);
}
