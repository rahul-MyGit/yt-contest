"use client";

import dynamic from "next/dynamic";
import { useEffect, useMemo, useState } from "react";
import * as AlertDialog from "@radix-ui/react-alert-dialog";
import { CheckCircle2, Loader2, RefreshCw, Send } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  CATEGORY_LABELS,
  CONTEST_RULES,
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
  status: string;
  startedAt: string;
  expiresAt: string;
  currentQuestion: Question | null;
};

export function ContestClient() {
  const [attempt, setAttempt] = useState<AttemptPayload | null>(null);
  const [answer, setAnswer] = useState("");
  const [selected, setSelected] = useState("");
  const [pending, setPending] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [error, setError] = useState("");
  const [blockResult, setBlockResult] = useState<{
    correct: number;
    wrong: number;
  } | null>(null);
  const now = useNow();

  const remaining = useMemo(() => {
    if (!attempt) return "";
    const seconds = Math.max(
      0,
      Math.floor((new Date(attempt.expiresAt).getTime() - now) / 1000)
    );
    return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  }, [attempt, now]);

  async function start() {
    setPending(true);
    setError("");
    const response = await fetch("/api/contest/start", { method: "POST" });
    const body = await response.json();
    setPending(false);
    if (!response.ok) {
      setError(body.message ?? "Could not start contest.");
      return;
    }
    setAttempt(body);
    setAnswer("");
    setSelected("");
  }

  async function submit() {
    if (!attempt?.currentQuestion) return;
    setPending(true);
    setConfirming(false);
    setError("");
    const response = await fetch(`/api/attempts/${attempt.attemptId}/answers`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        questionId: attempt.currentQuestion.id,
        answer: attempt.currentQuestion.type === "MCQ" ? selected : answer
      })
    });
    const body = await response.json();
    setPending(false);
    if (!response.ok) {
      setError(body.message ?? "Submission failed.");
      return;
    }
    if (body.status === "GRADING") {
      setAttempt({ ...attempt, status: "GRADING", currentQuestion: null });
      return;
    }
    setAttempt({
      ...attempt,
      status: "ANSWERING",
      currentQuestion: body.nextQuestion
    });
    setSelected("");
    setAnswer("");
  }

  async function checkStatus() {
    if (!attempt) return;
    setPending(true);
    const response = await fetch(`/api/attempts/${attempt.attemptId}/status`);
    const body = await response.json();
    setPending(false);
    if (!response.ok) {
      setError(body.message ?? "Status check failed.");
      return;
    }
    setBlockResult(body.blockResult);
    setAttempt({
      ...attempt,
      status: body.status,
      currentQuestion: body.nextQuestion ?? null
    });
  }

  if (!attempt) {
    return <ContestIntro pending={pending} error={error} onStart={start} />;
  }
  if (attempt.status === "GRADING") {
    return (
      <GradingScreen
        pending={pending}
        onCheck={checkStatus}
        result={blockResult}
      />
    );
  }
  if (!attempt.currentQuestion) {
    return <FinalResult attemptId={attempt.attemptId} />;
  }
  const question = attempt.currentQuestion;
  const progress = (question.order / TOTAL_QUESTIONS) * 100;
  const canSubmit =
    question.type === "MCQ" ? Boolean(selected) : answer.trim().length > 0;
  return (
    <Card>
      <CardHeader>
        <div className="flex flex-wrap items-center justify-between gap-3 text-sm text-muted-foreground">
          <span>
            Question {question.order} of {TOTAL_QUESTIONS}
          </span>
          <span>
            {CATEGORY_LABELS[question.category]} · Block {question.blockNumber}
          </span>
          <span>Remaining {remaining}</span>
        </div>
        <Progress value={progress} />
      </CardHeader>
      <CardContent className="space-y-6">
        <h1 className="text-2xl font-semibold leading-relaxed">
          {question.prompt}
        </h1>
        {question.type === "MCQ" ? (
          <div className="grid gap-3">
            {question.options?.map((option) => (
              <button
                key={option.id}
                disabled={pending}
                onClick={() => setSelected(option.id)}
                className={`rounded-lg border p-4 text-left transition focus-visible:ring-2 ${
                  selected === option.id
                    ? "border-primary bg-primary/15"
                    : "bg-secondary/40 hover:bg-secondary"
                }`}
              >
                <span className="font-semibold uppercase">{option.id}.</span>{" "}
                {option.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="overflow-hidden rounded-lg border">
            <Monaco
              height="360px"
              language={question.codeLanguage ?? "typescript"}
              theme="vs-dark"
              value={answer}
              onChange={(value) => setAnswer(value ?? "")}
              options={{
                minimap: { enabled: false },
                fontSize: 14,
                wordWrap: "on"
              }}
            />
          </div>
        )}
        {error ? <p className="text-sm text-red-300">{error}</p> : null}
        <Button
          disabled={!canSubmit || pending}
          onClick={() => setConfirming(true)}
        >
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <Send className="h-4 w-4" />
          )}
          Submit
        </Button>
      </CardContent>
      <AlertDialog.Root open={confirming} onOpenChange={setConfirming}>
        <AlertDialog.Portal>
          <AlertDialog.Overlay className="fixed inset-0 bg-black/70" />
          <AlertDialog.Content className="fixed left-1/2 top-1/2 w-[calc(100vw-2rem)] max-w-md -translate-x-1/2 -translate-y-1/2 rounded-lg border bg-card p-6 shadow-contest">
            <AlertDialog.Title className="text-lg font-semibold">
              Submit this answer?
            </AlertDialog.Title>
            <AlertDialog.Description className="mt-2 text-sm text-muted-foreground">
              You cannot edit or revisit this answer after submission.
            </AlertDialog.Description>
            <div className="mt-6 flex justify-end gap-3">
              <AlertDialog.Cancel asChild>
                <Button variant="secondary">Cancel</Button>
              </AlertDialog.Cancel>
              <AlertDialog.Action asChild>
                <Button onClick={submit}>Submit</Button>
              </AlertDialog.Action>
            </div>
          </AlertDialog.Content>
        </AlertDialog.Portal>
      </AlertDialog.Root>
    </Card>
  );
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
    <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
      <Card>
        <CardHeader>
          <p className="text-sm font-semibold text-primary">
            90 minutes · 60 questions · 5 blocks
          </p>
          <h1 className="text-4xl font-bold">S30 Technical Contest</h1>
          <p className="text-muted-foreground">
            Frontend, Backend, DevOps, Web3/Solana, and AI. One question at a
            time. No edits after submission.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-5">
            {Object.values(CATEGORY_LABELS).map((label) => (
              <span
                key={label}
                className="rounded-md border bg-secondary/50 px-3 py-2 text-center text-sm"
              >
                {label}
              </span>
            ))}
          </div>
          {error ? <p className="text-sm text-red-300">{error}</p> : null}
          <Button size="lg" onClick={onStart} disabled={pending}>
            {pending ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <CheckCircle2 className="h-4 w-4" />
            )}
            Start or Resume Contest
          </Button>
        </CardContent>
      </Card>
      <Card>
        <CardHeader>
          <h2 className="text-xl font-semibold">Rules</h2>
        </CardHeader>
        <CardContent>
          <ul className="space-y-3 text-sm text-muted-foreground">
            {CONTEST_RULES.map((rule) => (
              <li key={rule}>{rule}</li>
            ))}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}

function GradingScreen({
  pending,
  onCheck,
  result
}: {
  pending: boolean;
  onCheck: () => void;
  result: { correct: number; wrong: number } | null;
}) {
  return (
    <Card>
      <CardHeader>
        <h1 className="text-2xl font-semibold">Block grading in progress</h1>
        <p className="text-muted-foreground">
          Subjective answers are being evaluated. Use the button when you are
          ready to continue.
        </p>
      </CardHeader>
      <CardContent className="space-y-4">
        {result ? (
          <p className="rounded-md border bg-secondary p-4">
            Last block: {result.correct} correct, {result.wrong} wrong.
          </p>
        ) : null}
        <Button onClick={onCheck} disabled={pending}>
          {pending ? (
            <Loader2 className="h-4 w-4 animate-spin" />
          ) : (
            <RefreshCw className="h-4 w-4" />
          )}
          Check Status
        </Button>
      </CardContent>
    </Card>
  );
}

function FinalResult({ attemptId }: { attemptId: string }) {
  const [result, setResult] = useState<null | {
    correctCount: number;
    wrongCount: number;
    completedBlocks: number;
    durationSeconds: number;
    blocks: Array<{ blockNumber: number; correct: number; wrong: number }>;
  }>(null);
  useEffect(() => {
    fetch(`/api/attempts/${attemptId}/result`)
      .then((response) => response.json())
      .then(setResult)
      .catch(() => setResult(null));
  }, [attemptId]);
  return (
    <Card>
      <CardHeader>
        <h1 className="text-2xl font-semibold">Contest complete</h1>
        <p className="text-muted-foreground">Your final result is ready.</p>
      </CardHeader>
      <CardContent className="space-y-4">
        {result ? (
          <>
            <div className="grid gap-3 sm:grid-cols-3">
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
                  <p className="font-semibold">Block {block.blockNumber}</p>
                  <p className="text-muted-foreground">
                    {block.correct} correct · {block.wrong} wrong
                  </p>
                </div>
              ))}
            </div>
          </>
        ) : (
          <div className="h-28 animate-pulse rounded-md bg-secondary" />
        )}
      </CardContent>
    </Card>
  );
}
