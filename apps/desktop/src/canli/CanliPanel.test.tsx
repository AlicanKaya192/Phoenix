import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import { CanliPanel } from "./CanliPanel";
import { ORNEK_CANLI } from "./ornekCanli";

const goster = (olaylar: readonly Event[], onKapat = () => {}) => (
  <CanliPanel olaylar={olaylar} klasor={null} onKapat={onKapat} />
);

describe("the live panel", () => {
  it("follows the file that is written, unless the user goes back to another", async () => {
    const once = ORNEK_CANLI.slice(0, 4);
    const { rerender } = render(goster(once));
    expect(screen.getByRole("region", { name: "egit.py" }).textContent).toContain("EPOCH = 8");
    rerender(goster(ORNEK_CANLI));
    expect(screen.getByRole("region", { name: "model.py" }).textContent).toContain("import torch");
    expect(screen.getByText("2/2")).toBeTruthy();

    await userEvent.click(screen.getByRole("button", { name: "Önceki" }));
    expect(screen.getByRole("region", { name: "egit.py" })).toBeTruthy();
    const yeni = { ...ORNEK_CANLI[4], seq: 9, tool_use_id: "y-3" } as Event;
    rerender(goster([...ORNEK_CANLI, yeni]));
    expect(screen.getByRole("region", { name: "egit.py" })).toBeTruthy();
  });

  it("shows what a command said, and draws the numbers of a training", async () => {
    render(goster(ORNEK_CANLI));
    await userEvent.click(screen.getByRole("tab", { name: "Sonuç" }));
    const govde = within(screen.getByRole("tabpanel", { name: "Sonuç" }));
    expect(govde.getByText("Modeli eğit")).toBeTruthy();
    expect(govde.getByText(/Epoch 8\/8/)).toBeTruthy();
    expect(govde.getByRole("img", { name: "loss, 8 değer" })).toBeTruthy();
    expect(govde.getByRole("img", { name: "val_accuracy, 8 değer" })).toBeTruthy();
  });

  it("says what will stand there while there is nothing yet, and goes when told", async () => {
    const onKapat = vi.fn();
    render(goster([], onKapat));
    expect(screen.getByText(/Ajan bir dosya yazınca/)).toBeTruthy();
    await userEvent.click(screen.getByRole("tab", { name: "Sonuç" }));
    expect(screen.getByText(/Ajan bir komut çalıştırınca/)).toBeTruthy();
    await userEvent.click(screen.getByRole("button", { name: "Gizle" }));
    expect(onKapat).toHaveBeenCalledOnce();
  });
});
