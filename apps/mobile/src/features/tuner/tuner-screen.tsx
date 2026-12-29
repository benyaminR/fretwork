// The tuner: whether the string is flat or sharp, its note huge with the octave, the cents and Hz, a strip from −50 to
// +50 cents with the ±5 zone and a marker springing to the reading, and the six strings with the one heard lit. Within
// ±5 cents it all turns green, with a haptic tap. With the mic refused, a way to the app's settings instead.
import * as Haptics from "expo-haptics";
import { SymbolView } from "expo-symbols";
import { useEffect, useRef, useState } from "react";
import { Animated, Linking, StyleSheet, Text, View, useWindowDimensions } from "react-native";
import { TopBar } from "../../components/top-bar";
import { WideButton } from "../../components/wide-button";
import { leave } from "../../lib/leave";
import { colors, typography } from "../../theme";
import { inTuneCents, openStrings, type TunerReading } from "./tuning";
import { useTuner } from "./use-tuner";

/** The strip's ends, in cents either side of the open string. */
const stripCents = 50;
const ticks = [-50, -25, 0, 25, 50];

/** Cents with their sign: −12, +7, ±0; the minus is a real one. */
const signed = (cents: number) => `${cents > 0 ? "+" : cents < 0 ? "−" : "±"}${Math.abs(cents)}`;

export function TunerScreen() {
  const { isMicRefused, reading } = useTuner();
  const isInTune = reading?.isInTune ?? false;
  const wasInTune = useRef(false);
  useEffect(() => {
    if (isInTune && !wasInTune.current) Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    wasInTune.current = isInTune;
  }, [isInTune]);

  if (isMicRefused)
    return (
      <View style={{ flex: 1, backgroundColor: colors.ground }}>
        <TopBar title="Tuner" onBack={leave} />
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center", padding: 32, gap: 14 }}>
          <SymbolView name="mic.slash" size={44} tintColor={colors.muted} />
          <Text accessibilityRole="header" style={[typography.heading(26), { textAlign: "center" }]}>
            The tuner can't hear you
          </Text>
          <Text style={{ color: colors.muted, fontSize: 16, lineHeight: 22, textAlign: "center" }}>Microphone access is off. Allow it in Settings › Privacy › Microphone, then come back.</Text>
          <WideButton title="Open Settings" symbol="gear" onPress={() => void Linking.openSettings()} />
        </View>
      </View>
    );

  const tone = isInTune ? colors.good : colors.accent;
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground }}>
      <TopBar title="Tuner" onBack={leave} right={<Text style={typography.label}>A = 440</Text>} />
      <View style={{ flex: 1, justifyContent: "center", paddingHorizontal: 20, gap: 28, paddingBottom: 80 }}>
        <View style={{ alignItems: "center", gap: 4 }}>
          <Text style={[typography.label, isInTune && { color: colors.good }]}>{reading ? (isInTune ? "In tune" : reading.cents < 0 ? "Flat · tune up" : "Sharp · tune down") : "Listening"}</Text>
          <View style={{ flexDirection: "row", alignItems: "flex-start", height: 190 }}>
            <Text testID="tuner-note" style={{ color: reading ? tone : colors.line, fontSize: 180, fontWeight: "900", letterSpacing: -8, lineHeight: 190 }}>
              {reading?.note ?? "–"}
            </Text>
            {reading && (
              <Text testID="tuner-octave" style={[typography.number(44), { color: tone, marginTop: 108, marginLeft: 6 }]}>
                {reading.octave}
              </Text>
            )}
          </View>
          <Text style={[typography.number(22), !reading && { color: colors.muted }]}>{reading ? `${signed(reading.cents)} cents` : "Play a string"}</Text>
          <Text style={[typography.number(12), { color: colors.muted }]}>{reading ? `${reading.hz.toFixed(1)} Hz` : " "}</Text>
        </View>
        <CentsStrip reading={reading} />
        <View style={{ flexDirection: "row", gap: 8 }}>
          {openStrings.map((open, index) => {
            const isHeard = reading?.string === index;
            const number = openStrings.length - index;
            return (
              <View
                key={index}
                accessible
                accessibilityLabel={`String ${number}, ${open.note}`}
                accessibilityState={{ selected: isHeard }}
                style={[styles.string, { backgroundColor: isHeard ? tone : colors.card, borderColor: isHeard ? tone : colors.line }]}
              >
                <Text style={{ color: isHeard ? colors.onAccent : colors.text, fontSize: 20, fontWeight: "900" }}>{open.note}</Text>
                <Text style={[typography.number(10), { color: isHeard ? colors.onAccent : colors.muted }]}>{number}</Text>
              </View>
            );
          })}
        </View>
        <Text style={{ color: colors.muted, fontSize: 13, textAlign: "center" }}>Standard tuning. The string is found by itself.</Text>
      </View>
    </View>
  );
}

/** The strip from −50 to +50 cents: the ±5 zone shaded, and a marker that springs to the reading (held at the ends). */
function CentsStrip({ reading }: { reading: TunerReading | null }) {
  const { width } = useWindowDimensions();
  const strip = width - 40;
  const half = strip / 2;
  const isInTune = reading?.isInTune ?? false;
  const cents = Math.max(-stripCents, Math.min(stripCents, reading?.cents ?? 0));
  const [marker] = useState(() => new Animated.Value(half));
  useEffect(() => {
    Animated.spring(marker, { toValue: half + (cents / stripCents) * half, useNativeDriver: true, speed: 14, bounciness: 6 }).start();
  }, [cents, half, marker]);
  return (
    <View style={{ gap: 6 }}>
      <View style={[styles.strip, { width: strip, backgroundColor: colors.raised }]}>
        <View style={{ position: "absolute", left: half - (inTuneCents / stripCents) * half, width: (inTuneCents / stripCents) * strip, top: 0, bottom: 0, backgroundColor: colors.good, opacity: isInTune ? 0.45 : 0.2 }} />
        {ticks.map((tick) => (
          <View key={tick} style={{ position: "absolute", left: half + (tick / stripCents) * half - 1, width: 2, top: tick === 0 ? 0 : 18, bottom: tick === 0 ? 0 : 18, backgroundColor: colors.line }} />
        ))}
        {reading && <Animated.View testID="cents-marker" style={[styles.marker, { backgroundColor: isInTune ? colors.good : colors.accent, transform: [{ translateX: Animated.subtract(marker, 3) }] }]} />}
      </View>
      <View style={{ flexDirection: "row", justifyContent: "space-between" }}>
        {ticks.map((tick) => (
          <Text key={tick} style={[typography.number(11), { color: colors.muted }]}>
            {tick === 0 ? "0" : signed(tick)}
          </Text>
        ))}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { height: 64, borderRadius: 14, overflow: "hidden" },
  marker: { position: "absolute", left: 0, top: 6, bottom: 6, width: 6, borderRadius: 3 },
  string: { flex: 1, height: 64, borderRadius: 16, alignItems: "center", justifyContent: "center", borderWidth: StyleSheet.hairlineWidth, gap: 2 },
});
