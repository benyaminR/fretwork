// The end step: when the time is up on an exercise with a count, the guitarist types it (or steps it with − and +)
// and saves it. A count the mic heard is filled in, to be fixed if it's off.
import type { Exercise } from "@fretwork/shared";
import * as Haptics from "expo-haptics";
import { useEffect, useRef, useState } from "react";
import { Keyboard, Pressable, ScrollView, StyleSheet, Text, TextInput, View, type ScrollViewInstance } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, typography } from "../../theme";
import { RoundButton } from "../../components/round-button";
import { WideButton } from "../../components/wide-button";
import { targetProgressLine } from "./run-text";

export function EndStep({
  exercise,
  where = "On its own",
  heardChanges,
  onSave,
  onAskStop,
}: {
  exercise: Exercise;
  where?: string;
  /** The changes the mic heard; null when it didn't listen. */
  heardChanges: number | null;
  onSave: (count: number) => void;
  onAskStop: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [value, setValue] = useState(heardChanges === null ? "" : String(heardChanges));
  const count = Number(value);
  const screen = useRef<ScrollViewInstance>(null);
  useEffect(() => {
    const subscription = Keyboard.addListener("keyboardDidShow", () => screen.current?.scrollToEnd());
    return () => subscription.remove();
  }, []);
  const step = (by: number) => {
    Haptics.selectionAsync();
    setValue(String(Math.max(0, count + by)));
  };
  return (
    // The number pad has no Return key: the screen scrolls Save above it, and a tap beside the count or a drag down closes it.
    <ScrollView
      ref={screen}
      testID="end-step"
      automaticallyAdjustKeyboardInsets
      keyboardDismissMode="interactive"
      keyboardShouldPersistTaps="handled"
      style={{ flex: 1, backgroundColor: colors.ground }}
      contentContainerStyle={{ flexGrow: 1, paddingTop: insets.top + 6 }}
    >
      <View style={styles.top}>
        <RoundButton symbol="xmark" label="Stop" size={40} onPress={onAskStop} />
        <Text numberOfLines={1} style={[typography.label, { flex: 1, textAlign: "center" }]}>
          {where}
        </Text>
        <View style={{ width: 40 }} />
      </View>
      <Pressable testID="end-step-background" accessible={false} onPress={Keyboard.dismiss} style={{ flex: 1, justifyContent: "center", paddingHorizontal: 20, gap: 18 }}>
        <Text style={typography.label}>{exercise.name} · time&apos;s up</Text>
        <Text accessibilityRole="header" style={typography.heading(40)}>
          How many {exercise.unit}?
        </Text>
        <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
          <RoundButton symbol="minus" label="One less" size={56} onPress={() => step(-1)} />
          <TextInput
            accessibilityLabel="Count"
            value={value}
            onChangeText={(text) => setValue(text.replace(/\D/g, ""))}
            keyboardType="number-pad"
            placeholder="0"
            placeholderTextColor={colors.line}
            style={[typography.number(112), { flex: 1, textAlign: "center", letterSpacing: -6, paddingVertical: 0 }]}
          />
          <RoundButton symbol="plus" label="One more" size={56} onPress={() => step(1)} />
        </View>
        <View style={{ alignItems: "center", gap: 6 }}>
          {heardChanges !== null ? (
            <Text style={[typography.label, { color: colors.accent }]}>Heard {heardChanges} · fix it if it&apos;s off</Text>
          ) : (
            <Text style={typography.label}>{exercise.kind === "chordChanges" ? "Mic was off · type what you counted" : "Type what you counted"}</Text>
          )}
          {exercise.target !== null && value !== "" && (
            <Text style={[typography.number(14), { color: count >= exercise.target ? colors.good : colors.muted }]}>{targetProgressLine(count, exercise.target)}</Text>
          )}
        </View>
      </Pressable>
      <View style={{ paddingHorizontal: 20, paddingBottom: insets.bottom + 12 }}>
        <WideButton
          title="Save"
          tone={value === "" ? "raised" : "accent"}
          onPress={() => {
            if (value === "") return;
            Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
            onSave(count);
          }}
        />
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  top: { flexDirection: "row", alignItems: "center", gap: 12, paddingHorizontal: 16, paddingTop: 8, paddingBottom: 6 },
});
