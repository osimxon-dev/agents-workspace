// Records the microphone into memory: 16 kHz mono 16-bit PCM, only while the button is held. Nothing is written anywhere;
// the microphone and the audio context are released the moment recording stops, so the system indicator goes off.
import type { CaptureHandle, CaptureResult, StartCapture } from './voiceTypes';
import { VOICE_MAX_BYTES, VOICE_SAMPLE_RATE } from './voiceLimits';

const WORKLET = 'pcm-worklet.js';

export const startMicCapture: StartCapture = async (onLevel) => {
  const stream = await navigator.mediaDevices.getUserMedia({
    // Raw voice with only gain control: the models were measured on plain recordings, and the spike microphone was quiet.
    audio: { channelCount: 1, echoCancellation: false, noiseSuppression: false, autoGainControl: true },
  });
  const release = (ctx?: AudioContext): void => {
    for (const t of stream.getTracks()) t.stop();
    void ctx?.close().catch(() => undefined);
  };
  let ctx: AudioContext | undefined;
  let node: AudioWorkletNode;
  const chunks: Uint8Array[] = [];
  let bytes = 0;
  let peak = 0;
  let flushed: (() => void) | undefined;
  try {
    ctx = new AudioContext({ sampleRate: VOICE_SAMPLE_RATE });
    if (ctx.sampleRate !== VOICE_SAMPLE_RATE) throw new Error('the audio context does not run at 16 kHz');
    // Loaded from our own file (CSP: script-src 'self'). A failed load is not a microphone problem: plain Error.
    await ctx.audioWorklet.addModule(new URL(WORKLET, document.baseURI).href).catch(() => {
      throw new Error('the audio worklet could not be loaded');
    });
    const source = ctx.createMediaStreamSource(stream);
    node = new AudioWorkletNode(ctx, 'pcm-capture', { numberOfInputs: 1, numberOfOutputs: 0 });
    node.port.onmessage = (e: MessageEvent<{ pcm?: ArrayBuffer; level?: number; done?: boolean }>) => {
      if (e.data.done) {
        flushed?.();
        return;
      }
      if (e.data.pcm && bytes < VOICE_MAX_BYTES) {
        const part = new Uint8Array(e.data.pcm);
        chunks.push(part);
        bytes += part.byteLength;
      }
      const level = e.data.level ?? 0;
      if (level > peak) peak = level;
      onLevel(level);
    };
    source.connect(node);
    await ctx.resume();
  } catch (e) {
    release(ctx);
    throw e instanceof Error ? e : new Error('capture failed');
  }
  const live = ctx;
  let closed = false;
  const close = (): void => {
    if (closed) return;
    closed = true;
    node.port.onmessage = null;
    node.disconnect();
    release(live);
  };
  const handle: CaptureHandle = {
    async stop(): Promise<CaptureResult> {
      if (!closed) {
        // The worklet holds up to 100 ms that has not been sent yet: ask for it, but never wait long.
        const flush = new Promise<void>((resolve) => {
          flushed = resolve;
          setTimeout(resolve, 300);
        });
        node.port.postMessage('flush');
        await flush;
      }
      close();
      const pcm = new Uint8Array(Math.min(bytes, VOICE_MAX_BYTES));
      let at = 0;
      for (const c of chunks) {
        if (at >= pcm.length) break;
        const take = Math.min(c.byteLength, pcm.length - at);
        pcm.set(c.subarray(0, take), at);
        at += take;
        c.fill(0);
      }
      chunks.length = 0;
      return { pcm, ms: Math.round(pcm.byteLength / 32), peak };
    },
    cancel(): void {
      close();
      for (const c of chunks) c.fill(0);
      chunks.length = 0;
    },
  };
  return handle;
};
