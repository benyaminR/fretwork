// The middle of a play-along run: the song at its speed, the current chord huge with its diagram, the next one small,
// a strip of the next 8 bars from the one it is on, and the bar number.
import { playAlongBpm, songs, type Exercise } from "@fretwork/shared";
import { StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { ChordDiagram } from "../../components/chord-diagram";
import { colors, typography } from "../../theme";
import { playAlongAt, songSecondsAt } from "./play-along";

export function PlayAlongMiddle({ exercise, elapsed }: { exercise: Extract<Exercise, { kind: "playAlong" }>; elapsed: number }) {
  const { width } = useWindowDimensions();
  const song = songs[exercise.songId];
  const at = playAlongAt(song, songSecondsAt(exercise.speedPercent, elapsed));
  return (
    <View style={{ gap: 16 }}>
      <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 14, fontWeight: "700" }}>
        {`${song.artist}${song.capo ? ` · capo ${song.capo}` : ""} · ${exercise.speedPercent}% · ${playAlongBpm(song, exercise.speedPercent)} BPM`}
      </Text>
      <View style={{ flexDirection: "row", alignItems: "flex-end", gap: 16 }}>
        <View style={{ alignItems: "center" }}>
          <Text testID="current-chord" numberOfLines={1} style={[typography.heading(64), { color: colors.accent, alignSelf: "flex-start" }]}>
            {at.chord}
          </Text>
          <ChordDiagram name={at.chord} width={width * 0.5} isStrong />
        </View>
        <View style={{ flex: 1, alignItems: "center", gap: 2, paddingBottom: 6 }}>
          <Text style={typography.label}>Next</Text>
          <Text testID="next-chord" style={typography.heading(28)}>
            {at.nextChord ?? "End"}
          </Text>
          {at.nextChord && <ChordDiagram name={at.nextChord} width={width * 0.28} />}
        </View>
      </View>
      <View style={{ gap: 8 }}>
        <View testID="bar-strip" style={{ flexDirection: "row", gap: 6 }}>
          {at.upcoming.map((bar, index) => (
            <View key={at.bar + index} testID={`strip-bar-${index}`} style={[styles.bar, { backgroundColor: index === 0 ? colors.accent : colors.raised }]}>
              <Text numberOfLines={1} adjustsFontSizeToFit style={{ color: index === 0 ? colors.onAccent : colors.text, fontSize: 13, fontWeight: "900" }}>
                {bar.join(" ")}
              </Text>
            </View>
          ))}
        </View>
        <Text style={[typography.number(12), { color: colors.muted }]}>
          {`Bar ${at.bar + 1} / ${at.barCount}`}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { flex: 1, height: 40, borderRadius: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 2 },
});
