// A round icon button, as in the Exercises screen's header: an SF Symbol on a raised circle, or on the accent for a
// main action (▶), or on nothing inside the run's floating bar.
import * as Haptics from "expo-haptics";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Pressable } from "react-native";
import { colors } from "../../theme";

const tones = {
  raised: { ground: colors.raised, ink: colors.text },
  accent: { ground: colors.accent, ink: colors.onAccent },
  plain: { ground: "transparent", ink: colors.text },
};

export function RoundButton({
  symbol,
  label,
  onPress,
  size = 44,
  tone = "raised",
}: {
  symbol: SymbolViewProps["name"];
  label: string;
  onPress: () => void;
  size?: number;
  tone?: keyof typeof tones;
}) {
  const { ground, ink } = tones[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={label}
      hitSlop={6}
      onPress={() => {
        Haptics.selectionAsync();
        onPress();
      }}
      style={({ pressed }) => ({
        width: size,
        height: size,
        borderRadius: size / 2,
        backgroundColor: ground,
        alignItems: "center",
        justifyContent: "center",
        transform: [{ scale: pressed ? 0.92 : 1 }],
      })}
    >
      <SymbolView name={symbol} size={size * 0.42} tintColor={ink} weight="semibold" />
    </Pressable>
  );
}
