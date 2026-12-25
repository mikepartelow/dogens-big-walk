// Builds the browser version into one self-contained HTML file that opens
// straight from disk: no server and no package installation.
//
//   node build.ts      writes dist/dogens-big-walk.html, and dist/site/ for the web
//
// Node removes the TypeScript type annotations from each module. An import
// map then lets the modules and content files find each other inside the
// page, so the browser runs the same game.ts, commands.ts and JSON content
// as the terminal. `npm run build` regenerates the content JSON from
// content/*.yaml first.
import { createHash } from 'node:crypto';
import { copyFileSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { stripTypeScriptTypes } from 'node:module';
import { readVersion } from './version.ts';

const modules = ['game.ts', 'commands.ts', 'saved-walk.ts', 'minimap.ts', 'web/browser.ts'];
// Every content file, so a new one can't be left out of the page.
const content = readdirSync('content/generated').sort().map(name => `content/generated/${name}`);

// Module specifiers starting with ./ are relative to the importing file's
// URL, which an inlined module does not have. Rewrite './game.ts' to the
// plain name 'game.ts' so the import map can supply it.
function moduleName(path: string) {
  return path.replace(/^web\//, '');
}

function dataUrl(type: string, text: string) {
  return `data:${type};base64,${Buffer.from(text).toString('base64')}`;
}

const imports: Record<string, string> = {};
for (const path of content) {
  imports[path] = dataUrl('application/json', readFileSync(path, 'utf8'));
}
for (const path of modules) {
  const code = stripTypeScriptTypes(readFileSync(path, 'utf8'))
    .replace(/from '\.\/([^']+)'/g, "from '$1'");
  imports[moduleName(path)] = dataUrl('text/javascript', code);
}

const scripts = [
  `<script type="importmap">${JSON.stringify({ imports })}</script>`,
  `<script type="module">import 'browser.ts';</script>`,
].join('\n');

// A saved walk is played again from its first line, so it only fits the rules and
// text it was made with. This changes when any of them do.
const build = createHash('sha256').update(JSON.stringify(Object.entries(imports).filter(([name]) => name !== 'browser.ts'))).digest('hex').slice(0, 12);

const version = readVersion();
const page = readFileSync('web/index.html', 'utf8').replace('<!-- game modules -->', scripts)
  .replace('name="version" content="unknown"', `name="version" content="${version}"`)
  .replace('name="build" content="unknown"', `name="build" content="${build}"`);
mkdirSync('dist/site', { recursive: true });

// The page on the web has its icon in a file next to it, because Safari doesn't
// show one that's inside the page: https://bugs.webkit.org/show_bug.cgi?id=236616
writeFileSync('dist/site/index.html', page);
copyFileSync('web/favicon.ico', 'dist/site/favicon.ico');
copyFileSync('screenshot.png', 'dist/site/screenshot.png');

// The page that opens from disk is one file, so its icon goes inside.
const icon = `data:image/x-icon;base64,${readFileSync('web/favicon.ico').toString('base64')}`;
writeFileSync('dist/dogens-big-walk.html', page.replace('href="favicon.ico"', `href="${icon}"`));
console.log(`Wrote dist/dogens-big-walk.html and dist/site/, version ${version}`);
