import { render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Ayarlar } from "../ayarlar/Ayarlar";
import { DILLER, DilBaglami } from "../dil/dil";
import { sohbetDurumu } from "../durum/sohbet";
import { BASLIK, oturumuAc, uygulamayiAc } from "../komutlar/sahteUygulama";
import { OdemeBaglami } from "../ortak/isSiniri";
import { EN_SIKI, POLITIKA_YOK } from "../politika/ornekPolitika";
import type { Event } from "../protokol/uretilen/Event";
import type { MemoryAct } from "../protokol/uretilen/MemoryAct";
import type { MemoryEntry } from "../protokol/uretilen/MemoryEntry";
import type { MemoryListing } from "../protokol/uretilen/MemoryListing";
import type { MemoryReply } from "../protokol/uretilen/MemoryReply";
import type { MemoryRequest } from "../protokol/uretilen/MemoryRequest";
import type { PolicyReport } from "../protokol/uretilen/PolicyReport";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import { Akis } from "../sohbet/Akis";
import { OturumHafizasi } from "./HafizaSatiri";
import css from "./hafiza.css?raw";
import { ceviriler } from "./metinler";
import { DIGER_PROJE, KONUM, LISTE, ONERI, PROJE, SIMDI, TESTLER } from "./ornekHafiza";

const KAPALI: MemoryListing = {
  ...LISTE,
  settings: { ...LISTE.settings, on: false },
  entries: [],
  log: [],
};
const BIRLESEN: MemoryEntry = {
  ...KONUM,
  id: "m-9",
  text: "Konum üçlüdür ve testler pytest ile çalışır.",
  fingerprint: "iz-m-9",
  origin: { agent: "claude", name: null, model: "sonnet", source: { kind: "merge" } },
  session_title: null,
  stands_for: [KONUM.id, TESTLER.id],
};

/** The core's memory; `cevap` stands in for its answer to one kind of request. */
class SahteHafiza {
  liste: MemoryListing = LISTE;
  politika: PolicyReport = POLITIKA_YOK;
  readonly istekler: MemoryRequest[] = [];
  readonly cevap = new Map<MemoryRequest["ask"], MemoryReply>();
  hata: Error | null = null;

  istek = async (istek: Request): Promise<ResponseBody> => {
    if (istek.method === "get_policy") {
      return { type: "policy", policy: this.politika };
    }
    if (istek.method !== "memory") {
      return { type: "accepted" };
    }
    return { type: "memory", reply: await this.sor(istek.params.request) };
  };

  sor = async (istek: MemoryRequest): Promise<MemoryReply> => {
    if (this.hata) {
      throw this.hata;
    }
    this.istekler.push(istek);
    const cevap = this.cevap.get(istek.ask);
    if (cevap) {
      return cevap;
    }
    return istek.ask === "list"
      ? { reply: "listing", listing: structuredClone(this.liste) }
      : { reply: "done" };
  };

  /** What was asked beside the list itself. */
  get isler(): MemoryRequest[] {
    return this.istekler.filter(({ ask }) => ask !== "list");
  }
}

let hafiza: SahteHafiza;
const mesajaGit = vi.fn();

async function sayfayiAc(liste: MemoryListing = LISTE, odemeli = false): Promise<void> {
  hafiza.liste = liste;
  render(
    <OdemeBaglami value={odemeli}>
      <Ayarlar
        cekirdek={hafiza}
        kabuk={{ acilistaBaslat: async () => false, acilistaBaslatAyarla: async () => {} }}
        ajanRaporlari={null}
        kotalar={new Map()}
        onYenidenTara={() => {}}
        onGiris={() => {}}
        onSayfaAc={() => {}}
        tema="phoenix"
        onTema={() => {}}
        ilkSayfa="hafiza"
        onKapat={() => {}}
        onMesajaGit={mesajaGit}
        simdi={() => SIMDI}
      />
    </OdemeBaglami>,
  );
  await screen.findByRole("switch", { name: "Ajanlar hafızayı kullansın" });
}

const dugme = (ad: string | RegExp) => screen.getByRole<HTMLButtonElement>("button", { name: ad });
const anahtar = (ad: string) => screen.getByRole<HTMLButtonElement>("switch", { name: ad });
const grup = (ad: string) => within(screen.getByRole("region", { name: ad }));
const pencere = () => within(screen.getByRole("dialog"));
const bas = (oge: HTMLElement) => userEvent.click(oge);
const satirlar = () =>
  [...document.querySelectorAll(".hfz-olay")].map((satir) => satir.textContent);

beforeEach(() => {
  hafiza = new SahteHafiza();
  mesajaGit.mockClear();
});
afterEach(() => vi.restoreAllMocks());

describe("the memory's page", () => {
  it("is off in a new installation, and turning it on is said to loosen something", async () => {
    await sayfayiAc(KAPALI);

    expect(anahtar("Ajanlar hafızayı kullansın").getAttribute("aria-checked")).toBe("false");
    expect(anahtar("Otomatik birleştirme").disabled).toBe(true);
    expect(screen.queryByText("Gevşetildi")).toBeNull();
    expect(screen.getByText("Onay bekleyen öneri yok.")).toBeTruthy();
    expect(screen.getByText("Bu projede kayıt yok.")).toBeTruthy();
    expect(screen.getByText("Henüz olay yok.")).toBeTruthy();

    hafiza.liste = LISTE;
    await bas(anahtar("Ajanlar hafızayı kullansın"));

    expect(hafiza.isler).toEqual([
      { ask: "set_settings", settings: { ...LISTE.settings, on: true } },
    ]);
    expect(await screen.findByText("Gevşetildi")).toBeTruthy();
  });

  it("opens the project's other sessions by themselves, and only while the memory is on", async () => {
    await sayfayiAc(LISTE);
    await bas(anahtar("Ajanlar önceki oturumlara sorabilsin"));

    expect(hafiza.isler).toEqual([
      { ask: "set_settings", settings: { ...LISTE.settings, past_sessions: true } },
    ]);
  });

  it.each([
    ["Hafızaya yazmadan önce sana sorulsun", true, { keeps_unasked: true }],
    ["Sır taraması", true, { keeps_secrets: true }],
    ["Projeler arası arama", false, { across_projects: true }],
    ["Birleşen kayıtların asılları", true, { deletes_merged: true }],
  ])("%s is the user's to change, and says so once it is looser", async (ad, once, gevsek) => {
    const settings = { ...LISTE.settings, ...gevsek };
    const isaretli = () => anahtar(ad).closest(".srow2")?.textContent?.includes("Gevşetildi");
    await sayfayiAc(LISTE);
    expect(anahtar(ad).ariaChecked).toBe(String(once));
    expect(isaretli()).toBe(false);

    hafiza.liste = { ...LISTE, settings };
    await bas(anahtar(ad));

    expect(hafiza.isler).toEqual([{ ask: "set_settings", settings }]);
    await waitFor(() => expect(isaretli()).toBe(true));
    expect(anahtar(ad).ariaChecked).toBe(String(!once));
  });

  it("does not offer them while the memory is off", async () => {
    await sayfayiAc({ ...LISTE, settings: { ...LISTE.settings, on: false } });

    expect(screen.queryByText("Ajanlar önceki oturumlara sorabilsin")).toBeNull();
  });

  it("turns off with the memory what hangs on it, so that it does not come back unasked", async () => {
    await sayfayiAc({
      ...LISTE,
      settings: { ...LISTE.settings, merge_on: true, past_sessions: true },
    });

    await bas(anahtar("Ajanlar hafızayı kullansın"));

    expect(hafiza.isler).toEqual([
      {
        ask: "set_settings",
        settings: { ...LISTE.settings, on: false, merge_on: false, past_sessions: false },
      },
    ]);
  });

  it("answers one proposal, to the text that is on the screen", async () => {
    await sayfayiAc();
    const oneri = within(screen.getByRole("group", { name: "Planlayıcı kayıt önerdi" }));
    expect(oneri.getByText(ONERI.text)).toBeTruthy();
    expect(oneri.getByText(/Opus 5\.5/)).toBeTruthy();

    await bas(oneri.getByRole("button", { name: "Kaydet" }));
    await bas(oneri.getByRole("button", { name: "Reddet" }));

    const { id, fingerprint } = ONERI;
    expect(hafiza.isler).toEqual([
      { ask: "answer", id, fingerprint, keep: true },
      { ask: "answer", id, fingerprint, keep: false },
    ]);
  });

  it("has no button that answers for more than one", async () => {
    const ikinci = { ...ONERI, id: "m-8", fingerprint: "iz-8", text: "İkinci öneri" };
    await sayfayiAc({ ...LISTE, entries: [ONERI, ikinci] });

    expect(screen.getAllByRole("button", { name: "Kaydet" })).toHaveLength(2);
    expect(screen.queryByRole("button", { name: /hepsi|tümü/i })).toBeNull();
  });

  it("says so when the text is no longer the one that was answered, and reads again", async () => {
    await sayfayiAc();
    hafiza.cevap.set("answer", { reply: "changed" });
    hafiza.liste = { ...LISTE, entries: [{ ...ONERI, text: "Yeni metin" }] };

    await bas(dugme("Kaydet"));

    expect((await screen.findByRole("alert")).textContent).toContain("bu arada değişti");
    expect(screen.getByText("Yeni metin")).toBeTruthy();
  });

  it("tells of today's proposals with a secret, and of no more than three", async () => {
    const [, ret] = LISTE.log;
    if (ret?.act !== "not_written") {
      throw new Error("the sample has no refusal");
    }
    const dun = SIMDI.getTime() - 86_400_000;
    await sayfayiAc({
      ...LISTE,
      log: [
        ...[14, 13, 12, 11].map((seq) => ({ ...ret, seq })),
        { ...ret, seq: 10, reason: "too_long" as const },
        { ...ret, seq: 9, at_ms: dun },
      ],
    });

    const uyarilar = grup("Onay bekleyen öneri").getAllByText(/sır taramasından geçmedi/);
    expect(uyarilar.map((uyari) => uyari.textContent)).toEqual(
      Array(3).fill("Belgeci, bugün 14:54: öneri sır taramasından geçmedi; yazılmadı."),
    );
  });

  it("opens where a memory comes from and goes to the message", async () => {
    await sayfayiAc();
    const satir = dugme(KONUM.text);
    expect(satir.getAttribute("aria-expanded")).toBe("false");

    await bas(satir);

    const iz = document.getElementById(satir.getAttribute("aria-controls") ?? "");
    expect(iz?.textContent).toContain("Planlayıcı · Opus 5.5");
    expect(iz?.textContent).toContain("Sen · bugün 14:55");
    await bas(within(iz as HTMLElement).getByRole("button", { name: KONUM.session_title ?? "" }));
    expect(mesajaGit).toHaveBeenCalledWith("s-1", 7);
  });

  it("keeps a memory whose session is gone, without a way to it", async () => {
    await sayfayiAc({ ...LISTE, entries: [{ ...KONUM, session_title: null }] });

    await bas(dugme(KONUM.text));

    expect(screen.getByText("oturum artık listede yok")).toBeTruthy();
    expect(screen.queryByTitle("Mesaja git")).toBeNull();
  });

  it("asks before it deletes, and says that the text cannot come back", async () => {
    await sayfayiAc();
    await bas(dugme(`Kaydı sil: ${KONUM.text}`));
    expect(pencere().getByText(KONUM.text)).toBeTruthy();
    expect(pencere().getByText(/geri alınamaz/)).toBeTruthy();
    await bas(pencere().getByRole("button", { name: "İptal" }));
    expect(hafiza.isler).toEqual([]);

    await bas(dugme(`Kaydı sil: ${KONUM.text}`));
    await bas(pencere().getByRole("button", { name: "Kaydı sil" }));

    expect(hafiza.isler).toEqual([{ ask: "delete", id: KONUM.id }]);
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("searches the memories of the project it shows, in the user's language", async () => {
    await sayfayiAc({ ...LISTE, entries: [KONUM, { ...TESTLER, text: "İLK KURAL" }] });

    await userEvent.type(screen.getByRole("searchbox", { name: "Hafızada ara" }), "ilk k");

    expect(screen.queryByRole("button", { name: KONUM.text })).toBeNull();
    expect(dugme("İLK KURAL")).toBeTruthy();
    await userEvent.type(screen.getByRole("searchbox", { name: "Hafızada ara" }), "yok");
    expect(screen.getAllByText("Bu aramaya uyan kayıt yok.").length).toBeGreaterThan(0);
  });

  it("shows another project when it is chosen", async () => {
    await sayfayiAc();
    await bas(dugme("Kapsam: Odyssey"));
    hafiza.liste = { ...LISTE, project: DIGER_PROJE, entries: [TESTLER] };

    await bas(screen.getByRole("option", { name: /Phoenix/ }));

    await waitFor(() => expect(screen.queryByText(KONUM.text)).toBeNull());
    expect(hafiza.istekler.at(-1)).toEqual({ ask: "list", project: DIGER_PROJE });
    expect(screen.getByText(TESTLER.text)).toBeTruthy();
  });

  it("tells projects with one name apart by their path", async () => {
    const baska = "D:\\eski\\Odyssey";
    await sayfayiAc({
      ...LISTE,
      projects: [PROJE, baska].map((folder) => ({ folder, waiting: 0, kept: 0 })),
    });

    await bas(dugme(`Kapsam: ${PROJE}`));

    expect(screen.getByRole("option", { name: /D:.eski.Odyssey/ })).toBeTruthy();
  });

  it("brings a memory back from the archive as the text that is shown", async () => {
    await sayfayiAc({ ...LISTE, entries: [{ ...KONUM, state: "archived" }] });

    await bas(grup("Arşiv").getByRole("button", { name: /^Geri getir/ }));

    const { id, fingerprint } = KONUM;
    expect(hafiza.isler).toEqual([{ ask: "restore", id, fingerprint }]);
    expect(screen.getByText("Bu projede kayıt yok.")).toBeTruthy();
  });

  it("says that it has no project, or why it could not be read", async () => {
    await sayfayiAc({ ...KAPALI, projects: [], project: null });
    expect(screen.getByText(/Henüz proje yok/)).toBeTruthy();
    expect(dugme("Şimdi denetle").disabled).toBe(true);

    hafiza.hata = new Error("kayıt bozuk");
    await bas(anahtar("Ajanlar hafızayı kullansın"));

    expect((await screen.findByRole("alert")).textContent).toContain("kayıt bozuk");
  });

  it("is locked by the policy file", async () => {
    hafiza.politika = {
      ...POLITIKA_YOK,
      state: { kind: "active" },
      limits: { ...POLITIKA_YOK.limits, memory_for_agents: EN_SIKI.memory_for_agents },
    };
    await sayfayiAc(KAPALI);

    await waitFor(() => expect(anahtar("Ajanlar hafızayı kullansın").disabled).toBe(true));
    expect(anahtar("Otomatik birleştirme").disabled).toBe(true);
    expect(screen.getAllByText("Politika hafızayı ajanlara kapatır.")).toHaveLength(2);
  });
});

describe("merging", () => {
  it("warns before it is turned on, and is not turned on without a yes", async () => {
    await sayfayiAc();
    await bas(anahtar("Otomatik birleştirme"));
    expect(pencere().getByText(/token kullanır/)).toBeTruthy();
    expect(pencere().getByText("Asıl kayıtlar arşive taşınır, silinmez")).toBeTruthy();
    expect(document.activeElement?.textContent).toBe("İptal");
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(hafiza.isler).toEqual([]);

    await bas(anahtar("Otomatik birleştirme"));
    await bas(pencere().getByRole("button", { name: "Aç" }));

    expect(hafiza.isler).toEqual([
      { ask: "set_settings", settings: { ...LISTE.settings, merge_on: true } },
    ]);
  });

  it("is turned off at once", async () => {
    await sayfayiAc({ ...LISTE, settings: { ...LISTE.settings, merge_on: true } });

    await bas(anahtar("Otomatik birleştirme"));

    expect(screen.queryByRole("dialog")).toBeNull();
    expect(hafiza.isler).toEqual([{ ask: "set_settings", settings: LISTE.settings }]);
  });

  it("spends up to the limit that is chosen", async () => {
    await sayfayiAc(LISTE, true);
    await bas(dugme(/^Günlük sınır: Günde en çok .*0,50/));

    await bas(screen.getByRole("option", { name: /0,25/ }));

    expect(hafiza.isler).toEqual([
      { ask: "set_settings", settings: { ...LISTE.settings, merge_limit_cents: 25 } },
    ]);
  });

  it("names the limit without money to somebody with a membership", async () => {
    await sayfayiAc();
    const sinir = within(screen.getByRole("group", { name: "Günlük sınır" }));
    expect(sinir.getByRole("button", { name: "Orta" }).getAttribute("aria-pressed")).toBe("true");
    expect(document.body.textContent).not.toMatch(/\$|dolar|harcama/i);

    await bas(sinir.getByRole("button", { name: "Küçük" }));
    expect(hafiza.isler).toEqual([
      { ask: "set_settings", settings: { ...LISTE.settings, merge_limit_cents: 10 } },
    ]);
  });

  it("proposes a text together with those it would stand for", async () => {
    const oneri: MemoryEntry = { ...BIRLESEN, state: "waiting", kept_at_ms: null };
    await sayfayiAc({ ...LISTE, entries: [oneri, KONUM, TESTLER] });

    const kart = within(screen.getByRole("group", { name: "Birleştirme önerisi" }));

    expect(kart.getByText(BIRLESEN.text)).toBeTruthy();
    expect(kart.getAllByRole("listitem").map((oge) => oge.textContent)).toEqual([
      KONUM.text,
      TESTLER.text,
    ]);
  });

  it("can be undone from the merged memory", async () => {
    const asillar = [KONUM, TESTLER].map((kayit) => ({ ...kayit, state: "archived" as const }));
    await sayfayiAc({ ...LISTE, entries: [BIRLESEN, ...asillar] });

    await bas(dugme(BIRLESEN.text));
    await bas(dugme("Birleştirmeyi geri al"));

    expect(hafiza.isler).toEqual([{ ask: "undo_merge", id: BIRLESEN.id }]);
  });
});

describe("the check and the log", () => {
  it("shows what the check on this computer noticed", async () => {
    await sayfayiAc();
    hafiza.cevap.set("lint", {
      reply: "findings",
      findings: [
        { kind: "similar", ids: [KONUM.id, TESTLER.id] },
        { kind: "missing_file", id: TESTLER.id, path: "app/eski.py" },
      ],
    });

    await bas(dugme("Şimdi denetle"));

    const bulgular = within(await screen.findByRole("status"));
    expect(bulgular.getByText("Aynı şeyi söylüyor olabilir")).toBeTruthy();
    expect(bulgular.getByText("Projede yok: app/eski.py")).toBeTruthy();
    expect(bulgular.getAllByText(TESTLER.text)).toHaveLength(2);
    expect(hafiza.isler).toEqual([{ ask: "lint", project: PROJE }]);

    hafiza.cevap.set("lint", { reply: "findings", findings: [] });
    await bas(dugme("Şimdi denetle"));
    expect(await screen.findByText("Benzer ya da eskimiş kayıt bulunmadı.")).toBeTruthy();
  });

  it("says who did what and when, and never what a deleted memory said", async () => {
    await sayfayiAc();

    expect(satirlar()).toEqual([
      `14:55Sen kaydettin${KONUM.text}`,
      "14:54Belgeci önerdisır taramasından geçmedi, yazılmadı",
      "14:53Planlayıcı önerdionay bekliyor",
      "14:40Sen sildin",
      "12:10Denetim2 öneri üretti, hiçbir kayıt değişmedi",
      "11:02Planlayıcı okudu3 kayıt, veri olarak",
    ]);
    expect(screen.getByText("bugün · 6 olay")).toBeTruthy();
  });

  const OLAYLAR: MemoryAct[] = [
    { act: "proposed", id: "yok", by: { agent: "codex", name: null } },
    { act: "not_written", by: { agent: "codex", name: null }, reason: "secret" },
    { act: "not_written", by: { agent: "codex", name: null }, reason: "too_long" },
    { act: "not_written", by: { agent: "codex", name: null }, reason: "too_many" },
    { act: "read", by: { agent: "codex", name: null }, count: 1 },
    { act: "saved", id: "yok" },
    { act: "declined" },
    { act: "deleted" },
    { act: "restored", id: "yok" },
    { act: "merged", id: "yok", count: 2 },
    { act: "merge_undone", count: 2 },
    { act: "linted", findings: 1 },
    { act: "merge_asked", run: "r" },
    { act: "merge_answered", run: "r", proposals: 1, cost_micro_usd: 1_250_000 },
    { act: "merge_answered", run: "r", proposals: 1, cost_micro_usd: null },
    { act: "merge_failed", run: "r" },
    { act: "merge_limit" },
    { act: "backup_restored", count: 5 },
  ];

  it.each(DILLER)("has its own line for each act in %s", async (dil) => {
    hafiza.liste = {
      ...LISTE,
      entries: [],
      log: OLAYLAR.map((olay, seq) => ({ seq, at_ms: SIMDI.getTime(), ...olay })),
    };
    const { CanliHafiza } = await import("./CanliHafiza");
    render(
      <OdemeBaglami value={true}>
        {" "}
        <DilBaglami value={dil}>
          <CanliHafiza cekirdek={hafiza} simdi={() => SIMDI} />
        </DilBaglami>
      </OdemeBaglami>,
    );
    await waitFor(() => expect(satirlar()).toHaveLength(OLAYLAR.length));

    expect(new Set(satirlar()).size).toBe(OLAYLAR.length);
    expect(satirlar().join(" ")).not.toMatch(/undefined|null|NaN/);
    expect(satirlar()[13]).toMatch(/1[.,]25/);
  });
});

describe("the texts", () => {
  const duz = (deger: unknown): string[] => {
    if (typeof deger === "function") {
      return [String(deger(1, "x")), String(deger(5, "x"))];
    }
    return typeof deger === "object" && deger !== null
      ? Object.values(deger).flatMap(duz)
      : [String(deger)];
  };

  it.each(DILLER)("are all there in %s", (dil) => {
    const metinler = duz(ceviriler[dil]);
    expect(metinler.every((metin) => metin.trim() !== "")).toBe(true);
    if (dil !== "tr") {
      expect(metinler.join(" ")).not.toMatch(/[ığşİĞŞ]/);
    }
  });
});

describe("a proposal in the chat", () => {
  let seq = 0;
  const olay = (govde: Record<string, unknown>): Event => {
    seq += 1;
    return { seq, session_id: "s-1", at_ms: SIMDI.getTime(), ...govde } as Event;
  };
  const oneriOlayi = () => olay({ type: "memory_proposed", memory_id: ONERI.id });
  const arac = (tool: string, is_error: boolean) => [
    olay({ type: "tool_started", tool_use_id: tool, tool, input: {} }),
    olay({ type: "tool_finished", tool_use_id: tool, is_error, output: "" }),
  ];

  const ciz = (olaylar: Event[]) => (
    <OturumHafizasi
      oturum="s-1"
      oneriler={olaylar.flatMap((o) => (o.type === "memory_proposed" ? [o.memory_id] : []))}
      sor={hafiza.sor}
    >
      <Akis ogeler={sohbetDurumu(olaylar).ogeler} />
    </OturumHafizasi>
  );
  const kayitli = (entries: MemoryEntry[]) =>
    hafiza.cevap.set("of_session", { reply: "entries", entries });

  it("stands for its call, and a call that did not work stays in sight", () => {
    const olaylar = [
      ...arac("mcp__phoenix__propose_memory", false),
      oneriOlayi(),
      ...arac("mcp__phoenix__search_memory", false),
    ];
    const { container, rerender } = render(<Akis ogeler={sohbetDurumu(olaylar).ogeler} />);
    expect(screen.getByRole("group", { name: "Hafıza önerisi" })).toBeTruthy();
    expect([...container.querySelectorAll(".tools-hedef")].map((oge) => oge.textContent)).toEqual([
      "Hafızada ara",
    ]);

    const hatali = arac("mcp__phoenix__propose_memory", true);
    rerender(<Akis ogeler={sohbetDurumu(hatali).ogeler} />);
    expect(container.querySelectorAll(".tools-hedef")).toHaveLength(1);
  });

  it("shows the whole text and saves exactly that", async () => {
    const uzun = { ...ONERI, text: `${"uzun ".repeat(99)}son` };
    kayitli([uzun]);
    render(ciz([oneriOlayi()]));
    expect((await screen.findByText(/uzun son$/)).textContent).toBe(uzun.text);

    kayitli([{ ...uzun, state: "kept" }]);
    await bas(dugme("Kaydet"));

    const { id, fingerprint } = ONERI;
    expect(await screen.findByRole("group", { name: "Hafızaya kaydedildi" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Kaydet" })).toBeNull();
    expect(hafiza.isler).toEqual([
      { ask: "of_session", session_id: "s-1" },
      { ask: "answer", id, fingerprint, keep: true },
      { ask: "of_session", session_id: "s-1" },
    ]);
  });

  it("holds no text once it is declined or deleted", async () => {
    kayitli([ONERI]);
    render(ciz([oneriOlayi()]));
    await screen.findByText(ONERI.text);

    kayitli([]);
    await bas(dugme("Reddet"));

    expect(await screen.findByRole("group", { name: "Bu öneri hafızada yok" })).toBeTruthy();
    expect(screen.queryByText(ONERI.text)).toBeNull();
  });

  it("says when the text changed, and when the core did not answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    kayitli([ONERI]);
    render(ciz([oneriOlayi()]));
    await screen.findByText(ONERI.text);
    hafiza.cevap.set("answer", { reply: "changed" });
    await bas(dugme("Kaydet"));
    expect((await screen.findByRole("alert")).textContent).toContain("bu arada değişti");

    hafiza.hata = new Error("bağlantı yok");
    await bas(dugme("Kaydet"));

    await waitFor(() => expect(screen.getByRole("alert").textContent).toBe("Yapılamadı"));
    expect(dugme("Kaydet").disabled).toBe(false);
  });

  it("asks once for all of a session's proposals, again for a new one, and never for none", async () => {
    kayitli([ONERI]);
    const { rerender } = render(ciz([]));
    expect(hafiza.istekler).toEqual([]);

    rerender(ciz([oneriOlayi(), oneriOlayi()]));
    await screen.findAllByText(ONERI.text);
    expect(hafiza.istekler).toHaveLength(1);

    rerender(ciz([oneriOlayi(), oneriOlayi(), oneriOlayi()]));
    await waitFor(() => expect(hafiza.istekler).toHaveLength(2));
  });

  it("is read from the core in the window, and its page leads back to the chat", async () => {
    const cekirdek = await uygulamayiAc();
    await oturumuAc();
    cekirdek.yayinla("s-1", { type: "memory_proposed", memory_id: ONERI.id });

    expect(await screen.findByText(ONERI.text)).toBeTruthy();
    expect(cekirdek.istekler).toContainEqual({
      method: "memory",
      params: { request: { ask: "of_session", session_id: "s-1" } },
    });

    await bas(dugme("Ayarlar"));
    await bas(
      within(screen.getByRole("complementary", { name: "Ayarlar" })).getByRole("button", {
        name: "Hafıza",
      }),
    );
    const [baglanti] = await screen.findAllByTitle("Mesaja git");
    await bas(baglanti as HTMLElement);

    expect(screen.queryByRole("complementary", { name: "Ayarlar" })).toBeNull();
    expect(screen.getAllByText(BASLIK).length).toBeGreaterThan(0);
  });
});

describe("the style", () => {
  it("never cuts short or widens for what an agent wrote", () => {
    const kural = /\.hfz-metin,[^{]*\{([^}]*)\}/.exec(css)?.[1] ?? "";
    expect(kural).toContain("overflow-wrap: anywhere");
    expect(css).not.toMatch(/ellipsis|nowrap|line-clamp/);
  });
});
