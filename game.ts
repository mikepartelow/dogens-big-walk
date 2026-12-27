import roomContent from './content/generated/rooms.json' with { type: 'json' };
import objectContent from './content/generated/objects.json' with { type: 'json' };
import sightingContent from './content/generated/sightings.json' with { type: 'json' };
import friendlyContent from './content/generated/friendly.json' with { type: 'json' };
import npcContent from './content/generated/npcs.json' with { type: 'json' };
import dogenContent from './content/generated/dogen.json' with { type: 'json' };
import playerContent from './content/generated/player.json' with { type: 'json' };
import poopContent from './content/generated/poop.json' with { type: 'json' };
import cornerContent from './content/generated/corner.json' with { type: 'json' };
import chickenContent from './content/generated/chickens.json' with { type: 'json' };
import eggContent from './content/generated/egg.json' with { type: 'json' };
import ferrariContent from './content/generated/ferrari.json' with { type: 'json' };
import fogContent from './content/generated/fog.json' with { type: 'json' };
import porchContent from './content/generated/porch.json' with { type: 'json' };

// `type` names a rule TypeScript can check. The pipe means “or”, so a
// Direction is one of the four compass directions. The game still has to
// check what the player types, since type declarations disappear at runtime.
export type Direction = 'north' | 'south' | 'east' | 'west';
type Exit = Direction | 'garage' | 'entryway';
const exitNames: readonly Exit[] = ['north', 'south', 'east', 'west', 'garage', 'entryway'];
// Clockwise, so a turn is a step along the list.
const compass: readonly Direction[] = ['north', 'east', 'south', 'west'];
const opposite: Record<Direction, Direction> = { north: 'south', south: 'north', east: 'west', west: 'east' };

// Room IDs come from the keys of content/rooms.yaml, so adding a room there
// adds it to the game. TypeScript reads the JSON too: if a room the code
// refers to below is renamed or removed, `npm run check` reports it.
type RoomId = keyof typeof roomContent.rooms;
type Parking = 'near' | 'opposite' | 'both' | 'ferrari';
type PortableName = keyof typeof objectContent.portable;

// A room lists where its exits lead and what parking can appear nearby.
// Partial makes every exit optional, so an omitted exit means no way through.
// A blocked exit is not a way through either: it names a direction that gets
// its own refusal instead of “You can’t go that way.”
type Room = {
  exits: Partial<Record<Exit, RoomId>>;
  blocked: Partial<Record<Exit, string>>;
  aliases: Record<string, Exit>;
  placeWords: string[][];
  parking?: Parking;
  items: PortableName[];
  road?: RoadId;
  sideExits: Partial<Record<Exit, string>>;
  exitsFromSide: Record<string, Partial<Record<Exit, RoomId>>>;
  sideNames: Record<string, string>;
  sideText: Record<string, string>;
  singleTrack: boolean;
  crossings: Partial<Record<RoadId, Exit>>;
  mapSides: Record<string, MapSpot>;
  mapLining: Partial<Record<MapSpot, MapLining>>;
  mapGaps: MapGaps;
  mapObstacles: Partial<Record<Direction, MapObstacle>>;
  mapSpan: Partial<Record<Direction, number>>;
  mapOnward: Direction[];
  mapAt?: RoomId;
};

// Where a side of the road is drawn on the minimap, and what the minimap
// can draw beside the road and across a blocked exit.
const mapSpots = ['north', 'south', 'east', 'west', 'northeast', 'northwest', 'southeast', 'southwest'] as const;
export type MapSpot = (typeof mapSpots)[number];
const mapLinings = ['house', 'foliage', 'ivy', 'creek', 'stream', 'fence', 'yard'] as const;
export type MapLining = (typeof mapLinings)[number];
// An opening in the line of one side of the road: where it starts, counted in
// characters along the square, and how long it is.
export type MapGaps = Partial<Record<Direction, [start: number, length: number]>>;
const mapObstacleKinds = ['dogen', 'ivy', 'fence'] as const;
export type MapObstacle = (typeof mapObstacleKinds)[number];
export type CarKind = 'car' | 'ferrari';

// A road has two sides, and the player is always on one of them while in a
// room on that road, except where a room is singleTrack: too narrow for sides
// or crossing, which the road's own `singleTrack` line says. `words` are what “cross the …” accepts for it.
type RoadId = keyof typeof roomContent.roads;
type Road = { name: string; words: string[]; start: string; sides: Record<string, string>; singleTrack?: string; mapStyle?: 'trail' };
type RoadSource = Record<string, { name?: string; words?: string[]; start?: string; sides?: Record<string, string>; singleTrack?: string; mapStyle?: string }>;

// The map lives in content/rooms.yaml. Each exit is a one-way connection, so
// the trip back has its own entry in the destination room. JSON has no types
// at runtime, so check the file once as the game loads and stop with a clear
// message if an edit points somewhere that doesn't exist.
type RoomSource = Record<string, {
  name?: string;
  exits?: Record<string, string>;
  blocked?: Record<string, string>;
  aliases?: Record<string, string>;
  called?: string[];
  parking?: string;
  items?: string[];
  road?: string;
  sideExits?: Record<string, string>;
  exitsFromSide?: Record<string, Record<string, string>>;
  sideNames?: Record<string, string>;
  sideText?: Record<string, string>;
  singleTrack?: boolean;
  crossings?: Record<string, string>;
  mapSides?: Record<string, string>;
  mapLining?: Record<string, string>;
  mapGaps?: Record<string, number[]>;
  mapObstacles?: Record<string, string>;
  mapSpan?: Record<string, number>;
  mapOnward?: string[];
  mapAt?: string;
}>;

// Place words are compared in one plain form: lowercase, apostrophes and
// punctuation dropped, and leading “to”, “toward”, “the” and so on removed,
// so “go towards the street” and “go street” both look for “street”.
export function normalizePlace(phrase: string): string {
  return phrase.toLowerCase()
    .replace(/[’']/g, '')
    .replace(/[^a-z0-9-]+/g, ' ')
    .trim()
    .replace(/^(?:(?:to|toward|towards|into|onto|over|across|the)\s+)+/, '')
    .trim();
}

// Exported so the tests can check that a broken edit is caught.
export function loadMap(source: RoomSource = roomContent.rooms, portable: Record<string, { inventoryLabel: string; droppedByDogen?: boolean; cornerToy?: boolean; porchTreasure?: boolean; fromQuest?: boolean }> = objectContent.portable,
  roadSource: RoadSource = roomContent.roads): Record<RoomId, Room> {
  const problems: string[] = [];
  const placed = new Map<string, string>();
  for (const [roadId, road] of Object.entries(roadSource)) {
    const sides = Object.keys(road.sides ?? {});
    if (sides.length !== 2) {
      problems.push(`Road ${roadId} needs exactly two sides, each with the line the player reads there.`);
    }
    if (!road.start || !sides.includes(road.start)) {
      problems.push(`Road ${roadId} starts on side “${road.start}”. Use one of its sides: ${sides.join(', ')}.`);
    }
    if (!road.name || !road.words?.length) {
      problems.push(`Road ${roadId} needs a name and the words that cross it.`);
    }
  }
  for (const [roomId, room] of Object.entries(source)) {
    const road = room.road === undefined ? undefined : roadSource[room.road];
    if (room.road !== undefined && !road) {
      problems.push(`${roomId} is on road “${room.road}”, which is not under roads.`);
    }
    if (!room.road && (room.sideExits || room.sideNames || room.sideText || room.exitsFromSide)) {
      problems.push(`${roomId} has sideExits, exitsFromSide, sideNames or sideText but no road.`);
    }
    if (room.singleTrack) {
      if (!road?.singleTrack) {
        problems.push(`${roomId} is singleTrack, so it needs a road with a singleTrack line for the player to read.`);
      }
      if (room.sideExits || room.sideNames || room.sideText || room.exitsFromSide || room.mapSides || room.mapGaps || room.parking) {
        problems.push(`${roomId} is singleTrack, so it has no sides. Remove its sideExits, exitsFromSide, sideNames, sideText, mapSides, mapGaps and parking.`);
      }
    }
    const sides = room.singleTrack ? [] : Object.keys(road?.sides ?? {});
    for (const [exit, side] of Object.entries(room.sideExits ?? {})) {
      if (!room.exits?.[exit]) {
        problems.push(`${roomId} has a side exit “${exit}”, which is not one of its exits.`);
      }
      if (road && !sides.includes(side)) {
        problems.push(`${roomId} ${exit} leaves from side “${side}”. ${room.road} has sides ${sides.join(', ')}.`);
      }
    }
    for (const [side, exits] of Object.entries(room.exitsFromSide ?? {})) {
      if (road && !sides.includes(side)) {
        problems.push(`${roomId} has exitsFromSide for “${side}”. ${room.road} has sides ${sides.join(', ')}.`);
      }
      for (const [exit, destination] of Object.entries(exits)) {
        if (!exitNames.includes(exit as Exit)) {
          problems.push(`${roomId} has an exit named “${exit}”. Exits are ${exitNames.join(', ')}.`);
        }
        if (!(destination in source)) {
          problems.push(`${roomId} ${exit} from the ${side} side leads to “${destination}”, which is not a room.`);
        }
      }
    }
    for (const [side, spot] of Object.entries(room.mapSides ?? {})) {
      if (!road || !sides.includes(side)) {
        problems.push(`${roomId} has mapSides for “${side}”, which is not a side of its road.`);
      }
      if (!mapSpots.includes(spot as MapSpot)) {
        problems.push(`${roomId} draws its ${side} side at “${spot}”. Use one of ${mapSpots.join(', ')}.`);
      }
    }
    for (const [spot, lining] of Object.entries(room.mapLining ?? {})) {
      if (!mapSpots.includes(spot as MapSpot)) {
        problems.push(`${roomId} has mapLining at “${spot}”. Use one of ${mapSpots.join(', ')}.`);
      }
      if (!mapLinings.includes(lining as MapLining)) {
        problems.push(`${roomId} lines its ${spot} side with “${lining}”. Use one of ${mapLinings.join(', ')}.`);
      }
    }
    for (const [spot, [start, length, ...rest]] of Object.entries(room.mapGaps ?? {})) {
      if (!road || !compass.includes(spot as Direction) || !sides.some(side => (room.mapSides?.[side] ?? side) === spot)) {
        problems.push(`${roomId} has a map gap to the ${spot}, which is not a side of its road.`);
      }
      const squareLength = spot === 'north' || spot === 'south' ? 6 : 4;
      if (rest.length || !Number.isInteger(start) || !Number.isInteger(length) || start < 0 || length < 1 || start + length > squareLength) {
        problems.push(`${roomId} has a map gap to the ${spot} that doesn’t fit. Use [start, length] within ${squareLength} characters.`);
      }
    }
    for (const [exit, obstacle] of Object.entries(room.mapObstacles ?? {})) {
      if (!room.blocked?.[exit]) {
        problems.push(`${roomId} draws an obstacle to the ${exit}, which is not one of its blocked exits.`);
      }
      if (!mapObstacleKinds.includes(obstacle as MapObstacle)) {
        problems.push(`${roomId} draws “${obstacle}” across its ${exit} exit. Use one of ${mapObstacleKinds.join(', ')}.`);
      }
    }
    for (const [exit, squares] of Object.entries(room.mapSpan ?? {})) {
      const destination = room.exits?.[exit];
      if (!compass.includes(exit as Direction) || !destination) {
        problems.push(`${roomId} has a mapSpan to the ${exit}, which is not one of its compass exits.`);
      } else if (source[destination]?.mapSpan?.[opposite[exit as Direction]] !== undefined) {
        problems.push(`${roomId} and ${destination} both set the mapSpan between them. Keep one.`);
      }
      if (!Number.isInteger(squares) || squares < 1) {
        problems.push(`${roomId} has a mapSpan of ${squares} to the ${exit}. Use a whole number of squares.`);
      }
    }
    for (const direction of room.mapOnward ?? []) {
      if (!compass.includes(direction as Direction) || !room.blocked?.[direction]) {
        problems.push(`${roomId} has a path carrying on to the ${direction}, which is not one of its blocked compass exits.`);
      }
    }
    if (room.mapAt !== undefined && (!(room.mapAt in source) || room.mapAt === roomId)) {
      problems.push(`${roomId} shares the map square of “${room.mapAt}”, which is not another room.`);
    }
    // The minimap needs to know where to draw every side.
    for (const side of sides) {
      if (!mapSpots.includes(side as MapSpot) && !room.mapSides?.[side]) {
        problems.push(`${roomId} needs mapSides for its ${side} side, so the minimap knows where to draw it.`);
      }
    }
    for (const side of Object.keys(room.sideNames ?? {})) {
      if (road && !sides.includes(side)) {
        problems.push(`${roomId} has sideNames for “${side}”. ${room.road} has sides ${sides.join(', ')}.`);
      }
    }
    for (const side of Object.keys(room.sideText ?? {})) {
      if (road && !sides.includes(side)) {
        problems.push(`${roomId} has sideText for “${side}”. ${room.road} has sides ${sides.join(', ')}.`);
      }
    }
    for (const [other, exit] of Object.entries(room.crossings ?? {})) {
      if (!(other in roadSource)) {
        problems.push(`${roomId} crosses road “${other}”, which is not under roads.`);
      }
      if (!room.exits?.[exit] && !room.blocked?.[exit]) {
        problems.push(`${roomId} crosses ${other} by “${exit}”, which is not an exit or a blocked exit there.`);
      }
    }
    for (const [exit, destination] of Object.entries(room.exits ?? {})) {
      if (!exitNames.includes(exit as Exit)) {
        problems.push(`${roomId} has an exit named “${exit}”. Exits are ${exitNames.join(', ')}.`);
      }
      if (!(destination in source)) {
        problems.push(`${roomId} ${exit} leads to “${destination}”, which is not a room.`);
      }
    }
    for (const exit of Object.keys(room.blocked ?? {})) {
      if (!exitNames.includes(exit as Exit)) {
        problems.push(`${roomId} blocks an exit named “${exit}”. Exits are ${exitNames.join(', ')}.`);
      }
      if (room.exits?.[exit]) {
        problems.push(`${roomId} ${exit} is both an exit and blocked.`);
      }
    }
    for (const [word, exit] of Object.entries(room.aliases ?? {})) {
      if (word !== normalizePlace(word)) {
        problems.push(`${roomId} alias “${word}” should be written in lowercase, without “the”, “to” or punctuation.`);
      }
      if (!room.exits?.[exit] && !room.blocked?.[exit]) {
        problems.push(`${roomId} alias “${word}” points at ${exit}, which is not one of its exits or blocked exits.`);
      }
    }
    for (const word of room.called ?? []) {
      if (word !== normalizePlace(word)) {
        problems.push(`${roomId} is called “${word}”. Write it in lowercase, without “the”, “to” or punctuation.`);
      }
    }
    if (room.parking !== undefined && !['near', 'opposite', 'both', 'ferrari'].includes(room.parking)) {
      problems.push(`${roomId} has parking “${room.parking}”. Use near, opposite, both or ferrari.`);
    }
    // A parked car blocks the way along one side, between the two ends of the
    // stretch, so the stretch has to be a straight one with nothing else
    // leaving it.
    if (room.parking !== undefined) {
      const ends = Object.keys(room.exits ?? {});
      if (!room.road || room.sideExits || ends.length !== 2 || opposite[ends[0] as Direction] !== ends[1]) {
        problems.push(`${roomId} has parking, so it needs a road, two exits opposite each other, and no sideExits.`);
      }
    }
    for (const item of room.items ?? []) {
      if (!(item in portable)) {
        problems.push(`${roomId} holds “${item}”, which content/objects.yaml doesn’t describe.`);
      } else if (placed.has(item) && !(portable as Record<string, { endless?: boolean }>)[item].endless) {
        problems.push(`“${item}” is placed in both ${placed.get(item)} and ${roomId}.`);
      }
      placed.set(item, roomId);
    }
  }
  for (const [item, { droppedByDogen, cornerToy, porchTreasure, fromQuest }] of Object.entries(portable)) {
    if (droppedByDogen && placed.has(item)) {
      problems.push(`“${item}” is placed in ${placed.get(item)}, but it isn’t anywhere until Dogen drops it.`);
    }
    if (cornerToy && placed.has(item)) {
      problems.push(`“${item}” is placed in ${placed.get(item)}, but corner.yaml says where it can be.`);
    }
    if (porchTreasure && placed.has(item)) {
      problems.push(`“${item}” is placed in ${placed.get(item)}, but it only turns up on the porch.`);
    }
    if (fromQuest && placed.has(item)) {
      problems.push(`“${item}” is placed in ${placed.get(item)}, but it only turns up in a quest.`);
    }
    if (!placed.has(item) && !droppedByDogen && !cornerToy && !porchTreasure && !fromQuest) {
      problems.push(`“${item}” isn’t placed in any room. Add it to a room’s items.`);
    }
  }
  if (problems.length) {
    throw new Error(`content/rooms.yaml has problems:\n${problems.join('\n')}`);
  }
  const rooms = {} as Record<RoomId, Room>;
  for (const [roomId, room] of Object.entries(source)) {
    rooms[roomId as RoomId] = {
      exits: (room.exits ?? {}) as Room['exits'],
      blocked: room.blocked ?? {},
      aliases: (room.aliases ?? {}) as Room['aliases'],
      placeWords: [normalizePlace(room.name ?? ''), ...(room.called ?? [])].filter(Boolean).map(words => words.split(' ')),
      parking: room.parking as Parking | undefined,
      items: (room.items ?? []) as PortableName[],
      road: room.road as RoadId | undefined,
      sideExits: (room.sideExits ?? {}) as Room['sideExits'],
      exitsFromSide: (room.exitsFromSide ?? {}) as Room['exitsFromSide'],
      sideNames: room.sideNames ?? {},
      sideText: room.sideText ?? {},
      singleTrack: room.singleTrack ?? false,
      crossings: (room.crossings ?? {}) as Room['crossings'],
      mapSides: (room.mapSides ?? {}) as Room['mapSides'],
      mapLining: (room.mapLining ?? {}) as Room['mapLining'],
      mapGaps: (room.mapGaps ?? {}) as Room['mapGaps'],
      mapObstacles: (room.mapObstacles ?? {}) as Room['mapObstacles'],
      mapSpan: (room.mapSpan ?? {}) as Room['mapSpan'],
      mapOnward: (room.mapOnward ?? []) as Direction[],
      mapAt: room.mapAt as RoomId | undefined,
    };
  }
  return rooms;
}

const rooms = loadMap();

// Rooms the minimap draws together as one picture, such as the player's
// house with its driveway. See mapPictures in content/rooms.yaml.
type MapPicture = {
  top: number;
  left?: number;
  drawing: string[];
  rooms: Partial<Record<RoomId, { square: [number, number]; at: [number, number] }>>;
};
type PictureSource = Record<string, { top: number; left?: number; drawing: string[]; rooms: Record<string, { square: number[]; at: number[] }> }>;

// Exported so the tests can check that a broken edit is caught.
export function loadPictures(source: PictureSource = roomContent.mapPictures, roomIds: readonly string[] = Object.keys(rooms)): MapPicture[] {
  const problems: string[] = [];
  const drawn = new Set<string>();
  for (const [name, picture] of Object.entries(source)) {
    if (Object.values(picture.rooms)[0]?.square.join() !== '0,0') {
      problems.push(`Map picture ${name} needs its first room at square [0, 0].`);
    }
    for (const [roomId, { square, at }] of Object.entries(picture.rooms)) {
      if (!roomIds.includes(roomId)) {
        problems.push(`Map picture ${name} shows “${roomId}”, which is not a room.`);
      }
      if (drawn.has(roomId)) {
        problems.push(`${roomId} is in the map pictures twice.`);
      }
      drawn.add(roomId);
      if (square.length !== 2 || at.length !== 2 || [...(picture.drawing[at[1]] ?? '')][at[0]] === undefined) {
        problems.push(`Map picture ${name} needs a square for ${roomId}, and an “at” inside the drawing.`);
      }
    }
  }
  if (problems.length) {
    throw new Error(`content/rooms.yaml has problems:\n${problems.join('\n')}`);
  }
  return Object.values(source) as MapPicture[];
}

const pictures = loadPictures();
const roads = roomContent.roads as Record<RoadId, Road>;

// Objects come from content/objects.yaml. Portable things can be taken;
// scenery can only be looked at, from the rooms it lists under seenFrom.
// A word that named two objects in the same place would make `examine`
// ambiguous, so the check refuses it.
type ObjectSource = {
  portable: Record<string, { aliases?: string[]; sharesWord?: string; mapMark?: { mark: string; at: number[] }; inventoryLabel: string }>;
  scenery: Record<string, {
    aliases?: string[]; seenFrom?: string[]; detail?: string;
    hangable?: boolean; hangText?: string; hangingText?: string; takeBackText?: string;
  }>;
};

// A hangable thing carries the lines the leash needs there: the reply to
// hanging it, what `look` shows while it hangs, and the reply to taking it.
type Scenery = {
  name: string;
  words: readonly string[];
  seenFrom: readonly RoomId[];
  detail: string;
  hang?: { text: string; hangingText: string; takeBackText: string };
};

// Exported so the tests can check that a broken edit is caught.
export function loadScenery(source: ObjectSource = objectContent, roomIds: readonly string[] = Object.keys(rooms)): Scenery[] {
  const problems: string[] = [];
  // Portable things travel with the player, so their words are claimed
  // everywhere. Scenery claims its words only in the rooms it is seen from.
  const named = new Map<string, string>();
  function claim(word: string, object: string, where = '') {
    const other = named.get(word) ?? named.get(`${word}@${where}`);
    if (other && other !== object) {
      problems.push(`“${word}” names both ${other} and ${object}${where && ` in ${where}`}.`);
    }
    named.set(where ? `${word}@${where}` : word, object);
  }
  for (const [name, item] of Object.entries(source.portable)) {
    for (const word of [name, ...(item.aliases ?? [])]) {
      claim(word, name);
    }
    if (item.sharesWord && !Object.entries(source.portable).some(([other, { aliases = [] }]) => other !== name && [other, ...aliases].includes(item.sharesWord!))) {
      problems.push(`${name} shares the word “${item.sharesWord}”, which names no other portable thing.`);
    }
    const { mark, at } = item.mapMark ?? {};
    if (item.mapMark && ([...(mark ?? '')].length !== 1 || at?.length !== 2 || !at.every(spot => Number.isInteger(spot) && spot >= 0))) {
      problems.push(`${name} has a mapMark that doesn’t fit. Use one character for mark, and at: [characters across, lines down].`);
    }
  }
  for (const [name, item] of Object.entries(source.scenery)) {
    for (const word of [name, ...(item.aliases ?? [])]) {
      for (const roomId of item.seenFrom ?? []) {
        claim(word, name, roomId);
      }
    }
    if (!item.seenFrom?.length) {
      problems.push(`${name} has no seenFrom rooms, so nobody can look at it.`);
    }
    for (const roomId of item.seenFrom ?? []) {
      if (!roomIds.includes(roomId)) {
        problems.push(`${name} is seen from “${roomId}”, which is not a room.`);
      }
    }
    if (!item.detail) {
      problems.push(`${name} has no detail for “look at”.`);
    }
    if (!item.hangable && (item.hangText || item.hangingText || item.takeBackText)) {
      problems.push(`${name} has leash text but is not marked hangable.`);
    }
  }
  if (problems.length) {
    throw new Error(`content/objects.yaml has problems:\n${problems.join('\n')}`);
  }
  return Object.entries(source.scenery).map(([name, item]) => ({
    name,
    words: [name, ...(item.aliases ?? [])],
    seenFrom: item.seenFrom as RoomId[],
    detail: item.detail!,
    hang: item.hangable ? {
      text: item.hangText ?? `You hang the leash on the ${name}.`,
      hangingText: item.hangingText ?? `The leash hangs on the ${name}.`,
      takeBackText: item.takeBackText ?? `You take the leash off the ${name}.`,
    } : undefined,
  }));
}

const scenery = loadScenery();

// Sightings come from content/sightings.yaml. Check the rooms they name and
// the numbers they use, the same way loadMap checks the map.
// A sighting's `examine`: what each name shows. The JSON's type leaves a
// name another sighting uses as undefined here.
type Examine = Record<string, string | undefined>;

type SightingSource = {
  neighbors: { room: string; chance: number; text: string; examine?: Examine; lungeFrom?: string }[];
  wildlife: { stops: string[]; daytime: string[] };
  trumpet: { examine?: Examine };
};

type Sightings = {
  neighbors: { room: RoomId; chance: number; text: string; examine?: Examine; lungeFrom?: string }[];
  wildlife: { stops: RoomId[]; daytime: string[] };
};

// Exported so the tests can check that a broken edit is caught.
export function loadSightings(source: SightingSource = sightingContent, roomIds: readonly string[] = Object.keys(rooms)): Sightings {
  const problems: string[] = [];
  function checkRoom(roomId: string, what: string) {
    if (!roomIds.includes(roomId)) {
      problems.push(`${what} names “${roomId}”, which is not a room.`);
    }
  }
  function checkExamine(examine: Examine | undefined, what: string) {
    for (const [name, detail] of Object.entries(examine ?? {})) {
      if (!detail) {
        problems.push(`${what} has no detail for examining “${name}”.`);
      }
    }
  }
  const { neighbors, wildlife } = source;
  for (const [index, neighbor] of neighbors.entries()) {
    const what = `Neighbor sighting ${index + 1} (“${neighbor.text?.slice(0, 30)}…”)`;
    checkRoom(neighbor.room, what);
    if (typeof neighbor.chance !== 'number' || !(neighbor.chance > 0 && neighbor.chance <= 1)) {
      problems.push(`${what} has chance ${neighbor.chance}. Use a number above 0 and up to 1.`);
    }
    if (!neighbor.text) {
      problems.push(`Neighbor sighting ${index + 1} has no text.`);
    }
    if (neighbor.lungeFrom !== undefined && !sidesOf(neighbor.room).includes(neighbor.lungeFrom)) {
      problems.push(`${what} has lungeFrom “${neighbor.lungeFrom}”, which is not a side of the road there.`);
    }
    checkExamine(neighbor.examine, what);
  }
  checkExamine(source.trumpet.examine, 'trumpet');
  wildlife.stops.forEach(roomId => checkRoom(roomId, 'wildlife'));
  if (!wildlife.stops.length || !wildlife.daytime.length) {
    problems.push('wildlife needs at least one stop and one daytime animal.');
  }
  if (problems.length) {
    throw new Error(`content/sightings.yaml has problems:\n${problems.join('\n')}`);
  }
  return source as Sightings;
}

// The sides of the road a room has: none off the roads or on single track.
function sidesOf(roomId: string): string[] {
  const room = rooms[roomId as RoomId];
  return room?.road && !room.singleTrack ? Object.keys(roads[room.road].sides) : [];
}

const sightings = loadSightings();

// The three big dogs on the corner, whoever yells at them, and their lost toy,
// from content/corner.yaml.
type Toy = { toy: string; words?: string[]; look: string; tag: string };
type CornerSource = Omit<typeof cornerContent, 'heardFrom' | 'fence' | 'tooScared' | 'breeds' | 'toys' | 'toyRooms'> & {
  heardFrom: string[];
  fence: Record<string, string | undefined>;
  tooScared: Record<string, string | undefined>;
  breeds: Record<string, string>;
  toys: Toy[];
  toyRooms: string[];
};
type Corner = CornerSource & { heardFrom: RoomId[]; tooScared: Partial<Record<RoomId, Exit>>; toyRooms: RoomId[] };

// Exported so the tests can check that a broken edit is caught.
export function loadCorner(source: CornerSource = cornerContent): Corner {
  const problems: string[] = [];
  const { heardFrom, fence, tooScared, breeds, names, yells, praise, toys, toyRooms } = source;
  for (const [what, roomIds] of Object.entries({ heardFrom, fence: Object.keys(fence), tooScared: Object.keys(tooScared), toyRooms })) {
    roomIds.filter(roomId => !(roomId in rooms)).forEach(roomId => problems.push(`${what} names “${roomId}”, which is not a room.`));
  }
  for (const [roomId, side] of Object.entries(fence)) {
    if (!sidesOf(roomId).includes(side!)) {
      problems.push(`fence is on side “${side}” of ${roomId}, which is not a side of the road there.`);
    }
  }
  for (const [roomId, exit] of Object.entries(tooScared)) {
    if (!rooms[roomId as RoomId]?.exits[exit as Exit]) {
      problems.push(`tooScared stops Dogen going ${exit} from ${roomId}, which is not an exit there.`);
    }
  }
  if (Object.keys(breeds).length < 3) {
    problems.push('breeds needs at least three.');
  }
  for (const [what, list] of Object.entries({ names, yells, praise, toys, toyRooms })) {
    if (!list.length) {
      problems.push(`${what} needs at least one entry.`);
    }
  }
  if (!source.barking.includes('{dogs}')) {
    problems.push('barking needs {dogs} where the breeds go.');
  }
  if (!source.yelling.includes('{name}') || !source.yelling.includes('{line}')) {
    problems.push('yelling needs {name} and {line}.');
  }
  for (const { toy, look, tag } of toys) {
    if (!/^an? /.test(toy) || !look || !tag?.includes('{name}')) {
      problems.push(`The toy “${toy}” needs to start with a or an, and needs a look, and a tag with {name}.`);
    }
  }
  if (problems.length) {
    throw new Error(`content/corner.yaml has problems:\n${problems.join('\n')}`);
  }
  return source as Corner;
}

const corner = loadCorner();

// The chickens at 001 Lotus Lane and their coop, from content/chickens.yaml.
type ChickenSource = typeof chickenContent;
const coopRoom: RoomId = 'coop';

// Exported so the tests can check that a broken edit is caught.
export function loadChickens(source: ChickenSource = chickenContent): ChickenSource & { item: PortableName } {
  const problems: string[] = [];
  if (!(source.item in objectContent.portable)) {
    problems.push(`item is “${source.item}”, which is not a portable thing.`);
  }
  const drawing = pictures.find(picture => picture.rooms[coopRoom])?.drawing.join('') ?? '';
  if (!source.mapMarks || ![...source.mapMarks].every(mark => drawing.includes(mark))) {
    problems.push('mapMarks has characters that the coop’s picture in rooms.yaml doesn’t.');
  }
  if (problems.length) {
    throw new Error(`content/chickens.yaml has problems:\n${problems.join('\n')}`);
  }
  return source as ChickenSource & { item: PortableName };
}

const chickens = loadChickens();

// The neighbor at 014 who needs an egg, from content/egg.yaml. He's the one who
// doesn't like dogs, so poop.yaml says where he lives.
type EggSource = Omit<typeof eggContent, 'heardFrom'> & { heardFrom: Partial<Record<string, string>> };

// Exported so the tests can check that a broken edit is caught.
export function loadEgg(source: EggSource = eggContent): EggSource & { item: PortableName; gift: PortableName } {
  const problems = questItemProblems(source);
  if (!source.closeCalls.length) {
    problems.push('closeCalls needs at least one line.');
  }
  if (!source.lines.length || !Object.values(source.mutter).every(text => text.includes('{line}'))) {
    problems.push('mutter needs {line} in each of its texts, and at least one of lines.');
  }
  for (const [roomId, way] of Object.entries(source.heardFrom)) {
    if (rooms[roomId as RoomId]?.exits[way as Exit] !== poopContent.dislikesDogs.room) {
      problems.push(`heardFrom says his house is ${way} of “${roomId}”, but no exit there leads to it.`);
    }
  }
  if (problems.length) {
    throw new Error(`content/egg.yaml has problems:\n${problems.join('\n')}`);
  }
  return source as EggSource & { item: PortableName; gift: PortableName };
}

// What someone wants, and what they give for it, if anything.
function questItemProblems(source: { item: string; gift?: string }): string[] {
  const portable: Record<string, { inventoryLabel: string; fromQuest?: boolean }> = objectContent.portable;
  return (['item', 'gift'] as const).filter(what => source[what] !== undefined && !portable[source[what]]?.fromQuest)
    .map(what => `${what} is “${source[what]}”, which objects.yaml doesn’t mark fromQuest.`);
}

const egg = loadEgg();

// Bill, who has locked himself out of his Ferrari, from content/ferrari.yaml.
type FerrariSource = typeof ferrariContent;

// Exported so the tests can check that a broken edit is caught.
export function loadFerrari(source: FerrariSource = ferrariContent): FerrariSource & { item: PortableName; room: RoomId } {
  const problems = questItemProblems(source);
  if (!sidesOf(source.room).includes(source.side)) {
    problems.push(`Bill is on side “${source.side}” of “${source.room}”, which is not a side of a road there.`);
  }
  if (problems.length) {
    throw new Error(`content/ferrari.yaml has problems:\n${problems.join('\n')}`);
  }
  return source as FerrariSource & { item: PortableName; room: RoomId };
}

const ferrari = loadFerrari();

// The fog that Dogen leads the player home through, from content/fog.yaml.
type FogPlace = {
  room: string; arrive: string; here: string; listen: string;
  holds?: { doing: string; wont: string; lines: string[] };
  bin?: boolean;
};
type FogSource = Omit<typeof fogContent, 'loop' | 'places'> & { loop: string[]; places: FogPlace[] };
type Fog = Omit<FogSource, 'loop' | 'places'> & { loop: RoomId[]; places: (FogPlace & { room: RoomId })[] };

// Exported so the tests can check that a broken edit is caught.
export function loadFog(source: FogSource = fogContent): Fog {
  const problems: string[] = [];
  const { loop, places } = source;
  if (loop[0] !== ferrari.room || loop.at(-1) !== 'street') {
    problems.push(`loop goes from “${loop[0]}” to “${loop.at(-1)}”. It starts where Bill is and ends at street.`);
  }
  loop.forEach((roomId, i) => {
    if (!rooms[roomId as RoomId]) {
      problems.push(`loop has “${roomId}”, which is not a room.`);
    } else if (i && !Object.values(rooms[loop[i - 1] as RoomId]?.exits ?? {}).includes(roomId as RoomId)) {
      problems.push(`loop goes from “${loop[i - 1]}” to “${roomId}”, but no exit does.`);
    }
  });
  places.forEach(({ room, arrive, here, listen, holds }, i) => {
    if (loop.indexOf(room) <= (i ? loop.indexOf(places[i - 1].room) : 0)) {
      problems.push(`places has “${room}”, which is not further along the loop than the one before.`);
    }
    if (!arrive || !here || !listen || (holds && !(holds.doing && holds.wont && holds.lines.length))) {
      problems.push(`The place at “${room}” needs arrive, here and listen, and holds needs doing, wont and lines.`);
    }
  });
  for (const [name, lines] of Object.entries({ places, lost: source.lost, waits: source.waits })) {
    if (!lines.length) {
      problems.push(`${name} needs at least one entry.`);
    }
  }
  if (problems.length) {
    throw new Error(`content/fog.yaml has problems:\n${problems.join('\n')}`);
  }
  return source as unknown as Fog;
}

const fogRules = loadFog();

// What each quest leaves on the front porch, from content/porch.yaml.
type Quest = keyof typeof porchContent.treasures;
type PorchSource = { treasures: Record<string, string[]>; seenFrom: string[]; waiting: string };

// Exported so the tests can check that a broken edit is caught.
export function loadPorch(source: PorchSource = porchContent, portable: Record<string, { inventoryLabel: string; porchTreasure?: boolean }> = objectContent.portable) {
  const problems: string[] = [];
  const listed = Object.values(source.treasures).flat();
  listed.filter(item => !portable[item]?.porchTreasure)
    .forEach(item => problems.push(`treasures lists “${item}”, which objects.yaml doesn’t mark porchTreasure.`));
  Object.keys(portable).filter(item => portable[item].porchTreasure && !listed.includes(item))
    .forEach(item => problems.push(`“${item}” is a porchTreasure, but no quest leaves it.`));
  source.seenFrom.filter(roomId => !(roomId in rooms)).forEach(roomId => problems.push(`seenFrom names “${roomId}”, which is not a room.`));
  if (problems.length) {
    throw new Error(`content/porch.yaml has problems:\n${problems.join('\n')}`);
  }
  return source as { treasures: Record<Quest, PortableName[]>; seenFrom: RoomId[]; waiting: string };
}

const porch = loadPorch();
const porchTreasures = Object.values(porch.treasures).flat();

// Who else is out, and where they go, comes from content/npcs.yaml. Each route
// is a line of rooms they go along, back and forth. Past an end with a
// direction they carry on out of the neighborhood for a while; at an end
// without one they turn around.
type RouteName = keyof typeof npcContent.routes;
type NpcRoute = { rooms: RoomId[]; before?: Direction; after?: Direction };
export type NpcKind = keyof typeof npcContent.kinds;
type NpcSource = {
  out: number;
  freakouts: Record<string, number>;
  hats: string[];
  kinds: Record<string, {
    reaction: string;
    who: string;
    walker?: boolean;
    mark: string;
    weight?: number;
    routes?: string[];
    words?: string[];
    detail: string;
  }>;
  awayTurns: number;
  calmingTurns: number;
  calming: Record<string, string[]>;
  arriving: Record<string, string | undefined>;
  routes: Record<string, { rooms: string[]; before?: string; after?: string }>;
};
type KindInfo = Omit<NpcSource['kinds'][string], 'reaction' | 'routes'> & { reaction: 'freakout' | 'ignore'; routes?: RouteName[] };

// The compass direction from one room to the next.
function directionTo(from: RoomId, to: RoomId): Direction | undefined {
  return compass.find(direction => rooms[from].exits[direction] === to);
}

// Exported so the tests can check that a broken edit is caught.
export function loadNpcs(source: NpcSource = npcContent): { routes: Record<RouteName, NpcRoute>; kinds: Record<NpcKind, KindInfo> } {
  const problems: string[] = [];
  if (!Number.isInteger(source.out) || source.out < 2) {
    problems.push(`out is ${source.out}. Use a whole number, 2 or more.`);
  }
  if (!source.hats.length) {
    problems.push('hats needs at least one hat.');
  }
  for (const [name, kind] of Object.entries(source.kinds)) {
    if (kind.reaction !== 'freakout' && kind.reaction !== 'ignore') {
      problems.push(`${name} has reaction “${kind.reaction}”. Use freakout or ignore.`);
    }
    if (!/^an? /.test(kind.who)) {
      problems.push(`${name} has who “${kind.who}”. Start it with a or an.`);
    }
    if (!kind.detail) {
      problems.push(`${name} has no detail for examining it.`);
    }
    if ([...(kind.mark ?? '')].length !== 1) {
      problems.push(`${name} has mark “${kind.mark}”. Use one character.`);
    }
    if (kind.weight !== undefined && !(kind.weight > 0)) {
      problems.push(`${name} has weight ${kind.weight}. Use a number above 0.`);
    }
    if (kind.routes && !kind.routes.length) {
      problems.push(`${name} has no routes. List one, or leave routes out for all of them.`);
    }
    kind.routes?.filter(route => !(route in source.routes))
      .forEach(route => problems.push(`${name} takes route “${route}”, which is not listed under routes.`));
  }
  const counts = Object.keys(source.freakouts).map(Number);
  if (!counts.length || counts.some(count => !Number.isInteger(count) || count < 1) || Object.values(source.freakouts).some(weight => !(weight > 0))) {
    problems.push('freakouts needs whole numbers of 1 or more, each with how often it comes up, above 0.');
  }
  const kinds = Object.values(source.kinds);
  const most = Math.max(...counts);
  if (kinds.filter(kind => kind.reaction === 'freakout').length < most) {
    problems.push(`kinds needs at least ${most} with reaction freakout, as many as can be out.`);
  }
  if (kinds.filter(kind => kind.reaction === 'ignore').length < source.out - 1) {
    problems.push(`kinds needs at least ${source.out - 1} with reaction ignore, as many as can be out.`);
  }
  if (!kinds.some(kind => kind.reaction === 'freakout' && !kind.routes)) {
    problems.push('kinds needs one with reaction freakout that takes every route, so every walk can meet one.');
  }
  if (!Number.isInteger(source.awayTurns) || source.awayTurns < 1) {
    problems.push(`awayTurns is ${source.awayTurns}. Use a whole number of turns, 1 or more.`);
  }
  if (!Number.isInteger(source.calmingTurns) || source.calmingTurns < 0) {
    problems.push(`calmingTurns is ${source.calmingTurns}. Use a whole number of turns, 0 or more.`);
  }
  const calmingCounts = Object.keys(source.calming).length;
  for (let left = 1; left <= Math.max(calmingCounts, 1); left++) {
    if (!source.calming[left]?.length) {
      problems.push(`calming has no line for when ${left} turns are left. List every count from 1 up, without gaps.`);
    }
  }
  for (const [name, route] of Object.entries(source.routes)) {
    if (route.rooms.length < 2) {
      problems.push(`Route ${name} needs at least two rooms.`);
    }
    const unknown = route.rooms.filter(roomId => !(roomId in rooms));
    unknown.forEach(roomId => problems.push(`Route ${name} goes through “${roomId}”, which is not a room.`));
    if (!unknown.length) {
      (route.rooms as RoomId[]).slice(1).forEach((roomId, i) => {
        const last = route.rooms[i] as RoomId;
        if (!directionTo(last, roomId) || !directionTo(roomId, last)) {
          problems.push(`Route ${name} goes from ${last} to ${roomId}, which is not next door by compass.`);
        }
      });
    }
    for (const direction of [route.before, route.after]) {
      if (direction !== undefined && (!compass.includes(direction as Direction) || !source.arriving[direction])) {
        problems.push(`Route ${name} carries on “${direction}”. Use a compass direction with a line under arriving.`);
      }
    }
  }
  if (problems.length) {
    throw new Error(`content/npcs.yaml has problems:\n${problems.join('\n')}`);
  }
  return { routes: source.routes, kinds: source.kinds } as ReturnType<typeof loadNpcs>;
}

const { routes: npcRoutes, kinds: npcKinds } = loadNpcs();
const routeNames = Object.keys(npcRoutes) as RouteName[];

// The lines for a turn spent calming Dogen, by how many are left counting this
// one. The highest count listed covers any above it.
function calmingLines(left: number): string[] {
  const lines: Record<string, string[]> = npcContent.calming;
  return lines[Math.min(left, Object.keys(lines).length)];
}

// The off-leash dog whose owner calls “He’s friendly!”, from
// content/friendly.yaml. Exported so the tests can check that a broken edit is
// caught.
export function loadFriendly(source: typeof friendlyContent = friendlyContent): typeof friendlyContent {
  const problems: string[] = [];
  const [least, most] = source.after;
  if (source.after.length !== 2 || !source.after.every(Number.isInteger) || least < 1 || most < least) {
    problems.push('after needs two whole numbers, 1 or more, with the larger one last.');
  }
  for (const name of ['calls', 'answers'] as const) {
    if (!source[name].length) {
      problems.push(`${name} needs at least one line.`);
    }
  }
  if ([...source.mark].length !== 1) {
    problems.push(`mark is “${source.mark}”. Use one character.`);
  }
  if (problems.length) {
    throw new Error(`content/friendly.yaml has problems:\n${problems.join('\n')}`);
  }
  return source;
}

const friendly = loadFriendly();

// How likely a car is on each stretch that can have one, and across from the
// Ferrari. Low enough that a walk has a few cars, not a street full (Mike,
// 2026-12-22).
const CAR_CHANCE = 0.2;
const CAR_ACROSS_CHANCE = 0.2;

// How many stops away the player can see someone.
const NPC_VIEW = 2;

// How upset Dogen can get. 0 is the calmest (Mike, 2026-12-23).
export const MAX_MOOD = 10;

// The title bar has a word for every mood, Dogen's and the player's.
function checkMoods(moods: string[], problems: string[]): void {
  if (moods.length !== MAX_MOOD + 1 || moods.some(word => !word)) {
    problems.push(`moods has ${moods.length} words. Use one for each mood from 0 to ${MAX_MOOD}.`);
  }
}

// What's outside when the front door opens before Dogen is on the leash.
type Outside = keyof typeof dogenContent.door.outside;
const outsideKinds: readonly Outside[] = ['nothing', 'vehicle', 'animal'];
// What there is to sniff in a room, by side of the road, or under `any`.
type SniffSpots = Record<string, Record<string, string[]>>;
type DogenSource = Pick<typeof dogenContent, 'visitor' | 'moods' | 'distract' | 'give' | 'box'> & {
  door: Omit<typeof dogenContent.door, 'outside'> & { outside: Record<string, number> };
  stops: Omit<typeof dogenContent.stops, 'sniff'> & {
    sniff: Omit<typeof dogenContent.stops.sniff, 'spots'> & { spots: SniffSpots };
  };
};

// While Dogen is stopped, only waiting gets him moving again (Mike,
// 2026-12-22), or sometimes a waved stick (Mike, 2026-12-24). A stop is a list
// of beats. The first `line` is read as he stops, each turn of waiting goes on
// to the next beat, and after the last one the player reads `done` and he walks again. `doing` is what he's up to
// in the description, and `wont` answers whatever the player tries instead
// of waiting. `then` runs when the beat comes up, for what comes of it.
// `things` can be examined while he's stopped.
type Beat = { line: string; doing: string; wont: string; marks?: boolean; then?: () => string[] };
// `after` runs once he's done, unless something cut the stop short.
type StopKind = 'sniff' | 'lizard' | 'snake' | 'salamander' | 'stick';
type Stop = { kind: StopKind; beats: Beat[]; done: string; things: Examinable[]; sniffs?: string; waved?: boolean };

// Exported so the tests can check that a broken edit is caught.
export function loadDogen(source: DogenSource = dogenContent): void {
  const problems: string[] = [];
  const { door, visitor, stops, give } = source;
  checkMoods(source.moods, problems);
  if (!Number.isInteger(give.treatCalms) || give.treatCalms < 0) {
    problems.push(`give.treatCalms is ${give.treatCalms}. Use a whole number, 0 or more.`);
  }
  if (!Number.isInteger(source.box.calms) || source.box.calms < 0) {
    problems.push(`box.calms is ${source.box.calms}. Use a whole number, 0 or more.`);
  }
  if (!(source.box.room in rooms)) {
    problems.push(`box.room is “${source.box.room}”, which is not a room.`);
  }
  if (!Number.isInteger(give.calms) || give.calms < 0) {
    problems.push(`give.calms is ${give.calms}. Use a whole number, 0 or more.`);
  }
  if (!(give.averts >= 0 && give.averts <= 1)) {
    problems.push(`give.averts is ${give.averts}. Use a chance from 0 to 1.`);
  }
  if (Object.keys(door.outside).sort().join() !== [...outsideKinds].sort().join() || Object.values(door.outside).some(weight => !(weight > 0))) {
    problems.push(`door.outside needs ${outsideKinds.join(', ')}, each with how often it comes up, above 0.`);
  }
  if (!door.vehicles.length || !door.vehicle.includes('{vehicle}')) {
    problems.push('door needs at least one of vehicles, and {vehicle} in the vehicle line.');
  }
  if (!door.animals.length || !door.animal.includes('{animal}') || !visitor.includes('{animal}')) {
    problems.push('door needs at least one of animals, and {animal} in the animal and visitor lines.');
  }
  if (!Number.isInteger(door.calmingTurns) || door.calmingTurns < 1) {
    problems.push(`door.calmingTurns is ${door.calmingTurns}. Use a whole number of turns, 1 or more.`);
  }
  const chances = { 'stops.chance': stops.chance, 'stops.freshChance': stops.freshChance, 'sniff.marks': stops.sniff.marks, 'sniff.sniffsAgain': stops.sniff.sniffsAgain, 'sniff.dislikesDogs': stops.sniff.dislikesDogs, 'distract.stickWorks': source.distract.stickWorks };
  for (const [name, chance] of Object.entries(chances)) {
    if (!(chance >= 0 && chance <= 1)) {
      problems.push(`${name} is ${chance}. Use a number from 0 to 1.`);
    }
  }
  const ranges = {
    sniff: [stops.sniff.least, stops.sniff.most],
    lizard: [stops.lizard.least, stops.lizard.most],
    snake: [stops.snake.least, stops.snake.most],
    salamander: [stops.salamander.least, stops.salamander.most],
    stick: [stops.stick.least, stops.stick.most],
    'stick.after': stops.stick.after,
  };
  for (const [name, [least, most]] of Object.entries(ranges)) {
    if (!Number.isInteger(least) || !Number.isInteger(most) || least < 1 || most < least) {
      problems.push(`${name} goes from ${least} to ${most}. Use whole numbers, 1 or more, the smaller one first.`);
    }
  }
  for (const [name, { more }] of Object.entries({ sniff: stops.sniff, lizard: stops.lizard, snake: stops.snake, salamander: stops.salamander, stick: stops.stick })) {
    if (!more.length) {
      problems.push(`${name} needs at least one line under more.`);
    }
  }
  if ([stops.sniff, stops.lizard, stops.snake].some(({ weight }) => !(weight > 0))) {
    problems.push('sniff, lizard and snake each need a weight above 0.');
  }
  for (const roomId of [...stops.lizard.rooms, ...stops.snake.rooms, stops.salamander.room, ...Object.keys(stops.sniff.spots)]) {
    if (!(roomId in rooms)) {
      problems.push(`stops names “${roomId}”, which is not a room.`);
    }
  }
  for (const [roomId, sides] of Object.entries(stops.sniff.spots)) {
    for (const [side, things] of Object.entries(sides)) {
      if (side !== 'any' && !sidesOf(roomId).includes(side)) {
        problems.push(`${roomId} has something to sniff on side “${side}”. Use ${['any', ...sidesOf(roomId)].join(', ')}.`);
      }
      things.filter(thing => !/^(?:an?|the) /.test(thing))
        .forEach(thing => problems.push(`${roomId} has “${thing}” to sniff. Start it with a, an or the.`));
    }
  }
  if (problems.length) {
    throw new Error(`content/dogen.yaml has problems:\n${problems.join('\n')}`);
  }
}

loadDogen();

type PlayerSource = { limit: number; changes: Record<string, number>; times: Record<string, number>; rubsOff: number; moods: string[]; feelings: Record<string, string> };

// Exported so the tests can check that a broken edit is caught.
export function loadPlayer(source: PlayerSource = playerContent): void {
  const problems: string[] = [];
  const { limit, changes, times, rubsOff, feelings } = source;
  checkMoods(source.moods, problems);
  for (const [name, value] of Object.entries({ limit, rubsOff })) {
    if (!Number.isInteger(value) || value < 1) {
      problems.push(`${name} is ${value}. Use a whole number, 1 or more.`);
    }
  }
  for (const [name, value] of Object.entries(changes)) {
    if (!Number.isInteger(value)) {
      problems.push(`changes.${name} is ${value}. Use a whole number.`);
    }
  }
  for (const [name, value] of Object.entries(times)) {
    if (!Number.isInteger(value) || value < 0 || !(name in changes)) {
      problems.push(`times.${name} is ${value}. Use a whole number, 0 or more, for something listed under changes.`);
    }
  }
  if (!feelings[0] || Object.keys(feelings).some(from => !/^\d+$/.test(from))) {
    problems.push('feelings needs a line for 0, and whole numbers for the rest.');
  }
  if (problems.length) {
    throw new Error(`content/player.yaml has problems:\n${problems.join('\n')}`);
  }
}

loadPlayer();

// How the player feels at this mood: the line for the highest one reached.
function feeling(mood: number): string {
  const lines: Record<string, string> = playerContent.feelings;
  return lines[Math.max(...Object.keys(lines).map(Number).filter(from => from <= mood))];
}

// Where Dogen poops and what the neighbors say, from content/poop.yaml.
type PoopSource = Omit<typeof poopContent, 'homes' | 'elsewhere'> & {
  homes: Record<string, Record<string, string>>;
  elsewhere: Record<string, string>;
};

// Exported so the tests can check that a broken edit is caught.
export function loadPoop(source: PoopSource = poopContent): PoopSource {
  const problems: string[] = [];
  for (const name of ['first', 'second'] as const) {
    const [least, most] = source[name];
    if (source[name].length !== 2 || !Number.isInteger(least) || !Number.isInteger(most) || least < 1 || most < least) {
      problems.push(`${name} is [${source[name].join(', ')}]. Use two whole numbers of turns, at least and at most.`);
    }
  }
  for (const name of ['twice', 'bagFails'] as const) {
    if (!(source[name] >= 0 && source[name] <= 1)) {
      problems.push(`${name} is ${source[name]}. Use a number from 0 to 1.`);
    }
  }
  if (!source.chide.length) {
    problems.push('chide needs at least one line.');
  }
  for (const roomId of [...source.never, ...Object.keys(source.elsewhere)]) {
    if (!(roomId in rooms)) {
      problems.push(`“${roomId}” is not a room.`);
    }
  }
  for (const [roomId, sides] of Object.entries(source.homes)) {
    for (const side of Object.keys(sides)) {
      if (!sidesOf(roomId).includes(side)) {
        problems.push(`homes has “${roomId}” ${side}, which is not a side of a road there.`);
      }
    }
  }
  // Every place he can go has to be one the neighbor at home can describe.
  for (const [roomId, room] of Object.entries(rooms)) {
    if (room.road && room.road !== 'trail' && !source.never.includes(roomId) && !source.elsewhere[roomId] && sidesOf(roomId).some(side => !room.sideNames[side])) {
      problems.push(`${roomId} needs a line under elsewhere, or a name for each side in rooms.yaml.`);
    }
  }
  const { room, side, mood } = source.dislikesDogs;
  if (!source.homes[room]?.[side]) {
    problems.push(`dislikesDogs lives at “${room}” ${side}, which is not one of homes.`);
  }
  if (!Number.isInteger(mood) || mood < 1 || mood > MAX_MOOD) {
    problems.push(`dislikesDogs.mood is ${mood}. Use a whole number from 1 to ${MAX_MOOD}.`);
  }
  if (problems.length) {
    throw new Error(`content/poop.yaml has problems:\n${problems.join('\n')}`);
  }
  return source;
}

const poopRules = loadPoop();

// Every walk has at least one encounter with someone Dogen freaks out about
// (Mike, 2026-12-22): they come up to the player, not just past in the
// distance. If that hasn't happened after this many turns on the routes,
// rolled for each walk, one of them gets sent the player's way.
const SEND_AFTER = { least: 2, most: 10 };
// How far ahead of the player they're sent from, in stops. More than NPC_VIEW,
// so they always walk into view.
const SEND_FROM = [3, 4];

// Where someone is: a room, and a side of its road if it has sides.
type Place = { room: RoomId; side: string | undefined };

function samePlace(a: Place, b: Place): boolean {
  return a.room === b.room && a.side === b.side;
}

// Someone else who's out. A dog and its walker always move together, so they
// count as one. `index` is how far along the route they are and `step` which
// way they're going. While `away` is above 0 they're out of the neighborhood,
// past the room they left from. `lastSeen` is where the player last saw them,
// and on which turn.
type Npc = Place & {
  kind: NpcKind;
  route: RouteName;
  index: number;
  step: 1 | -1;
  away: number;
  lastSeen?: { room: RoomId; turn: number };
};
// Someone in sight, as the interfaces get them.
type SeenNpc = {
  line: string;
  goneLine: string;
  kind: NpcKind | 'looseDog';
  coming?: 'yourSide' | 'otherSide' | 'noSides';
  distance: number;
  direction?: Exit;
  room: RoomId;
};
// Where a test wants someone to start.
export type NpcStart = { kind: NpcKind; route: RouteName; room: string; step: 1 | -1; side?: string };

const freaksOut = (npc: Npc) => npcKinds[npc.kind].reaction === 'freakout';

// Room-specific rules. These stay in code because each one is behavior, not
// layout or description. The home rules (front door, hook) also name their
// rooms directly. If you rename or remove a room in content/rooms.yaml,
// `npm run check` points at every spot.
const frontDoorRooms: readonly RoomId[] = ['entryway', 'porch'];
const indoorRooms: readonly RoomId[] = ['entryway', 'garage']; // being anywhere else makes it a walk
const looseDogHome: readonly RoomId[] = ['walkway', 'porch', 'parkingSpace']; // where the off-leash dog can catch up with a player going home
const visitorDepartureRoom: RoomId = 'street'; // leaving east or west here with the door open lets a visitor in
const trumpetRoom: RoomId = 'figwood003';
const rabbitRoom: RoomId = 'lotusHill2';
// Walking the length of the bridge on this side steps on the squeaky board.
const squeakyBoard: { room: RoomId; side: string } = { room: 'bridge', side: 'west' };

// A step toward the other side of the road only crosses it, even when an exit
// lies beyond. `through` crosses and takes that exit in one move, for a player
// who named the place they're going, like “go home” from across the street.
export type Action =
  | { type: 'move'; exit: Exit; through?: boolean }
  | { type: 'cross'; what?: string }
  | { type: 'frontDoor'; open: boolean }
  | { type: 'takeLeash' }
  | { type: 'leashDogen' }
  | { type: 'unleashDogen'; toHook?: boolean }
  // With no object, everything here, but for what `except` names.
  | { type: 'takeItem'; object?: string; several?: boolean; except?: readonly string[] }
  | { type: 'putBack'; object: string }
  | { type: 'pickUpPoop' }
  | { type: 'useSanitizer' }
  | { type: 'throwAway'; object: string }
  | { type: 'returnLeash' }
  | { type: 'feed'; target?: string; object?: string }
  | { type: 'feedChickens'; object?: string; inCoop: boolean }
  | { type: 'catchChickens' }
  | { type: 'coopDoor'; open: boolean }
  | { type: 'eat'; object: string }
  | { type: 'takeFromCoop' }
  | { type: 'giveTo'; who: PersonId; object: string }
  | { type: 'talk'; who: PersonId }
  | { type: 'knock' }
  | { type: 'wear'; object: string }
  | { type: 'openFerrari' }
  | { type: 'follow' }
  | { type: 'lighten'; yes: boolean }
  | { type: 'hangLeash'; on?: string }
  | { type: 'distract'; how: Distraction }
  | { type: 'pet' }
  | { type: 'box'; how: 'sit' | 'out' | 'leaveIt' }
  // Calling back to the off-leash dog's owner, or trying something on the dog.
  | { type: 'looseDog'; to: 'owner' | 'dog' }
  | { type: 'give'; object: string }
  | { type: 'giveCornerDogs'; object: string }
  | { type: 'listen' }
  | { type: 'wait' };

// People the player can talk to and give things to.
export type PersonId = 'walter' | 'bill';
// What the player can try on Dogen. Only the stick ever gets him moving, and
// only sometimes (Mike, 2026-12-24).
export type Distraction = 'name' | 'leash' | 'ball' | 'stick';
const distractionItems: Partial<Record<Distraction, PortableName>> = { ball: 'rubber squeaky ball', stick: 'stick' }; // by any of its words

// A move can come with notes the player reads before the new room, such as
// crossing the street on the way.
type ActionResult = { kind: 'moved'; notes?: string[] } | { kind: 'message'; text: string };
// A car on the street stands on one side of its stretch, halfway along.
type ParkedCar = { kind: CarKind; side: string };

// Portable items, in the order content/objects.yaml lists them. That order
// is the order the inventory lists them in. Where each one starts comes from
// the room that lists it under "items" in content/rooms.yaml. An endless one
// can be in several rooms, and is still there after the player takes one.
type PortableItem = {
  name: PortableName;
  rooms: readonly RoomId[]; // none until Dogen drops it
  endless: boolean;
  aliases: readonly string[];
  takeText: string;
  stays?: string; // the reply to taking something that's left where it is
  dogenText?: string; // the reply to giving it to Dogen
  fromQuest: boolean;
  mapMark?: { mark: string; at: [number, number] };
};

const portableItems: readonly PortableItem[] = (Object.keys(objectContent.portable) as PortableName[]).map(name => {
  const portable = objectContent.portable[name] as { aliases?: string[]; endless?: boolean; sharesWord?: string; takeText?: string; mapMark?: PortableItem['mapMark']; alsoCalled?: string[]; stays?: string; dogenText?: string; fromQuest?: boolean };
  const startRooms = (Object.keys(rooms) as RoomId[]).filter(roomId => rooms[roomId].items.includes(name));
  return { name, rooms: startRooms, endless: portable.endless ?? false, aliases: [...(portable.aliases ?? []), ...(portable.alsoCalled ?? []), ...(portable.sharesWord ? [portable.sharesWord] : [])], takeText: portable.takeText ?? `You pick up the ${name}.`,
    mapMark: portable.mapMark, stays: portable.stays, dogenText: portable.dogenText, fromQuest: portable.fromQuest ?? false };
});

const droppedStick: PortableName = 'short stick';
const cornerToy: PortableName = 'dog toy';
const squeakyBall: PortableName = 'rubber squeaky ball';
const porchTreats: PortableName = 'bag of dog treats';
const dogTreats: readonly PortableName[] = [porchTreats, 'box of dog treats'];

// Something the player can examine: the words that name it and what it shows.
// `readText` is what reading it says, when that's something else.
type Examinable = { words: readonly string[]; detail: string; readText?: string };

// Whether `typed` names part of `name`, word by word: “library” and “free
// library” both name the little free library. A plural or singular also
// counts, so “mug” names the mugs.
function namesPart(name: string, typed: string): boolean {
  const nameWords = name.split(' ');
  const typedWords = typed.split(' ');
  const same = (a: string, b: string) => a === b || a === `${b}s` || b === `${a}s`;
  return typedWords.every(typedWord => nameWords.some(nameWord => same(nameWord, typedWord)));
}

// The words that name things are all lowercase, to match what the player types.
// These get their capitals back when the player reads them.
function withCapitals(words: string) {
  return words.replace(/\b(?:german|yorkshire|australian|mexican|maltese|shih|tzu|malinois|samoyed|great dane|dane|saint|bernard|newfoundland|irish|english|leonberger|little free library|camry|ferrari)\b/g,
    found => found.replace(/\b[a-z]/g, letter => letter.toUpperCase()));
}

// Words the room text uses that `examine` should not answer for.
const unremarkable = ['dogen’s', 'you', 'it', 'that', 'this', 'here', 'there'];

// Compass order, clockwise, so a right turn is one step on and a left turn
// three. Each relative word is how many steps clockwise from the heading.
const relativeTurns: Record<string, number> = {
  ahead: 0, forward: 0, forwards: 0, straight: 0, 'straight ahead': 0, on: 0,
  right: 1,
  back: 2, backward: 2, backwards: 2, around: 2,
  left: 3,
};
const insideOutside = ['in', 'inside', 'out', 'outside', 'up', 'down'];
// “Up” and “down” are the hill, where there is one.
const hill: Record<string, string> = { up: 'uphill', down: 'downhill' };

// The minimap's view: squares on a grid, one per room, with the player's
// room at 0,0 and y growing southward. `lanes` are the edges the road's two
// sides run to; `paths` are the edges a footpath runs to. `lining` is what
// stands beside the road, and `obstacles` what blocks an exit. `marker` is where the player stands: their side of
// the road, or the middle off the road. A square that isn't `seen` is the
// way on into a room the player hasn't visited. See getMap.
export type MapCell = {
  x: number;
  y: number;
  seen: boolean;
  here: boolean;
  style: 'street' | 'trail';
  lanes: Direction[];
  paths: Direction[];
  lining: Partial<Record<MapSpot, MapLining>>;
  // Openings in the sides, drawn even before the player has been there: a
  // driveway shows from down the street.
  gaps: MapGaps;
  obstacles: Partial<Record<Direction, MapObstacle>>;
  // A car parked halfway along one side of the road.
  car?: { kind: CarKind; side: MapSpot };
  // The end of the stretch the player stands at, when a car is parked here.
  end?: Direction;
  // Where @ stands: a side of the road, or a column and line of the picture.
  marker?: MapSpot | 'center' | [number, number];
  // Drawn `left` characters across and `top` lines down from this square's
  // top left corner.
  picture?: { left: number; top: number; drawing: string[] };
  // Who else is in sight here, placed like the marker and `end`.
  npcs: { mark: string; marker: MapSpot | 'center' | [number, number]; end?: Direction }[];
  // Things lying here that show on the map until they're taken, placed like
  // the marker: in the picture if there is one, or else in the square.
  items: { mark: string; at: [number, number] }[];
};
export type MapView = { cells: MapCell[] };

const offsets: Record<Direction, [number, number]> = { north: [0, -1], south: [0, 1], east: [1, 0], west: [-1, 0] };

export type Way =
  | { kind: 'exit'; exit: Exit; through?: boolean; relative?: { word: string; heading: Direction } }
  | { kind: 'message'; text: string };

// A room answers to a phrase when the phrase is a run of whole words in its
// name (“bridge”, “lotus lane”, “005”) or is one of its `called` words.
function calls(room: Room, words: string[]): boolean {
  return room.placeWords.some(name =>
    name.some((_, start) => words.every((word, i) => name[start + i] === word)));
}

function message(text: string): ActionResult & { kind: 'message' } {
  return { kind: 'message', text };
}

// Each game owns its state. A terminal session and a graphical session can
// issue the same actions, and a test can supply a predictable random source.
// A test can also say who else is out and where they start; an empty list
// leaves the player alone. Dogen stops to sniff and play (`stops`) unless the
// test placed people, and then only if it asks for that too. The same goes for
// pooping: `poops` is the turns on the streets and trail when he goes, in
// place of the ones the walk would roll. With `playerMood` off the player
// never gets fed up, so a test of anything else can wander for as long as it
// likes. With `scaryCorner` off Dogen isn't scared of the dogs on the corner, so
// a test can go south from the stop without finding their toy. With `cars` off
// nobody has parked on the street, which is how the street picture has it.
// `salamander` puts the one in the garage there without any of Dogen's other stops.
export function createGame(random = Math.random, npcStarts?: readonly NpcStart[],
  { stops: withStops = !npcStarts, poops: poopsAt, playerMood = true, scaryCorner = true, looseDog: withLooseDog = !npcStarts, cars = true, salamander: withSalamander = withStops }: { stops?: boolean; poops?: readonly number[]; playerMood?: boolean; scaryCorner?: boolean; looseDog?: boolean; cars?: boolean; salamander?: boolean } = {}) {
  let location: RoomId = 'entryway';
  // Which side of the current room's road the player is on. Undefined off
  // the roads.
  let side: string | undefined;
  // The room the player arrived from, so a rule can tell which end of a
  // room they entered at.
  let cameFrom: RoomId | undefined;
  const carriedItems = new Set<string>();
  const usedItems = new Set<string>(); // eaten, so gone for the rest of the walk
  // The chickens start out loose, with the coop open. Once they've gone in after
  // the feed they stay, and closing the coop on them finishes the quest.
  let chickensIn = false;
  let coopOpen = true;
  const coopState = () => chickensIn ? (coopOpen ? 'eating' : 'safe') : coopOpen ? 'loose' : 'shutOut';
  // Things that only turn up in a quest, once they have. Their names mean
  // nothing before that.
  const turnedUp = new Set<PortableName>();
  // The neighbor at 014 has his egg, and the player knows his name.
  const eggGiven = () => usedItems.has(egg.item);
  // Bill has his key back.
  const keyGiven = () => usedItems.has(ferrari.item);
  // The fog, from when Bill has thanked the player until Dogen has led them home.
  // It's `coming` while he still needs calming. `at` is the last of the
  // places they've been through, `held` how many turns he's still to stand still
  // there, and `asking` whether the player has yet to say what to do with their
  // full poo bags.
  let fogComing = false;
  let fog: { at: number; held: number; asking: boolean } | undefined;
  const fogPlace = () => fog && fogRules.places[fog.at];
  // Dogen's freakout nearly cost the player the egg, and they haven't read so
  // yet. It never breaks (Mike, 2026-12-24).
  let closeCall = false;
  let closeCalls = 0;
  // Where the leash hangs while nobody carries it: the hook by the door, or
  // a hangable thing from content/objects.yaml in the room where it was hung.
  let leashSpot: { room: RoomId; on: string } = { room: 'entryway', on: 'hook' };
  const leashHanging = () => !carriedItems.has('leash');
  const leashOnHook = () => leashHanging() && leashSpot.on === 'hook';
  const leashThing = () => scenery.find(thing => thing.name === leashSpot.on);
  // A portable item lies in its starting room, except the leash, which
  // hangs wherever it was last hung.
  // The stick Dogen dances with lies where he dropped it.
  let stickRoom: RoomId | undefined;
  const itemRooms = (item: PortableItem): readonly RoomId[] => item.name === 'leash' ? [leashSpot.room]
    : item.name === cornerToy ? [toyRoom]
    : item.name === egg.item ? (turnedUp.has(egg.item) ? [coopRoom] : [])
    : porchTreasures.includes(item.name) ? (leftOnPorch.has(item.name) ? ['porch'] : [])
    : item.name === droppedStick ? (stickRoom ? [stickRoom] : []) : item.rooms;
  // The rooms where the player can still find one.
  const liesIn = (item: PortableItem) => usedItems.has(item.name) || (carriedItems.has(item.name) && !item.endless) ? [] : itemRooms(item);
  // In the fog there's only what the player can feel, like the roll of bags.
  const liesHere = (item: PortableItem) => liesIn(item).includes(location) && (!fog || (item.endless && fogPlace()?.bin === true));
  // What the neighbors have left on the porch, for quests done so far.
  // Each quest's things cheer the player up the first time they're found.
  const leftOnPorch = new Set<PortableName>();
  const questsToFind = new Set<Quest>();
  let treatHelps = true;
  const questsDone = new Set<Quest>();
  function leaveOnPorch(quest: Quest) {
    questsDone.add(quest);
    porch.treasures[quest].forEach(item => leftOnPorch.add(item));
    questsToFind.add(quest);
  }
  // Coming to the porch: the player finds what's new there, and Dogen lunges for
  // the treats, which he can't have until the player gives him one.
  function arriveAtPorch(): string[] {
    questsToFind.forEach(() => changePlayerMood('porchTreasure'));
    questsToFind.clear();
    return portableItems.some(item => item.name === porchTreats && liesHere(item)) ? [dogenContent.lungesAt] : [];
  }
  // Usually one thing, but “stick” can be either stick, and “ball” can be a
  // football. The toy answers to nothing until the player has come across it,
  // and neither does what a quest leaves, so typing a name gives nothing away.
  function itemsNamed(object: string) {
    return portableItems.filter(item => item.name === cornerToy ? visited.has(toyRoom) && namesToy(object)
      : (item.name === object || item.aliases.includes(object)) && (!porchTreasures.includes(item.name) || leftOnPorch.has(item.name)) && (!item.fromQuest || turnedUp.has(item.name)));
  }
  // What a word means now: something lying here, then something carried.
  function findItem(object: string) {
    const items = itemsNamed(object);
    return items.find(liesHere) ?? items.find(item => carriedItems.has(item.name)) ?? items[0];
  }
  // How many of each endless thing the player carries. The thing is in
  // carriedItems as long as there's at least one.
  const counts = new Map<PortableName, number>();
  // Picks up something lying here, and says how that went.
  function pickUp(item: PortableItem): string {
    const takeText = item.name === 'leash' && !leashOnHook() ? leashThing()!.hang!.takeBackText : fillCorner(item.takeText);
    carriedItems.add(item.name);
    if (item.endless) {
      counts.set(item.name, (counts.get(item.name) ?? 0) + 1);
    }
    return takeText;
  }
  // “Take all”: what the description box says can be taken, one of anything
  // endless. It's a single action, so it can't use up several calming turns.
  function takeEverything(except: readonly string[] = []): ActionResult {
    const here = portableItems.filter(liesHere);
    const spared = new Set(except.flatMap(itemsNamed));
    const items = here.filter(item => !item.stays && !spared.has(item));
    if (items.length) {
      return message(items.map(pickUp).join(' '));
    }
    if (here.some(item => spared.has(item))) {
      return message('There’s nothing else here to take.');
    }
    return message(here.find(item => item.stays)?.stays
      ?? (dogen.stop?.kind === 'stick' ? dogenContent.stops.stick.holding : 'There’s nothing here to take.'));
  }
  function useOne(name: PortableName) {
    const left = (counts.get(name) ?? 0) - 1;
    counts.set(name, left);
    if (left < 1) {
      carriedItems.delete(name);
    }
  }
  // Poo bags with a poop in them, and whether one split on the player's hand.
  let fullBags = 0;
  let messyHand = false;
  let frontDoorOpen = false;
  // An animal that came in by the open front door. It stays until Dogen does.
  let entrywayAnimal: string | undefined;
  // Everything about Dogen that changes. `calming` is how many turns are still
  // to be spent calming him. `mood` goes from 0, the calmest, to MAX_MOOD.
  // `stop` is what he's stopped to do.
  const dogen = { leashed: false, calming: 0, mood: 0, stop: undefined as Stop | undefined, inBox: false, poopsMade: 0, poopsPickedUp: 0 };
  // However a dance ends, the stick stays where he was.
  function endStop() {
    if (dogen.stop?.kind === 'stick') {
      stickRoom = location;
    }
    dogen.stop = undefined;
  }
  // Being upset takes his mood all the way up, and each turn of calming brings
  // it down by an equal share, so it's back to 0 when he needs no more.
  // Whatever he had stopped for is forgotten.
  function upsetDogen(turns: number, why: 'freakout' | 'revving' | 'friendly' = 'freakout') {
    endStop();
    dogen.mood = MAX_MOOD;
    dogen.calming = turns;
    changePlayerMood(why);
    closeCall = carriedItems.has(egg.item);
  }
  function calmDogen() {
    dogen.mood = Math.max(calmest(), Math.round(dogen.mood * (dogen.calming - 1) / dogen.calming));
    dogen.calming--;
  }
  // Calming him on purpose, with the ball, a stick or a treat, cheers the
  // player up as well (Mike, 2026-12-24). It works every time, but only while
  // he's upset, so it can't be saved up. This is for when he's bothered and
  // walking on. While he's freaking out it's calmingAid, in takeAction.
  function soothe(points = dogenContent.give.calms): boolean {
    if (dogen.mood <= calmest()) {
      return false;
    }
    dogen.mood = Math.max(calmest(), dogen.mood - points);
    return true;
  }
  // The things that calm him, from what the player calls them and carries.
  function calmerNamed(object: string): 'ball' | 'stick' | 'treat' | undefined {
    const item = itemsNamed(object).find(({ name }) => carriedItems.has(name));
    return !item ? undefined
      : item.name === squeakyBall ? 'ball'
      : itemsNamed('stick').includes(item) ? 'stick'
      : dogTreats.includes(item.name) ? 'treat' : undefined;
  }
  // What the player does to calm him while he's freaking out, if it's one of
  // the things that help. Anything else they try is only a turn of waiting.
  function calmingAid(action: Action): string | undefined {
    if (action.type === 'distract' && action.how === 'ball' && carriedItems.has(squeakyBall)) {
      return dogenContent.distract.ball;
    }
    const calmer = action.type === 'give' ? calmerNamed(action.object) : undefined;
    return calmer && dogenContent.give.upset[calmer];
  }
  // Set once the player has tried one of those with someone in sight who upsets
  // him. It buys one chance that he lets them go by, however often they try.
  let headedOff = false;
  const upsetterInSight = () => looseDog?.state === 'coming' || npcs.some(npc => freaksOut(npc) && npcInSight(npc));
  // Something that bothers him without setting him off.
  function botherDogen(points: number) {
    dogen.mood = Math.min(MAX_MOOD, dogen.mood + points);
  }
  // Doing every quest is what tires him out (Mike, 2026-12-24).
  const tiredOut = () => questsDone.size === Object.keys(porch.treasures).length;
  // Where his poops lie, until the player picks them up. `chided` is once the
  // neighbor there has said something, and `scolded` once a neighbor at home
  // has.
  let poops: (Place & { chided: boolean; scolded: boolean })[] = [];
  // The player's own mood, from 0, the best, to playerContent.limit. `act`
  // tells the player about a change, or ends the walk.
  const player = { mood: 0 };
  function changePlayerMood(why: keyof typeof playerContent.changes) {
    if (playerMood) {
      // What the player can't avoid, Bill's thank you and the off-leash dog,
      // can't be the last straw.
      const most = Math.max(player.mood, playerContent.limit - Number(why === 'revving' || why === 'friendly'));
      player.mood = Math.min(most, Math.max(0, player.mood + playerContent.changes[why]));
    }
  }
  // Something the player can do whenever they like cheers them up only so many
  // times a game, and doesn't use one up when their mood is already the best.
  const cheersLeft = { ...playerContent.times };
  function cheerUp(why: keyof typeof cheersLeft): boolean {
    if (player.mood > 0 && cheersLeft[why] > 0) {
      cheersLeft[why]--;
      changePlayerMood(why);
      return true;
    }
    return false;
  }
  // Giving Dogen the ball or a stick is cute the first time, and calms him if
  // he's upset. The player gets whichever does more for them, not both.
  function giveCheers(cute: 'ballToss' | 'stickGift') {
    const soothed = soothe();
    if (!cheerUp(cute) && soothed) {
      changePlayerMood('calming');
    }
  }
  // As calm as Dogen can get. A player in a bad mood rubs off on him, by one
  // point at the most (Mike, 2026-12-24).
  const calmest = () => player.mood >= playerContent.rubsOff ? 1 : 0;
  // How the game ended: Dogen came home from his walk, he wouldn't go, or the
  // player had had enough.
  let ended: 'home' | 'refused' | 'fedUp' | undefined;
  // How the day went once they're home, which is how a walk is judged. Each
  // part of an ending is a paragraph of its own.
  const later = () => {
    const { later, pariah, forgiven } = dogenContent;
    // The neighbors forgive a poop left behind only once every quest is done
    // (Mike, 2026-12-25).
    const leftBehind = poops.length ? [tiredOut() ? forgiven : pariah] : [];
    return [later[tiredOut() ? 'tired' : beenOut() ? 'bored' : 'noWalk'], ...leftBehind].join('\n\n');
  };
  // He comes along only when he's on the leash and the player holds it.
  const dogenComesAlong = () => dogen.leashed && carriedItems.has('leash');
  const beenOut = () => [...visited].some(roomId => !indoorRooms.includes(roomId));
  let rabbitsSettled = false;
  // The compass direction of the last step, so left, right and back have a
  // meaning. It starts unset: in the entryway the walk hasn't begun.
  let heading: Direction | undefined;
  // Every room the player has stood in, so the map can name the rooms next
  // door that they have already seen and leave the rest unexplored.
  const visited = new Set<RoomId>([location]);

  // Parking is generated once, so a car is still there on the way back. A
  // stretch never has more than one car on the street, so the other side is
  // always open.
  const parkedCars = new Map<RoomId, ParkedCar>();
  for (const [roomId, { parking, road: roadId }] of Object.entries(rooms) as [RoomId, Room][]) {
    if (!parking) {
      continue;
    }
    const near = roads[roadId!].start;
    const far = otherSide(roadId!, near);
    if (parking === 'ferrari') {
      // With a car across the street the Ferrari would block the way, so
      // that's when, and the only time, it goes in the driveway.
      parkedCars.set(roomId, random() < CAR_ACROSS_CHANCE ? { kind: 'car', side: far } : { kind: 'ferrari', side: near });
    } else if (parking === 'both') {
      if (random() < CAR_CHANCE) {
        parkedCars.set(roomId, { kind: 'car', side: random() < 0.5 ? near : far });
      }
    } else if (random() < CAR_CHANCE) {
      parkedCars.set(roomId, { kind: 'car', side: parking === 'near' ? near : far });
    }
  }
  if (!cars) {
    parkedCars.clear();
  }

  // The player reaches a stretch at one end and stays at that end, even when
  // crossing, until walking on. A car on their side is between them and the
  // other end. Returns the car and the direction it blocks.
  function carInTheWay(): { car: ParkedCar; direction: Direction } | undefined {
    const car = parkedCars.get(location);
    return car && car.side === side && heading ? { car, direction: heading } : undefined;
  }

  // What the player reads about the cars parked here.
  function parkingLines(): string[] {
    const lines: string[] = [];
    const { parking } = objectContent;
    const car = parkedCars.get(location);
    if (rooms[location].parking === 'ferrari' && car?.kind !== 'ferrari') {
      lines.push(parking.ferrariDriveway);
    }
    if (car) {
      const blocking = carInTheWay();
      const { near, opposite: across } = car.kind === 'ferrari' ? parking.ferrari : parking.car;
      lines.push(blocking ? near.replace('{direction}', blocking.direction) : across);
    }
    return lines;
  }

  // Choose the household sightings once so they agree on a return visit.
  // They are rolled in the order content/sightings.yaml lists them.
  const availableBreeds = Object.keys(corner.breeds);
  const dogs = Array.from({ length: 3 }, () => {
    const index = Math.floor(random() * availableBreeds.length);
    return availableBreeds.splice(index, 1)[0];
  });
  const barking = corner.barking.replace('{dogs}', new Intl.ListFormat('en').format(dogs.map(breed => corner.breeds[breed])));
  const streetSightings: Partial<Record<RoomId, string[]>> = {};

  // What a sighting lets the player examine while it is there.
  const sightingThings: Partial<Record<RoomId, Examinable[]>> = {};
  function addThings(room: RoomId, examine: Examine = {}) {
    for (const [name, detail] of Object.entries(examine)) {
      (sightingThings[room] ??= []).push({ words: [name], detail: detail! });
    }
  }

  // Lizards out in the open, until Dogen lunges at them.
  const lizards: { room: RoomId; side: string; text: string; names: string[] }[] = [];
  for (const { room, chance, text, examine, lungeFrom } of sightings.neighbors) {
    if (random() < chance) {
      (streetSightings[room] ??= []).push(text);
      addThings(room, examine);
      if (lungeFrom) {
        lizards.push({ room, side: lungeFrom, text, names: Object.keys(examine ?? {}) });
      }
    }
  }

  const trumpetPractice = random() < 0.65;
  const trumpetPlaysFifthBar = trumpetPractice && random() < 0.3;
  if (trumpetPractice) {
    (streetSightings[trumpetRoom] ??= []).push(sightingContent.trumpet.practicing);
    addThings(trumpetRoom, sightingContent.trumpet.examine);
  }

  // Every complete crossing visits all the stops. Choosing a stop directly
  // guarantees a sighting without rolling a chance at each stop.
  const { stops, daytime } = sightings.wildlife;
  const wildlifeStop = stops[Math.floor(random() * stops.length)];
  const wildlifeSighting = daytime[Math.floor(random() * daytime.length)];

  // Everyone else comes last, so the walk's other rolls don't depend on them.
  function pick<T>(choices: readonly T[], weight: (choice: T) => number): T {
    let roll = random() * choices.reduce((sum, choice) => sum + weight(choice), 0);
    return choices.find(choice => (roll -= weight(choice)) < 0) ?? choices.at(-1)!;
  }
  // Draws one kind that isn't out already.
  const cast: NpcKind[] = [];
  function draw(fits: (kind: KindInfo) => boolean) {
    const choices = (Object.keys(npcKinds) as NpcKind[]).filter(kind => !cast.includes(kind) && fits(npcKinds[kind]));
    cast.push(pick(choices, kind => npcKinds[kind].weight ?? 1));
  }
  let npcs: Npc[];
  let hat = npcContent.hats[0];
  if (npcStarts) {
    npcs = npcStarts.map(start => ({
      ...start, room: start.room as RoomId, side: start.side, away: 0,
      index: npcRoutes[start.route].rooms.indexOf(start.room as RoomId),
    }));
  } else {
    hat = npcContent.hats[Math.floor(random() * npcContent.hats.length)];
    draw(kind => kind.reaction === 'freakout');
    // Someone who keeps to the street can't be sent to meet a player on the
    // trail, so there's always one who can go anywhere.
    if (npcKinds[cast[0]].routes) {
      draw(kind => kind.reaction === 'freakout' && !kind.routes);
    }
    const [count] = pick(Object.entries(npcContent.freakouts), ([, weight]) => weight);
    while (cast.length < Number(count)) {
      draw(kind => kind.reaction === 'freakout');
    }
    do {
      draw(kind => kind.reaction === 'ignore');
    } while (cast.length < npcContent.out);
    npcs = cast.map(kind => {
      const names = npcKinds[kind].routes ?? routeNames;
      const route = names[Math.floor(random() * names.length)];
      const { rooms: stops } = npcRoutes[route];
      const index = Math.floor(random() * stops.length);
      const { road, singleTrack } = rooms[stops[index]];
      const sides = road && !singleTrack ? Object.keys(roads[road].sides) : [];
      return {
        kind, route, index, room: stops[index], away: 0,
        step: random() < 0.5 ? 1 : -1,
        side: sides[Math.floor(random() * sides.length)],
      };
    });
  }
  npcs = npcs.map(npc => ({ ...npc, step: turnedAround(npc) }));

  // Fills in a line from content/npcs.yaml for one of them.
  function npcText(line: string, { kind }: Npc): string {
    const { who, walker } = npcKinds[kind];
    const filled = line
      .replace('{who}', walker ? `${who} and its walker` : who)
      .replace('{are}', walker ? 'are' : 'is')
      .replace('{the}', who.replace(/^an? /, 'the '))
      .replace('{hat}', hat);
    return filled[0].toUpperCase() + filled.slice(1);
  }

  // Everyone Dogen ignores this turn, in one sentence. Right after a sentence
  // about him it says “he”, so his name doesn't start both.
  function ignoring(met: Npc[], after = ''): string {
    const { ignored, ignoredToo } = npcContent.text;
    const line = after.split(/(?<=[.!?]”?) /).at(-1)!.startsWith('Dogen ') ? ignoredToo : ignored;
    const names = met.map(({ kind }) => npcKinds[kind].who.replace(/^an? /, 'the ').replace('{hat}', hat));
    return line.replace('{the}', new Intl.ListFormat('en').format(names));
  }

  // The world moves only when the player spends a turn, by walking or
  // waiting. Crossing, looking and handling things are free.
  let turns = 0;

  // Whether the player has had an encounter with someone Dogen freaks out
  // about. A test that places people wants them left where they are.
  let encountered = Boolean(npcStarts);
  let turnsOnRoutes = 0;
  const sendAfter = SEND_AFTER.least + (npcStarts ? 0 : Math.floor(random() * (SEND_AFTER.most - SEND_AFTER.least + 1)));
  // Dogen's stops. The stick comes once, after this many places on the street.
  // `rested` counts the places he's walked on to since the last stop, and
  // `dogsBeen` is the last turn a dog was at each spot, by room and side.
  const between = ([least, most]: readonly number[]) => least + Math.floor(random() * (most - least + 1));
  const oneOf = <T>(choices: readonly T[]): T => choices[Math.floor(random() * choices.length)];
  let stickAfter = withStops ? between(dogenContent.stops.stick.after) : Infinity;
  // When he'll poop, in turns spent on the streets and trail.
  function rollPoops() {
    const first = between(poopRules.first);
    return random() < poopRules.twice ? [first, first + between(poopRules.second)] : [first];
  }
  const poopTimes = [...(poopsAt ?? (npcStarts ? [] : rollPoops()))];
  let turnsOnRoads = 0;
  let rested = Infinity;
  // Whether he means to pee outside the neighbor who doesn't like dogs, until he
  // has. Undecided until the first time they're there.
  let peesOnNeighbor: boolean | undefined;
  let salamanderHere = true; // in the garage, until Dogen pounces at it

  // The dogs on the corner: which one gets yelled at, and what toy they've lost
  // and where. `yellsHeard` moves the yelling on to its next line.
  const cornerName = oneOf(corner.names);
  const toy = oneOf(corner.toys);
  const toyRoom = oneOf(corner.toyRooms);
  const toyName = toy.toy.replace(/^an? /, '');
  let muttersHeard = 0;
  let yellsHeard = Math.floor(random() * corner.yells.length);
  const dogsHaveToy = () => usedItems.has(cornerToy);
  const hearsCorner = () => corner.heardFrom.includes(location);
  // The way Dogen is too scared to go from here, if any.
  const tooScared = () => scaryCorner && !dogsHaveToy() ? corner.tooScared[location] : undefined;
  function fillCorner(line: string): string {
    const filled = line.replace('{tag}', toy.tag).replace('{look}', toy.look)
      .replace('{a toy}', toy.toy).replace('{toy}', toyName).replace('{the toy}', `the ${toyName}`).replaceAll('{name}', cornerName.toUpperCase());
    return line.startsWith('{') && !line.startsWith('{a toy} that') ? filled[0].toUpperCase() + filled.slice(1) : filled;
  }
  // What the player hears from the yard, and what the man in the house yells
  // about it: the next line each time.
  const cornerSound = () => dogsHaveToy() ? corner.quiet : barking;
  // The neighbor who's one egg short can be heard outside his house and from
  // the places next to it, until he has his egg (Mike, 2026-12-25).
  const hearsMutter = () => !eggGiven() && (location === poopRules.dislikesDogs.room || location in egg.heardFrom);
  function nextMutter(): string {
    const way = egg.heardFrom[location];
    const text = way ? egg.mutter.nearby.replace('{way}', way)
      : side === poopRules.dislikesDogs.side ? egg.mutter.here : egg.mutter.across;
    return text.replace('{line}', egg.lines[muttersHeard++ % egg.lines.length]);
  }
  function nextYell(): string {
    const lines = dogsHaveToy() ? corner.praise : corner.yells;
    return fillCorner(corner.yelling).replace('{line}', lines[yellsHeard++ % lines.length]);
  }
  // Whether the words could mean the toy: any part of its name, or its name with
  // the dog's in front, like “killer's rope”.
  function namesToy(object: string): boolean {
    const plain = object.replace(new RegExp(`^(?:the )?(?:${cornerName.toLowerCase()}|(?:big )?dogs?)(?:[’']s?|s)? (?=.)`), '')
      .replace(/^(?:his|her|their) /, '');
    const { aliases } = portableItems.find(item => item.name === cornerToy)!;
    return [object, plain].some(words => words === cornerToy || aliases.includes(words) || toy.words?.includes(words) || namesPart(toyName, words));
  }
  // Whether a word means this portable thing.
  const namesItem = (object: string, name: string) => itemsNamed(object).some(item => item.name === name);
  // What an item is called, and its text from objects.yaml, with what's known
  // about the corner dogs filled in.
  const itemName = (item: PortableItem) => item.name === cornerToy ? toyName : item.name;
  function itemText(name: PortableName, line: 'inventoryLabel' | 'visibleText' | 'detail' | 'carriedDetail'): string {
    return fillCorner(objectContent.portable[name][line]);
  }
  // The off-leash dog, which comes once on every walk (Mike, 2026-12-25). It
  // isn't one of `npcs`: it keeps to no route and no side, so the ways of staying
  // clear of them don't work on it. `from` is where it came into view, and the
  // owner stays somewhere beyond that.
  let looseDog: { state: 'coming' | 'here'; from: RoomId } | undefined;
  let looseDogDue = withLooseDog;
  let turnsUntilLooseDog = withLooseDog ? between(friendly.after) : Infinity;
  let turnsOut = 0;
  let ownerCalls = 0;
  let ownerAnswers = 0;
  const onRoutes = (roomId: RoomId) => Object.values(npcRoutes).some(route => route.rooms.includes(rooms[roomId].mapAt ?? roomId));
  const ownersWay = () => stepsFrom(location, side).get(looseDog!.from)!.first!;
  const looseDogText = (line: string) => line.replace('{way}', ownersWay());
  // A turn has gone by with no sign of it yet. It holds off while someone else
  // is upsetting Dogen, or he's stopped. A player on the way back indoors gets
  // it then, since it has to come on every walk. Returns what they read.
  function looseDogTurn(): string | undefined {
    turnsOut += Number(onRoutes(location));
    if (!looseDogDue || dogen.calming || dogen.stop) {
      return undefined;
    }
    const goingHome = turnsOut > 0 && looseDogHome.includes(location);
    if (!goingHome && (turnsOut < turnsUntilLooseDog || !onRoutes(location) || upsetterInSight())) {
      return undefined;
    }
    const steps = stepsFrom(location, side);
    looseDogDue = false;
    looseDog = { state: 'coming', from: oneOf((Object.keys(rooms) as RoomId[]).filter(roomId => onRoutes(roomId) && steps.get(roomId)?.steps === NPC_VIEW)) };
    return looseDogText(friendly.starts);
  }
  const dogsBeen = new Map<string, number>();
  const spotKey = ({ room, side }: Place) => `${room} ${side}`;

  // The one Dogen freaks out about who the player could see after the last
  // action.
  let watched: NpcKind | undefined;

  // Two that Dogen freaks out about never come at the player at once, so
  // there's always a way out: with one ahead and one behind on single track,
  // or one on each side of the street, there wouldn't be. When a second is
  // about to come into view, it turns out to have gone off somewhere else.
  // The player never saw it, so nothing they've seen changes.
  function keepApart() {
    const steps = stepsFrom(location, side);
    const inView = npcs.filter(npc => freaksOut(npc) && npcInSight(npc))
      .sort((a, b) => Number(b.kind === watched) - Number(a.kind === watched) || steps.get(a.room)!.steps - steps.get(b.room)!.steps);
    // The off-leash dog counts as the one, except that nobody already in sight
    // can vanish.
    const [first, ...others] = looseDog && inView[0]?.kind !== watched ? [undefined, ...inView] : inView;
    npcs = npcs.map(npc => others.includes(npc) ? sentOff(npc) : npc);
    watched = first?.kind;
    if (first) {
      first.lastSeen = { room: first.room, turn: turns };
    }
  }

  // Out of the neighborhood, by the way out farthest from the player, for at
  // least as long as it would take to walk there from where they were last
  // seen.
  function sentOff(npc: Npc): Npc {
    if (npc.away) {
      return { ...npc, away: npc.away + 1 };
    }
    const steps = stepsFrom(location, side);
    const exits = (npcKinds[npc.kind].routes ?? routeNames).flatMap(route => {
      const { rooms: line, before, after } = npcRoutes[route];
      return [
        ...(before ? [{ route, index: 0, step: 1 as const, room: line[0] }] : []),
        ...(after ? [{ route, index: line.length - 1, step: -1 as const, room: line.at(-1)! }] : []),
      ];
    }).sort((a, b) => steps.get(b.room)!.steps - steps.get(a.room)!.steps);
    const [exit] = exits;
    const { lastSeen } = npc;
    const walk = lastSeen ? stepsFrom(lastSeen.room, undefined).get(exit.room)!.steps + 1 - (turns - lastSeen.turn) : 0;
    const { road, singleTrack } = rooms[exit.room];
    return { ...npc, ...exit, side: road && !singleTrack ? roads[road].start : undefined, away: Math.max(walk, 2) };
  }

  // Keeps the promise of an encounter, in two ways. Someone who comes into
  // sight on their way somewhere else takes the way toward the player instead.
  // And while they're out of sight, nobody can tell where they are, so one can
  // be moved to somewhere ahead of the player and headed their way. They're
  // never moved further than they could have walked since the player last saw
  // them. Only the ones Dogen freaks out about count.
  function sendNpc() {
    if (encountered) {
      return;
    }
    const threats = npcs.filter(freaksOut);
    const seen = threats.find(npc => npcInSight(npc));
    if (seen) {
      const coming = (npc: Npc) => Boolean(npcInSight(npc)?.coming);
      const toward = coming(seen) || seen.away ? seen : waysOn(seen).find(coming) ?? seen;
      npcs = npcs.map(npc => npc === seen ? toward : npc);
      encountered = coming(toward) || npcInSight(toward)!.distance === 0;
      return;
    }
    const here = rooms[location].mapAt ?? location;
    if (Object.values(npcRoutes).some(route => route.rooms.includes(here))) {
      turnsOnRoutes++;
    }
    if (turnsOnRoutes < sendAfter || threats.some(onTheirWay)) {
      return;
    }
    const spots = threats.flatMap(npc => (npcKinds[npc.kind].routes ?? routeNames).flatMap(route =>
      ([1, -1] as const).flatMap(ahead => SEND_FROM.flatMap(stops => npcAhead(npc, route, ahead, stops) ?? []))));
    if (spots.length) {
      const sent = spots[Math.floor(random() * spots.length)];
      npcs = npcs.map(npc => npc.kind === sent.kind ? sent : npc);
    }
  }

  // Everywhere they could be headed from where they stand: either way along
  // any of their routes that goes through there.
  function waysOn(npc: Npc): Npc[] {
    const here = rooms[npc.room].mapAt ?? npc.room;
    return (npcKinds[npc.kind].routes ?? routeNames).flatMap(route => {
      const stops = npcRoutes[route].rooms;
      const index = stops.includes(npc.room) ? stops.indexOf(npc.room) : stops.indexOf(here);
      return index < 0 ? [] : ([1, -1] as const).map(step => {
        const turned = { ...npc, route, index, step };
        return { ...turned, step: turnedAround(turned) };
      });
    });
  }

  // Whether they're already coming to where the player is, from ahead of
  // them. Someone following behind never catches up.
  function onTheirWay(npc: Npc): boolean {
    const first = stepsFrom(location, side).get(npc.room)!.first;
    if (first && exitsHere(location, side)[first] === cameFrom) {
      return false;
    }
    let ahead = npc;
    for (let i = 0; i < 8; i++) {
      ahead = nextNpc(ahead, { room: location, side });
      if (!ahead.away && ahead.room === location) {
        return true;
      }
    }
    return false;
  }

  // The same one, but on this route, this many stops ahead of the player and
  // coming back toward them, or undefined where that can't be. Past the end of
  // a route they're still out of the neighborhood, about to come in.
  function npcAhead(npc: Npc, route: RouteName, ahead: 1 | -1, stops: number): Npc | undefined {
    const { rooms: line, before, after } = npcRoutes[route];
    const here = line.indexOf(location);
    if (here < 0 || line[here + ahead] === cameFrom) {
      return undefined;
    }
    const end = ahead === 1 ? line.length - 1 : 0;
    const index = ahead === 1 ? Math.min(here + stops, end) : Math.max(here - stops, end);
    const away = stops - Math.abs(index - here);
    if (away && !(ahead === 1 ? after : before)) {
      return undefined;
    }
    const room = line[index];
    const { road, singleTrack } = rooms[room];
    const sent: Npc = {
      ...npc,
      // Off the map, they need a turn more to be out of sight.
      route, index, room, step: -ahead as 1 | -1, away: away && Math.max(away, 2),
      side: !road || singleTrack ? undefined : road === rooms[location].road && side ? side : roads[road].start,
    };
    const outOfSight = away > 0 || stepsFrom(location, side).get(room)!.steps > NPC_VIEW;
    const couldHaveWalked = !npc.lastSeen || stepsFrom(npc.lastSeen.room, undefined).get(room)!.steps + sent.away <= turns - npc.lastSeen.turn;
    return outOfSight && couldHaveWalked ? sent : undefined;
  }

  // Someone's next turn, given where the player is. They go one stop
  // along the route. When they have to cross first, for a parked car or a
  // turn off the other side, crossing takes their turn, so the player always
  // sees which side they're on before they come closer.
  //
  // Two rules for those Dogen freaks out about keep him from being trapped.
  // They never cross onto the player's side of a stretch: they go around by
  // the far side of the stop, or else wait. And while the player is calming
  // Dogen (`holdBack`), they don't come back at them.
  function nextNpc(npc: Npc, player: Place, holdBack = false): Npc {
    const arrive = (next: Npc) => holdBack && freaksOut(npc) && samePlace(next, player) ? npc : next;
    if (npc.away) {
      const next = { ...npc, away: npc.away - 1 };
      return next.away ? next : arrive(next);
    }
    const direction = npcHeading(npc);
    const nextRoom = npcRoutes[npc.route].rooms[npc.index + npc.step];
    if (!nextRoom) {
      return { ...npc, step: -npc.step as 1 | -1, away: npcContent.awayTurns };
    }
    const room = rooms[npc.room];
    const car = parkedCars.get(npc.room);
    const exitSide = room.sideExits[direction];
    if (room.road && npc.side && (car?.side === npc.side || (exitSide && exitSide !== npc.side))) {
      const across = { ...npc, side: otherSide(room.road, npc.side) };
      if (!freaksOut(npc) || !samePlace(across, player)) {
        return across;
      }
      // The two halves of the four-way stop share a square on the map.
      const otherHalf = (Object.keys(rooms) as RoomId[]).find(id => rooms[id].mapAt === npc.room) ?? room.mapAt;
      return otherHalf ? { ...npc, room: otherHalf } : npc;
    }
    const destination = exitsHere(npc.room, npc.side)[direction]!;
    const next = { ...npc, room: destination, side: arrivalSide(npc.room, destination, npc.side), index: npc.index + npc.step };
    return arrive({ ...next, step: turnedAround(next) });
  }

  // One turn goes by. `from` is where the player was when it started. Returns
  // who met the player: in the same spot on the same side (Mike, 2026-12-22),
  // or walking right past on the same side to swap spots.
  function takeTurn(from: Place, holdBack = false): Npc[] {
    turns++;
    const player = { room: location, side };
    const before = new Map(npcs.map(npc => [npc.kind, npc]));
    npcs = npcs.map(npc => nextNpc(npc, player, holdBack));
    keepApart();
    const met = npcs.filter(npc => {
      const last = before.get(npc.kind)!;
      const swapped = !last.away && last.room !== npc.room && samePlace(last, player) && samePlace(npc, from);
      return swapped || isBeside(npc);
    });
    encountered ||= met.some(freaksOut);
    sendNpc();
    npcs.filter(npc => npcKinds[npc.kind].walker && !npc.away).forEach(npc => dogsBeen.set(spotKey(npc), turns));
    return met;
  }

  // Stops Dogen where he is, and returns what the player reads about it.
  function stopDogen(kind: StopKind, beats: Beat[], done: string, things: Examinable[] = [], sniffs?: string): string {
    dogen.stop = { kind, beats, done, things, sniffs };
    rested = 0;
    return beats[0].line;
  }

  // One turn of waiting for him.
  function waitForDogen(stop: Stop): string {
    const [, next] = stop.beats;
    stop.beats = stop.beats.slice(1);
    if (next) {
      return [next.line, ...(next.then?.() ?? [])].join(' ');
    }
    endStop();
    return stop.done;
  }

  // Once he's tired out he pulls toward home, which is how the player knows (Mike,
  // 2026-12-24). It never stops them from going another way.
  function pullsHome(line: string): string {
    const { homeward } = dogenContent;
    const way = stepsFrom(location, side).get('entryway')!.first!;
    return location === 'porch' ? homeward.door : line.replaceAll('{way}', way === 'entryway' ? 'inside' : way);
  }

  // Tired, he stops for nothing on the way.
  const tiredMove = (moved: boolean) => moved && !indoorRooms.includes(location) ? pullsHome(oneOf(dogenContent.homeward.pulls)) : undefined;

  // The fog comes in, and from here on only Dogen knows the way.
  function fogComesIn(): string {
    fogComing = false;
    fog = { at: -1, held: 0, asking: false };
    dogen.mood = 0;
    return fogRules.comes;
  }

  // Following him to the next place, or out of the fog at the end of the loop.
  function followDogen(): ActionResult {
    const place = fogPlace();
    if (fog!.held) {
      return message(place!.holds!.wont);
    }
    if (fog!.asking) {
      return message(`${fogRules.bin.still} ${askAboutBags()}`);
    }
    turns++;
    const next = fogRules.places[fog!.at + 1];
    if (!next) {
      return { kind: 'moved', notes: fogLifts() };
    }
    location = next.room;
    side = undefined;
    fog = { at: fog!.at + 1, held: next.holds?.lines.length ?? 0, asking: Boolean(next.bin && fullBags) };
    return { kind: 'moved', notes: [next.arrive, ...(fog.asking ? [askAboutBags()] : [])] };
  }

  function askAboutBags(): string {
    const { ask, askOne } = fogRules.bin;
    return fullBags > 1 ? ask.replace('{bags}', `${fullBags} full poo bags`) : askOne;
  }

  // Home, in the sun, with the whole loop on the map. Nobody Dogen freaks out about is
  // left out there, and nothing has wandered in by the front door, so the
  // walk can end as well as it should.
  function fogLifts(): string[] {
    fog = undefined;
    const { loop } = fogRules;
    loop.forEach(roomId => visited.add(roomId));
    [cameFrom, location] = [loop.at(-2)!, 'street'];
    side = arrivalSide('walkway', location, undefined);
    heading = 'east';
    npcs = npcs.filter(npc => !freaksOut(npc));
    watched = undefined;
    entrywayAnimal = undefined;
    dogen.mood = 0;
    changePlayerMood('fogLifts');
    leaveOnPorch('fog');
    return [fogRules.lifts, ...(tiredOut() ? [pullsHome(dogenContent.homeward.lifted)] : [])];
  }

  // What the player can do in the fog. Choosing a way gets them nowhere, and
  // costs nothing. The world outside it stands still.
  function actInFog(action: Action): ActionResult {
    const place = fogPlace();
    switch (action.type) {
      case 'follow':
        return followDogen();
      case 'wait': {
        turns++;
        if (!fog!.held) {
          return message(oneOf(fogRules.waits));
        }
        const { lines } = place!.holds!;
        return message(lines[lines.length - fog!.held--]);
      }
      case 'listen':
        return message(fillCorner(place?.listen ?? fogRules.listen));
      case 'move':
      case 'cross':
        return message(fog!.held ? place!.holds!.wont : oneOf(fogRules.lost));
      case 'lighten':
      case 'throwAway': {
        if (action.type === 'throwAway' && (!place?.bin || !fullBags)) {
          return message(place?.bin ? poopRules.throwAway.none : poopRules.throwAway.noCan);
        }
        if (action.type === 'throwAway' && !/\b(?:bags?|poop?|it|them|all)$/.test(action.object)) {
          return message(poopRules.throwAway.notThat);
        }
        fog!.asking = false;
        if (action.type === 'lighten' && !action.yes) {
          return message(fogRules.bin.no);
        }
        fullBags = 0;
        return message(fogRules.bin.yes);
      }
      case 'distract':
        return action.how === 'leash' ? message(fogRules.pull) : perform(action);
      // Whatever only takes the player, Dogen and what they carry still works.
      case 'pet':
      case 'give':
      case 'takeItem':
      case 'takeLeash':
      case 'putBack':
      case 'useSanitizer':
      case 'eat':
      case 'wear':
      case 'leashDogen':
      case 'unleashDogen':
        return perform(action);
      default:
        return message(fogRules.cantSee);
    }
  }

  // The turns after the first one, each with its own line until they run out.
  function moreLines(lines: readonly string[], count: number): string[] {
    const left: string[] = [];
    return Array.from({ length: count }, () => {
      if (!left.length) {
        left.push(...lines);
      }
      return left.splice(Math.floor(random() * left.length), 1)[0];
    });
  }

  // Dogen has just come to a new place, or across the road. Whether he stops,
  // and what for.
  function maybeStop(arrived: boolean): string | undefined {
    const { stops } = dogenContent;
    const { sniff, lizard, snake, salamander, stick } = stops;
    const lunge = (kind: 'lizard' | 'snake' | 'salamander', start: string, things: Examinable[] = []) => {
      changePlayerMood(kind);
      const { doing, wont, least, most } = stops[kind];
      const more = moreLines(stops[kind].more, between([least, most]) - 1);
      return stopDogen(kind, [start, ...more].map(line => ({ line, doing, wont })), stops.ready, things);
    };
    if (arrived && withSalamander && salamanderHere && location === salamander.room) {
      salamanderHere = false;
      return lunge('salamander', salamander.start, [
        { words: ['salamander'], detail: salamander.detail },
        { words: ['crack', 'wall', 'crack in the wall'], detail: salamander.crack },
      ]);
    }
    if (!withStops) {
      return undefined;
    }
    // A lizard in plain sight on this side never gets away with it.
    const sunning = lizards.findIndex(lizard => samePlace(lizard, { room: location, side }));
    if (sunning >= 0) {
      const [{ text, names }] = lizards.splice(sunning, 1);
      streetSightings[location] = streetSightings[location]!.filter(sighting => sighting !== text);
      sightingThings[location] = sightingThings[location]!.filter(thing => !names.includes(thing.words[0]));
      return lunge('lizard', lizard.sunning);
    }
    const { room: theirRoom, side: theirSide } = poopRules.dislikesDogs;
    if (location === theirRoom && side === theirSide) {
      peesOnNeighbor ??= random() < sniff.dislikesDogs;
      if (peesOnNeighbor) {
        return sniffs(true);
      }
    }
    if (!arrived) {
      return undefined;
    }
    const { road } = rooms[location];
    if (road && roads[road].mapStyle !== 'trail') {
      stickAfter--;
    }
    if (rested++ < stops.rest) {
      return undefined;
    }
    if (stickAfter <= 0 && road && roads[road].mapStyle !== 'trail') {
      stickAfter = Infinity;
      const { doing, wont } = stick;
      changePlayerMood('stick');
      const more = moreLines(stick.more, between([stick.least, stick.most]) - 1);
      return stopDogen('stick', [stick.start, ...more].map(line => ({ line, doing, wont })), stick.done,
        [{ words: ['stick'], detail: stick.detail }]);
    }
    const { things, fresh } = sniffable();
    const kinds = [
      ...(things.length ? ['sniff' as const] : []),
      ...(!fresh && (lizard.rooms as string[]).includes(location) ? ['lizard' as const] : []),
      ...(!fresh && (snake.rooms as string[]).includes(location) ? ['snake' as const] : []),
    ];
    if (!kinds.length || random() >= (fresh ? stops.freshChance : stops.chance)) {
      return undefined;
    }
    const kind = pick(kinds, kind => stops[kind].weight);
    if (kind === 'lizard') {
      return lunge('lizard', lizard.start);
    }
    if (kind === 'snake') {
      return lunge('snake', snake.start, [{ words: ['snake'], detail: snake.detail }]);
    }
    return sniffs(random() < sniff.marks);
  }

  // What there is to sniff right here, and whether a dog has just been.
  function sniffable(): { things: string[]; fresh: boolean } {
    const { sniff, freshTurns } = dogenContent.stops;
    const spots = (sniff.spots as SniffSpots)[location] ?? {};
    const things = [...(spots.any ?? []), ...(side ? spots[side] ?? [] : [])];
    const fresh = things.length > 0 && turns - (dogsBeen.get(spotKey({ room: location, side })) ?? -Infinity) <= freshTurns;
    return { things, fresh };
  }

  // He sniffs something here, may mark it, and sometimes sniffs that too.
  function sniffs(marks: boolean): string {
    const { sniff, ready } = dogenContent.stops;
    const { things, fresh } = sniffable();
    const thing = oneOf(things);
    const fill = (line: string) => {
      const filled = line.replace('{a}', thing).replace('{the}', thing.replace(/^an? /, 'the '));
      return filled[0].toUpperCase() + filled.slice(1);
    };
    const { wont, wontMark } = sniff;
    const doing = fill(sniff.doing);
    const more = moreLines(sniff.more, between([sniff.least, sniff.most]) - 1 + Number(fresh));
    const beats: Beat[] = [fresh ? sniff.fresh : sniff.start, ...more].map(line => ({ line: fill(line), doing, wont }));
    if (marks) {
      beats.push({ line: fill(sniff.mark), doing: fill(sniff.doingMark), wont: wontMark, marks: true, then: marked });
      if (random() < sniff.sniffsAgain) {
        beats.push({ line: fill(sniff.again), doing: fill(sniff.doingAgain), wont });
      }
    }
    return stopDogen('sniff', beats, ready, [], thing);
  }

  // What comes of him marking something here.
  function marked(): string[] {
    const { room, side: theirSide } = poopRules.dislikesDogs;
    if (location === room && side === theirSide) {
      peesOnNeighbor = false;
    }
    return yelledAt();
  }

  function isBeside(npc: Npc): boolean {
    return !npc.away && samePlace(npc, { room: location, side });
  }

  // The off-leash dog, as one of those in sight.
  function looseDogSeen(): SeenNpc[] {
    if (!looseDog) {
      return [];
    }
    const { state, from } = looseDog;
    const here = state === 'here';
    return [{
      line: looseDogText(friendly[state]), goneLine: looseDogText(friendly.leaves), kind: 'looseDog',
      coming: here ? undefined : side ? 'yourSide' : 'noSides',
      distance: here ? 0 : stepsFrom(location, side).get(from)!.steps, direction: ownersWay(), room: here ? location : from,
    }];
  }

  // Someone as the player sees them, once they're close enough to see.
  function npcInSight(npc: Npc): Omit<SeenNpc, 'goneLine'> | undefined {
    if (npc.away > 1) {
      return undefined;
    }
    const player = { room: location, side };
    const ways = stepsFrom(location, side);
    const distanceTo = (npc: Npc) => ways.get(npc.room)!.steps + (npc.away ? 1 : 0);
    const distance = distanceTo(npc);
    if (distance > NPC_VIEW) {
      return undefined;
    }
    const { text, arriving } = npcContent;
    const { first: direction, last } = ways.get(npc.room)!;
    const seen = (line: string, coming?: 'yourSide' | 'otherSide' | 'noSides') => ({ line: npcText(line, npc), kind: npc.kind, coming, distance, direction, room: npc.room });
    if (distance === 0) {
      return seen(isBeside(npc) ? text.besideYou : nextNpc(npc, player) === npc ? text.waiting : text.acrossFromYou);
    }
    // Look ahead to where they'd be if the player stayed put. They need up to
    // one extra turn at each stop, to cross.
    let motion: keyof typeof text.motion = 'passing';
    let coming: 'yourSide' | 'otherSide' | 'noSides' | undefined;
    let ahead = npc;
    for (let i = 0; i < NPC_VIEW * 2 && !coming; i++) {
      ahead = nextNpc(ahead, player);
      const later = distanceTo(ahead);
      if (motion === 'passing' && later !== distance) {
        motion = later < distance ? 'closer' : 'away';
      }
      if (motion === 'away') {
        break;
      }
      if (later === 0) {
        coming = !side ? 'noSides' : ahead.side === side ? 'yourSide' : 'otherSide';
      }
    }
    if (npc.away) {
      const { before, after } = npcRoutes[npc.route];
      return seen(arriving[(npc.index === 0 ? before : after) as keyof typeof arriving], coming);
    }
    const where = text.where[distance === 1 ? 'one' : direction === last ? 'two' : 'corner'].replace('{direction}', direction ?? 'side');
    return seen(text.near.replace('{where}', where).replace('{motion}', text.motion[coming ?? motion]), coming);
  }

  // A quiet turn: his mood settles by a point, and he poops if it's time.
  // Returns what the player reads about it.
  function quietTurn(): string[] {
    dogen.mood = Math.max(calmest(), dogen.mood - 1);
    if (!rooms[location].road || poopRules.never.includes(location)) {
      return [];
    }
    turnsOnRoads++;
    const here = { room: location, side };
    if (!(turnsOnRoads >= poopTimes[0]) || dogen.stop || poops.some(poop => samePlace(poop, here))) {
      return [];
    }
    poopTimes.shift();
    dogen.poopsMade++;
    poops.push({ ...here, chided: false, scolded: false });
    return [poopRules.made, ...yelledAt()];
  }

  // The neighbor who can't stand dogs yells when Dogen goes outside their
  // house (Mike, 2026-12-23: whether he poops or pees), and it bothers him.
  function yelledAt(): string[] {
    const { room, side: theirSide, mood, yell } = poopRules.dislikesDogs;
    if (location !== room || side !== theirSide || eggGiven()) {
      return [];
    }
    botherDogen(mood);
    changePlayerMood('yelledAt');
    return [yell.replace('{who}', poopRules.homes[room][theirSide])];
  }

  // Whose house this is, by the side of the road. The one at 014 has a name once
  // the player's been told.
  function whoLives(room: RoomId, side: string): string {
    const { dislikesDogs, homes } = poopRules;
    return eggGiven() && room === dislikesDogs.room && side === dislikesDogs.side ? egg.name : homes[room][side];
  }

  // The poops in this room, on either side of the road, nearest first.
  const poopsNearby = () => poops.filter(poop => poop.room === location)
    .sort((a, b) => Number(b.side === side) - Number(a.side === side));
  const inPoopLine = (line: string) => line.replace('{road}', rooms[location].road ? roads[rooms[location].road!].name : '');

  // What stops the player from walking off, if they leave a poop outside
  // someone's house: a word from whoever lives there, once. Walking on again
  // works, in case there's no bag left or something is coming. Crossing never
  // sets it off, so it can't hold the player in someone's way.
  function chided(): string | undefined {
    const poop = poopsNearby().find(poop => !poop.chided && poop.side && poopRules.homes[location]?.[poop.side]);
    if (!poop) {
      return undefined;
    }
    poop.chided = true;
    if (location === ferrari.room && poop.side === ferrari.side) {
      return ferrari.chide;
    }
    const line = poopRules.chide[Math.floor(random() * poopRules.chide.length)];
    return line.replace('{who}', whoLives(location, poop.side!));
  }

  // A neighbor's word on the way indoors while a poop lies out there. It stops
  // the player once for each poop. Going in anyway works, and costs them the
  // neighborhood in the end (Mike, 2026-12-24).
  function scolded(): string | undefined {
    if (poops.every(poop => poop.scolded)) {
      return undefined;
    }
    poops.forEach(poop => { poop.scolded = true; });
    const places = poops.map(({ room: roomId, side }) => {
      const { road, sideNames } = rooms[roomId];
      const name = side && sideNames[side];
      return poopRules.elsewhere[roomId] ?? (road === 'trail' || !name ? poopRules.trail
        : name.startsWith('Across') ? name.replace('Across', 'across') : `outside ${name}`);
    });
    const where = new Intl.ListFormat('en').format([...new Set(places)]);
    return (places.length > 1 ? poopRules.scoldMany : poopRules.scold).replace('{where}', where);
  }

  // Bagging the poop on the player's side. It's free, like handling anything
  // else, so there's always time to do it and get out of someone's way.
  function pickUpPoop(): ActionResult {
    const { pickUp, split, bagFails } = poopRules;
    const [poop] = poopsNearby();
    if (!poop) {
      return message(pickUp.none);
    }
    if (poop.side !== side) {
      return message(inPoopLine(pickUp.tooFar));
    }
    if (!carriedItems.has('poo bag')) {
      return message(pickUp.noBag);
    }
    useOne('poo bag');
    fullBags++;
    poops = poops.filter(other => other !== poop);
    dogen.poopsPickedUp++;
    if (random() >= bagFails) {
      return message(pickUp.done);
    }
    if (carriedItems.has('hand sanitizer')) {
      return message(`${split.text} ${split.clean}`);
    }
    messyHand = true;
    changePlayerMood('messyHand');
    return message(`${split.text} ${split.messy}`);
  }

  // Full bags don't go indoors (Mike, 2026-12-24). They go in the garbage can,
  // all of them at once.
  const canHere = () => scenery.some(thing => thing.name === 'garbage can' && thing.seenFrom.includes(location));
  function throwAway(object: string): ActionResult {
    const { one, many, none, noCan, notThat } = poopRules.throwAway;
    if (!canHere()) {
      return message(noCan);
    }
    if (!/\b(?:bags?|poop?)$/.test(object)) {
      return message(notThat);
    }
    if (!fullBags) {
      return message(none);
    }
    const text = fullBags > 1 ? many : one;
    fullBags = 0;
    return message(text);
  }

  // The people here who'll talk or take something, and what the player can call
  // them.
  type Person = { id: PersonId; words: string[]; wants: PortableName };
  function peopleHere(): Person[] {
    switch (location) {
      case poopRules.dislikesDogs.room:
        return [{ id: 'walter', words: eggGiven() ? [egg.name.toLowerCase(), ...egg.words] : egg.words, wants: egg.item }];
      case ferrari.room:
        return [{ id: 'bill', words: ferrari.words, wants: ferrari.item }];
      default:
        return [];
    }
  }

  // The reply to giving someone a thing, and what comes of it.
  function giveTo(who: PersonId, object: string): ActionResult {
    const wants = peopleHere().find(person => person.id === who)?.wants;
    if (!wants) {
      return message('You can’t see that here.');
    }
    const item = itemsNamed(object).find(({ name }) => carriedItems.has(name));
    if (!item) {
      const [named] = itemsNamed(object);
      return message(named ? `You don’t have the ${itemName(named)}.` : 'You don’t have that.');
    }
    if (who === 'bill') {
      const { give } = ferrari;
      if (side !== ferrari.side) {
        return message(give.tooFar);
      }
      if (item.name !== wants) {
        return message(keyGiven() ? give.thanks : give.other.replace('{item}', itemName(item)));
      }
      handOver(ferrari);
      leaveOnPorch('ferrari');
      fogComing = true;
      upsetDogen(npcContent.calmingTurns, 'revving');
      return message(give.key);
    }
    const { give } = egg;
    if (side !== poopRules.dislikesDogs.side) {
      return message(give.tooFar);
    }
    if (item.name !== wants) {
      return message(eggGiven() ? give.thanks : give.other.replace('{item}', itemName(item)));
    }
    handOver(egg);
    leaveOnPorch('egg');
    return message(give.egg);
  }

  // The player gives up what someone wants, and may get something for it.
  function handOver({ item, gift }: { item: PortableName; gift?: PortableName }) {
    carriedItems.delete(item);
    usedItems.add(item);
    if (gift) {
      turnedUp.add(gift);
      carriedItems.add(gift);
    }
  }

  function inventoryLabels(): string[] {
    const labels = portableItems.filter(item => carriedItems.has(item.name)).map(({ name }) => {
      const { inventoryMany } = objectContent.portable[name] as { inventoryMany?: string };
      const count = counts.get(name) ?? 1;
      return count > 1 ? inventoryMany!.replace('{count}', String(count)) : itemText(name, 'inventoryLabel');
    });
    return fullBags ? [...labels, fullBags > 1 ? `${fullBags} full poo bags` : 'a full poo bag'] : labels;
  }

  // Give the view a snapshot it can render without exposing mutable world data.
  function getScene() {
    const scene = sceneHere();
    if (!fog) {
      return scene;
    }
    // In the fog the player has only what they carry, what they can feel, and
    // Dogen.
    const place = fogPlace();
    const paragraphs = [place?.here ?? fogRules.examine];
    return {
      ...scene,
      name: fogRules.name,
      description: paragraphs.join(' '),
      paragraphs,
      exits: {},
      parkedCars: [],
      carBlocks: undefined,
      tooScared: undefined,
      cornerDogs: undefined,
      people: [],
      coop: undefined,
      road: undefined,
      side: undefined,
      looseItems: scene.looseItems.map(item => ({ ...item, description: fogRules.bin.roll })),
      canThrowAway: fullBags > 0 && place?.bin === true,
      poopLines: [],
      canPickUpPoop: false,
      canHangLeash: false,
      heading: undefined,
      dogenLine: fog.held ? place!.holds!.doing : fog.asking ? fogRules.bin.still : fogRules.ahead,
      npcs: [],
      looseDog: false,
      fog: { asking: fog.asking, held: fog.held > 0 },
    };
  }

  function sceneHere() {
    const room = rooms[location];
    const content = roomContent.rooms[location];
    const road = room.road ? roads[room.road] : undefined;
    const sideLine = room.singleTrack ? road?.singleTrack : side && (room.sideText[side] ?? road?.sides[side]);
    // Each of these is a paragraph in the description box. Which side of the
    // road this is goes with the ways on, at the end of the room's own text.
    const own = [content.description, ...(sideLine ? [sideLine] : [])].join(' ').split('\n');
    const sights = [...own, ...(hearsCorner() ? [cornerSound()] : []), ...(streetSightings[location] ?? [])];
    if (location === wildlifeStop) {
      sights.push(wildlifeSighting);
    }
    if (porch.seenFrom.some(roomId => roomId === location) && portableItems.some(item => porchTreasures.includes(item.name) && !item.stays && liesIn(item).length > 0)) {
      sights.push(porch.waiting);
    }
    if (location === coopRoom) {
      sights.push(chickens.here[coopState()]);
    }
    if (location === poopRules.dislikesDogs.room) {
      sights.push(egg.here[eggGiven() ? 'after' : 'before']);
    }
    if (location === ferrari.room) {
      sights.push(ferrari.here[keyGiven() ? 'after' : 'before']);
    }
    if (location === rabbitRoom) {
      sights.push(rabbitsSettled
        ? sightingContent.rabbits.settled
        : sightingContent.rabbits.still);
    }
    return {
      id: location,
      name: (side && room.sideNames[side]) || content.name,
      description: sights.join(' '),
      // The same text, a paragraph at a time.
      paragraphs: sights,
      exits: exitsHere(location, side),
      // One line for each car in sight, written from the player's side.
      parkedCars: parkingLines(),
      // The direction a parked car blocks on this side of the road, if any.
      carBlocks: carInTheWay()?.direction,
      // The way Dogen won't go from here because of the dogs on the corner.
      tooScared: tooScared(),
      // What the dogs behind the fence answer to, where they can be heard.
      cornerDogs: hearsCorner() ? [cornerName, ...dogs.map(breed => breed.replace(/^an? /, ''))].map(name => name.toLowerCase()) : undefined,
      // Who can be talked to and given things here.
      people: peopleHere(),
      // The coop, where the player is outside it.
      coop: location === coopRoom ? { open: coopOpen, chickensIn } : undefined,
      road: room.road,
      side,
      looseItems: portableItems.filter(liesHere)
        .map(item => ({
          name: itemName(item),
          stays: item.stays !== undefined,
          description: item.name === 'leash' && !leashOnHook()
            ? leashThing()!.hang!.hangingText
            : (objectContent.portable[item.name] as { visibleIn?: Partial<Record<RoomId, string>> }).visibleIn?.[location]
              ?? itemText(item.name, 'visibleText'),
        })),
      inventory: inventoryLabels(),
      // The same things by name, for help.
      carrying: [...carriedItems],
      // Whether the player's hand needs cleaning, and whether they can do it.
      messyHand,
      canCleanHand: messyHand && carriedItems.has('hand sanitizer'),
      // Whether there are full poo bags to throw away here.
      canThrowAway: fullBags > 0 && canHere(),
      // What the player reads about Dogen's poops here, and whether they can
      // pick one up right now.
      poopLines: poopsNearby().map(poop => inPoopLine(poop.side === side ? poopRules.here : poopRules.across)),
      canPickUpPoop: carriedItems.has('poo bag') && poopsNearby()[0]?.side === side && poopsNearby().length > 0,
      // 'inventory', 'hook', or the name of the thing it hangs on.
      leashLocation: carriedItems.has('leash') ? 'inventory' : leashSpot.on,
      // Whether something here will take the leash, so help can offer it.
      canHangLeash: scenery.some(thing => thing.hang && thing.seenFrom.includes(location)),
      frontDoorOpen,
      heading,
      // Dogen, for the interfaces: whether he's on the leash, how many turns
      // it will still take to calm him, and what the title bar shows.
      // `stop` is what he's stopped to do, if anything. `sniffs` is the thing he
      // sniffs, as dogen.yaml has it, `marks` is while he marks it, and `wont` is what
      // the player reads on trying to go.
      dogen: { ...dogen, stop: dogen.stop && { kind: dogen.stop.kind, doing: dogen.stop.beats[0].doing, wont: dogen.stop.beats[0].wont, sniffs: dogen.stop.sniffs, marks: Boolean(dogen.stop.beats[0].marks) } },
      player: { ...player },
      // What the player reads about him here. Out on a walk it goes without
      // saying that he's along, unless the leash is hanging on something.
      dogenLine: ended ? undefined
        : dogen.leashed && leashHanging() ? dogenContent.otherEnd
        : dogen.stop ? dogen.stop.beats[0].doing
        : dogen.inBox ? dogenContent.box.sitting
        : tiredOut() && !dogen.calming && !indoorRooms.includes(location) ? pullsHome(dogenContent.homeward.here)
        : location !== 'entryway' ? undefined
        : dogen.leashed ? dogenContent.leashed : dogenContent.here,
      // Whether taking the leash off him would work here.
      canUnleash: dogen.leashed && location === 'entryway' && !frontDoorOpen,
      // 'home', 'refused' or 'fedUp' once the game has ended.
      ended,
      // Everyone within sight, nearest first: the line the player reads, how
      // far away they are, the way to them, and which side they're coming on
      // if they're headed here. `goneLine` is for when they drop out of sight.
      npcs: npcs.flatMap<SeenNpc>(npc => {
        const seen = npcInSight(npc);
        return seen ? [{ ...seen, goneLine: npcText(npcContent.text.gone, npc) }] : [];
      }).concat(looseDogSeen()).sort((a, b) => a.distance - b.distance),
      // Whether the off-leash dog is around, or on its way.
      looseDog: looseDog !== undefined,
      // How many turns have gone by.
      turns,
      // While the fog lasts: whether the player has a question to answer, and
      // whether Dogen is standing still.
      fog: undefined as { asking: boolean; held: boolean } | undefined,
    };
  }

  // Everyone else in the neighborhood and where they are, seen or not. For an
  // interface that draws more of the street than the player's own stretch.
  function getOthers(): { kind: NpcKind; room: RoomId; side?: string; heading: Direction }[] {
    return fog ? [] : npcs.filter(npc => !npc.away)
      .map(npc => ({ kind: npc.kind, room: npc.room, side: npc.side, heading: npcHeading(npc) }));
  }

  // What's lying around the neighborhood and how things stand there, seen or
  // not, for the same kind of interface. `item` is the name in objects.yaml, and
  // `name` what the player calls it.
  function getThings() {
    return {
      loose: portableItems.filter(item => item.name !== 'leash' && !item.endless)
        .flatMap(item => liesIn(item).map(room => ({ item: item.name, name: itemName(item), room }))),
      coop: { open: coopOpen, chickensIn },
      keyGiven: keyGiven(),
    };
  }

  // What the minimap shows: the visited rooms around the player, out to
  // `reach` steps, laid on a grid by their compass exits. A room on a road
  // is a stretch of it, with the road's two sides running through; a room
  // off the road is a place on a footpath. Only visited rooms are drawn in
  // full and the search never passes through an unvisited one, so the map
  // spoils nothing: the way into an unvisited room shows only as the road
  // or path carrying on. A long walk between two rooms covers several
  // squares (mapSpan), which is how the preserve loop closes. If two rooms
  // ever landed on one square, the first to claim it would keep it. A picture (mapPictures) is the exception: it shows whole once any of
  // its rooms has been visited, and counts as one step.
  function getMap(reach: number): MapView {
    // In the fog there's nothing on it but the player.
    if (fog) {
      return { cells: [{ x: 0, y: 0, seen: true, here: true, style: 'street', lanes: [], paths: [], lining: {}, gaps: {}, obstacles: {}, marker: 'center', npcs: [], items: [] }] };
    }
    // A room can share another's square (mapAt): the square stands for the
    // whole group, with the exits of all of them, except the ones between
    // them.
    const square = (roomId: RoomId) => rooms[roomId].mapAt ?? roomId;
    const group = (id: RoomId) => (Object.keys(rooms) as RoomId[]).filter(roomId => square(roomId) === id);
    const exitsOf = (id: RoomId) => {
      const exits: Partial<Record<Exit, RoomId>> = {};
      for (const roomId of group(id)) {
        const own = roomId === location ? exitsHere(location, side) : rooms[roomId].exits;
        for (const [exit, destination] of Object.entries(own) as [Exit, RoomId][]) {
          if (square(destination) !== id) {
            exits[exit] ??= destination;
          }
        }
      }
      // The player's own exits win where the group disagrees.
      if (square(location) === id) {
        Object.assign(exits, Object.fromEntries(Object.entries(exitsHere(location, side)).filter(([, destination]) => square(destination!) !== id)));
      }
      return exits;
    };
    const pictureOf = (id: RoomId) => pictures.find(picture => picture.rooms[id]);
    const seenSquare = (id: RoomId) => [...group(id), ...Object.keys(pictureOf(id)?.rooms ?? {}) as RoomId[]]
      .some(roomId => visited.has(roomId));
    const at = new Map<RoomId, { x: number; y: number }>();
    const taken = new Set<string>();
    // Puts a room on the grid, along with the rest of its picture if it has
    // one, and returns the rooms placed.
    const place = (id: RoomId, x: number, y: number): RoomId[] => {
      const picture = pictureOf(id);
      if (!picture) {
        at.set(id, { x, y });
        taken.add(`${x},${y}`);
        return [id];
      }
      const [column, row] = picture.rooms[id]!.square;
      return (Object.keys(picture.rooms) as RoomId[]).map(roomId => {
        const [roomColumn, roomRow] = picture.rooms[roomId]!.square;
        const spot = { x: x + roomColumn - column, y: y + roomRow - row };
        at.set(roomId, spot);
        taken.add(`${spot.x},${spot.y}`);
        return roomId;
      });
    };
    // How many squares an exit covers. Either end can say (mapSpan).
    const span = (from: RoomId, direction: Direction, to: RoomId) =>
      rooms[from].mapSpan[direction] ?? rooms[to].mapSpan[opposite[direction]] ?? 1;
    let frontier = place(square(location), 0, 0);
    for (let step = 0; step < reach; step++) {
      const next: RoomId[] = [];
      for (const id of frontier) {
        for (const direction of compass) {
          const destination = exitsOf(id)[direction];
          if (!destination || !seenSquare(square(destination)) || at.has(square(destination))) {
            continue;
          }
          const { x, y } = at.get(id)!;
          const squares = span(id, direction, destination);
          const [dx, dy] = offsets[direction].map(step => step * squares);
          if (!taken.has(`${x + dx},${y + dy}`)) {
            next.push(...place(square(destination), x + dx, y + dy));
          }
        }
      }
      frontier = next;
    }

    // The road's two sides run toward each exit that follows the road or
    // crosses onto another road. A side exit, like the walkway home, and
    // every exit of a place off the road or on single track, is a footpath.
    const isLane = (roomId: RoomId, direction: Direction) => {
      const room = rooms[roomId];
      const destination = exitsOf(roomId)[direction];
      const otherRoad = destination && rooms[destination].road;
      return Boolean(room.road && !room.singleTrack && destination && (!room.sideExits[direction] || (otherRoad && otherRoad !== room.road)));
    };
    const style = (roomId: RoomId) => rooms[roomId].road && roads[rooms[roomId].road!].mapStyle === 'trail' ? 'trail' : 'street';

    // Who's in sight, for the cells they stand in. If two share a spot, the
    // one Dogen freaks out about goes on top.
    const inSight = npcs.filter(npc => npcInSight(npc)).sort((a, b) => Number(freaksOut(a)) - Number(freaksOut(b)));
    const marksAt = (roomId: RoomId, picture?: MapPicture, car = false): MapCell['npcs'] =>
      inSight.filter(npc => !npc.away && square(npc.room) === square(roomId)).map(npc => ({
        mark: npcKinds[npc.kind].mark,
        marker: picture?.rooms[npc.room]?.at ?? (npc.side ? (rooms[npc.room].mapSides[npc.side] ?? npc.side as MapSpot) : 'center'),
        end: car ? opposite[npcHeading(npc)] : undefined,
      }));

    // The off-leash dog goes on top of anyone else. It's on the player's side.
    const looseDogAt = (roomId: RoomId, picture?: MapPicture, car = false): MapCell['npcs'] =>
      looseDogSeen().filter(({ room }) => square(room) === square(roomId)).map(({ room, direction }) => {
        const { road, singleTrack, mapSides } = rooms[room];
        const onSide = !road || singleTrack ? undefined : road === rooms[location].road && side ? side : roads[road].start;
        return {
          mark: friendly.mark,
          marker: picture?.rooms[room]?.at ?? (onSide ? (mapSides[onSide] ?? onSide as MapSpot) : 'center'),
          end: car ? direction as Direction : undefined,
        };
      });
    const everyoneAt = (...where: Parameters<typeof marksAt>) => [...marksAt(...where), ...looseDogAt(...where)];

    const cells: MapCell[] = [];
    for (const [roomId, { x, y }] of at) {
      const room = rooms[roomId];
      const picture = pictureOf(roomId);
      const members = group(roomId).map(id => rooms[id]);
      const ways = compass.filter(direction => exitsOf(roomId)[direction]);
      const cell: MapCell = {
        x, y, seen: true, here: roomId === square(location),
        style: style(roomId),
        lanes: ways.filter(direction => isLane(roomId, direction)),
        paths: picture ? [] : [...ways.filter(direction => !isLane(roomId, direction)), ...room.mapOnward],
        lining: Object.assign({}, ...members.map(member => member.mapLining)),
        gaps: Object.assign({}, ...members.map(member => member.mapGaps)),
        obstacles: Object.assign({}, ...members.map(member => member.mapObstacles)),
        items: portableItems.filter(item => item.mapMark
          && liesIn(item).some(itemRoom => picture ? itemRoom in picture.rooms : square(itemRoom) === roomId)).map(item => item.mapMark!),
        npcs: everyoneAt(roomId, picture, parkedCars.has(roomId)),
      };
      const car = parkedCars.get(roomId);
      if (car) {
        cell.car = { kind: car.kind, side: room.mapSides[car.side] ?? car.side as MapSpot };
        if (cell.here && heading) {
          cell.end = opposite[heading];
        }
      }
      // A picture's first room stands for all of them.
      if (picture) {
        // The chickens are in the picture of the coop until they've gone in.
        const drawing = chickensIn && picture.rooms[coopRoom]
          ? picture.drawing.map(line => [...line].map(mark => chickens.mapMarks.includes(mark) ? ' ' : mark).join(''))
          : picture.drawing;
        cell.picture = { left: picture.left ?? 0, top: picture.top, drawing };
        cell.marker = picture.rooms[location]?.at;
        cell.here = Boolean(cell.marker);
      } else if (cell.here) {
        cell.marker = side ? (rooms[location].mapSides[side] ?? side as MapSpot) : 'center';
      }
      if (!picture || Object.keys(picture.rooms)[0] === roomId) {
        cells.push(cell);
      }
      // A path the player can't take carries on faintly into the next square.
      for (const direction of room.mapOnward) {
        const [dx, dy] = offsets[direction];
        const key = `${x + dx},${y + dy}`;
        if (!taken.has(key)) {
          taken.add(key);
          cells.push({
            x: x + dx, y: y + dy, seen: false, here: false, style: style(roomId),
            lanes: [], paths: [opposite[direction], direction], lining: {}, obstacles: {}, gaps: {}, items: [],
            npcs: inSight.filter(npc => npc.away && npc.room === roomId).map(npc => ({ mark: npcKinds[npc.kind].mark, marker: 'center' })),
          });
        }
      }
      // The squares between this room and the next, where the way is long,
      // look like the room that sets the span. The way into a room not yet
      // visited is the road or path carrying on up to its square and through
      // it, drawn faintly, with nothing beside it. A way into single track
      // is one line from the start, so the narrowing shows ahead of time.
      for (const direction of ways) {
        const destination = exitsOf(roomId)[direction]!;
        const seen = seenSquare(square(destination));
        if (seen && (!room.mapSpan[direction] || !at.has(square(destination)))) {
          continue;
        }
        const squares = span(roomId, direction, destination);
        const [dx, dy] = offsets[direction];
        // A picture has no road of its own, so the road it opens onto says.
        const onRoad = isLane(roomId, direction) || Boolean(picture && isLane(square(destination), opposite[direction]));
        const lane = onRoad && (seen || !rooms[destination].singleTrack);
        const through = [opposite[direction], direction];
        for (let step = 1; step <= (seen ? squares - 1 : squares); step++) {
          const key = `${x + dx * step},${y + dy * step}`;
          if (taken.has(key)) {
            break;
          }
          taken.add(key);
          cells.push({
            x: x + dx * step, y: y + dy * step, seen, here: false, style: style(roomId),
            lanes: lane ? through : [], paths: lane ? [] : step < squares ? through : [opposite[direction]],
            lining: seen ? room.mapLining : {}, obstacles: {}, items: [],
            gaps: lane && step === squares ? rooms[square(destination)].mapGaps : {},
            npcs: !seen && step === squares ? everyoneAt(destination) : [],
          });
        }
      }
    }
    return { cells };
  }

  // Everything the player can examine right now, with the words that name it.
  // A carried item travels with the player, while scenery and sightings can
  // only be examined where they are.
  function examinableHere(): Examinable[] {
    const things: Examinable[] = [...(dogen.stop?.things ?? [])];
    // Ahead of the box of dog treats, which the player may have along.
    if (location === dogenContent.box.room) {
      things.push({
        words: ['box', 'dogen box', 'dogen’s box', 'dogen\'s box', 'his box', 'cardboard box', ...['marked', 'named', 'called', 'labeled', 'labelled'].map(word => `box ${word} dogen`)],
        detail: dogen.inBox ? dogenContent.box.full : dogenContent.box.empty,
      });
    }
    for (const item of portableItems) {
      if (usedItems.has(item.name)) {
        continue; // eaten
      }
      const { readText } = objectContent.portable[item.name] as { readText?: string };
      const words = item.name === cornerToy ? [toyName, ...(toy.words ?? []), item.name, ...item.aliases] : [item.name, ...item.aliases];
      if (carriedItems.has(item.name)) {
        things.push({
          words,
          readText,
          detail: item.name === 'leash' && dogen.leashed ? dogenContent.leashDetail : itemText(item.name, 'carriedDetail'),
        });
      } else if (liesHere(item)) {
        things.push({
          words,
          readText,
          detail: item.name === 'leash' && !leashOnHook()
            ? leashThing()!.hang!.hangingText
            : itemText(item.name, 'detail'),
        });
      }
    }
    if (!ended) {
      things.push({ words: ['dogen'], detail: (fog && getScene().dogenLine) ?? dogen.stop?.beats[0].doing ?? (dogen.inBox ? dogenContent.box.sitting : undefined) ?? dogenContent.detail[dogen.calming ? 'upset' : !dogen.leashed ? 'loose' : tiredOut() ? 'tired' : 'leashed'] });
    }
    if (fullBags) {
      things.push({ words: ['full poo bag', 'full poo bags', 'full bag', 'full bags'], detail: poopRules.fullBag });
    }
    if (fog) {
      things.push({ words: ['fog', 'mist'], detail: fogRules.examine }, { words: ['me', 'myself'], detail: feeling(player.mood) });
      if (fogPlace()?.bin) {
        const { can, dispenser } = fogRules.bin.things;
        things.push({ words: ['garbage can', 'garbage', 'trash can', 'trash', 'can', 'bin', 'lid'], detail: can }, { words: ['poo bag dispenser', 'dispenser', 'post', 'roll'], detail: dispenser });
      }
      return things;
    }
    if (poopsNearby().length) {
      things.push({ words: ['poop', 'poo', 'dogen’s poop'], detail: poopRules.examine });
    }
    things.push({ words: ['me', 'myself'], detail: feeling(player.mood) });
    // The hook's description follows the leash, so it is a rule, not scenery.
    if (location === 'entryway') {
      things.push({
        words: ['hook'],
        detail: leashOnHook() ? objectContent.home.hookWithLeash : objectContent.home.hookWithoutLeash,
      });
    }
    if (location === coopRoom) {
      things.push(
        { words: chickens.words.chickens, detail: chickens.chickens[coopState()] },
        { words: chickens.words.coop, detail: chickens.coop[coopState()] },
      );
    }
    // A thing holding the leash mentions it.
    things.push(...scenery.filter(thing => thing.seenFrom.includes(location))
      .map(thing => leashHanging() && leashSpot.on === thing.name && leashSpot.room === location
        ? { ...thing, detail: `${thing.detail} ${thing.hang!.hangingText}` }
        : thing));
    things.push(...(sightingThings[location] ?? []));
    if (location === poopRules.dislikesDogs.room) {
      things.push({ words: peopleHere()[0].words, detail: egg.examine[eggGiven() ? 'after' : 'before'] });
    }
    if (location === ferrari.room) {
      const { before, after, slimJim } = ferrari.examine;
      things.push({ words: ferrari.words, detail: keyGiven() ? after : before });
      if (!keyGiven()) {
        things.push({ words: ['slim jim', 'slimjim', 'strip of metal'], detail: slimJim });
      }
    }
    if (hearsCorner()) {
      const { dogs: barkers, dogsQuiet, fence, house } = corner.examine;
      things.push(
        { words: ['large dogs', 'dogs', 'three dogs', 'big dogs', 'barking', cornerName.toLowerCase(), ...dogs.map(breed => breed.replace(/^an? /, '').toLowerCase())], detail: dogsHaveToy() ? dogsQuiet : barkers },
        { words: ['fence', 'yard', 'corner yard'], detail: fence },
        { words: ['man in the house', 'someone', 'house', 'voice', 'owner', 'yelling'], detail: house },
      );
    }
    // “dog” or “walker” could be any of the dogs in sight, so each has a name
    // of its own.
    for (const npc of npcs.filter(npc => npcInSight(npc))) {
      const { who, walker, words = [], detail } = npcKinds[npc.kind];
      const name = who.replace(/^an? /, '').replace('{hat}', hat).toLowerCase();
      things.push({ words: [name, ...words, ...(walker ? [`${name} dog`, `${name}’s walker`] : [])], detail: npcText(detail, npc) });
    }
    if (looseDog) {
      things.push(
        { words: ['samoyed', 'sammy', 'loose dog', 'dog', 'off-leash dog', 'off leash dog', 'friendly dog', 'other dog', 'white dog', 'fluffy dog', 'unleashed dog', 'collar'], detail: friendly.detail },
        { words: ['owner', 'its owner', 'person', 'small shape', 'someone'], detail: friendly.owner },
      );
    }
    return things;
  }

  // Inspection reads the world without changing it. It looks only at what is
  // here, so `examine bench` finds whichever bench is in front of you. An
  // exact name wins; otherwise part of a name will do, so `examine library`
  // finds the little free library.
  function inspectObject(name: string): string {
    const object = looseDog ? name.replace(/^(?:loose )?dog(?:[’']s)? (?=owner$)/, '') : name;
    const things = examinableHere();
    const exact = things.find(thing => thing.words.includes(object));
    if (exact) {
      return exact.detail;
    }
    const partial = things.filter(thing => thing.words.some(word => namesPart(word, object)));
    if (partial.length === 1) {
      return partial[0].detail;
    }
    if (partial.length > 1) {
      const names = partial.map(thing => `the ${withCapitals(thing.words.find(word => namesPart(word, object))!)}`);
      return `Which do you mean: ${new Intl.ListFormat('en', { type: 'disjunction' }).format(names)}?`;
    }
    // Something the room mentions but nobody has described yet.
    if (!unremarkable.includes(object) && mentionsHere(object)) {
      return 'Nothing about that stands out.';
    }
    return fog ? fogRules.cantSee : 'You can’t see that here.';
  }

  // Reading is looking at something, except for what has its own `readText`.
  // With nothing named, or only “it”, that's what is meant. It's free, too.
  function readObject(object = 'it'): string | undefined {
    const things = examinableHere();
    const readable = things.find(thing => thing.readText && (object === 'it' || thing.words.includes(object)));
    return readable?.readText ?? (object === 'it' ? undefined : inspectObject(object));
  }

  // Whether the text the player can see here mentions the phrase as whole words.
  function mentionsHere(phrase: string): boolean {
    const scene = getScene();
    const lines = [
      scene.description,
      ...scene.looseItems.map(item => item.description),
      ...scene.parkedCars,
    ];
    const escaped = phrase.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const pattern = new RegExp(`(^|[^\\p{L}])${escaped}s?($|[^\\p{L}])`, 'iu');
    return lines.some(line => pattern.test(line));
  }

  // Every action goes through here. When it changed the player's mood, they
  // read how they feel now, or they've had enough and go home.
  function act(action: Action): ActionResult {
    const moodBefore = player.mood;
    let result = takeAction(action);
    if (closeCall) {
      closeCall = false;
      result = withNotes(result, [egg.closeCalls[closeCalls++ % egg.closeCalls.length]]);
    }
    if (player.mood === moodBefore || ended) {
      return result;
    }
    const notes = result.kind === 'moved' ? result.notes ?? [] : [result.text];
    if (player.mood >= playerContent.limit) {
      return message([...notes, goHomeFedUp()].join(' '));
    }
    notes.push(player.mood < moodBefore ? playerContent.better : feeling(player.mood));
    return result.kind === 'moved' ? { kind: 'moved', notes } : message(notes.join(' '));
  }

  // The player takes Dogen home from wherever they are, and the game is over
  // (Mike, 2026-12-24). The day still goes well if he's tired out.
  function goHomeFedUp(): string {
    const { out, home } = playerContent.enough;
    const text = location === 'entryway' ? home : out;
    ended = 'fedUp';
    location = 'entryway';
    side = undefined;
    heading = undefined;
    frontDoorOpen = false;
    entrywayAnimal = undefined;
    dogen.leashed = false;
    dogen.calming = 0;
    dogen.stop = undefined;
    carriedItems.add('leash');
    return `${text}\n\n${later()}`;
  }

  // Set when the player tried to get indoors with the off-leash dog on its way.
  // It gets there first, which takes a turn.
  let caughtOutside = false;

  // What the player does, and then what the world does about it. Walking and
  // waiting take a turn; nothing else does. Crossing is free, so there's
  // always time to get out of someone's way (Mike, 2026-12-22). While
  // Dogen needs calming, whatever the player tries goes to that instead, except
  // petting him, which works at any time (Mike, 2026-12-24). The ball, a stick
  // or a treat takes the same turn and cheers the player up. While
  // he's stopped to sniff or play, only waiting passes the time, so everything
  // else is free. Nothing hurries him but, now and then, a waved stick.
  // Once the game has ended, nothing more happens.
  function takeAction(action: Action): ActionResult {
    if (ended) {
      return message(dogenContent.over);
    }
    if (fog) {
      return actInFog(action);
    }
    const from = { room: location, side };
    caughtOutside = false;
    if (dogen.calming && action.type !== 'listen' && action.type !== 'pet' && action.type !== 'looseDog') {
      const lines = calmingLines(dogen.calming);
      const aid = calmingAid(action);
      calmDogen();
      if (aid) {
        changePlayerMood('calming');
      }
      takeTurn(from, true);
      const line = lines[Math.floor(random() * lines.length)];
      // The off-leash dog gets there even if something else upset him first,
      // and goes once he's calm.
      const call = looseDog && ` ${friendly.calls[ownerCalls++ % friendly.calls.length]}`;
      if (looseDog) {
        looseDog = dogen.calming ? { ...looseDog, state: 'here' } : undefined;
      }
      const text = `${aid ? `${aid} ` : ''}${line}${call ?? ''}`;
      if (fogComing && !dogen.calming) {
        return { kind: 'moved', notes: [text, fogComesIn()] };
      }
      return message(text);
    }
    const result = perform(action);
    const moved = location !== from.room;
    const crossed = !moved && side !== from.side;
    const waited = action.type === 'wait';
    const tookTurn = moved || waited || caughtOutside;
    let met: Npc[] = [];
    if (tookTurn) {
      met = takeTurn(from);
    } else if (crossed) {
      keepApart();
      met = npcs.filter(isBeside);
    }
    if (!dogen.stop && calmingAid(action) && upsetterInSight()) {
      headedOff = true;
    }
    // Once Dogen freaks out, nobody notices who he ignores. A treat, a stick or
    // the ball beforehand sometimes averts it (Mike, 2026-12-24), but not while
    // he's stopped and busy.
    const tooNear = met.find(freaksOut);
    const looseDogArrives = tookTurn && looseDog?.state === 'coming';
    const letsGoBy = Boolean((tooNear || looseDogArrives) && headedOff && !dogen.stop && random() < dogenContent.give.averts);
    const averted = letsGoBy ? tooNear : undefined;
    const upsetting = letsGoBy ? undefined : tooNear;
    if (tooNear || looseDogArrives || !upsetterInSight()) {
      headedOff = false;
    }
    if ((upsetting || (looseDogArrives && !letsGoBy)) && npcContent.calmingTurns) {
      upsetDogen(npcContent.calmingTurns, upsetting ? 'freakout' : 'friendly');
    }
    const { tooClose, averted: letBy } = npcContent.text;
    const notes = upsetting ? [npcText(tooClose, upsetting)] : averted ? [npcText(letBy, averted)] : [];
    if (looseDogArrives) {
      notes.push(looseDogText(letsGoBy ? friendly.averted : friendly.arrives));
      looseDog = dogen.calming ? { ...looseDog!, state: 'here' } : undefined;
    } else if (crossed && looseDog) {
      notes.push(friendly.across);
    }
    const pooped = !dogen.calming && tookTurn ? quietTurn() : [];
    notes.push(...pooped);
    // Someone who walks up while he's stopped still upsets him: he won't get
    // out of the way (Mike, 2026-12-23).
    if (!dogen.calming && !pooped.length) {
      const about = dogen.stop
        ? waited ? waitForDogen(dogen.stop) : undefined
        : moved || crossed ? tiredOut() ? tiredMove(moved) : maybeStop(moved) : undefined;
      notes.push(...(about ? [about] : []));
    }
    // What he's doing comes first, and then who he ignores while he does it.
    const unnoticed = met.filter(npc => npc !== averted);
    if (!upsetting && unnoticed.length) {
      notes.push(ignoring(unnoticed, notes.at(-1)));
    }
    const calledOut = tookTurn && !ended ? looseDogTurn() : undefined;
    if (calledOut) {
      notes.push(calledOut);
    }
    return withNotes(result, notes);
  }

  // Adds what happened after an action to what the player reads about it.
  function withNotes(result: ActionResult, notes: string[]): ActionResult {
    if (!notes.length) {
      return result;
    }
    return result.kind === 'moved'
      ? { kind: 'moved', notes: [...(result.notes ?? []), ...notes] }
      : message([result.text, ...notes].join(' '));
  }

  // Opening the front door at home while Dogen is off the leash (Mike,
  // 2026-12-23). A loud vehicle ends the game before the walk begins, and an
  // animal costs turns. Nothing says to leash him first: the player works
  // that out.
  function openDoorOnLooseDogen(): ActionResult {
    const { door } = dogenContent;
    const one = (choices: readonly string[]) => choices[Math.floor(random() * choices.length)];
    switch (pick(outsideKinds, kind => door.outside[kind])) {
      case 'nothing':
        frontDoorOpen = true;
        return message(door.nothing);
      case 'vehicle':
        frontDoorOpen = true;
        ended = 'refused';
        dogen.mood = MAX_MOOD;
        return message(door.vehicle.replace('{vehicle}', one(door.vehicles)));
      case 'animal':
        // The player closes the door again, so it never ends up open.
        upsetDogen(door.calmingTurns);
        return message(door.animal.replace('{animal}', one(door.animals)));
    }
  }

  function perform(action: Action): ActionResult {
    switch (action.type) {
      case 'listen': {
        const heard = [
          ...(looseDog ? [looseDogText(friendly.listen)] : []),
          ...(hearsCorner() ? [cornerSound(), nextYell()] : []),
          ...(location === ferrari.room ? [ferrari.listen[keyGiven() ? 'after' : 'before']] : []),
          ...(hearsMutter() ? [nextMutter()] : []),
        ];
        if (heard.length) {
          return message(heard.join(' '));
        }
        if (location !== trumpetRoom || !trumpetPractice) {
          return message('You hear nothing new.');
        }
        return message(trumpetPlaysFifthBar
          ? 'Four familiar bars drift over from 010. After a pause, Theo gets through a fifth.'
          : 'Theo reaches the end of the fourth bar and starts over.');
      }

      case 'wait':
        if (location === rabbitRoom && !rabbitsSettled) {
          rabbitsSettled = true;
          return message('You stand still. One rabbit starts chewing again, then the other joins in.');
        }
        return message('You wait a moment.');

      // None of these work on him, stopped or not. They're free, too.
      case 'distract': {
        const { distract, leash } = dogenContent;
        const { how } = action;
        const item = distractionItems[how];
        if (item && !itemsNamed(item).some(({ name }) => carriedItems.has(name))) {
          return message(how === 'ball' ? distract.noBall : distract.noStick);
        }
        if (how === 'leash' && !dogenComesAlong()) {
          return message(dogen.leashed ? leash.noLeash : leash.notOn);
        }
        // The first wave each time he stops can get him going again. More of
        // them can't, or free waves would do away with the waiting.
        if (how === 'stick' && dogen.stop && !dogen.stop.waved) {
          dogen.stop.waved = true;
          if (random() < distract.stickWorks) {
            const { done } = dogen.stop;
            endStop();
            return message(`${distract.stick} ${done}`);
          }
        }
        if (how === 'ball' && !dogen.stop && soothe()) {
          changePlayerMood('calming');
        }
        const answer = dogen.stop?.beats[0].wont ?? (item ? undefined : distract.looks);
        return message([distract[how], ...(answer ? [answer] : [])].join(' '));
      }

      // Nothing the player says or does changes the owner's mind, or the dog's.
      case 'looseDog':
        return message(!looseDog ? 'You can’t see that here.'
          : action.to === 'dog' ? friendly.ignores : friendly.answers[ownerAnswers++ % friendly.answers.length]);

      // Petting and giving him things can cheer the player up. None of it gets
      // him moving, and he takes nothing while he's stopped.
      case 'pet':
        cheerUp('petting');
        return message(dogenContent.pet);

      // His box in the garage. Telling him to sit in it is the one thing he
      // does because he's told, and it cheers everyone up (Mike, 2026-12-25).
      case 'box': {
        const { box } = dogenContent;
        if (location !== box.room) {
          return message(box.none);
        }
        if (action.how === 'leaveIt') {
          return message(box.leaveIt);
        }
        if (dogen.stop) {
          return message(dogen.stop.beats[0].wont);
        }
        const wantsIn = action.how === 'sit';
        if (dogen.inBox === wantsIn) {
          return message(wantsIn ? box.already : box.notIn);
        }
        dogen.inBox = wantsIn;
        if (wantsIn) {
          cheerUp('box');
          soothe(box.calms);
        }
        return message(wantsIn ? box.sits : box.out);
      }

      // Anything the player carries can be offered to him (Mike, 2026-12-24).
      case 'give': {
        const { give, distract } = dogenContent;
        const here = itemsNamed(action.object).find(item => item.dogenText && liesHere(item));
        if (here && !dogen.stop) {
          return message(here.dogenText!);
        }
        const item = itemsNamed(action.object).find(({ name }) => carriedItems.has(name));
        const isStick = itemsNamed('stick').some(({ name }) => itemsNamed(action.object).some(named => named.name === name));
        const isBall = item ? item.name === squeakyBall : itemsNamed(action.object).some(({ name }) => name === squeakyBall);
        if (!item) {
          const [named] = itemsNamed(action.object);
          return message(isBall ? distract.noBall : isStick ? distract.noStick : named ? `You don’t have the ${itemName(named)}.` : 'You don’t have that.');
        }
        if (dogen.stop) {
          return message(dogen.stop.beats[0].wont);
        }
        if (isBall) {
          giveCheers('ballToss');
          return message(give.ball);
        }
        if (isStick) {
          giveCheers('stickGift');
          return message(give.stick);
        }
        if (dogTreats.includes(item.name)) {
          // The first one helps his mood the most, and isn't used up while he's
          // already calm.
          if (soothe(treatHelps ? give.treatCalms : give.calms)) {
            treatHelps = false;
            changePlayerMood('calming');
          }
          return message(give.treat);
        }
        return message(give.other.replace('{item}', itemName(item)));
      }

      // Over the fence to the dogs on the corner. Only their own toy is any use.
      case 'giveCornerDogs': {
        const { give, fence } = corner;
        const { object } = action;
        const meansToy = namesToy(object) || /^(?:it|this|that)$/.test(object);
        const named = itemsNamed(object);
        const item = meansToy && carriedItems.has(cornerToy) ? portableItems.find(({ name }) => name === cornerToy)
          : named.find(({ name }) => carriedItems.has(name));
        if (!item) {
          return message(meansToy && dogsHaveToy() ? give.given : named.length ? `You don’t have the ${itemName(named[0])}.` : 'You don’t have that.');
        }
        if (!side || fence[location] !== side) {
          return message(give.tooFar);
        }
        if (item.name === squeakyBall) {
          return message(give.ball);
        }
        if (item.name !== cornerToy) {
          return message(dogsHaveToy() ? give.busy : give.other.replace('{item}', itemName(item)));
        }
        carriedItems.delete(cornerToy);
        usedItems.add(cornerToy);
        leaveOnPorch('corner');
        return message(`${fillCorner(give.toy)} ${nextYell()}`);
      }

      case 'frontDoor':
        if (!frontDoorRooms.includes(location)) {
          return message('The front door is out of reach here.');
        }
        if (frontDoorOpen === action.open) {
          return message(action.open ? 'The front door is already open.' : 'The front door is already closed.');
        }
        if (action.open && !dogen.leashed) {
          return openDoorOnLooseDogen();
        }
        frontDoorOpen = action.open;
        return message(action.open ? 'You open the front door.' : 'You close the front door.');

      case 'takeLeash':
      case 'takeItem': {
        const object = action.type === 'takeLeash' ? 'leash' : action.object;
        if (object === undefined) {
          return takeEverything(action.type === 'takeItem' ? action.except : undefined);
        }
        const item = findItem(object);
        if (dogen.stop?.kind === 'stick' && item && itemsNamed('stick').includes(item) && !liesHere(item) && !carriedItems.has(item.name)) {
          return message(dogenContent.stops.stick.holding);
        }
        if (!item) {
          return message('There is nothing by that name you can take.');
        }
        if (carriedItems.has(item.name) && !item.endless) {
          return message(`You already have the ${itemName(item)}.`);
        }
        if (!liesHere(item)) {
          return message(`There is no ${itemName(item)} here.`);
        }
        if (item.stays) {
          return message(item.stays);
        }
        const takeText = pickUp(item);
        return message(action.type === 'takeItem' && action.several && item.endless ? `One at a time. ${takeText}` : takeText);
      }

      case 'pickUpPoop':
        return pickUpPoop();

      case 'throwAway':
        return throwAway(action.object);

      // Nothing the player picks up goes back, but some things say why where
      // they came from.
      case 'putBack': {
        const item = findItem(action.object);
        if (!item || !carriedItems.has(item.name)) {
          return message(item ? `You don’t have the ${itemName(item)}.` : 'You don’t have that.');
        }
        const { putBackText } = objectContent.portable[item.name] as { putBackText?: string };
        return message(!fog && item.rooms.includes(location) && putBackText ? putBackText : poopRules.throwAway.notThat);
      }

      case 'useSanitizer': {
        const { used, notNeeded, none } = poopRules.sanitizer;
        if (!carriedItems.has('hand sanitizer')) {
          return message(none);
        }
        const text = messyHand ? used : notNeeded;
        messyHand = false;
        return message(text);
      }

      // Leashing him picks the leash up first if it's here.
      case 'leashDogen': {
        if (dogen.leashed) {
          return message(dogenContent.leash.already);
        }
        const notes: string[] = [];
        if (leashHanging()) {
          if (location !== leashSpot.room) {
            return message(dogenContent.leash.noLeash);
          }
          notes.push((perform({ type: 'takeLeash' }) as { text: string }).text);
        }
        dogen.leashed = true;
        return message([...notes, dogenContent.leash.on].join(' '));
      }

      // The leash comes off only at home with the door closed. After a walk,
      // that's the end of the game (Mike, 2026-12-23).
      case 'unleashDogen': {
        const { leash } = dogenContent;
        if (!dogen.leashed) {
          return message(leash.notOn);
        }
        if (location !== 'entryway') {
          return message(leash.outside);
        }
        if (frontDoorOpen) {
          return message(leash.doorOpen);
        }
        dogen.leashed = false;
        const text = action.toHook ? leash.offToHook : leash.off;
        if (!beenOut()) {
          return message(text);
        }
        ended = 'home';
        return message(`${text} ${dogenContent.home}\n\n${later()}`);
      }

      case 'returnLeash':
        return perform({ type: 'hangLeash', on: 'hook' });

      // The hook by the door is a rule of its own. Anywhere else, the leash
      // can hang on scenery that content/objects.yaml marks as hangable.
      case 'hangLeash': {
        const on = action.on ?? (location === 'entryway' ? 'hook' : undefined);
        if (!on) {
          return message('Hang the leash on what?');
        }
        if (on === 'hook') {
          if (location !== 'entryway') {
            return message('There is no hook here.');
          }
          if (leashOnHook()) {
            return message('The leash is already on the hook.');
          }
        }
        // Only scenery here counts, by its full name or part of it, as for
        // `examine`: “hang leash on library” finds the little free library.
        const here = scenery.filter(thing => thing.seenFrom.includes(location));
        const thing = on === 'hook' ? undefined
          : here.find(thing => thing.words.includes(on)) ??
            here.find(thing => thing.words.some(word => namesPart(word, on)));
        if (on !== 'hook') {
          if (!thing && !findItem(on) && !(location === coopRoom && chickens.words.coop.includes(on))) {
            return message('You can’t see that here.');
          }
          if (!thing?.hang) {
            return message('That’s no place to hang the leash.');
          }
          if (leashHanging() && leashSpot.on === thing.name && leashSpot.room === location) {
            return message(`The leash is already on the ${on}.`);
          }
        }
        if (!carriedItems.has('leash')) {
          return message('You don’t have the leash.');
        }
        // Dogen has to come off it before it goes back on the hook. Hung
        // anywhere else, it keeps him there until the player takes it back.
        if (!thing && dogen.leashed) {
          const result = perform({ type: 'unleashDogen', toHook: true });
          if (!dogen.leashed) {
            carriedItems.delete('leash');
            leashSpot = { room: location, on: 'hook' };
          }
          return result;
        }
        carriedItems.delete('leash');
        leashSpot = { room: location, on: thing?.name ?? 'hook' };
        const hung = thing?.hang?.text ?? 'You hang the leash back on the hook.';
        return message(dogen.leashed ? `${hung} ${dogenContent.otherEnd}` : hung);
      }

      // Feeding anything but the chickens, which nobody else is up for.
      case 'feed': {
        const { target } = action;
        const here = scenery.filter(thing => thing.seenFrom.includes(location));
        const thing = target === undefined ? undefined
          : here.find(thing => thing.words.includes(target)) ??
            here.find(thing => thing.words.some(word => namesPart(word, target)));
        return message(thing ? `You can’t feed the ${thing.name}.` : target ? 'You can’t see that here.' : 'There is nothing here to feed.');
      }

      // Feed brings the chickens to wherever it lands. Out here that's within
      // reach of Dogen, so only the coop will do, and only that uses it up:
      // the player can't run out before it's worked.
      case 'feedChickens': {
        const { feed, item } = chickens;
        if (action.object) {
          const offered = findItem(action.object);
          if (!offered || (!carriedItems.has(offered.name) && offered.name !== item)) {
            return message(offered ? `You don’t have the ${itemName(offered)}.` : 'You don’t have that.');
          }
          if (offered.name !== item) {
            return message(feed.refuse.replace('{item}', itemName(offered)));
          }
        }
        if (!carriedItems.has(item)) {
          return message(chickensIn ? feed.fed : feed.none);
        }
        if (!action.inCoop) {
          return message(feed.inYard);
        }
        if (!coopOpen) {
          return message(feed.closed);
        }
        carriedItems.delete(item);
        usedItems.add(item);
        chickensIn = true;
        return message(feed.inCoop);
      }

      case 'catchChickens':
        return message(chickens.catch[chickensIn ? 'in' : 'out']);

      // Closing the coop early does no harm: it opens again. With the chickens
      // inside, it's a good deed.
      case 'coopDoor': {
        const { door } = chickens;
        if (location !== coopRoom) {
          return message(door.notHere);
        }
        if (action.open && coopState() === 'safe') {
          return message(door.leaveIt);
        }
        if (coopOpen === action.open) {
          return message(action.open ? door.isOpen : door.isClosed);
        }
        coopOpen = action.open;
        if (action.open) {
          return message(door.open);
        }
        if (!chickensIn) {
          return message(door.closeOut);
        }
        leaveOnPorch('chickens');
        turnedUp.add(egg.item);
        return message(door.closeIn);
      }

      case 'giveTo':
        return giveTo(action.who, action.object);

      case 'talk':
        if (action.who === 'bill') {
          return message(side === ferrari.side ? ferrari.talk[keyGiven() ? 'after' : 'before'] : ferrari.give.tooFar);
        }
        return perform({ type: 'knock' });

      // Unlocking it is Bill's to do, so the key goes to him.
      case 'openFerrari':
        if (carriedItems.has(ferrari.item) || side !== ferrari.side) {
          return carriedItems.has(ferrari.item) ? giveTo('bill', ferrari.item) : message(ferrari.give.tooFar);
        }
        return message(ferrari.give.noKey[keyGiven() ? 'after' : 'before']);

      // Out of the fog he follows the player.
      case 'follow':
        return message(tiredOut() ? pullsHome(oneOf(dogenContent.homeward.pulls)) : fogRules.notYet);

      // Only the garbage can in the fog asks.
      case 'lighten':
        return throwAway('bags');

      case 'wear': {
        const item = findItem(action.object);
        if (!item || !(carriedItems.has(item.name) || liesHere(item))) {
          return message(item ? `You don’t have the ${itemName(item)}.` : 'You don’t have that.');
        }
        return message((objectContent.portable[item.name] as { wearText?: string }).wearText ?? `You can’t wear the ${itemName(item)}.`);
      }

      // Knocking with the egg in hand is as good as offering it.
      case 'knock': {
        const { room, side: theirSide } = poopRules.dislikesDogs;
        if (location !== room || side !== theirSide) {
          return message(location === room ? egg.give.tooFar : 'Nobody comes to the door.');
        }
        if (carriedItems.has(egg.item)) {
          return giveTo('walter', egg.item);
        }
        return message(egg.knock[eggGiven() ? 'after' : 'before']);
      }

      case 'takeFromCoop':
        return message(egg.stealing);

      case 'eat': {
        const item = findItem(action.object);
        if (!item || !(carriedItems.has(item.name) || liesHere(item))) {
          return message(item ? `You don’t have the ${itemName(item)}.` : 'You don’t have that.');
        }
        return message((objectContent.portable[item.name] as { eatText?: string }).eatText ?? `You don’t want to eat the ${itemName(item)}.`);
      }

      case 'cross': {
        const room = rooms[location];
        const what = action.what;
        if (room.road && (!what || roads[room.road].words.includes(what))) {
          if (room.singleTrack) {
            return message(roads[room.road].singleTrack!);
          }
          if (!dogenComesAlong()) {
            return message(dogenContent.stay);
          }
          if (dogen.stop) {
            return message(`${dogenContent.stops.pushing} ${dogen.stop.beats[0].wont}`);
          }
          side = otherSide(room.road, side!);
          return { kind: 'moved', notes: [`You cross ${roads[room.road].name}.`] };
        }
        // Crossing another road here means taking one of the room's exits,
        // like trying to cross Lotus Lane at the stop.
        const other = (Object.keys(room.crossings) as RoadId[]).find(roadId => !what || roads[roadId].words.includes(what));
        if (other) {
          return perform({ type: 'move', exit: room.crossings[other]! });
        }
        if (!room.road) {
          return message('There’s nothing to cross here.');
        }
        const named = (Object.keys(roads) as RoadId[]).filter(roadId => roads[roadId].words.includes(what!));
        if (named.length === 1) {
          const name = roads[named[0]].name;
          return message(`${name[0].toUpperCase()}${name.slice(1)} isn’t here.`);
        }
        return message(`There’s no ${what} to cross here.`);
      }

      case 'move': {
        const exit = action.exit;
        const destination = exitsHere(location, side)[exit];
        const sideSpecific = side !== undefined && rooms[location].exitsFromSide[side]?.[exit] !== undefined;
        const throughFrontDoor = (location === 'entryway' && destination === 'porch') ||
          (location === 'porch' && destination === 'entryway');

        if (throughFrontDoor && !frontDoorOpen) {
          return message('The front door is closed.');
        }
        if (destination && !dogenComesAlong()) {
          return message(dogenContent.stay);
        }
        if (destination && dogen.stop) {
          return message(`${dogenContent.stops.pushing} ${dogen.stop.beats[0].wont}`);
        }
        // A car parked on this side blocks the way past it. The way back and
        // the other side stay open.
        const blocking = carInTheWay();
        if (destination && blocking?.direction === exit) {
          return message(objectContent.parking[blocking.car.kind].refusal);
        }
        // South from 008 crosses back to 001; south again goes down the walkway
        // (Mike, 2026-12-22).
        const exitSide = rooms[location].sideExits[exit];
        const exitAcross = Boolean(exitSide && exitSide !== side && !sideSpecific);
        if (exitAcross && !action.through && leadsAcross(exit)) {
          return perform({ type: 'cross' });
        }
        // The dogs on the corner scare him until they have their toy back.
        if (destination && exit === tooScared()) {
          return message(`${corner.refusal} ${nextYell()}`);
        }
        // Naming a place across the road doesn't walk into someone Dogen
        // freaks out about on the way. Crossing on purpose still can.
        const inTheWay = destination && exitAcross &&
          npcs.find(npc => freaksOut(npc) && !npc.away && samePlace(npc, { room: location, side: exitSide }));
        if (inTheWay) {
          return message(npcText(npcContent.text.staySafe, inTheWay));
        }
        const goingIn = destination && indoorRooms.includes(destination) && !indoorRooms.includes(location);
        if (goingIn && fullBags) {
          return message(poopRules.indoors[fullBags > 1 ? 'many' : 'one']);
        }
        // Going indoors while one of Dogen's poops is still out there gets a
        // word from a neighbor first, and leaving one outside a house gets a word from the neighbor.
        const stopped = destination && (goingIn ? scolded() : chided());
        if (stopped) {
          return message(stopped);
        }
        if (goingIn && looseDog) {
          caughtOutside = true;
          return message(friendly.caught);
        }
        if (destination) {
          // The first departure since coming home decides which visitor waits there.
          if (location === visitorDepartureRoom && (exit === 'east' || exit === 'west') && frontDoorOpen) {
            const { animals } = dogenContent.door;
            entrywayAnimal ??= animals[Math.floor(random() * animals.length)];
          }
          const notes: string[] = [];
          const from = rooms[location];
          if (dogen.inBox) {
            dogen.inBox = false;
            notes.push(dogenContent.box.out);
          }
          // Walking the bridge end to end on the squeaky side, not turning back.
          if (location === squeakyBoard.room && side === squeakyBoard.side && destination !== cameFrom) {
            notes.push(sightingContent.squeakyBoard.squeak);
          }
          // Going through to an exit on the other side crosses first.
          // Crossing for the player is safe while the street has no traffic.
          // Once traffic is modeled, refuse instead when crossing here would
          // walk into an oncoming car, and say so (Mike, 2026-12-14).
          if (from.road && exitAcross) {
            side = exitSide;
            notes.push(`You cross ${roads[from.road].name}.`);
          }
          side = arrivalSide(location, destination, side);
          cameFrom = location;
          location = destination;
          visited.add(destination);
          heading = compass.includes(exit as Direction) ? exit as Direction : undefined;
          rabbitsSettled = false;
          if (hearsCorner()) {
            notes.push(nextYell());
          }
          if (hearsMutter()) {
            notes.push(nextMutter());
          }
          if (location === coopRoom && !chickensIn) {
            notes.push(chickens.lunge);
          }
          if (location === 'porch') {
            notes.push(...arriveAtPorch());
          }
          if (location === 'entryway' && entrywayAnimal) {
            notes.push(dogenContent.visitor.replace('{animal}', entrywayAnimal));
            entrywayAnimal = undefined;
            upsetDogen(dogenContent.door.calmingTurns);
          }
          return notes.length ? { kind: 'moved', notes } : { kind: 'moved' };
        }
        // Blocked exits in content/rooms.yaml: the Camry beside the walkway,
        // and Dogen sitting down rather than go east past Lotus Lane.
        const refusal = rooms[location].blocked[exit];
        if (refusal) {
          return message(refusal);
        }
        // With no exit that way, a step toward the other side of the road
        // crosses it: north and south on Figwood, east and west on Lotus.
        if (leadsAcross(exit)) {
          return perform({ type: 'cross' });
        }
        return message('You can’t go that way.');
      }
    }
  }

  // Whether a direction points from the player's side of the road to the other.
  function leadsAcross(exit: Exit): boolean {
    const road = rooms[location].road;
    if (!road || !side) {
      return false;
    }
    const across = otherSide(road, side);
    const spot = compass.includes(across as Direction) ? across : rooms[location].mapSides[across];
    return spot === exit;
  }

  // Turns a way of saying where to go into an exit of the current room, for
  // “go out”, “go left” or “go towards street”. A room's own aliases come
  // first, then left, right, ahead and back from the heading, then the names
  // of places: one step along the shortest way to the nearest place with
  // that name. Returns the exit, or a reply when there is
  // none or more than one.
  function findWay(phrase: string): Way {
    // In the fog no way is any different from the others.
    if (fog) {
      return { kind: 'exit', exit: 'north' };
    }
    const place = normalizePlace(phrase);
    const room = rooms[location];
    const alias = room.aliases[place] ?? room.aliases[hill[place]];
    if (alias) {
      return { kind: 'exit', exit: alias };
    }
    const turn = relativeTurns[place];
    if (turn !== undefined) {
      if (!heading) {
        return message('You haven’t set off in any direction yet, so there’s no left or right. Try north, south, east or west.');
      }
      const exit = compass[(compass.indexOf(heading) + turn) % 4];
      return { kind: 'exit', exit, relative: { word: place, heading } };
    }
    if (insideOutside.includes(place)) {
      return message(`There’s no obvious way ${place} from here.`);
    }
    if (!place) {
      return message('Where to? Try north, south, east or west, or the name of a place nearby.');
    }
    const words = place.split(' ');
    if (calls(room, words)) {
      return message('You’re already here.');
    }
    // Search outward from here, one step at a time, for the nearest rooms that
    // answer to the phrase, remembering which exit each route started with.
    // “go towards the preserve” then takes the first step of the way there.
    const exitsNow = exitsHere(location, side);
    let frontier = exitNames.flatMap(exit => {
      const destination = exitsNow[exit];
      return destination ? [{ roomId: destination, first: exit }] : [];
    });
    const seen = new Set<RoomId>([location, ...frontier.map(step => step.roomId)]);
    while (frontier.length) {
      const firsts = [...new Set(frontier.filter(step => calls(rooms[step.roomId], words)).map(step => step.first))];
      if (firsts.length === 1) {
        return { kind: 'exit', exit: firsts[0], through: true };
      }
      if (firsts.length > 1) {
        return message(`That could mean ${new Intl.ListFormat('en', { type: 'disjunction' }).format(firsts)}.`);
      }
      frontier = frontier.flatMap(({ roomId, first }) => exitNames.flatMap(exit => {
        const destination = rooms[roomId].exits[exit];
        if (!destination || seen.has(destination)) {
          return [];
        }
        seen.add(destination);
        return [{ roomId: destination, first }];
      }));
    }
    return message(`You don’t see a way to “${place}” from here.`);
  }

  return { act, getScene, getOthers, getThings, getMap, inspectObject, readObject, findWay, namesToy, namesItem };
}

// The way someone is headed: along their route, or out past the end of it. The
// two halves of the four-way stop have the same ways out, so someone going
// around by the far half still goes the way the route says.
function npcHeading({ route, index, step }: Pick<Npc, 'route' | 'index' | 'step'>): Direction {
  const { rooms: stops, before, after } = npcRoutes[route];
  return stops[index + step] ? directionTo(stops[index], stops[index + step])! : (step === 1 ? after : before)!;
}

// Which way someone goes from here on: back, at an end with no way onward.
function turnedAround({ route, index, step }: Pick<Npc, 'route' | 'index' | 'step'>): 1 | -1 {
  const { rooms: stops, before, after } = npcRoutes[route];
  const onward = stops[index + step] ?? (step === 1 ? after : before);
  return onward ? step : -step as 1 | -1;
}

// Every room, by how many steps away it is and which exits start and end the
// way there. The map never changes, so each answer is worked out once.
type Steps = Map<RoomId, { steps: number; first?: Exit; last?: Exit }>;
const knownSteps = new Map<string, Steps>();
function stepsFrom(roomId: RoomId, side: string | undefined): Steps {
  const key = `${roomId} ${side}`;
  const known = knownSteps.get(key);
  if (known) {
    return known;
  }
  const found: Steps = new Map([[roomId, { steps: 0 }]]);
  knownSteps.set(key, found);
  for (const [from, { steps, first }] of found) {
    // Further off, count the ways from either side of the road, so the far
    // half of the four-way stop is as near as the near half.
    const ways = from === roomId ? [exitsHere(roomId, side)] : [rooms[from].exits, ...Object.values(rooms[from].exitsFromSide)];
    for (const [exit, destination] of ways.flatMap(exits => Object.entries(exits)) as [Exit, RoomId][]) {
      if (!found.has(destination)) {
        found.set(destination, { steps: steps + 1, first: first ?? exit, last: exit });
      }
    }
  }
  return found;
}

// The exits from a room on the side the player is on.
function exitsHere(roomId: RoomId, side: string | undefined): Partial<Record<Exit, RoomId>> {
  const room = rooms[roomId];
  return { ...room.exits, ...(side ? room.exitsFromSide[side] : {}) };
}

function otherSide(roadId: RoadId, side: string): string {
  return Object.keys(roads[roadId].sides).find(other => other !== side)!;
}

// Walking along a road keeps your side, until single track, where there are
// no sides. Stepping onto a road, or off single track, puts you on the
// side of the exit you came in by, or else on the road's start side.
function arrivalSide(from: RoomId, to: RoomId, side: string | undefined): string | undefined {
  const road = rooms[to].road;
  if (!road || rooms[to].singleTrack) {
    return undefined;
  }
  if (rooms[from].road === road && side) {
    return side;
  }
  for (const [toSide, exits] of Object.entries(rooms[to].exitsFromSide)) {
    if (Object.values(exits).includes(from)) {
      return toSide;
    }
  }
  const back = (Object.keys(rooms[to].exits) as Exit[]).find(exit => rooms[to].exits[exit] === from);
  return (back && rooms[to].sideExits[back]) || roads[road].start;
}
