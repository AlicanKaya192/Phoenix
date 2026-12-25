import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, expect, it, vi } from "vitest";
import type { DocumentChoices } from "../protokol/uretilen/DocumentChoices";
import { BelgePaneli } from "./BelgePaneli";

const METIN = `# Oyun

Kısa anlatım.

| No | Alet | Öncelik |
| --- | --- | --- |
| 1 | Işık masası | İlk |
| 2 | Kumpas | Sonraki |
`;
const SECENEKLER: DocumentChoices[] = [{ column: "Öncelik", options: ["İlk", "Sonraki", "Belki"] }];

const kaydet = vi.fn<(metin: string) => Promise<void>>(async () => {});
const yolla = vi.fn<(mesaj: string) => Promise<void>>(async () => {});

function Panel({ metin = METIN, duzenlenir = true }: { metin?: string; duzenlenir?: boolean }) {
  return (
    <BelgePaneli
      ad="belge"
      baslik="Oyun"
      kapatma="Kapat"
      onKapat={() => {}}
      metin={metin}
      yorum={{ ajan: "claude", onGonder: yolla }}
      duzenleme={duzenlenir ? { secenekler: SECENEKLER, onKaydet: kaydet } : undefined}
    />
  );
}

afterEach(() => {
  kaydet.mockReset().mockResolvedValue();
  yolla.mockClear();
  window.getSelection()?.removeAllRanges();
});

const hucre = (yazi: string) => screen.getByRole("button", { name: yazi });
const cubuk = () => within(screen.getByRole("toolbar", { name: "Biçim" }));

function isaretle(yazi: string, bas: number, son: number): void {
  const oge = screen.getByText(yazi);
  window.getSelection()?.setBaseAndExtent(oge.firstChild as Text, bas, oge.firstChild as Text, son);
  // `userEvent` would let go of the marked words with its own press.
  act(() => oge.click());
}

it("a cell of a column with choices opens them, and the one picked is written there", async () => {
  const { rerender } = render(<Panel />);

  await userEvent.click(hucre("Öncelik: Sonraki"));
  const menu = within(screen.getByRole("menu", { name: "Öncelik" }));
  expect(menu.getAllByRole("menuitemradio").map((oge) => oge.textContent)).toEqual([
    "İlk",
    "Sonraki",
    "Belki",
  ]);
  expect(menu.getByRole("menuitemradio", { checked: true }).textContent).toBe("Sonraki");
  await userEvent.click(menu.getByRole("menuitemradio", { name: "Belki" }));

  const yeni = METIN.replace("| Sonraki |", "| Belki |");
  expect(kaydet).toHaveBeenCalledExactlyOnceWith(yeni);
  expect(yolla).not.toHaveBeenCalled();
  // It stands there at once, before the core has said so.
  expect(hucre("Öncelik: Belki")).toBeTruthy();
  expect(screen.queryByRole("menu")).toBeNull();
  expect(document.activeElement).toBe(hucre("Öncelik: Belki"));

  rerender(<Panel metin={yeni} />);
  expect(hucre("Öncelik: Belki")).toBeTruthy();
});

it("picking what stands there already changes nothing", async () => {
  render(<Panel />);
  await userEvent.click(hucre("Öncelik: İlk"));
  await userEvent.keyboard("{Enter}");
  expect(screen.queryByRole("menu")).toBeNull();
  expect(kaydet).not.toHaveBeenCalled();
});

it("the arrows go through the choices and Escape leaves the cell as it was", async () => {
  render(<Panel />);
  await userEvent.click(hucre("Öncelik: İlk"));
  await userEvent.keyboard("{ArrowDown}{ArrowDown}");
  expect(document.activeElement?.textContent).toBe("Belki");
  await userEvent.keyboard("{Escape}");
  expect(screen.queryByRole("menu")).toBeNull();
  expect(kaydet).not.toHaveBeenCalled();
});

it("says so when the change was not kept, and shows what the document says", async () => {
  vi.spyOn(console, "error").mockImplementation(() => {});
  kaydet.mockRejectedValueOnce(new Error("changed"));
  render(<Panel />);
  await userEvent.click(hucre("Öncelik: İlk"));
  await userEvent.click(screen.getByRole("menuitemradio", { name: "Belki" }));

  expect((await screen.findByRole("alert")).textContent).toContain("kaydedilmedi");
  expect(hucre("Öncelik: İlk")).toBeTruthy();
});

it("marked words get bold from the bar over the comment", async () => {
  render(<Panel />);
  isaretle("Kısa anlatım.", 5, 12);
  await userEvent.click(await cubuk().findByRole("button", { name: "Kalın" }));

  expect(kaydet).toHaveBeenCalledExactlyOnceWith(METIN.replace("anlatım", "**anlatım**"));
  expect(screen.getByText("anlatım").tagName).toBe("STRONG");
  await waitFor(() => expect(screen.queryByRole("toolbar")).toBeNull());
});

it("a paragraph becomes a heading; a row of a table has no such form", async () => {
  render(<Panel />);
  await userEvent.click(screen.getByText("Işık masası"));
  for (const ad of ["Kalın", "Başlık", "Liste"]) {
    expect(cubuk().getByRole("button", { name: ad }).hasAttribute("disabled")).toBe(true);
  }

  await userEvent.click(screen.getByText("Kısa anlatım."));
  await userEvent.click(cubuk().getByRole("button", { name: "Başlık" }));
  expect(kaydet).toHaveBeenCalledExactlyOnceWith(METIN.replace("Kısa", "## Kısa"));
});

it("marked words lead somewhere once an address is typed", async () => {
  render(<Panel />);
  isaretle("Kısa anlatım.", 0, 4);
  await userEvent.click(await cubuk().findByRole("button", { name: "Bağlantı" }));
  const alan = screen.getByRole("textbox", { name: "Bağlantının adresi" });
  await userEvent.type(alan, "adres{Enter}");
  expect(kaydet).not.toHaveBeenCalled();
  expect(alan.getAttribute("aria-invalid")).toBe("true");
  await userEvent.clear(alan);
  await userEvent.type(alan, "https://a.test{Enter}");
  expect(kaydet).toHaveBeenCalledExactlyOnceWith(METIN.replace("Kısa", "[Kısa](https://a.test)"));
});

it("a comment still goes to the agent", async () => {
  render(<Panel />);
  await userEvent.click(screen.getByText("Kısa anlatım."));
  await userEvent.type(screen.getByRole("textbox", { name: "Yorumun" }), "Uzat{Enter}");
  expect(yolla.mock.calls[0]?.[0]).toContain("> Kısa anlatım.\n\nUzat");
  expect(kaydet).not.toHaveBeenCalled();
});

it("a document that is not the user's to change has neither choices nor a bar", async () => {
  render(<Panel duzenlenir={false} />);
  expect(screen.queryByRole("button", { name: /Öncelik/ })).toBeNull();
  await userEvent.click(screen.getByText("Kısa anlatım."));
  expect(screen.queryByRole("toolbar")).toBeNull();
});
