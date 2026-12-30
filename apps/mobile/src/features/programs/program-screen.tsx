// A program, or a new one: its name as a large title, how many exercises and how long, its exercises in order (drag ≡
// to move, swipe to remove), Add exercise, and Play program at the bottom. Every change is saved at once; a new
// program is saved the first time it gets an exercise or is played.
import { exerciseKindNames, type Exercise, type Program, type ProgramRequest } from "@fretwork/shared";
import * as Haptics from "expo-haptics";
import { router, useLocalSearchParams } from "expo-router";
import { SymbolView } from "expo-symbols";
import { useCallback, useEffect, useRef, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { createProgram, deleteProgram, getProgram, listExercises, updateProgram } from "../../api/client";
import { EmptyState, ErrorState, LoadingState } from "../../components/list-state";
import { RoundButton } from "../../components/round-button";
import { TopBar } from "../../components/top-bar";
import { WideButton } from "../../components/wide-button";
import { colors, typography } from "../../theme";
import { onExerciseChanged } from "../exercises/exercise-changes";
import { settingsLine } from "../exercises/exercise-text";
import { useLoaded } from "../exercises/use-loaded";
import { AddExerciseSheet } from "./add-exercise-sheet";
import { programLine, programSeconds } from "./program-time";
import { exercisesOf } from "./program-exercises";
import { SortableList } from "./sortable-list";
import { clock } from "../../lib/clock";
import { leave } from "../../lib/leave";

const rowHeight = 68;
const rowGap = 8;

/** A program as the screen keeps it: without an id until it is saved. */
type ProgramDraft = Omit<Program, "id">;

/** What a program saved without a name is called. */
const unnamed = "New program";

export function ProgramScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === "new";
  const { loaded, retry } = useLoaded(useCallback(() => Promise.all([isNew ? undefined : getProgram(Number(id)), listExercises()]), [id, isNew]));
  if (loaded.status === "loaded") {
    const [program, library] = loaded.data;
    return <ProgramEditor initial={program} library={library} />;
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <TopBar title={isNew ? "New program" : "Program"} onBack={leave} />
      {loaded.status === "loading" && <LoadingState />}
      {loaded.status === "failed" &&
        (loaded.isMissing ? <EmptyState title="Program not found" text="It may have been deleted." /> : <ErrorState message={loaded.message} onRetry={retry} />)}
    </View>
  );
}

/** `initial` is the saved program, or undefined for a new one. */
function ProgramEditor({ initial, library: initialLibrary }: { initial: Program | undefined; library: Exercise[] }) {
  const insets = useSafeAreaInsets();
  const [library, setLibrary] = useState(initialLibrary);
  const [draft, setDraft] = useState<ProgramDraft>(() => ({ name: initial?.name ?? "", exerciseIds: initial ? exercisesOf(initial, initialLibrary).map((exercise) => exercise.id) : [] }));
  const [savedId, setSavedId] = useState(initial?.id);
  const [isPicking, setIsPicking] = useState(false);
  const [error, setError] = useState<string>();
  // Saves run one after another, so that the last change is the one kept; the first one of a new program creates it.
  const idOfSaved = useRef(initial?.id);
  const savedName = useRef(initial?.name);
  const saving = useRef<Promise<unknown>>(Promise.resolve());

  const save = (next: ProgramDraft, { isCreatedWhenNew = next.exerciseIds.length > 0 } = {}): Promise<number | undefined> => {
    const job = saving.current.then(async () => {
      const body: ProgramRequest = { name: next.name.trim() || unnamed, exerciseIds: next.exerciseIds };
      const id = idOfSaved.current;
      if (id === undefined && !isCreatedWhenNew) return undefined;
      const saved = id === undefined ? await createProgram(body) : await updateProgram(id, body);
      idOfSaved.current = saved.id;
      savedName.current = next.name;
      setSavedId(saved.id);
      setError(undefined);
      return saved.id;
    });
    saving.current = job.catch((problem: Error) => setError(problem.message));
    return job;
  };

  const change = (next: ProgramDraft) => {
    setDraft(next);
    void save(next).catch(() => undefined);
  };

  // A new exercise made in the editor is added to the program there: show it once the editor saved it.
  useEffect(
    () =>
      onExerciseChanged(() => {
        const id = idOfSaved.current;
        saving.current = saving.current
          .then(() => Promise.all([id === undefined ? undefined : getProgram(id), listExercises()]))
          .then(([program, exercises]) => {
            setLibrary(exercises);
            if (program) setDraft((current) => ({ ...current, exerciseIds: exercisesOf(program, exercises).map((exercise) => exercise.id) }));
          })
          .catch(() => undefined);
      }),
    [],
  );

  const exercises = exercisesOf(draft, library);
  const isSaved = savedId !== undefined;

  const move = (from: number, to: number) => {
    const exerciseIds = [...draft.exerciseIds];
    const [moved] = exerciseIds.splice(from, 1);
    exerciseIds.splice(to, 0, moved!);
    change({ ...draft, exerciseIds });
  };
  const remove = (index: number) => change({ ...draft, exerciseIds: draft.exerciseIds.filter((_, each) => each !== index) });
  const saveName = () => {
    if (draft.name !== savedName.current) void save(draft).catch(() => undefined);
  };

  const askToDelete = () =>
    Alert.alert(`Delete “${draft.name.trim() || unnamed}”?`, "Its exercises stay in your library, and past results stay in your history.", [
      { text: "Cancel", style: "cancel" },
      {
        text: "Delete",
        style: "destructive",
        onPress: async () => {
          try {
            await saving.current;
            await deleteProgram(idOfSaved.current!);
            leave();
          } catch (problem) {
            setError((problem as Error).message);
          }
        },
      },
    ]);

  const play = async () => {
    if (exercises.length === 0) return;
    const id = await save(draft, { isCreatedWhenNew: true }).catch(() => undefined);
    if (id !== undefined) router.push(`/run/program/${id}`);
  };

  const makeNew = async (kind: Exercise["kind"]) => {
    const id = await save(draft, { isCreatedWhenNew: true }).catch(() => undefined);
    if (id === undefined) return;
    setIsPicking(false);
    router.push({ pathname: "/edit-exercise", params: { kind, programId: id } });
  };

  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <TopBar
        title={isSaved ? "Program" : "New program"}
        onBack={() => {
          saveName();
          leave();
        }}
        right={isSaved ? <RoundButton symbol="trash" label="Delete program" size={40} onPress={askToDelete} /> : undefined}
      />
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 200, gap: 16 }} keyboardShouldPersistTaps="handled">
        <TextInput
          accessibilityLabel="Program name"
          value={draft.name}
          onChangeText={(name) => setDraft((current) => ({ ...current, name }))}
          onEndEditing={saveName}
          placeholder="Program name"
          placeholderTextColor={colors.muted}
          multiline
          submitBehavior="blurAndSubmit"
          style={[typography.heading(30), { lineHeight: undefined, paddingVertical: 4 }]}
        />
        <Text style={[typography.number(13), { color: colors.muted }]}>{programLine(exercises)}</Text>
        {error && <Text style={{ color: colors.bad, fontSize: 14, fontWeight: "600" }}>Couldn&apos;t save: {error}</Text>}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <Text style={[typography.label, { flex: 1 }]}>In order</Text>
          {exercises.length > 1 && <Text style={typography.label}>Drag ≡ to move · swipe to remove</Text>}
        </View>
        {exercises.length === 0 ? (
          <View style={styles.empty}>
            <Text style={{ color: colors.muted, fontSize: 15, textAlign: "center", lineHeight: 21 }}>No exercises yet. Add some from your library, or make a new one.</Text>
          </View>
        ) : (
          <SortableList
            items={exercises}
            keyOf={(exercise, index) => `${exercise.id}-${index}`}
            rowHeight={rowHeight}
            gap={rowGap}
            onMove={move}
            onRemove={remove}
            renderRow={(exercise, index, handle, isDragging) => (
              <View style={{ flex: 1, backgroundColor: colors.ground }}>
                <View style={[styles.row, { backgroundColor: isDragging ? colors.raised : colors.card, borderColor: isDragging ? colors.accent : colors.line }]}>
                  <Text style={[typography.number(15), { color: colors.accent, width: 26 }]}>{String(index + 1).padStart(2, "0")}</Text>
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text numberOfLines={1} style={{ color: colors.text, fontSize: 16, fontWeight: "800" }}>
                      {exercise.name}
                    </Text>
                    <Text numberOfLines={1} style={[typography.number(11), { color: colors.muted }]}>
                      {exerciseKindNames[exercise.kind]} · {settingsLine(exercise)}
                    </Text>
                  </View>
                  <View {...handle} accessible accessibilityLabel="Drag to move" style={styles.handle}>
                    <SymbolView name="line.3.horizontal" size={20} tintColor={colors.muted} />
                  </View>
                </View>
              </View>
            )}
          />
        )}
        <WideButton title="Add exercise" tone="raised" symbol="plus" onPress={() => setIsPicking(true)} />
      </ScrollView>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 12, backgroundColor: colors.ground }}>
        <WideButton
          title={exercises.length ? `Play program · ${clock(programSeconds(exercises))}` : "Add exercises to play"}
          symbol="play.fill"
          tone={exercises.length ? "accent" : "raised"}
          onPress={() => void play()}
        />
      </View>
      <AddExerciseSheet
        isOpen={isPicking}
        library={library}
        onClose={() => setIsPicking(false)}
        onAdd={(exercise) => {
          Haptics.selectionAsync();
          change({ ...draft, exerciseIds: [...draft.exerciseIds, exercise.id] });
        }}
        onNew={(kind) => void makeNew(kind)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { height: rowHeight, flexDirection: "row", alignItems: "center", gap: 12, paddingLeft: 14, borderRadius: 16, borderWidth: StyleSheet.hairlineWidth },
  handle: { width: 52, height: rowHeight, alignItems: "center", justifyContent: "center" },
  empty: { borderWidth: 1.5, borderStyle: "dashed", borderRadius: 18, padding: 22, borderColor: colors.line },
});
