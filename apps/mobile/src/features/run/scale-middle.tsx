// A scale run's middle: the root huge with the scale type, the fretboard box with the last note heard lit, and the
// notes heard as chips, newest first: green in the scale, red marked OUT when not; no note is lit during a count-in.
// Without detection (off, or the mic refused) the box shows alone.
import { scaleTypeShapes, type Exercise } from "@fretwork/shared";
import { ScrollView, Text, View, useWindowDimensions } from "react-native";
import { Fretboard } from "../../components/fretboard";
import { colors, typography } from "../../theme";
import type { NoteHeard } from "./use-notes-heard";

export function ScaleMiddle({
  exercise,
  notes,
  isChecking,
  isCountIn,
}: {
  exercise: Extract<Exercise, { kind: "scale" }>;
  notes: NoteHeard[];
  isChecking: boolean;
  isCountIn: boolean;
}) {
  const { width } = useWindowDimensions();
  const last = isChecking && !isCountIn ? notes[0] : undefined;
  return (
    <View style={{ gap: 18 }}>
      <View style={{ flexDirection: "row", alignItems: "baseline", gap: 10 }}>
        <Text style={[typography.heading(72), { color: colors.accent, lineHeight: 76 }]}>{exercise.root}</Text>
        <Text style={typography.heading(24)}>{scaleTypeShapes[exercise.scaleType].name}</Text>
      </View>
      <Fretboard root={exercise.root} scaleType={exercise.scaleType} width={width - 40} lit={last} />
      {isChecking ? (
        <View style={{ gap: 8 }}>
          <Text style={typography.label}>Notes heard · newest first</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>
            {notes.length === 0 && <Text style={{ color: colors.muted, fontSize: 15 }}>Play a note…</Text>}
            {notes.map((heard, index) => (
              <View
                key={heard.key}
                testID={`note-chip-${index}`}
                style={{
                  minWidth: 48,
                  height: 56,
                  borderRadius: 14,
                  alignItems: "center",
                  justifyContent: "center",
                  paddingHorizontal: 8,
                  backgroundColor: heard.isInScale ? colors.good : colors.bad,
                  opacity: 1 - index * 0.1,
                }}
              >
                <Text style={{ color: colors.ground, fontSize: index === 0 ? 24 : 18, fontWeight: "900" }}>{heard.note}</Text>
                {!heard.isInScale && <Text style={[typography.label, { color: colors.ground, fontSize: 9 }]}>OUT</Text>}
              </View>
            ))}
          </ScrollView>
        </View>
      ) : (
        <Text style={typography.label}>Up and down the box, one note per click</Text>
      )}
    </View>
  );
}
