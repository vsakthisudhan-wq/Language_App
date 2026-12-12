import { randomBytes } from "node:crypto";
import { notFound } from "next/navigation";
import { getTopic } from "@/content";
import { PracticeRunner } from "@/components/PracticeRunner";
import { BackLink, PageTitle } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { buildPracticeSet } from "@/lib/learning/exercises";
import { getProgressRows } from "@/lib/learning/progress";

export default async function PracticeTopicPage({ params }: { params: Promise<{ topic: string }> }) {
  const session = await requireSession();
  const topicId = (await params).topic;
  const topic = topicId === "review" ? null : getTopic(topicId);
  if (topicId !== "review" && !topic) notFound();

  const progress = await getProgressRows(getDb(), session.childId);
  // A new mix of exercise types on every visit.
  const exercises = buildPracticeSet(topicId, progress, new Date(), randomBytes(6).toString("hex"));

  return (
    <div>
      <BackLink href="/learn/practice">Practice</BackLink>
      <PageTitle>{topic ? `${topic.emoji} ${topic.name}` : "🔁 Review"}</PageTitle>
      <PracticeRunner exercises={exercises} backHref={topic ? `/learn/words/${topic.id}` : "/learn"} />
    </div>
  );
}
