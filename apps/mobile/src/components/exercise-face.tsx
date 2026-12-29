// What an exercise asks you to play: drawn small on its tile, or big on its screen.
import { playAlongSeconds, songChords, songs, scaleTypeShapes, type Exercise } from "@fretwork/shared";
import { Text, View, useWindowDimensions } from "react-native";
import { ChordDiagram } from "./chord-diagram";
import { colors, typography } from "../theme";
import { clock } from "../lib/clock";
import { Fretboard } from "./fretboard";

/** The tile's face, `width` wide. */
export function TileFace({ exercise, width }: { exercise: Exercise; width: number }) {
  const faceStyle = { height: width * 0.62, justifyContent: "flex-end" } as const;
  switch (exercise.kind) {
    case "chordChanges":
      return (
        <View style={{ flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" }}>
          {[exercise.chordA, exercise.chordB].map((chord) => (
            <View key={chord} style={{ alignItems: "center" }}>
              <Text style={typography.heading(20)}>{chord}</Text>
              <ChordDiagram name={chord} width={width * 0.46} />
            </View>
          ))}
        </View>
      );
    case "scale":
      return (
        <View style={faceStyle}>
          <Text style={[typography.heading(64), { color: colors.accent, lineHeight: 66 }]}>{exercise.root}</Text>
          <Text numberOfLines={1} style={{ color: colors.text, fontSize: 15, fontWeight: "800" }}>
            {scaleTypeShapes[exercise.scaleType].name}
          </Text>
        </View>
      );
    case "playAlong": {
      const song = songs[exercise.songId];
      return (
        <View style={[faceStyle, { gap: 2 }]}>
          <Text numberOfLines={3} style={typography.heading(22)}>
            {song.title}
          </Text>
          <Text numberOfLines={1} style={{ color: colors.muted, fontSize: 14, fontWeight: "600" }}>
            {song.artist}
          </Text>
        </View>
      );
    }
    case "custom":
      return (
        <View style={faceStyle}>
          <Text numberOfLines={4} style={typography.heading(21)}>
            {exercise.name}
          </Text>
        </View>
      );
  }
}

/** The exercise drawn big: two chord diagrams, the scale's box, the song's chords, or the exercise's note. */
export function BigFace({ exercise }: { exercise: Exercise }) {
  const { width } = useWindowDimensions();
  switch (exercise.kind) {
    case "chordChanges":
      return (
        <View style={{ flexDirection: "row", justifyContent: "space-around", alignItems: "flex-end" }}>
          {[exercise.chordA, exercise.chordB].map((chord) => (
            <View key={chord} style={{ alignItems: "center", gap: 4 }}>
              <Text style={typography.heading(44)}>{chord}</Text>
              <ChordDiagram name={chord} width={width * 0.38} />
            </View>
          ))}
        </View>
      );
    case "scale":
      return (
        <View style={{ alignItems: "center", gap: 8 }}>
          <Fretboard root={exercise.root} scaleType={exercise.scaleType} width={width - 40} />
          <Text style={typography.label}>Filled dots are the root, {exercise.root}</Text>
        </View>
      );
    case "playAlong": {
      const song = songs[exercise.songId];
      return (
        <View style={{ gap: 12 }}>
          <View style={{ flexDirection: "row", flexWrap: "wrap", justifyContent: "center", gap: 6 }}>
            {songChords(song).slice(0, 4).map((chord) => (
              <View key={chord} style={{ alignItems: "center" }}>
                <Text style={{ color: colors.text, fontSize: 17, fontWeight: "900" }}>{chord}</Text>
                <ChordDiagram name={chord} width={Math.min(84, (width - 64) / 4)} />
              </View>
            ))}
          </View>
          <Text style={[typography.number(13), { color: colors.muted, textAlign: "center" }]}>
            {song.bpm} BPM · {song.capo ? `capo ${song.capo}` : "no capo"} · {song.bars.length} bars · {clock(playAlongSeconds(song, 100))}
          </Text>
        </View>
      );
    }
    case "custom":
      return <Text style={{ color: colors.text, fontSize: 24, fontWeight: "700", lineHeight: 31, letterSpacing: -0.4 }}>{exercise.note || "No note for this exercise."}</Text>;
  }
}
