import { describe, expect, it } from "vitest";
import { formatDuration } from "@/lib/format";

describe("formatting helpers", () => {
  it("formats durations defensively", () => {
    expect(formatDuration(0)).toBe("0m 0s");
    expect(formatDuration(125)).toBe("2m 5s");
    expect(formatDuration(-5)).toBe("0m 0s");
  });
});
