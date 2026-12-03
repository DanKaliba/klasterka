"""Rozbor hudby pro klipy: z každé skladby v sounds/hudba/ vyrobí klipy/<jméno>.json
{dur, bpm, pulse, beats: [s], env: [0–1 po 1/30 s], low: [0–1 po 1/30 s]}.

Tanec v js/klip.js se řídí dobami (beats) a hlasitostí (env: zvolna, low: údery basů). Skladby bez
výrazného pulzu (pulse = false, třeba tichá „vrchol-kytka“) tančí jen podle hlasitosti.
Dobu hledá Ellisův dynamický program nad nástupy tónů (jedno tempo, drobné odchylky dovolené).
Tempo může vyjít poloviční nebo dvojnásobné, tanec tomu přizpůsobí js/klip.js (pole speed).

Spuštění z kořene projektu:  python tools/klip_analyza.py [jméno ...]
"""
import glob
import json
import os
import subprocess
import sys

import imageio_ffmpeg
import numpy as np

SR = 22050
HOP, N = 512, 2048
OUT_FPS = 30
CLARITY_MIN = 0.15  # pod tím skladba nemá pulz


def load(path):
    raw = subprocess.run([imageio_ffmpeg.get_ffmpeg_exe(), '-v', 'quiet', '-i', path, '-ac', '1', '-ar', str(SR),
                          '-f', 'f32le', '-'], capture_output=True).stdout
    return np.frombuffer(raw, np.float32)


def smooth(a, n):
    k = np.hanning(n * 2 + 1)
    return np.convolve(a, k / k.sum(), 'same')


def norm01(a):
    lo, hi = np.percentile(a, 5), np.percentile(a, 95)
    return np.clip((a - lo) / max(hi - lo, 1e-9), 0, 1)


def resample(a, fps_in, n_out, fps_out):
    t = np.arange(n_out) / fps_out
    return np.interp(t, np.arange(len(a)) / fps_in, a)


def analyse(path):
    x = load(path)
    dur = len(x) / SR
    win = np.hanning(N).astype(np.float32)
    frames = np.lib.stride_tricks.sliding_window_view(x, N)[::HOP] * win
    S = np.abs(np.fft.rfft(frames, axis=1)).astype(np.float32)
    freqs = np.fft.rfftfreq(N, 1 / SR)
    fps = SR / HOP
    # nástupy tónů
    flux = np.maximum(0, np.diff(np.log1p(S * 10), axis=0)).sum(1)
    flux = np.maximum(flux - np.convolve(flux, np.ones(16) / 16, 'same'), 0)
    F = np.fft.rfft(flux, 2 * len(flux))
    ac = np.fft.irfft(F * np.conj(F))[:len(flux)]
    lags = np.arange(len(ac))
    bpm = 60 * fps / np.maximum(lags, 1)
    m = (bpm > 60) & (bpm < 180)
    w = ac * np.exp(-0.5 * (np.log2(bpm / 110) / 0.9) ** 2)
    best = lags[m][np.argmax(w[m])]
    tempo = 60 * fps / best
    clarity = ac[best] / ac[0]
    # doby: nejlepší řetěz nástupů po zhruba stejných rozestupech
    period = best
    f = flux / (flux.std() + 1e-9)
    score = f.copy()
    prev = -np.ones(len(f), int)
    span = np.arange(int(round(period / 2)), int(round(period * 2)) + 1)
    pen = 100 * np.log(span / period) ** 2
    for i in range(len(f)):
        j = i - span
        ok = j >= 0
        if ok.any():
            cand = score[j[ok]] - pen[ok]
            k = int(np.argmax(cand))
            score[i] = f[i] + cand[k]
            prev[i] = j[ok][k]
    i = len(f) - 1 - int(np.argmax(score[::-1][:int(period)]))
    idx = []
    while i >= 0:
        idx.append(i)
        i = prev[i]
    idx = np.array(idx[::-1])
    beats = (idx + 1) * HOP / SR + N / 2 / SR
    # hlasitost a basy po 1/30 s
    n_out = int(dur * OUT_FPS)
    rms = np.sqrt((x[:len(x) // HOP * HOP].reshape(-1, HOP) ** 2).mean(1))
    low = S[:, (freqs > 40) & (freqs < 180)].sum(1)
    env = norm01(smooth(resample(rms, fps, n_out, OUT_FPS), OUT_FPS))
    lowr = resample(low, fps, n_out, OUT_FPS)
    low01 = norm01(smooth(lowr, 2))
    return {
        'dur': round(dur, 2), 'bpm': round(float(tempo), 1), 'pulse': bool(clarity > CLARITY_MIN),
        'beats': [round(float(b), 3) for b in beats],
        'env': [round(float(v), 2) for v in env], 'low': [round(float(v), 2) for v in low01],
    }


if __name__ == '__main__':
    os.makedirs('klipy', exist_ok=True)
    names = sys.argv[1:] or [os.path.splitext(os.path.basename(p))[0] for p in sorted(glob.glob('sounds/hudba/*.mp3'))]
    for name in names:
        d = analyse(f'sounds/hudba/{name}.mp3')
        with open(f'klipy/{name}.json', 'w') as fh:
            json.dump(d, fh, separators=(',', ':'))
        gaps = np.diff(d['beats'])
        print(f"{name:20s} {d['dur']:6.1f}s  {d['bpm']:5.1f} bpm  pulz {d['pulse']}  dob {len(d['beats'])}  "
              f"rozestup {gaps.mean():.3f}±{gaps.std():.3f} s", flush=True)
