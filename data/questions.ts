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
    "What is debouncing commonly used for?",
    [
      "Executing a function on every event without delay",
      "Limiting a function to one execution per application session",
      "Delaying execution until events stop occurring for a specified time",
      "Running multiple asynchronous functions in parallel"
    ],
    2,
    "Debouncing delays execution until events stop firing for the configured delay."
  ),
  mcq(
    2,
    "FRONTEND",
    "When does a cleanup function returned from useEffect run?",
    [
      "Only when the browser closes",
      "Before the effect runs again and when the component unmounts",
      "Immediately after every state update",
      "Before the component's first render"
    ],
    1,
    "React runs an effect cleanup before the effect re-runs and when the component unmounts."
  ),
  mcq(
    3,
    "FRONTEND",
    "What is the purpose of event.preventDefault()?",
    [
      "It stops the event from bubbling",
      "It removes all event listeners",
      "It prevents the browser's default action for the event",
      "It prevents JavaScript from executing"
    ],
    2,
    "preventDefault prevents the browser's built-in default behavior for that event."
  ),
  mcq(
    4,
    "FRONTEND",
    `What will the following code print?

const user = {
  name: "Rahul",
  greet() {
    setTimeout(function () {
      console.log(this.name);
    }, 0);
  }
};

user.greet();`,
    ["Rahul", "undefined", "null", "It throws a syntax error"],
    1,
    "The regular function passed to setTimeout has its own this binding, so this.name is undefined in this context."
  ),
  mcq(
    5,
    "FRONTEND",
    "What is a closure in JavaScript?",
    [
      "A function bundled with access to its surrounding lexical scope",
      "A function that cannot accept arguments",
      "A method used to terminate the JavaScript runtime",
      "An object that automatically deletes its properties"
    ],
    0,
    "A closure is a function plus access to variables from its surrounding lexical scope."
  ),
  mcq(
    6,
    "FRONTEND",
    "Which statement about localStorage is correct?",
    [
      "It is automatically cleared when the browser tab closes",
      "It can store JavaScript objects directly",
      "Its data persists until it is explicitly removed",
      "It is automatically sent with every HTTP request"
    ],
    2,
    "localStorage persists data until code or the user explicitly removes it."
  ),
  mcq(
    7,
    "FRONTEND",
    "What is the difference between useMemo and useCallback?",
    [
      "useMemo caches a value, while useCallback caches a function reference",
      "useMemo caches functions, while useCallback caches objects",
      "useMemo prevents rendering, while useCallback triggers rendering",
      "There is no difference"
    ],
    0,
    "useMemo memoizes a computed value; useCallback memoizes a callback function reference."
  ),
  mcq(
    8,
    "FRONTEND",
    "Why should React list items have a stable key prop?",
    [
      "To apply CSS styles to each item",
      "To make every list item globally unique",
      "To help React identify which items changed, moved, or were removed",
      "To prevent the entire list from re-rendering"
    ],
    2,
    "Stable keys help React match list items across renders when items change, move, or are removed."
  ),
  mcq(
    9,
    "FRONTEND",
    `What is the output order of the following code?

console.log("A");

setTimeout(() => console.log("B"), 0);

Promise.resolve().then(() => console.log("C"));

console.log("D");`,
    ["A, B, C, D", "A, D, B, C", "A, D, C, B", "A, C, D, B"],
    2,
    "Synchronous logs run first, promise microtasks run before timer macrotasks, so the order is A, D, C, B."
  ),
  mcq(
    10,
    "FRONTEND",
    "What is live reloading in frontend development?",
    [
      "Updating only the changed module while preserving the application state",
      "Automatically reloading the entire page when a source file changes",
      "Updating the production website without redeployment",
      "Re-rendering a React component whenever its state changes"
    ],
    1,
    "Live reloading refreshes the entire page when source files change, unlike hot reloading which may preserve state."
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
    "What happens if an Express middleware neither sends a response nor calls next()?",
    [
      "Express skips to the next route handler after a timeout",
      "Express automatically sends a 204 response",
      "The request remains pending until it times out or the connection closes",
      "Express throws a synchronous exception"
    ],
    2,
    "Middleware must either finish the response or pass control; otherwise the request hangs."
  ),
  mcq(
    14,
    "BACKEND",
    "Which status code should be returned when valid authentication is required but the credentials are missing or invalid?",
    ["400", "401", "403", "422"],
    1,
    "401 indicates authentication is required or the provided credentials are invalid."
  ),
  mcq(
    15,
    "BACKEND",
    "Which statement correctly distinguishes authentication from authorization?",
    [
      "Authentication identifies the resource; authorization validates the request body",
      "Authentication verifies identity; authorization checks whether that identity can perform an action",
      "Authentication applies only to users; authorization applies only to services",
      "Authentication happens after authorization"
    ],
    1,
    "Authentication proves who the caller is; authorization decides what that caller may do."
  ),
  mcq(
    16,
    "BACKEND",
    "Why should passwords be hashed using bcrypt or Argon2 rather than a general-purpose fast hash such as SHA-256?",
    [
      "SHA-256 cannot generate a deterministic output",
      "bcrypt and Argon2 are intentionally slow and support salts, making brute-force attacks more expensive",
      "bcrypt and Argon2 allow the original password to be recovered securely",
      "SHA-256 hashes cannot be stored in relational databases"
    ],
    1,
    "Password hashes should be salted and deliberately expensive to slow brute-force attacks."
  ),
  mcq(
    17,
    "BACKEND",
    "What is an important trade-off of adding an index to a database column?",
    [
      "It can improve reads but adds storage cost and write overhead",
      "It improves both reads and writes without using additional storage",
      "It guarantees that every query on the table will use the index",
      "It prevents the indexed column from being updated"
    ],
    0,
    "Indexes speed many reads but consume storage and add work when rows are written."
  ),
  mcq(
    18,
    "BACKEND",
    "What is the primary purpose of database connection pooling?",
    [
      "To guarantee that every request gets a dedicated connection",
      "To reuse a bounded number of connections and avoid repeated connection setup",
      "To execute every database query concurrently",
      "To replicate database connections across regions"
    ],
    1,
    "Connection pools reuse a controlled set of database connections instead of opening a new one per query."
  ),
  mcq(
    19,
    "BACKEND",
    "What is a race condition?",
    [
      "A failure caused only by multiple servers writing to the same database",
      "A situation where the result depends on the timing or ordering of concurrent operations",
      "A request that exceeds the server's configured timeout",
      "A transaction that contains more than one database query"
    ],
    1,
    "Race conditions happen when timing or interleaving of concurrent operations changes the result."
  ),
  mcq(
    20,
    "BACKEND",
    "Why is consistent hashing commonly used in distributed systems?",
    [
      "It guarantees that all servers receive exactly the same number of keys",
      "It minimizes how many keys must be reassigned when nodes are added or removed",
      "It ensures that a key is permanently assigned to one physical server",
      "It removes the need for replication"
    ],
    1,
    "Consistent hashing reduces key movement when the node set changes."
  ),
  mcq(
    21,
    "BACKEND",
    "What is the main difference between horizontal and vertical partitioning?",
    [
      "Horizontal partitioning divides rows, while vertical partitioning divides columns",
      "Horizontal partitioning divides columns, while vertical partitioning divides rows",
      "Horizontal partitioning requires multiple databases, while vertical partitioning cannot use multiple databases",
      "Horizontal partitioning is used only for SQL databases"
    ],
    0,
    "Horizontal partitioning splits rows across partitions; vertical partitioning splits columns."
  ),
  mcq(
    22,
    "BACKEND",
    "What is a major challenge when selecting a shard key?",
    [
      "The shard key must always be an auto-incrementing integer",
      "A poorly distributed shard key can create hotspots and uneven data distribution",
      "The shard key prevents the database from creating indexes",
      "The shard key must be changed for every query"
    ],
    1,
    "A bad shard key can concentrate load on a small number of shards."
  ),
  subjective(
    23,
    "BACKEND",
    `Implement this Express authentication middleware in TypeScript:

function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): void

Requirements:
- Read the Authorization header.
- It must follow the format Bearer <token>.
- Return status 401 if the header or token is missing.
- Call verifyToken(token).
- Store the returned user in req.user.
- Call next() when authentication succeeds.
- Return status 401 if verifyToken throws.

Assume this function already exists:

declare function verifyToken(token: string): {
  id: string;
  role: string;
};`,
    "typescript",
    "Pass if it parses the Bearer header, returns 401 for missing/invalid tokens, catches verifyToken errors, assigns req.user, and calls next only on success. Fail if it accepts malformed headers or forgets to stop after 401."
  ),
  subjective(
    24,
    "BACKEND",
    `Complete the following function:

const bookedSeats = new Set<string>();

function bookSeat(seatId: string): {
  success: boolean;
  message: string;
} {
  // Implement
}

Requirements:
- If the seat is available, add it to bookedSeats and return { success: true, message: "Seat booked" }.
- If the seat is already booked, return { success: false, message: "Seat already booked" }.
- The same seat must never be booked twice.`,
    "typescript",
    "Pass if it checks the Set before adding, returns the exact success/failure shapes, and never adds the same seat twice. Fail if it always adds, forgets the duplicate check, or returns inconsistent messages."
  ),

  mcq(
    25,
    "DEVOPS",
    "In a Dockerfile, why is it usually better to copy dependency files and install dependencies before copying the full application source?",
    [
      "It makes the final image run as root",
      "It improves Docker layer caching during rebuilds",
      "It disables unused environment variables",
      "It prevents containers from exposing ports"
    ],
    1,
    "Stable dependency layers can be reused when only application code changes."
  ),
  mcq(
    26,
    "DEVOPS",
    "What is the main benefit of using environment variables for app configuration in containers?",
    [
      "They make images smaller",
      "They allow configuration changes without rebuilding the image",
      "They automatically encrypt secrets",
      "They replace the need for logging"
    ],
    1,
    "Environment variables separate deploy-time configuration from the built artifact."
  ),
  mcq(
    27,
    "DEVOPS",
    "A CI job passes locally but fails in the pipeline because a command is missing. What is the most likely issue?",
    [
      "The production database is down",
      "The CI runner environment lacks a required dependency",
      "The Docker image has too many layers",
      "The app has too many health checks"
    ],
    1,
    "CI jobs run in separate environments that must explicitly install required tools."
  ),
  mcq(
    28,
    "DEVOPS",
    "What is the recommended way for a containerized app to emit logs?",
    [
      "Write only to a file inside the container",
      "Print logs to stdout and stderr",
      "Store logs in environment variables",
      "Disable logs in production"
    ],
    1,
    "Container platforms collect stdout and stderr for centralized logging."
  ),
  mcq(
    29,
    "DEVOPS",
    "What should a good application health check usually verify?",
    [
      "That the process is running and critical dependencies are reachable",
      "That every user-facing feature has been tested",
      "That CPU usage is always below 5%",
      "That the latest deployment was manual"
    ],
    0,
    "Health checks should indicate whether the service can actually handle traffic."
  ),
  mcq(
    30,
    "DEVOPS",
    "What is a common role of a reverse proxy such as Nginx or Traefik?",
    [
      "Compile application source code",
      "Route external requests to internal services",
      "Replace application unit tests",
      "Store container images"
    ],
    1,
    "Reverse proxies commonly handle routing, TLS termination, and load balancing."
  ),
  mcq(
    31,
    "DEVOPS",
    "In Docker Compose, how can one service usually reach another service on the same compose network?",
    [
      "By using the other service's container ID only",
      "By using localhost",
      "By using the other service's name as a hostname",
      "By using the host machine's public IP"
    ],
    2,
    "Compose provides service-name DNS resolution within the project network."
  ),
  mcq(
    32,
    "DEVOPS",
    "What is the main advantage of a rolling deployment?",
    [
      "It deploys without building artifacts",
      "It updates instances gradually to reduce downtime",
      "It disables monitoring during release",
      "It guarantees no bugs reach production"
    ],
    1,
    "Rolling deployments replace instances incrementally while keeping service available."
  ),
  mcq(
    33,
    "DEVOPS",
    "If a stateless web service is CPU-bound under high traffic, what is a typical first scaling approach?",
    [
      "Add more replicas behind a load balancer",
      "Store session state in local memory",
      "Remove the health check endpoint",
      "Put logs inside the Docker image"
    ],
    0,
    "Stateless services are easier to scale horizontally with multiple replicas."
  ),
  mcq(
    34,
    "DEVOPS",
    "Which practice is safest for handling production secrets in CI/CD?",
    [
      "Commit secrets to the repository for repeatability",
      "Print secrets in logs for debugging",
      "Store secrets in the CI/CD secret manager or vault",
      "Hard-code secrets into the Dockerfile"
    ],
    2,
    "Secret managers reduce accidental exposure and avoid embedding secrets in source or images."
  ),
  subjective(
    35,
    "DEVOPS",
    "Write a small Dockerfile for a Node.js API that installs dependencies, copies source code, exposes port 3000, and starts the app with npm start. Include one improvement that helps rebuild performance.",
    "dockerfile",
    "Pass if it uses a suitable Node base image, copies package files before full source for caching, installs dependencies reproducibly, exposes port 3000, and starts with npm start. Fail if it bakes secrets, omits dependency install, or cannot start the app."
  ),
  subjective(
    36,
    "DEVOPS",
    "Given an app behind a reverse proxy that intermittently returns 502 errors after deployment, list the first 5 checks you would perform and explain why each matters.",
    "text",
    "Pass if it checks app process status, container logs, proxy upstream configuration, port/network connectivity, readiness/health checks, recent env/config changes, and deployment timing. Fail if it gives only vague restart advice."
  ),

  mcq(
    37,
    "WEB3_SOLANA",
    "A Solana wallet signature over an arbitrary message most directly proves that:",
    [
      "The signer owns enough SOL to pay fees",
      "The signer controls the private key for the public key",
      "The transaction has already been confirmed on-chain",
      "The signer owns every token account in the wallet"
    ],
    1,
    "A valid signature proves control of the private key corresponding to the public key."
  ),
  mcq(
    38,
    "WEB3_SOLANA",
    "Who normally pays the transaction fee on Solana?",
    [
      "The first writable account",
      "The program being called",
      "The fee payer account specified in the transaction",
      "The validator that processes the transaction"
    ],
    2,
    "Solana transactions include a fee payer, which signs and pays lamports for the transaction fee."
  ),
  mcq(
    39,
    "WEB3_SOLANA",
    "Why does a Solana transaction include a recent blockhash?",
    [
      "To encrypt the transaction instructions",
      "To prevent old transactions from being replayed indefinitely",
      "To identify the program owner of each account",
      "To calculate token decimals"
    ],
    1,
    "Recent blockhashes give transactions a limited validity window and help prevent replay."
  ),
  mcq(
    40,
    "WEB3_SOLANA",
    "Which statement about PDAs is correct?",
    [
      "A PDA has a private key controlled by the user",
      "A PDA can sign directly using a normal wallet signature",
      "A PDA is derived from seeds and a program ID",
      "A PDA must always hold exactly 1 SOL"
    ],
    2,
    "PDAs are deterministic addresses derived from seeds plus the owning program ID."
  ),
  mcq(
    41,
    "WEB3_SOLANA",
    "On Solana, an account's owner field indicates:",
    [
      "The wallet allowed to withdraw SOL from it",
      "The program allowed to modify its data",
      "The validator storing the account",
      "The token mint associated with it"
    ],
    1,
    "Only the owning program can change an account's data."
  ),
  mcq(
    42,
    "WEB3_SOLANA",
    "How many lamports are in 1 SOL?",
    ["1,000", "1,000,000", "1,000,000,000", "10,000,000,000"],
    2,
    "1 SOL equals 1 billion lamports."
  ),
  mcq(
    43,
    "WEB3_SOLANA",
    "Why might a developer add a Compute Budget instruction to a transaction?",
    [
      "To increase the token supply",
      "To request more compute units or set a priority fee",
      "To make a PDA rent-exempt automatically",
      "To skip signature verification"
    ],
    1,
    "Compute Budget instructions can request compute limits and configure priority fees."
  ),
  mcq(
    44,
    "WEB3_SOLANA",
    "Which RPC call is commonly used to simulate a transaction before submitting it?",
    ["getBalance", "simulateTransaction", "getEpochInfo", "requestAirdrop"],
    1,
    "simulateTransaction helps inspect logs and possible failures without committing the transaction."
  ),
  mcq(
    45,
    "WEB3_SOLANA",
    "What is the purpose of an Associated Token Account?",
    [
      "It stores a wallet's SOL balance",
      "It stores tokens of a specific mint for a specific wallet",
      "It stores validator vote credits",
      "It stores a program's executable bytecode"
    ],
    1,
    "An ATA is the standard token account for a wallet and mint pair."
  ),
  mcq(
    46,
    "WEB3_SOLANA",
    "Which is the safest practice when building a Solana program instruction?",
    [
      "Trust all account addresses passed by the client",
      "Verify account owners, expected seeds, and signer permissions",
      "Store user private keys in program accounts",
      "Skip checks if the frontend already validates inputs"
    ],
    1,
    "On-chain programs must validate accounts, ownership, signer requirements, and PDA derivations themselves."
  ),
  subjective(
    47,
    "WEB3_SOLANA",
    "Explain, in simple terms, the lifecycle of a Solana transaction from wallet signing to confirmation. Mention signatures, fee payer, recent blockhash, RPC submission, validator execution, and confirmation.",
    "text",
    "Pass if it clearly explains signing, fee payer, blockhash validity, RPC submission, execution, and confirmation/finality. Fail if it only describes sending SOL or gives a vague wallet-level answer."
  ),
  subjective(
    48,
    "WEB3_SOLANA",
    `Write pseudocode or TypeScript-like code for deriving a PDA for a user profile account using seeds such as "profile" and the user's public key. Then list two checks a Solana program should perform before updating that profile account.`,
    "text",
    "Pass if it uses deterministic PDA derivation with seeds and program ID, includes the bump concept, and lists checks such as signer verification, PDA seed validation, owner validation, or writable account requirement. Fail if it confuses a PDA with random keypair generation."
  ),

  mcq(
    49,
    "AI",
    "A user asks a model to summarize a 120-page policy document, but the model's context window cannot fit the full text. What is the best first design choice?",
    [
      "Paste the first half only and ask for a summary",
      "Chunk the document and summarize or retrieve relevant sections before final synthesis",
      "Increase temperature so the model generalizes better",
      "Ask the model to infer missing sections from the title"
    ],
    1,
    "Chunking plus retrieval or staged summarization keeps relevant evidence available without exceeding context limits."
  ),
  mcq(
    50,
    "AI",
    "Which instruction most improves reliability for an AI assistant answering from supplied documents?",
    [
      "Be creative and helpful.",
      "Answer only using the provided context; cite the paragraph IDs used; say not enough information if absent.",
      "Always give a confident answer.",
      "Use your general knowledge when needed."
    ],
    1,
    "Grounding, citation requirements, and refusal conditions reduce unsupported answers."
  ),
  mcq(
    51,
    "AI",
    "You are testing whether a support chatbot correctly refuses refund requests outside company policy. What is the strongest eval setup?",
    [
      "Manually try two obvious examples",
      "Test only happy-path refund requests",
      "Use a labeled dataset with in-policy, out-of-policy, ambiguous, and adversarial cases",
      "Measure only average response length"
    ],
    2,
    "A robust eval needs labeled edge cases and adversarial examples aligned to the target behavior."
  ),
  mcq(
    52,
    "AI",
    "For a production system generating legal-style contract summaries, which setting is usually most appropriate?",
    [
      "High temperature for variety",
      "Low temperature for consistency",
      "Maximum randomness to avoid repetition",
      "No system prompt to preserve flexibility"
    ],
    1,
    "Low temperature generally improves determinism and consistency for factual, high-precision tasks."
  ),
  mcq(
    53,
    "AI",
    "A RAG system often returns irrelevant chunks even though the answer exists in the knowledge base. What should you investigate first?",
    [
      "Whether the UI colors are distracting",
      "Chunking strategy, embedding model fit, metadata filters, and top-k retrieval quality",
      "Whether the model has enough creativity",
      "Whether the final answer is long enough"
    ],
    1,
    "Retrieval failures usually come from indexing, chunking, embedding, ranking, or filtering problems."
  ),
  mcq(
    54,
    "AI",
    "What does an embedding model primarily produce?",
    [
      "A compressed executable file",
      "A vector representation that captures semantic similarity",
      "A deterministic citation list",
      "A rewritten version of the prompt"
    ],
    1,
    "Embeddings map text into vectors so similar meanings are close in vector space."
  ),
  mcq(
    55,
    "AI",
    "An AI agent can call a calendar API. What is the safest pattern before creating an event?",
    [
      "Create the event immediately if the user mentions a date",
      "Ask for confirmation after showing parsed event details",
      "Guess missing fields silently",
      "Disable all tool calls"
    ],
    1,
    "Confirmation before side-effectful actions prevents accidental or incorrect external changes."
  ),
  mcq(
    56,
    "AI",
    "An agent repeatedly searches the web, summarizes results, then searches again without progress. What control would best prevent this?",
    [
      "Increase max tokens only",
      "Add loop limits, stopping criteria, and a progress check against the task goal",
      "Remove all intermediate reasoning",
      "Raise temperature"
    ],
    1,
    "Agent loops need explicit budgets, termination rules, and state checks to avoid unbounded behavior."
  ),
  mcq(
    57,
    "AI",
    "Which response strategy best reduces hallucination when the retrieved context does not contain the answer?",
    [
      "Provide the most likely answer from memory",
      "Say the answer is not supported by the provided context",
      "Invent a citation that sounds plausible",
      "Answer vaguely to avoid being wrong"
    ],
    1,
    "Explicit uncertainty and grounding constraints reduce fabricated claims."
  ),
  mcq(
    58,
    "AI",
    "A chatbot for financial education must avoid giving personalized investment advice. Which guardrail is most appropriate?",
    [
      "Block all finance-related questions",
      "Allow general education but refuse personalized buy/sell recommendations",
      "Always recommend index funds",
      "Answer only in short sentences"
    ],
    1,
    "A targeted policy boundary preserves useful educational behavior while avoiding regulated advice."
  ),
  subjective(
    59,
    "AI",
    "Design a simple RAG pipeline for an internal company policy assistant. Include ingestion, chunking, retrieval, prompt construction, answer generation, and hallucination mitigation.",
    "text",
    "Pass if it covers clear pipeline stages, sensible chunking/retrieval choices, citations or source IDs, fallback when evidence is missing, and limitations such as stale documents or bad retrieval. Fail if it sends all docs blindly without retrieval."
  ),
  subjective(
    60,
    "AI",
    "Write a small eval plan for an AI assistant that uses tools to book meeting rooms. Include at least five test cases and describe what would count as pass or fail.",
    "text",
    "Pass if it covers normal cases, missing information, conflicts, ambiguous times, permission/safety checks, confirmation before booking, and measurable pass/fail criteria. Fail if it only tests a happy path."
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
