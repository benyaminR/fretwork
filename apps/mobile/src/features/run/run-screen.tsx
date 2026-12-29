// Running one exercise on its own: the count-in and the timer with the metronome, then the end step when it asks for
// a count, and the summary of what was saved to the practice history. Done goes back to where the run started.
import { runTiming, type Exercise, type HistoryEntry, type HistoryEntryRequest } from "@fretwork/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback, useRef, useState } from "react";
import { Alert, Text, View } from "react-native";
import { getExercise, saveHistoryEntry } from "../../api/client";
import { colors, typography } from "../../theme";
import { EmptyState, ErrorState, LoadingState } from "../../components/list-state";
import { TopBar } from "../../components/top-bar";
import { useLoaded } from "../exercises/use-loaded";
import { WideButton } from "../../components/wide-button";
import { EndStep } from "./end-step";
import { PlayingStep } from "./playing-step";
import { asksCount } from "./run-text";
import { SummaryStep } from "./summary-step";

type Outcome = Pick<HistoryEntryRequest, "status" | "result">;

type Step =
  | { name: "playing" }
  | { name: "endStep"; heardChanges: number | null }
  | { name: "saving" }
  | { name: "saved"; entry: HistoryEntry }
  | { name: "saveFailed"; outcome: Outcome; message: string };

/** Back to where the run started; home when it was opened by itself. */
const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));

export function RunScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { loaded, retry } = useLoaded(useCallback(() => getExercise(Number(id)), [id]));
  if (loaded.status === "loaded") return <Run exercise={loaded.data} />;
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <TopBar isClose onBack={leave} />
      {loaded.status === "loading" && <LoadingState />}
      {loaded.status === "failed" &&
        (loaded.isMissing ? <EmptyState title="Exercise not found" text="It may have been deleted." /> : <ErrorState message={loaded.message} onRetry={retry} />)}
    </View>
  );
}

function Run({ exercise }: { exercise: Exercise }) {
  const [step, setStep] = useState<Step>({ name: "playing" });
  // One entry per run: a Stop question still open when the time ran out and the end was saved saves nothing more.
  const isSaving = useRef(false);

  const save = async (outcome: Outcome) => {
    if (isSaving.current) return;
    isSaving.current = true;
    setStep({ name: "saving" });
    try {
      setStep({ name: "saved", entry: await saveHistoryEntry({ exerciseId: exercise.id, programName: null, ...outcome }) });
    } catch (error) {
      isSaving.current = false;
      setStep({ name: "saveFailed", outcome, message: (error as Error).message });
    }
  };

  const askStop = () =>
    Alert.alert("Stop exercise?", "It's saved as stopped.", [
      { text: "Keep playing", style: "cancel" },
      {
        text: "Stop",
        style: "destructive",
        onPress: () => void save({ status: "stopped", result: null }),
      },
    ]);

  switch (step.name) {
    case "playing":
      return (
        <PlayingStep
          exercise={exercise}
          {...runTiming(exercise)}
          onAskStop={askStop}
          onTimeUp={(heardChanges) => (asksCount(exercise) ? setStep({ name: "endStep", heardChanges }) : void save({ status: "finished", result: "done" }))}
        />
      );
    case "endStep":
      return <EndStep exercise={exercise} heardChanges={step.heardChanges} onSave={(count) => void save({ status: "finished", result: count })} onAskStop={askStop} />;
    case "saving":
      return (
        <View style={{ flex: 1, justifyContent: "center", backgroundColor: colors.ground }}>
          <LoadingState />
        </View>
      );
    case "saved":
      return <SummaryStep entry={step.entry} onDone={leave} />;
    case "saveFailed":
      return (
        <View style={{ flex: 1, justifyContent: "center", gap: 12, padding: 32, backgroundColor: colors.ground }}>
          <Text style={[typography.heading(22), { textAlign: "center" }]}>Couldn&apos;t save</Text>
          <Text style={{ color: colors.muted, fontSize: 15, textAlign: "center", lineHeight: 21 }}>{step.message}</Text>
          <WideButton title="Try again" tone="raised" symbol="arrow.clockwise" onPress={() => void save(step.outcome)} />
          <WideButton title="Leave without saving" tone="bad" onPress={leave} />
        </View>
      );
  }
}
