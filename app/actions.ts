"use server";

import { redirect } from "next/navigation";
import {
  checkLogin,
  createFamily,
  createSession,
  deleteSession,
  setSessionMode,
  unlockWithPin,
} from "@/lib/auth/accounts";
import { clearSessionCookie, getSession, requireParent, requireSession, setSessionCookie } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { ERROR_MESSAGES } from "@/lib/learning/answers";
import { recordFlashcard, submitAnswer, toggleFavourite } from "@/lib/learning/progress";
import { answerSchema, itemKeySchema, loginSchema, pinSchema, setupSchema } from "@/lib/validation/schemas";

export interface FormState {
  error?: string;
}

export async function setupAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = setupSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Please check the form." };
  const db = getDb();
  const result = await createFamily(db, parsed.data);
  if ("error" in result) return { error: "This app is already set up. Please log in." };
  const { token, expiresAt } = await createSession(db, result.parentId);
  await setSessionCookie(token, expiresAt);
  redirect("/parent");
}

export async function loginAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Enter your email and password." };
  const db = getDb();
  const result = await checkLogin(db, parsed.data.email, parsed.data.password);
  if (!result.ok) {
    return {
      error:
        result.reason === "locked"
          ? "Too many tries. Please wait 15 minutes and try again."
          : "That email and password don't match.",
    };
  }
  const { token, expiresAt } = await createSession(db, result.parentId);
  await setSessionCookie(token, expiresAt);
  redirect("/parent");
}

export async function logoutAction(): Promise<void> {
  const session = await requireParent();
  await deleteSession(getDb(), session.sessionId);
  await clearSessionCookie();
  redirect("/login");
}

export async function enterChildModeAction(): Promise<void> {
  const session = await requireParent();
  await setSessionMode(getDb(), session.sessionId, "child");
  redirect("/learn");
}

export async function unlockAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireSession();
  if (session.mode === "parent") redirect("/parent");
  const parsed = pinSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Enter the 4 to 6 digit parent PIN." };
  const result = await unlockWithPin(getDb(), session.sessionId, parsed.data.pin);
  if (!result.ok) {
    return { error: result.reason === "locked" ? "Too many tries. Wait 15 minutes." : "That PIN is not right." };
  }
  redirect("/parent");
}

export interface CheckResponse {
  correct: boolean;
  errorKind: string | null;
  expected: string;
  message: string;
  explain?: string;
}

export async function checkAnswerAction(exerciseId: string, answer: string): Promise<CheckResponse | null> {
  const session = await getSession();
  if (!session) return null;
  const parsed = answerSchema.safeParse({ exerciseId, answer });
  if (!parsed.success) return null;
  const outcome = await submitAnswer(getDb(), session, parsed.data.exerciseId, parsed.data.answer);
  if (!outcome) return null;
  return {
    correct: outcome.correct,
    errorKind: outcome.errorKind,
    expected: outcome.expected,
    message: outcome.correct ? "Bravo ! 🎉" : ERROR_MESSAGES[outcome.errorKind ?? "wrong"],
    ...(outcome.explain ? { explain: outcome.explain } : {}),
  };
}

export async function flashcardAction(itemKey: string, knewIt: boolean): Promise<boolean> {
  const session = await getSession();
  if (!session || !itemKeySchema.safeParse(itemKey).success) return false;
  return recordFlashcard(getDb(), session, itemKey, knewIt === true);
}

export async function favouriteAction(itemKey: string): Promise<boolean | null> {
  const session = await getSession();
  if (!session || !itemKeySchema.safeParse(itemKey).success) return null;
  return toggleFavourite(getDb(), session.childId, itemKey);
}
