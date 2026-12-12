import { describe, expect, it } from "vitest";
import {
  containsSecretLike,
  isValidEmail,
  isValidHttpUrl,
  sanitizeText,
  validateAttachment,
  validateName,
  validatePassword,
  validateTicketDescription,
  validateTicketSubject
} from "../../src/lib/validation";

describe("isValidEmail", () => {
  it("accepts ordinary addresses", () => {
    expect(isValidEmail("kunal@example.com")).toBe(true);
  });

  it("rejects strings without a domain", () => {
    expect(isValidEmail("not-an-email")).toBe(false);
  });
});

describe("validateName", () => {
  it("rejects single characters", () => {
    expect(validateName("K")).not.toBeNull();
  });

  it("accepts full names", () => {
    expect(validateName("Kunal Jadhav")).toBeNull();
  });
});

describe("validatePassword", () => {
  it("requires 10+ characters with letters and numbers", () => {
    expect(validatePassword("short1").ok).toBe(false);
    expect(validatePassword("onlyletterslong").ok).toBe(false);
    expect(validatePassword("1234567890").ok).toBe(false);
    expect(validatePassword("studio2025x").ok).toBe(true);
  });

  it("reports every failed rule", () => {
    const result = validatePassword("abc");
    expect(result.problems.length).toBeGreaterThanOrEqual(2);
  });
});

describe("ticket validation", () => {
  it("rejects short subjects and descriptions", () => {
    expect(validateTicketSubject("hi")).not.toBeNull();
    expect(validateTicketDescription("too short")).not.toBeNull();
  });

  it("accepts realistic submissions", () => {
    expect(validateTicketSubject("Login fails on mobile")).toBeNull();
    expect(validateTicketDescription("The login form returns an error after submitting correct credentials.")).toBeNull();
  });
});

describe("containsSecretLike", () => {
  it("flags password assignments, tokens, API keys and private keys", () => {
    expect(containsSecretLike("my password: hunter2")).toBe(true);
    expect(containsSecretLike("bearer token=abc123")).toBe(true);
    expect(containsSecretLike("AIzaSyAsWiertb4ndG7Mqm1i2KZOIRab")).toBe(true);
    expect(containsSecretLike("-----BEGIN PRIVATE KEY-----")).toBe(true);
    expect(containsSecretLike("otp: 123456")).toBe(true);
  });

  it("allows normal support messages", () => {
    expect(containsSecretLike("The page crashes when I open the dashboard.")).toBe(false);
  });
});

describe("sanitizeText", () => {
  it("strips control characters and trims", () => {
    expect(sanitizeText("  hello\u0007 world \n", 100)).toBe("hello world");
  });

  it("enforces the maximum length", () => {
    expect(sanitizeText("a".repeat(500), 50).length).toBe(50);
  });
});

describe("isValidHttpUrl", () => {
  it("accepts http(s) URLs only", () => {
    expect(isValidHttpUrl("https://techdev52.com")).toBe(true);
    expect(isValidHttpUrl("http://localhost:5173")).toBe(true);
    expect(isValidHttpUrl("javascript:alert(1)")).toBe(false);
    expect(isValidHttpUrl("not a url")).toBe(false);
  });
});

describe("validateAttachment", () => {
  it("rejects disallowed types", () => {
    expect(validateAttachment({ type: "application/zip", size: 10, name: "a.zip" })).not.toBeNull();
  });

  it("rejects oversized files", () => {
    expect(validateAttachment({ type: "image/png", size: 6 * 1024 * 1024, name: "a.png" })).not.toBeNull();
  });

  it("accepts a normal PNG screenshot", () => {
    expect(validateAttachment({ type: "image/png", size: 1024, name: "screenshot.png" })).toBeNull();
  });
});
