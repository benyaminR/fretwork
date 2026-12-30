# Fretwork

**A guitar practice app for iPhone that listens while you play.**

Set up your own exercises, chain them into a routine, and practise with a metronome. Fretwork counts your chord changes, checks your scale notes, and keeps a history of your results.

<p align="center">
  <a href="docs/media/fretwork-showcase.mp4"><img src="docs/media/fretwork-showcase.gif" width="300" alt="Fretwork: chord changes, scales, play-along, programs and the tuner"></a>
  <br>
  <a href="docs/media/fretwork-showcase.mp4">Watch the full video, with sound</a> (48 seconds)
</p>

The whole app was built by AI from one paragraph, with [project-flow](https://github.com/benyaminR/project-flow). [How that worked](#how-it-was-built) is below.

## What it does

- **Chord changes.** Pick two chords and a target. The app counts your changes through the microphone, or you type the count yourself.
- **Scales.** See the scale on the fretboard. Each note you play lights up green if it's in the scale and red if it isn't.
- **Play-along.** Three songs with backing tracks and moving chords, from 50 to 100 % speed at the same pitch.
- **Custom exercises.** Your own drill, with a timer, a tempo and a target in your own unit.
- **Programs.** Put exercises in order and run them one after another, with a summary at the end.
- **Metronome.** Built into every exercise, with a one-bar count-in.
- **Tuner.** Finds the string by itself and shows how far off it is.
- **History.** Every finished, skipped and stopped exercise, day by day.

A new account starts with 16 ready-made exercises that you can change or delete.

## Why it exists

I wanted to practise guitar in my own time, with my own exercises, in one app: the timer, the metronome, the tuner and the results together.

It was also a real test for project-flow. A guitar app has parts that are easy to get wrong: steady timing, listening to a microphone while sound is playing, and telling one chord from another. If project-flow could take that from an idea to a merged pull request, it could handle more than a demo.

## How it was built

It started with this, typed into [project-flow](https://github.com/benyaminR/project-flow) (shortened, spelling fixed):

> I want a personal guitar app to exercise my guitar skills. I want to create new programs with custom and premade exercises I want to perform in my own time. […] Each exercise should have a built-in metronome as well. The app should have a simple tuner as well with auto detection. Follow YAGNI and KISS.

project-flow is a Mac app that runs Claude through fixed steps and stops where a person has to decide. Here is what it did:

| Phase | What happened | Time at work |
| --- | --- | --- |
| **Plan** | Split the idea into 12 open decisions and asked 58 questions. Built a prototype to find out whether chord detection works. Made three designs to choose from, then wrote a [spec](https://github.com/benyaminR/fretwork/issues/14) with 10 issues. | 1 h 35 min |
| **Build** | Built each issue test-first, up to three at a time. Each one passed the checks and a review, and was tried in the app when it had something to try, before it joined the rest. | 4 h 55 min |
| **Review** | Reviewed the whole app and walked 17 test paths in the iPhone simulator, on video. | 41 min |
| **Merge** | Opened a [pull request](https://github.com/benyaminR/fretwork/pull/25) with 9 gaps to decide, then merged it. | 1 min |

That is **7 h 13 min of work**, spread over 51 hours, because the run also waited for answers and was sometimes stopped.

My part was the idea, the answers, choosing the design, approving the plan, and deciding what to do about each gap.

## Run it

Fretwork runs in the iPhone simulator, with a small backend on your Mac. Your data stays in a local database file.

You need a Mac with Xcode, CocoaPods and Node 22.

```bash
git clone https://github.com/benyaminR/fretwork.git
cd fretwork
npm ci
npm run seed -w apps/api
npm run start -w apps/api
```

Leave the backend running. In a second terminal, from the same folder:

```bash
cd apps/mobile
npx expo run:ios
```

The first build takes a few minutes. Then create an account in the app, or sign in with the local test login: `test@fretwork.test` / `fretwork123`.

The app doesn't work in Expo Go, because its audio library needs a build of its own.

### No guitar at hand?

In the simulator, the app can listen to a sound file instead of the microphone. With the app installed, run this from the root folder:

```bash
xcrun simctl launch --terminate-running-process booted com.fretwork.app -testMicFile "$PWD/apps/mobile/test-sounds/g-c-changes.wav"
```

Other sounds, for the scales and the tuner, are in [`apps/mobile/test-sounds`](apps/mobile/test-sounds).

## What's inside

| Folder | What it is | Built with |
| --- | --- | --- |
| `apps/mobile` | The app | Expo, Expo Router, `react-native-audio-api`, `pitchy` |
| `apps/api` | The backend | Fastify, SQLite, Drizzle |
| `packages/shared` | Every request and response, checked on both sides | zod |
| `tools/songs` | Makes the backing tracks from chord charts | FluidSynth and a modelled guitar |

`npm run gate` runs the type check, the lint and all 494 tests. The conventions are in [`CLAUDE.md`](CLAUDE.md), and the words of the app in [`GLOSSARY.md`](GLOSSARY.md).

## Known limits

- It has only been run in the simulator, not on an iPhone.
- The automated tests of the chord counter, the scales and the tuner used recorded sounds. Counts with a real guitar can be off, so you can correct them before saving.
- The play-along tiles on the home screen cut off their tempo.
- The tuner only knows standard tuning.
- There is no password reset.
