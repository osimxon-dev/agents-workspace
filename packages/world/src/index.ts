// Pixel office engine. Owner: 07. Draws only what `bot.status` events say.
import type { Bot } from '@olam/shared';

export type OfficeBot = Pick<Bot, 'id' | 'name' | 'spriteKey' | 'status' | 'isCoordinator'> & {
  targetBotId?: string;
};
