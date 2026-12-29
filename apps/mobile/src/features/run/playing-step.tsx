// The run while it plays: a thin progress bar, Stop, where it is from and the time left, the beat ticks and the tempo,
// and "Mic off" when a scale's detection has no mic; the exercise in the middle (faded under the count-in's giant
// number); the floating bar with Restart, Pause, Skip (in a program) and the click; and the dim paused layer.
import { songs, type Exercise } from "@fretwork/shared";
import { GlassView, isLiquidGlassAvailable } from "expo-glass-effect";
import * as Haptics from "expo-haptics";
import { SymbolView } from "expo-symbols";
import { useEffect, useState, type ReactNode } from "react";
import { Animated, Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, typography } from "../../theme";
import { BigFace } from "../../components/exercise-face";
import { clock } from "../../lib/clock";
import { RoundButton } from "../../components/round-button";
import { WideButton } from "../../components/wide-button";
import { playAlongAt, playAlongClickBpm, resumePoint, songSecondsAt } from "./play-along";
import { PlayAlongMiddle } from "./play-along-middle";
import { ScaleMiddle } from "./scale-middle";
import { songTracks } from "./song-tracks";
import { useMic, useNotesHeard } from "./use-notes-heard";
import { useRunClock, type RunShown } from "./use-run-clock";

export function PlayingStep({
  exercise,
  bpm,
  durationSeconds,
  where = "On its own",
  onTimeUp,
  onAskStop,
  onSkip,
}: {
  exercise: Exercise;
  bpm: number;
  durationSeconds: number;
  /** "On its own", or the program and how far into it, such as "Morning warm-up · 2/4". */
  where?: string;
  onTimeUp: () => void;
  onAskStop: () => void;
  /** Only in a program: skips the exercise. */
  onSkip?: () => void;
}) {
  const insets = useSafeAreaInsets();
  const checksNotes = exercise.kind === "scale" && exercise.detectionOn;
  const mic = useMic(checksNotes);
  // The count-in and the timer wait while the mic's question is open.
  const isWaitingForMic = mic === "unknown";
  const run = useRunClock({
    bpm,
    durationSeconds,
    metronomeOn: exercise.metronomeOn,
    onTimeUp,
    isHeld: isWaitingForMic,
    ...(exercise.kind === "playAlong" && playAlongClock(exercise)),
  });
  const { shown, isPaused } = run;
  const notesHeard = useNotesHeard(checksNotes ? exercise : null, mic, !isPaused && !shown.isCountIn);
  const restart = () => {
    run.restart();
    notesHeard.forget();
  };
  const progress = (durationSeconds - shown.secondsLeft) / durationSeconds;
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <View style={{ paddingTop: insets.top }}>
        <View style={{ height: 4, backgroundColor: colors.raised }}>
          <View testID="progress" style={{ height: 4, width: `${progress * 100}%`, backgroundColor: colors.accent }} />
        </View>
        <View style={styles.top}>
          <RoundButton symbol="xmark" label="Stop" size={40} onPress={onAskStop} />
          <View style={{ flex: 1, alignItems: "center", gap: 2 }}>
            <Text numberOfLines={1} style={typography.label}>
              {where}
            </Text>
            <Text numberOfLines={1} style={{ color: colors.text, fontSize: 16, fontWeight: "800" }}>
              {exercise.name}
            </Text>
          </View>
          <Text testID="time-left" style={[typography.number(22), { minWidth: 64, textAlign: "right" }]}>
            {clock(shown.secondsLeft)}
          </Text>
        </View>
        <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 14, paddingBottom: 4 }}>
          <BeatTicks beat={shown.beat} isLive={!isPaused} isClickOn={run.isClickOn || shown.isCountIn} />
          <Text style={[typography.number(13), { color: colors.muted }]}>{bpm} BPM</Text>
        </View>
        {notesHeard.isMicRefused && (
          <View style={styles.notice}>
            <SymbolView name="mic.slash" size={13} tintColor={colors.muted} />
            <Text style={{ color: colors.muted, fontSize: 13, fontWeight: "700" }}>Mic off · no note check</Text>
          </View>
        )}
      </View>

      <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 20, paddingBottom: 110 }}>
        <View style={{ opacity: shown.isCountIn ? 0.18 : 1 }}>
          {exercise.kind === "scale" ? (
            <ScaleMiddle exercise={exercise} notes={notesHeard.notes} isChecking={checksNotes && !notesHeard.isMicRefused} isCountIn={shown.isCountIn} />
          ) : (
            <Middle exercise={exercise} elapsed={shown.elapsed} />
          )}
        </View>
        {shown.isCountIn && !isPaused && !isWaitingForMic && <CountIn count={shown.countIn} />}
      </View>

      <View style={{ position: "absolute", left: 0, right: 0, bottom: insets.bottom + 10, alignItems: "center" }}>
        <FloatingBar>
          <RoundButton symbol="arrow.counterclockwise" label="Restart" tone="plain" size={52} onPress={restart} />
          <RoundButton symbol={isPaused ? "play.fill" : "pause.fill"} label={isPaused ? "Resume" : "Pause"} tone="accent" size={64} onPress={isPaused ? run.resume : run.pause} />
          {onSkip && <RoundButton symbol="forward.end.fill" label="Skip" tone="plain" size={52} onPress={onSkip} />}
          <ClickToggle isOn={run.isClickOn} onPress={run.toggleClick} />
        </FloatingBar>
      </View>

      {isPaused && <PausedLayer shown={shown} stopTitle={onSkip ? "Stop program" : "Stop exercise"} onResume={run.resume} onRestart={restart} onStop={onAskStop} />}
    </View>
  );
}

/**
 * A play-along's clock: the click at the song's tempo at the speed (unrounded, on the track's beats), the track at the
 * speed, going on after a pause from beat 1 of its bar, and the screen drawn again when the bar or the chord changes.
 */
function playAlongClock({ songId, speedPercent }: Extract<Exercise, { kind: "playAlong" }>) {
  const song = songs[songId];
  return {
    bpm: playAlongClickBpm(song, speedPercent),
    track: { asset: songTracks[songId], rate: speedPercent / 100 },
    resumePoint: (elapsed: number) => resumePoint(song, speedPercent, elapsed),
    elapsedKey: (elapsed: number) => {
      const at = playAlongAt(song, songSecondsAt(speedPercent, elapsed));
      return `${at.bar} ${at.chord} ${at.nextChord}`;
    },
  };
}

function Middle({ exercise, elapsed }: { exercise: Exercise; elapsed: number }) {
  if (exercise.kind === "custom") return <CustomMiddle exercise={exercise} />;
  if (exercise.kind === "playAlong") return <PlayAlongMiddle exercise={exercise} elapsed={elapsed} />;
  return <BigFace exercise={exercise} />;
}

/** Four ticks, beat 1 wider, the one of the beat lit and pulsing with the click (the text colour with the click off). */
function BeatTicks({ beat, isLive, isClickOn }: { beat: number; isLive: boolean; isClickOn: boolean }) {
  const [pulse] = useState(() => new Animated.Value(1));
  useEffect(() => {
    if (!isLive) return;
    pulse.setValue(1.5);
    Animated.spring(pulse, { toValue: 1, useNativeDriver: true, speed: 30, bounciness: 2 }).start();
  }, [beat, isLive, pulse]);
  return (
    <View style={{ flexDirection: "row", gap: 8, alignItems: "center", height: 20 }}>
      {[0, 1, 2, 3].map((tick) => {
        const isOn = isLive && tick === beat;
        return (
          <Animated.View
            key={tick}
            testID={`beat-tick-${tick}`}
            style={{
              width: tick === 0 ? 28 : 14,
              height: 8,
              borderRadius: 4,
              backgroundColor: isOn ? (isClickOn ? colors.accent : colors.text) : colors.line,
              transform: [{ scaleY: isOn ? pulse : 1 }],
            }}
          />
        );
      })}
    </View>
  );
}

/** The giant 1–4 of the count-in, over the faded exercise, with a tap on each click. */
function CountIn({ count }: { count: number }) {
  const [scale] = useState(() => new Animated.Value(1));
  useEffect(() => {
    scale.setValue(1.25);
    Animated.spring(scale, { toValue: 1, useNativeDriver: true, speed: 18, bounciness: 8 }).start();
    Haptics.impactAsync(count === 1 ? Haptics.ImpactFeedbackStyle.Heavy : Haptics.ImpactFeedbackStyle.Light);
  }, [count, scale]);
  return (
    <View pointerEvents="none" style={[StyleSheet.absoluteFill, { alignItems: "center", justifyContent: "center", paddingBottom: 110 }]}>
      <Text style={[typography.label, { color: colors.accent }]}>Count-in</Text>
      <Animated.Text testID="count-in-number" style={{ color: colors.accent, fontSize: 220, fontWeight: "900", letterSpacing: -10, lineHeight: 230, transform: [{ scale }] }}>
        {count}
      </Animated.Text>
      <View style={{ flexDirection: "row", gap: 10 }}>
        {[1, 2, 3, 4].map((number) => (
          <Text key={number} style={[typography.number(20), { color: number <= count ? colors.accent : colors.line }]}>
            {number}
          </Text>
        ))}
      </View>
    </View>
  );
}

/** A custom exercise: its note large, and its target with what to do about it. */
function CustomMiddle({ exercise }: { exercise: Extract<Exercise, { kind: "custom" }> }) {
  return (
    <View style={{ gap: 20 }}>
      <Text style={{ color: colors.text, fontSize: 30, fontWeight: "800", lineHeight: 37, letterSpacing: -0.6 }}>{exercise.note || exercise.name}</Text>
      {exercise.target !== null && (
        <>
          <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
            <Text style={typography.label}>Target</Text>
            <Text style={typography.number(40)}>{exercise.target}</Text>
            <Text style={{ color: colors.text, fontSize: 18, fontWeight: "800" }}>{exercise.unit}</Text>
          </View>
          <Text style={{ color: colors.muted, fontSize: 15 }}>Keep count. You type it at the end.</Text>
        </>
      )}
    </View>
  );
}

/** The floating bar at the bottom: glass where iOS has it, the raised colour elsewhere. */
function FloatingBar({ children }: { children: ReactNode }) {
  const shape = { borderRadius: 36, flexDirection: "row", alignItems: "center", padding: 8, gap: 6 } as const;
  if (isLiquidGlassAvailable())
    return (
      <GlassView glassEffectStyle="regular" colorScheme="dark" isInteractive style={shape}>
        {children}
      </GlassView>
    );
  return <View style={[shape, { backgroundColor: colors.raised, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line }]}>{children}</View>;
}

function ClickToggle({ isOn, onPress }: { isOn: boolean; onPress: () => void }) {
  const ink = isOn ? colors.accent : colors.muted;
  return (
    <Pressable
      accessibilityRole="switch"
      accessibilityLabel="Click"
      accessibilityState={{ checked: isOn }}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={{ width: 52, height: 52, borderRadius: 26, alignItems: "center", justifyContent: "center", gap: 1, backgroundColor: isOn ? colors.accentSoft : "transparent" }}
    >
      <SymbolView name="metronome.fill" size={20} tintColor={ink} />
      <Text style={[typography.label, { color: ink, fontSize: 10, letterSpacing: 0.8 }]}>{isOn ? "Click" : "Off"}</Text>
    </Pressable>
  );
}

/** The dim layer over a paused run: the time left, and Resume, Restart exercise and Stop exercise (or Stop program). */
function PausedLayer({ shown, stopTitle, onResume, onRestart, onStop }: { shown: RunShown; stopTitle: string; onResume: () => void; onRestart: () => void; onStop: () => void }) {
  return (
    <View style={[StyleSheet.absoluteFill, { backgroundColor: colors.scrim, alignItems: "center", justifyContent: "center", padding: 32, gap: 14 }]}>
      <Text style={[typography.label, { color: colors.accent }]}>Paused</Text>
      <Text testID="paused-time-left" style={typography.number(64)}>
        {clock(shown.secondsLeft)}
      </Text>
      <Text style={{ color: colors.muted, fontSize: 15, textAlign: "center" }}>A one-bar count-in plays before it goes on.</Text>
      <View style={{ alignSelf: "stretch", gap: 10, marginTop: 10 }}>
        <WideButton title="Resume" symbol="play.fill" onPress={onResume} />
        <WideButton title="Restart exercise" tone="raised" symbol="arrow.counterclockwise" onPress={onRestart} />
        <WideButton title={stopTitle} tone="bad" onPress={onStop} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  notice: { flexDirection: "row", alignSelf: "center", alignItems: "center", gap: 6, paddingHorizontal: 12, height: 28, borderRadius: 14, marginTop: 6, backgroundColor: colors.raised },
  top: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 6 },
});
