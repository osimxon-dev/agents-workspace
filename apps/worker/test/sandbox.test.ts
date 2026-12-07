import { afterEach, describe, expect, it, vi } from 'vitest';
import { createSandboxRunner } from '../src/sandbox.js';

describe('createSandboxRunner', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns undefined when SANDBOX_URL is absent', () => {
    expect(createSandboxRunner({})).toBeUndefined();
    expect(createSandboxRunner({ SANDBOX_TOKEN: 'tok' })).toBeUndefined();
  });

  it('posts code and limits to /run with optional bearer token and parses output', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ stdout: 'ok\n', stderr: '', exitCode: 0, timedOut: false }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      }),
    );

    const runner = createSandboxRunner({ SANDBOX_URL: 'http://sandbox.local:9000', SANDBOX_TOKEN: 'sec' })!;
    const res = await runner.run({ language: 'python', code: 'print("ok")' }, new AbortController().signal);

    expect(res).toEqual({ stdout: 'ok\n', stderr: '', exitCode: 0, timedOut: false });
    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0]!;
    expect(String(url)).toBe('http://sandbox.local:9000/run');
    expect(init?.headers).toMatchObject({ 'content-type': 'application/json', authorization: 'Bearer sec' });
    expect(JSON.parse(String(init?.body))).toMatchObject({
      language: 'python',
      code: 'print("ok")',
      limits: { timeoutMs: 10_000, memoryMb: 256, cpus: 0.5, network: false },
    });
  });

  it('throws on non-OK HTTP responses and malformed JSON payloads', async () => {
    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response('bad', { status: 502 }));
    const runner = createSandboxRunner({ SANDBOX_URL: 'http://sandbox.local' })!;
    await expect(runner.run({ language: 'javascript', code: '1' }, new AbortController().signal)).rejects.toThrow(
      'sandbox HTTP 502',
    );

    vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(new Response(JSON.stringify({ stdout: 123 }), { status: 200 }));
    await expect(runner.run({ language: 'javascript', code: '1' }, new AbortController().signal)).rejects.toThrow();
  });
});
