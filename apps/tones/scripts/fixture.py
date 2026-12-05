"""Writes e2e/fixtures/tone4.wav: a synthetic voice saying a falling (fourth) tone, for
Chromium's fake microphone. Silence, a 0.45 s glide from 240 Hz to 125 Hz, silence; it loops.

Run: python3 scripts/fixture.py   (needs numpy)
"""
import wave
from pathlib import Path

import numpy as np

RATE = 24000
rng = np.random.default_rng(1)


def glide(f_start: float, f_end: float, dur: float) -> np.ndarray:
    n = int(dur * RATE)
    t = np.arange(n) / RATE
    # eased fall, like Chao 51
    e = (1 - np.cos(np.pi * t / dur)) / 2
    f0 = f_start * (f_end / f_start) ** e
    phase = 2 * np.pi * np.cumsum(f0) / RATE
    out = np.zeros(n)
    for h in range(1, 40):
        fh = h * f0
        # source tilt plus a vowel-like bump around 700 Hz and 1200 Hz ("ah")
        gain = (1 / h) * (1 + 1.5 * np.exp(-(((fh - 700) / 250) ** 2)) + 0.8 * np.exp(-(((fh - 1200) / 300) ** 2)))
        gain = np.where(fh < 4000, gain, 0)
        out += gain * np.sin(h * phase)
    # slight jitter in loudness, attack and release
    env = np.minimum(1, np.minimum(t / 0.03, (dur - t) / 0.06)).clip(0)
    out *= env * (1 + 0.03 * np.sin(2 * np.pi * 5.5 * t))
    return out / np.abs(out).max() * 0.5


def silence(dur: float) -> np.ndarray:
    return rng.normal(0, 0.0008, int(dur * RATE))


signal = np.concatenate([silence(0.5), glide(240, 125, 0.45), silence(0.55)])
pcm = (signal.clip(-1, 1) * 32767).astype("<i2")
out = Path(__file__).resolve().parent.parent / "e2e" / "fixtures" / "tone4.wav"
out.parent.mkdir(parents=True, exist_ok=True)
with wave.open(str(out), "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(RATE)
    w.writeframes(pcm.tobytes())
print(out, len(pcm) / RATE, "s")
