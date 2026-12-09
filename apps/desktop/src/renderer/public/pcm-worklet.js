/* global AudioWorkletProcessor, registerProcessor */
// AudioWorklet that turns microphone audio (the context runs at 16 kHz) into 16-bit PCM blocks of 100 ms and reports the
// loudness (RMS) of each block. It is a separate file on purpose: the page CSP allows scripts from 'self' only, so the
// worklet cannot come from a blob: or data: URL. Plain JavaScript, no imports.
const BLOCK = 1600; // 100 ms at 16 kHz

class PcmCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.buf = new Int16Array(BLOCK);
    this.n = 0;
    this.sum = 0;
    this.port.onmessage = (e) => {
      if (e.data === 'flush') {
        this.emit();
        this.port.postMessage({ done: true });
      }
    };
  }

  emit() {
    if (this.n === 0) return;
    const pcm = this.buf.slice(0, this.n).buffer;
    const level = Math.sqrt(this.sum / this.n);
    this.n = 0;
    this.sum = 0;
    this.port.postMessage({ pcm, level }, [pcm]);
  }

  process(inputs) {
    const channel = inputs[0] && inputs[0][0];
    if (!channel) return true;
    for (let i = 0; i < channel.length; i++) {
      const s = Math.max(-1, Math.min(1, channel[i]));
      this.sum += s * s;
      this.buf[this.n++] = s < 0 ? s * 0x8000 : s * 0x7fff;
      if (this.n === BLOCK) this.emit();
    }
    return true;
  }
}

registerProcessor('pcm-capture', PcmCapture);
