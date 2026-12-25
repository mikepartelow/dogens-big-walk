// Says which version of the game this is, for the `version` command: the
// commit, its date and the branch. Node only. walk.ts asks when the player
// does, and build.ts writes the answer into the browser page.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

function git(...args: string[]): string {
  return execFileSync('git', args, { cwd: import.meta.dirname, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
}

export function readVersion(): string {
  try {
    const [commit, date] = git('log', '-1', '--format=%h %cs').split(' ');
    const branch = git('branch', '--show-current');
    // Edits since the commit mean this isn't quite that version.
    const edited = git('status', '--porcelain', '--untracked-files=no');
    return `${commit} from ${date}${branch && `, on ${branch}`}${edited && ', with local edits'}`;
  } catch {
    // A zip file has no git history. Git writes the version into this file when it
    // makes one (.gitattributes says so), and so does GitHub's Download ZIP.
    const stamp = readFileSync(new URL('version-stamp.txt', import.meta.url), 'utf8').trim();
    return stamp.startsWith('$') ? 'unknown (no git history here)' : stamp;
  }
}
