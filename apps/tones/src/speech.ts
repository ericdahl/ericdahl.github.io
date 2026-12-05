// The device's own Mandarin voice (Web Speech API), when it has one.

let cached: SpeechSynthesisVoice | null | undefined;

function pick(): SpeechSynthesisVoice | null {
  const voices = speechSynthesis.getVoices();
  const zh = (v: SpeechSynthesisVoice) => v.lang.replace('_', '-').toLowerCase();
  return (
    voices.find((v) => zh(v) === 'zh-cn' && v.localService) ??
    voices.find((v) => zh(v) === 'zh-cn') ??
    voices.find((v) => zh(v).startsWith('cmn')) ??
    voices.find((v) => /^zh-(hans|sg)/.test(zh(v))) ??
    voices.find((v) => zh(v) === 'zh-tw') ??
    null
  );
}

export function speechAvailable(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
}

/** The Mandarin voice, or null. Voices load late on some browsers, so `onChange` fires when they arrive. */
export function mandarinVoice(onChange?: () => void): SpeechSynthesisVoice | null {
  if (!speechAvailable()) return null;
  if (cached === undefined) {
    cached = pick();
    speechSynthesis.addEventListener?.('voiceschanged', () => {
      cached = pick();
      onChange?.();
    });
  }
  return cached;
}

export function speak(text: string, rate = 0.8): void {
  const voice = mandarinVoice();
  if (!voice) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.voice = voice;
  u.lang = voice.lang;
  u.rate = rate;
  speechSynthesis.speak(u);
}
