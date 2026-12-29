import { Settings } from "react-native";

/** Where the backend is: the `apiUrl` launch argument, else EXPO_PUBLIC_API_URL, else this Mac's port 3000. */
export function apiUrl(): string {
  const launchArgument: unknown = Settings.get("apiUrl");
  if (typeof launchArgument === "string" && launchArgument) return launchArgument;
  return process.env.EXPO_PUBLIC_API_URL || "http://localhost:3000";
}
