#!/usr/bin/env node
// A running copy of the site at an earlier commit, for "is it as it once was" comparisons
// (beat-check-learnings.md, learning 4): a detached git worktree at <ref>, this checkout's
// node_modules linked when the lockfiles match, the ignored generated data built by the ref's
// own scripts, then a server on its own port. One command for the steps the 0.9.17 beat check
// did by hand.
//
//   node scripts/baseline-worktree.mjs <ref> --dir <abs path> [--port 5194] [--dev] [--prepare-only]
//   node scripts/baseline-worktree.mjs --remove --dir <abs path>
//
//   --dir           where the worktree goes (required; outside this checkout, e.g. a temp folder)
//   --port          the server's port (default 5194; --strictPort, so a busy port fails)
//   --dev           serve with `vite dev` instead of building the ref and serving `vite preview`
//                   (the default, as e2e serves it). A dev server here shares the linked
//                   node_modules/.vite cache with this checkout's own dev server: two at once can
//                   re-optimise each other's dependencies
//   --prepare-only  set the worktree up and stop, without a server
//   --remove        `git worktree remove` the folder
//
// Only a worktree this script made is reused or removed: it leaves a marker in the worktree's git
// folder (never in the tree), so another session's worktree or this checkout is refused, and
// removal is git's own (no --force: a worktree with changes is refused).
// The server runs in the foreground, so stop it the way it was started (its own task or pid).
// A different lockfile is refused: run `npm ci` in the folder yourself, then rerun.
import { execFileSync, spawn } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const value = (name) => {
  const i = args.indexOf(name);
  return i >= 0 ? args[i + 1] : undefined;
};
const die = (msg) => {
  console.error(`baseline-worktree: ${msg}`);
  process.exit(2);
};

const root = execFileSync('git', ['rev-parse', '--show-toplevel'], { encoding: 'utf8' }).trim();
const git = (...a) => execFileSync('git', ['-C', root, ...a], { encoding: 'utf8' }).trim();
const dir = value('--dir');
if (!dir || !path.isAbsolute(dir)) die('--dir <absolute path> is required');
const target = path.resolve(dir);
if (target === root || target.startsWith(root + path.sep))
  die('--dir must be outside this checkout');

const worktrees = git('worktree', 'list', '--porcelain')
  .split('\n')
  .filter((l) => l.startsWith('worktree '))
  .map((l) => l.slice('worktree '.length));

// The marker lives in the worktree's own git folder (.git/worktrees/<name>/), which git removes
// with the worktree; a file in the tree would make the tree dirty.
const marker = () =>
  path.join(
    execFileSync('git', ['-C', target, 'rev-parse', '--absolute-git-dir'], {
      encoding: 'utf8',
    }).trim(),
    'baseline-worktree',
  );
const ours = () => worktrees.includes(target) && fs.existsSync(marker());

if (flag('--remove')) {
  if (!ours()) die(`${dir} is not a worktree this script made; nothing removed`);
  const changes = execFileSync('git', ['-C', target, 'status', '--porcelain'], { encoding: 'utf8' })
    .split('\n')
    .filter((l) => l && l !== '?? node_modules');
  if (changes.length)
    die(`${dir} has changes (${changes.slice(0, 3).join(', ')}); nothing removed`);
  const link = path.join(target, 'node_modules');
  if (fs.lstatSync(link, { throwIfNoEntry: false })?.isSymbolicLink()) fs.unlinkSync(link);
  git('worktree', 'remove', target);
  console.log(`removed ${dir}`);
  process.exit(0);
}

const ref = args.find((a, i) => !a.startsWith('--') && !['--dir', '--port'].includes(args[i - 1]));
if (!ref) die('a <ref> is required (a commit, tag or branch)');
let sha;
try {
  sha = execFileSync('git', ['-C', root, 'rev-parse', '--verify', '--quiet', `${ref}^{commit}`], {
    encoding: 'utf8',
  }).trim();
} catch {
  die(`${ref} is not a commit of this repository`);
}
const port = Number(value('--port') ?? 5194);
if (!Number.isInteger(port) || port < 1024) die(`bad --port ${value('--port')}`);

// 1. The worktree, reused when it is already this commit.
if (worktrees.includes(target)) {
  if (!ours()) die(`${dir} is a worktree this script did not make; refusing to use it`);
  const at = execFileSync('git', ['-C', target, 'rev-parse', 'HEAD'], { encoding: 'utf8' }).trim();
  if (at !== sha) die(`${dir} is a worktree at ${at.slice(0, 11)}, not ${sha.slice(0, 11)}`);
  console.log(`reusing ${dir} at ${sha.slice(0, 11)}`);
} else {
  if (fs.existsSync(dir)) die(`${dir} exists and is not a worktree of this repository`);
  git('worktree', 'add', '--detach', target, sha);
  fs.writeFileSync(marker(), `${sha}\n`);
  console.log(`worktree ${dir} at ${sha.slice(0, 11)}`);
}

// 2. Dependencies: this checkout's, when both trees lock the same versions.
const link = path.join(dir, 'node_modules');
if (!fs.existsSync(link)) {
  try {
    execFileSync('git', ['-C', root, 'diff', '--quiet', sha, '--', 'package-lock.json'], {
      stdio: 'ignore',
    });
  } catch {
    die(`package-lock.json differs from ${sha.slice(0, 11)}: run \`npm ci\` in ${dir}, then rerun`);
  }
  fs.symlinkSync(path.join(root, 'node_modules'), link);
  console.log(`node_modules -> ${path.join(root, 'node_modules')}`);
}

// 3. The generated data the ref's own dev server and build expect (ignored, so not checked out).
const run = (cmd, cmdArgs) => {
  console.log(`$ ${cmd} ${cmdArgs.join(' ')}`);
  execFileSync(cmd, cmdArgs, { cwd: dir, stdio: 'inherit' });
};
const scripts = JSON.parse(fs.readFileSync(path.join(dir, 'package.json'), 'utf8')).scripts ?? {};
run('npx', ['svelte-kit', 'sync']);
for (const s of ['i18n:compile', 'build-science-index', 'build-glossary', 'build-i18n-bundles'])
  if (scripts[s]) run('npm', ['run', '-s', s]);
if (flag('--prepare-only')) {
  console.log('prepared; no server (--prepare-only)');
  process.exit(0);
}

// 4. The server, in the foreground.
const mode = flag('--dev') ? 'dev' : 'preview';
if (mode === 'preview') run('npm', ['run', 'build']);
console.log(`serving ${sha.slice(0, 11)} (${mode}) on http://localhost:${port}`);
const child = spawn('npx', ['vite', mode, '--port', String(port), '--strictPort'], {
  cwd: dir,
  stdio: 'inherit',
});
for (const sig of ['SIGINT', 'SIGTERM']) process.on(sig, () => child.kill(sig));
child.on('exit', (code) => process.exit(code ?? 1));
