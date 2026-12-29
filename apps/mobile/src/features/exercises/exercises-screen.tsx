// Home. For now it only names the app; the library fills it with exercises.
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, type } from "../../theme";

export function ExercisesScreen() {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.ground, paddingTop: insets.top + 40, paddingHorizontal: 24 }}>
      <Text accessibilityRole="header" style={type.heading(56)}>
        Fretwork
      </Text>
      <Text style={[type.body, { color: colors.muted, marginTop: 4 }]}>Your own guitar practice.</Text>
    </View>
  );
}
