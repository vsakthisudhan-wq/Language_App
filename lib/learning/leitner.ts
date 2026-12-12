/**
 * Explainable spaced repetition (Leitner boxes).
 *
 * Box 1 = new or recently missed, box 5 = mastered.
 * Correct answer: move up one box. Wrong answer: back to box 1.
 * Each box has a fixed wait before the item is due again.
 */
export const MAX_BOX = 5;
export const MASTERED_BOX = 5;
/** Days to wait before review, by box (index 0 unused). */
export const BOX_INTERVAL_DAYS = [0, 0, 1, 3, 7, 21] as const;

export interface BoxState {
  box: number;
  dueAt: Date;
}

export function nextBox(currentBox: number | null, correct: boolean, now: Date): BoxState {
  const start = currentBox ?? 0;
  const box = correct ? Math.min(Math.max(start, 0) + 1, MAX_BOX) : 1;
  const dueAt = new Date(now.getTime() + BOX_INTERVAL_DAYS[box] * 86_400_000);
  return { box, dueAt };
}

export function boxLabel(box: number): string {
  if (box >= MASTERED_BOX) return "Mastered";
  if (box >= 3) return "Getting there";
  return "Learning";
}
