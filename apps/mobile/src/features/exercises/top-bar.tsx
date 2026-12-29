// A pushed screen's top: back (or close), a title in the middle, and actions on the right.
import type { ReactNode } from "react";
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors } from "../../theme";
import { RoundButton } from "./round-button";

export function TopBar({ title, onBack, isClose = false, right }: { title?: string; onBack: () => void; isClose?: boolean; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ paddingTop: insets.top + 6, paddingHorizontal: 16, paddingBottom: 8, flexDirection: "row", alignItems: "center", gap: 12 }}>
      <RoundButton symbol={isClose ? "xmark" : "chevron.left"} label={isClose ? "Close" : "Back"} onPress={onBack} size={40} />
      <Text accessibilityRole="header" numberOfLines={1} style={{ flex: 1, color: colors.text, fontSize: 17, fontWeight: "800", textAlign: "center" }}>
        {title}
      </Text>
      <View style={{ minWidth: 40, flexDirection: "row", justifyContent: "flex-end" }}>{right}</View>
    </View>
  );
}
