import { redirect } from "next/navigation";
import { LoginForm } from "@/components/AuthForms";
import { Card } from "@/components/ui";
import { parentCount } from "@/lib/auth/accounts";
import { getSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";

export default async function LoginPage() {
  const session = await getSession();
  if (session) redirect(session.mode === "parent" ? "/parent" : "/learn");
  if ((await parentCount(getDb())) === 0) redirect("/setup");
  return (
    <main className="mx-auto w-full max-w-md px-4 py-10">
      <h1 className="mb-2 text-3xl font-bold">Allons-y ! 🍁</h1>
      <p className="mb-6 text-slate-600">Parent login</p>
      <Card>
        <LoginForm />
      </Card>
    </main>
  );
}
