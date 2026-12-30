#!/usr/bin/env python3
"""Step 1 of a backing track: a song's chord chart -> the band (MIDI bass, drums and strings through FluidSynth)
as <id>.wav, the guitar's strums as <id>.guitar.json for guitar_synth.py, and the song entry as <id>.song.json.

usage: python3 -I render.py charts/<id>.json <work_dir> <soundfont.sf2>
Stdlib only; needs fluidsynth on the PATH. See README.md.
"""
import json, random, struct, subprocess, sys, os

PPQ = 480
S16 = PPQ // 4  # one 16th

# Shapes are what you finger (capo applied after). Notes low->high, MIDI numbers.
SHAPES = {
    "Em7":     [40, 47, 52, 55, 62, 67],
    "Em":      [40, 47, 52, 55, 59, 64],
    "G":       [43, 47, 50, 55, 62, 67],
    "Dsus4":   [50, 57, 62, 67],
    "D":       [50, 57, 62, 66],
    "A7sus4":  [45, 52, 55, 62, 67],
    "Cadd9":   [48, 52, 55, 62, 67],
    "C":       [48, 52, 55, 60, 64],
    "Am":      [45, 52, 57, 60, 64],
    "F":       [41, 48, 53, 57, 60, 65],
    "A":       [45, 52, 57, 61, 64],
    "E":       [40, 47, 52, 56, 59, 64],
    "F#m":     [42, 49, 54, 57, 61, 66],
    "Dm":      [50, 57, 62, 65],
}
ROOT_PC = {"Em7": 4, "Em": 4, "G": 7, "Dsus4": 2, "D": 2, "A7sus4": 9, "Cadd9": 0, "C": 0, "Am": 9, "F": 5, "A": 9, "E": 4, "F#m": 6, "Dm": 2}

def bass_note(chord, capo):
    pc = (ROOT_PC[chord] + capo) % 12
    n = 36 + pc  # C2..B2
    return n - 12 if n > 41 else n  # keep it around E1..F2

# 16th-note strum: (slot, down?, velocity)
STRUM = [(0, 1, 100), (2, 1, 72), (4, 1, 88), (6, 1, 66), (7, 0, 60), (9, 0, 58),
         (10, 1, 86), (11, 0, 56), (12, 1, 82), (14, 1, 64), (15, 0, 70)]

def parse_grid(grid):
    """'| Em7 | G | C D |' -> list of bars, each a list of (beat, chord). '-' = no chord."""
    bars = []
    for cell in [c.strip() for c in grid.split("|") if c.strip()]:
        parts = cell.split()
        if len(parts) == 1:
            bars.append([(0, parts[0])])
        else:
            bars.append([(0, parts[0]), (2, parts[1])])
    return bars

def chord_at(bars, bar, slot):
    cur = None
    for beat, ch in bars[bar]:
        if slot >= beat * 4:
            cur = ch
    return cur

def main(chart_path, work_dir, sf2):
    song = json.load(open(chart_path))
    rnd = random.Random(7)
    capo = song.get("capo", 0)
    bars = []
    sections = []  # (first bar, name, energy)
    for sec in song["sections"]:
        sections.append((len(bars), sec["name"], sec.get("energy", 2)))
        bars += parse_grid(sec["chords"]) * sec.get("repeat", 1)
    gtr_out = []
    lead_bars = 1  # one empty bar of silence before beat 1: the first-beat offset
    ev = []  # (tick, order, bytes)

    def note(t, ch, n, vel, dur):
        t = max(0, int(t))
        ev.append((t, 1, bytes([0x90 | ch, n, max(1, min(127, int(vel)))])))
        ev.append((t + int(dur), 0, bytes([0x80 | ch, n, 0])))

    def swing(slot):
        return int(S16 * 0.18) if slot % 2 else 0

    def energy_of(bar):
        e = 2
        for first, _, en in sections:
            if bar >= first:
                e = en
        return e

    # programs: 0 guitar (steel 25), 1 bass (finger 33), 2 strings (48), 9 drums
    for ch, prog in ((0, 25), (1, 33), (2, 48), (3, 25)):
        ev.append((0, 0, bytes([0xC0 | ch, prog])))
    ev.append((0, 0, bytes([0xB0 | 0, 91, 50])))   # reverb
    ev.append((0, 0, bytes([0xB0 | 2, 7, 70])))
    ev.append((0, 0, bytes([0xB0 | 1, 7, 105])))
    ev.append((0, 0, bytes([0xB0 | 0, 7, 120])))
    ev.append((0, 0, bytes([0xB0 | 3, 7, 110])))
    ev.append((0, 0, bytes([0xB0 | 0, 10, 34])))
    ev.append((0, 0, bytes([0xB0 | 3, 10, 94])))
    ev.append((0, 0, bytes([0xB0 | 3, 91, 60])))

    total = len(bars)
    gtr = []  # (channel, string, tick, note, vel): each string rings until it is struck again
    for b in range(total):
        bt = (b + lead_bars) * 4 * PPQ
        e = energy_of(b)
        # guitar strums; the last 16th up-strum anticipates the next bar's chord
        for slot, down, vel in STRUM:
            ch = chord_at(bars, b, slot)
            if slot == 15 and b + 1 < total:
                ch = chord_at(bars, b + 1, 0) or ch
            if not ch or ch == "-":
                continue
            notes = [n + capo for n in SHAPES[ch]]
            if not down:
                notes = list(reversed(notes))[:4]  # up-strums hit the top strings
            shape = [n + capo for n in SHAPES[ch]]
            strings = list(range(len(shape), 0, -1))  # top note = string 1
            pairs = list(zip(strings, shape))
            if not down:
                pairs = list(reversed(pairs))[:4]
            for gch, pan_jit in ((0, 0), (3, 1)):
                t0 = bt + slot * S16 + swing(slot) + rnd.randint(-10, 10)
                spread = 14 if down else 9
                for i, (st, n) in enumerate(pairs):
                    v = vel * (0.8 if e == 1 else 1) * (0.92 if gch == 3 else 1) + rnd.randint(-5, 5)
                    gtr.append((gch, st, int(t0 + i * spread), n, v, ch))
        ch0 = chord_at(bars, b, 0)
        if e >= 2 and ch0 and ch0 != "-":
            # bass: root on 1, push on the 'and' of 2, root on 3, anticipation on the 'a' of 4
            for slot, dur, vel in ((0, 5, 96), (6, 2, 80), (8, 4, 90), (12, 2, 78)):
                c = chord_at(bars, b, slot)
                note(bt + slot * S16 + swing(slot), 1, bass_note(c, capo), vel, S16 * dur * 0.9)
            nxt = chord_at(bars, b + 1, 0) if b + 1 < total else ch0
            if nxt and nxt != "-":
                note(bt + 15 * S16 + swing(15), 1, bass_note(nxt, capo), 84, S16 * 0.9)
        if e >= 3 and ch0 and ch0 != "-":
            for beat, c in bars[b]:
                span = (4 if len(bars[b]) == 1 else 2) * PPQ
                for n in [x + capo for x in SHAPES[c]][-3:]:
                    note(bt + beat * PPQ, 2, n - 12, 52, span - 20)
        # drums
        if e >= 2:
            fill = any(first == b + 1 for first, _, _ in sections[1:])
            for s in range(16):
                t = bt + s * S16 + swing(s)
                if fill and s >= 12:
                    note(t, 9, 38, 70 + s * 3, S16)
                    continue
                if s % 2 == 0 or e >= 3:
                    note(t + rnd.randint(-5, 5), 9, 42, (70 if s % 4 == 0 else 54 if s % 2 == 0 else 30) + rnd.randint(-4, 4), S16)
                if s in (0, 7, 8, 10):
                    note(t, 9, 36, 100 if s in (0, 8) else 80, S16)
                if s in (4, 12):
                    note(t, 9, 38, 96 if e >= 3 else 84, S16)
            if any(first == b for first, _, _ in sections) and b > 0:
                note(bt, 9, 49, 92, PPQ * 2)
    end = (total + lead_bars) * 4 * PPQ
    import bisect
    changes = {}
    for gch in (0, 3):
        seq = sorted((g[2], g[5]) for g in gtr if g[0] == gch)
        changes[gch] = [t for (t, c), (_, pc) in zip(seq[1:], seq) if c != pc]
    gtr.sort(key=lambda g: (g[0], g[1], g[2]))
    for i, (gch, st, t, n, v, _c) in enumerate(gtr):
        nxt = gtr[i + 1] if i + 1 < len(gtr) else None
        stop = nxt[2] - 2 if nxt and nxt[0] == gch and nxt[1] == st else end
        k = bisect.bisect_right(changes[gch], t + 40)
        if k < len(changes[gch]):
            stop = min(stop, changes[gch][k] + 30)  # strings left out of the new chord are muted
        stop = min(stop, t + PPQ * 4)
        spb = 60 / song["bpm"] / PPQ
        gtr_out.append({"ch": gch, "string": st, "t": t * spb, "stop": stop * spb, "note": n, "vel": v})
    # final chord ring
    last = chord_at(bars, total - 1, 0)
    for i, n in enumerate([x + capo for x in SHAPES[last]]):
        gtr_out.append({"ch": 0, "string": 9, "t": (end + i * 12) * 60 / song["bpm"] / PPQ, "stop": (end + PPQ * 6) * 60 / song["bpm"] / PPQ, "note": n, "vel": 90, "final": True})
    note(end, 1, bass_note(last, capo), 90, PPQ * 4)
    note(end, 9, 49, 100, PPQ * 4)

    ev.sort(key=lambda x: (x[0], x[1]))
    tempo = int(60_000_000 / song["bpm"])
    track = bytearray(b"\x00\xFF\x51\x03" + tempo.to_bytes(3, "big"))
    last_t = 0
    for t, _, data in ev:
        d = t - last_t
        last_t = t
        vlq = [d & 0x7F]
        d >>= 7
        while d:
            vlq.insert(0, (d & 0x7F) | 0x80)
            d >>= 7
        track += bytes(vlq) + data
    track += b"\x00\xFF\x2F\x00"
    os.makedirs(work_dir, exist_ok=True)
    slug = os.path.splitext(os.path.basename(chart_path))[0]
    mid = os.path.join(work_dir, slug + ".mid")
    with open(mid, "wb") as f:
        f.write(b"MThd" + struct.pack(">IHHH", 6, 0, 1, PPQ) + b"MTrk" + struct.pack(">I", len(track)) + track)
    wav = os.path.join(work_dir, slug + ".wav")
    subprocess.run(["fluidsynth", "-ni", "-g", "1.0", "-r", "44100", "-F", wav, sf2, mid], check=True, capture_output=True)
    json.dump(gtr_out, open(os.path.join(work_dir, slug + ".guitar.json"), "w"))
    # the song entry the app ships: first beat = the empty lead bar; guitar_synth.py adds the track's length
    entry = {"id": slug, "title": song["title"], "artist": song.get("artist"), "bpm": song["bpm"], "capo": capo,
             "firstBeatSeconds": round(lead_bars * 4 * 60 / song["bpm"], 3),
             "bars": [[c for _, c in bar] for bar in bars]}
    json.dump(entry, open(os.path.join(work_dir, slug + ".song.json"), "w"), indent=2)
    print(wav, f"{total} bars")

if __name__ == "__main__":
    main(*sys.argv[1:4])
