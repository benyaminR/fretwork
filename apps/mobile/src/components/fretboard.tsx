// One five-fret box of a scale, seen from above with the low E string at the bottom: every note of the scale as a
// dot, the root notes filled with the accent. A note just heard lights green where it is in the box, or red when it
// is out of the scale.
import { notePlaces, scaleBox, scaleName, type NoteName, type ScaleType } from "@fretwork/shared";
import { Fragment } from "react";
import { View } from "react-native";
import Svg, { Circle, Line, Text as SvgText } from "react-native-svg";
import { colors, mono } from "../theme";

const strings = [0, 1, 2, 3, 4, 5];
const left = 26;
const right = 10;
const top = 12;
const stringGap = 24;
const height = top * 2 + stringGap * 5 + 16;

/** A note just heard, and whether it is in the scale. */
export interface LitNote {
  note: NoteName;
  isInScale: boolean;
}

/** How a dot is drawn: its fill, its ring and the colour of its note. */
const dotLooks = {
  plain: { fill: colors.card, stroke: colors.text, text: colors.text },
  root: { fill: colors.accent, stroke: colors.accent, text: colors.onAccent },
  inScale: { fill: colors.good, stroke: colors.good, text: colors.onAccent },
  outOfScale: { fill: colors.bad, stroke: colors.bad, text: colors.onAccent },
};

export function Fretboard({ root, scaleType, width, lit }: { root: NoteName; scaleType: ScaleType; width: number; lit?: LitNote }) {
  const box = scaleBox(root, scaleType);
  const isLit = (note: NoteName) => lit?.isInScale === true && lit.note === note;
  const dots = [
    ...box.dots.map((dot) => ({ ...dot, looks: isLit(dot.note) ? dotLooks.inScale : dot.isRoot ? dotLooks.root : dotLooks.plain })),
    ...(lit && !lit.isInScale ? notePlaces(lit.note, box.from, box.to).map((place) => ({ ...place, note: lit.note, looks: dotLooks.outOfScale })) : []),
  ];
  const heard = lit ? `, hearing ${lit.note}, ${lit.isInScale ? "in the scale" : "out of the scale"}` : "";
  // Open strings sit left of the nut, so the first column is fret 1 at the least.
  const first = Math.max(box.from, 1);
  const columns = box.to - first + 1;
  const fretWidth = (width - left - right) / columns;
  const y = (string: number) => top + (5 - string) * stringGap;
  const x = (fret: number) => (fret === 0 ? left - 13 : left + (fret - first + 0.5) * fretWidth);
  return (
    <View accessible accessibilityRole="image" accessibilityLabel={`${scaleName(root, scaleType)}, frets ${box.from} to ${box.to}${heard}`}>
      <Svg width={width} height={height}>
        {Array.from({ length: columns + 1 }, (_, column) => (
          <Line key={`f${column}`} x1={left + column * fretWidth} x2={left + column * fretWidth} y1={y(5)} y2={y(0)} stroke={colors.line} strokeWidth={column === 0 && first === 1 ? 4 : 1.5} />
        ))}
        {strings.map((string) => (
          <Line key={`s${string}`} x1={left} x2={left + columns * fretWidth} y1={y(string)} y2={y(string)} stroke={colors.muted} strokeWidth={0.8 + (5 - string) * 0.25} />
        ))}
        {Array.from({ length: columns }, (_, column) => (
          <SvgText key={`n${column}`} x={left + (column + 0.5) * fretWidth} y={height - 2} fontSize={11} fontFamily={mono} fill={colors.muted} textAnchor="middle">
            {first + column}
          </SvgText>
        ))}
        {dots.map((dot) => (
          <Fragment key={`${dot.string}-${dot.fret}`}>
            <Circle cx={x(dot.fret)} cy={y(dot.string)} r={9} fill={dot.looks.fill} stroke={dot.looks.stroke} strokeWidth={1.5} />
            <SvgText x={x(dot.fret)} y={y(dot.string) + 3.5} fontSize={9} fontWeight="700" fill={dot.looks.text} textAnchor="middle">
              {dot.note}
            </SvgText>
          </Fragment>
        ))}
      </Svg>
    </View>
  );
}
