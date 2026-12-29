import * as SecureStore from "expo-secure-store";
import { Alert, type AlertButton } from "react-native";
import { act, fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { colors } from "../../theme";
import { SessionLayout } from "../auth/session-layout";
import { SignInScreen } from "../auth/sign-in-screen";
import { ExercisesScreen } from "./exercises-screen";

const keepSession = () => act(() => SecureStore.setItemAsync("fretwork.session", JSON.stringify({ token: "token-1", email: "ana@example.com" })));
const renderApp = () => renderRouter({ _layout: SessionLayout, index: ExercisesScreen, "sign-in": SignInScreen }, { initialUrl: "/" });

describe("ExercisesScreen", () => {
  beforeEach(async () => {
    await SecureStore.deleteItemAsync("fretwork.session");
    globalThis.fetch = jest.fn(async () => new Response(null, { status: 204 })) as jest.Mock;
  });

  it("shows the title Exercises and a round Account button, on the dark Amber ground", async () => {
    await keepSession();
    await renderApp();
    expect(await screen.findByRole("header", { name: "Exercises" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Account" })).toHaveStyle({ borderRadius: 22, backgroundColor: colors.raised });
    expect(screen.getByTestId("exercises-screen")).toHaveStyle({ backgroundColor: colors.ground });
  });

  it("shows the signed-in email under Account, and Cancel keeps the session", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await keepSession();
    await renderApp();
    await fireEvent.press(await screen.findByRole("button", { name: "Account" }));
    expect(alert).toHaveBeenCalledWith("Signed in", "ana@example.com", [expect.objectContaining({ text: "Cancel", style: "cancel" }), expect.objectContaining({ text: "Sign out", style: "destructive" })]);
    expect(globalThis.fetch).not.toHaveBeenCalled();
    alert.mockRestore();
  });

  it("signs out: ends the session on the backend, forgets it and goes to sign-in", async () => {
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await keepSession();
    await renderApp();
    await fireEvent.press(await screen.findByRole("button", { name: "Account" }));
    const buttons = alert.mock.calls[0]![2] as AlertButton[];
    await act(async () => buttons.find((button) => button.text === "Sign out")!.onPress!());
    expect(await screen.findByRole("header", { name: "Fretwork" })).toBeOnTheScreen();
    expect(globalThis.fetch).toHaveBeenCalledWith("http://localhost:3000/auth/sign-out", expect.objectContaining({ method: "POST", headers: expect.objectContaining({ Authorization: "Bearer token-1" }) }));
    expect(await SecureStore.getItemAsync("fretwork.session")).toBeNull();
    alert.mockRestore();
  });

  it("signs out on the phone even when the backend doesn't answer", async () => {
    globalThis.fetch = jest.fn(async () => {
      throw new TypeError("Network request failed");
    }) as jest.Mock;
    const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
    await keepSession();
    await renderApp();
    await fireEvent.press(await screen.findByRole("button", { name: "Account" }));
    const buttons = alert.mock.calls[0]![2] as AlertButton[];
    await act(async () => buttons.find((button) => button.text === "Sign out")!.onPress!());
    expect(await screen.findByRole("header", { name: "Fretwork" })).toBeOnTheScreen();
    expect(await SecureStore.getItemAsync("fretwork.session")).toBeNull();
    alert.mockRestore();
  });
});
