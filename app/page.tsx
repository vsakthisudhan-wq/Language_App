import { redirect } from "next/navigation";
import { parentCount } from "@/lib/auth/accounts";
import { getSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";

export default async function Home() {
  const session = await getSession();
  if (session) redirect(session.mode === "parent" ? "/parent" : "/learn");
  redirect((await parentCount(getDb())) === 0 ? "/setup" : "/login");
}
