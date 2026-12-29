// Edit exercise, or a new one: the kind (when new), the name, the settings of its kind, duration and tempo, the
// switches and the target. Save goes back (a new exercise made for a program is added to it); Delete exercise asks
// first, naming the programs it is in, then goes back to Exercises.
import {
  chordNames,
  exerciseKindNames,
  exerciseKinds,
  exerciseLimits,
  noteNames,
  playAlongBpm,
  playAlongSeconds,
  scaleTypeShapes,
  scaleTypes,
  songIds,
  songs,
  type Exercise,
  type ExerciseKind,
} from "@fretwork/shared";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, Keyboard, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createExercise, deleteExercise, getExercise, getProgram, listPrograms, updateExercise, updateProgram } from "../../api/client";
import { ChordDiagram } from "../../components/chord-diagram";
import { colors, mono } from "../../theme";
import { autoName, draftOf, newDraft, requestOf, startingTarget, stepped, type ExerciseDraft } from "./exercise-draft";
import { announceExerciseChanged } from "./exercise-changes";
import { clock } from "../../lib/clock";
import { Chip, Choice, Field, inputStyle, Segments, Stepper, Toggle } from "./form-parts";
import { EmptyState, ErrorState, LoadingState } from "../../components/list-state";
import { TopBar } from "../../components/top-bar";
import { useLoaded } from "./use-loaded";
import { WideButton } from "../../components/wide-button";

/** Adds an exercise at the end of a program. */
async function addToProgram(programId: number, exerciseId: number) {
  const program = await getProgram(programId);
  await updateProgram(programId, { name: program.name, exerciseIds: [...program.exerciseIds, exerciseId] });
}

const isKind = (kind: string | undefined): kind is ExerciseKind => exerciseKinds.includes(kind as ExerciseKind);

export function EditExerciseScreen() {
  const params = useLocalSearchParams<{ id?: string; kind?: string; programId?: string }>();
  return isKind(params.kind) ? <ExerciseForm initial={params.kind} programId={params.programId ? Number(params.programId) : undefined} /> : <LoadedForm id={Number(params.id)} />;
}

function LoadedForm({ id }: { id: number }) {
  const { loaded, retry } = useLoaded(useCallback(() => getExercise(id), [id]));
  if (loaded.status === "loaded") return <ExerciseForm initial={loaded.data} />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <TopBar title="Edit exercise" isClose onBack={() => router.back()} />
      {loaded.status === "loading" ? (
        <LoadingState />
      ) : loaded.isMissing ? (
        <EmptyState title="Exercise not found" text="It may have been deleted." />
      ) : (
        <ErrorState message={loaded.message} onRetry={retry} />
      )}
    </View>
  );
}

/** `initial` is the exercise to edit, or the kind of a new one; a new one made for a program is added to `programId`. */
function ExerciseForm({ initial, programId }: { initial: Exercise | ExerciseKind; programId?: number }) {
  const insets = useSafeAreaInsets();
  const saved = typeof initial === "string" ? undefined : initial;
  const [draft, setDraft] = useState<ExerciseDraft>(() => (typeof initial === "string" ? newDraft(initial) : draftOf(initial)));
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);
  const change = (patch: Partial<ExerciseDraft>) => setDraft((current) => ({ ...current, ...patch }));
  const hasTarget = draft.kind === "chordChanges" || draft.kind === "custom";

  // The target is the last field, under the keyboard once it opens: while it's typed, the form scrolls to its end (at
  // once when the keyboard is open already), so that the target, its unit and Save stay in sight.
  const form = useRef<ScrollViewInstance>(null);
  const isTargetFocused = useRef(false);
  useEffect(() => {
    const subscription = Keyboard.addListener("keyboardDidShow", () => isTargetFocused.current && form.current?.scrollToEnd());
    return () => subscription.remove();
  }, []);
  const targetFocus = {
    onFocus: () => {
      isTargetFocused.current = true;
      if (Keyboard.isVisible()) form.current?.scrollToEnd();
    },
    onBlur: () => {
      isTargetFocused.current = false;
    },
  };

  const run = async (action: () => Promise<void>) => {
    setError(undefined);
    setIsBusy(true);
    try {
      await action();
    } catch (problem) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError((problem as Error).message);
      setIsBusy(false);
    }
  };

  // A new exercise made but not yet added to its program: Save again saves it rather than making a second one.
  const created = useRef<Exercise>(undefined);
  const save = () =>
    run(async () => {
      const body = requestOf(draft);
      if (saved) await updateExercise(saved.id, body);
      else {
        created.current = await (created.current ? updateExercise(created.current.id, body) : createExercise(body));
        if (programId !== undefined) await addToProgram(programId, created.current.id);
      }
      announceExerciseChanged();
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
      router.back();
    });

  const askToDelete = async (exercise: Exercise) => {
    const programs = await listPrograms().catch(() => []);
    const inPrograms = programs.filter((program) => program.exerciseIds.includes(exercise.id)).map((program) => `“${program.name}”`);
    Alert.alert(`Delete “${exercise.name}”?`, `${inPrograms.length ? `It is also removed from ${inPrograms.join(", ")}. ` : ""}Its past results stay in your history.`, [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: () =>
          run(async () => {
            await deleteExercise(exercise.id);
            announceExerciseChanged();
            router.dismissTo("/");
          }),
      },
    ]);
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <TopBar title={saved ? "Edit exercise" : `New ${exerciseKindNames[draft.kind].toLowerCase()}`} isClose onBack={() => router.back()} />
      <ScrollView
        ref={form}
        testID="exercise-form"
        automaticallyAdjustKeyboardInsets
        contentContainerStyle={{ padding: 20, gap: 22, paddingBottom: insets.bottom + 40 }}
        keyboardShouldPersistTaps="handled"
      >
        {!saved && (
          <Segments
            options={exerciseKinds.map((kind) => ({ key: kind, label: exerciseKindNames[kind] }))}
            chosen={draft.kind}
            onChoose={(kind) => setDraft({ ...newDraft(kind), name: draft.name })}
          />
        )}
        <Field label="Name">
          <TextInput
            accessibilityLabel="Name"
            value={draft.name}
            onChangeText={(name) => change({ name })}
            placeholder={autoName(draft) || "Spider walk"}
            placeholderTextColor={colors.muted}
            style={inputStyle}
          />
        </Field>
        <KindSettings draft={draft} change={change} />
        {draft.kind !== "playAlong" && (
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Field label="Duration" isGrowing>
              <Stepper
                name="Duration"
                value={clock(draft.durationSeconds)}
                less="Shorter"
                more="Longer"
                onLess={() => change({ durationSeconds: stepped(draft.durationSeconds, -1, exerciseLimits.durationSeconds) })}
                onMore={() => change({ durationSeconds: stepped(draft.durationSeconds, 1, exerciseLimits.durationSeconds) })}
              />
            </Field>
            <Field label="Tempo" isGrowing>
              <Stepper
                name="Tempo"
                value={String(draft.bpm)}
                unit="BPM"
                less="Slower"
                more="Faster"
                onLess={() => change({ bpm: stepped(draft.bpm, -1, exerciseLimits.bpm) })}
                onMore={() => change({ bpm: stepped(draft.bpm, 1, exerciseLimits.bpm) })}
              />
            </Field>
          </View>
        )}
        <View style={styles.group}>
          <Toggle label="Metronome on at start" isOn={draft.metronomeOn} onChange={(metronomeOn) => change({ metronomeOn })} />
          {draft.kind === "chordChanges" && <Toggle label="Count changes with the mic" isOn={draft.detectionOn} onChange={(detectionOn) => change({ detectionOn })} />}
          {draft.kind === "scale" && <Toggle label="Check notes with the mic" isOn={draft.detectionOn} onChange={(detectionOn) => change({ detectionOn })} />}
          {hasTarget && <Toggle label="Target" isOn={draft.target !== null} onChange={(isOn) => change({ target: isOn ? startingTarget(draft.kind) : null })} />}
        </View>
        {hasTarget && draft.target !== null && (
          <View style={{ flexDirection: "row", gap: 10 }}>
            <Field label="At least" isGrowing>
              <TextInput
                accessibilityLabel="At least"
                value={draft.target ? String(draft.target) : ""}
                onChangeText={(text) => change({ target: Number(text.replace(/\D/g, "")) || 0 })}
                {...targetFocus}
                keyboardType="number-pad"
                style={[inputStyle, { fontFamily: mono }]}
              />
            </Field>
            <Field label="Unit" isGrowing>
              {draft.kind === "chordChanges" ? (
                <Text accessibilityLabel="Unit" style={[inputStyle, { color: colors.muted }]}>
                  changes
                </Text>
              ) : (
                <TextInput accessibilityLabel="Unit" value={draft.unit} onChangeText={(unit) => change({ unit })} {...targetFocus} placeholder="reps" placeholderTextColor={colors.muted} style={inputStyle} />
              )}
            </Field>
          </View>
        )}
        {error && <Text style={{ color: colors.bad, fontSize: 15, fontWeight: "600" }}>{error}</Text>}
        <WideButton title={saved ? "Save" : "Create exercise"} isBusy={isBusy} onPress={save} />
        {saved && <WideButton title="Delete exercise" tone="bad" onPress={() => void askToDelete(saved)} />}
      </ScrollView>
    </View>
  );
}

/** The settings only one kind has: its chords, its scale, its song and speed, or its note. */
function KindSettings({ draft, change }: { draft: ExerciseDraft; change: (patch: Partial<ExerciseDraft>) => void }) {
  switch (draft.kind) {
    case "chordChanges":
      return (
        <>
          {(["chordA", "chordB"] as const).map((field) => (
            <Field key={field} label={field === "chordA" ? "First chord" : "Second chord"}>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8, paddingRight: 20 }}>
                {chordNames.map((chord) => (
                  <Chip key={chord} label={chord} isOn={draft[field] === chord} onPress={() => change({ [field]: chord })} />
                ))}
              </ScrollView>
            </Field>
          ))}
          <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 18 }}>
            <ChordDiagram name={draft.chordA} width={88} />
            <Text style={{ color: colors.muted, fontSize: 22 }}>↔</Text>
            <ChordDiagram name={draft.chordB} width={88} />
          </View>
        </>
      );
    case "scale":
      return (
        <>
          <Field label="Root">
            {[noteNames.slice(0, 6), noteNames.slice(6)].map((row) => (
              <View key={row[0]} style={{ flexDirection: "row", gap: 8 }}>
                {row.map((note) => (
                  <Chip key={note} label={note} isOn={draft.root === note} onPress={() => change({ root: note })} isGrowing />
                ))}
              </View>
            ))}
          </Field>
          <Field label="Scale">
            {scaleTypes.map((scaleType) => (
              <Choice key={scaleType} title={scaleTypeShapes[scaleType].name} isOn={draft.scaleType === scaleType} onPress={() => change({ scaleType })} />
            ))}
          </Field>
        </>
      );
    case "playAlong": {
      const song = songs[draft.songId];
      return (
        <>
          <Field label="Song">
            {songIds.map((songId) => {
              const option = songs[songId];
              return (
                <Choice
                  key={songId}
                  title={option.title}
                  detail={`${option.artist} · ${option.bpm} BPM · ${clock(playAlongSeconds(option, 100))}${option.capo ? ` · capo ${option.capo}` : ""}`}
                  isOn={draft.songId === songId}
                  onPress={() => change({ songId })}
                />
              );
            })}
          </Field>
          <Field label="Speed">
            <Stepper
              name="Speed"
              value={`${draft.speedPercent}%`}
              less="Slower"
              more="Faster"
              onLess={() => change({ speedPercent: stepped(draft.speedPercent, -1, exerciseLimits.speedPercent) })}
              onMore={() => change({ speedPercent: stepped(draft.speedPercent, 1, exerciseLimits.speedPercent) })}
            />
            <Text style={{ color: colors.muted, fontSize: 13 }}>
              Click at {playAlongBpm(song, draft.speedPercent)} BPM · {clock(playAlongSeconds(song, draft.speedPercent))} long · pitch stays the same
            </Text>
          </Field>
        </>
      );
    }
    case "custom":
      return (
        <Field label="Note">
          <TextInput
            accessibilityLabel="Note"
            value={draft.note}
            onChangeText={(note) => change({ note })}
            placeholder="What to do, in a sentence or two"
            placeholderTextColor={colors.muted}
            multiline
            style={[inputStyle, { minHeight: 96, textAlignVertical: "top" }]}
          />
        </Field>
      );
  }
}

const styles = StyleSheet.create({
  group: { backgroundColor: colors.card, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth, borderColor: colors.line, paddingVertical: 4 },
});
