import Link from "next/link";
import { requireSession } from "@/lib/auth/dal";

const NAV = [
  { href: "/learn", label: "Home", emoji: "🏠" },
  { href: "/learn/words", label: "Words", emoji: "📚" },
  { href: "/learn/sentences", label: "Sentences", emoji: "💬" },
  { href: "/learn/verbs", label: "Verbs", emoji: "🔤" },
  { href: "/learn/grammar", label: "Grammar", emoji: "🧩" },
  { href: "/learn/reading", label: "Reading", emoji: "📖" },
  { href: "/learn/speaking", label: "Speaking", emoji: "🎤" },
  { href: "/learn/practice", label: "Practice", emoji: "✏️" },
  { href: "/learn/tests", label: "Weekly test", emoji: "📝" },
  { href: "/learn/progress", label: "My progress", emoji: "🌟" },
];

export default async function LearnLayout({ children }: { children: React.ReactNode }) {
  const session = await requireSession();
  return (
    <div className="flex min-h-full flex-1 flex-col">
      <header className="border-b border-amber-100 bg-white/80">
        <div className="mx-auto flex w-full max-w-4xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/learn" className="text-lg font-bold text-blue-700">
            Allons-y ! 🍁
          </Link>
          <Link
            href={session.mode === "parent" ? "/parent" : "/unlock"}
            className="rounded-full px-3 py-1 text-sm font-semibold text-slate-500 hover:bg-slate-100"
          >
            {session.mode === "parent" ? "Parent dashboard" : "Parent 🔒"}
          </Link>
        </div>
        <nav aria-label="Main" className="mx-auto w-full max-w-4xl overflow-x-auto px-2 pb-2">
          <ul className="flex gap-1">
            {NAV.map((n) => (
              <li key={n.href}>
                <Link
                  href={n.href}
                  className="flex items-center gap-1 whitespace-nowrap rounded-full px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-amber-100"
                >
                  <span aria-hidden>{n.emoji}</span> {n.label}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
      </header>
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-6">{children}</main>
    </div>
  );
}
