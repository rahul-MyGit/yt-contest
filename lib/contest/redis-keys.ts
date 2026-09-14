export const keys = {
  state: (attemptId: string) => `attempt:${attemptId}:state`,
  answers: (attemptId: string, blockNumber: number) =>
    `attempt:${attemptId}:block:${blockNumber}:answers`,
  timestamps: (attemptId: string, blockNumber: number) =>
    `attempt:${attemptId}:block:${blockNumber}:timestamps`,
  queued: (attemptId: string, blockNumber: number) =>
    `attempt:${attemptId}:block:${blockNumber}:queued`,
  blockStatus: (attemptId: string, blockNumber: number) =>
    `attempt:${attemptId}:block:${blockNumber}:status`,
  leaderboard: (contestId: string) => `leaderboard:${contestId}`,
  leaderboardEntry: (attemptId: string) => `leaderboard-entry:${attemptId}`,
  rateLimit: (id: string) => `rate-limit:${id}`
};
