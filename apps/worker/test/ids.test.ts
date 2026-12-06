import { describe, expect, it } from 'vitest';
import { uuidv7 } from '../src/ids.js';

describe('uuidv7', () => {
  it('produces valid RFC 9562 version-7 and variant-1 UUID strings', () => {
    const generated = uuidv7(1_700_000_000_000);
    expect(generated).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  });

  it('encodes the 48-bit millisecond timestamp in the leading 12 hex digits', () => {
    const ts = 0x0193_6b8c_1234;
    const id = uuidv7(ts);
    const hexPrefix = id.replace(/-/g, '').slice(0, 12);
    expect(hexPrefix).toBe('01936b8c1234');
  });

  it('generates distinct IDs even for identical timestamps', () => {
    const ids = new Set(Array.from({ length: 20 }, () => uuidv7(1_765_000_000_000)));
    expect(ids.size).toBe(20);
  });
});
