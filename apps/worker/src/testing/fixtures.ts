import type { Bot, Room } from '../domain.js';

export const room: Room = { id: 'room-1', ownerId: 'user-1', name: 'Test', approvalMode: 'auto', isPaused: false };

const bot = (id: string, name: string, role: string, isCoordinator = false): Bot => ({
  id,
  roomId: room.id,
  name,
  role,
  instructions: '',
  model: '',
  tools: [],
  isCoordinator,
  isEnabled: true,
  status: 'idle',
});

export const team = (): Bot[] => [
  bot('bot-lead', 'Lola', 'coordinator', true),
  bot('bot-writer', 'Vali', 'copywriter'),
  bot('bot-coder', 'Kamol', 'web developer'),
  bot('bot-editor', 'Dilya', 'editor'),
];
