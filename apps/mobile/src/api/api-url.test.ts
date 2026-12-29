import { Settings } from "react-native";
import { readApiUrl } from "./api-url";

describe("readApiUrl", () => {
  const environment = process.env.EXPO_PUBLIC_API_URL;
  afterEach(() => {
    Settings.set({ apiUrl: undefined });
    if (environment === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = environment;
  });

  it("is this Mac's port 3000 when nothing is set", () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    expect(readApiUrl()).toBe("http://localhost:3000");
  });

  it("takes EXPO_PUBLIC_API_URL when there is no launch argument", () => {
    process.env.EXPO_PUBLIC_API_URL = "http://localhost:4100";
    expect(readApiUrl()).toBe("http://localhost:4100");
  });

  it("takes the apiUrl launch argument before EXPO_PUBLIC_API_URL", () => {
    process.env.EXPO_PUBLIC_API_URL = "http://localhost:4100";
    Settings.set({ apiUrl: "http://localhost:4200" });
    expect(readApiUrl()).toBe("http://localhost:4200");
  });

  it("ignores an empty launch argument", () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    Settings.set({ apiUrl: "" });
    expect(readApiUrl()).toBe("http://localhost:3000");
  });

  it("ignores a launch argument that is not text", () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    Settings.set({ apiUrl: 4200 });
    expect(readApiUrl()).toBe("http://localhost:3000");
  });
});
