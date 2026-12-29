// The root layout: sign-in while nobody is signed in, every other screen only with a session.
import { Stack } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { colors } from "../../theme";
import { SessionProvider, useSession } from "./session";

export function SessionLayout() {
  return (
    <SessionProvider>
      <StatusBar style="light" />
      <SessionStack />
    </SessionProvider>
  );
}

function SessionStack() {
  const { state } = useSession();
  if (state.status === "loading") return <View style={{ flex: 1, backgroundColor: colors.ground }} />;
  const isSignedIn = state.status === "signedIn";
  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: colors.ground } }}>
      {/* Every new screen goes in this group, so that it needs a session. */}
      <Stack.Protected guard={isSignedIn} redirectTo="sign-in">
        <Stack.Screen name="index" />
        <Stack.Screen name="exercise/[id]" />
        <Stack.Screen name="edit-exercise" options={{ presentation: "fullScreenModal" }} />
      </Stack.Protected>
      <Stack.Protected guard={!isSignedIn} redirectTo="index">
        <Stack.Screen name="sign-in" options={{ animation: "fade" }} />
      </Stack.Protected>
    </Stack>
  );
}
