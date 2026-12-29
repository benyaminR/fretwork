// The summary at the end of a run on its own: what was saved, finished and targets hit, the exercise's row with its
// result and a mark, and Done.
import type { HistoryEntry } from "@fretwork/shared";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, typography } from "../../theme";
import { WideButton } from "../../components/wide-button";
import { resultLabel } from "./run-text";

export function SummaryStep({ entry, onDone }: { entry: HistoryEntry; onDone: () => void }) {
  const insets = useSafeAreaInsets();
  const isFinished = entry.status === "finished";
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground, paddingTop: insets.top + 20 }}>
      <ScrollView contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140, gap: 18 }}>
        <Text style={[typography.label, { color: colors.accent }]}>Saved</Text>
        <Text accessibilityRole="header" numberOfLines={3} style={typography.heading(38)}>
          {entry.exerciseName}
        </Text>
        <View style={{ flexDirection: "row", gap: 24 }}>
          <View testID="finished">
            <Text style={typography.number(40)}>{isFinished ? 1 : 0}/1</Text>
            <Text style={typography.label}>Finished</Text>
          </View>
          {entry.target !== null && (
            <View testID="targets-hit">
              <Text style={[typography.number(40), entry.hit && { color: colors.good }]}>{entry.hit ? 1 : 0}/1</Text>
              <Text style={typography.label}>Targets hit</Text>
            </View>
          )}
        </View>
        <View testID="summary-row-1" style={styles.row}>
          <Text style={[typography.number(13), { color: colors.muted, width: 24 }]}>01</Text>
          <Text numberOfLines={2} style={{ flex: 1, color: colors.text, fontSize: 16, fontWeight: "800" }}>
            {entry.exerciseName}
          </Text>
          <Text style={[typography.number(14), { color: !isFinished ? colors.muted : entry.hit === false ? colors.bad : colors.text }]}>{resultLabel(entry)}</Text>
          <Mark entry={entry} />
        </View>
        <Text style={{ color: colors.muted, fontSize: 14 }}>Everything above is saved in History.</Text>
      </ScrollView>
      <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, paddingHorizontal: 20, paddingTop: 10, paddingBottom: insets.bottom + 12, backgroundColor: colors.ground }}>
        <WideButton title="Done" onPress={onDone} />
      </View>
    </View>
  );
}

/** A result's mark: stopped or skipped, the target missed, or done and hit. */
export function Mark({ entry }: { entry: Pick<HistoryEntry, "status" | "hit" | "result"> }) {
  const [symbol, color, label]: [SymbolViewProps["name"], string, string] =
    entry.status === "stopped"
      ? ["stop.circle", colors.muted, "Stopped"]
      : entry.status === "skipped"
        ? ["forward.end", colors.muted, "Skipped"]
        : entry.hit === false
          ? ["xmark.circle.fill", colors.bad, "Target missed"]
          : ["checkmark.circle.fill", colors.good, entry.hit ? "Target hit" : "Done"];
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={label}>
      <SymbolView name={symbol} size={18} tintColor={color} />
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", alignItems: "center", gap: 10, paddingVertical: 14, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
});
