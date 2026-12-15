import { randomBytes } from "node:crypto";
import { notFound } from "next/navigation";
import { getSection, getTopic } from "@/content";
import { PracticeRunner } from "@/components/PracticeRunner";
import { BackLink, PageTitle } from "@/components/ui";
import { requireSession } from "@/lib/auth/dal";
import { getDb } from "@/lib/db/client";
import { buildPracticeSet, exercisesForKeys } from "@/lib/learning/exercises";
import { getProgressRows, getWeakItemKeys } from "@/lib/learning/progress";

export default async function PracticeTopicPage({ params }: { params: Promise<{ topic: string }> }) {
  const session = await requireSession();
  const topicId = (await params).topic;
  // Word topics and verbs are practised here; grammar and reading quizzes are on their own pages.
  const special = topicId === "review" || topicId === "weak";
  const topic = special ? null : (getTopic(topicId) ?? (topicId === "verbs" ? getSection(topicId) : undefined));
  if (!special && !topic) notFound();
  const backHref = !topic ? "/learn/practice" : topic.id === "verbs" ? "/learn/verbs" : `/learn/words/${topic.id}`;

  // A new mix of exercise types on every visit.
  const seed = randomBytes(6).toString("hex");
  const exercises =
    topicId === "weak"
      ? exercisesForKeys(await getWeakItemKeys(getDb(), session), seed)
      : buildPracticeSet(topicId, await getProgressRows(getDb(), session.childId), new Date(), seed);

  return (
    <div>
      <BackLink href="/learn/practice">Practice</BackLink>
      <PageTitle>{topic ? `${topic.emoji} ${topic.name}` : topicId === "weak" ? "🎯 My weak spots" : "🔁 Review"}</PageTitle>
      <PracticeRunner exercises={exercises} backHref={backHref} />
    </div>
  );
}
