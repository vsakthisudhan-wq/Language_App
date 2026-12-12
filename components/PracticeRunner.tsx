"use client";

import Link from "next/link";
import { useRef, useState, useTransition } from "react";
import { checkAnswerAction, type CheckResponse } from "@/app/actions";
import type { Exercise } from "@/lib/learning/exercises";
import { SpeakButton } from "./SpeakButton";
import { btn, input } from "./ui";

const ACCENTS = ["é", "è", "ê", "à", "â", "ç", "ô", "î", "û", "ù", "ë", "ï", "œ", "'"];

function AccentKeys({ onKey }: { onKey: (ch: string) => void }) {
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

export function PracticeRunner({ exercises, backHref }: { exercises: Exercise[]; backHref: string }) {
  const [index, setIndex] = useState(0);
  const [answer, setAnswer] = useState("");
  const [picked, setPicked] = useState<number[]>([]);
  const [result, setResult] = useState<CheckResponse | null>(null);
  const [score, setScore] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const inputRef = useRef<HTMLInputElement>(null);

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
  const typed = ex.type === "order" ? picked.map((i) => tiles[i]).join(" ") : answer;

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

  function check() {
    if (result || pending) return;
    start(async () => {
      const r = await checkAnswerAction(ex.id, typed);
      if (!r) {
        setError("Could not check that answer. Please try again.");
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
          <p className="my-3 text-2xl font-bold text-slate-900" lang={ex.type === "blank" ? "fr" : "en"}>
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
          {ex.type === "order" ? (
            <div>
              <div
                className="min-h-14 rounded-xl border-2 border-dashed border-slate-200 p-2 text-lg"
                aria-live="polite"
                lang="fr"
              >
                {picked.length === 0 ? <span className="text-slate-400">Tap the words below</span> : typed}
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
                placeholder="Type in French…"
                autoFocus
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
              <p className="font-bold">{result.message}</p>
              {!result.correct || result.expected.toLowerCase() !== typed.trim().toLowerCase() ? (
                <p className="mt-1 text-lg" lang="fr">
                  ✔ {result.expected}
                </p>
              ) : null}
            </div>
          ) : null}

          <div className="mt-4 flex justify-end">
            {result ? (
              <button type="submit" className={btn.primary} autoFocus>
                Next →
              </button>
            ) : (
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
