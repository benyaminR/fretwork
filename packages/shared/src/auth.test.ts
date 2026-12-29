import { describe, expect, it } from "vitest";
import { authResponse, errorResponse, meResponse, signInRequest, signUpRequest } from "./auth";

describe("signUpRequest", () => {
  it("lower-cases and trims the email", () => {
    expect(signUpRequest.parse({ email: "  Ana@Example.COM ", password: "12345678" })).toEqual({ email: "ana@example.com", password: "12345678" });
  });

  it("takes a password of exactly 8 characters", () => {
    expect(signUpRequest.safeParse({ email: "ana@example.com", password: "abcdefgh" }).success).toBe(true);
  });

  it("refuses a password of 7 characters", () => {
    const result = signUpRequest.safeParse({ email: "ana@example.com", password: "abcdefg" });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual(["Password needs at least 8 characters."]);
  });

  it("refuses something that isn't an email", () => {
    const result = signUpRequest.safeParse({ email: "ana", password: "abcdefgh" });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual(["Enter your email address."]);
  });

  it("names what is missing", () => {
    expect(signUpRequest.safeParse({}).error?.issues.map((issue) => issue.message)).toEqual(["Enter your email address.", "Password needs at least 8 characters."]);
  });
});

describe("signInRequest", () => {
  it("names what is missing", () => {
    expect(signInRequest.safeParse({}).error?.issues.map((issue) => issue.message)).toEqual(["Enter your email address.", "Enter your password."]);
  });

  it("lower-cases the email and keeps any password", () => {
    expect(signInRequest.parse({ email: "Ana@Example.com", password: "x" })).toEqual({ email: "ana@example.com", password: "x" });
  });

  it("refuses an empty password", () => {
    const result = signInRequest.safeParse({ email: "ana@example.com", password: "" });
    expect(result.error?.issues.map((issue) => issue.message)).toEqual(["Enter your password."]);
  });
});

describe("errorResponse", () => {
  it("carries the words to show", () => {
    expect(errorResponse.parse({ message: "Wrong email or password." })).toEqual({ message: "Wrong email or password." });
    expect(errorResponse.safeParse({}).success).toBe(false);
  });
});

describe("authResponse and meResponse", () => {
  it("carry the token and the email", () => {
    expect(authResponse.parse({ token: "abc", email: "ana@example.com" })).toEqual({ token: "abc", email: "ana@example.com" });
    expect(meResponse.parse({ email: "ana@example.com" })).toEqual({ email: "ana@example.com" });
    expect(authResponse.safeParse({ email: "ana@example.com" }).success).toBe(false);
    expect(authResponse.safeParse({ token: "", email: "ana@example.com" }).success).toBe(false);
  });
});
