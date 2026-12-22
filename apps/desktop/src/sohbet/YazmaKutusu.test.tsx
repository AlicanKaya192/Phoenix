import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { useState } from "react";
import { describe, expect, it, vi } from "vitest";
import type { Baglam } from "../durum/sohbet";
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

  it("says the share is unknown when no turn reported it", () => {
    render(<Kutu baglam={null} />);

    expect(screen.getByText("bilinmiyor")).toBeTruthy();
  });

  it("sends with Ctrl+Enter, and Enter alone starts a new line", async () => {
    const onGonder = vi.fn();
    render(<Kutu baglam={null} onGonder={onGonder} />);
    const kutu = screen.getByRole("textbox", { name: "Mesaj" });

    await userEvent.type(kutu, "merhaba{Enter}dünya");
    expect(onGonder).not.toHaveBeenCalled();
    expect((kutu as HTMLTextAreaElement).value).toBe("merhaba\ndünya");

    await userEvent.keyboard("{Control>}{Enter}{/Control}");
    expect(onGonder).toHaveBeenCalledTimes(1);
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
