import { expect, it } from "vitest";
import type { Event } from "../protokol/uretilen/Event";
import { sohbetDurumu } from "./sohbet";
import { devredilensiz } from "./yanSozler";

it("leaves out of a chat beside some work what was handed over, and nothing else", () => {
  const sozler: [soru: string, cevap: string][] = [
    ["Kırmızı olsun", "[[work]]"],
    ["En kalabalık şehir?", "İstanbul."],
    ["Oyun yap", " [[project]]"],
    ["Notu bul", "[[Alışveriş]] notunda yazıyor."],
    ["Çay koyar mısın", "[[nothing]]"],
  ];
  const olaylar = sozler
    .flatMap(([soru, cevap]) => [
      { type: "user_message", text: soru },
      { type: "assistant_text", text: cevap },
      { type: "turn_finished", is_error: false, context: null },
    ])
    .map((govde, seq) => ({ seq: seq + 1, session_id: "yan", at_ms: seq, ...govde }) as Event);

  const { ogeler } = sohbetDurumu(olaylar);
  const sorular = devredilensiz(ogeler).flatMap((oge) =>
    oge.tur === "kullanici" ? [oge.metin] : [],
  );
  expect(sorular).toEqual(["En kalabalık şehir?", "Notu bul"]);
  expect(JSON.stringify(devredilensiz(ogeler))).not.toMatch(/\[\[(work|project|nothing)/);
  expect(devredilensiz(ogeler).filter(({ tur }) => tur === "ajan")).toHaveLength(2);
});
