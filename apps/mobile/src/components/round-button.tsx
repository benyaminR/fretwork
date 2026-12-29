// A round icon button, as in the Exercises screen's header: an SF Symbol on a raised or accent circle.
import * as Haptics from "expo-haptics";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Pressable } from "react-native";
import { colors } from "../theme";

export function RoundButton({ symbol, label, onPress, size = 44, tone = "raised" }: { symbol: SymbolViewProps["name"]; label: string; onPress: () => void; size?: number; tone?: "raised" | "accent" }) {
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
        backgroundColor: tone === "accent" ? colors.accent : colors.raised,
        alignItems: "center",
        justifyContent: "center",
        transform: [{ scale: pressed ? 0.92 : 1 }],
      })}
    >
      <SymbolView name={symbol} size={size * 0.42} tintColor={tone === "accent" ? colors.onAccent : colors.text} weight="semibold" />
    </Pressable>
  );
}
