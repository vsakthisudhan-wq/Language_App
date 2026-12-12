"use client";

import { useEffect, useState } from "react";

function pickFrenchVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices();
  return (
    voices.find((v) => v.lang.toLowerCase() === "fr-ca") ??
    voices.find((v) => v.lang.toLowerCase().startsWith("fr"))
  );
}

/** Speaks French text with the browser's built-in voice. Nothing is recorded or sent anywhere by the app. */
export function speakFrench(text: string, rate = 0.9): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window)) return false;
  const u = new SpeechSynthesisUtterance(text);
  const voice = pickFrenchVoice();
  if (voice) u.voice = voice;
  u.lang = voice?.lang ?? "fr-CA";
  u.rate = rate;
  window.speechSynthesis.cancel();
  window.speechSynthesis.speak(u);
  return true;
}

export function SpeakButton({
  text,
  label = "Listen",
  big = false,
  rate = 0.9,
  ariaLabel,
}: {
  text: string;
  label?: string;
  big?: boolean;
  rate?: number;
  /** Fixed screen-reader label, for when the text itself must stay hidden (listening exercises). */
  ariaLabel?: string;
}) {
  const [supported, setSupported] = useState(true);

  useEffect(() => {
    const ok = "speechSynthesis" in window;
    // Load voices early (some browsers fill the list asynchronously).
    if (ok) window.speechSynthesis.getVoices();
    // eslint-disable-next-line react-hooks/set-state-in-effect -- browser feature check after mount
    setSupported(ok);
  }, []);

  if (!supported) {
    return <span className="text-xs text-slate-400">(audio not available in this browser)</span>;
  }
  return (
    <button
      type="button"
      onClick={() => speakFrench(text, rate)}
      className={
        big
          ? "inline-flex items-center gap-2 rounded-2xl bg-sky-100 px-5 py-3 text-lg font-semibold text-sky-800 hover:bg-sky-200"
          : "inline-flex items-center gap-1 rounded-full bg-sky-100 px-3 py-1 text-sm font-semibold text-sky-800 hover:bg-sky-200"
      }
      aria-label={ariaLabel ?? `${label}: ${text}`}
    >
      🔊 {label}
    </button>
  );
}
