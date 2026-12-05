// AudioWorklet processor: runs the YIN tracker on the audio thread and posts pitch frames
// (about 100 a second) to the page. Bundled on its own by Vite (imported with ?worker&url).
import { PitchTracker } from './yin';

// The AudioWorkletGlobalScope isn't in TypeScript's DOM library.
declare const sampleRate: number;
declare function registerProcessor(name: string, ctor: unknown): void;
declare class AudioWorkletProcessor {
  readonly port: MessagePort;
}

class PitchProcessor extends AudioWorkletProcessor {
  private readonly tracker = new PitchTracker(sampleRate);
  private running = false;

  constructor() {
    super();
    this.port.onmessage = (e: MessageEvent<{ run: boolean }>) => {
      this.running = e.data.run;
      this.tracker.reset();
    };
  }

  process(inputs: Float32Array[][]): boolean {
    const ch = inputs[0]?.[0];
    if (ch && this.running) {
      const frames = this.tracker.push(ch);
      if (frames.length) this.port.postMessage(frames);
    }
    return true;
  }
}

registerProcessor('pitch-tracker', PitchProcessor);
