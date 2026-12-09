// Old-name compatibility (the app was called "Olam", then "AgentLounge"): settings kept in the browser storage under
// `agentlounge.*` or `olam.*` (welcome flag, language, last folder) move to `teamhouse.*`. The old keys are left in place.
/** Old key prefixes, newest first: when both old names hold a value, the newer one is taken. */
const OLD_PREFIXES = ['agentlounge.', 'olam.'] as const;
const NEW_PREFIX = 'teamhouse.';

/** Copies every `agentlounge.X` / `olam.X` to `teamhouse.X` unless the new key already has a value. Returns the new keys it wrote. */
export function migrateStorageKeys(storage: Pick<Storage, 'length' | 'key' | 'getItem' | 'setItem'>): string[] {
  const moved: string[] = [];
  try {
    const keys: string[] = [];
    for (let i = 0; i < storage.length; i++) {
      const k = storage.key(i);
      if (k) keys.push(k);
    }
    for (const prefix of OLD_PREFIXES) {
      for (const k of keys.filter((key) => key.startsWith(prefix))) {
        const next = NEW_PREFIX + k.slice(prefix.length);
        const v = storage.getItem(k);
        if (v !== null && storage.getItem(next) === null) {
          storage.setItem(next, v);
          moved.push(next);
        }
      }
    }
  } catch {
    /* storage unavailable */
  }
  return moved;
}
