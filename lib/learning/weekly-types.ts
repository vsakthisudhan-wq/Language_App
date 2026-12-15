import type { ExerciseKey } from "./exercises";

/** Skill groups used for scores by category. */
export type TestCategory = "vocabulary" | "listening" | "sentences" | "verbs" | "grammar" | "reading";

/** A saved test question: the exercise as shown, plus its answer key (server only). */
export interface TestQuestion extends ExerciseKey {
  category: TestCategory;
  /** For reading questions: the passage, shown with the question. */
  passage?: { title: string; text: string };
}

/** One graded answer inside a submitted attempt. */
export interface TestAnswer {
  given: string;
  /** 0, 0.5 (accent or article mistake) or 1. */
  credit: number;
  errorKind: string | null;
  expected: string;
}
