// Sign in or create an account: email and password, nothing else.
import * as Haptics from "expo-haptics";
import { useState } from "react";
import { ActivityIndicator, KeyboardAvoidingView, Pressable, StyleSheet, Text, TextInput, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { ChordDiagram } from "../../components/chord-diagram";
import { colors, typography } from "../../theme";
import { useSession } from "./session";

export function SignInScreen() {
  const insets = useSafeAreaInsets();
  const session = useSession();
  const [isNew, setIsNew] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string>();
  const [isBusy, setIsBusy] = useState(false);
  const action = isNew ? "Create account" : "Sign in";

  const submit = async () => {
    setError(undefined);
    setIsBusy(true);
    try {
      await (isNew ? session.signUp : session.signIn)({ email: email.trim(), password });
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success);
    } catch (problem) {
      Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error);
      setError((problem as Error).message);
      setIsBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1, backgroundColor: colors.ground, paddingTop: insets.top + 40, paddingHorizontal: 24, paddingBottom: insets.bottom + 16 }}>
      <View style={{ flexDirection: "row", gap: 6, opacity: 0.9 }}>
        <ChordDiagram name="G" width={64} isStrong />
        <ChordDiagram name="C" width={64} />
        <ChordDiagram name="D" width={64} />
      </View>
      <Text accessibilityRole="header" style={[typography.heading(56), { marginTop: 18 }]}>
        Fretwork
      </Text>
      <Text style={[typography.body, { color: colors.muted, marginTop: 4 }]}>Your own guitar practice.</Text>
      <View style={{ flex: 1 }} />
      <View style={{ gap: 10 }}>
        <Text style={typography.label}>{action}</Text>
        <TextInput
          value={email}
          onChangeText={setEmail}
          placeholder="Email"
          placeholderTextColor={colors.muted}
          autoCapitalize="none"
          autoCorrect={false}
          autoComplete="email"
          keyboardType="email-address"
          textContentType="username"
          style={styles.input}
        />
        <TextInput
          value={password}
          onChangeText={setPassword}
          accessibilityLabel="Password"
          placeholder={isNew ? "Password, 8 characters or more" : "Password"}
          placeholderTextColor={colors.muted}
          secureTextEntry
          textContentType={isNew ? "newPassword" : "password"}
          onSubmitEditing={submit}
          style={styles.input}
        />
        {error && <Text style={{ color: colors.bad, fontSize: 15, fontWeight: "600" }}>{error}</Text>}
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={action}
          accessibilityState={{ busy: isBusy }}
          onPress={submit}
          disabled={isBusy}
          style={({ pressed }) => [styles.button, { opacity: pressed ? 0.85 : 1 }]}
        >
          {isBusy ? <ActivityIndicator color={colors.onAccent} /> : <Text style={{ color: colors.onAccent, fontSize: 17, fontWeight: "800" }}>{action}</Text>}
        </Pressable>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel={isNew ? "Have an account? Sign in" : "New here? Create account"}
          onPress={() => {
            setIsNew(!isNew);
            setError(undefined);
          }}
          style={{ height: 44, alignItems: "center", justifyContent: "center" }}
        >
          <Text style={{ color: colors.text, fontSize: 15, fontWeight: "600" }}>
            {isNew ? "Have an account? " : "New here? "}
            <Text style={{ color: colors.accent, fontWeight: "800" }}>{isNew ? "Sign in" : "Create account"}</Text>
          </Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  input: { height: 54, borderRadius: 16, paddingHorizontal: 16, fontSize: 17, color: colors.text, backgroundColor: colors.card, borderColor: colors.line, borderWidth: StyleSheet.hairlineWidth },
  button: { height: 56, borderRadius: 28, alignItems: "center", justifyContent: "center", marginTop: 4, backgroundColor: colors.accent },
});
