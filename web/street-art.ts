// Everything drawn in the street picture: Figwood Drive looking north from
// home, in the sixteen colors a computer had in 1988. The background is drawn
// once by code, and whoever is walking around comes from the little pictures
// below, one letter or digit a pixel. All of it was made for this game.
import type { Direction } from './game.ts';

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

export function drawStreet(on: Surface) {
  const { width } = on;
  // The sky, paler near the hills, with a few clouds.
  for (let y = 0; y < 48; y++) {
    mix(on, 0, y, width, 1, SKY, PALE, Math.min(15, Math.round(y / 2.6)));
  }
  for (const [x, y, wide] of [[52, 9, 19], [70, 12, 14], [176, 6, 13], [190, 9, 20], [296, 13, 15]]) {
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
    const ridge = Math.round(25 - 8 * Math.sin(x / 71 + 0.7) - 3 * Math.sin(x / 23));
    for (let y = ridge; y < 60; y++) {
      dot(on, x, y, mixed(x, y, GREEN, CYAN, y === ridge ? 12 : 6));
    }
  }
  for (let x = -4; x < width + 8; x += 13) {
    leaves(on, x, 45 + speck(x, 3) % 7, 11, 9 + speck(x, 9) % 5, GREEN, GREEN);
  }
  // Lawns, right down to the road: there's no sidewalk here.
  mix(on, 0, 56, width, 33, GREEN, LEAF, 5);
  for (let y = 60; y < 89; y++) {
    for (let x = 0; x < width; x++) {
      if (speck(x, y) < 5) {
        dot(on, x, y, speck(y, x) < 50 ? LEAF : BLACK);
      }
    }
  }

  // 006: Nora's, with the path and the sprinkler.
  house(on, { left: 8, width: 58, foot: 72, high: 30, wall: [YELLOW, WHITE, 8], roof: [RED, BLACK, 5], siding: true });
  door(on, 31, 72, GREEN);
  windowAt(on, 13, 49, 12, 12);
  windowAt(on, 48, 49, 12, 12);
  mix(on, 32, 72, 10, 17, GRAY, WHITE, 6);
  bush(on, 16, 75, 8);
  bush(on, 56, 75, 8);
  box(on, 48, 80, 1, 5, DARK);
  box(on, 46, 79, 5, 2, BLACK);

  // 008, behind its low stone wall.
  house(on, { left: 90, width: 62, foot: 70, high: 30, wall: [WHITE, GRAY, 3], roof: [DARK, BLACK, 6], siding: false });
  door(on, 115, 70, RED);
  windowAt(on, 96, 47, 13, 12);
  windowAt(on, 133, 47, 13, 12);
  bush(on, 101, 74, 7);
  bush(on, 141, 74, 7);
  mix(on, 86, 77, 70, 11, GRAY, DARK, 3);
  for (let row = 0; row < 3; row++) {
    const y = 77 + row * 4;
    box(on, 86, y, 70, 1, row ? DARK : WHITE);
    for (let x = 88 + row * 4; x < 156; x += 9 + (x % 3)) {
      box(on, x, y + 1, 1, 3, DARK);
    }
  }
  box(on, 86, 88, 70, 1, BLACK);

  // Trees across from the driveway.
  tree(on, 181, 80, 28, 15);
  tree(on, 213, 77, 24, 13);
  bush(on, 197, 82, 8);
  bush(on, 231, 82, 6);

  // 010, where Theo practices.
  house(on, { left: 250, width: 62, foot: 72, high: 30, wall: [CYAN, GRAY, 8], roof: [BROWN, BLACK, 5], siding: true });
  door(on, 292, 72, WHITE);
  windowAt(on, 257, 48, 22, 13);
  mix(on, 293, 72, 10, 17, GRAY, WHITE, 6);
  bush(on, 262, 76, 9);
  bush(on, 279, 76, 7);

  // The road, and the lawns on Dogen's side.
  box(on, 0, 89, width, 48, GRAY);
  for (let y = 90; y < 136; y++) {
    for (let x = 0; x < width; x++) {
      if (speck(x, y) < 3) {
        dot(on, x, y, speck(y, x) < 70 ? DARK : WHITE);
      }
    }
  }
  box(on, 0, 89, width, 1, DARK);
  for (let x = 6; x < width; x += 20) {
    box(on, x, 112, 11, 2, YELLOW);
    box(on, x, 114, 11, 1, DARK);
  }
  box(on, 0, 136, width, 1, DARK);
  mix(on, 0, 137, width, on.height - 137, GREEN, LEAF, 6);
  for (let y = 138; y < on.height; y++) {
    for (let x = 0; x < width; x++) {
      if (speck(x, y) < 6) {
        dot(on, x, y, speck(y, x) < 55 ? LEAF : BLACK);
      }
    }
  }

  // The preserve comes right down to the road west of home: foliage with
  // poison ivy all through it.
  for (let x = 0; x < 84; x += 9) {
    leaves(on, x, 153 + speck(x, 1) % 5, 12, 15, GREEN, GREEN);
  }
  for (let x = 4; x < 80; x += 11) {
    const y = 147 + speck(x, 7) % 15;
    for (const [dx, dy] of [[0, -2], [-3, 1], [3, 1]]) {
      box(on, x + dx - 1, y + dy - 1, 3, 2, speck(x, dx) < 60 ? RED : PINK);
    }
  }

  // The walkway home, laid in slabs.
  mix(on, 111, 136, 19, on.height - 136, WHITE, GRAY, 4);
  box(on, 110, 137, 1, on.height, DARK);
  box(on, 130, 137, 1, on.height, DARK);
  for (let y = 145; y < on.height; y += 10) {
    box(on, 111, y, 19, 1, DARK);
  }

  // The driveway: the Camry has one half, and the other is empty.
  mix(on, 162, 136, 76, on.height - 136, WHITE, GRAY, 6);
  box(on, 161, 137, 1, on.height, DARK);
  box(on, 238, 137, 1, on.height, DARK);
  box(on, 201, 138, 1, on.height, DARK);
  mix(on, 208, 146, 12, 4, GRAY, DARK, 5);

  // 003's front garden.
  bush(on, 254, 168, 11);
  bush(on, 312, 169, 12);
  for (let x = 245; x < 320; x += 6) {
    const y = 158 + speck(x, 4) % 8;
    box(on, x, y, 1, 4, GREEN);
    box(on, x - 1, y - 1, 3, 2, [PINK, WHITE, YELLOW][speck(x, 2) % 3]);
  }
}

// Things that people can walk behind. Each is drawn with its foot at `foot`.
export const things = {
  camry: { x: 182, foot: 176, picture: [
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
  garbageCan: { x: 231, foot: 163, picture: [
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
  ] },
  ball: { x: 218, foot: 158, picture: [
    '.444.',
    '4CC44',
    '4C444',
    '44444',
    '.444.',
  ] },
  library: { x: 284, foot: 165, picture: [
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
} satisfies Record<string, { x: number; foot: number; picture: string[] }>;

// A body and the legs under it. The legs take turns: standing, then one step
// and the other.
type Figure = { body: string[]; legs: string[][] };

// Dogen, from the picture of him that's the page's icon: scruffy and brown, with
// a gray forehead, and dark ears that don't agree with each other.
const dogenWalks: Figure = {
  body: [
    '......................00.',
    '.....................000.',
    '...............00...0080.',
    '..............0000777086.',
    '.............0008777766..',
    '.............0086766666..',
    '8............08660666066.',
    '88...........066666666660',
    '868...........66686666600',
    '8668..88888.8.6668666666.',
    '.8688888888888866866660..',
    '..68868888688866666666...',
    '...668866886666866666....',
    '...66666666666666666.....',
    '...666666666666666.6.....',
    '...6666.6.6.666666.......',
  ],
  legs: [
    ['...666.6...666.66........', '...66..66..666.66........', '...666.666.6666666.......'],
    ['..6666.66.6666..666......', '.666....6666.....666.....', '.6666....666......666....'],
    ['....66666...66666........', '....6666....6666.........', '....66666...66666........'],
  ],
};
const dogenUpset: Figure = {
  body: [
    '...................0...0.',
    '..............00..000.00.',
    '.............0000.0088...',
    '8............000777776...',
    '88...........08776606666.',
    '868..........086666666600',
    '8668.8.8..8.8.66686666600',
    '.868888888888.6668660000.',
    '..68888888888666666CCC...',
    '...8868888688666666000...',
    '...6688668866668666666...',
    '...66666666666666666.....',
    '...666666666666666.6.....',
    '...66666666666666........',
    '..66666666666666.........',
    '..6666...666666..........',
  ],
  legs: [
    ['..666....666.66..........', '..66.....666.66..........', '..6666...6666666.........'],
    ['..6666....666..666.......', '...666.....66....66......', '...6666..................'],
  ],
};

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
    '...7FFFFFFFFFFFFFFF........',
    '...7FF...FFFFF.FFF.........',
  ],
  legs: [
    ['...7FF.FF...FF.FF..........', '...7F..FF...FF.FF..........', '...7F..FF...FF.FF..........', '...7F..FF...FF.FF..........', '...7FF.FFF..FFFFFF.........'],
    ['..7FF...FF.FFF..FF.........', '..7F.....FFFF....FF........', '.7F......FFF......FF.......', '.7F......FF.......FF.......', '.7FF.....FFF......FFF......'],
    ['...7FFFF...FFFFF...........', '....7FFF....FFFF...........', '....7FFF....FFF............', '....7FF.....FFF............', '....7FFFF...FFFFF..........'],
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
  dogen: Standing & { upset: boolean };
  others: Standing[];
  ball: boolean; // whether it's still lying there
};

// Draws everyone, and the things they can walk behind, from the far side of the
// street to the near one. `beat` counts up as time goes by.
export function drawCast(on: Surface, { player, dogen, others, ball }: Cast, beat: number) {
  const layers: { foot: number; draw: () => void }[] = Object.entries(things)
    .filter(([name]) => name !== 'ball' || ball)
    .map(([, { x, foot, picture }]) => ({ foot, draw: () => stamp(on, picture, x, foot) }));

  // Dogen, and the leash behind him from his collar to the player's hand.
  const west = dogen.facing === 'west';
  const hop = dogen.upset && beat % 2 ? 2 : 0;
  layers.push({ foot: dogen.y, draw: () => {
    shadow(on, dogen.x, dogen.y, 10);
    stamp(on, pose(dogen.upset ? dogenUpset : dogenWalks, false, 0).slice(0, 16).concat(
      dogen.upset ? dogenUpset.legs[beat % 2] : dogenWalks.legs[dogen.walking ? [1, 0, 2, 0][beat % 4] : 0]), dogen.x, dogen.y - hop, west);
  } });
  const handSide = player.facing === 'west' ? -4 : player.facing === 'east' ? 4 : dogen.x < player.x ? -5 : 5;
  layers.push({ foot: dogen.y - 0.5, draw: () =>
    line(on, player.x + handSide, player.y - 17, dogen.x + (west ? -3 : 3), dogen.y - 10 - hop, dogen.upset ? 0 : 3, PINK) });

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
      stamp(on, pose(husky, walking, beat), x, y, facing === 'west');
      line(on, x + back * 22, y - 17, x - back * 4, y - 12, 2, YELLOW);
    } });
  }
  layers.sort((a, b) => a.foot - b.foot).forEach(({ draw }) => draw());
}
