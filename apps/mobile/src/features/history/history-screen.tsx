// History: every saved entry, newest first, under day headings that stay at the top while scrolling. A row opens its
// exercise, unless the exercise was deleted. Nothing here can be changed.
import type { HistoryEntry } from "@fretwork/shared";
import { router } from "expo-router";
import { Pressable, SectionList, StyleSheet, Text, View } from "react-native";
import { useCallback } from "react";
import { listHistory } from "../../api/client";
import { EmptyState, ErrorState, LoadingState } from "../../components/list-state";
import { ResultMark } from "../../components/result-mark";
import { TopBar } from "../../components/top-bar";
import { colors, typography } from "../../theme";
import { useLoaded } from "../exercises/use-loaded";
import { resultLabel } from "../run/run-text";
import { byDay, timeLabel } from "./history-days";

export function HistoryScreen() {
  const { loaded, retry } = useLoaded(useCallback(() => listHistory(), []));
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <TopBar title="History" onBack={() => router.back()} />
      {loaded.status === "loading" && <LoadingState />}
      {loaded.status === "failed" && <ErrorState message={loaded.message} onRetry={retry} />}
      {loaded.status === "loaded" &&
        (loaded.data.length === 0 ? (
          <EmptyState title="No practice yet" text="Play an exercise or a program. Every finished, skipped or stopped exercise is kept here." />
        ) : (
          <SectionList
            sections={byDay(loaded.data, new Date())}
            keyExtractor={(entry) => String(entry.id)}
            contentContainerStyle={{ paddingHorizontal: 20, paddingBottom: 140 }}
            stickySectionHeadersEnabled
            initialNumToRender={20}
            renderSectionHeader={({ section }) => (
              <View style={{ backgroundColor: colors.ground, paddingTop: 18, paddingBottom: 6 }}>
                <Text testID="history-day" accessibilityRole="header" style={[typography.label, { color: colors.accent }]}>
                  {section.title}
                </Text>
              </View>
            )}
            renderItem={({ item }) => <HistoryRow entry={item} />}
          />
        ))}
    </View>
  );
}

function HistoryRow({ entry }: { entry: HistoryEntry }) {
  const { exerciseId } = entry;
  const content = (
    <>
      <Text style={[typography.number(13), { color: colors.muted, width: 48, paddingTop: 2 }]}>{timeLabel(entry.playedAt)}</Text>
      <View style={{ flex: 1, gap: 3 }}>
        <Text numberOfLines={2} style={{ color: colors.text, fontSize: 16, fontWeight: "800" }}>
          {entry.exerciseName}
        </Text>
        <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 13, fontWeight: "600" }}>
          {entry.programName ?? "On its own"}
        </Text>
        <Text style={[typography.number(11), { color: colors.muted }]}>
          {entry.bpm} BPM{entry.speedPercent === null ? "" : ` · ${entry.speedPercent}%`}
        </Text>
      </View>
      <View style={{ alignItems: "flex-end", gap: 4, maxWidth: 140 }}>
        <ResultMark entry={entry} />
        <Text style={[typography.number(13), { textAlign: "right", color: entry.status !== "finished" ? colors.muted : entry.hit === false ? colors.bad : colors.text }]}>
          {resultLabel(entry)}
        </Text>
      </View>
    </>
  );
  if (exerciseId === null)
    return (
      <View testID={`history-row-${entry.id}`} style={styles.row}>
        {content}
      </View>
    );
  return (
    <Pressable
      testID={`history-row-${entry.id}`}
      accessibilityRole="button"
      onPress={() => router.push(`/exercise/${exerciseId}`)}
      style={({ pressed }) => [styles.row, pressed && { opacity: 0.7 }]}
    >
      {content}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: "row", gap: 12, paddingVertical: 12, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: colors.line },
});
