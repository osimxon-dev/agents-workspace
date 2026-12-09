// Entry point of the speech process (Electron utilityProcess). Built as its own file next to index.js (out/main/sttWorker.js).
// Protocol: main sends { id, lib, model, pcm }, this process answers { id, text } or { id, error }. One request at a time
// is enough: main runs a single transcription at once. The loaded model is kept between requests (until main stops us).
// Nothing is logged: no stdout, no stderr, never the recognised text.
import { VOICE_SAMPLE_RATE } from '@agentlounge/shared';
import { loadVosk, type VoskModel } from './vosk.js';

interface Request {
  id: number;
  lib: string;
  model: string;
  pcm: Uint8Array;
}

let loaded: { path: string; model: VoskModel } | undefined;

function run(req: Request): string {
  const vosk = loadVosk(req.lib);
  if (!loaded || loaded.path !== req.model) {
    if (loaded) vosk.freeModel(loaded.model);
    loaded = undefined;
    loaded = { path: req.model, model: vosk.loadModel(req.model) };
  }
  return vosk.recognize(loaded.model, req.pcm, VOICE_SAMPLE_RATE).trim();
}

const port = process.parentPort;
port.on('message', (e) => {
  const req = e.data as Request;
  try {
    port.postMessage({ id: req.id, text: run(req) });
  } catch (err) {
    // Only the error kind goes back: a message from the library could contain a path.
    port.postMessage({ id: req.id, error: err instanceof Error ? err.name : 'error' });
  } finally {
    req.pcm.fill(0);
  }
});
