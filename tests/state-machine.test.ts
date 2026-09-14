import { describe, expect, it } from "vitest";
import {
  duplicateAnswerDecision,
  enforceDeadline,
  resolveAttemptPresentation,
  transitionAfterAcceptedAnswer,
  transitionAfterBlockCommit
} from "@/lib/contest/pure";

describe("attempt state machine", () => {
  it("enforces the authoritative 90-minute deadline shape", () => {
    const startedAt = new Date("2026-01-01T00:00:00.000Z");
    const expiresAt = new Date("2026-01-01T01:30:00.000Z");
    expect(
      enforceDeadline(
        startedAt,
        expiresAt,
        new Date("2026-01-01T01:29:59.000Z")
      )
    ).toEqual({
      validDeadline: true,
      expired: false
    });
    expect(
      enforceDeadline(
        startedAt,
        expiresAt,
        new Date("2026-01-01T01:30:01.000Z")
      ).expired
    ).toBe(true);
  });

  it("recovers same-answer retries and rejects changed retries", () => {
    expect(duplicateAnswerDecision(null, "a")).toBe("ACCEPT");
    expect(duplicateAnswerDecision("a", "a")).toBe("ALREADY_ACCEPTED");
    expect(duplicateAnswerDecision("a", "b")).toBe("ANSWER_LOCKED");
  });

  it("moves from block 1 to grading then block 2 after commit", () => {
    expect(transitionAfterAcceptedAnswer(11)).toEqual({
      blockNumber: 1,
      status: "GRADING",
      nextQuestionIndex: 11
    });
    expect(transitionAfterBlockCommit(1)).toEqual({
      status: "ANSWERING",
      currentQuestionIndex: 12
    });
  });

  it("marks block 5 completion as final", () => {
    expect(transitionAfterBlockCommit(5)).toEqual({
      status: "COMPLETED",
      currentQuestionIndex: 60
    });
  });

  it("prefers live Redis progress over stale durable block progress", () => {
    expect(
      resolveAttemptPresentation({
        dbCurrentQuestionIndex: 0,
        dbStatus: "ANSWERING",
        liveState: {
          currentQuestionIndex: 3,
          status: "ANSWERING"
        }
      })
    ).toEqual({
      currentQuestionIndex: 3,
      status: "ANSWERING"
    });
  });
});
