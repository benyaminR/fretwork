// Loading, an error or nothing yet, in place of what a screen lists.
import { SymbolView } from "expo-symbols";
import type { ReactNode } from "react";
import { ActivityIndicator, Text, View } from "react-native";
import { colors, typography } from "../../theme";
import { WideButton } from "./wide-button";

const stateStyle = { alignItems: "center", justifyContent: "center", gap: 12, paddingHorizontal: 32, paddingVertical: 60 } as const;

export function LoadingState() {
  return (
    <View style={stateStyle}>
      <ActivityIndicator testID="loading" color={colors.accent} size="large" />
      <Text style={typography.label}>Loading</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <View style={stateStyle}>
      <SymbolView name="wifi.exclamationmark" size={34} tintColor={colors.bad} weight="semibold" />
      <Text style={[typography.heading(22), { textAlign: "center" }]}>Couldn&apos;t load</Text>
      <Text style={{ color: colors.muted, fontSize: 15, textAlign: "center", lineHeight: 21 }}>{message}</Text>
      <WideButton title="Try again" tone="raised" symbol="arrow.clockwise" onPress={onRetry} />
    </View>
  );
}

export function EmptyState({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <View style={stateStyle}>
      <Text style={[typography.heading(22), { textAlign: "center" }]}>{title}</Text>
      <Text style={{ color: colors.muted, fontSize: 15, textAlign: "center", lineHeight: 21 }}>{text}</Text>
      {children}
    </View>
  );
}
