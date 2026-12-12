import { redirect } from "next/navigation";
import { PinForm } from "@/components/AuthForms";
import { BackLink, Card } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";

export default async function UnlockPage() {
  const session = await requireSession();
  if (session.mode === "parent") redirect("/parent");
  return (
    <main className="mx-auto w-full max-w-sm px-4 py-10">
      <BackLink href="/learn">Back to learning</BackLink>
      <h1 className="mb-6 text-2xl font-bold">Parent area 🔒</h1>
      <Card>
        <PinForm />
      </Card>
    </main>
  );
}
