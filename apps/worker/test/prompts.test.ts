import { describe, expect, it } from 'vitest';
import type { Bot } from '../src/domain.js';
import { PROMPT_VERSION, SYSTEM_TEXTS, systemPrompt } from '../src/prompts.js';

const sampleBot: Bot = {
  id: 'bot-1',
  roomId: 'room-1',
  name: 'Kamol',
  role: 'Backend engineer',
  instructions: 'Write safe TypeScript.',
  model: 'claude-sonnet-5-5',
  tools: [],
  isCoordinator: false,
  isEnabled: true,
  status: 'idle',
};

describe('prompts', () => {
  it('loads v1 base and all 8 stage texts into SYSTEM_TEXTS', () => {
    expect(PROMPT_VERSION).toBe('v1');
    expect(SYSTEM_TEXTS).toHaveLength(9);
    for (const txt of SYSTEM_TEXTS) {
      expect(txt.length).toBeGreaterThan(10);
    }
  });

  it('builds a two-block system prompt with shared block first and bot block second', () => {
    const [shared, perBot] = systemPrompt(sampleBot, 'task');
    expect(shared).toContain(SYSTEM_TEXTS[0]!);
    expect(shared).not.toContain('Kamol');
    expect(perBot).toBe('Your name: Kamol\nYour role: Backend engineer\nWrite safe TypeScript.');
  });

  it('combines multiple stages in order and trims empty instructions', () => {
    const [shared, perBot] = systemPrompt({ ...sampleBot, instructions: '' }, 'chat', 'speech');
    const chatIdx = shared!.indexOf(SYSTEM_TEXTS[7]!);
    const speechIdx = shared!.indexOf(SYSTEM_TEXTS[8]!);
    expect(chatIdx).toBeGreaterThan(0);
    expect(speechIdx).toBeGreaterThan(chatIdx);
    expect(perBot).toBe('Your name: Kamol\nYour role: Backend engineer');
  });
});
