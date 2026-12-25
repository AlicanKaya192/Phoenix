import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { expect, it, vi } from "vitest";
import { YorumKutusu } from "./YorumKutusu";

const SECIM = { blok: "Işık masası", metin: "Işık masası" };

type Gonder = (yorum: string) => Promise<void>;

function Deneme({ onGonder, onVazgec = () => {} }: { onGonder: Gonder; onVazgec?: () => void }) {
  const [yorum, setYorum] = useState("");
  return (
    <YorumKutusu
      ajan="codex"
      secim={SECIM}
      yorum={yorum}
      onYorum={setYorum}
      onGonder={() => onGonder(yorum)}
      onVazgec={onVazgec}
      secici={{ etiket: "GPT", caba: null, menu: () => <div>Modeller</div> }}
    />
  );
}

const alan = () => screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Yorumun" });
const gonder = () => screen.getByRole<HTMLButtonElement>("button", { name: "Codex'e gönder" });

it("is written in at once; Enter sends, Shift+Enter begins a line", async () => {
  const onGonder = vi.fn<Gonder>(async () => {});
  render(<Deneme onGonder={onGonder} />);
  expect(document.activeElement).toBe(alan());
  expect(gonder().disabled).toBe(true);

  await userEvent.keyboard("bir{Shift>}{Enter}{/Shift}iki{Enter}");
  expect(onGonder.mock.calls).toEqual([["bir\niki"]]);
});

it("says that a comment did not go, and keeps it", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  render(<Deneme onGonder={() => Promise.reject(new Error("no core"))} />);

  await userEvent.type(alan(), "bir");
  await userEvent.click(gonder());
  expect(screen.getByRole("alert").textContent).toContain("Yorum gönderilemedi");
  expect(alan().value).toBe("bir");
  expect(gonder().disabled).toBe(false);
});

it("shows the chat's model and opens its menu; Escape closes the menu before the box", async () => {
  const onVazgec = vi.fn();
  render(<Deneme onGonder={async () => {}} onVazgec={onVazgec} />);

  await userEvent.click(screen.getByRole("button", { name: /GPT/ }));
  expect(screen.getByText("Modeller")).toBeTruthy();
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByText("Modeller")).toBeNull();
  expect(onVazgec).not.toHaveBeenCalled();

  await userEvent.click(alan());
  await userEvent.keyboard("{Escape}");
  expect(onVazgec).toHaveBeenCalledOnce();
});
