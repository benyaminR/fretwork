// One exercise: the kind as the title, its name, the exercise drawn big, the grid of its settings, its past results,
// and Play at the bottom, which runs it on its own.
import { exerciseKindNames, songs, type Exercise } from "@fretwork/shared";
import { router, useLocalSearchParams } from "expo-router";
import { useCallback } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { getExercise, listHistory } from "../../api/client";
import { colors, typography } from "../../theme";
import { BigFace } from "../../components/exercise-face";
import { exerciseFacts } from "./exercise-text";
import { EmptyState, ErrorState, LoadingState } from "../../components/list-state";
import { ResultMark } from "../../components/result-mark";
import { RoundButton } from "../../components/round-button";
import { TopBar } from "../../components/top-bar";
import { useLoaded } from "./use-loaded";
import { dayLabel, timeLabel } from "../../lib/played-at";
import { programLabel, resultLabel } from "../../lib/result-text";
import { WideButton } from "../../components/wide-button";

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
      {exercise && <PlayBar exercise={exercise} />}
    </View>
  );
}

function PlayBar({ exercise }: { exercise: Exercise }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 12, backgroundColor: colors.ground }}>
      <WideButton title="Play" symbol="play.fill" onPress={() => router.push(`/run/${exercise.id}`)} />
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
      <PastResults exerciseId={exercise.id} />
    </ScrollView>
  );
}

/** The exercise's own entries of the practice history, newest first; they can't be changed here either. */
function PastResults({ exerciseId }: { exerciseId: number }) {
  const { loaded, retry } = useLoaded(useCallback(() => listHistory(exerciseId), [exerciseId]));
  const now = new Date();
  return (
    <View style={{ gap: 8 }}>
      <Text style={typography.label}>Past results</Text>
      {loaded.status === "loading" && <LoadingState />}
      {loaded.status === "failed" && <ErrorState message={loaded.message} onRetry={retry} />}
      {loaded.status === "loaded" && loaded.data.length === 0 && <Text style={{ color: colors.muted, fontSize: 15 }}>Nothing yet. Play it once and the result shows up here.</Text>}
      {loaded.status === "loaded" &&
        loaded.data.map((entry) => (
          <View key={entry.id} testID={`past-result-${entry.id}`} style={{ flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line }}>
            <Text style={[typography.number(12), { color: colors.muted, width: 92 }]}>{`${dayLabel(entry.playedAt, now)}\n${timeLabel(entry.playedAt)}`}</Text>
            <Text numberOfLines={1} style={{ flex: 1, color: colors.muted, fontSize: 13, fontWeight: "600" }}>
              {programLabel(entry)}
            </Text>
            <Text style={[typography.number(14), { color: entry.status === "finished" ? colors.text : colors.muted }]}>{resultLabel(entry)}</Text>
            <ResultMark entry={entry} />
          </View>
        ))}
    </View>
  );
}
