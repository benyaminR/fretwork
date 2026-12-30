// A chord box from the built-in chord shapes: six strings, four frets, dots, × and ○ above, a barre where there is one.
import { chordShapes, type ChordName } from "@fretwork/shared";
import { View } from "react-native";
import Svg, { Circle, Line, Rect, Text as SvgText } from "react-native-svg";
import { colors } from "../theme";

const strings = [0, 1, 2, 3, 4, 5];

/** `isStrong` draws the dots in the accent colour. */
export function ChordDiagram({ name, width = 96, isStrong = false }: { name: ChordName; width?: number; isStrong?: boolean }) {
  const shape = chordShapes[name];
  const fretted = shape.frets.filter((fret) => fret > 0);
  const base = Math.max(...fretted) <= 4 ? 1 : Math.min(...fretted);
  const pad = width * 0.14;
  const gap = (width - pad * 2) / 5;
  const top = width * 0.22;
  const fretGap = gap * 1.25;
  const height = top + fretGap * 4 + width * 0.08;
  const ink = isStrong ? colors.accent : colors.text;
  const x = (string: number) => pad + string * gap;
  const y = (fret: number) => top + (fret - base + 0.5) * fretGap;
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${name} chord`}>
      <Svg width={width} height={height}>
        {base === 1 ? (
          <Rect x={pad - 1} y={top - 3} width={gap * 5 + 2} height={4} fill={colors.text} />
        ) : (
          <SvgText x={pad - 6} y={top + fretGap * 0.6} fontSize={width * 0.1} fill={colors.muted} textAnchor="end">
            {base}
          </SvgText>
        )}
        {[1, 2, 3, 4].map((fret) => (
          <Line key={`f${fret}`} x1={pad} x2={pad + gap * 5} y1={top + fret * fretGap} y2={top + fret * fretGap} stroke={colors.line} strokeWidth={1.5} />
        ))}
        {strings.map((string) => (
          <Line key={`s${string}`} x1={x(string)} x2={x(string)} y1={top} y2={top + fretGap * 4} stroke={colors.muted} strokeWidth={1.2} />
        ))}
        {shape.barre !== undefined && <Rect x={x(0) - gap * 0.32} y={y(shape.barre) - gap * 0.32} width={gap * 5.64} height={gap * 0.64} rx={gap * 0.32} fill={ink} />}
        {shape.frets.map((fret, string) =>
          fret === -1 ? (
            <SvgText key={`m${string}`} x={x(string)} y={top - width * 0.06} fontSize={width * 0.12} fill={colors.muted} textAnchor="middle">
              ×
            </SvgText>
          ) : fret === 0 ? (
            <Circle key={`o${string}`} cx={x(string)} cy={top - width * 0.1} r={gap * 0.2} stroke={colors.muted} strokeWidth={1.4} fill="none" />
          ) : (
            <Circle key={`d${string}`} cx={x(string)} cy={y(fret)} r={gap * 0.34} fill={ink} />
          ),
        )}
      </Svg>
    </View>
  );
}
