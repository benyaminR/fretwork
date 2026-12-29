// The Programs side of the Exercises screen: a row per program with its name, how many exercises and how long, their
// names and a large ▶ that starts it; tapping a row opens the program; New program at the end.
import type { Exercise, Program } from "@fretwork/shared";
import { router } from "expo-router";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { listExercises, listPrograms } from "../../api/client";
import { EmptyState, ErrorState, LoadingState } from "../../components/list-state";
import { RoundButton } from "../../components/round-button";
import { WideButton } from "../../components/wide-button";
import { colors, typography } from "../../theme";
import { useLoaded } from "../exercises/use-loaded";
import { programLine } from "./program-time";

const openNew = () => router.push("/program/new");

/** The exercises of a program, in order, from the library. */
export const exercisesOf = (program: Pick<Program, "exerciseIds">, library: readonly Exercise[]) =>
  program.exerciseIds.map((id) => library.find((exercise) => exercise.id === id)).filter((exercise): exercise is Exercise => exercise !== undefined);

const loadProgramsAndLibrary = () => Promise.all([listPrograms(), listExercises()]);

export function ProgramsList() {
  const { loaded, retry } = useLoaded(loadProgramsAndLibrary, { reloadsAfterChanges: true });
  if (loaded.status === "loading") return <LoadingState />;
  if (loaded.status === "failed") return <ErrorState message={loaded.message} onRetry={retry} />;
  const [programs, library] = loaded.data;
  if (programs.length === 0)
    return (
      <EmptyState title="No programs yet" text="A program plays exercises in order. Make one and add exercises from your library.">
        <WideButton title="New program" symbol="plus" onPress={openNew} />
      </EmptyState>
    );
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingTop: 6, paddingBottom: 140, gap: 10 }}>
      {programs.map((program) => (
        <ProgramRow key={program.id} program={program} exercises={exercisesOf(program, library)} />
      ))}
      <View style={{ paddingTop: 8 }}>
        <WideButton title="New program" tone="raised" symbol="plus" onPress={openNew} />
      </View>
    </ScrollView>
  );
}

function ProgramRow({ program, exercises }: { program: Program; exercises: Exercise[] }) {
  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => router.push(`/program/${program.id}`)}
      style={({ pressed }) => [styles.row, { transform: [{ scale: pressed ? 0.98 : 1 }] }]}
    >
      <View style={{ flex: 1, gap: 6 }}>
        <Text numberOfLines={2} style={typography.heading(21)}>
          {program.name}
        </Text>
        <Text style={[typography.number(12), { color: colors.muted }]}>{programLine(exercises)}</Text>
        <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 13, fontWeight: "600" }}>
          {exercises.map((exercise) => exercise.name).join("  ·  ") || "Empty: tap to add exercises"}
        </Text>
      </View>
      <RoundButton
        symbol="play.fill"
        label={`Play ${program.name}`}
        tone="accent"
        size={52}
        onPress={() => exercises.length > 0 && router.push(`/run/program/${program.id}`)}
      />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
    borderRadius: 22,
    padding: 16,
    backgroundColor: colors.card,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.line,
  },
});
