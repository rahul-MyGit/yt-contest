import { db } from "@/db";
import { contests, questions as questionsTable } from "@/db/schema";
import { questions } from "@/data/questions";
import { env } from "@/lib/env";

async function main() {
  await db
    .insert(contests)
    .values({
      id: env.CONTEST_ID,
      title: "S30 Technical Contest",
      description:
        "A 90-minute sequential contest across frontend, backend, DevOps, Web3/Solana, and AI.",
      durationMinutes: 90,
      isPublished: true
    })
    .onConflictDoUpdate({
      target: contests.id,
      set: {
        title: "S30 Technical Contest",
        description:
          "A 90-minute sequential contest across frontend, backend, DevOps, Web3/Solana, and AI.",
        durationMinutes: 90,
        isPublished: true,
        updatedAt: new Date()
      }
    });

  await db
    .insert(questionsTable)
    .values(questions)
    .onConflictDoUpdate({
      target: questionsTable.id,
      set: {
        prompt: questionsTable.prompt,
        options: questionsTable.options,
        correctOptionId: questionsTable.correctOptionId,
        explanation: questionsTable.explanation,
        gradingRubric: questionsTable.gradingRubric,
        updatedAt: new Date()
      }
    });

  console.log(`Seeded ${questions.length} questions for ${env.CONTEST_ID}.`);
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
