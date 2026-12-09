import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { main } from '../src/cli.js';
import { userDataDir } from '../src/client.js';
import { resolveWorker } from '../src/resolve.js';
import { json, makeRig, TOKEN, worker, type Rig } from './helpers.js';

const A = '3f9a1c2e-0000-4000-8000-000000000001';
const B = 'b71d04aa-0000-4000-8000-000000000002';
const C = 'b71d9999-0000-4000-8000-000000000003';

let rig: Rig;
beforeEach(async () => {
  rig = await makeRig();
});
afterEach(async () => {
  await rig.close();
});
const run = (...argv: string[]) => main(argv, rig.env, '0.1.0');

describe('app not running', () => {
  for (const argv of [['list'], ['status'], ['add', '/x'], ['send', 'a', 'hi']]) {
    it(`${argv[0]} without cli.json exits 3 with a clear message`, async () => {
      expect(await run(...argv)).toBe(3);
      expect(rig.err.join('\n')).toContain('AgentLounge is not running. Start it: agentlounge open');
    });
  }
  it('a leftover cli.json of a dead process exits 3', async () => {
    await rig.writeControl();
    rig.env.isAlive = () => false;
    expect(await run('list')).toBe(3);
  });
  it('a live pid but nobody listening exits 3', async () => {
    await rig.writeControl({ port: 1 });
    expect(await run('list')).toBe(3);
  });
  it('a broken cli.json exits 3', async () => {
    await rig.writeControl({ port: 'x' });
    expect(await run('list')).toBe(3);
  });
  it('never touches the real home: the profile folder comes from AGENTLOUNGE_USER_DATA', () => {
    expect(userDataDir(rig.env)).toBe(`${rig.dir}/data`);
    expect(userDataDir({ env: {}, platform: 'linux', home: '/h' })).toBe('/h/.config/@agentlounge/desktop');
    expect(userDataDir({ env: { XDG_CONFIG_HOME: '/x' }, platform: 'linux', home: '/h' })).toBe(
      '/x/@agentlounge/desktop',
    );
    expect(userDataDir({ env: {}, platform: 'darwin', home: '/h' })).toBe(
      '/h/Library/Application Support/@agentlounge/desktop',
    );
    expect(userDataDir({ env: { APPDATA: '/a' }, platform: 'win32', home: '/h' })).toBe('/a/@agentlounge/desktop');
  });
});

describe('arguments', () => {
  it('no command prints help and exits 2', async () => {
    expect(await run()).toBe(2);
    expect(rig.out.join('\n')).toContain('Usage:');
  });
  it('--help and --version exit 0', async () => {
    expect(await run('--help')).toBe(0);
    expect(await run('--version')).toBe(0);
    expect(rig.out.at(-1)).toBe('0.1.0');
  });
  it('unknown command and unknown flag exit 2', async () => {
    expect(await run('dance')).toBe(2);
    expect(await run('list', '--bogus')).toBe(2);
    expect(rig.calls).toHaveLength(0);
  });
  it('flags that do not belong to a command exit 2', async () => {
    expect(await run('list', '--name', 'x')).toBe(2);
    expect(await run('add', '/x', '--json')).toBe(2);
    expect(await run('list', 'extra')).toBe(2);
    expect(await run('send', 'a', 'b', 'c')).toBe(2);
  });
});

describe('list', () => {
  it('shows an empty office', async () => {
    await rig.writeControl();
    rig.setHandler((_r, _b, res) => json(res, 200, { agents: [] }));
    expect(await run('list')).toBe(0);
    expect(rig.out).toEqual(['No workers. Add one: agentlounge add <folder>']);
  });
  it('prints a table, shortens the home folder and sends the bearer token', async () => {
    await rig.writeControl();
    const home = rig.env.home;
    rig.setHandler((_r, _b, res) =>
      json(res, 200, { agents: [worker(A, 'Mira', 'working', `${home}/shop`), worker(B, 'Agent 2', 'exited')] }),
    );
    expect(await run('list')).toBe(0);
    expect(rig.calls[0]?.auth).toBe(`Bearer ${TOKEN}`);
    expect(rig.out[0]).toMatch(/^ID\s+NAME\s+ROLE\s+STATUS\s+FOLDER$/);
    expect(rig.out[1]).toMatch(/^3f9a1c2e\s+Mira\s+worker\s+working\s+~\/shop$/);
    expect(rig.out.at(-1)).toBe('2 workers (1 running)');
  });
  it('--json prints the raw list', async () => {
    await rig.writeControl();
    rig.setHandler((_r, _b, res) => json(res, 200, { agents: [worker(A, 'Mira')] }));
    expect(await run('list', '--json')).toBe(0);
    expect(JSON.parse(rig.out.join('\n'))[0].name).toBe('Mira');
  });
  it('a server error exits 1 with the app message', async () => {
    await rig.writeControl();
    rig.setHandler((_r, _b, res) => json(res, 500, { error: { code: 'internal', message: 'boom' } }));
    expect(await run('list')).toBe(1);
    expect(rig.err[0]).toBe('error: boom');
  });
  it('a refused token exits 1 and tells to restart', async () => {
    await rig.writeControl();
    rig.setHandler((_r, _b, res) => json(res, 401, { error: { code: 'unauthorized', message: 'x' } }));
    expect(await run('list')).toBe(1);
    expect(rig.err[0]).toContain('Restart AgentLounge');
  });
});

describe('add', () => {
  it('without a folder exits 2 and calls nothing', async () => {
    await rig.writeControl();
    expect(await run('add')).toBe(2);
    expect(rig.calls).toHaveLength(0);
  });
  it('an empty or too long --name exits 2', async () => {
    await rig.writeControl();
    expect(await run('add', '/x', '--name', ' ')).toBe(2);
    expect(await run('add', '/x', '--name', 'n'.repeat(61))).toBe(2);
  });
  it('resolves a relative folder and passes --name', async () => {
    await rig.writeControl();
    rig.setHandler((_r, _b, res) => json(res, 200, { agent: worker(A, 'Dilnoza', 'starting', '/real/api') }));
    expect(await run('add', 'api', '--name', 'Dilnoza')).toBe(0);
    expect(JSON.parse(rig.calls[0]?.body ?? '{}')).toEqual({ projectPath: `${rig.dir}/cwd/api`, name: 'Dilnoza' });
    expect(rig.out[0]).toBe('Added Dilnoza (3f9a1c2e) in /real/api');
  });
  it('a missing folder exits 2', async () => {
    await rig.writeControl();
    rig.setHandler((_r, _b, res) =>
      json(res, 404, {
        error: { code: 'not_found', message: 'project folder not found: api', reason: 'folder_not_found' },
      }),
    );
    expect(await run('add', '/nope')).toBe(2);
    expect(rig.err[0]).toBe('error: project folder not found: api');
  });
  it('the worker limit exits 5', async () => {
    await rig.writeControl();
    rig.setHandler((_r, _b, res) =>
      json(res, 409, {
        error: { code: 'conflict', message: 'at most 3 workers can run at once', reason: 'too_many_workers' },
      }),
    );
    expect(await run('add', '/x')).toBe(5);
  });
});

describe('send', () => {
  const agents = [worker(A, 'Mira'), worker(B, 'Agent 2'), worker(C, 'Agent 3')];
  const serve = (): void =>
    rig.setHandler((r, _b, res) => (r.method === 'GET' ? json(res, 200, { agents }) : json(res, 200, { id: 'x' })));

  it('wrong number of arguments or an empty/too long text exits 2 before any request', async () => {
    await rig.writeControl();
    expect(await run('send')).toBe(2);
    expect(await run('send', 'Mira')).toBe(2);
    expect(await run('send', 'Mira', '   ')).toBe(2);
    expect(await run('send', 'Mira', 'x'.repeat(8001))).toBe(2);
    expect(rig.calls).toHaveLength(0);
  });
  it('an unknown worker exits 4 and sends nothing', async () => {
    await rig.writeControl();
    serve();
    expect(await run('send', 'Ghost', 'hi')).toBe(4);
    expect(rig.calls.filter((c) => c.method === 'POST')).toHaveLength(0);
  });
  it('an ambiguous name exits 4 and lists the candidates', async () => {
    await rig.writeControl();
    serve();
    expect(await run('send', 'b71d', 'hi')).toBe(4);
    expect(rig.err[0]).toContain('matches 2 workers');
    expect(rig.err[0]).toContain('b71d04aa (Agent 2)');
  });
  it('finds a worker by name, any case, and posts only the text', async () => {
    await rig.writeControl();
    serve();
    expect(await run('send', 'mira', 'run the tests')).toBe(0);
    const post = rig.calls.find((c) => c.method === 'POST');
    expect(post?.url).toBe(`/v1/agents/${A}/send`);
    expect(JSON.parse(post?.body ?? '{}')).toEqual({ text: 'run the tests' });
    expect(rig.out[0]).toBe('Sent to Mira (3f9a1c2e).');
  });
  it('finds a worker by id prefix', async () => {
    await rig.writeControl();
    serve();
    expect(await run('send', '3f9a', 'hi')).toBe(0);
  });
  it('a worker that stopped in the meantime exits 5', async () => {
    await rig.writeControl();
    rig.setHandler((r, _b, res) =>
      r.method === 'GET'
        ? json(res, 200, { agents })
        : json(res, 409, {
            error: { code: 'conflict', message: 'that worker is not running', reason: 'agent_stopped' },
          }),
    );
    expect(await run('send', 'Mira', 'hi')).toBe(5);
  });
  it('the rate limit exits 5', async () => {
    await rig.writeControl();
    rig.setHandler((r, _b, res) =>
      r.method === 'GET'
        ? json(res, 200, { agents })
        : json(res, 429, { error: { code: 'rate_limited', message: 'slow down' } }),
    );
    expect(await run('send', 'Mira', 'hi')).toBe(5);
  });
  it('resolveWorker needs 4+ characters for a prefix', () => {
    expect(() => resolveWorker('3f9', agents)).toThrow(/no worker/);
    expect(resolveWorker('3f9a', agents).name).toBe('Mira');
  });
});

describe('status', () => {
  const info = {
    apiVersion: 1,
    version: '0.1.0',
    pid: 48213,
    uptimeSeconds: 8040,
    workers: { total: 3, running: 2, byStatus: { working: 1, idle: 1, exited: 1 } },
    pendingPermissions: 1,
  };
  it('prints the summary', async () => {
    await rig.writeControl();
    rig.setHandler((_r, _b, res) => json(res, 200, info));
    expect(await run('status')).toBe(0);
    expect(rig.out).toEqual([
      'AgentLounge 0.1.0 (pid 48213), up 2h 14m',
      'Workers: 3 total, 2 running (1 working, 1 idle)',
      'Waiting for your answer in the app: 1 permission request',
    ]);
  });
  it('--json and a plural count', async () => {
    await rig.writeControl();
    rig.setHandler((_r, _b, res) => json(res, 200, { ...info, pendingPermissions: 2 }));
    expect(await run('status', '--json')).toBe(0);
    expect(JSON.parse(rig.out.join('\n')).pendingPermissions).toBe(2);
    rig.out.length = 0;
    expect(await run('status')).toBe(0);
    expect(rig.out[2]).toContain('2 permission requests');
  });
  it('an app with another API version exits 1', async () => {
    await rig.writeControl();
    rig.setHandler((_r, _b, res) => json(res, 200, { ...info, apiVersion: 2 }));
    expect(await run('status')).toBe(1);
    expect(rig.err[0]).toContain('API 2');
  });
});

describe('open', () => {
  it('brings a running app to the front', async () => {
    await rig.writeControl();
    rig.setHandler((_r, _b, res) => json(res, 200, {}));
    expect(await run('open')).toBe(0);
    expect(rig.calls[0]).toMatchObject({ method: 'POST', url: '/v1/focus' });
    expect(rig.out[0]).toContain('already running');
    expect(rig.launched).toHaveLength(0);
  });
  it('without the app installed exits 1', async () => {
    expect(await run('open')).toBe(1);
    expect(rig.err[0]).toContain('AgentLounge app not found');
    expect(rig.launched).toHaveLength(0);
  });
  it('starts the program named by AGENTLOUNGE_APP, detached', async () => {
    rig.env.env['AGENTLOUNGE_APP'] = '/fake/agentlounge';
    rig.env.exists = (p) => p === '/fake/agentlounge';
    expect(await run('open')).toBe(0);
    expect(rig.launched).toEqual([{ command: '/fake/agentlounge', args: [] }]);
    expect(rig.out[0]).toBe('Started AgentLounge (pid 4242).');
  });
  it('AGENTLOUNGE_APP pointing at nothing exits 1', async () => {
    rig.env.env['AGENTLOUNGE_APP'] = '/fake/missing';
    expect(await run('open')).toBe(1);
    expect(rig.launched).toHaveLength(0);
  });
  it('finds an AppImage in ~/Applications on Linux', async () => {
    const appImage = `${rig.env.home}/Applications/AgentLounge-0.1.0-x86_64.AppImage`;
    rig.env.listDir = () => ['notes.txt', 'AgentLounge-0.1.0-x86_64.AppImage'];
    rig.env.exists = (p) => p === appImage;
    expect(await run('open')).toBe(0);
    expect(rig.launched[0]?.command).toBe(appImage);
  });
  it('uses `open -a` for a macOS bundle', async () => {
    rig.env.platform = 'darwin';
    rig.env.exists = (p) => p === '/Applications/AgentLounge.app';
    expect(await run('open')).toBe(0);
    expect(rig.launched).toEqual([{ command: 'open', args: ['-a', '/Applications/AgentLounge.app'] }]);
  });
});
