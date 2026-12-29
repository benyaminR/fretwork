// One exercise of the library as a tile: its face, its name when the face doesn't say it, its time and tempo, and
// its target. Tapping it opens the exercise.
import type { Exercise } from "@fretwork/shared";
import { router } from "expo-router";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { colors, typography } from "../../theme";
import { TileFace } from "./exercise-face";
import { hasOwnName, settingsLine, targetLine } from "./exercise-text";

export function ExerciseTile({ exercise, width }: { exercise: Exercise; width: number }) {
  const target = targetLine(exercise);
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={exercise.name}
      onPress={() => router.push(`/exercise/${exercise.id}`)}
      style={({ pressed }) => ({
        width,
        borderRadius: 22,
        padding: 14,
        gap: 12,
        backgroundColor: colors.card,
        borderWidth: StyleSheet.hairlineWidth,
        borderColor: colors.line,
        transform: [{ scale: pressed ? 0.97 : 1 }],
      })}
    >
      <TileFace exercise={exercise} width={width - 28} />
      <View style={{ gap: 3 }}>
        {hasOwnName(exercise) && (
          <Text numberOfLines={2} style={{ color: colors.text, fontSize: 14, fontWeight: "800" }}>
            {exercise.name}
          </Text>
        )}
        <Text numberOfLines={1} style={[typography.number(11), { color: colors.muted }]}>
          {settingsLine(exercise)}
        </Text>
        {target && (
          <Text numberOfLines={1} style={[typography.number(11), { color: colors.muted }]}>
            {target}
          </Text>
        )}
      </View>
    </Pressable>
  );
}
