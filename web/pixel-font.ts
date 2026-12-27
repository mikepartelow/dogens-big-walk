// The lettering in the street picture, drawn for it. Each letter is five pixels
// wide and eight tall, a row at a time from the top: two hex digits a row, one
// bit a pixel, with the leftmost worth 16. The last row is for tails, as in g.
export const LETTER = { width: 6, height: 9 }; // with the space around it

const letters: Record<string, string> = {
  ' ': '0000000000000000',
  '!': '0404040404000400',
  '"': '0a0a000000000000',
  '#': '0a0a1f0a1f0a0a00',
  '$': '040f140e051e0400',
  '%': '1819020408130300',
  '&': '0814140815120d00',
  "'": '0404000000000000',
  '(': '0204080808040200',
  ')': '0804020202040800',
  '*': '0004150e15040000',
  '+': '0004041f04040000',
  ',': '00000000000c0408',
  '-': '0000001f00000000',
  '.': '00000000000c0c00',
  '/': '0001020408100000',
  '0': '0e11131519110e00',
  '1': '040c040404040e00',
  '2': '0e11010608101f00',
  '3': '0e11010601110e00',
  '4': '02060a121f020200',
  '5': '1f101e0101110e00',
  '6': '0608101e11110e00',
  '7': '1f01020408080800',
  '8': '0e11110e11110e00',
  '9': '0e11110f01020c00',
  ':': '000c0c000c0c0000',
  ';': '000c0c000c040800',
  '<': '0204081008040200',
  '=': '00001f001f000000',
  '>': '0804020102040800',
  '?': '0e11010204000400',
  '@': '0e11171517100e00',
  'A': '0e11111f11111100',
  'B': '1e11111e11111e00',
  'C': '0e11101010110e00',
  'D': '1e11111111111e00',
  'E': '1f10101e10101f00',
  'F': '1f10101e10101000',
  'G': '0e11101711110f00',
  'H': '1111111f11111100',
  'I': '0e04040404040e00',
  'J': '0702020202120c00',
  'K': '1112141814121100',
  'L': '1010101010101f00',
  'M': '111b151511111100',
  'N': '1119151311111100',
  'O': '0e11111111110e00',
  'P': '1e11111e10101000',
  'Q': '0e11111115120d00',
  'R': '1e11111e14121100',
  'S': '0f10100e01011e00',
  'T': '1f04040404040400',
  'U': '1111111111110e00',
  'V': '11111111110a0400',
  'W': '11111115151b1100',
  'X': '11110a040a111100',
  'Y': '11110a0404040400',
  'Z': '1f01020408101f00',
  '[': '0e08080808080e00',
  '\\': '0010080402010000',
  ']': '0e02020202020e00',
  '^': '040a110000000000',
  '_': '0000000000001f00',
  '`': '0804000000000000',
  'a': '00000e010f110f00',
  'b': '10101e1111111e00',
  'c': '00000f1010100f00',
  'd': '01010f1111110f00',
  'e': '00000e111f100e00',
  'f': '06081c0808080800',
  'g': '00000f11110f010e',
  'h': '10101e1111111100',
  'i': '04000c0404040e00',
  'j': '020006020202120c',
  'k': '1010121418141200',
  'l': '0c04040404040e00',
  'm': '00001a1515151500',
  'n': '00001e1111111100',
  'o': '00000e1111110e00',
  'p': '00001e11111e1010',
  'q': '00000f11110f0101',
  'r': '0000161910101000',
  's': '00000f100e011e00',
  't': '08081c0808090600',
  'u': '0000111111130d00',
  'v': '00001111110a0400',
  'w': '0000111115150a00',
  'x': '0000110a040a1100',
  'y': '00001111110f010e',
  'z': '00001f0204081f00',
  '{': '0204040804040200',
  '|': '0404040404040400',
  '}': '0804040204040800',
  '~': '0000081502000000',
  '’': '0602040000000000',
  '‘': '06080c0000000000',
  '“': '1b121b0000000000',
  '”': '1b09120000000000',
  '—': '0000001f00000000',
  '–': '0000000e00000000',
  '·': '0000000404000000',
  '…': '0000000000001500',
  'ō': '0e000e1111110e00',
};

// Calls `dot` for every pixel of a line of text, from its top left corner. A
// letter there's no drawing of shows as a question mark.
export function drawText(text: string, left: number, top: number, dot: (x: number, y: number) => void) {
  [...text].forEach((letter, i) => {
    const rows = letters[letter] ?? letters['?'];
    for (let y = 0; y < 8; y++) {
      const bits = parseInt(rows.slice(y * 2, y * 2 + 2), 16);
      for (let x = 0; x < 5; x++) {
        if (bits & (16 >> x)) {
          dot(left + i * LETTER.width + x, top + y);
        }
      }
    }
  });
}

export const canDraw = (letter: string) => letter in letters;

// Breaks text into lines of at most `most` letters, and keeps blank lines
// between paragraphs.
export function wrapText(text: string, most: number): string[] {
  return text.split('\n').flatMap(paragraph => {
    const lines = [''];
    for (const word of paragraph.split(' ')) {
      const line = lines.at(-1)!;
      if (line && line.length + 1 + word.length > most) {
        lines.push(word);
      } else {
        lines[lines.length - 1] = line ? `${line} ${word}` : word;
      }
    }
    return lines;
  });
}
