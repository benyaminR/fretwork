# Songs

The backing tracks of the three play-along songs, made outside the app: each chart in `charts/` becomes
`apps/mobile/assets/songs/<id>.m4a`, which the app bundles, and `entries/<id>.song.json`, the song entry that
`packages/shared/src/music.ts` copies (BPM, capo, first beat, bar grid and length). A test checks that the two agree.

## What it makes

- `render.py`: the chart's sections → MIDI bass, drums and strings through FluidSynth (the band), and the guitar's
  strums as events. Every track starts with **one empty bar**, so beat 1 of the first full bar is at one bar's length
  (`firstBeatSeconds`, 4 × 60 / BPM), and every later bar starts a whole number of bars from the track's start.
- `guitar_synth.py`: a physically modelled acoustic guitar (extended Karplus-Strong, one waveguide per string) played
  from those events, mixed over the band, loudness-normalised and written as AAC at 192 kb/s; it adds the track's
  length to the entry.
- `render.sh`: both steps for every chart.

## How to run it

You need `fluidsynth` and `ffmpeg` on the PATH (`brew install fluid-synth ffmpeg`), `uv` (it fetches numpy and
scipy for the guitar), and a General MIDI soundfont: the tracks were made with GeneralUser GS
(`GeneralUser-GS.sf2`, from https://schristiancollins.com/generaluser.php), which is not committed.

```sh
tools/songs/render.sh path/to/GeneralUser-GS.sf2
```

It takes about a minute a song. Then copy what changed in `entries/*.song.json` into the songs of
`packages/shared/src/music.ts` and run `npm run gate`.

## A chart

```json
{ "title": "Wonderwall", "artist": "Oasis", "bpm": 87, "capo": 2,
  "sections": [{ "name": "Intro", "energy": 1, "repeat": 2, "chords": "| Em7 | G | Dsus4 | A7sus4 |" }] }
```

A bar holds one chord, or two (beats 1–2 and 3–4), from the app's chord shapes. `energy` 1 is the guitar alone,
2 adds bass and drums, 3 adds strings and fuller drums. The shapes are written as fingered; `capo` raises them.
