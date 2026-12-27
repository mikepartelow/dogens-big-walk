// Converts the hand-edited YAML content into the JSON the game reads.
//
//   node build-content.ts    writes content/generated/*.json
//
// The game imports JSON rather than YAML so it still runs with plain
// `node walk.ts` and no installed packages, and so TypeScript can read the
// room ids. The generated files are committed. `npm test` fails if they no
// longer match the YAML, so a forgotten regeneration is caught.
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'yaml';

export const contentFiles = ['rooms', 'objects', 'sightings', 'npcs', 'dogen', 'poop', 'player', 'corner', 'chickens', 'egg', 'ferrari', 'fog', 'porch', 'about', 'friendly', 'street'] as const;

// Returns the JSON text for content/<name>.yaml.
export function convert(name: (typeof contentFiles)[number]): string {
  const data = parse(readFileSync(`content/${name}.yaml`, 'utf8'));
  return `${JSON.stringify(data, null, 2)}\n`;
}

if (import.meta.main) {
  // Only write what changed, and say so, so `npm run play` stays quiet.
  for (const name of contentFiles) {
    const path = `content/generated/${name}.json`;
    const json = convert(name);
    if (!existsSync(path) || readFileSync(path, 'utf8') !== json) {
      writeFileSync(path, json);
      console.log(`Updated ${path} from content/${name}.yaml`);
    }
  }
}
