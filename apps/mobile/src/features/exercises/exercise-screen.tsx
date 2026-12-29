// One exercise: the kind as the title, its name, the exercise drawn big, and the grid of its settings.
import { exerciseKindNames, songs, type Exercise } from "@fretwork/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { getExercise } from "../../api/client";
import { colors, typography } from "../../theme";
import { BigFace } from "./exercise-face";
import { exerciseFacts } from "./exercise-text";
import { EmptyState, ErrorState, LoadingState } from "./list-state";
import { RoundButton } from "./round-button";
import { TopBar } from "./top-bar";
import { useLoaded } from "./use-loaded";

export function ExerciseScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { loaded, retry } = useLoaded(useCallback(() => getExercise(Number(id)), [id]));
  const exercise = loaded.status === "loaded" ? loaded.data : undefined;
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <TopBar
        title={exercise ? exerciseKindNames[exercise.kind] : "Exercise"}
        onBack={() => router.back()}
        right={exercise && <RoundButton symbol="pencil" label="Edit" size={40} onPress={() => router.push({ pathname: "/edit-exercise", params: { id: exercise.id } })} />}
      />
      {loaded.status === "loading" && <LoadingState />}
      {loaded.status === "failed" &&
        (loaded.isMissing ? (
          <EmptyState title="Exercise not found" text="It may have been deleted. Its past results are still in History." />
        ) : (
          <ErrorState message={loaded.message} onRetry={retry} />
        ))}
      {exercise && <Details exercise={exercise} />}
    </View>
  );
}

function Details({ exercise }: { exercise: Exercise }) {
  const song = exercise.kind === "playAlong" ? songs[exercise.songId] : undefined;
  return (
    <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 120, gap: 22 }}>
      <View style={{ gap: 4 }}>
        <Text accessibilityRole="header" numberOfLines={3} style={typography.heading(34)}>
          {exercise.name}
        </Text>
        {song && (
          <Text style={{ color: colors.muted, fontSize: 16, fontWeight: "700" }}>
            {song.artist}
            {song.capo ? ` · capo ${song.capo}` : ""}
          </Text>
        )}
      </View>
      <BigFace exercise={exercise} />
      <View style={{ flexDirection: "row", flexWrap: "wrap", borderTopWidth: StyleSheet.hairlineWidth, borderColor: colors.line }}>
        {exerciseFacts(exercise).map(([label, value]) => (
          <View key={label} testID={`fact-${label}`} style={{ width: "50%", paddingVertical: 12, paddingRight: 8, gap: 4, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line }}>
            <Text style={typography.label}>{label}</Text>
            <Text numberOfLines={2} style={typography.number(14)}>
              {value}
            </Text>
          </View>
        ))}
      </View>
    </ScrollView>
  );
}
