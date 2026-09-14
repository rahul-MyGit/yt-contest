import { describe, expect, it } from "vitest";
import { normalizeUsername } from "@/lib/username";

describe("username validation", () => {
  it("trims valid usernames", () => {
    expect(normalizeUsername("  Rahul_dev-1  ")).toBe("Rahul_dev-1");
  });

  it("rejects invalid characters and too-short values", () => {
    expect(() => normalizeUsername("ra")).toThrow();
    expect(() => normalizeUsername("rahul dev")).toThrow();
    expect(() => normalizeUsername("rahul@example")).toThrow();
  });
});
