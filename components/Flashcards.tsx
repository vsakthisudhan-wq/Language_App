"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { flashcardAction } from "@/app/actions";
import { SpeakButton } from "./SpeakButton";
import { btn } from "./ui";

export interface Card {
  key: string;
  fr: string;
  en: string;
  pron: string;
  exampleFr: string;
  exampleEn: string;
}

export function Flashcards({ cards, topicId }: { cards: Card[]; topicId: string }) {
  const [index, setIndex] = useState(0);
  const [flipped, setFlipped] = useState(false);
  const [knew, setKnew] = useState(0);
  const [pending, start] = useTransition();
  const [saveError, setSaveError] = useState(false);

  if (cards.length === 0) return <p>No cards in this topic yet.</p>;

  if (index >= cards.length) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center shadow-sm">
        <p className="text-5xl">🎉</p>
        <h2 className="mt-2 text-2xl font-bold">Super !</h2>
        <p className="mt-1 text-slate-600">
          You knew {knew} of {cards.length} words.
        </p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <button
            className={btn.secondary}
            onClick={() => {
              setIndex(0);
              setKnew(0);
              setFlipped(false);
            }}
          >
            Again
          </button>
          <Link href={`/learn/practice/${topicId}`} className={btn.success}>
            Practise by typing ✏️
          </Link>
        </div>
      </div>
    );
  }

  const card = cards[index];

  function answer(knewIt: boolean) {
    start(async () => {
      const ok = await flashcardAction(card.key, knewIt);
      setSaveError(!ok);
      if (knewIt) setKnew((k) => k + 1);
      setFlipped(false);
      setIndex((i) => i + 1);
    });
  }

  return (
    <div className="mx-auto max-w-md">
      <p className="mb-2 text-center text-sm text-slate-500">
        Card {index + 1} of {cards.length}
      </p>
      <button
        type="button"
        onClick={() => setFlipped((f) => !f)}
        className="flex min-h-56 w-full flex-col items-center justify-center rounded-3xl bg-white p-6 text-center shadow-md ring-1 ring-slate-100"
        aria-label={flipped ? "Show the French side" : "Show the English side"}
      >
        {flipped ? (
          <>
            <span className="text-2xl font-bold text-emerald-800">{card.en}</span>
            <span className="mt-4 italic text-slate-700" lang="fr">
              {card.exampleFr}
            </span>
            <span className="text-sm text-slate-500">{card.exampleEn}</span>
          </>
        ) : (
          <>
            <span className="text-4xl font-bold text-blue-800" lang="fr">
              {card.fr}
            </span>
            <span className="mt-2 text-slate-500">Say it: {card.pron}</span>
            <span className="mt-4 text-sm text-slate-500">Tap to flip</span>
          </>
        )}
      </button>
      <div className="mt-3 flex justify-center">
        <SpeakButton text={card.fr} big />
      </div>
      {flipped ? (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <button disabled={pending} onClick={() => answer(false)} className={btn.warn}>
            Still learning
          </button>
          <button disabled={pending} onClick={() => answer(true)} className={btn.success}>
            I knew it! ✓
          </button>
        </div>
      ) : (
        <p className="mt-4 text-center text-slate-600">Do you know what it means? Flip the card to check.</p>
      )}
      {saveError ? <p className="mt-3 text-center text-sm text-rose-700">Could not save that card. Check your connection.</p> : null}
    </div>
  );
}
