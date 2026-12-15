"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { checkAnswerAction, type CheckResponse } from "@/app/actions";
import type { Exercise } from "@/lib/learning/exercises";
import { SpeakButton } from "./SpeakButton";
import { btn, input } from "./ui";

const ACCENTS = ["é", "è", "ê", "à", "â", "ç", "ô", "î", "û", "ù", "ë", "ï", "œ", "'"];

export function AccentKeys({ onKey }: { onKey: (ch: string) => void }) {
  return (
    <div className="mt-2 flex flex-wrap gap-1" aria-label="Accent letters">
      {ACCENTS.map((ch) => (
        <button
          key={ch}
          type="button"
          onMouseDown={(e) => e.preventDefault()}
          onClick={() => onKey(ch)}
          className="h-10 w-10 rounded-lg border border-slate-200 bg-white text-lg hover:bg-slate-50"
        >
          {ch}
        </button>
      ))}
    </div>
  );
}

export function PracticeRunner({
  exercises,
  backHref,
  focusFirst = true,
}: {
  exercises: Exercise[];
  backHref: string;
  /** False when the runner sits under a lesson or text, so the page does not jump to it on load. */
  focusFirst?: boolean;
}) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [picked, setPicked] = useState<number[]>([]);
  const [result, setResult] = useState<CheckResponse | null>(null);
  const [score, setScore] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);
  const choicesRef = useRef<HTMLDivElement>(null);

  // Multiple choice: focus the group (not a button), so a held Enter from "Next" can't pick an answer.
  useEffect(() => {
    if (focusFirst || index > 0) choicesRef.current?.focus();
  }, [index, focusFirst]);

  if (exercises.length === 0) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center shadow-sm">
        <p className="text-5xl">✅</p>
        <p className="mt-2 text-lg">Nothing to review right now. Great job!</p>
        <Link href={backHref} className={`${btn.primary} mt-4`}>
          Back
        </Link>
      </div>
    );
  }

  if (index >= exercises.length) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center shadow-sm">
        <p className="text-5xl">{score === exercises.length ? "🏆" : "🌟"}</p>
        <h2 className="mt-2 text-2xl font-bold">Terminé !</h2>
        <p className="mt-1 text-slate-600">
          You got {score} out of {exercises.length} right.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link href={backHref} className={btn.secondary}>
            Back
          </Link>
          <button className={btn.primary} onClick={() => window.location.reload()}>
            New round
          </button>
        </div>
      </div>
    );
  }

  const ex = exercises[index];
  const tiles = ex.tiles ?? [];
  const choices = ex.choices ?? [];
  const typed = ex.type === "order" ? picked.map((i) => tiles[i]).join(" ") : answer;
  const promptLang = ex.lang ?? (["blank", "letters", "conj"].includes(ex.type) ? "fr" : "en");

  function insertChar(ch: string) {
    const el = inputRef.current;
    if (!el) return setAnswer((a) => a + ch);
    const s = el.selectionStart ?? answer.length;
    const e = el.selectionEnd ?? answer.length;
    const next = answer.slice(0, s) + ch + answer.slice(e);
    setAnswer(next);
    requestAnimationFrame(() => {
      el.focus();
      el.setSelectionRange(s + ch.length, s + ch.length);
    });
  }

  function check(given: string = typed) {
    if (result || pending) return;
    start(async () => {
      const r = await checkAnswerAction(ex.id, given);
      if (!r) {
        setError("Could not check that answer. Please try again.");
        if (choices.length > 0) setAnswer("");
        return;
      }
      setError(null);
      if (r.errorKind === "empty") {
        setError(r.message);
        return;
      }
      setResult(r);
      if (r.correct) setScore((s) => s + 1);
    });
  }

  function next() {
    setIndex((i) => i + 1);
    setAnswer("");
    setPicked([]);
    setResult(null);
    setError(null);
  }

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-3 flex items-center justify-between text-sm text-slate-500">
        <span>
          Question {index + 1} of {exercises.length}
        </span>
        <span>⭐ {score}</span>
      </div>
      <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">{ex.instruction}</p>
        {ex.type === "listen" && ex.audio ? (
          <div className="my-4">
            <SpeakButton text={ex.audio} label="Play" ariaLabel="Play the word" big />
          </div>
        ) : (
          <p className="my-3 text-2xl font-bold text-slate-900" lang={promptLang}>
            {ex.prompt}
          </p>
        )}
        {ex.hint && (ex.type !== "listen" || result) ? <p className="mb-3 text-slate-600">{ex.hint}</p> : null}

        <form
          key={ex.id}
          onSubmit={(e) => {
            e.preventDefault();
            if (result) next();
            else check();
          }}
        >
          {choices.length > 0 ? (
            <div ref={choicesRef} tabIndex={-1} className="grid gap-2 outline-none" role="group" aria-label="Answers">
              {choices.map((c) => {
                const chosen = answer === c;
                const right = result && result.expected === c;
                return (
                  <button
                    key={c}
                    type="button"
                    disabled={Boolean(result) || pending}
                    onClick={() => {
                      setAnswer(c);
                      check(c);
                    }}
                    aria-pressed={chosen}
                    className={`rounded-xl border-2 px-4 py-3 text-left text-lg font-semibold ${
                      right
                        ? "border-emerald-500 bg-emerald-50 text-emerald-900"
                        : chosen && result
                          ? "border-amber-500 bg-amber-50 text-amber-900"
                          : "border-slate-200 bg-white text-slate-900 hover:bg-sky-50"
                    }`}
                  >
                    {c}
                  </button>
                );
              })}
            </div>
          ) : ex.type === "order" ? (
            <div>
              <div
                className="min-h-14 rounded-xl border-2 border-dashed border-slate-200 p-2 text-lg"
                aria-live="polite"
                lang="fr"
              >
                {picked.length === 0 ? <span className="text-slate-500">Tap the words below</span> : typed}
              </div>
              <div className="mt-3 flex flex-wrap gap-2" lang="fr">
                {tiles.map((t, i) => (
                  <button
                    key={i}
                    type="button"
                    disabled={picked.includes(i) || Boolean(result)}
                    onClick={() => setPicked((p) => [...p, i])}
                    className="rounded-xl bg-sky-100 px-3 py-2 text-lg font-semibold text-sky-900 disabled:opacity-30"
                  >
                    {t}
                  </button>
                ))}
              </div>
              {picked.length > 0 && !result ? (
                <button type="button" onClick={() => setPicked((p) => p.slice(0, -1))} className="mt-2 text-sm font-semibold text-blue-700">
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
                readOnly={Boolean(result)}
                autoComplete="off"
                autoCapitalize="off"
                autoCorrect="off"
                spellCheck={false}
                lang="fr"
                className={input}
                placeholder={promptLang === "en" && ex.type === "quiz" ? "Type your answer…" : "Type in French…"}
                autoFocus={focusFirst || index > 0}
              />
              {!result ? <AccentKeys onKey={insertChar} /> : null}
            </div>
          )}

          {error ? (
            <p role="alert" className="mt-3 text-rose-700">
              {error}
            </p>
          ) : null}

          {result ? (
            <div
              role="status"
              className={`mt-4 rounded-2xl p-4 ${result.correct ? "bg-emerald-50 text-emerald-900" : "bg-amber-50 text-amber-900"}`}
            >
              <p className="font-bold">
                {choices.length > 0 && !result.correct ? `Not quite. The right answer is: ${result.expected}` : result.message}
              </p>
              {(!result.correct || result.expected.toLowerCase() !== typed.trim().toLowerCase()) && choices.length === 0 ? (
                <p className="mt-1 text-lg" lang="fr">
                  ✔ {result.expected}
                </p>
              ) : null}
              {result.explain ? <p className="mt-1">💡 {result.explain}</p> : null}
            </div>
          ) : null}

          <div className="mt-4 flex justify-end">
            {result ? (
              <button type="submit" className={btn.primary} autoFocus>
                Next →
              </button>
            ) : choices.length > 0 ? null : (
              <button type="submit" disabled={pending} className={btn.success}>
                {pending ? "Checking…" : "Check"}
              </button>
            )}
          </div>
        </form>
      </div>
    </div>
  );
}
