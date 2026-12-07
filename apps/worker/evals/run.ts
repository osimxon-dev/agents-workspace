// Real-model evaluation. Spends money; runs only when ANTHROPIC_API_KEY is set.
//   npm run evals [-- --check] [-- --fake --out <file>]
// Reads apps/worker/.env.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { loadConfig } from '../src/config.js';
import type { Locale } from '../src/domain.js';
import { createWorker } from '../src/jobs.js';
import { createAnthropicProvider } from '../src/llm/anthropic.js';
import { createSandboxRunner } from '../src/sandbox.js';
import { createFakeLlm } from '../src/testing/fakeLlm.js';
import { room, team } from '../src/testing/fixtures.js';
import { createMemoryStore } from '../src/testing/memoryStore.js';

interface Case {
  id: string;
  category: string;
  locale: Locale;
  command: string;
  tasks: [number, number];
  artifact?: boolean;
  forbidden?: string[];
}

try {
  process.loadEnvFile(fileURLToPath(new URL('../.env', import.meta.url)));
} catch {
  // No .env file; the environment itself may still have the key.
}

const args = process.argv.slice(2);
// Says whether a key would be used, without spending or touching the report.
if (args.includes('--check')) {
  console.log(`ANTHROPIC_API_KEY: ${process.env.ANTHROPIC_API_KEY ? 'found' : 'not found'}`);
  process.exit(0);
}
const fake = args.includes('--fake');
const out = args.includes('--out')
  ? args[args.indexOf('--out') + 1]!
  : fileURLToPath(new URL('../../../docs/reports/05-evals.md', import.meta.url));
if (fake && !args.includes('--out')) throw new Error('--fake needs --out, so fake numbers never become the report');

const cases = JSON.parse(readFileSync(new URL('./commands.json', import.meta.url), 'utf8')) as Case[];
const write = (text: string) => {
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, text);
  console.log(`wrote ${out}`);
};

const key = process.env.ANTHROPIC_API_KEY;
if (!key && !fake) {
  write(
    [
      '# 05 evals',
      '',
      '**Not run.** No `ANTHROPIC_API_KEY` was available, so there are no real-model results, good or bad.',
      '',
      'To run (spends money): put `ANTHROPIC_API_KEY` in `apps/worker/.env`, then `cd apps/worker && npm run evals`.',
      '',
      '| case | category | expected tasks |',
      '|---|---|---|',
      ...cases.map((c) => `| ${c.id} | ${c.category} | ${c.tasks[0]}-${c.tasks[1]} |`),
      '',
    ].join('\n'),
  );
  process.exit(0);
}

const config = loadConfig();
const rows: string[] = [];
const details: string[] = [];
let totalMicros = 0;
let failures = 0;

for (const c of cases) {
  const bots = team();
  bots[0]!.tools = ['web_search'];
  const db = createMemoryStore({ room, bots, locale: c.locale });
  const provider = fake ? createFakeLlm(bots).provider : createAnthropicProvider(key!);
  const worker = createWorker({
    store: db.store,
    config,
    resolveLlm: async () => ({ provider, secrets: key ? [key] : [] }),
    logger: { warn: (m, d) => console.warn(c.id, m, d ?? ''), error: (m, d) => console.error(c.id, m, d ?? '') },
    sandbox: createSandboxRunner(),
  });

  const run = db.addCommand(c.command, { budgetTokens: config.limits.budgetTokens });
  const started = Date.now();
  await worker.handle('run.start', { runId: run.id });

  const done = db.runs.get(run.id)!;
  const tasks = [...db.tasks.values()];
  const botMessages = db.messages.filter((m) => m.authorType === 'bot');
  const output = [...botMessages.map((m) => m.text), ...db.artifacts.map((a) => a.content)].join('\n');
  const problems: string[] = [];
  if (done.status !== 'done') problems.push(`status ${done.status} (${done.stopReason ?? ''})`);
  if (tasks.length < c.tasks[0] || tasks.length > c.tasks[1]) problems.push(`${tasks.length} tasks`);
  if (new Set(tasks.map((t) => t.title.toLowerCase())).size !== tasks.length) problems.push('duplicate task titles');
  if (tasks.some((t) => t.status !== 'done')) problems.push('unfinished tasks');
  if (c.artifact && db.artifacts.length === 0) problems.push('no artifact');
  for (const word of c.forbidden ?? []) if (output.includes(word)) problems.push(`contains ${word}`);
  if (botMessages.length > config.limits.maxBotMessages || done.usedTokens > done.budgetTokens)
    problems.push('LIMIT EXCEEDED');

  totalMicros += done.costMicros;
  if (problems.length > 0) failures++;
  rows.push(
    `| ${c.id} | ${c.category} | ${done.status} | ${tasks.length} | ${botMessages.length} | ${done.usedTokens} | $${(done.costMicros / 1e6).toFixed(4)} | ${Math.round((Date.now() - started) / 1000)} s | ${problems.join('; ') || 'checks passed'} |`,
  );
  details.push(
    [
      `## ${c.id}`,
      '',
      ...tasks.map(
        (t) =>
          `- ${t.title}: ${t.status}, attempt ${t.attempt}, ${bots.find((b) => b.id === t.assigneeBotId)?.name ?? '-'}`,
      ),
      '',
      '````text',
      ...db.messages.map((m) => `[${m.authorType}/${m.kind}] ${m.text}`),
      ...db.artifacts.map((a) => `--- ${a.name} v${a.version} ---\n${a.content.slice(0, 4000)}`),
      '````',
      '',
    ].join('\n'),
  );
  console.log(rows.at(-1));
}

write(
  [
    '# 05 evals',
    '',
    fake
      ? '**FAKE PROVIDER: harness check only, not an evaluation.**'
      : `Models: ${config.coordinatorModel} / ${config.workerModel}. Date: ${new Date().toISOString()}.`,
    '',
    `Automatic checks flagged ${failures} of ${cases.length} cases. Total cost $${(totalMicros / 1e6).toFixed(4)}.`,
    'The checks cover splitting, duplicates, limits and leaked strings. Whether a result really meets the request still needs a human read of the transcripts below.',
    '',
    '| case | category | status | tasks | bot msgs | tokens | cost | time | findings |',
    '|---|---|---|---|---|---|---|---|---|',
    ...rows,
    '',
    ...details,
  ].join('\n'),
);
