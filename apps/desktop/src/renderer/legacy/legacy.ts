// Old-name compatibility (the app was called "Olam" before it became AgentLounge): settings kept in the browser storage
// under `olam.*` (welcome flag, language, last folder) move to `agentlounge.*`. The old keys are left in place.
const OLD_PREFIX = 'olam.';
const NEW_PREFIX = 'agentlounge.';

/** Copies every `olam.X` to `agentlounge.X` unless the new key already has a value. Returns the new keys it wrote. */
export function migrateStorageKeys(storage: Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem'>): string[] {
  const moved: string[] = [];
  try {
    const old: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k && k.startsWith(OLD_PREFIX)) old.push(k);
    }
    for (const k of old) {
      const next = NEW_PREFIX + k.slice(OLD_PREFIX.length);
      const v = storage.getItem(k);
      if (v !== null && storage.getItem(next) === null) {
        storage.setItem(next, v);
        moved.push(next);
      }
    }
  } catch {
    /* storage unavailable */
  }
  return moved;
}
