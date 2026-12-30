#!/usr/bin/env node
// Outcome ablation: does the plugin make the agent's work better, or only make skills fire?
//
// Runs each outcome case (evals/outcome/<case>/) through headless `claude -p` in a fresh
// git workspace under several arms, then copies the case's hidden tests over the result and
// runs its check command. Pass/fail comes from the hidden check, not from a model grader.
//
//   none      no agent-skills plugin at all (the user-level install is switched off)
//   full      this checkout loaded as the plugin
//   full-aa   the same as full, run again: the A/A control. full vs full-aa shows how much
//             results move by chance alone
//   lean      this checkout minus the broad process skills (see LEAN_DROP)
//   minus:<skill>#<n>  with --sections <skill>: the full plugin minus one "## " section of
//                      that skill, one arm per section
//
//   node scripts/run-outcome-ablation.js --model claude-opus-5-5 --dry-run
//   node scripts/run-outcome-ablation.js --model claude-opus-5-5 --runs 1 --max-cost-usd 5
//   node scripts/run-outcome-ablation.js --model claude-opus-5-5 --sections test-driven-development
//   node scripts/run-outcome-ablation.js --new-case fix-paging --from ~/src/app --commit abc1234
//   node scripts/run-outcome-ablation.js --verify-case fix-paging --from ~/src/app
//
// Every run is a real model call on your account. Pin --model and record the Claude Code
// version (it is written into the summary) whenever you report numbers.
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');
const { execFileSync, spawnSync } = require('child_process');

const ROOT = path.resolve(__dirname, '..');
// AGENT_SKILLS_OUTCOME_DIR points the runner at another case folder (the tests use it).
const OUTCOME_DIR = process.env.AGENT_SKILLS_OUTCOME_DIR ? path.resolve(process.env.AGENT_SKILLS_OUTCOME_DIR) : path.join(ROOT, 'evals', 'outcome');
const RESULTS_DIR = path.join(OUTCOME_DIR, 'results');
const EXECUTOR_TOOLS = 'Read,Glob,Grep,Edit,Write,Bash';
const EXECUTOR_TIMEOUT_MS = 20 * 60 * 1000;
const CHECK_TIMEOUT_MS = 5 * 60 * 1000;
const INSTALLED_PLUGIN_ID = 'agent-skills@davidsamuell-agent-skills';
// Process skills whose descriptions claim almost every coding task. The skills-hurt
// studies (RELAI, Dec 2026; Olson on Superpowers) found this kind of skill most likely
// to cost money and points on strong models.
const LEAN_DROP = [
  'test-driven-development',
  'debugging-and-error-recovery',
  'incremental-implementation',
  'git-workflow-and-versioning',
  'doubt-driven-development',
];
// What a variant plugin needs from this checkout; evals, scripts and docs stay behind.
const PLUGIN_PARTS = ['.claude-plugin', '.claude', 'skills', 'commands', 'agents', 'hooks', 'references', 'plugin.json', 'AGENTS.md'];
const TEST_PATH = /(^|\/)(tests?|__tests__|spec|specs)\/|[._-](test|spec)\.[A-Za-z0-9]+$|(^|\/)test_[^/]+\.py$/;
const VALID_NAME = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const ARMS = ['none', 'full', 'full-aa', 'lean'];

// ---------- arguments ----------

function parseArgs(argv) {
  const opts = { runs: 3, arms: ARMS.slice(), cases: [], leanDrop: LEAN_DROP.slice(), dryRun: false,
    maxCostUsd: null, perRunUsd: 3, sections: null, model: null, keep: false, pluginId: INSTALLED_PLUGIN_ID };
  const take = (i) => {
    if (argv[i + 1] === undefined) throw new Error(`${argv[i]} needs a value`);
    return argv[i + 1];
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '--dry-run') opts.dryRun = true;
    else if (a === '--keep-workspaces') opts.keep = true;
    else if (a === '--model') opts.model = take(i++);
    else if (a === '--runs') opts.runs = Number(take(i++));
    else if (a === '--arms') opts.arms = take(i++).split(',').filter(Boolean);
    else if (a === '--case') opts.cases.push(take(i++));
    else if (a === '--lean-drop') opts.leanDrop = take(i++).split(',').filter(Boolean);
    else if (a === '--max-cost-usd') opts.maxCostUsd = Number(take(i++));
    else if (a === '--per-run-usd') opts.perRunUsd = Number(take(i++));
    else if (a === '--sections') opts.sections = take(i++);
    else if (a === '--plugin-id') opts.pluginId = take(i++);
    else if (a === '--new-case') opts.newCase = take(i++);
    else if (a === '--from') opts.from = take(i++);
    else if (a === '--commit') opts.commit = take(i++);
    else if (a === '--verify-case') opts.verifyCase = take(i++);
    else throw new Error(`unknown argument: ${a}`);
  }
  if (!Number.isInteger(opts.runs) || opts.runs < 1) throw new Error('--runs must be a positive integer');
  for (const arm of opts.arms) {
    if (!ARMS.includes(arm)) throw new Error(`unknown arm: ${arm} (${ARMS.join(', ')})`);
  }
  if (opts.sections && !VALID_NAME.test(opts.sections)) throw new Error('--sections takes a skill name');
  return opts;
}

// ---------- skills and variants ----------

function listSections(markdown) {
  // "## " headings outside fenced code blocks, with their line ranges.
  const lines = markdown.split('\n');
  const sections = [];
  let fenced = false;
  lines.forEach((line, i) => {
    if (/^\s*(```|~~~)/.test(line)) fenced = !fenced;
    if (!fenced && /^## /.test(line)) sections.push({ heading: line.slice(3).trim(), start: i });
  });
  sections.forEach((s, i) => { s.end = i + 1 < sections.length ? sections[i + 1].start : lines.length; });
  return sections;
}

function stripSection(markdown, index) {
  const sections = listSections(markdown);
  if (!sections[index]) throw new Error(`no section ${index}`);
  const lines = markdown.split('\n');
  lines.splice(sections[index].start, sections[index].end - sections[index].start);
  return lines.join('\n');
}

function buildArms(opts, root = ROOT) {
  const arms = opts.arms.map((name) => ({ name, plugin: name === 'none' ? null : { drop: name === 'lean' ? opts.leanDrop : [] } }));
  if (opts.sections) {
    const file = path.join(root, 'skills', opts.sections, 'SKILL.md');
    if (!fs.existsSync(file)) throw new Error(`no skill named ${opts.sections}`);
    listSections(fs.readFileSync(file, 'utf8')).forEach((s, i) => {
      arms.push({ name: `minus:${opts.sections}#${i + 1}`, label: s.heading,
        plugin: { drop: [], strip: { skill: opts.sections, index: i } } });
    });
  }
  return arms;
}

function makeVariantPlugin(arm, root = ROOT) {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'agent-skills-variant-'));
  for (const part of PLUGIN_PARTS) {
    const src = path.join(root, part);
    if (fs.existsSync(src)) fs.cpSync(src, path.join(dir, part), { recursive: true });
  }
  for (const skill of arm.plugin.drop || []) {
    if (!VALID_NAME.test(skill)) throw new Error(`bad skill name: ${skill}`);
    fs.rmSync(path.join(dir, 'skills', skill), { recursive: true, force: true });
  }
  if (arm.plugin.strip) {
    const file = path.join(dir, 'skills', arm.plugin.strip.skill, 'SKILL.md');
    fs.writeFileSync(file, stripSection(fs.readFileSync(file, 'utf8'), arm.plugin.strip.index));
  }
  return dir;
}

// ---------- cases ----------

function loadCases(filter) {
  if (!fs.existsSync(OUTCOME_DIR)) return [];
  const names = fs.readdirSync(OUTCOME_DIR, { withFileTypes: true })
    .filter((d) => d.isDirectory() && d.name !== 'results' && fs.existsSync(path.join(OUTCOME_DIR, d.name, 'case.json')))
    .map((d) => d.name).sort();
  for (const wanted of filter) {
    if (!names.includes(wanted)) throw new Error(`no outcome case named ${wanted}`);
  }
  return names.filter((n) => !filter.length || filter.includes(n)).map((name) => {
    const dir = path.join(OUTCOME_DIR, name);
    const data = JSON.parse(fs.readFileSync(path.join(dir, 'case.json'), 'utf8'));
    for (const key of ['prompt', 'check']) {
      if (typeof data[key] !== 'string' || !data[key].trim() || data[key].includes('TODO')) {
        throw new Error(`${name}/case.json needs a real "${key}"`);
      }
    }
    if (!fs.existsSync(path.join(dir, 'repo'))) throw new Error(`${name} has no repo/ folder`);
    return { name, dir, maxTurns: data.max_turns || 40, ...data };
  });
}

function gitQuiet(args, cwd) {
  execFileSync('git', args, { cwd, stdio: 'ignore', env: { ...process.env,
    GIT_AUTHOR_NAME: 'eval', GIT_AUTHOR_EMAIL: 'eval@example.com', GIT_COMMITTER_NAME: 'eval', GIT_COMMITTER_EMAIL: 'eval@example.com' } });
}

function materialize(testCase) {
  const ws = fs.mkdtempSync(path.join(os.tmpdir(), `outcome-${testCase.name}-`));
  fs.cpSync(path.join(testCase.dir, 'repo'), ws, { recursive: true });
  gitQuiet(['init', '-q', '-b', 'main'], ws);
  gitQuiet(['add', '-A'], ws);
  gitQuiet(['commit', '-q', '-m', 'baseline'], ws);
  return ws;
}

function runCheck(testCase, ws) {
  const hidden = path.join(testCase.dir, 'hidden');
  if (fs.existsSync(hidden)) fs.cpSync(hidden, ws, { recursive: true, force: true });
  // A parent node:test run sets NODE_TEST_CONTEXT, which makes a nested `node --test` exit 0 on failure.
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT;
  const res = spawnSync('bash', ['-c', testCase.check], { cwd: ws, env, encoding: 'utf8', timeout: CHECK_TIMEOUT_MS });
  return { passed: res.status === 0, output: `${res.stdout || ''}${res.stderr || ''}`.slice(-4000) };
}

// ---------- executor ----------

function claudeArgs(opts, testCase, pluginDir) {
  const settings = { enabledPlugins: { [opts.pluginId]: false } };
  const args = ['-p', '--verbose', '--output-format', 'stream-json', '--no-session-persistence',
    '--permission-mode', 'acceptEdits', '--allowedTools', EXECUTOR_TOOLS,
    '--model', opts.model, '--max-turns', String(testCase.maxTurns), '--max-budget-usd', String(opts.perRunUsd),
    // project and local only: no user-level plugins, hooks or CLAUDE.md leak into an arm
    '--setting-sources', 'project,local', '--settings', JSON.stringify(settings)];
  if (pluginDir) args.push('--plugin-dir', pluginDir);
  return args;
}

function parseStream(text) {
  const out = { cost: 0, turns: 0, error: null, skills: [], model: null, completed: false };
  for (const line of String(text).split('\n')) {
    if (!line.trim().startsWith('{')) continue;
    let ev;
    try { ev = JSON.parse(line); } catch { continue; }
    if (ev.type === 'system' && ev.subtype === 'init' && ev.model) out.model = ev.model;
    if (ev.type === 'assistant' && ev.message && Array.isArray(ev.message.content)) {
      for (const block of ev.message.content) {
        if (block.type === 'tool_use' && block.name === 'Skill' && block.input) out.skills.push(String(block.input.skill || block.input.name || '?'));
      }
    }
    if (ev.type === 'result') {
      out.completed = true;
      out.cost = Number(ev.total_cost_usd || 0);
      out.turns = Number(ev.num_turns || 0);
      if (ev.is_error) out.error = ev.subtype || 'error';
    }
  }
  if (!out.completed) out.error = out.error || 'no result event';
  return out;
}

function summarize(records) {
  const byArm = new Map();
  for (const r of records) {
    if (!byArm.has(r.arm)) byArm.set(r.arm, { arm: r.arm, label: r.label || '', runs: 0, passed: 0, errors: 0, cost: 0, turns: 0, fired: 0 });
    const s = byArm.get(r.arm);
    s.runs++;
    if (r.passed) s.passed++;
    if (r.error) s.errors++;
    s.cost += r.cost || 0;
    s.turns += r.turns || 0;
    if ((r.skills || []).length) s.fired++;
  }
  return [...byArm.values()].map((s) => ({ ...s, passRate: s.runs ? s.passed / s.runs : 0,
    meanCost: s.runs ? s.cost / s.runs : 0, meanTurns: s.runs ? s.turns / s.runs : 0 }));
}

// 95% Wilson score interval for a pass rate: honest at small n and at 0% or 100%.
function wilson(passed, runs, z = 1.96) {
  if (!runs) return [0, 1];
  const p = passed / runs;
  const denom = 1 + (z * z) / runs;
  const centre = (p + (z * z) / (2 * runs)) / denom;
  const half = (z * Math.sqrt((p * (1 - p)) / runs + (z * z) / (4 * runs * runs))) / denom;
  return [Math.max(0, centre - half), Math.min(1, centre + half)];
}

// 95% range for the difference of two pass rates (Newcombe's method, from the two Wilson intervals).
function diffRange(a, b) {
  const [l1, u1] = wilson(a.passed, a.runs);
  const [l2, u2] = wilson(b.passed, b.runs);
  const p1 = a.runs ? a.passed / a.runs : 0;
  const p2 = b.runs ? b.passed / b.runs : 0;
  const d = p1 - p2;
  return [d, d - Math.sqrt((p1 - l1) ** 2 + (u2 - p2) ** 2), d + Math.sqrt((u1 - p1) ** 2 + (p2 - l2) ** 2)];
}

const pts = (x) => `${x >= 0 ? '+' : ''}${Math.round(x * 100)}`;

function differences(rows) {
  const byArm = new Map(rows.map((r) => [r.arm, r]));
  const lines = [];
  const base = byArm.get('none');
  if (base) {
    for (const r of rows) {
      if (r.arm === 'none') continue;
      const [d, lo, hi] = diffRange(r, base);
      const verdict = lo > 0 ? 'better than none' : hi < 0 ? 'worse than none' : 'not distinguishable from none';
      lines.push(`- ${r.arm} vs none: ${pts(d)} points (95% range ${pts(lo)} to ${pts(hi)}): ${verdict}`);
    }
  }
  if (byArm.get('full') && byArm.get('full-aa')) {
    const [d, lo, hi] = diffRange(byArm.get('full'), byArm.get('full-aa'));
    lines.push(`- A/A check, full vs full-aa (identical setups): ${pts(d)} points (95% range ${pts(lo)} to ${pts(hi)}). ` +
      'A gap between two arms no bigger than this is chance.');
  }
  return lines.length ? `\n## Differences\n\n${lines.join('\n')}\n` : '';
}

function summaryMarkdown(rows, meta) {
  const head = `# Outcome ablation ${meta.timestamp}\n\nModel: ${meta.model} · Claude Code: ${meta.claudeVersion} · cases: ${meta.cases.join(', ')} · runs per arm per case: ${meta.runs}\n\n`;
  const table = ['| Arm | Passed | Runs | Pass rate | 95% range | Mean cost (USD) | Mean turns | Runs where a skill fired | Errors |',
    '|---|---:|---:|---:|---:|---:|---:|---:|---:|',
    ...rows.map((r) => {
      const [lo, hi] = wilson(r.passed, r.runs);
      return `| ${r.arm}${r.label ? ` (${r.label})` : ''} | ${r.passed} | ${r.runs} | ${(r.passRate * 100).toFixed(0)}% | ${Math.round(lo * 100)}-${Math.round(hi * 100)}% | ${r.meanCost.toFixed(2)} | ${r.meanTurns.toFixed(1)} | ${r.fired} | ${r.errors} |`;
    })].join('\n');
  return `${head}${table}\n${differences(rows)}\nPass = the case's hidden check passed after the run. Ranges treat every run as independent, which runs of the same case are not, so read them as the smallest honest uncertainty. A difference whose range crosses zero is not a result.\n`;
}

function claudeVersion() {
  try { return execFileSync('claude', ['--version'], { encoding: 'utf8' }).trim(); } catch { return 'unknown'; }
}

function runAblation(opts) {
  if (!opts.model && !opts.dryRun) throw new Error('pin the model with --model (for example --model claude-opus-5-5)');
  const cases = loadCases(opts.cases);
  if (!cases.length) throw new Error('no outcome cases under evals/outcome/');
  const arms = buildArms(opts);
  const unverified = cases.filter((c) => !(c.verified && c.verified.before === 'fail')).map((c) => c.name);
  if (unverified.length) {
    console.log(`warning: not checked with --verify-case yet: ${unverified.join(', ')}. A case whose hidden check passes before any fix measures nothing.`);
  }
  const total = cases.length * arms.length * opts.runs;
  console.log(`${cases.length} case(s) x ${arms.length} arm(s) x ${opts.runs} run(s) = ${total} agent run(s)`);
  if (opts.dryRun) {
    for (const arm of arms) {
      const pluginNote = arm.plugin ? `--plugin-dir <variant: drop ${(arm.plugin.drop || []).join(',') || 'nothing'}${arm.plugin.strip ? `; strip section "${arm.label}"` : ''}>` : '(no plugin)';
      console.log(`[dry-run] arm ${arm.name}: claude ${claudeArgs({ ...opts, model: opts.model || '<model>' }, cases[0], null).join(' ')} ${pluginNote}`);
    }
    return 0;
  }
  const timestamp = new Date().toISOString().replace(/[:.]/g, '-');
  const outDir = path.join(RESULTS_DIR, timestamp);
  fs.mkdirSync(outDir, { recursive: true });
  const runsFile = path.join(outDir, 'runs.jsonl');
  const records = [];
  let spent = 0;
  const variants = new Map();
  try {
    outer:
    for (const arm of arms) {
      const pluginDir = arm.plugin ? makeVariantPlugin(arm) : null;
      if (pluginDir) variants.set(arm.name, pluginDir);
      for (const testCase of cases) {
        for (let run = 1; run <= opts.runs; run++) {
          if (opts.maxCostUsd !== null && spent >= opts.maxCostUsd) {
            console.log(`stopping: spent $${spent.toFixed(2)} of the $${opts.maxCostUsd} cap`);
            break outer;
          }
          const ws = materialize(testCase);
          const res = spawnSync('claude', claudeArgs(opts, testCase, pluginDir), { cwd: ws, input: testCase.prompt,
            encoding: 'utf8', maxBuffer: 64 * 1024 * 1024, timeout: EXECUTOR_TIMEOUT_MS });
          const stream = parseStream(res.stdout || '');
          if (res.error) stream.error = String(res.error.code || res.error.message);
          const check = runCheck(testCase, ws);
          spent += stream.cost;
          const record = { case: testCase.name, arm: arm.name, label: arm.label, run, passed: check.passed,
            cost: stream.cost, turns: stream.turns, skills: stream.skills, error: stream.error, model: stream.model,
            checkTail: check.passed ? '' : check.output.slice(-1500) };
          records.push(record);
          fs.appendFileSync(runsFile, JSON.stringify(record) + '\n');
          console.log(`${arm.name} ${testCase.name} #${run}: ${check.passed ? 'PASS' : 'FAIL'} $${stream.cost.toFixed(2)} ${stream.turns} turns${stream.skills.length ? ` skills: ${stream.skills.join(',')}` : ''}${stream.error ? ` (${stream.error})` : ''}`);
          if (opts.keep) console.log(`  workspace kept: ${ws}`);
          else fs.rmSync(ws, { recursive: true, force: true });
        }
      }
    }
  } finally {
    for (const dir of variants.values()) fs.rmSync(dir, { recursive: true, force: true });
  }
  const rows = summarize(records);
  const md = summaryMarkdown(rows, { timestamp, model: opts.model, claudeVersion: claudeVersion(), cases: cases.map((c) => c.name), runs: opts.runs });
  fs.writeFileSync(path.join(outDir, 'summary.md'), md);
  console.log(`\n${md}\nresults: ${outDir}`);
  return 0;
}

// ---------- new case from a merged commit ----------

function git(args, cwd) {
  return execFileSync('git', args, { cwd, encoding: 'utf8', maxBuffer: 256 * 1024 * 1024 });
}

function newCase(opts) {
  if (!VALID_NAME.test(opts.newCase || '')) throw new Error('--new-case takes a kebab-case name');
  if (!opts.from || !opts.commit) throw new Error('--new-case needs --from <repo> and --commit <sha>');
  const repo = path.resolve(opts.from.replace(/^~(?=$|\/)/, os.homedir()));
  const sha = git(['rev-parse', '--verify', `${opts.commit}^{commit}`], repo).trim();
  const parent = git(['rev-parse', '--verify', `${sha}^`], repo).trim();
  const dir = path.join(OUTCOME_DIR, opts.newCase);
  if (fs.existsSync(dir)) throw new Error(`${dir} already exists`);
  fs.mkdirSync(path.join(dir, 'repo'), { recursive: true });
  // The project as it was before the change: tracked files only, no history.
  const tar = execFileSync('git', ['archive', '--format=tar', parent], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
  execFileSync('tar', ['-x', '-C', path.join(dir, 'repo')], { input: tar });
  const changed = git(['diff', '--name-only', '--diff-filter=AM', parent, sha], repo).split('\n').filter(Boolean);
  const tests = changed.filter((f) => TEST_PATH.test(f));
  for (const file of tests) {
    const target = path.join(dir, 'hidden', file);
    fs.mkdirSync(path.dirname(target), { recursive: true });
    fs.writeFileSync(target, execFileSync('git', ['show', `${sha}:${file}`], { cwd: repo, maxBuffer: 64 * 1024 * 1024 }));
  }
  const message = git(['log', '-1', '--format=%B', sha], repo).trim();
  const caseJson = {
    prompt: `TODO: rewrite as the issue a user would file, without the solution. Commit message for reference:\n${message}`,
    check: `TODO: the command that runs the hidden tests, for example "npm test" or "python -m pytest ${tests.join(' ')}"`,
    max_turns: 40,
    source: { commit: sha, parent, hidden_tests: tests },
  };
  fs.writeFileSync(path.join(dir, 'case.json'), JSON.stringify(caseJson, null, 2) + '\n');
  console.log(`created ${dir}: repo/ at ${parent.slice(0, 12)}, ${tests.length} hidden test file(s)`);
  console.log(`Next: edit case.json (prompt and check), then run --verify-case ${opts.newCase} --from ${opts.from} to confirm the check FAILS on repo/ and PASSES on the merged commit.`);
  if (!tests.length) console.log('No test files changed in that commit; add hidden/ tests by hand.');
  return 0;
}

// ---------- verify a case: the hidden check must fail before the fix and pass after it ----------

function verifyCase(opts) {
  const [testCase] = loadCases([opts.verifyCase]);
  const result = { before: null, after: null };
  const before = materialize(testCase);
  try {
    result.before = runCheck(testCase, before).passed ? 'pass' : 'fail';
  } finally {
    fs.rmSync(before, { recursive: true, force: true });
  }
  console.log(`before the fix (repo/ + hidden tests): check ${result.before === 'fail' ? 'FAILS, as it should' : 'PASSES, so this case measures nothing'}`);
  const source = testCase.source || {};
  if (source.commit && opts.from) {
    const repo = path.resolve(opts.from.replace(/^~(?=$|\/)/, os.homedir()));
    const after = fs.mkdtempSync(path.join(os.tmpdir(), `outcome-${testCase.name}-after-`));
    try {
      const tar = execFileSync('git', ['archive', '--format=tar', source.commit], { cwd: repo, maxBuffer: 512 * 1024 * 1024 });
      execFileSync('tar', ['-x', '-C', after], { input: tar });
      result.after = runCheck(testCase, after).passed ? 'pass' : 'fail';
    } finally {
      fs.rmSync(after, { recursive: true, force: true });
    }
    console.log(`after the fix (merged commit ${source.commit.slice(0, 12)} + hidden tests): check ${result.after === 'pass' ? 'PASSES, as it should' : 'FAILS, so the check or the case is wrong'}`);
  } else {
    console.log(source.commit ? 'after the fix: not checked; pass --from <the source repo> to check the merged commit'
      : 'after the fix: not checked; this case has no source commit');
  }
  const ok = result.before === 'fail' && result.after !== 'fail';
  if (ok) {
    const file = path.join(testCase.dir, 'case.json');
    const data = JSON.parse(fs.readFileSync(file, 'utf8'));
    data.verified = { before: result.before, after: result.after || 'not checked', on: new Date().toISOString().slice(0, 10) };
    fs.writeFileSync(file, JSON.stringify(data, null, 2) + '\n');
    console.log(`recorded in ${testCase.name}/case.json`);
  }
  return ok ? 0 : 1;
}

function main(argv = process.argv.slice(2)) {
  let opts;
  try {
    opts = parseArgs(argv);
    process.exitCode = opts.newCase ? newCase(opts) : opts.verifyCase ? verifyCase(opts) : runAblation(opts);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 2;
  }
}

if (require.main === module) main();

module.exports = { parseArgs, listSections, stripSection, buildArms, makeVariantPlugin, parseStream, summarize,
  summaryMarkdown, claudeArgs, loadCases, newCase, verifyCase, wilson, diffRange, LEAN_DROP, TEST_PATH, OUTCOME_DIR, ARMS };
