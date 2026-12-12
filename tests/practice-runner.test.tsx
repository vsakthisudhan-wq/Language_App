// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Exercise } from "@/lib/learning/exercises";

const checkAnswerAction = vi.fn();
vi.mock("@/app/actions", () => ({ checkAnswerAction: (...a: unknown[]) => checkAnswerAction(...a) }));

const { PracticeRunner } = await import("@/components/PracticeRunner");

afterEach(() => {
  cleanup();
  checkAnswerAction.mockReset();
});

const typed: Exercise = {
  id: "en-fr|vocab:fa-mere",
  type: "en-fr",
  itemKey: "vocab:fa-mere",
  topicId: "family",
  instruction: "Write it in French",
  prompt: "the mother",
};
const order: Exercise = {
  id: "order|sentence:co-s1",
  type: "order",
  itemKey: "sentence:co-s1",
  topicId: "colours",
  instruction: "Put the words in the right order",
  prompt: "The sky is blue.",
  tiles: ["bleu.", "Le", "est", "ciel"],
};

describe("PracticeRunner", () => {
  it("shows a friendly message when there is nothing to practise", () => {
    render(<PracticeRunner exercises={[]} backHref="/learn" />);
    expect(screen.getByText(/Nothing to review right now/)).toBeTruthy();
  });

  it("inserts accent letters into the answer and sends it to the server", async () => {
    checkAnswerAction.mockResolvedValue({ correct: true, errorKind: null, expected: "la mère", message: "Bravo ! 🎉" });
    render(<PracticeRunner exercises={[typed]} backHref="/learn" />);
    const box = screen.getByLabelText("Your answer") as HTMLInputElement;
    fireEvent.change(box, { target: { value: "la m" } });
    box.setSelectionRange(4, 4);
    fireEvent.click(screen.getByRole("button", { name: "è" }));
    fireEvent.change(box, { target: { value: box.value + "re" } });
    expect(box.value).toBe("la mère");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Check" }));
    });
    expect(checkAnswerAction).toHaveBeenCalledWith("en-fr|vocab:fa-mere", "la mère");
    expect(screen.getByRole("status").textContent).toContain("Bravo");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    });
    expect(screen.getByText(/You got 1 out of 1 right/)).toBeTruthy();
  });

  it("builds a sentence from word tiles, with undo", async () => {
    checkAnswerAction.mockResolvedValue({ correct: false, errorKind: "wrong", expected: "Le ciel est bleu.", message: "Not quite." });
    render(<PracticeRunner exercises={[order]} backHref="/learn" />);
    for (const w of ["Le", "ciel", "bleu."]) fireEvent.click(screen.getByRole("button", { name: w }));
    fireEvent.click(screen.getByRole("button", { name: /Undo/ }));
    for (const w of ["est", "bleu."]) fireEvent.click(screen.getByRole("button", { name: w }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Check" }));
    });
    expect(checkAnswerAction).toHaveBeenCalledWith("order|sentence:co-s1", "Le ciel est bleu.");
    expect(screen.getByRole("status").textContent).toContain("Le ciel est bleu.");
  });

  it("shows an error and lets the child retry when the server cannot check", async () => {
    checkAnswerAction.mockResolvedValue(null);
    render(<PracticeRunner exercises={[typed]} backHref="/learn" />);
    fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: "la mère" } });
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Check" }));
    });
    expect(screen.getByRole("alert").textContent).toContain("Could not check");
    expect(screen.getByRole("button", { name: "Check" })).toBeTruthy();
  });
});
