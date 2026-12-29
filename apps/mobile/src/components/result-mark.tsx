// A result's mark, on the summary, in History and in an exercise's past results: stopped or skipped, the target
// missed, or done and hit.
import type { HistoryEntry } from "@fretwork/shared";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { View } from "react-native";
import { colors } from "../theme";

export function ResultMark({ entry }: { entry: Pick<HistoryEntry, "status" | "hit" | "result"> }) {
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
