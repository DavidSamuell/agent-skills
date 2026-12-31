#!/usr/bin/env node

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { spawnSync } = require('node:child_process');
const { afterEach, test } = require('node:test');

const ROOT = path.resolve(__dirname, '..');
const sandboxes = [];

function makeSandbox() {
  const root = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-skills-build-agy-test-'));
  sandboxes.push(root);
  fs.mkdirSync(path.join(root, 'scripts'));
  fs.copyFileSync(path.join(__dirname, 'build-agy-skills.js'), path.join(root, 'scripts', 'build-agy-skills.js'));
  fs.cpSync(path.join(ROOT, '.claude', 'commands'), path.join(root, '.claude', 'commands'), { recursive: true });
  fs.cpSync(path.join(ROOT, 'agents'), path.join(root, 'agents'), { recursive: true });
  return root;
}

function run(root, ...args) {
  return spawnSync(process.execPath, [path.join(root, 'scripts', 'build-agy-skills.js'), ...args], { encoding: 'utf8' });
}

function edit(root, relativePath, change) {
  const file = path.join(root, relativePath);
  fs.writeFileSync(file, change(fs.readFileSync(file, 'utf8')));
}

afterEach(() => {
  while (sandboxes.length) fs.rmSync(sandboxes.pop(), { recursive: true, force: true });
});

test('a fresh build passes --check, and an edited command makes it fail', () => {
  const root = makeSandbox();
  assert.equal(run(root).status, 0);
  assert.equal(run(root, '--check').status, 0);
  edit(root, '.claude/commands/review.md', (text) => `${text}\nOne more rule.\n`);
  const result = run(root, '--check');
  assert.equal(result.status, 1);
  assert.match(result.stdout, /stale\s+agy-skills\/as-review\/SKILL\.md/);
});

test('--check reports files the generator does not own', () => {
  const root = makeSandbox();
  run(root);
  fs.writeFileSync(path.join(root, 'agy-skills', 'as-ship', 'extra.md'), 'x');
  const result = run(root, '--check');
  assert.equal(result.status, 1);
  assert.match(result.stdout, /unused\s+agy-skills\/as-ship\/extra\.md/);
});

test('generated skills are typed-only and point at names that exist in agy', () => {
  const root = makeSandbox();
  run(root);
  const out = path.join(root, 'agy-skills');
  assert.deepEqual(fs.readdirSync(out).sort(), ['as-build', 'as-plan', 'as-review', 'as-ship', 'as-spec', 'as-test']);
  for (const name of fs.readdirSync(out)) {
    const text = fs.readFileSync(path.join(out, name, 'SKILL.md'), 'utf8');
    assert.match(text, new RegExp(`^---\\nname: ${name}\\n`));
    assert.match(text, /\ndisable-model-invocation: true\n/);
    assert.doesNotMatch(text, /agent-skills:|\$ARGUMENTS|Claude Code/);
    assert.doesNotMatch(text, /(?<![\w.-])\/(spec|plan|build|test|review|ship)(?![\w/-])/);
    for (const [, target] of text.matchAll(/\]\(([^)#]+)\)/g)) {
      assert.ok(fs.existsSync(path.join(out, name, target)), `${name} -> ${target}`);
    }
    for (const [, skill] of text.matchAll(/(?:Invoke the|follow|invoke|alongside) ([a-z]+(?:-[a-z]+)+)/g)) {
      assert.ok(fs.existsSync(path.join(ROOT, 'skills', skill)), `${name} names a missing skill: ${skill}`);
    }
  }
});

test('changed Claude-specific source text stops the build', () => {
  const root = makeSandbox();
  edit(root, '.claude/commands/ship.md', (text) => text.replace('Spawn three subagents concurrently', 'Launch three helpers'));
  const result = run(root);
  assert.notEqual(result.status, 0);
  assert.match(result.stderr, /ship: span not found/);
});
