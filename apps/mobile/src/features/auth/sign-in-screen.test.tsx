import * as SecureStore from "expo-secure-store";
import { useTheme } from "expo-router";
import { act, fireEvent, renderRouter, screen, waitFor } from "expo-router/testing-library";
import { Text } from "react-native";
import { colors } from "../../theme";
import { ExercisesScreen } from "../exercises/exercises-screen";
import { SessionLayout } from "./session-layout";
import { SignInScreen } from "./sign-in-screen";

type Answer = { status: number; body?: unknown } | "unreachable";

/** A fake backend: answers each path in turn, and keeps what it was sent. */
function fakeBackend(answers: Record<string, Answer>) {
  const sent: { url: string; method?: string; body?: unknown; authorization?: string }[] = [];
  globalThis.fetch = jest.fn(async (url: string, init?: RequestInit) => {
    const headers = (init?.headers ?? {}) as Record<string, string>;
    sent.push({ url, method: init?.method, body: init?.body && JSON.parse(init.body as string), authorization: headers.Authorization });
    const answer = answers[new URL(url).pathname];
    if (!answer || answer === "unreachable") throw new TypeError("Network request failed");
    return new Response(answer.body === undefined ? null : JSON.stringify(answer.body), { status: answer.status, headers: { "Content-Type": "application/json" } });
  }) as jest.Mock;
  return sent;
}

const renderApp = () => renderRouter({ _layout: SessionLayout, index: ExercisesScreen, "sign-in": SignInScreen }, { initialUrl: "/" });

const fillIn = async (email: string, password: string) => {
  await fireEvent.changeText(screen.getByPlaceholderText("Email"), email);
  await fireEvent.changeText(screen.getByLabelText("Password"), password);
};

describe("SignInScreen", () => {
  beforeEach(() => SecureStore.deleteItemAsync("fretwork.session"));

  it("opens on sign-in when nobody is signed in", async () => {
    await renderApp();
    expect(await screen.findByRole("header", { name: "Fretwork" })).toBeOnTheScreen();
    expect(screen.getByText("Your own guitar practice.")).toBeOnTheScreen();
    expect(screen.getAllByText("Sign in")[0]).toHaveStyle({ textTransform: "uppercase" });
    expect(screen.getByPlaceholderText("Email")).toBeOnTheScreen();
    expect(screen.getByPlaceholderText("Password")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Sign in" })).toBeOnTheScreen();
    expect(screen.queryByText(/forgot/i)).toBeNull();
  });

  it("puts the app's dark ground behind every screen, so that none flashes light grey while screens close", async () => {
    const Ground = () => <Text>{String(useTheme().colors.background)}</Text>;
    await renderRouter({ _layout: SessionLayout, index: ExercisesScreen, "sign-in": Ground }, { initialUrl: "/" });
    expect(await screen.findByText(colors.ground)).toBeOnTheScreen();
  });

  it("opens on sign-in when the keychain can't be read", async () => {
    const read = jest.spyOn(SecureStore, "getItemAsync").mockRejectedValueOnce(new Error("Keychain locked"));
    await renderApp();
    expect(await screen.findByRole("header", { name: "Fretwork" })).toBeOnTheScreen();
    read.mockRestore();
  });

  it("shows the chord diagrams of G, C and D", async () => {
    await renderApp();
    await screen.findByRole("header", { name: "Fretwork" });
    expect(screen.getByLabelText("G chord")).toBeOnTheScreen();
    expect(screen.getByLabelText("C chord")).toBeOnTheScreen();
    expect(screen.getByLabelText("D chord")).toBeOnTheScreen();
  });

  it("signs in, keeps the session and goes to Exercises", async () => {
    const sent = fakeBackend({ "/auth/sign-in": { status: 200, body: { token: "token-1", email: "ana@example.com" } } });
    await renderApp();
    await screen.findByRole("header", { name: "Fretwork" });
    await fillIn("Ana@Example.com ", "fretwork123");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
    expect(sent[0]).toEqual({ url: "http://localhost:3000/auth/sign-in", method: "POST", body: { email: "Ana@Example.com", password: "fretwork123" }, authorization: undefined });
    await waitFor(() => expect(sent[1]).toEqual({ url: "http://localhost:3000/exercises", method: "GET", body: undefined, authorization: "Bearer token-1" }));
    expect(JSON.parse((await SecureStore.getItemAsync("fretwork.session"))!)).toEqual({ token: "token-1", email: "ana@example.com" });
  });

  it("shows the wrong-password message in red and stays", async () => {
    fakeBackend({ "/auth/sign-in": { status: 401, body: { message: "Wrong email or password." } } });
    await renderApp();
    await screen.findByRole("header", { name: "Fretwork" });
    await fillIn("ana@example.com", "wrong-one");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    const error = await screen.findByText("Wrong email or password.");
    expect(error).toHaveStyle({ color: colors.bad });
    expect(screen.queryByRole("header", { name: "Exercises" })).toBeNull();
    expect(await SecureStore.getItemAsync("fretwork.session")).toBeNull();
  });

  it("says the backend can't be reached when it doesn't answer", async () => {
    fakeBackend({ "/auth/sign-in": "unreachable" });
    await renderApp();
    await screen.findByRole("header", { name: "Fretwork" });
    await fillIn("ana@example.com", "fretwork123");
    await fireEvent.press(screen.getByRole("button", { name: "Sign in" }));
    expect(await screen.findByText("Can't reach Fretwork. Is the server running?")).toBeOnTheScreen();
  });

  it("creates an account and goes to Exercises", async () => {
    const sent = fakeBackend({ "/auth/sign-up": { status: 201, body: { token: "token-2", email: "bo@example.com" } } });
    await renderApp();
    await screen.findByRole("header", { name: "Fretwork" });
    await fireEvent.press(screen.getByRole("button", { name: "New here? Create account" }));
    expect(screen.getAllByText("Create account")[0]).toHaveStyle({ textTransform: "uppercase" });
    expect(screen.getByPlaceholderText("Password, 8 characters or more")).toBeOnTheScreen();
    await fillIn("bo@example.com", "fretwork123");
    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
    expect(sent[0]).toEqual({ url: "http://localhost:3000/auth/sign-up", method: "POST", body: { email: "bo@example.com", password: "fretwork123" }, authorization: undefined });
    await waitFor(() => expect(sent[1]).toEqual({ url: "http://localhost:3000/exercises", method: "GET", body: undefined, authorization: "Bearer token-2" }));
    expect(JSON.parse((await SecureStore.getItemAsync("fretwork.session"))!)).toEqual({ token: "token-2", email: "bo@example.com" });
  });

  it("shows the backend's message when creating an account is refused", async () => {
    fakeBackend({ "/auth/sign-up": { status: 400, body: { message: "Password needs at least 8 characters." } } });
    await renderApp();
    await screen.findByRole("header", { name: "Fretwork" });
    await fireEvent.press(screen.getByRole("button", { name: "New here? Create account" }));
    await fillIn("bo@example.com", "short");
    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));
    expect(await screen.findByText("Password needs at least 8 characters.")).toBeOnTheScreen();
  });

  it("switches back to signing in, and clears the error", async () => {
    fakeBackend({ "/auth/sign-up": { status: 409, body: { message: "That email already has an account." } } });
    await renderApp();
    await screen.findByRole("header", { name: "Fretwork" });
    await fireEvent.press(screen.getByRole("button", { name: "New here? Create account" }));
    await fillIn("ana@example.com", "fretwork123");
    await fireEvent.press(screen.getByRole("button", { name: "Create account" }));
    await screen.findByText("That email already has an account.");
    await fireEvent.press(screen.getByRole("button", { name: "Have an account? Sign in" }));
    expect(screen.getByRole("button", { name: "Sign in" })).toBeOnTheScreen();
    expect(screen.getByPlaceholderText("Password")).toBeOnTheScreen();
    expect(screen.queryByText("That email already has an account.")).toBeNull();
  });

  it("goes straight to Exercises when a session is kept", async () => {
    await act(() => SecureStore.setItemAsync("fretwork.session", JSON.stringify({ token: "token-1", email: "ana@example.com" })));
    await renderApp();
    expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
    expect(screen.queryByRole("header", { name: "Fretwork" })).toBeNull();
  });
});
