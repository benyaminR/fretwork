// One five-fret box of a scale, seen from above with the low E string at the bottom: every note of the scale as a
// dot, the root notes filled with the accent. A note just heard lights green where it is in the box, or red when it
// is out of the scale.
import { noteNames, openStrings, scaleBox, scaleName, type NoteName, type ScaleType } from "@fretwork/shared";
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

/** Where `note` is on each string, from fret `from` to fret `to`. */
function placesOf(note: NoteName, from: number, to: number) {
  return openStrings.flatMap((open, string) =>
    Array.from({ length: to - from + 1 }, (_, index) => from + index)
      .filter((fret) => noteNames[(open + fret) % 12] === note)
      .map((fret) => ({ string, fret })),
  );
}

export function Fretboard({ root, scaleType, width, lit }: { root: NoteName; scaleType: ScaleType; width: number; lit?: LitNote }) {
  const box = scaleBox(root, scaleType);
  const isLit = (note: NoteName) => lit?.isInScale === true && lit.note === note;
  const outOfScale = lit && !lit.isInScale ? placesOf(lit.note, box.from, box.to) : [];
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
        {box.dots.map((dot) => (
          <Circle
            key={`d${dot.string}-${dot.fret}`}
            cx={x(dot.fret)}
            cy={y(dot.string)}
            r={9}
            fill={isLit(dot.note) ? colors.good : dot.isRoot ? colors.accent : colors.card}
            stroke={isLit(dot.note) ? colors.good : dot.isRoot ? colors.accent : colors.text}
            strokeWidth={1.5}
          />
        ))}
        {box.dots.map((dot) => (
          <SvgText key={`t${dot.string}-${dot.fret}`} x={x(dot.fret)} y={y(dot.string) + 3.5} fontSize={9} fontWeight="700" fill={isLit(dot.note) || dot.isRoot ? colors.onAccent : colors.text} textAnchor="middle">
            {dot.note}
          </SvgText>
        ))}
        {outOfScale.map((place) => (
          <Circle key={`o${place.string}-${place.fret}`} cx={x(place.fret)} cy={y(place.string)} r={9} fill={colors.bad} stroke={colors.bad} strokeWidth={1.5} />
        ))}
        {outOfScale.map((place) => (
          <SvgText key={`p${place.string}-${place.fret}`} x={x(place.fret)} y={y(place.string) + 3.5} fontSize={9} fontWeight="700" fill={colors.ground} textAnchor="middle">
            {lit?.note}
          </SvgText>
        ))}
      </Svg>
    </View>
  );
}
