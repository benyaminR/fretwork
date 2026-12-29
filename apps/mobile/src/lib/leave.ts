// Leaving a screen: back to where it was opened from.
import { router } from "expo-router";

/** Back to the screen before; home when this one was opened by itself. */
export const leave = () => (router.canGoBack() ? router.back() : router.replace("/"));
