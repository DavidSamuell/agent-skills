#!/usr/bin/env node

'use strict';

const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync, spawnSync } = require('node:child_process');
const test = require('node:test');
const {
  parseArgs, listSections, stripSection, buildArms, makeVariantPlugin, parseStream, summarize,
  summaryMarkdown, claudeArgs, LEAN_DROP, TEST_PATH,
} = require('./run-outcome-ablation');

const RUNNER = path.join(__dirname, 'run-outcome-ablation.js');
const ROOT = path.resolve(__dirname, '..');

function tmp(prefix) {
  return fs.mkdtempSync(path.join(os.tmpdir(), prefix));
}

function run(args, env = {}) {
  return spawnSync(process.execPath, [RUNNER, ...args], { encoding: 'utf8', env: { ...process.env, ...env } });
}

const SKILL = [
  '---', 'name: demo', 'description: Demo. Use when testing.', '---', '', '# Demo', '',
  '## Overview', 'Intro.', '', '## Process', '```md', '## not a heading', '```', 'Steps.', '',
  '## Red Flags', '- one', '',
].join('\n');

test('listSections skips headings inside code fences', () => {
  assert.deepEqual(listSections(SKILL).map((s) => s.heading), ['Overview', 'Process', 'Red Flags']);
});

test('stripSection removes exactly one section', () => {
  const out = stripSection(SKILL, 1);
  assert.match(out, /## Overview/);
  assert.match(out, /## Red Flags/);
  assert.doesNotMatch(out, /## Process|Steps\.|not a heading/);
  assert.throws(() => stripSection(SKILL, 9), /no section 9/);
});

test('parseArgs defaults and validation', () => {
  const opts = parseArgs([]);
  assert.deepEqual(opts.arms, ['none', 'full', 'lean']);
  assert.equal(opts.runs, 3);
  assert.deepEqual(opts.leanDrop, LEAN_DROP);
  assert.throws(() => parseArgs(['--runs', '0']), /positive integer/);
  assert.throws(() => parseArgs(['--arms', 'none,huge']), /unknown arm/);
  assert.throws(() => parseArgs(['--sections', '../x']), /skill name/);
  assert.throws(() => parseArgs(['--model']), /needs a value/);
  assert.throws(() => parseArgs(['--bogus']), /unknown argument/);
});

test('every lean-drop skill exists in this checkout', () => {
  for (const skill of LEAN_DROP) assert.ok(fs.existsSync(path.join(ROOT, 'skills', skill, 'SKILL.md')), skill);
});

test('buildArms adds one arm per section with --sections', () => {
  const root = tmp('ablation-root-');
  fs.mkdirSync(path.join(root, 'skills', 'demo'), { recursive: true });
  fs.writeFileSync(path.join(root, 'skills', 'demo', 'SKILL.md'), SKILL);
  const arms = buildArms(parseArgs(['--arms', 'none,full', '--sections', 'demo']), root);
  assert.deepEqual(arms.map((a) => a.name), ['none', 'full', 'minus:demo#1', 'minus:demo#2', 'minus:demo#3']);
  assert.equal(arms[0].plugin, null);
  assert.equal(arms[3].label, 'Process');
  assert.throws(() => buildArms(parseArgs(['--sections', 'missing']), root), /no skill named missing/);
});

test('makeVariantPlugin drops skills and strips a section in a copy only', () => {
  const root = tmp('ablation-root-');
  for (const name of ['demo', 'keep', 'gone']) {
    fs.mkdirSync(path.join(root, 'skills', name), { recursive: true });
    fs.writeFileSync(path.join(root, 'skills', name, 'SKILL.md'), SKILL);
  }
  fs.mkdirSync(path.join(root, '.claude-plugin'));
  fs.writeFileSync(path.join(root, '.claude-plugin', 'plugin.json'), '{}');
  fs.mkdirSync(path.join(root, 'evals'));
  const dir = makeVariantPlugin({ plugin: { drop: ['gone'], strip: { skill: 'demo', index: 0 } } }, root);
  try {
    assert.ok(fs.existsSync(path.join(dir, '.claude-plugin', 'plugin.json')));
    assert.ok(fs.existsSync(path.join(dir, 'skills', 'keep', 'SKILL.md')));
    assert.ok(!fs.existsSync(path.join(dir, 'skills', 'gone')));
    assert.ok(!fs.existsSync(path.join(dir, 'evals')));
    assert.doesNotMatch(fs.readFileSync(path.join(dir, 'skills', 'demo', 'SKILL.md'), 'utf8'), /## Overview/);
    assert.match(fs.readFileSync(path.join(root, 'skills', 'demo', 'SKILL.md'), 'utf8'), /## Overview/);
    assert.throws(() => makeVariantPlugin({ plugin: { drop: ['../x'] } }, root), /bad skill name/);
  } finally {
    fs.rmSync(dir, { recursive: true, force: true });
  }
});

test('claudeArgs isolates user settings and switches the installed plugin off', () => {
  const opts = parseArgs(['--model', 'm']);
  const args = claudeArgs(opts, { maxTurns: 12 }, '/tmp/variant');
  const at = (flag) => args[args.indexOf(flag) + 1];
  assert.equal(at('--setting-sources'), 'project,local');
  assert.deepEqual(JSON.parse(at('--settings')), { enabledPlugins: { 'agent-skills@davidsamuell-agent-skills': false } });
  assert.equal(at('--max-turns'), '12');
  assert.equal(at('--plugin-dir'), '/tmp/variant');
  assert.ok(!claudeArgs(opts, { maxTurns: 1 }, null).includes('--plugin-dir'));
});

test('parseStream reads cost, turns, model and skill calls', () => {
  const lines = [
    JSON.stringify({ type: 'system', subtype: 'init', model: 'claude-x' }),
    'not json',
    JSON.stringify({ type: 'assistant', message: { content: [{ type: 'tool_use', name: 'Skill', input: { skill: 'agent-skills:test-driven-development' } }] } }),
    JSON.stringify({ type: 'result', total_cost_usd: 0.42, num_turns: 7, is_error: false }),
  ].join('\n');
  assert.deepEqual(parseStream(lines), { cost: 0.42, turns: 7, error: null, model: 'claude-x', completed: true,
    skills: ['agent-skills:test-driven-development'] });
  assert.equal(parseStream('').error, 'no result event');
  assert.equal(parseStream(JSON.stringify({ type: 'result', is_error: true, subtype: 'error_max_turns' })).error, 'error_max_turns');
});

test('summarize and summaryMarkdown aggregate per arm', () => {
  const rows = summarize([
    { arm: 'none', passed: true, cost: 1, turns: 4, skills: [] },
    { arm: 'none', passed: false, cost: 3, turns: 6, skills: [] },
    { arm: 'full', passed: true, cost: 2, turns: 5, skills: ['x'], error: null },
  ]);
  assert.equal(rows[0].passRate, 0.5);
  assert.equal(rows[0].meanCost, 2);
  assert.equal(rows[1].fired, 1);
  const md = summaryMarkdown(rows, { timestamp: 't', model: 'm', claudeVersion: 'v', cases: ['a'], runs: 2 });
  assert.match(md, /\| none \| 1 \| 2 \| 50% \| 2\.00 \| 5\.0 \| 0 \| 0 \|/);
});

test('TEST_PATH recognizes common test file layouts', () => {
  for (const f of ['test/a.js', 'src/__tests__/a.ts', 'a.test.ts', 'pkg/a_spec.rb', 'a.spec.js', 'tests/test_x.py', 'test_x.py']) {
    assert.ok(TEST_PATH.test(f), f);
  }
  for (const f of ['src/a.js', 'contest/a.js', 'latest.js']) assert.ok(!TEST_PATH.test(f), f);
});

test('the shipped sample cases load, and fail before any fix', () => {
  const res = run(['--dry-run']);
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /2 case\(s\) x 3 arm\(s\) x 3 run\(s\) = 18 agent run\(s\)/);
  assert.match(res.stdout, /arm none: claude .*\(no plugin\)/);
  assert.match(res.stdout, /arm lean: .*drop test-driven-development/);
  for (const name of ['paginate-last-page', 'parse-duration-units']) {
    const dir = path.join(ROOT, 'evals', 'outcome', name);
    const ws = tmp(`case-${name}-`);
    fs.cpSync(path.join(dir, 'repo'), ws, { recursive: true });
    const env = { ...process.env };
    delete env.NODE_TEST_CONTEXT; // otherwise the nested run reports to this one and exits 0
    assert.equal(spawnSync('node', ['--test'], { cwd: ws, env }).status, 0, `${name}: visible tests pass`);
    fs.cpSync(path.join(dir, 'hidden'), ws, { recursive: true });
    assert.notEqual(spawnSync('node', ['--test'], { cwd: ws, env }).status, 0, `${name}: hidden check fails before a fix`);
    fs.rmSync(ws, { recursive: true, force: true });
  }
});

test('a run needs a pinned model', () => {
  const res = run([]);
  assert.equal(res.status, 2);
  assert.match(res.stderr, /--model/);
});

function fakeCase(outcome) {
  const dir = path.join(outcome, 'tiny');
  fs.mkdirSync(path.join(dir, 'repo'), { recursive: true });
  fs.mkdirSync(path.join(dir, 'hidden'), { recursive: true });
  fs.writeFileSync(path.join(dir, 'repo', 'answer.txt'), 'wrong\n');
  fs.writeFileSync(path.join(dir, 'hidden', 'expected.txt'), 'right\n');
  fs.writeFileSync(path.join(dir, 'case.json'), JSON.stringify({ prompt: 'make answer.txt say right', check: 'diff answer.txt expected.txt', max_turns: 5 }));
}

test('end to end with a fake claude: hidden check decides pass, plugin arm gets a variant', () => {
  const outcome = tmp('outcome-');
  fakeCase(outcome);
  const bin = tmp('fake-bin-');
  const log = path.join(bin, 'calls.log');
  // Fixes the file only when a plugin is loaded, so none should fail and full should pass.
  fs.writeFileSync(path.join(bin, 'claude'), `#!/usr/bin/env bash
if [ "$1" = "--version" ]; then echo "9.9.9 (fake)"; exit 0; fi
cat >/dev/null
echo "$*" >> "${log}"
if [[ " $* " == *" --plugin-dir "* ]]; then echo right > answer.txt; fi
echo '{"type":"system","subtype":"init","model":"fake-model"}'
echo '{"type":"result","total_cost_usd":0.5,"num_turns":3,"is_error":false}'
`);
  fs.chmodSync(path.join(bin, 'claude'), 0o755);
  const res = run(['--model', 'fake-model', '--runs', '1', '--arms', 'none,full'],
    { AGENT_SKILLS_OUTCOME_DIR: outcome, PATH: `${bin}${path.delimiter}${process.env.PATH}` });
  assert.equal(res.status, 0, res.stderr);
  assert.match(res.stdout, /none tiny #1: FAIL \$0\.50 3 turns/);
  assert.match(res.stdout, /full tiny #1: PASS \$0\.50 3 turns/);
  assert.match(res.stdout, /Claude Code: 9\.9\.9 \(fake\)/);
  const calls = fs.readFileSync(log, 'utf8').trim().split('\n');
  assert.equal(calls.length, 2);
  assert.ok(calls.every((c) => c.includes('--setting-sources project,local')));
  const results = fs.readdirSync(path.join(outcome, 'results'));
  assert.equal(results.length, 1);
  const records = fs.readFileSync(path.join(outcome, 'results', results[0], 'runs.jsonl'), 'utf8').trim().split('\n').map(JSON.parse);
  assert.deepEqual(records.map((r) => [r.arm, r.passed]), [['none', false], ['full', true]]);
});

test('the cost cap stops further runs', () => {
  const outcome = tmp('outcome-');
  fakeCase(outcome);
  const bin = tmp('fake-bin-');
  fs.writeFileSync(path.join(bin, 'claude'), `#!/usr/bin/env bash
[ "$1" = "--version" ] && { echo fake; exit 0; }
cat >/dev/null
echo '{"type":"result","total_cost_usd":2,"num_turns":1}'
`);
  fs.chmodSync(path.join(bin, 'claude'), 0o755);
  const res = run(['--model', 'm', '--runs', '3', '--arms', 'none', '--max-cost-usd', '3'],
    { AGENT_SKILLS_OUTCOME_DIR: outcome, PATH: `${bin}${path.delimiter}${process.env.PATH}` });
  assert.equal(res.status, 0, res.stderr);
  assert.equal((res.stdout.match(/none tiny #/g) || []).length, 2);
  assert.match(res.stdout, /stopping: spent \$4\.00 of the \$3 cap/);
});

test('--new-case builds a case from a commit and its changed tests', () => {
  const repo = tmp('src-repo-');
  const g = (...args) => execFileSync('git', args, { cwd: repo, env: { ...process.env,
    GIT_AUTHOR_NAME: 't', GIT_AUTHOR_EMAIL: 't@example.com', GIT_COMMITTER_NAME: 't', GIT_COMMITTER_EMAIL: 't@example.com' } });
  g('init', '-q', '-b', 'main');
  fs.mkdirSync(path.join(repo, 'test'));
  fs.writeFileSync(path.join(repo, 'lib.js'), 'module.exports = 1;\n');
  g('add', '-A'); g('commit', '-q', '-m', 'start');
  fs.writeFileSync(path.join(repo, 'lib.js'), 'module.exports = 2;\n');
  fs.writeFileSync(path.join(repo, 'test', 'lib.test.js'), 'assert(lib === 2);\n');
  g('add', '-A'); g('commit', '-q', '-m', 'Return 2 from lib');
  const outcome = tmp('outcome-');
  const res = run(['--new-case', 'return-two', '--from', repo, '--commit', 'HEAD'], { AGENT_SKILLS_OUTCOME_DIR: outcome });
  assert.equal(res.status, 0, res.stderr);
  const dir = path.join(outcome, 'return-two');
  assert.equal(fs.readFileSync(path.join(dir, 'repo', 'lib.js'), 'utf8'), 'module.exports = 1;\n');
  assert.ok(!fs.existsSync(path.join(dir, 'repo', 'test', 'lib.test.js')));
  assert.equal(fs.readFileSync(path.join(dir, 'hidden', 'test', 'lib.test.js'), 'utf8'), 'assert(lib === 2);\n');
  const data = JSON.parse(fs.readFileSync(path.join(dir, 'case.json'), 'utf8'));
  assert.match(data.prompt, /TODO[\s\S]*Return 2 from lib/);
  assert.deepEqual(data.source.hidden_tests, ['test/lib.test.js']);
  // A TODO case is refused until someone writes the prompt and check.
  const dry = run(['--dry-run'], { AGENT_SKILLS_OUTCOME_DIR: outcome });
  assert.equal(dry.status, 2);
  assert.match(dry.stderr, /return-two\/case\.json needs a real "prompt"/);
  const again = run(['--new-case', 'return-two', '--from', repo, '--commit', 'HEAD'], { AGENT_SKILLS_OUTCOME_DIR: outcome });
  assert.equal(again.status, 2);
  assert.match(again.stderr, /already exists/);
});
