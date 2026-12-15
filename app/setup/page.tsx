import { redirect } from "next/navigation";
import { connection } from "next/server";
import { SetupForm } from "@/components/AuthForms";
import { Card } from "@/components/ui";
import { parentCount } from "@/lib/auth/accounts";
import { getDb } from "@/lib/db/client";

export default async function SetupPage({ searchParams }: { searchParams: Promise<{ deleted?: string }> }) {
  // Render per request (never at build time): the answer depends on the database.
  await connection();
  // First-run only: once a parent exists, setup is closed.
  if ((await parentCount(getDb())) > 0) redirect("/login");
  const deleted = (await searchParams).deleted === "1";
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      {deleted ? (
        <p role="status" className="mb-6 rounded-xl bg-emerald-50 px-4 py-3 text-emerald-800">
          Your account and all its data have been deleted.
        </p>
      ) : null}
      <h1 className="mb-2 text-3xl font-bold">Bienvenue ! 👋</h1>
      <p className="mb-6 text-slate-600">
        Set up your family&apos;s private French space. You will be the only account; your child learns on
        your device in a safe &quot;child mode&quot;.
      </p>
      <Card>
        <SetupForm />
      </Card>
    </main>
  );
}
