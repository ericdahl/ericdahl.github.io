import { bar } from './synth.js';
onmessage = e => { const { k, name, i, r } = e.data, b = bar(name, i, r); postMessage({ k, b }, [b.buffer]); };
