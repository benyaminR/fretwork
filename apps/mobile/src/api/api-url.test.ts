import { Settings } from "react-native";
import { apiUrl } from "./api-url";

describe("apiUrl", () => {
  const environment = process.env.EXPO_PUBLIC_API_URL;
  afterEach(() => {
    Settings.set({ apiUrl: undefined });
    if (environment === undefined) delete process.env.EXPO_PUBLIC_API_URL;
    else process.env.EXPO_PUBLIC_API_URL = environment;
  });

  it("is this Mac's port 3000 when nothing is set", () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    expect(apiUrl()).toBe("http://localhost:3000");
  });

  it("takes EXPO_PUBLIC_API_URL when there is no launch argument", () => {
    process.env.EXPO_PUBLIC_API_URL = "http://localhost:4100";
    expect(apiUrl()).toBe("http://localhost:4100");
  });

  it("takes the apiUrl launch argument before EXPO_PUBLIC_API_URL", () => {
    process.env.EXPO_PUBLIC_API_URL = "http://localhost:4100";
    Settings.set({ apiUrl: "http://localhost:4200" });
    expect(apiUrl()).toBe("http://localhost:4200");
  });

  it("ignores an empty launch argument", () => {
    delete process.env.EXPO_PUBLIC_API_URL;
    Settings.set({ apiUrl: "" });
    expect(apiUrl()).toBe("http://localhost:3000");
  });
});
