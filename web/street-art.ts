// Everything drawn in the street picture: Figwood Drive looking north from
// home, in the sixteen colors a computer had in 1988. The background is drawn
// once by code, and whoever is walking around comes from the little pictures
// below, one letter or digit a pixel. All of it was made for this game.
import type { Direction } from './game.ts';
import { dogenPicture } from './dogen-art.ts';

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

// All of Figwood Drive, from the preserve in the west to the far side of the
// stop. Each stretch is 80 wide, and the page shows four of them at a time.
export function drawStreet(on: Surface) {
  const { width } = on;
  // The sky, paler near the hills, with a few clouds.
  for (let y = 0; y < 48; y++) {
    mix(on, 0, y, width, 1, SKY, PALE, Math.min(15, Math.round(y / 2.6)));
  }
  for (const [x, y, wide] of [[52, 12, 15], [152, 8, 20], [170, 11, 14], [292, 9, 19], [310, 12, 14], [416, 6, 13], [430, 9, 20], [536, 13, 15], [690, 8, 18], [704, 12, 13], [850, 7, 16], [905, 13, 20]]) {
    for (let dy = -4; dy <= 3; dy++) {
      for (let dx = -wide; dx <= wide; dx++) {
        if ((dx / wide) ** 2 + (dy / 4.5) ** 2 < 1) {
          dot(on, x + dx, y + dy, dy === 3 ? GRAY : WHITE);
        }
      }
    }
  }
  // The ridge, and then the trees along the creek behind the houses.
  for (let x = 0; x < width; x++) {
    const ridge = Math.round(25 - 8 * Math.sin((x - 240) / 71 + 0.7) - 3 * Math.sin((x - 240) / 23));
    for (let y = ridge; y < 60; y++) {
      dot(on, x, y, mixed(x, y, GREEN, CYAN, y === ridge ? 12 : 6));
    }
  }
  for (let x = -4; x < width + 8; x += 13) {
    leaves(on, x, 45 + speck(x, 3) % 7, 11, 9 + speck(x, 9) % 5, GREEN, GREEN);
  }
  // Lawns, right down to the road: there's no sidewalk here.
  lawn(on, 0, 56, width, 33, 5);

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
// One the player can take names the item, and is there until they do.
type Thing = { x: number; foot: number; picture: string[]; item?: string };
export const things: Record<string, Thing> = {
  westStopSign: { x: 823, foot: 145, picture: stopSign },
  eastStopSign: { x: 937, foot: 90, picture: stopSign },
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
  stick: { x: 58, foot: 82, item: 'stick', picture: ['.6....6', '..6..6.', '...66..', '66666..', '......6'] },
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
  ball: { x: 458, foot: 158, item: 'rubber squeaky ball', picture: [
    '.444.',
    '4CC44',
    '4C444',
    '44444',
    '.444.',
  ] },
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

type Standing = { x: number; y: number; facing: Direction; walking: boolean };
export type Cast = {
  player: Standing;
  dogen: Standing & { upset: boolean; sitting: boolean };
  others: Standing[];
  taken: string[]; // what the player has picked up
};

// Draws everyone, and the things they can walk behind, from the far side of the
// street to the near one. `beat` counts up as time goes by.
export function drawCast(on: Surface, { player, dogen, others, taken }: Cast, beat: number) {
  const layers: { foot: number; draw: () => void }[] = Object.values(things)
    .filter(({ item }) => !item || !taken.includes(item))
    .map(({ x, foot, picture }) => ({ foot, draw: () => stamp(on, picture, x, foot) }));

  // Bill, working a slim jim down the window of his own Ferrari.
  layers.push({ foot: 163, draw: () => {
    stamp(on, pose(bill, false, 0), 582, 163);
    const push = Math.floor(beat / 4) % 3;
    line(on, 588, 144 - push, 594, 157 - push, 0, DARK);
  } });

  // Dogen, and the leash back from his collar to the player's hand.
  const west = dogen.facing === 'west';
  const sideways = dogen.facing === 'east' || west;
  const hop = dogen.upset && beat % 2 ? 2 : 0;
  layers.push({ foot: dogen.y, draw: () => {
    shadow(on, dogen.x, dogen.y, sideways ? 7 : 4);
    stamp(on, dogenPicture(dogen, beat), dogen.x, dogen.y - hop, west);
  } });
  const handSide = player.facing === 'west' ? -4 : player.facing === 'east' ? 4 : dogen.x < player.x ? -5 : 5;
  layers.push({ foot: dogen.y - 0.5, draw: () =>
    line(on, player.x + handSide, player.y - 17, dogen.x + (sideways ? (west ? -2 : 2) : 0), dogen.y - 9 - hop, dogen.upset ? 0 : 3, PINK) });

  layers.push({ foot: player.y, draw: () => {
    const figure = player.facing === 'north' ? playerBack : player.facing === 'south' ? playerFront : playerSide;
    shadow(on, player.x, player.y, 7);
    stamp(on, pose(figure, player.walking, beat), player.x, player.y, player.facing === 'west');
  } });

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
  layers.sort((a, b) => a.foot - b.foot).forEach(({ draw }) => draw());
}
