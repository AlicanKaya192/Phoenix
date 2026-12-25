import { render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, expect, it } from "vitest";
import { sohbetDurumu } from "../durum/sohbet";
import { durul, oturumuAc, SahteCekirdek, uygulamayiAc } from "../komutlar/sahteUygulama";
import type { EventKind } from "../protokol/uretilen/EventKind";
import { Akis } from "../sohbet/Akis";

beforeEach(() => localStorage.clear());

const TABLO = "| Alet | Öncelik |\n| --- | --- |\n| Kumpas | Sonraki |";
const yazildi = (version: number, text: string, by: "agent" | "user" = "agent"): EventKind => ({
  type: "document_written",
  document_id: "b1",
  version,
  title: "Aletler",
  text,
  choices: [{ column: "Öncelik", options: ["İlk", "Sonraki"] }],
  by,
});

const YOLLANANLAR = ["edit_document", "send_message"];
const yollananlar = (cekirdek: SahteCekirdek) =>
  cekirdek.istekler.filter(({ method }) => YOLLANANLAR.includes(method));
const satirlar = () => screen.queryAllByRole("button", { name: /^Aletler/ });
const panel = () => screen.queryByRole("complementary", { name: "Aletler" });

async function ac(): Promise<SahteCekirdek> {
  const cekirdek = new SahteCekirdek();
  await uygulamayiAc("tr", undefined, cekirdek);
  await oturumuAc();
  await durul();
  cekirdek.yayinla("s-1", { type: "user_message", text: "Aletleri yaz" }, yazildi(1, TABLO));
  return cekirdek;
}

it("has one row for a piece of work, and another where the agent changes it later", () => {
  const olaylar = (...turler: EventKind[]) =>
    turler.map((olay, sira) => ({ seq: sira + 1, session_id: "s", at_ms: sira, ...olay }));
  const ogeler = sohbetDurumu(
    olaylar(
      { type: "user_message", text: "yaz" },
      yazildi(1, "a"),
      yazildi(2, "b"),
      yazildi(3, "c", "user"),
      { type: "user_message", text: "kısalt" },
      yazildi(4, "d"),
    ),
  ).ogeler;
  render(<Akis ogeler={ogeler} />);
  expect(screen.getAllByText("Aletler")).toHaveLength(2);
  expect(screen.getByText("Belge")).toBeTruthy();
  expect(screen.getByText("Belge değişti")).toBeTruthy();
});

it("opens beside the chat; a choice is kept without a message to the agent", async () => {
  const cekirdek = await ac();
  expect(panel()).toBeNull();
  await userEvent.click(satirlar()[0] as HTMLElement);

  const belge = within(panel() as HTMLElement);
  await userEvent.click(belge.getByRole("button", { name: "Öncelik: Sonraki" }));
  await userEvent.click(belge.getByRole("menuitemradio", { name: "İlk" }));
  await durul();
  const yeni = TABLO.replace("Sonraki", "İlk");
  expect(yollananlar(cekirdek)).toEqual([
    {
      method: "edit_document",
      params: { session_id: "s-1", document_id: "b1", version: 1, text: yeni },
    },
  ]);

  cekirdek.yayinla("s-1", yazildi(2, yeni, "user"));
  expect(belge.getByRole("button", { name: "Öncelik: İlk" })).toBeTruthy();
  await userEvent.click(belge.getByRole("button", { name: "Belgeyi kapat" }));
  expect(panel()).toBeNull();
});

it("a comment tells the agent which document it is about", async () => {
  const cekirdek = await ac();
  await userEvent.click(satirlar()[0] as HTMLElement);
  const belge = within(panel() as HTMLElement);
  await userEvent.click(belge.getByText("Kumpas"));
  await userEvent.type(belge.getByRole("textbox", { name: "Yorumun" }), "Cetvel olsun{Enter}");
  await durul();

  const [gonderilen] = yollananlar(cekirdek);
  expect(gonderilen).toMatchObject({
    method: "send_message",
    params: { session_id: "s-1", delivery: "interject" },
  });
  expect(JSON.stringify(gonderilen)).toMatch(
    /document b1, version 1.*> Kumpas \| Sonraki.*Cetvel olsun/,
  );
});
