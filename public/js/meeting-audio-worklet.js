class MeetingAudioCapture extends AudioWorkletProcessor {
  constructor() {
    super();
    this.packet = new Int16Array(640);
    this.offset = 0;
    this.phase = 0;
  }

  process(inputs) {
    const input = inputs[0]?.[0];
    if (!input) return true;
    for (const sample of input) {
      this.phase += 16000;
      if (this.phase < sampleRate) continue;
      this.phase -= sampleRate;
      this.packet[this.offset++] = Math.max(-1, Math.min(1, sample)) * 32767;
      if (this.offset === this.packet.length) {
        this.port.postMessage(this.packet);
        this.offset = 0;
      }
    }
    return true;
  }
}

registerProcessor('meeting-audio-capture', MeetingAudioCapture);
