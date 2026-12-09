// A thin binding to libvosk (Alpha Cephei, Apache-2.0) through koffi: the eight C functions we need, nothing else.
// Used only inside the speech process (sttWorker.ts), never in main or the renderer.
import koffi from 'koffi';

export interface Vosk {
  /** Loads a model folder. Throws when the folder is not a model. */
  loadModel(path: string): VoskModel;
  /** Recognises one complete recording and returns the plain text (lower case, no punctuation). */
  recognize(model: VoskModel, pcm: Uint8Array, sampleRate: number): string;
  freeModel(model: VoskModel): void;
}
export type VoskModel = unknown;

const CHUNK = 3200; // 100 ms of 16 kHz 16-bit audio per call

let cached: { path: string; api: Vosk } | undefined;

export function loadVosk(libPath: string): Vosk {
  if (cached && cached.path === libPath) return cached.api;
  const lib = koffi.load(libPath);
  koffi.opaque('VoskModel');
  koffi.opaque('VoskRecognizer');
  const setLogLevel = lib.func('void vosk_set_log_level(int level)');
  const modelNew = lib.func('VoskModel *vosk_model_new(const char *path)');
  const modelFree = lib.func('void vosk_model_free(VoskModel *model)');
  const recNew = lib.func('VoskRecognizer *vosk_recognizer_new(VoskModel *model, float sample_rate)');
  const recFree = lib.func('void vosk_recognizer_free(VoskRecognizer *rec)');
  const accept = lib.func('int vosk_recognizer_accept_waveform(VoskRecognizer *rec, const uint8_t *data, int length)');
  const finalResult = lib.func('const char *vosk_recognizer_final_result(VoskRecognizer *rec)');
  setLogLevel(-1); // the library prints nothing
  const api: Vosk = {
    loadModel(path) {
      const m = modelNew(path) as unknown;
      if (!m) throw new Error('model could not be loaded');
      return m;
    },
    recognize(model, pcm, sampleRate) {
      const rec = recNew(model, sampleRate) as unknown;
      if (!rec) throw new Error('recognizer could not be created');
      try {
        for (let i = 0; i < pcm.length; i += CHUNK) {
          const part = pcm.subarray(i, Math.min(i + CHUNK, pcm.length));
          accept(rec, part, part.length);
        }
        const json = finalResult(rec) as string;
        const parsed = JSON.parse(json) as { text?: unknown };
        return typeof parsed.text === 'string' ? parsed.text : '';
      } finally {
        recFree(rec);
      }
    },
    freeModel(model) {
      modelFree(model);
    },
  };
  cached = { path: libPath, api };
  return api;
}
