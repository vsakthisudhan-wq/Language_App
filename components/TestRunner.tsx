"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useTransition } from "react";
import { submitTestAction } from "@/app/actions";
import type { PublicQuestion } from "@/lib/learning/weekly";
import { AccentKeys } from "./PracticeRunner";
import { SpeakButton } from "./SpeakButton";
import { btn, input } from "./ui";

/**
 * Weekly test: one question at a time, no feedback until the whole test is
 * handed in. Answers are kept in this browser (localStorage, per attempt) so a
 * reload or a closed tab doesn't lose them; they are removed when the test is handed in; the server grades from its saved copy of the test.
 */
export function TestRunner({ attemptId, questions }: { attemptId: string; questions: PublicQuestion[] }) {
  const storageKey = `test:${attemptId}`;
  const [index, setIndex] = useState(0);
  const [answers, setAnswers] = useState<string[]>(() => questions.map(() => ""));
  const [picked, setPicked] = useState<Record<number, number[]>>({});
  const [confirming, setConfirming] = useState(false);
  // After the child has moved between questions, focus every question's input (also going back to 1).
  const [moved, setMoved] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const firstRender = useRef(true);

  // On a new question, move focus to it (text questions focus their input instead).
  useEffect(() => {
    if (firstRender.current) {
      firstRender.current = false;
      return;
    }
    if (!inputRef.current) cardRef.current?.focus();
  }, [index]);
  const router = useRouter();

  useEffect(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) ?? "null");
      if (saved && Array.isArray(saved.answers) && saved.answers.length === questions.length) {
        // eslint-disable-next-line react-hooks/set-state-in-effect -- restore after mount (localStorage is browser-only)
        setAnswers(saved.answers.map((a: unknown) => (typeof a === "string" ? a : "")));
        setPicked(saved.picked && typeof saved.picked === "object" ? saved.picked : {});
      }
    } catch {
      // ignore broken saved data
    }
  }, [storageKey, questions.length]);

  function save(nextAnswers: string[], nextPicked: Record<number, number[]>) {
    setAnswers(nextAnswers);
    setPicked(nextPicked);
    try {
      localStorage.setItem(storageKey, JSON.stringify({ answers: nextAnswers, picked: nextPicked }));
    } catch {
      // storage full or blocked: answers still live in memory
    }
  }

  const q = questions[index];
  const tiles = q.tiles ?? [];
  // Saved tile picks are checked, in case stored data is old or broken.
  const order = (Array.isArray(picked[index]) ? picked[index] : []).filter(
    (t, i, all) => Number.isInteger(t) && t >= 0 && t < tiles.length && all.indexOf(t) === i,
  );
  const answer = answers[index];
  const unanswered = answers.filter((a) => !a.trim()).length;
  const promptLang = q.lang ?? (["blank", "letters", "conj"].includes(q.type) ? "fr" : "en");

  function setAnswer(value: string) {
    save(answers.map((a, i) => (i === index ? value : a)), picked);
  }

  function setOrder(next: number[]) {
    save(
      answers.map((a, i) => (i === index ? next.map((t) => tiles[t]).join(" ") : a)),
      { ...picked, [index]: next },
    );
  }

  function insertChar(ch: string) {
    const el = inputRef.current;
    if (!el) return setAnswer(answer + ch);
    const s = el.selectionStart ?? answer.length;
    const e = el.selectionEnd ?? answer.length;
    setAnswer(answer.slice(0, s) + ch + answer.slice(e));
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + ch.length, s + ch.length);
    });
  }

  function go(to: number) {
    setConfirming(false);
    setMoved(true);
    setIndex(Math.max(0, Math.min(questions.length - 1, to)));
  }

  function submit() {
    if (pending) return;
    start(async () => {
      let result: Awaited<ReturnType<typeof submitTestAction>>;
      try {
        result = await submitTestAction(attemptId, answers);
      } catch {
        setError("Could not reach the server. Your answers are kept; please try again.");
        return;
      }
      if (result === "not-found") {
        setError("Could not hand in the test. Please try again.");
        return;
      }
      try {
        localStorage.removeItem(storageKey);
      } catch {
        // ignore
      }
      router.refresh();
    });
  }

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-3 flex items-center justify-between text-sm text-slate-500">
        <span>
          Question {index + 1} of {questions.length}
        </span>
        <span>{questions.length - unanswered} answered</span>
      </div>
      <div className="mb-4 flex flex-wrap gap-1" aria-label="Questions">
        {questions.map((_, i) => (
          <button
            key={i}
            type="button"
            onClick={() => go(i)}
            aria-label={`Question ${i + 1}${answers[i].trim() ? ", answered" : ""}`}
            aria-current={i === index ? "step" : undefined}
            className={`h-8 w-8 rounded-full text-xs font-semibold ${
              i === index ? "bg-blue-600 text-white" : answers[i].trim() ? "bg-emerald-100 text-emerald-900" : "bg-slate-100 text-slate-600"
            }`}
          >
            {i + 1}
          </button>
        ))}
      </div>

      <div
        ref={cardRef}
        tabIndex={-1}
        aria-label={`Question ${index + 1}`}
        className="rounded-3xl bg-white p-6 shadow-sm outline-none ring-1 ring-slate-100"
      >
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">{q.instruction}</p>
        {q.passage ? (
          <details className="my-3 rounded-xl bg-amber-50 p-3">
            <summary className="cursor-pointer font-semibold text-amber-900">📖 Read the text: {q.passage.title}</summary>
            <p className="mt-2 leading-relaxed" lang="fr">
              {q.passage.text}
            </p>
          </details>
        ) : null}
        {q.type === "listen" && q.audio ? (
          <div className="my-4">
            <SpeakButton text={q.audio} label="Play" ariaLabel="Play the word" big />
          </div>
        ) : (
          <p className="my-3 text-2xl font-bold text-slate-900" lang={promptLang}>
            {q.prompt}
          </p>
        )}
        {q.hint ? <p className="mb-3 text-slate-600">{q.hint}</p> : null}

        <form
          key={index}
          onSubmit={(e) => {
            e.preventDefault();
            if (index < questions.length - 1) go(index + 1);
            else setConfirming(true);
          }}
        >
          {q.choices ? (
            <div className="grid gap-2" role="group" aria-label="Answers">
              {q.choices.map((c) => (
                <button
                  key={c}
                  type="button"
                  aria-pressed={answer === c}
                  onClick={() => setAnswer(c)}
                  className={`rounded-xl border-2 px-4 py-3 text-left text-lg font-semibold ${
                    answer === c ? "border-blue-500 bg-blue-50 text-blue-900" : "border-slate-200 bg-white text-slate-900 hover:bg-sky-50"
                  }`}
                >
                  {c}
                </button>
              ))}
            </div>
          ) : q.type === "order" ? (
            <div>
              <div className="min-h-14 rounded-xl border-2 border-dashed border-slate-200 p-2 text-lg" aria-live="polite" lang="fr">
                {order.length === 0 ? <span className="text-slate-500">Tap the words below</span> : answer}
              </div>
              <div className="mt-3 flex flex-wrap gap-2" lang="fr">
                {tiles.map((t, i) => (
                  <button
                    key={i}
                    type="button"
                    disabled={order.includes(i)}
                    onClick={() => setOrder([...order, i])}
                    className="rounded-xl bg-sky-100 px-3 py-2 text-lg font-semibold text-sky-900 disabled:opacity-30"
                  >
                    {t}
                  </button>
                ))}
              </div>
              {order.length > 0 ? (
                <button type="button" onClick={() => setOrder(order.slice(0, -1))} className="mt-2 text-sm font-semibold text-blue-700">
                  ↩ Undo
                </button>
              ) : null}
            </div>
          ) : (
            <div>
              <label htmlFor="answer" className="sr-only">
                Your answer
              </label>
              <input
                id="answer"
                ref={inputRef}
                value={answer}
                onChange={(e) => setAnswer(e.target.value)}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                lang="fr"
                maxLength={300}
                autoFocus={moved}
                className={input}
                placeholder={promptLang === "en" && q.type === "quiz" ? "Type your answer…" : "Type in French…"}
              />
              <AccentKeys onKey={insertChar} />
            </div>
          )}

          <div className="mt-5 flex items-center justify-between gap-2">
            <button type="button" className={btn.secondary} disabled={index === 0} onClick={() => go(index - 1)}>
              ← Back
            </button>
            {index < questions.length - 1 ? (
              <button type="submit" className={btn.primary}>
                Next →
              </button>
            ) : (
              <button type="submit" className={btn.success}>
                Finish
              </button>
            )}
          </div>
        </form>
      </div>

      <div className="mt-4 text-center">
        {confirming ? (
          <div role="alertdialog" aria-label="Hand in the test" className="rounded-2xl bg-amber-50 p-4">
            <p className="mb-3 font-semibold text-amber-900">
              {unanswered > 0
                ? `${unanswered} question${unanswered > 1 ? "s have" : " has"} no answer. Hand in the test anyway?`
                : "Hand in the test?"}
            </p>
            <div className="flex justify-center gap-2">
              <button type="button" className={btn.secondary} onClick={() => setConfirming(false)}>
                Keep working
              </button>
              <button type="button" className={btn.success} disabled={pending} onClick={submit} autoFocus>
                {pending ? "Handing in…" : "Hand in"}
              </button>
            </div>
          </div>
        ) : (
          <button type="button" className="text-sm font-semibold text-blue-700 hover:underline" onClick={() => setConfirming(true)}>
            Hand in the test now
          </button>
        )}
        {error ? (
          <p role="alert" className="mt-3 text-rose-700">
            {error}
          </p>
        ) : null}
      </div>
    </div>
  );
}
