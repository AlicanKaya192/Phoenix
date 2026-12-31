import { cleanup, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, describe, expect, it, vi } from "vitest";
import { sohbetDurumu } from "../durum/sohbet";
import { YENI_AJAN_YETKISI } from "../ekip/yetkiler";
import type { Istemci } from "../protokol/istemci";
import type { Event } from "../protokol/uretilen/Event";
import type { FoundSkill } from "../protokol/uretilen/FoundSkill";
import { AjanOnerisiKarti } from "./AjanOnerisiKarti";
import { BeceriKaynagiKarti } from "./BeceriKaynagiKarti";
import {
  type AjanOnerisi,
  type BeceriKaynagi,
  KurulumBaglami,
  type KurulumIslevleri,
} from "./kurulumDurumu";
import { kurulumIslevleri } from "./kurulumIslevleri";
import { ceviriler } from "./metinler";

afterEach(cleanup);

const ADRES = "https://github.com/bir/beceriler";
const AJAN: AjanOnerisi = {
  tur: "ajanOnerisi",
  oneriKimligi: "o-1",
  parmakIzi: "iz",
  ad: "Testçi",
  rol: "Testleri koşar.",
  secim: { permissions: YENI_AJAN_YETKISI, runs_on: undefined },
  sonuc: null,
};
const KAYNAK: BeceriKaynagi = {
  tur: "beceriKaynagi",
  oneriKimligi: "k-1",
  adresIzi: "adres-izi",
  adres: ADRES,
  onceSor: true,
  bulunan: null,
  sonuc: null,
};

const beceri = (id: string, ek: Partial<FoundSkill> = {}): FoundSkill => ({
  id,
  name: `beceri-${id}`,
  description: `Ne işe yarar ${id}`,
  repository: "bir/beceriler",
  stars: 1,
  license: "MIT",
  page: ADRES,
  files: 2,
  scripts: 0,
  hidden_text: false,
  taken: false,
  text: `Metin ${id}`,
  ...ek,
});
const bulunan = (skills: FoundSkill[], left_out = 0): BeceriKaynagi["bulunan"] => ({
  parmakIzi: "liste-izi",
  bulgu: { outcome: "found", skills, left_out },
});

function sahteIslevler() {
  return {
    cekirdek: {
      istek: vi.fn(async () => ({ type: "models", models: [] })) as unknown as Istemci["istek"],
    },
    ajaniYanitla: vi.fn<KurulumIslevleri["ajaniYanitla"]>().mockResolvedValue(null),
    adreseBak: vi.fn<KurulumIslevleri["adreseBak"]>().mockResolvedValue(),
    becerileriEkle: vi.fn<KurulumIslevleri["becerileriEkle"]>().mockResolvedValue([]),
  };
}

function ajanKarti(ek: Partial<AjanOnerisi> = {}, izinli = true) {
  const islevler = sahteIslevler();
  render(
    <KurulumBaglami value={izinli ? islevler : null}>
      <AjanOnerisiKarti oneri={{ ...AJAN, ...ek }} />
    </KurulumBaglami>,
  );
  return islevler;
}

function kaynakKarti(ek: Partial<BeceriKaynagi> = {}, izinli = true) {
  const islevler = sahteIslevler();
  render(
    <KurulumBaglami value={izinli ? islevler : null}>
      <BeceriKaynagiKarti kaynak={{ ...KAYNAK, ...ek }} />
    </KurulumBaglami>,
  );
  return islevler;
}

const dugme = (name: string) => screen.queryByRole<HTMLButtonElement>("button", { name });
const kutu = (name: string) => screen.getByRole<HTMLInputElement>("checkbox", { name });
const tikla = (name: string) => userEvent.click(screen.getByRole("button", { name }));

describe("the card of an agent", () => {
  it("shows the whole agent and adds it on a yes, and it only reads", async () => {
    const { ajaniYanitla } = ajanKarti();
    expect(screen.getByRole("group", { name: "Ajan önerisi: Testçi" })).toBeTruthy();
    expect(screen.getByText("Testleri koşar.")).toBeTruthy();
    const acik = screen.getAllByRole("switch").filter(({ ariaChecked }) => ariaChecked === "true");
    expect(acik.map((biri) => biri.getAttribute("aria-label"))).toEqual(["Dosya okuma"]);
    expect(screen.getByText(/^Seçmezsen en son/)).toBeTruthy();

    await tikla("Ekle");
    expect(ajaniYanitla).toHaveBeenCalledExactlyOnceWith(AJAN, AJAN.secim);
  });

  it("starts with the model and permissions that are suggested, and adds what the user leaves", async () => {
    const runs_on = { agent: "claude", model: "sonnet" } as const;
    const permissions = { ...YENI_AJAN_YETKISI, run_commands: true };
    const { ajaniYanitla } = ajanKarti({ secim: { permissions, runs_on } });
    expect(screen.queryByText(/^Seçmezsen en son/)).toBeNull();
    expect(await screen.findByText("sonnet")).toBeTruthy();
    const anahtar = (name: string) => screen.getByRole("switch", { name });
    expect(anahtar("Kabuk komutu").ariaChecked).toBe("true");

    await userEvent.click(anahtar("Kabuk komutu"));
    await userEvent.click(anahtar("Dosya yazma"));
    await tikla("Ekle");
    const yazar = { ...YENI_AJAN_YETKISI, write_files: true };
    expect(ajaniYanitla.mock.lastCall?.[1]).toEqual({ permissions: yazar, runs_on });

    await tikla("Seçimi kaldır");
    await tikla("Ekle");
    expect(ajaniYanitla.mock.lastCall?.[1]).toEqual({ permissions: yazar });
  });

  it("can be put aside", async () => {
    const { ajaniYanitla } = ajanKarti();
    await tikla("Ekleme");
    expect(ajaniYanitla).toHaveBeenCalledExactlyOnceWith(AJAN, null);
  });

  it("adds an agent with a long role at once, and shows all of it to who wants to read", async () => {
    const rol = "Uzun bir tanıtım. ".repeat(40).trim();
    const { ajaniYanitla } = ajanKarti({ rol });
    expect(screen.getByText(/^Uzun bir tanıtım\..*…$/)).toBeTruthy();
    await tikla("Ekle");
    expect(ajaniYanitla).toHaveBeenCalledOnce();

    await tikla("Tanıtımın tamamını gör");
    expect(document.querySelector("pre")?.textContent).toBe(rol);
  });

  it("says why it was not added and stays open", async () => {
    const { ajaniYanitla } = ajanKarti();
    ajaniYanitla.mockResolvedValue("taken");
    await tikla("Ekle");
    expect((await screen.findByRole("alert")).textContent).toContain("zaten var");

    ajaniYanitla.mockRejectedValue(new Error("no such suggestion is open"));
    await tikla("Ekle");
    expect((await screen.findByRole("alert")).textContent).toContain("no such suggestion");
    expect(dugme("Ekleme")).toBeTruthy();
  });

  it("draws the agent's words as text", () => {
    ajanKarti({ rol: "<img src=x onerror=alert(1)> **kalın**" });
    expect(document.querySelector("fieldset img, fieldset p b")).toBeNull();
  });

  it("offers nothing once it is settled, or where nobody can answer", () => {
    ajanKarti({ sonuc: "added" });
    expect(screen.getByText("eklendi")).toBeTruthy();
    expect(dugme("Ekle") ?? dugme("Ekleme")).toBeNull();
    cleanup();
    ajanKarti({}, false);
    expect(dugme("Ekle") ?? dugme("Ekleme")).toBeNull();
  });
});

describe("the card of an address", () => {
  it("asks before anybody goes to an address the user did not write", async () => {
    const { adreseBak } = kaynakKarti();
    expect(screen.getByText(ADRES)).toBeTruthy();
    expect(screen.getByRole("status").textContent).toContain("Sen Bak demeden");
    expect(adreseBak).not.toHaveBeenCalled();

    await tikla("Bak");
    expect(adreseBak).toHaveBeenCalledExactlyOnceWith(KAYNAK);
  });

  it("can be closed without a look", async () => {
    const { adreseBak, becerileriEkle } = kaynakKarti();
    await tikla("Bakma");
    expect(becerileriEkle).toHaveBeenCalledExactlyOnceWith(KAYNAK, []);
    expect(adreseBak).not.toHaveBeenCalled();
  });

  it("says that Phoenix is looking at an address the user wrote", () => {
    kaynakKarti({ onceSor: false });
    expect(screen.getByRole("status").textContent).toContain("bakıyor");
    expect(dugme("Bak")).toBeNull();
  });

  it("lists the skills with none picked and adds only those the user picks", async () => {
    const kaynak = { bulunan: bulunan([beceri("a"), beceri("b", { scripts: 1 })]) };
    const { becerileriEkle } = kaynakKarti(kaynak);
    expect([kutu("beceri-a").checked, kutu("beceri-b").checked]).toEqual([false, false]);
    expect(dugme("Seçilenleri ekle")?.disabled).toBe(true);
    expect(screen.getByText(/1 program dosyası var/)).toBeTruthy();

    await tikla("Metnini gör: beceri-b");
    expect(document.querySelector("pre")?.textContent).toBe("Metin b");
    await userEvent.click(kutu("beceri-a"));
    await userEvent.click(kutu("beceri-b"));
    await userEvent.click(kutu("beceri-a"));
    await tikla("Seçilenleri ekle");
    expect(becerileriEkle).toHaveBeenCalledExactlyOnceWith({ ...KAYNAK, ...kaynak }, ["b"]);
  });

  it("lets the user pick all but what is there already, and says what is not shown whole", () => {
    kaynakKarti({
      bulunan: bulunan([beceri("a", { taken: true }), beceri("b", { hidden_text: true })]),
    });
    expect([kutu("beceri-a").disabled, kutu("beceri-b").disabled]).toEqual([true, false]);
    expect(screen.getByText("zaten var")).toBeTruthy();
    expect(screen.getByText(/olduğu gibi görünmüyor/)).toBeTruthy();
  });

  it("tells an address without skills from one that is out of reach", async () => {
    kaynakKarti({ bulunan: bulunan([]) });
    expect(screen.getByRole("status").textContent).toBe("Bu adreste beceri yok.");
    expect(dugme("Seçilenleri ekle")).toBeNull();
    cleanup();

    const { adreseBak } = kaynakKarti({
      bulunan: { parmakIzi: "x", bulgu: { outcome: "unreachable" } },
    });
    expect(screen.getByRole("status").textContent).toContain("ulaşılamadı");
    await tikla("Yeniden bak");
    expect(adreseBak).toHaveBeenCalledOnce();
  });

  it("says how many skills are left out", () => {
    kaynakKarti({ bulunan: bulunan([beceri("a")], 7) });
    expect(screen.getByText(/7 beceri daha var/)).toBeTruthy();
  });

  it("says which skills were not added and why", async () => {
    const { becerileriEkle } = kaynakKarti({ bulunan: bulunan([beceri("a")]) });
    becerileriEkle.mockResolvedValue([{ name: "beceri-a", problem: "gone" }]);
    await userEvent.click(kutu("beceri-a"));
    await tikla("Seçilenleri ekle");
    const uyari = (await screen.findByRole("alert")).textContent;
    expect(uyari).toContain("beceri-a: Artık yerinde değil");
  });

  it("shows what became of it and offers nothing more", () => {
    kaynakKarti({
      bulunan: bulunan([beceri("a")]),
      sonuc: { eklenen: ["beceri-a"], eklenmeyen: [{ name: "beceri-b", problem: "taken" }] },
    });
    expect(screen.getByText(/Eklenen: beceri-a/)).toBeTruthy();
    expect(screen.getByText(/beceri-b: Bu adda/)).toBeTruthy();
    expect(screen.queryAllByRole("button")).toEqual([]);
    expect(screen.queryAllByRole("checkbox")).toEqual([]);
  });

  it("lets nobody pick or look where nobody can answer", () => {
    kaynakKarti({ bulunan: bulunan([beceri("a")]) }, false);
    expect(kutu("beceri-a").disabled).toBe(true);
    expect(dugme("Yeniden bak") ?? dugme("Ekleme") ?? dugme("Seçilenleri ekle")).toBeNull();
  });
});

describe("the events of the session", () => {
  const olay = (seq: number, govde: object) =>
    ({ seq, session_id: "s-1", at_ms: seq, ...govde }) as Event;
  const parcalar = (...olaylar: Event[]) =>
    sohbetDurumu(olaylar).ogeler.flatMap((oge) => (oge.tur === "ajan" ? oge.parcalar : []));

  it("make the card of an agent and settle it", () => {
    const onerildi = olay(1, {
      type: "agent_suggested",
      suggestion_id: "o-1",
      fingerprint: "iz",
      name: "Testçi",
      role: "Testleri koşar.",
      permissions: YENI_AJAN_YETKISI,
    });
    const bitti = olay(2, {
      type: "agent_suggestion_settled",
      suggestion_id: "o-1",
      outcome: "dismissed",
    });
    expect(parcalar(onerildi)).toEqual([AJAN]);
    expect(parcalar(onerildi, bitti)).toEqual([{ ...AJAN, sonuc: "dismissed" }]);
  });

  it("make the card of an address, put each look on it and settle it", () => {
    const onerildi = olay(1, {
      type: "skill_source_suggested",
      suggestion_id: "k-1",
      fingerprint: "adres-izi",
      address: ADRES,
      asks_first: true,
    });
    const bakildi = (seq: number, fingerprint: string, finds: object) =>
      olay(seq, { type: "skill_source_read", suggestion_id: "k-1", fingerprint, finds });
    const bulgu = { outcome: "found", skills: [beceri("a")], left_out: 0 };
    const olaylar = [
      onerildi,
      bakildi(2, "ilk", { outcome: "unreachable" }),
      bakildi(3, "liste-izi", bulgu),
    ];
    const listeli = { ...KAYNAK, bulunan: bulunan([beceri("a")]) };
    expect(parcalar(onerildi)).toEqual([KAYNAK]);
    expect(parcalar(...olaylar)).toEqual([listeli]);

    const bitti = olay(4, {
      type: "skill_source_settled",
      suggestion_id: "k-1",
      added: ["beceri-a"],
      refused: [],
    });
    const sonuc = { eklenen: ["beceri-a"], eklenmeyen: [] };
    expect(parcalar(...olaylar, bitti)).toEqual([{ ...listeli, sonuc }]);
  });
});

describe("what the cards ask of the core", () => {
  const cekirdek = { istek: vi.fn() };
  const islevler = kurulumIslevleri(cekirdek, "s-1");
  const params = { session_id: "s-1", suggestion_id: "k-1" };

  it("looks with the fingerprint of the address and adds with that of the list", async () => {
    cekirdek.istek.mockResolvedValue({ type: "skill_source_answered", refused: [] });
    const listeli = { ...KAYNAK, bulunan: bulunan([beceri("a")]) };
    await islevler.adreseBak(listeli);
    await islevler.becerileriEkle(listeli, ["a"]);
    await islevler.becerileriEkle(KAYNAK, []);
    expect(cekirdek.istek.mock.calls.map(([istek]) => istek)).toEqual([
      { method: "look_at_skill_source", params: { ...params, fingerprint: "adres-izi" } },
      {
        method: "answer_skill_source",
        params: { ...params, fingerprint: "liste-izi", ids: ["a"] },
      },
      { method: "answer_skill_source", params: { ...params, fingerprint: "adres-izi", ids: [] } },
    ]);
  });

  it("tells an agent that was added from one whose name is taken", async () => {
    cekirdek.istek.mockResolvedValue({ type: "agent_suggestion_answered", adding: "taken" });
    expect(await islevler.ajaniYanitla(AJAN, AJAN.secim)).toBe("taken");
    const kart = { session_id: "s-1", suggestion_id: "o-1", fingerprint: "iz" };
    expect(cekirdek.istek.mock.lastCall?.[0].params).toEqual({
      ...kart,
      add: true,
      choice: AJAN.secim,
    });
    cekirdek.istek.mockResolvedValue({ type: "accepted" });
    expect(await islevler.ajaniYanitla(AJAN, null)).toBeNull();
    expect(cekirdek.istek.mock.lastCall?.[0].params).toEqual({ ...kart, add: false });
  });
});

it.each(Object.entries(ceviriler))("%s names the agent and the skills that were added", (_, m) => {
  expect(m.ajan.baslik("Testçi")).toContain("Testçi");
  expect(m.kaynak.eklenenler("pdf")).toContain("pdf");
  expect(m.kaynak.disarida(7)).toContain("7");
});
