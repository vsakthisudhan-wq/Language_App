"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import {
  changePassword,
  changePin,
  checkLogin,
  confirmPassword,
  createFamily,
  createSession,
  deleteSession,
  setSessionMode,
  signOutOtherSessions,
  unlockWithPin,
  type PasswordCheck,
} from "@/lib/auth/accounts";
import { clearSessionCookie, getSession, requireParent, requireSession, setSessionCookie } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { deleteFamily, resetLearningHistory, updateChildProfile } from "@/lib/family-data";
import { ERROR_MESSAGES } from "@/lib/learning/answers";
import { recordFlashcard, recordSpeaking, setSpeechRecognition, submitAnswer, toggleFavourite } from "@/lib/learning/progress";
import { retryTest, setTestQuestionCount, startTest, submitTest, type SubmitResult } from "@/lib/learning/weekly";
import {
  answerSchema,
  changePasswordSchema,
  changePinSchema,
  childProfileSchema,
  dangerSchema,
  itemKeySchema,
  loginSchema,
  pinSchema,
  setupSchema,
  speakingSchema,
  testAnswersSchema,
  testCountSchema,
  uuidSchema,
  weekStartSchema,
} from "@/lib/validation/schemas";

export interface FormState {
  error?: string;
  /** Success message (settings forms). */
  ok?: string;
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

export async function startTestAction(formData: FormData): Promise<void> {
  const session = await requireSession();
  const week = weekStartSchema.safeParse(formData.get("weekStart"));
  if (!week.success) redirect("/learn/tests");
  const result = await startTest(getDb(), session, week.data);
  if ("error" in result) redirect(`/learn/tests?error=${result.error}`);
  redirect(`/learn/tests/${result.attemptId}`);
}

export async function retryTestAction(formData: FormData): Promise<void> {
  const session = await requireSession();
  const testId = uuidSchema.safeParse(formData.get("testId"));
  if (!testId.success) redirect("/learn/tests");
  const attemptId = await retryTest(getDb(), session, testId.data);
  redirect(attemptId ? `/learn/tests/${attemptId}` : "/learn/tests");
}

/** Hands in a test. Safe to call twice: only the first call is saved. */
export async function submitTestAction(attemptId: string, answers: string[]): Promise<SubmitResult> {
  const session = await getSession();
  if (!session) return "not-found";
  const id = uuidSchema.safeParse(attemptId);
  const list = testAnswersSchema.safeParse(answers);
  if (!id.success || !list.success) return "not-found";
  return submitTest(getDb(), session, id.data, list.data);
}

export async function setTestCountAction(formData: FormData): Promise<void> {
  const session = await requireParent();
  const count = testCountSchema.safeParse(formData.get("count"));
  if (count.success) await setTestQuestionCount(getDb(), session.childId, count.data);
  redirect("/parent");
}

export async function speakingAction(input: {
  itemKey: string;
  soundedRight: boolean;
  matched?: number;
  total?: number;
}): Promise<boolean> {
  const session = await getSession();
  if (!session) return false;
  const parsed = speakingSchema.safeParse(input);
  if (!parsed.success) return false;
  const { itemKey, ...result } = parsed.data;
  return recordSpeaking(getDb(), session, itemKey, result);
}

export async function setSpeechRecognitionAction(formData: FormData): Promise<void> {
  const session = await requireParent();
  await setSpeechRecognition(getDb(), session.childId, formData.get("on") === "yes");
  redirect("/parent#speaking");
}

// ---- Parent settings (Phase 6). All parent-only; IDs come from the session. ----

const PASSWORD_MESSAGES: Record<Exclude<PasswordCheck, "ok">, string> = {
  invalid: "That password is not right.",
  locked: "Too many wrong passwords. Please wait 15 minutes and try again.",
};

function firstIssue(error: { issues: { message: string }[] }): FormState {
  return { error: error.issues[0]?.message ?? "Please check the form." };
}

export async function updateChildAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireParent();
  const parsed = childProfileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssue(parsed.error);
  const saved = await updateChildProfile(getDb(), session.childId, {
    displayName: parsed.data.childName,
    timeZone: parsed.data.timeZone,
  });
  if (!saved) return { error: "Choose a time zone from the list." };
  revalidatePath("/", "layout");
  return { ok: "Saved." };
}

export async function changePinAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireParent();
  const parsed = changePinSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssue(parsed.error);
  const result = await changePin(getDb(), session.parentId, parsed.data.password, parsed.data.pin);
  return result === "ok" ? { ok: "PIN changed. Use the new PIN to leave child mode." } : { error: PASSWORD_MESSAGES[result] };
}

export async function changePasswordAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireParent();
  const parsed = changePasswordSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssue(parsed.error);
  const result = await changePassword(getDb(), session.parentId, session.sessionId, parsed.data.current, parsed.data.password);
  if (result !== "ok") return { error: PASSWORD_MESSAGES[result] };
  revalidatePath("/parent/settings");
  return { ok: "Password changed. Other devices (including your child's) have been signed out." };
}

export async function signOutOthersAction(): Promise<FormState> {
  const session = await requireParent();
  const n = await signOutOtherSessions(getDb(), session.parentId, session.sessionId);
  revalidatePath("/parent/settings");
  return { ok: n === 0 ? "No other devices were signed in." : `Signed out ${n} other ${n === 1 ? "device" : "devices"}.` };
}

export async function resetHistoryAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireParent();
  const parsed = dangerSchema("RESET").safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssue(parsed.error);
  const db = getDb();
  const check = await confirmPassword(db, session.parentId, parsed.data.password);
  if (check !== "ok") return { error: PASSWORD_MESSAGES[check] };
  await resetLearningHistory(db, session.childId);
  revalidatePath("/", "layout");
  return { ok: `${session.childName}'s learning history has been cleared.` };
}

export async function deleteEverythingAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const session = await requireParent();
  const parsed = dangerSchema("DELETE").safeParse(Object.fromEntries(formData));
  if (!parsed.success) return firstIssue(parsed.error);
  const db = getDb();
  const check = await confirmPassword(db, session.parentId, parsed.data.password);
  if (check !== "ok") return { error: PASSWORD_MESSAGES[check] };
  await deleteFamily(db, session.parentId);
  await clearSessionCookie();
  redirect("/setup?deleted=1");
}
