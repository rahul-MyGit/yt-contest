"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useRef, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock3,
  Loader2,
  Save,
  Send
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  BLOCK_COUNT,
  CATEGORY_LABELS,
  CONTEST_RULES,
  QUESTIONS_PER_BLOCK,
  TOTAL_QUESTIONS
} from "@/lib/constants";
import { useNow } from "@/hooks/use-now";

const Monaco = dynamic(() => import("@monaco-editor/react"), {
  ssr: false,
  loading: () => (
    <textarea className="min-h-72 w-full rounded-md border bg-background p-3" />
  )
});

type Question = {
  id: string;
  order: number;
  blockNumber: number;
  category: keyof typeof CATEGORY_LABELS;
  type: "MCQ" | "SUBJECTIVE";
  prompt: string;
  codeLanguage: string | null;
  options: Array<{ id: string; label: string }> | null;
};

type AttemptPayload = {
  attemptId: string;
  status: "ANSWERING" | "COMPLETED" | "EXPIRED" | "GRADING";
  startedAt: string;
  expiresAt: string;
  completedBlocks: number;
  submittedBlocks: number[];
  currentBlock: number | null;
  sections: Array<{ blockNumber: number; questions: Question[] }>;
};

type SavedBlock = {
  answers: Record<string, string>;
  savedAt: Record<string, string>;
};

type BlockSubmitPayload = {
  autoSubmit?: boolean;
  answers: Array<{
    questionId: string;
    answer: string;
    submittedAt?: string;
  }>;
};

type BlockSubmitResult = {
  status: AttemptPayload["status"];
  blockResult: { correct: number; wrong: number };
  completedBlocks: number;
  submittedBlocks: number[];
  nextBlock: number | null;
  sections: AttemptPayload["sections"];
};

type EndContestResult = {
  status: AttemptPayload["status"];
  completedBlocks: number;
};

type FinalResultPayload = {
  rank: number | null;
  correctCount: number;
  wrongCount: number;
  completedBlocks: number;
  durationSeconds: number;
  blocks: Array<{ blockNumber: number; correct: number; wrong: number }>;
};

function storageKey(attemptId: string, blockNumber: number) {
  return `contest:${attemptId}:block:${blockNumber}:answers`;
}

function readSavedBlock(attemptId: string, blockNumber: number): SavedBlock {
  if (typeof window === "undefined") return { answers: {}, savedAt: {} };
  const raw = window.localStorage.getItem(storageKey(attemptId, blockNumber));
  if (!raw) return { answers: {}, savedAt: {} };
  try {
    const parsed = JSON.parse(raw) as Partial<SavedBlock>;
    return {
      answers: parsed.answers ?? {},
      savedAt: parsed.savedAt ?? {}
    };
  } catch {
    return { answers: {}, savedAt: {} };
  }
}

function writeSavedBlock(
  attemptId: string,
  blockNumber: number,
  block: SavedBlock
) {
  window.localStorage.setItem(
    storageKey(attemptId, blockNumber),
    JSON.stringify(block)
  );
}

async function parseJsonResponse<T>(
  response: Response,
  fallbackMessage: string
): Promise<T> {
  const body = await response.json();
  if (!response.ok) {
    throw new Error(body.message ?? fallbackMessage);
  }
  return body;
}

async function startContest() {
  return parseJsonResponse<AttemptPayload>(
    await fetch("/api/contest/start", { method: "POST" }),
    "Could not start contest."
  );
}

async function submitContestBlock(input: {
  attemptId: string;
  blockNumber: number;
  payload: BlockSubmitPayload;
}) {
  return parseJsonResponse<BlockSubmitResult>(
    await fetch(
      `/api/attempts/${input.attemptId}/blocks/${input.blockNumber}/submit`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(input.payload)
      }
    ),
    "Section submission failed."
  );
}

async function endContestRequest(attemptId: string) {
  return parseJsonResponse<EndContestResult>(
    await fetch(`/api/attempts/${attemptId}/end`, { method: "POST" }),
    "Could not end contest."
  );
}

async function fetchFinalResult(attemptId: string) {
  return parseJsonResponse<FinalResultPayload>(
    await fetch(`/api/attempts/${attemptId}/result`),
    "Could not load result."
  );
}

export function ContestClient() {
  const queryClient = useQueryClient();
  const [attempt, setAttempt] = useState<AttemptPayload | null>(null);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const [saved, setSaved] = useState<SavedBlock>({ answers: {}, savedAt: {} });
  const [activeBlock, setActiveBlock] = useState<number | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [confirmingSubmit, setConfirmingSubmit] = useState(false);
  const [confirmingEnd, setConfirmingEnd] = useState(false);
  const [autoSubmitted, setAutoSubmitted] = useState(false);
  const [error, setError] = useState("");
  const [blockResult, setBlockResult] = useState<{
    correct: number;
    wrong: number;
  } | null>(null);
  const now = useNow();
  const autoSubmitRef = useRef<(() => void) | null>(null);
  const startMutation = useMutation({
    mutationFn: startContest,
    onSuccess: (body) => {
      queryClient.setQueryData(["contest-attempt"], body);
      setAttempt(body);
      setBlockResult(null);
      setAutoSubmitted(false);
      hydrateLocalState(body);
    },
    onError: (mutationError) => {
      setError(mutationError.message);
    }
  });
  const submitMutation = useMutation({
    mutationFn: submitContestBlock,
    onSuccess: (body, variables) => {
      window.localStorage.removeItem(
        storageKey(variables.attemptId, variables.blockNumber)
      );
      setBlockResult(body.blockResult);
      setAttempt((current) => {
        if (!current) return current;
        const nextAttempt: AttemptPayload = {
          ...current,
          status: body.status,
          completedBlocks: body.completedBlocks,
          submittedBlocks: body.submittedBlocks,
          currentBlock: body.nextBlock,
          sections: body.sections
        };
        queryClient.setQueryData(["contest-attempt"], nextAttempt);
        hydrateLocalState(nextAttempt);
        return nextAttempt;
      });
      void queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      void queryClient.invalidateQueries({ queryKey: ["attempt-result"] });
    },
    onError: (mutationError) => {
      setError(mutationError.message);
    }
  });
  const endMutation = useMutation({
    mutationFn: endContestRequest,
    onSuccess: (body) => {
      if (!attempt) return;
      if (attempt.currentBlock) {
        window.localStorage.removeItem(
          storageKey(attempt.attemptId, activeBlock ?? attempt.currentBlock)
        );
      }
      const nextAttempt: AttemptPayload = {
        ...attempt,
        status: body.status,
        completedBlocks: body.completedBlocks,
        currentBlock: null,
        sections: attempt.sections
      };
      queryClient.setQueryData(["contest-attempt"], nextAttempt);
      setAttempt(nextAttempt);
      void queryClient.invalidateQueries({ queryKey: ["leaderboard"] });
      void queryClient.invalidateQueries({
        queryKey: ["attempt-result", attempt.attemptId]
      });
    },
    onError: (mutationError) => {
      setError(mutationError.message);
    }
  });
  const pending =
    startMutation.isPending ||
    submitMutation.isPending ||
    endMutation.isPending;

  const remaining = useMemo(() => {
    if (!attempt) return "";
    const seconds = Math.max(
      0,
      Math.floor((new Date(attempt.expiresAt).getTime() - now) / 1000)
    );
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }, [attempt, now]);

  const savedCount = useMemo(() => {
    const questions = activeQuestions();
    return questions.filter((question) => isSaved(question.id)).length;
  }, [attempt, activeBlock, drafts, saved]);

  function activeQuestions() {
    if (!attempt || !activeBlock) return [];
    return (
      attempt.sections.find((section) => section.blockNumber === activeBlock)
        ?.questions ?? []
    );
  }

  function hydrateLocalState(
    nextAttempt: AttemptPayload,
    blockNumber = nextAttempt.currentBlock
  ) {
    if (!blockNumber) {
      setDrafts({});
      setSaved({ answers: {}, savedAt: {} });
      setActiveBlock(null);
      return;
    }
    const nextSaved = readSavedBlock(nextAttempt.attemptId, blockNumber);
    setActiveBlock(blockNumber);
    setSaved(nextSaved);
    setDrafts(nextSaved.answers);
    setActiveIndex(0);
  }

  function selectBlock(blockNumber: number) {
    if (!attempt || attempt.submittedBlocks.includes(blockNumber)) return;
    hydrateLocalState(attempt, blockNumber);
    setError("");
    setBlockResult(null);
  }

  async function start() {
    setError("");
    startMutation.mutate();
  }

  function setDraft(questionId: string, value: string) {
    setDrafts((current) => ({ ...current, [questionId]: value }));
  }

  function isSaved(questionId: string) {
    const draft = drafts[questionId]?.trim() ?? "";
    return draft.length > 0 && saved.answers[questionId] === drafts[questionId];
  }

  function progressState(questionId: string) {
    const draft = drafts[questionId]?.trim() ?? "";
    if (!draft) return "empty";
    return isSaved(questionId) ? "saved" : "draft";
  }

  function saveQuestion(questionId: string) {
    if (!attempt || !activeBlock) return;
    const value = drafts[questionId]?.trim() ?? "";
    if (!value) return;
    const nextSaved = {
      answers: { ...saved.answers, [questionId]: drafts[questionId] },
      savedAt: { ...saved.savedAt, [questionId]: new Date().toISOString() }
    };
    setSaved(nextSaved);
    writeSavedBlock(attempt.attemptId, activeBlock, nextSaved);
  }

  function savedWithDrafts() {
    if (!attempt) return saved;
    const questions = activeQuestions();
    const now = new Date().toISOString();
    const nextSaved: SavedBlock = {
      answers: { ...saved.answers },
      savedAt: { ...saved.savedAt }
    };
    for (const question of questions) {
      const draft = drafts[question.id]?.trim();
      if (!draft) continue;
      nextSaved.answers[question.id] = drafts[question.id];
      nextSaved.savedAt[question.id] = nextSaved.savedAt[question.id] ?? now;
    }
    return nextSaved;
  }

  function submitBlock(options?: { autoSubmit?: boolean }) {
    if (!attempt || !activeBlock) return;
    const nextSaved = savedWithDrafts();
    setSaved(nextSaved);
    writeSavedBlock(attempt.attemptId, activeBlock, nextSaved);
    setConfirmingSubmit(false);
    setError("");
    submitMutation.mutate({
      attemptId: attempt.attemptId,
      blockNumber: activeBlock,
      payload: {
        autoSubmit: options?.autoSubmit,
        answers: activeQuestions()
          .filter((question) => {
            const answer = nextSaved.answers[question.id]?.trim();
            return Boolean(answer);
          })
          .map((question) => ({
            questionId: question.id,
            answer: nextSaved.answers[question.id],
            submittedAt: nextSaved.savedAt[question.id]
          }))
      }
    });
  }

  autoSubmitRef.current = () => {
    setAutoSubmitted(true);
    void submitBlock({ autoSubmit: true });
  };

  useEffect(() => {
    if (!attempt || !activeBlock || pending || autoSubmitted) return;
    if (attempt.status !== "ANSWERING") return;
    const milliseconds = new Date(attempt.expiresAt).getTime() - Date.now();
    if (milliseconds > 0) {
      const timeout = window.setTimeout(() => {
        autoSubmitRef.current?.();
      }, milliseconds);
      return () => window.clearTimeout(timeout);
    }
    autoSubmitRef.current?.();
  }, [
    attempt?.attemptId,
    attempt?.expiresAt,
    attempt?.status,
    activeBlock,
    pending,
    autoSubmitted
  ]);

  async function endContest() {
    if (!attempt) return;
    setConfirmingEnd(false);
    setError("");
    endMutation.mutate(attempt.attemptId);
  }

  if (!attempt) {
    return <ContestIntro pending={pending} error={error} onStart={start} />;
  }

  if (
    !activeBlock ||
    attempt.status === "COMPLETED" ||
    attempt.status === "EXPIRED"
  ) {
    return <FinalResult attemptId={attempt.attemptId} />;
  }

  const questions = activeQuestions();
  const completedQuestions =
    attempt.completedBlocks * QUESTIONS_PER_BLOCK + savedCount;
  const progress = (completedQuestions / TOTAL_QUESTIONS) * 100;
  const activeQuestion = questions[activeIndex] ?? questions[0];
  const answerCount = questions.filter((question) => {
    const answer =
      drafts[question.id]?.trim() || saved.answers[question.id]?.trim() || "";
    return Boolean(answer);
  }).length;
  const unansweredCount = QUESTIONS_PER_BLOCK - answerCount;
  const unsavedDraftCount = questions.filter((question) => {
    const draft = drafts[question.id]?.trim() ?? "";
    return draft.length > 0 && !isSaved(question.id);
  }).length;

  return (
    <div className="grid gap-5 lg:grid-cols-[280px_minmax(0,1fr)]">
      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <section className="rounded-lg border border-white/60 bg-white/85 p-4 text-slate-950 shadow-[0_18px_50px_rgba(15,23,42,0.08)] backdrop-blur">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-teal-700">
                Section
              </p>
              <h1 className="text-2xl font-semibold">
                {activeBlock} of {BLOCK_COUNT}
              </h1>
            </div>
            <div className="inline-flex items-center gap-2 rounded-md bg-slate-950 px-3 py-2 text-sm font-semibold text-white">
              <Clock3 className="h-4 w-4" />
              {remaining}
            </div>
          </div>
          <div className="mb-3 flex items-center justify-between text-sm text-slate-600">
            <span>Saved progress</span>
            <span>
              {savedCount}/{QUESTIONS_PER_BLOCK}
            </span>
          </div>
          <Progress value={progress} />
          <SectionDots
            activeBlock={activeBlock}
            submittedBlocks={attempt.submittedBlocks}
            onSelect={selectBlock}
          />
        </section>

        <section className="rounded-lg border border-white/60 bg-white/85 p-4 shadow-[0_18px_50px_rgba(15,23,42,0.08)] backdrop-blur">
          <ProgressDots
            questions={questions}
            activeQuestionId={activeQuestion.id}
            stateFor={progressState}
            onSelect={(index) => setActiveIndex(index)}
          />
          {blockResult ? (
            <p className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 p-3 text-sm text-emerald-900">
              Last section: {blockResult.correct} correct, {blockResult.wrong}{" "}
              wrong.
            </p>
          ) : null}
        </section>

        <Button
          size="lg"
          disabled={pending}
          onClick={() => setConfirmingSubmit(true)}
          className="h-12 w-full bg-slate-950 text-white hover:bg-slate-800"
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          Submit Section
        </Button>
        <Button
          variant="secondary"
          disabled={pending}
          onClick={() => setConfirmingEnd(true)}
          className="h-12 w-full border border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100"
        >
          End Contest
        </Button>
        {error ? (
          <p className="rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {error}
          </p>
        ) : null}
      </aside>

      <QuestionPanel
        question={activeQuestion}
        value={drafts[activeQuestion.id] ?? ""}
        pending={pending}
        status={progressState(activeQuestion.id)}
        activeIndex={activeIndex}
        total={questions.length}
        onChange={(value) => setDraft(activeQuestion.id, value)}
        onSave={() => saveQuestion(activeQuestion.id)}
        onPrevious={() => setActiveIndex((index) => Math.max(0, index - 1))}
        onNext={() =>
          setActiveIndex((index) => Math.min(questions.length - 1, index + 1))
        }
      />
      <AlertDialog.Root
        open={confirmingSubmit}
        onOpenChange={setConfirmingSubmit}
      >
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm" />
          <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border border-white/70 bg-white p-6 text-slate-950 shadow-[0_24px_80px_rgba(15,23,42,0.24)]">
            <AlertDialog.Title className="text-2xl font-semibold">
              Submit this section?
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-3 text-sm leading-6 text-slate-600">
              Once submitted, this section cannot be reopened or edited. Unsaved
              selected answers will be saved automatically before submission.
              Unanswered questions will be counted as wrong.
            </AlertDialog.Description>
            <div className="mt-5 grid gap-3 rounded-lg bg-slate-50 p-4 text-sm text-slate-700">
              <div className="flex justify-between">
                <span>Answered</span>
                <span className="font-semibold">
                  {answerCount}/{QUESTIONS_PER_BLOCK}
                </span>
              </div>
              <div className="flex justify-between">
                <span>Unsaved drafts</span>
                <span className="font-semibold">{unsavedDraftCount}</span>
              </div>
              <div className="flex justify-between">
                <span>Unanswered</span>
                <span className="font-semibold">{unansweredCount}</span>
              </div>
            </div>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <AlertDialog.Cancel asChild>
                <Button
                  variant="secondary"
                  className="bg-slate-100 text-slate-700 hover:bg-slate-200"
                >
                  Keep Editing
                </Button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <Button
                  onClick={() => {
                    void submitBlock();
                  }}
                  className="bg-slate-950 text-white hover:bg-slate-800"
                >
                  <Send className="h-4 w-4" />
                  Submit Section
                </Button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
      <AlertDialog.Root open={confirmingEnd} onOpenChange={setConfirmingEnd}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-sm" />
          <AlertDialog.Content className="fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2 rounded-lg border border-white/70 bg-white p-6 text-slate-950 shadow-[0_24px_80px_rgba(15,23,42,0.24)]">
            <AlertDialog.Title className="text-2xl font-semibold">
              End contest?
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-3 text-sm leading-6 text-slate-600">
              Once you end the contest, you will not be able to attempt it
              again. Your score will only include sections you already
              submitted.
            </AlertDialog.Description>
            <div className="mt-6 flex flex-wrap justify-end gap-3">
              <AlertDialog.Cancel asChild>
                <Button
                  variant="secondary"
                  className="bg-slate-100 text-slate-700 hover:bg-slate-200"
                >
                  Keep Contest Open
                </Button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <Button
                  onClick={endContest}
                  className="bg-rose-600 text-white hover:bg-rose-500"
                >
                  End Contest
                </Button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </div>
  );
}

function ProgressDots({
  questions,
  activeQuestionId,
  stateFor,
  onSelect
}: {
  questions: Question[];
  activeQuestionId: string;
  stateFor: (questionId: string) => "empty" | "draft" | "saved";
  onSelect: (index: number) => void;
}) {
  return (
    <div className="grid grid-cols-4 gap-2">
      {questions.map((question, index) => {
        const state = stateFor(question.id);
        const active = question.id === activeQuestionId;
        const className =
          state === "saved"
            ? "border-emerald-400 bg-emerald-500 text-white"
            : state === "draft"
              ? "border-sky-400 bg-sky-500 text-white"
              : "border-slate-200 bg-slate-100 text-slate-500";
        return (
          <button
            key={question.id}
            onClick={() => onSelect(index)}
            className={`grid h-10 place-items-center rounded-md border text-sm font-semibold transition hover:-translate-y-0.5 ${className} ${
              active ? "ring-2 ring-slate-950 ring-offset-2" : ""
            }`}
            title={`Question ${question.order}`}
          >
            {question.order}
          </button>
        );
      })}
    </div>
  );
}

function SectionDots({
  activeBlock,
  submittedBlocks,
  onSelect
}: {
  activeBlock: number;
  submittedBlocks: number[];
  onSelect: (blockNumber: number) => void;
}) {
  return (
    <div className="mt-4 grid grid-cols-5 gap-2">
      {Array.from({ length: BLOCK_COUNT }, (_, index) => index + 1).map(
        (block) => {
          const submitted = submittedBlocks.includes(block);
          return (
            <button
              key={block}
              type="button"
              disabled={submitted}
              onClick={() => onSelect(block)}
              className={`h-9 rounded-md border text-sm font-semibold transition ${
                block === activeBlock
                  ? "border-slate-950 bg-slate-950 text-white"
                  : submitted
                    ? "border-emerald-300 bg-emerald-50 text-emerald-700"
                    : "border-slate-200 bg-slate-100 text-slate-500 hover:-translate-y-0.5 hover:border-teal-300 hover:bg-teal-50 hover:text-teal-700"
              }`}
              title={`Section ${block}`}
            >
              {block}
            </button>
          );
        }
      )}
    </div>
  );
}

function QuestionPanel({
  question,
  value,
  pending,
  status,
  activeIndex,
  total,
  onChange,
  onSave,
  onPrevious,
  onNext
}: {
  question: Question;
  value: string;
  pending: boolean;
  status: "empty" | "draft" | "saved";
  activeIndex: number;
  total: number;
  onChange: (value: string) => void;
  onSave: () => void;
  onPrevious: () => void;
  onNext: () => void;
}) {
  const canSave = value.trim().length > 0 && status !== "saved" && !pending;
  return (
    <section className="min-h-[650px] rounded-lg border border-white/70 bg-white p-5 text-slate-950 shadow-[0_22px_70px_rgba(15,23,42,0.1)] sm:p-7">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-sm text-slate-500">
        <span className="rounded-md bg-teal-50 px-3 py-1.5 font-semibold text-teal-700">
          {CATEGORY_LABELS[question.category]}
        </span>
        <StatusLabel status={status} />
      </div>
      <p className="mb-2 text-sm font-semibold uppercase tracking-[0.16em] text-slate-400">
        Question {question.order}
      </p>
      <h2 className="mb-7 max-w-4xl text-2xl font-semibold leading-snug text-slate-950">
        {question.prompt}
      </h2>
      {question.type === "MCQ" ? (
        <div className="grid gap-3">
          {question.options?.map((option) => (
            <button
              key={option.id}
              disabled={pending}
              onClick={() => onChange(option.id)}
              className={`rounded-lg border p-4 text-left transition hover:-translate-y-0.5 hover:shadow-md focus-visible:ring-2 ${
                value === option.id
                  ? "border-teal-500 bg-teal-50 text-teal-950"
                  : "border-slate-200 bg-slate-50 text-slate-700 hover:bg-white"
              }`}
            >
              <span className="mr-3 inline-grid h-8 w-8 place-items-center rounded-md bg-white font-semibold uppercase shadow-sm">
                {option.id}
              </span>
              <span>{option.label}</span>
            </button>
          ))}
        </div>
      ) : (
        <div className="overflow-hidden rounded-lg border border-slate-200">
          <Monaco
            height="430px"
            language={question.codeLanguage ?? "typescript"}
            theme="vs-dark"
            value={value}
            onChange={(nextValue) => onChange(nextValue ?? "")}
            options={{
              minimap: { enabled: false },
              fontSize: 14,
              wordWrap: "on"
            }}
          />
        </div>
      )}
      <div className="mt-7 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-5">
        <Button
          variant="secondary"
          disabled={activeIndex === 0}
          onClick={onPrevious}
          className="bg-slate-100 text-slate-700 hover:bg-slate-200"
        >
          <ArrowLeft className="h-4 w-4" />
          Previous
        </Button>
        <div className="flex flex-wrap gap-3">
          <Button
            variant="secondary"
            disabled={!canSave}
            onClick={onSave}
            className="bg-teal-600 text-white hover:bg-teal-500"
          >
            <Save className="h-4 w-4" />
            Save
          </Button>
          <Button
            variant="secondary"
            disabled={activeIndex === total - 1}
            onClick={onNext}
            className="bg-slate-950 text-white hover:bg-slate-800"
          >
            Next
            <ArrowRight className="h-4 w-4" />
          </Button>
        </div>
      </div>
    </section>
  );
}

function StatusLabel({ status }: { status: "empty" | "draft" | "saved" }) {
  if (status === "saved") {
    return <span className="font-semibold text-emerald-600">Saved</span>;
  }
  if (status === "draft") {
    return (
      <span className="font-semibold text-sky-600">Selected, not saved</span>
    );
  }
  return <span className="font-semibold text-slate-400">Not selected</span>;
}

function ContestIntro({
  pending,
  error,
  onStart
}: {
  pending: boolean;
  error: string;
  onStart: () => void;
}) {
  return (
    <div className="grid gap-5 lg:grid-cols-[1.2fr_0.8fr]">
      <section className="rounded-lg border border-white/70 bg-white p-7 text-slate-950 shadow-[0_22px_70px_rgba(15,23,42,0.1)]">
        <div>
          <p className="text-sm font-semibold text-teal-700">
            90 minutes · 60 questions · 5 sections
          </p>
          <h1 className="mt-3 text-5xl font-semibold tracking-normal">
            S30 Technical Contest
          </h1>
          <p className="mt-4 max-w-2xl text-slate-600">
            Work through 12 questions at a time. Save answers locally, then
            submit the whole section for grading.
          </p>
        </div>
        <div className="mt-8 space-y-5">
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-5">
            {Object.values(CATEGORY_LABELS).map((label) => (
              <span
                key={label}
                className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-center text-sm font-medium text-slate-600"
              >
                {label}
              </span>
            ))}
          </div>
          {error ? <p className="text-sm text-red-300">{error}</p> : null}
          <Button
            size="lg"
            onClick={onStart}
            disabled={pending}
            className="bg-slate-950 text-white hover:bg-slate-800"
          >
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Start or Resume Contest
          </Button>
        </div>
      </section>
      <section className="rounded-lg border border-white/70 bg-white/80 p-6 text-slate-950 shadow-[0_22px_70px_rgba(15,23,42,0.08)] backdrop-blur">
        <h2 className="text-xl font-semibold">Rules</h2>
        <div className="mt-5">
          <ul className="space-y-3 text-sm text-slate-600">
            {CONTEST_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}

function FinalResult({ attemptId }: { attemptId: string }) {
  const { data: result, error } = useQuery({
    queryKey: ["attempt-result", attemptId],
    queryFn: () => fetchFinalResult(attemptId)
  });
  return (
    <Card>
      <CardHeader>
        <h1 className="text-2xl font-semibold">Contest complete</h1>
        <p className="text-muted-foreground">Your final result is ready.</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {error ? (
          <p className="rounded-md border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
            {error.message}
          </p>
        ) : null}
        {result ? (
          <>
            <div className="grid gap-3 sm:grid-cols-4">
              <div className="rounded-md border bg-secondary/40 p-4">
                <p className="text-sm text-muted-foreground">Rank</p>
                <p className="text-2xl font-semibold">
                  {result.rank ? `#${result.rank}` : "-"}
                </p>
              </div>
              <div className="rounded-md border bg-secondary/40 p-4">
                <p className="text-sm text-muted-foreground">Correct</p>
                <p className="text-2xl font-semibold">{result.correctCount}</p>
              </div>
              <div className="rounded-md border bg-secondary/40 p-4">
                <p className="text-sm text-muted-foreground">Wrong</p>
                <p className="text-2xl font-semibold">{result.wrongCount}</p>
              </div>
              <div className="rounded-md border bg-secondary/40 p-4">
                <p className="text-sm text-muted-foreground">Duration</p>
                <p className="text-2xl font-semibold">
                  {Math.floor(result.durationSeconds / 60)}m
                </p>
              </div>
            </div>
            <div className="grid gap-3 sm:grid-cols-5">
              {result.blocks.map((block) => (
                <div
                  key={block.blockNumber}
                  className="rounded-md border p-3 text-sm"
                >
                  <p className="font-semibold">Section {block.blockNumber}</p>
                  <p className="text-muted-foreground">
                    {block.correct} correct · {block.wrong} wrong
                  </p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <p className="text-muted-foreground">Loading result...</p>
        )}
      </CardContent>
    </Card>
  );
}
