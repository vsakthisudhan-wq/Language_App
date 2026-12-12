import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getDb } from "@/lib/db/client";
import { getSessionInfo, type SessionInfo } from "./accounts";

/**
 * Data Access Layer: the only place that turns the session cookie into an
 * identity. Every page and server action gets the parent/child IDs from here,
 * never from form fields or URLs.
 */
export const SESSION_COOKIE = "la_session";

export async function setSessionCookie(token: string, expiresAt: Date): Promise<void> {
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    // Off only when served over plain HTTP inside the private Tailscale network.
    secure: process.env.COOKIE_SECURE !== "false",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

/** The current session, or null. Cached for the duration of one request. */
export const getSession = cache(async (): Promise<SessionInfo | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  return getSessionInfo(getDb(), token);
});

/** Any signed-in session (parent or child mode). Used by learning pages. */
export async function requireSession(): Promise<SessionInfo> {
  const session = await getSession();
  if (!session) redirect("/login");
  return session;
}

/** Parent mode only. Child mode is sent back to the learning pages. */
export async function requireParent(): Promise<SessionInfo> {
  const session = await requireSession();
  if (session.mode !== "parent") redirect("/learn");
  return session;
}
