import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import { HataSiniri, KENDI_ACILIR_MS } from "./HataSiniri";
import { tr } from "./metinler/tr";

function Bozuk(): never {
  throw new Error("liste okunamadı");
}

beforeEach(() => {
  localStorage.setItem("phoenix.dil", "tr");
  // React tells of a caught error as well.
  vi.spyOn(console, "error").mockImplementation(() => {});
});

afterEach(() => {
  cleanup();
  localStorage.clear();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

test("an error leaves words and a way back instead of an empty window", () => {
  const yenidenAc = vi.fn();
  render(
    <HataSiniri yenidenAc={yenidenAc}>
      <Bozuk />
    </HataSiniri>,
  );
  expect(screen.getByRole("alert").textContent).toContain(tr.baslik);
  expect(screen.getByText("liste okunamadı")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: tr.yenidenAc }));
  expect(yenidenAc).toHaveBeenCalledOnce();
});

test("a window with no room for words opens itself again after a while", () => {
  vi.useFakeTimers();
  const yenidenAc = vi.fn();
  const { container } = render(
    <HataSiniri sessiz yenidenAc={yenidenAc}>
      <Bozuk />
    </HataSiniri>,
  );
  expect(container.textContent).toBe("");
  vi.advanceTimersByTime(KENDI_ACILIR_MS - 1);
  expect(yenidenAc).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(yenidenAc).toHaveBeenCalledOnce();
});

test("without an error only what is inside is drawn", () => {
  const { container } = render(<HataSiniri>içerik</HataSiniri>);
  expect(container.innerHTML).toBe("içerik");
});
