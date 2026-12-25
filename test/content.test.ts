// The game reads JSON generated from the YAML in content/. This catches a
// YAML edit that was never regenerated, which would otherwise play the old
// content without any warning.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contentFiles, convert } from '../build-content.ts';

for (const name of contentFiles) {
  test(`content/generated/${name}.json matches content/${name}.yaml`, () => {
    const generated = readFileSync(`content/generated/${name}.json`, 'utf8');
    assert.ok(generated === convert(name),
      `content/generated/${name}.json is out of date. Run npm run content.`);
  });
}
