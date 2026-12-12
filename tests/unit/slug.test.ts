import { describe, expect, it } from "vitest";
import { slugify, slugVariant } from "../../src/lib/slug";

describe("slugify", () => {
  it("converts titles to lowercase kebab slugs", () => {
    expect(slugify("Realtime Chat Platform")).toBe("realtime-chat-platform");
  });

  it("strips accents and special characters", () => {
    expect(slugify("Café — Résumé & UI!")).toBe("cafe-resume-ui");
  });

  it("collapses repeated separators and trims dashes", () => {
    expect(slugify("  multiple   dashes -- here  ")).toBe("multiple-dashes-here");
  });

  it("caps length at 80 characters", () => {
    const slug = slugify("x".repeat(200));
    expect(slug.length).toBeLessThanOrEqual(80);
  });

  it("returns an empty string for symbols-only input", () => {
    expect(slugify("///***")).toBe("");
  });
});

describe("slugVariant", () => {
  it("returns the base slug for the first attempt", () => {
    expect(slugVariant("project", 0)).toBe("project");
  });

  it("appends incrementing suffixes for collisions", () => {
    expect(slugVariant("project", 1)).toBe("project-2");
    expect(slugVariant("project", 2)).toBe("project-3");
  });
});
