// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const speakingAction = vi.fn();
vi.mock("@/app/actions", () => ({ speakingAction: (...a: unknown[]) => speakingAction(...a) }));

const { SpeakingRunner } = await import("@/components/SpeakingRunner");

const items = [
  { itemKey: "vocab:fa-mere", fr: "la mère", en: "the mother", pron: "lah MEHR" },
  { itemKey: "sentence:co-s1", fr: "Le ciel est bleu.", en: "The sky is blue." },
];

const w = window as unknown as Record<string, unknown>;
function setSecure(on: boolean) {
  Object.defineProperty(window, "isSecureContext", { value: on, configurable: true });
}

beforeEach(() => {
  speakingAction.mockResolvedValue(true);
});
afterEach(() => {
  cleanup();
  speakingAction.mockReset();
  delete w.webkitSpeechRecognition;
  delete w.MediaRecorder;
  Object.defineProperty(navigator, "mediaDevices", { value: undefined, configurable: true });
  setSecure(false);
});

describe("SpeakingRunner", () => {
  it("still works on a plain http page: say it aloud and rate yourself", async () => {
    setSecure(false);
    render(<SpeakingRunner items={items} recognitionAllowed backHref="/learn/speaking" />);
    expect(screen.getByText(/needs the secure \(https\) address/)).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Record myself/ })).toBeNull();
    expect(screen.queryByRole("button", { name: /Check my words/ })).toBeNull();
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Sounded right/ }));
    });
    expect(speakingAction).toHaveBeenCalledWith({ itemKey: "vocab:fa-mere", soundedRight: true });
    expect(screen.getByText("Le ciel est bleu.")).toBeTruthy();
  });

  it("explains a blocked microphone without breaking the page", async () => {
    setSecure(true);
    w.MediaRecorder = class {};
    Object.defineProperty(navigator, "mediaDevices", {
      value: { getUserMedia: vi.fn().mockRejectedValue(new DOMException("denied", "NotAllowedError")) },
      configurable: true,
    });
    render(<SpeakingRunner items={items} recognitionAllowed={false} backHref="/learn/speaking" />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Record myself/ }));
    });
    expect(screen.getByRole("alert").textContent).toContain("microphone is blocked");
    expect((screen.getByRole("button", { name: /Sounded right/ }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("hides word checking unless the parent turned it on", () => {
    setSecure(true);
    w.webkitSpeechRecognition = class {};
    render(<SpeakingRunner items={items} recognitionAllowed={false} backHref="/learn/speaking" />);
    expect(screen.queryByRole("button", { name: /Check my words/ })).toBeNull();
  });

  it("shows which words were recognised and saves only the counts", async () => {
    setSecure(true);
    let instance: { onresult: (e: unknown) => void; onend: () => void; lang: string } | null = null;
    w.webkitSpeechRecognition = class {
      lang = "";
      onresult: ((e: unknown) => void) | null = null;
      onend: (() => void) | null = null;
      onerror = null;
      constructor() {
        instance = this as never;
      }
      start() {}
      abort() {}
    };
    render(<SpeakingRunner items={items} recognitionAllowed backHref="/learn/speaking" />);
    fireEvent.click(screen.getByRole("button", { name: /Check my words/ }));
    expect(instance!.lang).toBe("fr-CA");
    await act(async () => {
      instance!.onresult({ results: [[{ transcript: "la mer" }, { transcript: "la mère" }]] });
      instance!.onend();
    });
    expect(screen.getByRole("status").textContent).toContain("2 of 2 words recognised");
    expect(screen.getByRole("status").textContent).toContain("can't judge pronunciation");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Needs more practice/ }));
    });
    expect(speakingAction).toHaveBeenCalledWith({ itemKey: "vocab:fa-mere", soundedRight: false, matched: 2, total: 2 });
  });

  it("shows a friendly message when recognition fails", async () => {
    setSecure(true);
    let instance: { onerror: (e: { error: string }) => void; onend: () => void } | null = null;
    w.webkitSpeechRecognition = class {
      onerror: ((e: { error: string }) => void) | null = null;
      onend: (() => void) | null = null;
      onresult = null;
      constructor() {
        instance = this as never;
      }
      start() {}
      abort() {}
    };
    render(<SpeakingRunner items={items} recognitionAllowed backHref="/learn/speaking" />);
    fireEvent.click(screen.getByRole("button", { name: /Check my words/ }));
    await act(async () => {
      instance!.onerror({ error: "network" });
      instance!.onend();
    });
    expect(screen.getByRole("alert").textContent).toContain("couldn't connect");
  });

  it("keeps the child on the word if saving fails", async () => {
    speakingAction.mockResolvedValue(false);
    render(<SpeakingRunner items={items} recognitionAllowed={false} backHref="/learn/speaking" />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Sounded right/ }));
    });
    expect(screen.getByRole("alert").textContent).toContain("Could not save");
    expect(screen.getByText("la mère")).toBeTruthy();
  });

  function fakeMic(opts: { recorderThrows?: boolean; pending?: boolean } = {}) {
    const track = { stop: vi.fn() };
    const stream = { getTracks: () => [track] };
    let resolve: (v: unknown) => void = () => {};
    const getUserMedia = opts.pending
      ? vi.fn(() => new Promise((r) => (resolve = r)))
      : vi.fn().mockResolvedValue(stream);
    Object.defineProperty(navigator, "mediaDevices", { value: { getUserMedia }, configurable: true });
    const recorders: { state: string; stop: () => void; onstop: (() => void) | null }[] = [];
    w.MediaRecorder = class {
      state = "inactive";
      mimeType = "";
      ondataavailable = null;
      onstop: (() => void) | null = null;
      constructor() {
        if (opts.recorderThrows) throw new DOMException("no", "NotSupportedError");
        recorders.push(this as never);
      }
      start() {
        this.state = "recording";
      }
      stop() {
        this.state = "inactive";
        this.onstop?.();
      }
    };
    return { track, getUserMedia, recorders, release: () => resolve(stream) };
  }

  it("closes the microphone if recording can't start after access was given", async () => {
    setSecure(true);
    const mic = fakeMic({ recorderThrows: true });
    render(<SpeakingRunner items={items} recognitionAllowed={false} backHref="/x" />);
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Record myself/ }));
    });
    expect(mic.track.stop).toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("Recording didn't start");
  });

  it("starts only one recording on a double tap, and stops it when the child moves on", async () => {
    setSecure(true);
    const mic = fakeMic({ pending: true });
    render(<SpeakingRunner items={items} recognitionAllowed={false} backHref="/x" />);
    fireEvent.click(screen.getByRole("button", { name: /Record myself/ }));
    fireEvent.click(screen.getByRole("button", { name: /Starting/ }));
    await act(async () => {
      mic.release();
    });
    expect(mic.getUserMedia).toHaveBeenCalledTimes(1);
    expect(mic.recorders).toHaveLength(1);
    expect(screen.getByRole("button", { name: /Stop/ })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /Stop/ }));
    expect(mic.track.stop).toHaveBeenCalled();
  });

  it("closes a microphone that arrives after leaving the page", async () => {
    setSecure(true);
    const mic = fakeMic({ pending: true });
    const view = render(<SpeakingRunner items={items} recognitionAllowed={false} backHref="/x" />);
    fireEvent.click(screen.getByRole("button", { name: /Record myself/ }));
    view.unmount();
    await act(async () => {
      mic.release();
    });
    expect(mic.track.stop).toHaveBeenCalled();
    expect(mic.recorders).toHaveLength(0);
  });

  it("says so when recognition ends without hearing anything", async () => {
    setSecure(true);
    let instance: { onend: () => void } | null = null;
    w.webkitSpeechRecognition = class {
      onend: (() => void) | null = null;
      onerror = null;
      onresult = null;
      constructor() {
        instance = this as never;
      }
      start() {}
      abort() {}
    };
    render(<SpeakingRunner items={items} recognitionAllowed backHref="/x" />);
    fireEvent.click(screen.getByRole("button", { name: /Check my words/ }));
    await act(async () => {
      instance!.onend();
    });
    expect(screen.getByRole("alert").textContent).toContain("didn't catch that");
  });
});
