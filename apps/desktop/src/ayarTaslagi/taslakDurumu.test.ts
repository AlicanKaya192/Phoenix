import { describe, expect, it } from "vitest";
import { type Oge, sohbetDurumu } from "../durum/sohbet";
import type { DraftOutcome } from "../protokol/uretilen/DraftOutcome";
import type { DraftRow } from "../protokol/uretilen/DraftRow";
import type { Event } from "../protokol/uretilen/Event";
import { type AyarTaslagi, kilitliSayfalar, taslakHali } from "./taslakDurumu";

let seq = 0;
const olay = (govde: Record<string, unknown>): Event =>
  ({ seq: ++seq, session_id: "s-1", at_ms: seq, ...govde }) as Event;

const mesaj = (text = "Yazıyı büyüt") => olay({ type: "user_message", text });
const turBitti = () => olay({ type: "turn_finished", is_error: false, context: null });
const buyut = (value: number): DraftRow => ({
  kind: "change",
  to: { setting: "text_size", value },
});
const taslak = (draft_id: string, ...rows: DraftRow[]) =>
  olay({ type: "settings_drafted", draft_id, fingerprint: `iz-${draft_id}`, rows });
const sonuc = (draft_id: string, outcome: DraftOutcome) =>
  olay({ type: "settings_draft_settled", draft_id, outcome });

const taslaklar = (ogeler: Oge[]): AyarTaslagi[] =>
  ogeler
    .flatMap((oge) => (oge.tur === "ajan" ? oge.parcalar : []))
    .filter((parca) => parca.tur === "ayarTaslagi");
const haller = (...olaylar: Event[]) =>
  taslaklar(sohbetDurumu(olaylar).ogeler).map((kart) => [kart.taslakKimligi, taslakHali(kart)]);

describe("a draft in the chat", () => {
  it("is open and brings what was shown with its fingerprint", () => {
    const { ogeler } = sohbetDurumu([mesaj(), taslak("t1", buyut(110))]);

    expect(taslaklar(ogeler)).toEqual([
      {
        tur: "ayarTaslagi",
        taslakKimligi: "t1",
        parmakIzi: "iz-t1",
        satirlar: [buyut(110)],
        sonuc: null,
        eskidi: false,
        yerineGecti: false,
      },
    ]);
  });

  it("stands for the call that showed it; a call that failed is told", () => {
    const cagri = (tool_use_id: string, is_error: boolean) => [
      olay({
        type: "tool_started",
        tool_use_id,
        tool: "mcp__phoenix__propose_settings",
        input: {},
      }),
      ...(is_error ? [] : [taslak("t1", buyut(110))]),
      olay({ type: "tool_finished", tool_use_id, is_error, output: "" }),
    ];
    const turler = (olaylar: Event[]) =>
      sohbetDurumu([mesaj(), ...olaylar]).ogeler.flatMap((oge) =>
        oge.tur === "ajan" ? oge.parcalar.map((parca) => parca.tur) : [],
      );

    expect(turler(cagri("c1", false))).toEqual(["ayarTaslagi"]);
    expect(turler(cagri("c2", true))).toEqual(["araclar"]);
  });

  it("gives its place to the next one of the same turn, which says so", () => {
    const { ogeler } = sohbetDurumu([mesaj(), taslak("t1", buyut(110)), taslak("t2", buyut(120))]);

    const [kart, ...baska] = taslaklar(ogeler);
    expect(baska).toEqual([]);
    expect(kart).toMatchObject({
      taslakKimligi: "t2",
      parmakIzi: "iz-t2",
      satirlar: [buyut(120)],
      yerineGecti: true,
    });
  });

  it("is over once a later turn brings another", () => {
    const olaylar = [mesaj(), taslak("t1", buyut(110)), turBitti(), mesaj("Daha büyük")];

    expect(haller(...olaylar, taslak("t2", buyut(120)))).toEqual([
      ["t1", "eskidi"],
      ["t2", "acik"],
    ]);
  });

  it("stays in the chat as it was settled", () => {
    const once = { setting: "text_size", value: 100 } as const;
    const olaylar = [mesaj(), taslak("t1", buyut(110))];

    expect(haller(...olaylar, sonuc("t1", { kind: "dismissed" }))).toEqual([["t1", "dismissed"]]);
    olaylar.push(sonuc("t1", { kind: "saved", before: [once] }));
    expect(haller(...olaylar)).toEqual([["t1", "saved"]]);
    expect(haller(...olaylar, sonuc("t1", { kind: "undone" }))).toEqual([["t1", "undone"]]);
  });

  it("does not take the place of one that was settled, and ends what can be done with it", () => {
    const olaylar = [mesaj(), taslak("t1", buyut(110)), sonuc("t1", { kind: "saved", before: [] })];

    const kartlar = taslaklar(sohbetDurumu([...olaylar, taslak("t2", buyut(120))]).ogeler);
    expect(kartlar.map((kart) => [taslakHali(kart), kart.eskidi, kart.yerineGecti])).toEqual([
      ["saved", true, false],
      ["acik", false, false],
    ]);
  });

  it("is settled by no word about another draft", () => {
    const olaylar = [mesaj(), taslak("t2", buyut(120)), sonuc("t1", { kind: "dismissed" })];

    expect(haller(...olaylar)).toEqual([["t2", "acik"]]);
  });
});

describe("the pages of the locked rows", () => {
  const kilitli = (
    area: "hooks" | "routines" | "mcp_servers" | "permission_cards" | null,
  ): DraftRow => ({
    kind: "locked",
    area,
    name: "x",
    value: "",
  });

  it("are named once each, and the settings themselves where none is known", () => {
    const izin = kilitli("permission_cards");
    expect(kilitliSayfalar([izin, buyut(110), izin, kilitli("mcp_servers")])).toEqual([
      "guvenlik",
      "mcp",
    ]);
    expect(kilitliSayfalar([kilitli("hooks")])).toEqual(["tetikleyiciler"]);
    expect(kilitliSayfalar([kilitli("routines"), kilitli(null)])).toEqual(["genel"]);
    expect(kilitliSayfalar([buyut(110)])).toEqual([]);
  });
});
