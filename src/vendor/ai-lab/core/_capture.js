/* global AudioWorkletProcessor, registerProcessor, sampleRate */
class CaptureProcessor extends AudioWorkletProcessor {
  constructor() {
    super();
    this.frame = new Float32Array(Math.round(sampleRate / 10));
    this.offset = 0;
    this.port.onmessage = () => {
      if (this.offset)
        this.port.postMessage(this.frame.slice(0, this.offset));
      this.port.postMessage(null);
    };
  }

  process(inputs) {
    const samples = inputs[0]?.[0];
    if (samples) {
      for (const sample of samples) {
        this.frame[this.offset++] = sample;
        if (this.offset === this.frame.length) {
          this.port.postMessage(this.frame);
          this.offset = 0;
        }
      }
    }
    return true;
  }
}

registerProcessor('lab-capture', CaptureProcessor);
