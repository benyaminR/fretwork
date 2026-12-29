// The signed-in session, kept in the keychain through expo-secure-store until Sign out forgets it.
import { authResponse, type AuthResponse } from "@fretwork/shared";
import * as SecureStore from "expo-secure-store";

export type Session = AuthResponse;

const key = "fretwork.session";

export async function readSession(): Promise<Session | undefined> {
  const stored = await SecureStore.getItemAsync(key);
  if (!stored) return undefined;
  try {
    return authResponse.safeParse(JSON.parse(stored)).data;
  } catch {
    return undefined;
  }
}

export const keepSession = (session: Session) => SecureStore.setItemAsync(key, JSON.stringify(session));

export const forgetSession = () => SecureStore.deleteItemAsync(key);
