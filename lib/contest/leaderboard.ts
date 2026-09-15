export function leaderboardScore(input: {
  correctCount: number;
  completedBlocks: number;
  durationSeconds: number;
  completedAt?: Date | null;
}) {
  const correct = input.correctCount * 1_000_000_000;
  const blocks = input.completedBlocks * 10_000_000_000;
  const time = Math.max(0, 999_999 - input.durationSeconds);
  const completedTie = input.completedAt
    ? Math.max(0, 999_999_999_999 - input.completedAt.getTime()) / 1_000_000
    : 0;
  return blocks + correct + time + completedTie / 1000;
}
