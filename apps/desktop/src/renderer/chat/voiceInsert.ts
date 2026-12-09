// Puts dictated text into the chat box at the caret. Pure: the DOM glue passes the textarea's value and selection.
// The text goes in exactly as recognised (no capital letter, no punctuation added): the person edits it.

export interface InsertResult {
  value: string;
  /** Where the caret goes: right after the inserted text. */
  caret: number;
  /** The text did not fit `maxLength` and was cut (at a word boundary when there is one). */
  truncated: boolean;
}

/** Returns null when there is nothing to insert or nothing fits. The selection (if any) is replaced; the rest stays. */
export function insertDictation(
  current: string,
  selStart: number,
  selEnd: number,
  dictated: string,
  maxLength: number,
): InsertResult | null {
  let text = dictated.trim();
  if (!text) return null;
  const start = Math.max(0, Math.min(selStart, current.length));
  const end = Math.max(start, Math.min(selEnd, current.length));
  const before = current.slice(0, start);
  const after = current.slice(end);
  // One space where words would otherwise touch; none after an opening bracket, before closing punctuation or at a line break.
  const lead = before !== '' && !/[\s([{]$/.test(before) ? ' ' : '';
  const trail = after !== '' && !/^[\s.,;:!?)\]}]/.test(after) ? ' ' : '';
  let truncated = false;
  const room = maxLength - (before.length + lead.length + trail.length + after.length);
  if (text.length > room) {
    if (room <= 0) return null;
    truncated = true;
    const cut = text.slice(0, room);
    const space = cut.lastIndexOf(' ');
    text = (space > 0 && text[room] !== ' ' ? cut.slice(0, space) : cut).trimEnd();
    if (!text) return null;
  }
  const head = before + lead + text;
  return { value: head + trail + after, caret: head.length, truncated };
}
