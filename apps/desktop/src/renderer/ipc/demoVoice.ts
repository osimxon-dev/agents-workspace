// Voice input in the demo bridge (screenshots and the browser preview): the button shows, nothing is recorded.
// ?voice=nomodel plays "model not downloaded", ?voice=noengine plays "speech engine missing".
import type { AgentResult } from '@agentlounge/shared';

type Lang = 'uz' | 'ru' | 'en';

export function demoVoice(command: string, params: URLSearchParams): AgentResult<unknown> | undefined {
  const v = params.get('voice');
  const info = (lang: Lang, zipBytes: number, diskBytes: number) => ({
    lang,
    installed: v !== 'nomodel',
    zipBytes,
    diskBytes,
    beta: lang === 'ru',
  });
  switch (command) {
    case 'voice.status':
      return {
        ok: true,
        data: {
          engine: v !== 'noengine',
          langs: [
            info('uz', 51_061_189, 106_833_293),
            info('ru', 46_236_750, 91_289_240),
            info('en', 41_205_931, 70_898_967),
          ],
          download: null,
        },
      };
    case 'voice.download':
    case 'voice.cancelDownload':
    case 'voice.remove':
      return { ok: true, data: {} };
    case 'voice.transcribe':
      return { ok: true, data: { text: 'demo matn' } };
    default:
      return undefined;
  }
}
