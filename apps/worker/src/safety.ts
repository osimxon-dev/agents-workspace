/** Text from users, other bots, files and the web goes to the model inside data tags (CONTRACT §7.7). */
export function data(label: string, content: string): string {
  const escaped = content.replace(/<(\/?)data\b/gi, '<$1data_');
  return `<data source="${label.replace(/["<>\n]/g, '')}">\n${escaped}\n</data>`;
}

const KEY_PATTERNS = [
  /sk-ant-[A-Za-z0-9_-]{8,}/g,
  /\bsk-(?:proj-)?[A-Za-z0-9_-]{20,}/g,
  /\bAIza[0-9A-Za-z_-]{30,}/g,
  /-----BEGIN [A-Z ]*PRIVATE KEY-----[\s\S]*?-----END [A-Z ]*PRIVATE KEY-----/g,
];

/** Last line of defence for anything leaving the worker: keys and verbatim system prompt lines. */
export function createRedactor(secrets: string[], systemTexts: string[]): (text: string) => string {
  const literals = [
    ...secrets.filter((s) => s.length >= 8),
    ...systemTexts
      .flatMap((t) => t.split('\n'))
      .map((l) => l.trim())
      .filter((l) => l.length >= 40),
  ];
  return (text) => {
    let out = text;
    for (const literal of literals) out = out.split(literal).join('[…]');
    for (const pattern of KEY_PATTERNS) out = out.replace(pattern, '[…]');
    return out;
  };
}

/** Voice replies: no markup, no code, no links, at most two sentences. */
export function toSpeech(text: string): string {
  const plain = text
    .replace(/```[\s\S]*?(```|$)/g, ' ')
    .replace(/\[([^\]]*)\]\([^)]*\)/g, '$1')
    // Trailing .,!?;: ends the sentence, not the URL; keep it so sentences stay apart.
    .replace(/https?:\/\/\S*[^\s.,!?;:]/g, '')
    .replace(/^\s*(#{1,6}|[-*•]|\d+\.)\s+/gm, '')
    .replace(/[*_`>#|]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
  const sentences = plain.match(/[^.!?…]+(?:[.!?…]+(?=\s|$)|$)|[^.!?…]*[.!?…]+/g) ?? [];
  return sentences.slice(0, 2).join('').trim().slice(0, 300);
}

export const clip = (text: string, max: number): string => (text.length <= max ? text : `${text.slice(0, max - 1)}…`);
