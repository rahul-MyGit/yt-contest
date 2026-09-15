import { z } from "zod";
import {
  BLOCK_COUNT,
  QUESTIONS_PER_BLOCK,
  TOTAL_QUESTIONS
} from "@/lib/constants";

export const questionCategorySchema = z.enum([
  "FRONTEND",
  "BACKEND",
  "DEVOPS",
  "WEB3_SOLANA",
  "AI"
]);
export const questionTypeSchema = z.enum(["MCQ", "SUBJECTIVE"]);

export type ContestQuestion = {
  id: string;
  contestId: string;
  order: number;
  blockNumber: number;
  category: z.infer<typeof questionCategorySchema>;
  type: z.infer<typeof questionTypeSchema>;
  prompt: string;
  codeLanguage: string | null;
  options: Array<{ id: string; label: string }> | null;
  correctOptionId: string | null;
  explanation: string | null;
  gradingRubric: string | null;
  maxScore: number;
};

const contestId = process.env.CONTEST_ID || "s30-technical-contest";

function mcq(
  order: number,
  category: ContestQuestion["category"],
  prompt: string,
  options: string[],
  correctIndex: number,
  explanation: string
): ContestQuestion {
  const blockNumber = Math.floor((order - 1) / QUESTIONS_PER_BLOCK) + 1;
  return {
    id: `q-${String(order).padStart(2, "0")}`,
    contestId,
    order,
    blockNumber,
    category,
    type: "MCQ",
    prompt,
    codeLanguage: null,
    options: options.map((label, index) => ({
      id: `${String.fromCharCode(97 + index)}`,
      label
    })),
    correctOptionId: String.fromCharCode(97 + correctIndex),
    explanation,
    gradingRubric: null,
    maxScore: 1
  };
}

function subjective(
  order: number,
  category: ContestQuestion["category"],
  prompt: string,
  codeLanguage: string,
  gradingRubric: string
): ContestQuestion {
  const blockNumber = Math.floor((order - 1) / QUESTIONS_PER_BLOCK) + 1;
  return {
    id: `q-${String(order).padStart(2, "0")}`,
    contestId,
    order,
    blockNumber,
    category,
    type: "SUBJECTIVE",
    prompt,
    codeLanguage,
    options: null,
    correctOptionId: null,
    explanation: null,
    gradingRubric,
    maxScore: 5
  };
}

export const questions: ContestQuestion[] = [
  mcq(
    1,
    "FRONTEND",
    "A React component calls setState twice inside the same click handler using functional updaters. What should you expect in React 18?",
    [
      "Both updates are batched and each updater receives the latest intermediate state.",
      "Only the last update is applied because batching drops earlier updates.",
      "The component renders synchronously after each setState call.",
      "The state is mutated in place before the handler returns."
    ],
    0,
    "React batches event updates, and functional updaters compose safely."
  ),
  mcq(
    2,
    "FRONTEND",
    "Which key choice best preserves component identity when rendering a reorderable list?",
    [
      "The array index",
      "A stable unique item id from the data model",
      "A random UUID generated during render",
      "The item label after lowercasing"
    ],
    1,
    "Stable data ids let reconciliation preserve the right component instances."
  ),
  mcq(
    3,
    "FRONTEND",
    "A useEffect reads a prop but the prop is absent from the dependency list. What is the main risk?",
    [
      "The effect may observe a stale closure after the prop changes.",
      "The component will never mount.",
      "React will serialize the prop into HTML.",
      "The prop becomes globally mutable."
    ],
    0,
    "Missing dependencies commonly produce stale effect closures."
  ),
  mcq(
    4,
    "FRONTEND",
    "Which browser task ordering is most accurate after a resolved Promise and setTimeout(0) are scheduled in the same turn?",
    [
      "The timeout callback runs before promise reactions.",
      "Promise microtasks run before the next macrotask timeout.",
      "They run in nondeterministic order.",
      "Both run only after the next paint in all browsers."
    ],
    1,
    "Microtasks drain before the event loop advances to timer tasks."
  ),
  mcq(
    5,
    "FRONTEND",
    "A controlled input feels slow because filtering 20,000 records runs on each keypress. Which change most directly improves typing responsiveness?",
    [
      "Move the filter result into localStorage.",
      "Debounce or defer the expensive filter work and keep the input state immediate.",
      "Wrap every row with useMemo without changing data flow.",
      "Convert the input to contenteditable."
    ],
    1,
    "Keep urgent input updates separate from expensive derived work."
  ),
  mcq(
    6,
    "FRONTEND",
    "What does React.memo primarily prevent?",
    [
      "Rendering caused by parent re-render when props are referentially equal.",
      "State updates inside the memoized component.",
      "Effects from running after dependency changes.",
      "Network requests from being made twice."
    ],
    0,
    "React.memo skips child render when props compare equal."
  ),
  mcq(
    7,
    "FRONTEND",
    "Which accessibility pattern is required for a custom button built with a div?",
    [
      'Add role="button", keyboard activation for Enter/Space, focusability, and accessible name.',
      "Use only a hover style.",
      'Add aria-hidden="true".',
      "Set tabIndex to -1 and rely on mouse events."
    ],
    0,
    "Interactive non-button elements need role, keyboard, focus, and name support."
  ),
  mcq(
    8,
    "FRONTEND",
    "Why can mutating an object in React state and passing the same reference to setState fail to update the UI?",
    [
      "React compares references to decide whether state changed.",
      "Objects cannot be stored in React state.",
      "setState only accepts strings.",
      "Mutation automatically triggers Suspense."
    ],
    0,
    "Same references can bail out; immutable updates expose changes."
  ),
  mcq(
    9,
    "FRONTEND",
    "In a frontend architecture, which boundary is usually healthiest?",
    [
      "UI components call SQL directly.",
      "Feature modules own UI and client state while server APIs own secrets and authoritative validation.",
      "All data fetching lives in CSS modules.",
      "Every component imports every global store."
    ],
    1,
    "Clear client/server and feature boundaries reduce coupling and leaks."
  ),
  mcq(
    10,
    "FRONTEND",
    "What is the best reason to virtualize a long table?",
    [
      "It encrypts row data in memory.",
      "It renders only visible rows to reduce DOM work.",
      "It prevents HTTP caching.",
      "It replaces semantic table markup with canvas."
    ],
    1,
    "Virtualization reduces DOM nodes and layout cost."
  ),
  subjective(
    11,
    "FRONTEND",
    "Write a TypeScript React hook named usePrevious<T>(value: T): T | undefined. It should return undefined on the first render and the previous render's value afterward. You may use standard React hooks only.",
    "typescript",
    "Pass if it uses useRef plus useEffect or equivalent render-safe logic, preserves generics, returns undefined initially, and does not trigger extra renders. Fail if it mutates state during render or returns the current value."
  ),
  subjective(
    12,
    "FRONTEND",
    "Write a TypeScript debounced-search hook. It should accept a query string and delay in milliseconds, return the debounced query, clear pending timers on change/unmount, and avoid stale timer updates.",
    "typescript",
    "Pass if it uses effect cleanup, stores immediate/debounced values correctly, handles delay changes, and does not leak timers. Fail if it debounces by blocking input or omits cleanup."
  ),

  mcq(
    13,
    "BACKEND",
    "In Node.js, why can a CPU-heavy JSON transformation block unrelated HTTP requests?",
    [
      "It monopolizes the single JavaScript event loop thread.",
      "HTTP uses UDP by default.",
      "Promises always run on a separate CPU core.",
      "The kernel refuses concurrent sockets."
    ],
    0,
    "CPU work blocks the JS event loop."
  ),
  mcq(
    14,
    "BACKEND",
    "Which HTTP status is most appropriate for a valid request that conflicts with an immutable prior answer?",
    ["200", "201", "409", "502"],
    2,
    "409 indicates conflict with current resource state."
  ),
  mcq(
    15,
    "BACKEND",
    "For OAuth sign-in, what should the application use as the public leaderboard identity?",
    [
      "Email address",
      "Google access token",
      "User-chosen unique username",
      "Database connection string"
    ],
    2,
    "Email is private; a username is the public handle."
  ),
  mcq(
    16,
    "BACKEND",
    "Why wrap block result insertion and aggregate count updates in one PostgreSQL transaction?",
    [
      "To make partial commits impossible when a worker crashes.",
      "To make queries slower intentionally.",
      "To bypass unique constraints.",
      "To execute JavaScript in PostgreSQL."
    ],
    0,
    "Atomic transactions prevent split-brain persistence."
  ),
  mcq(
    17,
    "BACKEND",
    "Which Redis operation pattern prevents overwriting an existing answer?",
    [
      "HSET only",
      "HGETALL only",
      "HSETNX or a Lua script that checks and writes atomically",
      "DEL followed by HSET"
    ],
    2,
    "HSETNX/Lua can atomically reject duplicates."
  ),
  mcq(
    18,
    "BACKEND",
    "A rate limiter should count requests by user and minute. Which storage pattern is most reliable in Redis?",
    [
      "A key with INCR and an expiry set only when the key is first created.",
      "A global variable in the route handler.",
      "A cookie controlled by the browser.",
      "An HTML hidden input."
    ],
    0,
    "INCR plus initial EXPIRE is an atomic-ish fixed window pattern."
  ),
  mcq(
    19,
    "BACKEND",
    "What makes an API operation idempotent?",
    [
      "Repeating it has the same durable effect as doing it once.",
      "It always returns HTTP 500.",
      "It requires a browser refresh.",
      "It never writes to storage."
    ],
    0,
    "Idempotency is about repeat effects, not read-only behavior."
  ),
  mcq(
    20,
    "BACKEND",
    "Which design best protects answer keys?",
    [
      "Send correctOptionId to the client and hide it with CSS.",
      "Grade on the server and serialize only public question fields.",
      "Store keys in localStorage.",
      "Put keys in a JWT."
    ],
    1,
    "Answer keys must remain server-side only."
  ),
  mcq(
    21,
    "BACKEND",
    "In distributed systems, at-least-once delivery requires consumers to be:",
    ["Idempotent", "Stateful only in RAM", "Unauthenticated", "Randomized"],
    0,
    "Retries can deliver duplicates, so consumers must be idempotent."
  ),
  mcq(
    22,
    "BACKEND",
    "Which database constraint prevents a participant from starting two attempts for the same contest?",
    [
      "UNIQUE(userId, contestId)",
      "UNIQUE(email, image)",
      "CHECK(correctCount > 0)",
      "FOREIGN KEY(questionId) only"
    ],
    0,
    "The user-contest unique constraint enforces one attempt."
  ),
  subjective(
    23,
    "BACKEND",
    "Write a TypeScript in-memory fixed-window rate limiter function allow(key: string): boolean. It should allow at most N requests per windowMs, reset after the window, and be clear about its single-process limitation.",
    "typescript",
    "Pass if it tracks count and window expiration per key, resets after expiry, rejects above limit, and notes single-process memory limitation. Fail if it trusts client-provided counts."
  ),
  subjective(
    24,
    "BACKEND",
    "Write a TypeScript concurrency-limited Promise runner runLimited<T>(tasks, limit). It should execute async task functions with at most limit active at a time, preserve result order, and reject on task failure.",
    "typescript",
    "Pass if it enforces max concurrency, preserves order, resolves all results, rejects on errors, and handles empty tasks. Fail if it starts all tasks immediately."
  ),

  mcq(
    25,
    "DEVOPS",
    "Why use a multi-stage Docker build for a Node.js app?",
    [
      "To keep the runtime image smaller and exclude build-only dependencies.",
      "To run two kernels in one container.",
      "To remove the need for a package lock.",
      "To make DNS resolution unnecessary."
    ],
    0,
    "Build artifacts can be copied into a slimmer runtime stage."
  ),
  mcq(
    26,
    "DEVOPS",
    "In Kubernetes, what is the main purpose of a readiness probe?",
    [
      "Signal whether a pod should receive traffic.",
      "Encrypt container logs.",
      "Build the image.",
      "Create DNS records at the registrar."
    ],
    0,
    "Readiness controls service traffic routing."
  ),
  mcq(
    27,
    "DEVOPS",
    "A blue-green deployment reduces risk by:",
    [
      "Keeping old and new environments available and switching traffic after validation.",
      "Deploying directly into production with no health checks.",
      "Deleting the previous release first.",
      "Changing source control history."
    ],
    0,
    "Blue-green allows validation and fast rollback."
  ),
  mcq(
    28,
    "DEVOPS",
    "Which Nginx behavior is typical of a reverse proxy?",
    [
      "Accept client requests and forward them to upstream application servers.",
      "Compile TypeScript.",
      "Manage PostgreSQL row locks.",
      "Mint OAuth tokens."
    ],
    0,
    "Reverse proxies forward requests to upstreams."
  ),
  mcq(
    29,
    "DEVOPS",
    "DNS TTL controls:",
    [
      "How long resolvers may cache a record.",
      "The TCP packet size.",
      "The number of pods in a ReplicaSet.",
      "The maximum Docker image size."
    ],
    0,
    "TTL is cache lifetime for DNS answers."
  ),
  mcq(
    30,
    "DEVOPS",
    "Which signal is most useful for detecting a crashing service?",
    [
      "Restart count and failing liveness probes",
      "Repository star count",
      "CSS bundle color palette",
      "OAuth consent screen logo"
    ],
    0,
    "Health probes and restarts reveal crash loops."
  ),
  mcq(
    31,
    "DEVOPS",
    "Why pin production image tags by digest or immutable version?",
    [
      "To make deployments reproducible.",
      "To disable HTTPS.",
      "To avoid all vulnerability scans.",
      "To share container memory."
    ],
    0,
    "Immutable references prevent unexpected image changes."
  ),
  mcq(
    32,
    "DEVOPS",
    "What does CI usually verify before merge?",
    [
      "Tests, type checks, linting, and build success.",
      "Only local browser history.",
      "Cloud provider billing address.",
      "Keyboard layout."
    ],
    0,
    "CI guards code health before integration."
  ),
  mcq(
    33,
    "DEVOPS",
    "A load balancer health check should generally hit:",
    [
      "A lightweight endpoint that verifies the app can serve traffic.",
      "An endpoint that performs a destructive migration.",
      "A page requiring manual captcha.",
      "A random third-party website."
    ],
    0,
    "Health checks need safe, cheap signal."
  ),
  mcq(
    34,
    "DEVOPS",
    "Which observability trio is most standard?",
    [
      "Logs, metrics, traces",
      "Fonts, icons, gradients",
      "Commits, branches, tags only",
      "Cookies, sessions, forms"
    ],
    0,
    "Logs/metrics/traces cover different debugging views."
  ),
  subjective(
    35,
    "DEVOPS",
    "Write a production-conscious Dockerfile for a basic Node.js HTTP app with one route and no database. It should install dependencies reproducibly, run as non-root where practical, expose the app port, and start the server.",
    "dockerfile",
    "Pass if it uses lockfile-aware install, copies only needed files, avoids running as root if possible, exposes a port, and starts with npm/bun/node appropriately. Fail if it bakes secrets or requires a database."
  ),
  subjective(
    36,
    "DEVOPS",
    "Describe a zero-downtime deployment strategy for a stateless HTTP service. Include health checks, rollback, and how you would monitor the rollout.",
    "text",
    "Pass if it names blue-green or rolling/canary, uses readiness/health checks, includes rollback, and monitors error rate/latency/restarts. Fail if it accepts downtime or lacks validation."
  ),

  mcq(
    37,
    "WEB3_SOLANA",
    "On Solana, a program account primarily contains:",
    [
      "Executable program code governed by an upgrade authority when upgradeable.",
      "A user's browser cookies.",
      "A private key.",
      "A DNS zone file."
    ],
    0,
    "Program accounts store executable code."
  ),
  mcq(
    38,
    "WEB3_SOLANA",
    "What is a signer in a Solana transaction?",
    [
      "An account whose private key authorizes part of the transaction.",
      "Any account mentioned in logs.",
      "A validator RPC URL.",
      "A token mint decimal value."
    ],
    0,
    "Signers authorize instructions."
  ),
  mcq(
    39,
    "WEB3_SOLANA",
    "A PDA is useful because it:",
    [
      "Provides a deterministic program-owned address without a private key.",
      "Stores unlimited data for free.",
      "Confirms transactions instantly.",
      "Makes all accounts writable."
    ],
    0,
    "PDAs are deterministic and program-signable."
  ),
  mcq(
    40,
    "WEB3_SOLANA",
    "Why must account writability be declared in an instruction?",
    [
      "The runtime uses it for locking and parallel execution safety.",
      "It changes the account public key.",
      "It avoids all transaction fees.",
      "It encrypts instruction data."
    ],
    0,
    "Read/write locks enable safe parallel execution."
  ),
  mcq(
    41,
    "WEB3_SOLANA",
    "Associated token accounts map:",
    [
      "A wallet and mint to a canonical token account.",
      "A DNS name to an IP.",
      "A React key to a component.",
      "An RPC node to a validator vote."
    ],
    0,
    "ATAs are canonical wallet-mint token accounts."
  ),
  mcq(
    42,
    "WEB3_SOLANA",
    "Which RPC call is commonly used to fetch recent transaction status?",
    ["getSignatureStatuses", "setInterval", "SELECT FOR UPDATE", "docker pull"],
    0,
    "getSignatureStatuses checks confirmation info."
  ),
  mcq(
    43,
    "WEB3_SOLANA",
    "What security issue occurs if a program fails to verify an expected account owner?",
    [
      "A malicious user may pass an account controlled by a different program.",
      "The UI changes color.",
      "The blockhash expires sooner.",
      "The RPC node disables JSON."
    ],
    0,
    "Owner checks prevent account substitution."
  ),
  mcq(
    44,
    "WEB3_SOLANA",
    "Why include a recent blockhash in a transaction?",
    [
      "To limit transaction lifetime and prevent indefinite replay.",
      "To choose a CSS theme.",
      "To store memo text off-chain.",
      "To make the transaction free."
    ],
    0,
    "Blockhashes bound transaction validity."
  ),
  mcq(
    45,
    "WEB3_SOLANA",
    "Instruction data is usually:",
    [
      "Program-specific serialized bytes interpreted by the program.",
      "Always JSON stored on-chain.",
      "A validator private key.",
      "A Docker layer digest."
    ],
    0,
    "Programs define their own instruction data encoding."
  ),
  mcq(
    46,
    "WEB3_SOLANA",
    "A client should treat processed confirmation as:",
    [
      "Fast but less final than confirmed/finalized.",
      "Equivalent to finalized forever.",
      "An error state.",
      "A private key proof."
    ],
    0,
    "Processed is earliest and least final."
  ),
  subjective(
    47,
    "WEB3_SOLANA",
    "Write pseudocode to derive a PDA for a user profile using seeds ['profile', userPublicKey]. Then describe the checks a program should perform before writing profile data.",
    "text",
    "Pass if it derives PDA with seeds and program id, mentions bump, verifies PDA/address, signer, owner/program authority, writable account, and size/rent expectations. Fail if it relies on a private key for PDA."
  ),
  subjective(
    48,
    "WEB3_SOLANA",
    "Given a wallet, mint, and token program, write pseudocode to find or create the associated token account before submitting a transfer. Include signer and confirmation considerations.",
    "text",
    "Pass if it derives ATA, checks existence, adds create ATA instruction if missing, signs with payer/owner as needed, sends transaction, and waits for confirmation. Fail if it transfers to an arbitrary unchecked account."
  ),

  mcq(
    49,
    "AI",
    "Embeddings are most useful for:",
    [
      "Comparing semantic similarity between text chunks.",
      "Executing SQL transactions.",
      "Signing OAuth JWTs.",
      "Compiling TypeScript."
    ],
    0,
    "Embeddings encode semantic similarity."
  ),
  mcq(
    50,
    "AI",
    "In RAG, why chunk documents?",
    [
      "To retrieve focused context that fits the model window.",
      "To hide documents from the retriever.",
      "To remove citations permanently.",
      "To make vector search impossible."
    ],
    0,
    "Chunking supports targeted retrieval and context limits."
  ),
  mcq(
    51,
    "AI",
    "Which retrieval metric is most concerned with whether relevant documents appear in the top results?",
    ["Recall@k", "CPU temperature", "CSS specificity", "DNS TTL"],
    0,
    "Recall@k measures relevant result coverage."
  ),
  mcq(
    52,
    "AI",
    "Structured output validation is valuable because:",
    [
      "The model can produce malformed JSON or wrong fields.",
      "It makes hallucination mathematically impossible.",
      "It removes the need for prompts.",
      "It trains the base model during inference."
    ],
    0,
    "Validation catches schema mismatches."
  ),
  mcq(
    53,
    "AI",
    "A tool-calling agent should include a maximum-iteration guard to:",
    [
      "Prevent infinite loops or runaway cost.",
      "Increase token limits automatically.",
      "Disable all function calls.",
      "Expose secrets to tools."
    ],
    0,
    "Iteration caps bound failures and cost."
  ),
  mcq(
    54,
    "AI",
    "Which prompt instruction best reduces unsupported claims in a grounded answer?",
    [
      "Answer only from provided context and say when context is insufficient.",
      "Always invent a confident answer.",
      "Ignore retrieved documents.",
      "Prefer longer answers regardless of evidence."
    ],
    0,
    "Grounding instructions reduce unsupported claims."
  ),
  mcq(
    55,
    "AI",
    "Why evaluate an AI grader with a held-out answer set?",
    [
      "To measure behavior on examples not used to tune the prompt.",
      "To make production slower.",
      "To replace authentication.",
      "To store user emails publicly."
    ],
    0,
    "Held-out evals measure generalization."
  ),
  mcq(
    56,
    "AI",
    "What is context-window pressure?",
    [
      "Important information may be omitted or diluted when too much text is supplied.",
      "The browser viewport is too narrow.",
      "Postgres locks a row.",
      "A Kubernetes pod has no service."
    ],
    0,
    "Large context can crowd out useful signal."
  ),
  mcq(
    57,
    "AI",
    "Which choice is safest for a model-generated database query workflow?",
    [
      "Constrain allowed operations and validate/parameterize before execution.",
      "Execute arbitrary model text directly.",
      "Put credentials in the prompt.",
      "Disable logging and approvals."
    ],
    0,
    "Tool boundaries and validation are essential."
  ),
  mcq(
    58,
    "AI",
    "Temperature should usually be low for deterministic grading because:",
    [
      "It reduces sampling variability.",
      "It increases max tokens.",
      "It bypasses schema validation.",
      "It hides the rubric."
    ],
    0,
    "Low temperature improves consistency."
  ),
  subjective(
    59,
    "AI",
    "Design a RAG pipeline for answering questions from product documentation. Include ingestion, chunking, embedding, retrieval, reranking or filtering, prompt assembly, citation handling, and evaluation.",
    "text",
    "Pass if it covers ingestion, chunking strategy, embeddings/vector store, retrieval, optional reranking, grounded prompt, citations, freshness, and evals. Fail if it sends all docs blindly without retrieval."
  ),
  subjective(
    60,
    "AI",
    "Write pseudocode for a tool-calling loop that can call searchDocs(query) and createTicket(summary). It must validate tool names/arguments, include a maximum-iteration guard, stop when the model returns a final answer, and avoid infinite loops.",
    "typescript",
    "Pass if it has max iterations, validates tool name/args, appends tool results, handles final answer, and stops on errors. Fail if it can loop forever or executes arbitrary tool names."
  )
];

if (questions.length !== TOTAL_QUESTIONS) {
  throw new Error(
    `Expected ${TOTAL_QUESTIONS} questions, received ${questions.length}`
  );
}

for (let index = 0; index < questions.length; index += 1) {
  const question = questions[index];
  if (question.order !== index + 1) {
    throw new Error(`Question order mismatch at ${question.id}`);
  }
  if (question.blockNumber < 1 || question.blockNumber > BLOCK_COUNT) {
    throw new Error(`Invalid block for ${question.id}`);
  }
}

export function getQuestionByIndex(index: number) {
  return questions[index] ?? null;
}

export function getBlockQuestions(blockNumber: number) {
  return questions.filter((question) => question.blockNumber === blockNumber);
}

export function publicQuestion(question: ContestQuestion) {
  return {
    id: question.id,
    order: question.order,
    blockNumber: question.blockNumber,
    category: question.category,
    type: question.type,
    prompt: question.prompt,
    codeLanguage: question.codeLanguage,
    options: question.options,
    maxScore: question.maxScore
  };
}
