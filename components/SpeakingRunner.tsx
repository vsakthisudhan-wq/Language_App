"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { speakingAction } from "@/app/actions";
import { bestAlternative, compareSpoken, type SpokenWord } from "@/lib/learning/speech";
import { speakFrench } from "./SpeakButton";
import { btn } from "./ui";

export interface SpeakingItem {
  itemKey: string;
  fr: string;
  en: string;
  pron?: string;
}

/* Minimal typing for the browser's speech recognition (not in TypeScript's DOM types). */
interface RecognitionAlternative {
  transcript: string;
}
interface RecognitionEvent {
  results: ArrayLike<ArrayLike<RecognitionAlternative>>;
}
interface Recognition {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  continuous: boolean;
  onresult: ((e: RecognitionEvent) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start(): void;
  abort(): void;
}
type RecognitionCtor = new () => Recognition;

function recognitionCtor(): RecognitionCtor | null {
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition ?? w.webkitSpeechRecognition ?? null;
}

const MAX_RECORD_MS = 10_000;

const RECOGNITION_ERRORS: Record<string, string> = {
  "no-speech": "I didn't hear anything. Try again a little louder.",
  "audio-capture": "No microphone was found.",
  "not-allowed": "The microphone is blocked. You can still say it out loud and rate yourself.",
  "service-not-allowed": "Word checking isn't available in this browser.",
  network: "Word checking needs the internet and couldn't connect.",
};

type Support = { record: boolean; recognize: boolean; secure: boolean };

/**
 * Listen, say it, (optionally) record and play back, then rate yourself.
 * Recordings stay in this page's memory and are thrown away on the next word;
 * nothing is uploaded. Word checking uses the browser's speech recognition and
 * only runs if the parent turned it on.
 */
export function SpeakingRunner({
  items,
  recognitionAllowed,
  backHref,
}: {
  items: SpeakingItem[];
  recognitionAllowed: boolean;
  backHref: string;
}) {
  const [index, setIndex] = useState(0);
  const [support, setSupport] = useState<Support>({ record: false, recognize: false, secure: true });
  const [recording, setRecording] = useState(false);
  const [audioUrl, setAudioUrl] = useState<string | null>(null);
  const [listening, setListening] = useState(false);
  const [starting, setStarting] = useState(false);
  const [heard, setHeard] = useState<{ text: string; words: SpokenWord[]; matched: number; total: number } | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [rated, setRated] = useState(0);
  const [pending, start] = useTransition();
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const recognitionRef = useRef<Recognition | null>(null);
  const urlRef = useRef<string | null>(null);
  const mountedRef = useRef(true);
  // Bumped by stopAll(): a microphone or recording that arrives for an older "turn" is thrown away.
  const turnRef = useRef(0);

  useEffect(() => {
    const secure = window.isSecureContext;
    const record = secure && Boolean(navigator.mediaDevices?.getUserMedia) && typeof MediaRecorder !== "undefined";
    const recognize = secure && recognitionAllowed && recognitionCtor() !== null;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser feature check after mount
    setSupport({ record, recognize, secure });
  }, [recognitionAllowed]);

  function stopAll() {
    turnRef.current += 1;
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
    recorderRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
    recognitionRef.current?.abort();
    recognitionRef.current = null;
  }

  function dropRecording() {
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setAudioUrl(null);
  }

  // Free the microphone and the recording when leaving the page.
  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      stopAll();
      if (urlRef.current) URL.revokeObjectURL(urlRef.current);
      urlRef.current = null;
    };
  }, []);

  if (items.length === 0) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center shadow-sm">
        <p className="text-lg">Nothing to say here yet.</p>
        <Link href={backHref} className={`${btn.primary} mt-4`}>
          Back
        </Link>
      </div>
    );
  }

  if (index >= items.length) {
    return (
      <div className="rounded-3xl bg-white p-8 text-center shadow-sm">
        <p className="text-5xl">🎤</p>
        <h2 className="mt-2 text-2xl font-bold">Très bien !</h2>
        <p className="mt-1 text-slate-600">
          You practised {items.length} things. {rated} sounded right to you.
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

  const item = items[index];

  async function startRecording() {
    if (starting || recording || streamRef.current) return; // one recording at a time
    setMessage(null);
    dropRecording();
    setStarting(true);
    const turn = turnRef.current;
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      // Left the page or moved on while the browser was asking: close the mic straight away.
      if (!mountedRef.current || turn !== turnRef.current) {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }
      const live = stream;
      streamRef.current = live;
      const recorder = new MediaRecorder(live);
      const chunks: Blob[] = [];
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data);
      };
      recorder.onstop = () => {
        live.getTracks().forEach((t) => t.stop());
        if (streamRef.current === live) streamRef.current = null;
        if (!mountedRef.current || turn !== turnRef.current) return;
        setRecording(false);
        if (chunks.length === 0) return;
        const type = recorder.mimeType || chunks[0].type || "audio/mp4";
        const url = URL.createObjectURL(new Blob(chunks, { type }));
        urlRef.current = url;
        setAudioUrl(url);
      };
      recorderRef.current = recorder;
      recorder.start();
      setRecording(true);
      timerRef.current = setTimeout(() => stopRecording(), MAX_RECORD_MS);
    } catch (err) {
      stream?.getTracks().forEach((t) => t.stop());
      if (streamRef.current === stream) streamRef.current = null;
      recorderRef.current = null;
      setRecording(false);
      const name = err instanceof DOMException ? err.name : "";
      setMessage(
        name === "NotAllowedError"
          ? "The microphone is blocked. You can allow it in the browser settings, or just say it out loud and rate yourself."
          : name === "NotFoundError"
            ? "No microphone was found. Say it out loud and rate yourself."
            : "Recording didn't start. Say it out loud and rate yourself.",
      );
    } finally {
      if (mountedRef.current) setStarting(false);
    }
  }

  function stopRecording() {
    if (timerRef.current) clearTimeout(timerRef.current);
    timerRef.current = null;
    if (recorderRef.current && recorderRef.current.state !== "inactive") recorderRef.current.stop();
    recorderRef.current = null;
  }

  function checkWords() {
    const Ctor = recognitionCtor();
    if (!Ctor || recognitionRef.current) return; // one at a time
    setMessage(null);
    setHeard(null);
    let gotSomething = false;
    const turn = turnRef.current;
    const r = new Ctor();
    r.lang = "fr-CA";
    r.interimResults = false;
    r.maxAlternatives = 3;
    r.continuous = false;
    r.onresult = (e) => {
      gotSomething = true;
      const alts = Array.from(e.results[0] ?? []).map((a) => a.transcript);
      const text = bestAlternative(item.fr, alts);
      setHeard({ text, ...compareSpoken(item.fr, text) });
    };
    r.onerror = (e) => {
      gotSomething = true;
      if (e.error !== "aborted") setMessage(RECOGNITION_ERRORS[e.error] ?? "Word checking didn't work this time.");
    };
    r.onend = () => {
      if (recognitionRef.current === r) recognitionRef.current = null;
      // Ended because the child moved on (some browsers send no "aborted" error first).
      if (!mountedRef.current || turn !== turnRef.current) return;
      setListening(false);
      if (!gotSomething) setMessage("I didn't catch that. Try again a little louder.");
    };
    recognitionRef.current = r;
    try {
      r.start();
      setListening(true);
    } catch {
      recognitionRef.current = null;
      setListening(false);
      setMessage("Word checking didn't start. Try again.");
    }
  }

  function rate(soundedRight: boolean) {
    if (pending) return;
    start(async () => {
      const ok = await speakingAction({
        itemKey: item.itemKey,
        soundedRight,
        ...(heard ? { matched: heard.matched, total: heard.total } : {}),
      }).catch(() => false);
      if (!ok) {
        setMessage("Could not save that. Please try again.");
        return;
      }
      if (soundedRight) setRated((n) => n + 1);
      stopAll();
      dropRecording();
      setRecording(false);
      setListening(false);
      setHeard(null);
      setMessage(null);
      setIndex((i) => i + 1);
    });
  }

  return (
    <div className="mx-auto max-w-xl">
      <div className="mb-3 text-sm text-slate-500">
        {index + 1} of {items.length}
      </div>
      <div className="rounded-3xl bg-white p-6 shadow-sm ring-1 ring-slate-100">
        <p className="text-sm font-semibold uppercase tracking-wide text-slate-500">Listen, then say it out loud</p>
        <p className="my-3 text-3xl font-bold text-blue-800" lang="fr">
          {item.fr}
        </p>
        <p className="text-slate-600">{item.en}</p>
        {item.pron ? <p className="text-sm text-slate-500">Say it: {item.pron}</p> : null}

        <div className="mt-4 flex flex-wrap gap-2">
          <button type="button" className={btn.secondary} onClick={() => speakFrench(item.fr)}>
            🔊 Listen
          </button>
          <button type="button" className={btn.secondary} onClick={() => speakFrench(item.fr, 0.6)}>
            🐢 Slowly
          </button>
        </div>

        <div className="mt-5 space-y-3 border-t border-slate-100 pt-4">
          {support.record ? (
            <div className="flex flex-wrap items-center gap-2">
              {recording ? (
                <button type="button" className={btn.warn} onClick={stopRecording}>
                  ⏹ Stop
                </button>
              ) : (
                <button type="button" className={btn.primary} onClick={startRecording} disabled={listening || starting}>
                  🎙 {starting ? "Starting…" : audioUrl ? "Record again" : "Record myself"}
                </button>
              )}
              {recording ? <span className="text-sm text-rose-700" aria-live="polite">● Recording… (up to 10 seconds)</span> : null}
              {audioUrl && !recording ? (
                <audio controls src={audioUrl} className="h-10 max-w-full" aria-label="My recording">
                  <track kind="captions" />
                </audio>
              ) : null}
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              {support.secure
                ? "Recording isn't available in this browser. Say it out loud, then rate yourself."
                : "Recording needs the secure (https) address of the app. Say it out loud, then rate yourself."}
            </p>
          )}
          {support.record ? <p className="text-xs text-slate-500">Your recording stays on this device and is deleted when you move on.</p> : null}

          {support.recognize ? (
            <div>
              <button type="button" className={btn.secondary} onClick={checkWords} disabled={listening || recording || starting}>
                {listening ? "👂 Listening…" : "✅ Check my words"}
              </button>
              <div role="status" aria-live="polite">
              {listening ? <span className="sr-only">Listening. Say it now.</span> : null}
              {heard ? (
                <div className="mt-3 rounded-2xl bg-sky-50 p-3">
                  <p className="text-sm text-slate-600">
                    The computer heard: <span lang="fr">« {heard.text || "…"} »</span>
                  </p>
                  <p className="mt-1 text-xl" lang="fr">
                    {heard.words.map((w, i) => (
                      <span key={i} className={w.heard ? "font-semibold text-emerald-700" : "text-rose-700 underline decoration-dotted"}>
                        {w.word}{" "}
                      </span>
                    ))}
                  </p>
                  <p className="text-sm text-slate-700">
                    {heard.matched} of {heard.total} words recognised
                    <span className="sr-only">. Words not recognised: {heard.words.filter((w) => !w.heard).map((w) => w.word).join(", ") || "none"}</span>
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    Speech recognition can&apos;t judge pronunciation exactly. Listen to yourself too!
                  </p>
                </div>
              ) : null}
              </div>
            </div>
          ) : null}

          {message ? (
            <p role="alert" className="text-amber-800">
              {message}
            </p>
          ) : null}
        </div>

        <div className="mt-5 flex flex-wrap justify-end gap-2 border-t border-slate-100 pt-4">
          <span className="mr-auto self-center text-sm text-slate-600">How did it sound?</span>
          <button type="button" className={btn.secondary} disabled={pending || recording || starting} onClick={() => rate(false)}>
            🔁 Needs more practice
          </button>
          <button type="button" className={btn.success} disabled={pending || recording || starting} onClick={() => rate(true)}>
            👍 Sounded right
          </button>
        </div>
      </div>
    </div>
  );
}
