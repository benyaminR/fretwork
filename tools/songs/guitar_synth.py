"""Step 2 of a backing track: a physically modelled acoustic guitar (extended Karplus-Strong), mixed over the band,
to <out_dir>/<id>.m4a; adds the track's length to <work_dir>/<id>.song.json.

usage: uv run --no-project --with numpy --with scipy python -I guitar_synth.py <work_dir> <id> <out_dir>
Reads <id>.guitar.json (strums from render.py) and <id>.wav (bass, drums, strings); needs ffmpeg on the PATH.
Each string is one continuous waveguide for the whole song: a new strike adds energy to what is
already ringing, a fret change re-tunes it, so nothing is ever cut off.
"""
import json, sys, os, subprocess
import numpy as np
from scipy.io import wavfile
from scipy.signal import butter, lfilter, fftconvolve

SR = 44100
rng = np.random.default_rng(3)

def pluck(n_period, vel, brightness, pick_pos):
    """Excitation: a burst of noise one period long, softened by brightness, combed by pick position."""
    L = int(n_period)
    x = rng.uniform(-1, 1, L)
    a = 1 - brightness  # one-pole lowpass: darker for soft strums
    x = lfilter([1 - a], [1, -a], x)
    d = max(1, int(pick_pos * L))
    x = x - np.concatenate([np.zeros(d), x[:-d]])  # pick-position comb
    x *= np.hanning(L) ** 0.3
    return x * (vel / 127) ** 1.6

def string_track(events, total):
    """One string through the song. events: (t, stop, note, vel), sorted."""
    y = np.zeros(total + 4)
    x = np.zeros(total + 4)
    # schedule: strikes add excitation; segments carry the tuning and loss in force
    segs = []
    for i, (t, stop, note, vel) in enumerate(events):
        s = int(t * SR)
        f = 440 * 2 ** ((note - 69) / 12)
        P = SR / f
        e = pluck(P, vel, 0.35 + 0.5 * vel / 127, rng.uniform(0.1, 0.2))
        x[s:s + len(e)] += e[: max(0, min(len(e), total - s))]
        end = int(stop * SR)
        nxt0 = int(events[i + 1][0] * SR) if i + 1 < len(events) else total
        if end >= nxt0 - int(0.03 * SR):
            end = total + 10  # rings straight into the next strike
        nxt = int(events[i + 1][0] * SR) if i + 1 < len(events) else total
        segs.append((s, min(nxt, total), P, f, end))
    for s, nxt, P, f, damp_at in segs:
        D = P - 0.5
        N = int(D)
        fr = D - N
        t60 = np.interp(f, [80, 400], [5.0, 2.2])
        g = 10 ** (-3 / (t60 * f))
        c = g * np.array([0.5 * (1 - fr), 0.5, 0.5 * fr])
        gd = 10 ** (-3 / (0.08 * f))  # muted string: dies in ~80 ms
        cd = gd * np.array([0.5 * (1 - fr), 0.5, 0.5 * fr])
        n = s
        while n < nxt:
            cc = c if n < damp_at else cd
            L = min(N, nxt - n, (damp_at - n) if n < damp_at else N)
            L = max(1, L)
            a = n - N
            if a - 2 >= 0:
                y[n:n + L] = x[n:n + L] + cc[0] * y[a:a + L] + cc[1] * y[a - 1:a - 1 + L] + cc[2] * y[a - 2:a - 2 + L]
            else:
                y[n:n + L] = x[n:n + L]
            n += L
    return y[:total]

def body(sig):
    """A wooden body: a few resonances + air, then a gentle high cut."""
    out = sig * 0.6
    for fc, q, gain in ((105, 4, 0.9), (210, 3, 0.6), (420, 2, 0.35), (2800, 1.5, 0.15)):
        b, a = butter(2, [fc / (1 + 0.5 / q) / (SR / 2), fc * (1 + 0.5 / q) / (SR / 2)], btype="band")
        out += gain * lfilter(b, a, sig)
    b, a = butter(2, 7000 / (SR / 2))
    return lfilter(b, a, out)

def room(n_sec=1.6):
    t = np.arange(int(n_sec * SR)) / SR
    ir = rng.standard_normal(len(t)) * np.exp(-t * 4.5)
    b, a = butter(1, 5000 / (SR / 2))
    return lfilter(b, a, ir) * 0.04

def main(work_dir, slug, out_dir):
    ev = json.load(open(os.path.join(work_dir, slug + ".guitar.json")))
    sr, band = wavfile.read(os.path.join(work_dir, slug + ".wav"))
    band = band.astype(np.float32) / 32768 if band.dtype == np.int16 else band.astype(np.float32)
    total = len(band)
    L = np.zeros(total)
    R = np.zeros(total)
    final_i = 0
    for ch, pan in ((0, 0.25), (3, 0.75)):
        strings = {}
        for e in ev:
            if e["ch"] != ch:
                continue
            k = e["string"] if not e.get("final") else 100 + final_i
            if e.get("final"):
                final_i += 1
            strings.setdefault(k, []).append((e["t"], e["stop"], e["note"], e["vel"]))
        gtr = np.zeros(total)
        for k, evs in strings.items():
            evs.sort()
            gtr += string_track(evs, total)
        gtr = body(gtr)
        L += gtr * np.cos(pan * np.pi / 2)
        R += gtr * np.sin(pan * np.pi / 2)
    peak = max(np.abs(L).max(), np.abs(R).max())
    L, R = L / peak, R / peak
    ir = room()
    L = L + fftconvolve(L, ir)[:total]
    R = R + fftconvolve(R, ir * rng.uniform(0.9, 1.1))[:total]
    gl = 0.55
    mix = np.stack([L * gl + band[:, 0] * 0.9, R * gl + band[:, 1] * 0.9], axis=1)
    mix /= np.abs(mix).max() * 1.05
    wav = os.path.join(work_dir, slug + ".mix.wav")
    wavfile.write(wav, SR, (mix * 32767).astype(np.int16))
    os.makedirs(out_dir, exist_ok=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", wav, "-af", "loudnorm=I=-16:TP=-1.5", "-ar", "44100",
                    "-c:a", "aac", "-b:a", "192k", os.path.join(out_dir, slug + ".m4a")], check=True)
    os.remove(wav)
    entry_path = os.path.join(work_dir, slug + ".song.json")
    entry = json.load(open(entry_path))
    entry["lengthSeconds"] = round(total / SR, 2)
    json.dump(entry, open(entry_path, "w"), indent=2)
    print("ok", total / SR)

if __name__ == "__main__":
    main(*sys.argv[1:4])
