import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import type { ComponentProps } from "react";
import { describe, expect, it, vi } from "vitest";
import { type Alici, DevirPenceresi } from "./DevirPenceresi";

const DURMUS: Alici = {
  kimlik: "s-2",
  baslik: "Sürüm notu",
  ajan: "codex",
  model: "gpt-5-codex",
  hal: "durmus",
};
const CALISAN: Alici = {
  kimlik: "s-3",
  baslik: "SQL dersleri",
  ajan: "claude",
  model: null,
  hal: "calisiyor",
};

function ac(ozellikler: Partial<ComponentProps<typeof DevirPenceresi>> = {}) {
  const onDevret = vi.fn();
  const onKapat = vi.fn();
  render(
    <DevirPenceresi
      proje="Odyssey"
      gonderen="claude"
      cevap="Düzeltme tamam."
      alicilar={[DURMUS, CALISAN]}
      yeniAjanlar={["claude", "codex"]}
      gonderilemedi={false}
      onDevret={onDevret}
      onKapat={onKapat}
      {...ozellikler}
    />,
  );
  return { onDevret, onKapat };
}

const not = () => screen.getByRole("textbox", { name: "Not" });

describe("the handoff dialog", () => {
  it("sends the note to the picked session", async () => {
    const { onDevret } = ac();
    await userEvent.type(not(), "Testleri yaz");
    await userEvent.click(screen.getByRole("radio", { name: /^SQL dersleri/ }));
    await userEvent.click(screen.getByRole("button", { name: "Claude'a devret" }));

    expect(onDevret).toHaveBeenCalledWith(
      { tur: "oturum", kimlik: "s-3", ajan: "claude" },
      "Testleri yaz",
    );
  });

  it("starts with the first session and explains what happens to a stopped one", async () => {
    ac();

    expect((screen.getByRole("radio", { name: /^Sürüm notu/ }) as HTMLInputElement).checked).toBe(
      true,
    );
    expect(screen.getByText(/^Codex durmuş: devir gelince/)).toBeTruthy();
    await userEvent.click(screen.getByRole("radio", { name: /^SQL dersleri/ }));

    expect(screen.queryByText(/durmuş: devir gelince/)).toBeNull();
  });

  it("opens a new session with the picked agent", async () => {
    const { onDevret } = ac();
    await userEvent.click(screen.getByRole("button", { name: "Alıcı ajan: Claude" }));
    await userEvent.click(screen.getByRole("button", { name: "Codex" }));
    await userEvent.click(screen.getByRole("button", { name: "Codex'e devret" }));

    expect(onDevret).toHaveBeenCalledWith({ tur: "yeni", ajan: "codex" }, "");
  });

  it("offers a new session first when the project has no other", async () => {
    const { onDevret } = ac({ alicilar: [], yeniAjanlar: ["codex"] });
    await userEvent.click(screen.getByRole("button", { name: "Codex'e devret" }));

    expect(onDevret).toHaveBeenCalledWith({ tur: "yeni", ajan: "codex" }, "");
  });

  it("shows only the parts that will really go", async () => {
    ac();
    const parcalar = () =>
      within(screen.getAllByRole("list")[0] as HTMLElement)
        .getAllByRole("listitem")
        .map((oge) => oge.querySelector("b")?.textContent);

    expect(parcalar()).toEqual(["Gönderen satırı", "Claude'un son biten cevabı"]);
    await userEvent.type(not(), "devral");

    expect(parcalar()).toEqual([
      "Notun",
      "Gönderen satırı",
      "Claude'un son biten cevabı",
      "Notun, sonda bir kez daha",
    ]);
  });

  it("sends nothing without a note or a reply", async () => {
    ac({ cevap: null });
    const dugme = () => screen.getByRole("button", { name: "Codex'e devret" }) as HTMLButtonElement;

    await userEvent.type(not(), "   ");
    expect(dugme().disabled).toBe(true);
    await userEvent.type(not(), "devral");

    expect(dugme().disabled).toBe(false);
  });

  it("says when the work did not go, and closes with Escape", async () => {
    const { onKapat } = ac({ gonderilemedi: true });

    expect(screen.getByRole("alert").textContent).toContain("Devir gönderilemedi");
    await userEvent.keyboard("{Escape}");

    expect(onKapat).toHaveBeenCalledOnce();
  });
});
