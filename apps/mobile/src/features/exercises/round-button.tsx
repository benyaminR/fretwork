// A round icon button, as in the Exercises screen's header: an SF Symbol on a raised circle.
import * as Haptics from "expo-haptics";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { Pressable } from "react-native";
import { colors } from "../../theme";

const size = 44;

export function RoundButton({ symbol, label, onPress }: { symbol: SymbolViewProps["name"]; label: string; onPress: () => void }) {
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
        backgroundColor: colors.raised,
        alignItems: "center",
        justifyContent: "center",
        transform: [{ scale: pressed ? 0.92 : 1 }],
      })}
    >
      <SymbolView name={symbol} size={size * 0.42} tintColor={colors.text} weight="semibold" />
    </Pressable>
  );
}
