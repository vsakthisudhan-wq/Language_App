// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { PublicQuestion } from "@/lib/learning/weekly";

const submitTestAction = vi.fn();
const refresh = vi.fn();
vi.mock("@/app/actions", () => ({ submitTestAction: (...a: unknown[]) => submitTestAction(...a) }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ refresh }) }));

const { TestRunner } = await import("@/components/TestRunner");

afterEach(() => {
  cleanup();
  submitTestAction.mockReset();
  refresh.mockReset();
  localStorage.clear();
});

const questions: PublicQuestion[] = [
  { type: "en-fr", instruction: "Write it in French", prompt: "the mother", category: "vocabulary" },
  { type: "quiz", instruction: "Choose", prompt: "_____ pomme", choices: ["Le", "La"], category: "grammar" },
  { type: "quiz", instruction: "Choose", prompt: "Where?", lang: "en", choices: ["Ottawa", "Toronto"], category: "reading", passage: { title: "Léa", text: "J'habite à Ottawa." } },
];

describe("TestRunner", () => {
  it("gives no feedback until handed in, warns about unanswered questions, and sends all answers once", async () => {
    submitTestAction.mockResolvedValue("ok");
    render(<TestRunner attemptId="a1" questions={questions} />);
    fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: "la mère" } });
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    fireEvent.click(screen.getByRole("button", { name: "La" }));
    expect(screen.getByRole("button", { name: "La" }).getAttribute("aria-pressed")).toBe("true");
    expect(screen.queryByRole("status")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Next/ }));
    expect(screen.getByText(/Read the text/)).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Finish" }));
    expect(screen.getByRole("alertdialog").textContent).toContain("1 question has no answer");
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Hand in" }));
    });
    expect(submitTestAction).toHaveBeenCalledTimes(1);
    expect(submitTestAction).toHaveBeenCalledWith("a1", ["la mère", "La", ""]);
    expect(refresh).toHaveBeenCalled();
    expect(localStorage.getItem("test:a1")).toBeNull();
  });

  it("keeps answers in the tab when the page reloads", () => {
    localStorage.setItem("test:a2", JSON.stringify({ answers: ["le père", "", ""], picked: {} }));
    render(<TestRunner attemptId="a2" questions={questions} />);
    expect((screen.getByLabelText("Your answer") as HTMLInputElement).value).toBe("le père");
    expect(screen.getByText("1 answered")).toBeTruthy();
  });

  it("shows an error and keeps the answers if handing in fails", async () => {
    submitTestAction.mockResolvedValue("not-found");
    render(<TestRunner attemptId="a3" questions={questions} />);
    fireEvent.click(screen.getByRole("button", { name: /Hand in the test now/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Hand in" }));
    });
    expect(screen.getByRole("alert").textContent).toContain("Could not hand in");
    expect(refresh).not.toHaveBeenCalled();
  });

  it("restores an order question from saved data, ignoring broken tile numbers", () => {
    const order: PublicQuestion = { type: "order", instruction: "Order", prompt: "The sky is blue.", tiles: ["bleu.", "Le", "est", "ciel"], category: "sentences" };
    localStorage.setItem("test:a4", JSON.stringify({ answers: ["Le ciel"], picked: { 0: [1, 3, 99, 1, -1] } }));
    render(<TestRunner attemptId="a4" questions={[order]} />);
    expect((screen.getByRole("button", { name: "Le" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "ciel" }) as HTMLButtonElement).disabled).toBe(true);
    expect((screen.getByRole("button", { name: "est" }) as HTMLButtonElement).disabled).toBe(false);
  });

  it("keeps the answers and shows a message if the server can't be reached", async () => {
    submitTestAction.mockRejectedValue(new Error("offline"));
    render(<TestRunner attemptId="a5" questions={questions} />);
    fireEvent.change(screen.getByLabelText("Your answer"), { target: { value: "la mère" } });
    fireEvent.click(screen.getByRole("button", { name: /Hand in the test now/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "Hand in" }));
    });
    expect(screen.getByRole("alert").textContent).toContain("Could not reach the server");
    expect(JSON.parse(localStorage.getItem("test:a5")!).answers[0]).toBe("la mère");
  });
});
