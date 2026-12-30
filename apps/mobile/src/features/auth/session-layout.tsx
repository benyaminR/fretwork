// The root layout: sign-in while nobody is signed in, every other screen only with a session.
import { DarkTheme, Stack, ThemeProvider, type Theme } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { View } from "react-native";
import { colors } from "../../theme";
import { SessionProvider, useSession } from "./session";

// The navigation's own ground, shown while screens close (Delete exercise closes two at once): dark like the app,
// not the light grey it has by default.
const theme: Theme = { ...DarkTheme, colors: { ...DarkTheme.colors, background: colors.ground } };

export function SessionLayout() {
  return (
    <ThemeProvider value={theme}>
      <SessionProvider>
        <StatusBar style="light" />
        <SessionStack />
      </SessionProvider>
    </ThemeProvider>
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
        <Stack.Screen name="history" />
        <Stack.Screen name="edit-exercise" options={{ presentation: "fullScreenModal" }} />
        <Stack.Screen name="run/[id]" options={{ presentation: "fullScreenModal", gestureEnabled: false }} />
        <Stack.Screen name="program/[id]" />
        <Stack.Screen name="run/program/[id]" options={{ presentation: "fullScreenModal", gestureEnabled: false }} />
        <Stack.Screen name="tuner" />
      </Stack.Protected>
      <Stack.Protected guard={!isSignedIn} redirectTo="index">
        <Stack.Screen name="sign-in" options={{ animation: "fade" }} />
      </Stack.Protected>
    </Stack>
  );
}
