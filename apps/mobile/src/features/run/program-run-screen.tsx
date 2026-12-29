// Running a program: Next up before each exercise, then the exercise as on its own (with Skip, and Stop program), its
// end step when it asks for a count, and the summary after the last exercise or a stop. Each exercise is saved to the
// practice history with the program's name as it ends; Done goes back to where the run started.
import { runTiming, type Exercise, type HistoryEntry, type HistoryEntryRequest } from "@fretwork/shared";
import { useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getProgram, listExercises, saveHistoryEntry } from "../../api/client";
import { BigFace } from "../../components/exercise-face";
import { EmptyState, ErrorState, LoadingState } from "../../components/list-state";
import { RoundButton } from "../../components/round-button";
import { TopBar } from "../../components/top-bar";
import { WideButton } from "../../components/wide-button";
import { colors, typography } from "../../theme";
import { settingsLine, targetLine } from "../exercises/exercise-text";
import { useLoaded } from "../exercises/use-loaded";
import { exercisesOf } from "../programs/program-exercises";
import { EndStep } from "./end-step";
import { PlayingStep } from "./playing-step";
import { hasEndStep } from "./run-text";
import { resultLabel } from "../../lib/result-text";
import { ResultMark, resultColor } from "../../components/result-mark";
import { leave } from "../../lib/leave";

type Outcome = Pick<HistoryEntryRequest, "status" | "result">;

/** After an exercise is saved: on to the next one, or to the summary as stopped. */
type Then = "goOn" | "stop";

type Step =
  | { name: "nextUp" }
  | { name: "playing" }
  | { name: "endStep"; heardChanges: number | null }
  | { name: "saving" }
  | { name: "saveFailed"; outcome: Outcome; then: Then; message: string }
  | { name: "summary"; isStopped: boolean };

export function ProgramRunScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { loaded, retry } = useLoaded(useCallback(() => Promise.all([getProgram(Number(id)), listExercises()]), [id]));
  if (loaded.status === "loaded") {
    const [program, library] = loaded.data;
    const exercises = exercisesOf(program, library);
    if (exercises.length > 0) return <ProgramRun name={program.name} exercises={exercises} />;
  }
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <TopBar isClose onBack={leave} />
      {loaded.status === "loading" && <LoadingState />}
      {loaded.status === "loaded" && <EmptyState title="Nothing to play" text="Add exercises to the program first." />}
      {loaded.status === "failed" &&
        (loaded.isMissing ? <EmptyState title="Program not found" text="It may have been deleted." /> : <ErrorState message={loaded.message} onRetry={retry} />)}
    </View>
  );
}

function ProgramRun({ name, exercises }: { name: string; exercises: Exercise[] }) {
  const [index, setIndex] = useState(0);
  const [entries, setEntries] = useState<HistoryEntry[]>([]);
  const [step, setStep] = useState<Step>({ name: "nextUp" });
  // One entry per exercise: a Stop question still open when the time ran out and the end was saved saves nothing more,
  // and one answered while that end is being saved stops once it is.
  const isSaving = useRef(false);
  const isStopAsked = useRef(false);
  const savedCount = useRef(0);
  const exercise = exercises[index]!;
  const isLast = index === exercises.length - 1;
  const where = `${name} · ${index + 1}/${exercises.length}`;

  const save = async (outcome: Outcome, then: Then) => {
    if (isSaving.current) return;
    isSaving.current = true;
    setStep({ name: "saving" });
    try {
      const entry = await saveHistoryEntry({ exerciseId: exercise.id, programName: name, ...outcome });
      savedCount.current += 1;
      setEntries((saved) => [...saved, entry]);
      if (then === "stop" || isStopAsked.current || isLast) setStep({ name: "summary", isStopped: then === "stop" || !isLast });
      else {
        setIndex(index + 1);
        setStep({ name: "nextUp" });
      }
    } catch (error) {
      setStep({ name: "saveFailed", outcome, then, message: (error as Error).message });
    }
    isSaving.current = false;
  };

  /**
   * Stops the program: the exercise it was asked during is saved as stopped, unless it never started or was saved
   * meanwhile. A program whose every exercise is saved meanwhile is done, not stopped.
   */
  const askStop = () => {
    const hasStarted = step.name !== "nextUp";
    Alert.alert("Stop program?", "Finished exercises stay saved.", [
      { text: "Keep playing", style: "cancel" },
      {
        text: "Stop",
        style: "destructive",
        onPress: () => {
          if (isSaving.current) isStopAsked.current = true;
          else if (savedCount.current === exercises.length) return;
          else if (hasStarted && savedCount.current === index) void save({ status: "stopped", result: null }, "stop");
          else setStep({ name: "summary", isStopped: true });
        },
      },
    ]);
  };

  switch (step.name) {
    case "nextUp":
      return <NextUp name={name} exercise={exercise} number={index + 1} count={exercises.length} entries={entries} onStart={() => setStep({ name: "playing" })} onAskStop={askStop} />;
    case "playing":
      return (
        <PlayingStep
          key={index}
          exercise={exercise}
          {...runTiming(exercise)}
          where={where}
          onAskStop={askStop}
          onSkip={() => void save({ status: "skipped", result: null }, "goOn")}
          onTimeUp={(heardChanges) => (hasEndStep(exercise) ? setStep({ name: "endStep", heardChanges }) : void save({ status: "finished", result: "done" }, "goOn"))}
        />
      );
    case "endStep":
      return <EndStep exercise={exercise} where={where} heardChanges={step.heardChanges} onSave={(count) => void save({ status: "finished", result: count }, "goOn")} onAskStop={askStop} />;
    case "saving":
      return (
        <View style={{ flex: 1, justifyContent: "center", backgroundColor: colors.ground }}>
          <LoadingState />
        </View>
      );
    case "saveFailed":
      return (
        <View style={{ flex: 1, justifyContent: "center", gap: 12, padding: 32, backgroundColor: colors.ground }}>
          <Text style={[typography.heading(22), { textAlign: "center" }]}>Couldn&apos;t save</Text>
          <Text style={{ color: colors.muted, fontSize: 15, textAlign: "center", lineHeight: 21 }}>{step.message}</Text>
          <WideButton title="Try again" tone="raised" symbol="arrow.clockwise" onPress={() => void save(step.outcome, step.then)} />
          <WideButton title="Leave without saving" tone="bad" onPress={leave} />
        </View>
      );
    case "summary":
      return <ProgramSummary name={name} exercises={exercises} entries={entries} isStopped={step.isStopped} />;
  }
}

/** Before each exercise: what comes next, drawn big, and the results so far; Start plays the count-in. */
function NextUp({
  name,
  exercise,
  number,
  count,
  entries,
  onStart,
  onAskStop,
}: {
  name: string;
  exercise: Exercise;
  number: number;
  count: number;
  entries: HistoryEntry[];
  onStart: () => void;
  onAskStop: () => void;
}) {
  const insets = useSafeAreaInsets();
  const target = targetLine(exercise);
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground, paddingTop: insets.top + 6 }}>
      <View style={styles.top}>
        <RoundButton symbol="xmark" label="Stop program" size={40} onPress={onAskStop} />
        <Text numberOfLines={1} style={[typography.label, { flex: 1, textAlign: "center" }]}>
          {name}
        </Text>
        <View style={{ width: 40 }} />
      </View>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 12, paddingBottom: 140, gap: 20 }}>
        <View style={{ gap: 6 }}>
          <Text style={[typography.label, { color: colors.accent }]}>
            Next up · {number}/{count}
          </Text>
          <Text accessibilityRole="header" numberOfLines={3} style={typography.heading(38)}>
            {exercise.name}
          </Text>
          <Text style={[typography.number(13), { color: colors.muted }]}>
            {settingsLine(exercise)}
            {target ? ` · ${target}` : ""}
          </Text>
        </View>
        <BigFace exercise={exercise} />
        {entries.length > 0 && (
          <View style={{ gap: 4 }}>
            <Text style={typography.label}>So far</Text>
            {entries.map((entry) => (
              <View key={entry.id} testID="so-far-row" style={styles.result}>
                <Text numberOfLines={1} style={{ flex: 1, color: colors.muted, fontSize: 14, fontWeight: "700" }}>
                  {entry.exerciseName}
                </Text>
                <Text style={[typography.number(13), { color: colors.muted }]}>{resultLabel(entry)}</Text>
                <ResultMark entry={entry} />
              </View>
            ))}
          </View>
        )}
      </ScrollView>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 12, backgroundColor: colors.ground }}>
        <WideButton title="Start" symbol="play.fill" onPress={onStart} />
      </View>
    </View>
  );
}

/** The end of a program: done or stopped, how many finished and targets hit, and each exercise's result or Not played. */
function ProgramSummary({ name, exercises, entries, isStopped }: { name: string; exercises: Exercise[]; entries: HistoryEntry[]; isStopped: boolean }) {
  const insets = useSafeAreaInsets();
  const finished = entries.filter((entry) => entry.status === "finished").length;
  const withTarget = entries.filter((entry) => entry.hit !== null);
  const hits = withTarget.filter((entry) => entry.hit).length;
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground, paddingTop: insets.top + 20 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140, gap: 18 }}>
        <Text style={[typography.label, { color: colors.accent }]}>{isStopped ? "Program stopped" : "Program done"}</Text>
        <Text accessibilityRole="header" numberOfLines={3} style={typography.heading(38)}>
          {name}
        </Text>
        <View style={{ flexDirection: "row", gap: 24 }}>
          <View testID="finished">
            <Text style={typography.number(40)}>
              {finished}/{exercises.length}
            </Text>
            <Text style={typography.label}>Finished</Text>
          </View>
          {withTarget.length > 0 && (
            <View testID="targets-hit">
              <Text style={[typography.number(40), hits === withTarget.length && { color: colors.good }]}>
                {hits}/{withTarget.length}
              </Text>
              <Text style={typography.label}>Targets hit</Text>
            </View>
          )}
        </View>
        <View>
          {entries.map((entry, index) => (
            <View key={entry.id} testID={`summary-row-${index + 1}`} style={[styles.result, { paddingVertical: 14 }]}>
              <Text style={[typography.number(13), { color: colors.muted, width: 24 }]}>{String(index + 1).padStart(2, "0")}</Text>
              <Text numberOfLines={2} style={{ flex: 1, color: colors.text, fontSize: 16, fontWeight: "800" }}>
                {entry.exerciseName}
              </Text>
              <Text style={[typography.number(14), { color: resultColor(entry) }]}>{resultLabel(entry)}</Text>
              <ResultMark entry={entry} />
            </View>
          ))}
          {exercises.slice(entries.length).map((exercise, index) => (
            <View key={`not-played-${index}`} testID={`summary-row-${entries.length + index + 1}`} style={[styles.result, { paddingVertical: 14 }]}>
              <Text style={[typography.number(13), { color: colors.muted, width: 24 }]}>{String(entries.length + index + 1).padStart(2, "0")}</Text>
              <Text numberOfLines={2} style={{ flex: 1, color: colors.muted, fontSize: 16, fontWeight: "700" }}>
                {exercise.name}
              </Text>
              <Text style={[typography.number(13), { color: colors.muted }]}>Not played</Text>
            </View>
          ))}
        </View>
        <Text style={{ color: colors.muted, fontSize: 14 }}>Everything above is saved in History.</Text>
      </ScrollView>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 12, backgroundColor: colors.ground }}>
        <WideButton title="Done" onPress={leave} />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 6 },
  result: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 10, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
});
