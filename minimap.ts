// The minimap: the streets around the player, drawn in text characters the
// same way for the terminal and the browser. The engine decides what the
// map may show (game.getMap); this file only draws it.
//
//      ╱╲          ╱╲
//      ██          ██
//    ══════════════════┄┄┄┄┄┄
//    ════@═      ══════┄┄┄┄┄┄
//      │  ▄██▄    │  ╱╲
//      │ ▀●▀▀●▀   │  ██
//      │          │
//      ╱╲ ▄▄▄▄▄▄▄▄▄
//     ╱  ╲█▓▓▓▓█  █
//     █  ██▓▓▓▓█  █
//
// The two lines of a street are its two sides, and @ stands on the
// player's side. Houses and other things line the sides, and a side opens
// where the driveway or the walkway meets it. A thin line off
// the street is a footpath, like the walkway home. A faint line is the way
// on into a stretch the player hasn't walked yet. Home, with its driveway,
// is one picture kept in content/rooms.yaml. A trail is drawn in thin
// lines instead of double ones. Each room is a square 6 characters wide and
// 4 tall, so the stretches join up into one street.
import type { CarKind, Direction, MapCell, MapLining, MapObstacle, MapSpot, MapView } from './game.ts';

// How many rooms from the player the map reaches. 1 shows only the rooms
// next door.
export const MAP_REACH = 2;

// The map window: big enough for five stretches of street side by side,
// or three stacked.
export const MAP_COLUMNS = 30;
export const MAP_ROWS = 14;

const CELL_W = 6;
const CELL_H = 4;

// Two characters for each line of the thing, top line first. One line is
// repeated down the side of a road that runs north to south.
const linings: Record<MapLining, string> = {
  house: '╱╲██', foliage: '♣♣', ivy: '♠♠', creek: '≈≈', stream: '≈≈', fence: '┼┼', yard: '░░',
};
const obstacles: Record<MapObstacle, string> = {
  dogen: '⊘', ivy: '♠♠', fence: '┼┼',
};

// A parked car, two characters along the street: a car's two wheels, or the
// Ferrari's fancier ones. On a street that runs north to south they go one
// above the other.
const cars: Record<CarKind, string> = { car: '●●', ferrari: '◉◉' };

// Line characters for a street's sides, a trail's sides, and a way not yet
// walked. corner[hv] joins a horizontal line going h with a vertical one
// going v.
type Lines = { h: string; v: string; cross: string; corner: Record<string, string> };
const street: Lines = { h: '═', v: '║', cross: '╬', corner: { es: '╔', ws: '╗', en: '╚', wn: '╝' } };
const trail: Lines = { h: '─', v: '│', cross: '┼', corner: { es: '┌', ws: '┐', en: '└', wn: '┘' } };
const faint: Lines = { h: '┄', v: '┆', cross: '┼', corner: { es: '┌', ws: '┐', en: '└', wn: '┘' } };

// Where two sides narrow to one line: the second side turns in and joins the
// first, which carries on. First the piece on the line that carries on, then
// the one that ends, each with its column and row.
type Narrowing = [string, number, number][];
const trailNarrows: Record<Direction, Narrowing> = {
  north: [['├', 2, 0], ['┐', 3, 0]], south: [['├', 2, 3], ['┘', 3, 3]],
  west: [['┬', 0, 1], ['└', 0, 2]], east: [['┬', 5, 1], ['┘', 5, 2]],
};
const streetNarrows: Record<Direction, Narrowing> = {
  north: [['╠', 2, 0], ['╗', 3, 0]], south: [['╠', 2, 3], ['╝', 3, 3]],
  west: [['╦', 0, 1], ['╚', 0, 2]], east: [['╦', 5, 1], ['╝', 5, 2]],
};

// A footpath's single line, by the edges it runs to.
const paths: Record<string, string> = {
  n: '│', s: '│', ns: '│', e: '─', w: '─', ew: '─',
  es: '┌', sw: '┐', en: '└', nw: '┘',
  ens: '├', nsw: '┤', esw: '┬', enw: '┴', ensw: '┼',
};
const faintPaths: Record<string, string> = { ...paths, n: '┆', s: '┆', ns: '┆', e: '┄', w: '┄', ew: '┄' };
const key = (ways: Direction[]) => ways.map(way => way[0]).sort().join('');

// Where things go inside a square, as column and row. The road's sides run
// along rows 1 and 2, or columns 2 and 3.
const liningAt: Record<MapSpot, [number, number][]> = {
  north: [[2, 0]], south: [[2, 3]], west: [[0, 1], [0, 2]], east: [[4, 1], [4, 2]],
  northwest: [[0, 0]], northeast: [[4, 0]], southwest: [[0, 3]], southeast: [[4, 3]],
};
// These run on unbroken from one square into the next, so along a side they
// fill the whole length of the square. Houses stand apart, and a stream is
// the creek where the way crosses it.
const unbroken = new Set<MapLining>(['foliage', 'ivy', 'creek', 'fence']);
const unbrokenAt: Record<MapSpot, [number, number][]> = {
  ...liningAt,
  north: [[0, 0], [2, 0], [4, 0]], south: [[0, 3], [2, 3], [4, 3]],
  west: [[0, 0], [0, 1], [0, 2], [0, 3]], east: [[4, 0], [4, 1], [4, 2], [4, 3]],
};
const markerAt: Record<MapSpot | 'center', [number, number]> = {
  north: [2, 1], south: [2, 2], west: [2, 1], east: [3, 1], center: [2, 1],
  northwest: [2, 1], northeast: [3, 1], southwest: [2, 2], southeast: [3, 2],
};
const obstacleAt: Record<Direction, [number, number]> = {
  north: [2, 0], south: [2, 3], west: [0, 1], east: [4, 1],
};

// Where @ stands when a car is parked on the stretch: before it or past it.
const endAt: Record<Direction, (spot: [number, number]) => [number, number]> = {
  west: ([, row]) => [1, row], east: ([, row]) => [4, row],
  north: ([column]) => [column, 0], south: ([column]) => [column, 3],
};

type Canvas = Map<string, string>;

const nextDoor: Record<Direction, [number, number]> = { north: [0, -1], south: [0, 1], west: [-1, 0], east: [1, 0] };
const facing: Record<Direction, Direction> = { north: 'south', south: 'north', west: 'east', east: 'west' };

// Closes a road's two sides where it meets a single line in the next square.
function drawNarrowings(canvas: Canvas, cell: MapCell, cells: MapCell[]) {
  for (const direction of cell.lanes) {
    const [dx, dy] = nextDoor[direction];
    const next = cells.find(({ x, y }) => x === cell.x + dx && y === cell.y + dy);
    if (next?.paths.includes(facing[direction])) {
      for (const [char, column, row] of (cell.style === 'trail' || !cell.seen ? trailNarrows : streetNarrows)[direction]) {
        canvas.set(`${cell.x * CELL_W + column},${cell.y * CELL_H + row}`, char);
      }
    }
  }
}

function drawCell(canvas: Canvas, cell: MapCell) {
  const left = cell.x * CELL_W;
  const top = cell.y * CELL_H;
  const put = (column: number, row: number, text: string) => {
    [...text].forEach((char, i) => canvas.set(`${left + column + i},${top + row}`, char));
  };

  // The road's two sides.
  const lines = !cell.seen ? faint : cell.style === 'trail' ? trail : street;
  const lanes = new Set(cell.lanes);
  if (lanes.has('west')) {
    put(0, 1, lines.h.repeat(2));
    put(0, 2, lines.h.repeat(2));
  }
  if (lanes.has('east')) {
    put(4, 1, lines.h.repeat(2));
    put(4, 2, lines.h.repeat(2));
  }
  if (lanes.has('north')) put(2, 0, lines.v.repeat(2));
  if (lanes.has('south')) put(2, 3, lines.v.repeat(2));
  const across = lanes.has('east') || lanes.has('west');
  const along = lanes.has('north') || lanes.has('south');
  if (lanes.size >= 3) {
    put(2, 1, lines.cross.repeat(2));
    put(2, 2, lines.cross.repeat(2));
  } else if (across && along) {
    // A bend: the outer side turns at the outer corner, the inner side at
    // the inner one.
    const h = lanes.has('east') ? 'east' : 'west';
    const v = lanes.has('south') ? 'south' : 'north';
    const corner = lines.corner[h[0] + v[0]];
    const [outerRow, innerRow] = v === 'south' ? [1, 2] : [2, 1];
    const [outerColumn, innerColumn] = h === 'east' ? [2, 3] : [3, 2];
    put(outerColumn, outerRow, corner);
    put(innerColumn, innerRow, corner);
    put(innerColumn, outerRow, lines.h);
    put(outerColumn, innerRow, lines.v);
  } else if (across) {
    put(2, 1, lines.h.repeat(2));
    put(2, 2, lines.h.repeat(2));
  } else if (along) {
    put(2, 1, lines.v.repeat(2));
    put(2, 2, lines.v.repeat(2));
  }

  // Openings in a side, where a driveway or a walkway meets the street.
  for (const [side, [start, length]] of Object.entries(cell.gaps) as [Direction, [number, number]][]) {
    const [column, row] = markerAt[side];
    for (let i = start; i < start + length; i++) {
      if (side === 'north' || side === 'south') {
        put(i, row, ' ');
      } else {
        put(column, i, ' ');
      }
    }
  }

  // Footpaths. Off the road they meet in the middle of the square; on a
  // road they leave from its side.
  const path = cell.seen ? paths : faintPaths;
  const ways = new Set(cell.paths);
  if (lanes.size) {
    if (ways.has('north')) put(2, 0, path.n);
    if (ways.has('south')) put(2, 3, path.s);
    if (ways.has('west')) put(0, 1, path.w.repeat(2));
    if (ways.has('east')) put(4, 1, path.e.repeat(2));
  } else if (ways.size) {
    if (ways.has('north')) put(2, 0, path.n);
    if (ways.has('south')) {
      put(2, 2, path.s);
      put(2, 3, path.s);
    }
    if (ways.has('west')) put(0, 1, path.w.repeat(2));
    if (ways.has('east')) put(3, 1, path.e.repeat(3));
    put(2, 1, path[key(cell.paths)]);
  }

  // A car parked on one side.
  if (cell.car) {
    const [column, row] = markerAt[cell.car.side];
    const car = cars[cell.car.kind];
    if (across) {
      put(2, row, car);
    } else {
      [...car].forEach((char, i) => put(column, 1 + i, char));
    }
  }

  // What blocks the way.
  for (const [direction, obstacle] of Object.entries(cell.obstacles) as [Direction, MapObstacle][]) {
    const [column, row] = obstacleAt[direction];
    put(column, row, obstacles[obstacle]);
    if (lanes.size && (direction === 'east' || direction === 'west')) {
      put(column, 2, obstacles[obstacle]);
    }
  }
}

// What lines the road, where there's room for it. A house on the north side
// has its roof in the square above, and one on the south side has its walls
// in the square below, so this waits until every road is drawn.
function drawLining(canvas: Canvas, cell: MapCell) {
  const left = cell.x * CELL_W;
  const top = cell.y * CELL_H;
  for (const [spot, lining] of Object.entries(cell.lining) as [MapSpot, MapLining][]) {
    const [upper, lower] = linings[lining].match(/../gu)!;
    // A footpath is one line, not two, so things east or south of it stand a
    // character closer.
    const nudgeColumn = cell.lanes.length || !spot.includes('east') ? 0 : 1;
    const nudgeRow = cell.lanes.length || !spot.includes('south') || !cell.paths.some(way => way === 'east' || way === 'west') ? 0 : 1;
    const runsOn = unbroken.has(lining);
    let rows = (runsOn ? unbrokenAt : liningAt)[spot].map(([column, row]) => ({ column: column - nudgeColumn, row: row - nudgeRow, text: upper }));
    if (runsOn && nudgeColumn) {
      // Standing closer leaves a character over at the square's edge.
      rows.push(...rows.map(({ row }) => ({ column: CELL_W - 1, row, text: upper[0] })));
    }
    if (lower) {
      const { column, row } = rows[0];
      const roof = spot.startsWith('north') ? row - 1 : row;
      rows = [{ column, row: roof, text: upper }, { column, row: roof + 1, text: lower }];
    }
    const free = rows.flatMap(({ column, row, text }) => [...text].map((char, i) => ({ at: `${left + column + i},${top + row}`, char })));
    // A house needs room for all of it. The rest fills whatever is free.
    if (runsOn || free.every(({ at }) => !canvas.has(at))) {
      free.filter(({ at }) => !canvas.has(at)).forEach(({ at, char }) => canvas.set(at, char));
    }
  }
}

// A picture covers whatever is under it, blanks included.
function drawPicture(canvas: Canvas, { x, y, picture }: MapCell) {
  picture?.drawing.forEach((line, row) => {
    [...line].forEach((char, column) => canvas.set(`${x * CELL_W + picture.left + column},${y * CELL_H + picture.top + row}`, char));
  });
}

// Things to pick up, over whatever is drawn there.
function drawItems(canvas: Canvas, { x, y, picture, items }: MapCell) {
  for (const { mark, at: [column, row] } of items) {
    canvas.set(`${x * CELL_W + column + (picture?.left ?? 0)},${y * CELL_H + row + (picture?.top ?? 0)}`, mark);
  }
}

// Where @ stands, or someone else, counted from the square's top left corner.
function markerSpot({ marker = 'center', picture, end }: Pick<MapCell, 'marker' | 'picture' | 'end'>): [number, number] {
  if (Array.isArray(marker)) {
    return [marker[0] + (picture?.left ?? 0), marker[1] + (picture?.top ?? 0)];
  }
  return end ? endAt[end](markerAt[marker]) : markerAt[marker];
}

// The map as `rows` lines of exactly `columns` characters, with @ in the
// middle.
export function renderMap(view: MapView, columns = MAP_COLUMNS, rows = MAP_ROWS): string[] {
  const canvas: Canvas = new Map();
  // Faint ways first, so a visited room always wins a shared edge.
  for (const cell of [...view.cells].sort((a, b) => Number(a.seen) - Number(b.seen))) {
    drawCell(canvas, cell);
  }
  view.cells.forEach(cell => drawNarrowings(canvas, cell, view.cells));
  view.cells.forEach(cell => drawPicture(canvas, cell));
  view.cells.forEach(cell => drawLining(canvas, cell));
  view.cells.forEach(cell => drawItems(canvas, cell));
  for (const { x, y, picture, npcs } of view.cells) {
    for (const npc of npcs) {
      const [column, row] = markerSpot({ ...npc, picture });
      canvas.set(`${x * CELL_W + column},${y * CELL_H + row}`, npc.mark);
    }
  }
  const here = view.cells.find(cell => cell.here)!;
  const [column, row] = markerSpot(here);
  canvas.set(`${here.x * CELL_W + column},${here.y * CELL_H + row}`, '@');
  const left = here.x * CELL_W + column - Math.floor(columns / 2);
  const top = here.y * CELL_H + row - Math.floor(rows / 2);
  const lines: string[] = [];
  for (let y = top; y < top + rows; y++) {
    let line = '';
    for (let x = left; x < left + columns; x++) {
      line += canvas.get(`${x},${y}`) ?? ' ';
    }
    lines.push(line);
  }
  return lines;
}
