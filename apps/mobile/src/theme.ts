// The Stage design in its Amber theme: the colours and the type every screen uses.
import { Platform, type TextStyle } from "react-native";

export const colors = {
  ground: "#0E0D0B",
  /** The ground, nearly opaque: the dim layer over a paused run. */
  scrim: "#0E0D0BF5",
  card: "#1A1815",
  raised: "#24211C",
  line: "#34302A",
  text: "#F6F1E7",
  muted: "#A89F8D",
  accent: "#FFB000",
  onAccent: "#1A1200",
  accentSoft: "#3A2C0A",
  good: "#6EE7A0",
  bad: "#FF7A7A",
} as const;

/** Menlo, for times, tempos, counts and cents. */
export const mono = Platform.select({ ios: "Menlo", default: "monospace" });

export const typography = {
  /** A heavy, tight heading, at any size. */
  heading: (size = 34): TextStyle => ({
    color: colors.text,
    fontSize: size,
    fontWeight: "900",
    letterSpacing: -size * 0.03,
    lineHeight: size * 1.08,
  }),
  /** The small, wide-spaced uppercase label. */
  label: {
    color: colors.muted,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.2,
    textTransform: "uppercase",
  } satisfies TextStyle,
  /** A number: a time, a tempo, a count or cents. */
  number: (size = 15): TextStyle => ({
    color: colors.text,
    fontSize: size,
    fontFamily: mono,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  }),
  body: { color: colors.text, fontSize: 17, fontWeight: "600" } satisfies TextStyle,
};
