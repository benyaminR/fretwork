// A wide, round-ended button: the accent one is a screen's main action.
import * as Haptics from "expo-haptics";
import { SymbolView, type SymbolViewProps } from "expo-symbols";
import { ActivityIndicator, Pressable, Text } from "react-native";
import { colors } from "../../theme";

const tones = {
  accent: { ground: colors.accent, ink: colors.onAccent },
  raised: { ground: colors.raised, ink: colors.text },
  bad: { ground: "transparent", ink: colors.bad },
};

export function WideButton({
  title,
  onPress,
  tone = "accent",
  symbol,
  isBusy = false,
}: {
  title: string;
  onPress: () => void;
  tone?: keyof typeof tones;
  symbol?: SymbolViewProps["name"];
  isBusy?: boolean;
}) {
  const { ground, ink } = tones[tone];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={title}
      accessibilityState={{ busy: isBusy }}
      disabled={isBusy}
      onPress={() => {
        Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light);
        onPress();
      }}
      style={({ pressed }) => ({ height: 54, borderRadius: 27, backgroundColor: ground, flexDirection: "row", gap: 10, alignItems: "center", justifyContent: "center", paddingHorizontal: 22, opacity: pressed ? 0.85 : 1 })}
    >
      {isBusy ? (
        <ActivityIndicator color={ink} />
      ) : (
        <>
          {symbol && <SymbolView name={symbol} size={18} tintColor={ink} weight="semibold" />}
          <Text style={{ color: ink, fontSize: 17, fontWeight: "800", letterSpacing: -0.2 }}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}
