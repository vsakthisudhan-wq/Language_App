import { randomBytes } from "node:crypto";
import { notFound } from "next/navigation";
import { getSection, getTopic } from "@/content";
import { PracticeRunner } from "@/components/PracticeRunner";
import { BackLink, PageTitle } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { buildPracticeSet } from "@/lib/learning/exercises";
import { getProgressRows } from "@/lib/learning/progress";

export default async function PracticeTopicPage({ params }: { params: Promise<{ topic: string }> }) {
  const session = await requireSession();
  const topicId = (await params).topic;
  // Word topics and verbs are practised here; grammar and reading quizzes are on their own pages.
  const topic = topicId === "review" ? null : (getTopic(topicId) ?? (topicId === "verbs" ? getSection(topicId) : undefined));
  if (topicId !== "review" && !topic) notFound();
  const backHref = !topic ? "/learn" : topic.id === "verbs" ? "/learn/verbs" : `/learn/words/${topic.id}`;

  const progress = await getProgressRows(getDb(), session.childId);
  // A new mix of exercise types on every visit.
  const exercises = buildPracticeSet(topicId, progress, new Date(), randomBytes(6).toString("hex"));

  return (
    <div>
      <BackLink href="/learn/practice">Practice</BackLink>
      <PageTitle>{topic ? `${topic.emoji} ${topic.name}` : "🔁 Review"}</PageTitle>
      <PracticeRunner exercises={exercises} backHref={backHref} />
    </div>
  );
}
