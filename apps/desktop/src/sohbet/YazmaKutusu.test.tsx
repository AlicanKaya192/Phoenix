import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { Baglam } from "../baglam/dokum";
import { YazmaKutusu } from "./YazmaKutusu";

function Kutu({ baglam, onGonder }: { baglam: Baglam | null; onGonder?: () => void }) {
  const [metin, setMetin] = useState("");
  return (
    <YazmaKutusu
      metin={metin}
      onMetin={setMetin}
      onGonder={onGonder}
      ipucu="ipucu"
      baglam={baglam}
      model="Claude"
      cip={null}
    />
  );
}

describe("YazmaKutusu", () => {
  it("shows the context share in the ring, with the token counts on hover", () => {
    render(<Kutu baglam={{ yuzde: 41, kullanilan: 82_400, pencere: 200_000 }} />);

    expect(screen.getByText("%41")).toBeTruthy();
    expect(screen.getByTitle("Bağlam: 82k / 200k")).toBeTruthy();
  });

  it("draws the ring alone before the agent tells, and says why in its window", async () => {
    render(<Kutu baglam={null} />);
    const halka = screen.getByTitle("Bağlam: Bağlam henüz ölçülmedi.");

    expect(halka.textContent).toBe("");
    await userEvent.click(halka);

    expect(screen.getByRole("dialog", { name: "Bağlam" }).textContent).toContain(
      "Sohbet başlayınca",
    );
  });

  it("sends with Enter, and Shift+Enter starts a new line", async () => {
    const onGonder = vi.fn();
    render(<Kutu baglam={null} onGonder={onGonder} />);
    const kutu = screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Mesaj" });

    await userEvent.type(kutu, "merhaba{Shift>}{Enter}{/Shift}dünya");
    expect(onGonder).not.toHaveBeenCalled();
    expect(kutu.value).toBe("merhaba\ndünya");

    await userEvent.keyboard("{Enter}");
    expect(onGonder).toHaveBeenCalledTimes(1);
    // The message goes as it was written, without the line Enter would have started.
    expect(kutu.value).toBe("merhaba\ndünya");
  });

  it("does not stop a turn with the second press of the double one that sent the message", async () => {
    const onDurdur = vi.fn();
    render(
      <YazmaKutusu
        metin=""
        onMetin={vi.fn()}
        onGonder={vi.fn()}
        onDurdur={onDurdur}
        ipucu="ipucu"
        baglam={null}
        model="Claude"
        cip={null}
      />,
    );
    const durdur = screen.getByRole("button", { name: "Durdur" });

    fireEvent.click(durdur, { detail: 2 });
    expect(onDurdur).not.toHaveBeenCalled();
    fireEvent.click(durdur, { detail: 1 });
    expect(onDurdur).toHaveBeenCalledOnce();
  });

  it("does not send while Enter only accepts a composed word", () => {
    const onGonder = vi.fn();
    render(<Kutu baglam={null} onGonder={onGonder} />);
    const kutu = screen.getByRole("textbox", { name: "Mesaj" });
    fireEvent.change(kutu, { target: { value: "にほん" } });

    fireEvent.keyDown(kutu, { key: "Enter", isComposing: true });

    expect(onGonder).not.toHaveBeenCalled();
  });

  it("sends with the send button", async () => {
    const onGonder = vi.fn();
    render(<Kutu baglam={null} onGonder={onGonder} />);

    await userEvent.type(screen.getByRole("textbox", { name: "Mesaj" }), "merhaba");
    await userEvent.click(screen.getByRole("button", { name: "Gönder" }));

    expect(onGonder).toHaveBeenCalledTimes(1);
  });

  it("does not send an empty message", async () => {
    const onGonder = vi.fn();
    render(<Kutu baglam={null} onGonder={onGonder} />);

    await userEvent.type(screen.getByRole("textbox", { name: "Mesaj" }), "   ");
    await userEvent.keyboard("{Control>}{Enter}{/Control}");

    expect(onGonder).not.toHaveBeenCalled();
  });

  it("cannot be written in where nothing can be sent", () => {
    render(<Kutu baglam={null} />);

    expect((screen.getByRole("textbox", { name: "Mesaj" }) as HTMLTextAreaElement).disabled).toBe(
      true,
    );
  });
});

function Seslenen({ onSec, onGonder }: { onSec: () => void; onGonder: () => void }) {
  const [metin, setMetin] = useState("");
  return (
    <YazmaKutusu
      metin={metin}
      onMetin={setMetin}
      onGonder={onGonder}
      ipucu="ipucu"
      baglam={null}
      model="Claude"
      cip={null}
      seslenme={{ ajanlar: ["codex", "gemini"], yeni: false, onSec }}
    />
  );
}

describe("YazmaKutusu: calling an agent by its name", () => {
  const onSec = vi.fn();
  const onGonder = vi.fn();

  const kutu = () => screen.getByRole("textbox", { name: "Mesaj" });

  it("lists them for an @, and Enter takes the one the arrows lead to", async () => {
    onGonder.mockClear();
    render(<Seslenen onSec={onSec} onGonder={onGonder} />);
    expect(screen.queryByRole("listbox")).toBeNull();

    await userEvent.type(kutu(), "@");
    const liste = screen.getByRole("listbox", { name: "Kime seslenilsin" });
    expect(liste.textContent).toContain("Codex");
    await userEvent.keyboard("{ArrowDown}");
    const secili = screen.getByRole("option", { selected: true });
    expect(secili.textContent).toContain("Gemini");
    expect(kutu().getAttribute("aria-activedescendant")).toBe(secili.id);
    await userEvent.keyboard("{Enter}");

    expect(onSec).toHaveBeenLastCalledWith("gemini");
    expect(onGonder).not.toHaveBeenCalled();
  });

  it("goes away with Escape and comes back with the next letter", async () => {
    render(<Seslenen onSec={onSec} onGonder={onGonder} />);
    await userEvent.type(kutu(), "@{Escape}");
    expect(screen.queryByRole("listbox")).toBeNull();

    await userEvent.type(kutu(), "c");

    expect(screen.getAllByRole("option")).toHaveLength(1);
  });
});
