// Dogen, drawn from photos of him: long black and charcoal hair with silver
// running through it, a silver brow and beard, amber eyes, slim legs, a
// plume of a tail, and two big black ears that don't agree with each other.
// What makes him look like himself is his self-importance (Mike, 2026-12-26),
// so his chest is out, his tail is up, and when he stands still he turns and
// looks straight at whoever is watching. There's no brown on him: he's black and
// gray (Mike, 2026-12-26).
//
// He's half the size of a husky (Mike, 2026-12-26), so there are few pixels to
// do it in. One hex digit a pixel, and a dot for nothing. Each part is drawn once and put
// together with the others, so the same head can go on a body that's walking
// or standing. Everything from the side faces east.

const lookingOut = [
  '......00.',
  '.00..000.',
  '0000.080.',
  '0.878780.',
  '.8888888.',
  '.80E8E08.',
  '.8870788.',
  '.8700078.',
  '..87078..',
  '...8.8...',
];
const profile = [
  '.0.......',
  '.00.00...',
  '.08000...',
  '.0887..00',
  '.880E8800',
  '.8887888.',
  '.888878..',
  '..88788..',
  '...8.8...',
];
const barking = [
  '.0.......',
  '.00......',
  '.08000...',
  '.0887..00',
  '.880E8800',
  '.8878F...',
  '.8888CC..',
  '..88788F.',
  '...8888..',
];

// From the side, without the head: up to the neck. His chest is deep, and his
// belly comes down over the tops of his legs.
const body = [
  '.00............',
  '0880...........',
  '0780...........',
  '.080.......00..',
  '.00000000000880',
  '..0080080080878',
  '..0800800808780',
  '..0080080080878',
  '..080.808808870',
];
const sideLegs = [
  ['..080.....0808.', '...80.....0808.', '..08......0808.', '..00......0000.'],
  // Stepping out, with a front paw held high.
  ['..080.....08080', '.08.80....08.00', '.08..8....08...', '.00..0....00...'],
  ['..088.....0880.', '...88....08.80.', '...80....08.80.', '...00....00.00.'],
];
const lungeLegs = [
  ['.080.......088.', '08..........08.', '08.............', '00.............'],
  ['.0880.....0808.', '.08.8.....08.8.', '08..8.....08...', '00..0.....00...'],
];

// Sitting up very straight.
const sitting = [
  '........00000.',
  '......00080878',
  '.....008800887',
  '....0080080087',
  '....0800800878',
  '.00.0800880880',
  '0880.080080880',
  '08800080880.80',
  '.0000000000.00',
];

// Coming toward us, and going away.
const chest = [
  '.0087800.',
  '008787800',
  '087878780',
  '008878800',
];
const behind = [
  '.00...00.',
  '000...000',
  '0.08880.0',
  '..88888..',
  '..08880..',
  '.0008000.',
  '008888800',
  '087888780',
  '008888800',
  '.0808080.',
];
const plume = [
  '.08.',
  '0880',
  '0780',
  '.08.',
];
const endLegs = [
  ['..08.80..', '..08.80..', '..08.80..', '..00.00..'],
  ['..08.80..', '..08.00..', '..08.....', '..00.....'],
  ['..08.80..', '..00.80..', '.....80..', '.....00..'],
];

// One back leg up, against whatever is behind him.
const markLegs = ['8800......0808.', '0.080.....0808.', '...80.....0808.', '...00.....0000.'];
const stick = ['.....66', '666666.', '..6....'];

const shut = (head: string[]) => head.map(row => row.replaceAll('E', '8'));

const WIDTH = 19;
const HEIGHT = 17;

// Puts parts on top of each other, each with its left and top edges at a place.
function together(...parts: [part: string[], left: number, top: number][]): string[] {
  const rows = Array.from({ length: HEIGHT }, () => Array<string>(WIDTH).fill('.'));
  for (const [part, left, top] of parts) {
    part.forEach((row, y) => [...row].forEach((pixel, x) => {
      if (pixel !== '.') {
        rows[top + y][left + x] = pixel;
      }
    }));
  }
  return rows.map(row => row.join(''));
}

export type DogenPose = { facing: 'north' | 'south' | 'east' | 'west'; walking: boolean; upset: boolean; sitting: boolean; doing?: 'sniff' | 'mark' | 'lizard' | 'snake' | 'salamander' | 'stick' };

// How he looks right now, facing east or straight at us or away. `beat` counts
// up as time goes by.
export function dogenPicture({ facing, walking, upset, sitting: sits, doing }: DogenPose, beat: number): string[] {
  const step = walking ? [1, 0, 2, 0][beat % 4] : 0;
  if (upset) {
    return together([body, 0, 5], [lungeLegs[beat % 2], 0, 13], [barking, 10, beat % 2]);
  }
  const look = beat % 31 === 0 ? shut(lookingOut) : lookingOut;
  if (sits) {
    return together([sitting, 1, 8], [look, 7, 0]);
  }
  if (doing === 'stick') {
    // Prancing, with his head high and the stick across his mouth.
    const high = beat % 2;
    return together([body, 0, 5 - high], [sideLegs[1 + high], 0, 13 - high], [profile, 10, 1 - high], [stick, 12, 6 - high]);
  }
  if (doing === 'mark' && !walking) {
    return together([body, 0, 5], [markLegs, 0, 13], [look, 9, 0]);
  }
  if (doing === 'sniff' && !walking) {
    return together([body, 0, 5], [sideLegs[0], 0, 13], [profile, 10, 7 + (Math.floor(beat / 2) % 2)]);
  }
  if (doing === 'lizard' || doing === 'snake') {
    // Going after it, and then leaning toward where it went.
    return together([body, 0, 5], [lungeLegs[walking ? beat % 2 : 1], 0, 13], [profile, 10, 2]);
  }
  if (facing === 'north' && walking) {
    return together([endLegs[step], 5, 13], [behind, 5, 3], [plume, 7 + (beat % 2), 7]);
  }
  if (facing === 'south' && walking) {
    return together([endLegs[step], 5, 13], [chest, 5, 9], [look, 5, 0]);
  }
  return together([body, 0, 5], [sideLegs[step], 0, 13], walking ? [profile, 10, 1 + (beat % 2)] : [look, 9, 0]);
}
