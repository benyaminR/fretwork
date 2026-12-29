// Home: the Exercises title and the round buttons of its header. The library fills the rest.
import { Alert, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { RoundButton } from "../../components/round-button";
import { colors, typography } from "../../theme";
import { useSession } from "../auth/session";

export function ExercisesScreen() {
  const insets = useSafeAreaInsets();
  const { state, signOut } = useSession();
  const showAccount = () =>
    Alert.alert("Signed in", state.status === "signedIn" ? state.email : "", [
      { text: "Cancel", style: "cancel" },
      { text: "Sign out", style: "destructive", onPress: signOut },
    ]);
  return (
    <View testID="exercises-screen" style={{ flex: 1, backgroundColor: colors.ground }}>
      <View style={{ paddingTop: insets.top + 8, paddingHorizontal: 20, paddingBottom: 10, flexDirection: "row", alignItems: "center", gap: 8 }}>
        <Text accessibilityRole="header" style={[typography.heading(34), { flex: 1 }]}>
          Exercises
        </Text>
        <RoundButton symbol="person" label="Account" onPress={showAccount} />
      </View>
    </View>
  );
}
