# Fretwork

A personal guitar practice app: one guitarist keeps their own exercises, runs them alone or in programs with a metronome, and keeps a history of the results.

## Signing in

**Account**:
One guitarist's email and password, and everything they keep: their library, programs and practice history.
_Avoid_: User, profile

**Session**:
One signed-in device of an account, from Sign in or Create account until Sign out; its token goes with every request. Never a run.
_Avoid_: Auth token

## The library

**Exercise**:
One saved drill with its settings: a kind (chord changes, scale, play-along or custom), a name and the settings of its kind. Chord changes and custom exercises have a duration, a tempo and an optional target; scales a duration and a tempo but no target; play-along takes its length and tempo from its song and speed, and has no target.
_Avoid_: Drill, task, item

**Song**:
One of the three songs a play-along exercise plays along to (Wonderwall, Knockin' on Heaven's Door, Stand By Me), with its artist, tempo, capo, length and the chords of each of its bars.
_Avoid_: Track, tune

**Speed**:
How fast a play-along exercise plays its song, as a percentage of the song's own tempo (50 % to 100 %); the tempo and the length of the run follow from it.
_Avoid_: Rate, playback speed

**Library**:
All the exercises of one account, grouped by kind.
_Avoid_: Collection, catalogue

**Ready-made exercise**:
One of the 16 exercises every new account gets as its own editable copy; after that it is an ordinary exercise.
_Avoid_: Preset, default exercise, template

**Program**:
A named, ordered list of exercises from the library, run one after another; the same exercise may appear more than once.
_Avoid_: Routine, playlist, workout

## Practising

**Run**:
Playing one exercise, or a whole program, from its count-in to its result.
_Avoid_: Session, attempt, play

**Count-in**:
The one bar of four clicks before a run's timer starts, also after resume and restart.
_Avoid_: Lead-in, pre-roll

**Backing track**:
The song's band (bass, drums, strings and guitar) rendered to sound, which a play-along run plays at its speed with the pitch kept, starting one empty bar before the song's first beat.
_Avoid_: Audio file, music file

**Detection**:
A saved setting on chord-change and scale exercises: during a run the app listens through the microphone and counts chord changes, or checks each scale note against the scale.
_Avoid_: Recognition, listening mode

**Target**:
The whole number an exercise's result has to reach to count as hit, in the exercise's unit (such as 30 changes).
_Avoid_: Goal, threshold

**End step**:
The screen after the timer of an exercise with a count, where the guitarist types or fixes the count before it is saved.
_Avoid_: Result form, score entry

**Next up**:
The screen between two exercises of a program, showing what comes next and the results so far.
_Avoid_: Interstitial, break screen

**Summary**:
The screen at the end of a run, a program's or one exercise's on its own, showing each result against its target, how many were finished and how many targets were hit.
_Avoid_: Report, recap

**Practice history**:
Every finished, skipped and stopped exercise, newest first; its entries are never changed.
_Avoid_: Log, journal, stats

**Tuner**:
The screen that hears a string by itself and shows its note and how many cents it is off, in standard tuning at A = 440.
_Avoid_: Pitch meter
