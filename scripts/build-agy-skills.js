#!/usr/bin/env node
/**
 * Generates `agy-skills/` from `.claude/commands/`. Antigravity CLI (agy) has no
 * custom-command format, only skills, so the main workflow commands are
 * rendered as skills named `as-<command>`.
 *
 * `agy-skills/` belongs to this script: a run rewrites it, and `--check` exits 1
 * if it differs from what a run would write. A replacement whose source text has
 * changed throws, so a command edit can't silently ship Claude-only wording.
 */

'use strict';

const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const OUT_DIR = path.join(ROOT, 'agy-skills');
const COMMANDS = ['spec', 'plan', 'build', 'test', 'review', 'ship'];
const PERSONAS = ['code-reviewer', 'security-auditor', 'test-engineer'];

const SUMMARIES = {
  spec: 'Writes SPEC.md from the brief and a few questions, or a delta spec for a change to an existing one',
  plan: 'Breaks the spec into decisions and small verifiable tasks, and saves them after approval',
  test: 'Runs test-driven development for a feature, or reproduces a bug with a failing test before fixing it',
  build: 'Implements the next task from the plan, the whole plan with "auto", or one measured question with "experiment"',
  review: 'Reviews the current changes on five axes, then waits for the user to choose which findings to fix',
  ship: 'Runs code, security and test reviews, then gives one GO or NO-GO decision with a rollback plan',
};

function read(relativePath) {
  return fs.readFileSync(path.join(ROOT, relativePath), 'utf8').replace(/\r\n/g, '\n');
}

function stripFrontmatter(text, label) {
  const match = text.match(/^---\n[\s\S]*?\n---\n+/);
  if (!match) throw new Error(`${label}: no frontmatter`);
  return text.slice(match[0].length);
}

function replaceOnce(text, from, to, label) {
  if (text.split(from).length !== 2) throw new Error(`${label}: expected exactly one match for: ${from.slice(0, 70)}`);
  return text.replace(from, () => to);
}

// Replaces everything from `start` up to (not including) `end`.
function replaceSpan(text, start, end, to, label) {
  const from = text.indexOf(start);
  const until = text.indexOf(end, from + start.length);
  if (from === -1 || until === -1) throw new Error(`${label}: span not found: ${start.slice(0, 50)} ... ${end.slice(0, 50)}`);
  return text.slice(0, from) + to + text.slice(until);
}

const same = (body) => body;

const SPECIFIC = {
  spec: same,
  plan: same,
  test: same,
  build: (body) => replaceOnce(body, '`$ARGUMENTS` selects the mode.', 'The text after `/as-build` selects the mode.', 'build'),
  review: same,
  ship: (body) => {
    let out = replaceSpan(
      body,
      'Spawn three subagents concurrently',
      '1. **`code-reviewer`**',
      'If you can start subagents (`invoke_subagent` in Antigravity CLI), start all three in one turn so they run in parallel. Give each one the full text of its persona file below, the change to review, and nothing from the other two. If you can\'t, work through the persona files one at a time and finish each report before opening the next file.\n\n'
        + PERSONAS.map((name) => `- \`${name}\`: [references/${name}.md](references/${name}.md)`).join('\n')
        + '\n\n',
      'ship',
    );
    out = replaceSpan(
      out,
      'In other harnesses without an Agent tool',
      '## Phase B',
      'Personas do not call each other, and each returns only its report.\n\n',
      'ship',
    );
    return replaceOnce(
      out,
      '1. The three Phase A personas run in parallel — never sequentially.',
      '1. Run the three Phase A personas in parallel when subagents are available. Otherwise run them one at a time, and do not let one report shape the next.',
      'ship',
    );
  },
};

function render(command) {
  let body = SPECIFIC[command](stripFrontmatter(read(`.claude/commands/${command}.md`), command));
  for (const name of COMMANDS) {
    body = body.replace(new RegExp(`(?<![\\w.-])/(?:agent-skills:)?${name}(?![\\w/-])`, 'g'), `/as-${name}`);
  }
  body = body.replace(/agent-skills:/g, '');
  if (/\$ARGUMENTS|Claude Code|\.claude\/|subagent_type/.test(body)) {
    throw new Error(`${command}: Claude Code-only text left in the generated skill`);
  }
  return [
    '---',
    `name: as-${command}`,
    `description: ${SUMMARIES[command]}. Use only when the user types /as-${command}.`,
    'disable-model-invocation: true',
    '---',
    '',
    `<!-- Generated from .claude/commands/${command}.md by scripts/build-agy-skills.js. Do not edit. -->`,
    '',
    body.trimEnd(),
    '',
  ].join('\n');
}

// The persona without its frontmatter and its closing Composition section, which
// is about Claude Code commands and links outside the skill folder.
function renderPersona(name) {
  const body = stripFrontmatter(read(`agents/${name}.md`), name);
  const end = body.indexOf('\n## Composition');
  if (end === -1) throw new Error(`${name}: no Composition section`);
  return `<!-- Generated from agents/${name}.md by scripts/build-agy-skills.js. Do not edit. -->\n\n${body.slice(0, end).trimEnd()}\n`;
}

function expectedFiles() {
  const files = new Map();
  for (const command of COMMANDS) files.set(path.join(OUT_DIR, `as-${command}`, 'SKILL.md'), render(command));
  for (const name of PERSONAS) files.set(path.join(OUT_DIR, 'as-ship', 'references', `${name}.md`), renderPersona(name));
  return files;
}

function filesUnder(dir) {
  if (!fs.existsSync(dir)) return [];
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const full = path.join(dir, entry.name);
    return entry.isDirectory() ? filesUnder(full) : [full];
  });
}

const files = expectedFiles();
if (process.argv.includes('--check')) {
  const rel = (file) => path.relative(ROOT, file).split(path.sep).join('/');
  const problems = [];
  for (const [file, content] of files) {
    if (!fs.existsSync(file)) problems.push(`missing  ${rel(file)}`);
    else if (fs.readFileSync(file, 'utf8').replace(/\r\n/g, '\n') !== content) problems.push(`stale    ${rel(file)}`);
  }
  for (const file of filesUnder(OUT_DIR)) if (!files.has(file)) problems.push(`unused   ${rel(file)}`);
  for (const problem of problems) console.log(`  ✗  ${problem}`);
  if (problems.length > 0) {
    console.log(`\n${problems.length} agy skill files out of date. Run: node scripts/build-agy-skills.js`);
    process.exit(1);
  }
  console.log(`${files.size} agy skill files match.`);
} else {
  fs.rmSync(OUT_DIR, { recursive: true, force: true });
  for (const [file, content] of files) {
    fs.mkdirSync(path.dirname(file), { recursive: true });
    fs.writeFileSync(file, content);
  }
  console.log(`${files.size} agy skill files written.`);
}
