import { screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import kurallar from "../../../../crates/phoenix-protocol/src/look.rs?raw";
import { CamSaglayici } from "../cam/CamSaglayici";
import { camAyariniKaydet, kayitliCamAyari } from "../cam/camAyari";
import { GorunumSaglayici } from "../gorunum/GorunumSaglayici";
import {
  EN_AZ_YAZI,
  EN_COK_YAZI,
  gorunumuKaydet,
  kayitliGorunum,
  YAZI_ADIMI,
} from "../gorunum/gorunumAyari";
import { durul, oturumuAc, type SahteCekirdek, uygulamayiAc } from "../komutlar/sahteUygulama";
import { IstekHatasi } from "../protokol/istemci";
import type { DraftRow } from "../protokol/uretilen/DraftRow";
import type { LookChoice } from "../protokol/uretilen/LookChoice";

// The whole window over a scripted core: what a draft does to the settings the window keeps.

const HEPSI: LookChoice[] = [
  { setting: "theme", value: "light" },
  { setting: "text_size", value: 115 },
  { setting: "density", value: "compact" },
  { setting: "code_font", value: "system" },
  { setting: "smooth_transitions", value: false },
  { setting: "ember_glow", value: false },
  { setting: "reduced_motion", value: true },
  { setting: "glass", value: true },
];

beforeEach(() => {
  localStorage.clear();
  // jsdom has no drawing surface and says so on every call.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

const depo = () => JSON.stringify(Object.entries(localStorage).sort());
const kayit = (anahtar: string) => JSON.parse(localStorage.getItem(anahtar) ?? "null");

const taslakYayinla = (cekirdek: SahteCekirdek, draft_id: string, rows: DraftRow[]) =>
  cekirdek.yayinla("s-1", {
    type: "settings_drafted",
    draft_id,
    fingerprint: `iz-${draft_id}`,
    rows,
  });
const degisimler = (secimler: LookChoice[]): DraftRow[] =>
  secimler.map((to) => ({ kind: "change", to }));

/** The live window, over a core that settles the draft `beklenen` as the real one does. */
async function ac(secimler: LookChoice[]): Promise<SahteCekirdek> {
  const cekirdek = await uygulamayiAc("tr", (uygulama) => (
    <GorunumSaglayici ilkAyar={kayitliGorunum()} kaydet={gorunumuKaydet}>
      <CamSaglayici
        kabuk={{
          arkaPlanSec: async () => ({ status: "cancelled" }),
          arkaPlanOku: async () => ({ status: "none" }),
        }}
        ilkAyar={kayitliCamAyari()}
        kaydet={camAyariniKaydet}
      >
        {uygulama}
      </CamSaglayici>
    </GorunumSaglayici>
  ));
  const asil = cekirdek.istek;
  let onceki: LookChoice[] = [];
  cekirdek.istek = async (istek) => {
    if (istek.method !== "answer_settings_draft") {
      return asil(istek);
    }
    cekirdek.istekler.push(istek);
    const { answer, draft_id, session_id } = istek.params;
    if (answer.kind === "save") {
      onceki = answer.before;
    }
    const outcome =
      answer.kind === "save"
        ? { kind: "saved", before: onceki }
        : { kind: answer.kind === "undo" ? "undone" : "dismissed" };
    cekirdek.yayinla(session_id, { type: "settings_draft_settled", draft_id, outcome });
    const choices = { save: secimler, undo: onceki, dismiss: [] }[answer.kind];
    return { type: "look_to_apply", choices };
  };
  await oturumuAc();
  await durul();
  return cekirdek;
}

const bas = async (name: string) => {
  await userEvent.click(screen.getByRole("button", { name }));
  await durul();
};
const istekler = (cekirdek: SahteCekirdek) =>
  cekirdek.istekler.filter(({ method }) => method === "answer_settings_draft");

describe("a draft in the live window", () => {
  it("changes nothing until it is saved, then those settings, and brings them back", async () => {
    const cekirdek = await ac(HEPSI);
    const once = depo();
    const kok = { ...document.documentElement.dataset };

    taslakYayinla(cekirdek, "t1", degisimler(HEPSI));
    await durul();
    expect(depo()).toBe(once);
    expect({ ...document.documentElement.dataset }).toEqual(kok);
    expect(istekler(cekirdek)).toEqual([]);

    await bas("Kaydet");

    expect(localStorage.getItem("phoenix.tema")).toBe("acik");
    expect(kayit("phoenix.gorunum")).toEqual({
      yaziBoyutu: 115,
      yogunluk: "siki",
      kodYazisi: "sistem",
      akici: false,
      kor: false,
      azHareket: true,
    });
    expect(kayit("phoenix.cam")).toEqual({
      ...kayitliCamAyari({ getItem: () => null }),
      acik: true,
    });
    expect(document.documentElement.dataset.tema).toBe("acik");
    expect(istekler(cekirdek)).toMatchObject([
      {
        params: {
          session_id: "s-1",
          draft_id: "t1",
          fingerprint: "iz-t1",
          answer: {
            kind: "save",
            before: [
              { setting: "theme", value: "phoenix" },
              { setting: "text_size", value: 100 },
              { setting: "density", value: "balanced" },
              { setting: "code_font", value: "jetbrains_mono" },
              { setting: "smooth_transitions", value: true },
              { setting: "ember_glow", value: true },
              { setting: "reduced_motion", value: false },
              { setting: "glass", value: false },
            ],
          },
        },
      },
    ]);

    await new Promise((tamam) => setTimeout(tamam, 1100));
    await bas("Geri al");
    expect(localStorage.getItem("phoenix.tema")).toBe("phoenix");
    expect(kayitliGorunum()).toEqual(kayitliGorunum({ getItem: () => null }));
    expect(kayitliCamAyari().acik).toBe(false);
    expect(screen.getByText("geri alındı")).toBeTruthy();
  });

  it("reaches no other setting the window keeps", async () => {
    const digerleri = {
      "phoenix.dil": "tr",
      "phoenix.sesler": "a",
      "phoenix.kisayollar": "b",
      "phoenix.ada": "c",
      "phoenix.discord": "d",
    };
    const cekirdek = await ac(HEPSI);
    for (const [anahtar, deger] of Object.entries(digerleri)) {
      localStorage.setItem(anahtar, deger);
    }

    taslakYayinla(cekirdek, "t1", degisimler(HEPSI));
    await bas("Kaydet");

    // The panes, the open chat and whether the window is in front are kept whatever happens.
    const herZaman = [
      "phoenix.bolmeler",
      "phoenix.bolmeler.sohbet",
      "phoenix.acikSohbet",
      "phoenix.onde",
    ];
    const degisen = Object.keys(localStorage).filter(
      (anahtar) => !Object.hasOwn(digerleri, anahtar) && !herZaman.includes(anahtar),
    );
    expect(degisen.sort()).toEqual(["phoenix.cam", "phoenix.gorunum", "phoenix.tema"]);
    for (const [anahtar, deger] of Object.entries(digerleri)) {
      expect(localStorage.getItem(anahtar)).toBe(deger);
    }
  });

  it("applies what the core lets through, not what the card or the agent says", async () => {
    const cekirdek = await ac([{ setting: "text_size", value: 90 }]);

    taslakYayinla(cekirdek, "t1", degisimler(HEPSI));
    await bas("Kaydet");

    expect(kayitliGorunum()).toMatchObject({ yaziBoyutu: 90, yogunluk: "dengeli", kor: true });
    expect(localStorage.getItem("phoenix.tema")).toBeNull();
  });

  it("changes nothing when the core refuses the answer", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const cekirdek = await ac(HEPSI);
    cekirdek.istek = async () => {
      throw new IstekHatasi({
        code: "unknown_permission_request",
        message: "no such draft is open",
        agent_state: null,
      });
    };
    taslakYayinla(cekirdek, "t1", degisimler(HEPSI));
    const once = depo();

    await bas("Kaydet");

    expect(depo()).toBe(once);
    expect(screen.getByText(/Hiçbir ayar değişmedi/)).toBeTruthy();
  });

  it("is saved with Enter on the focused button only, and leads to the page of a locked row", async () => {
    const cekirdek = await ac([{ setting: "ember_glow", value: false }]);
    taslakYayinla(cekirdek, "t1", [
      ...degisimler([{ setting: "ember_glow", value: false }]),
      { kind: "locked", area: "permission_cards", name: "permission_cards", value: "never" },
    ]);

    await userEvent.keyboard("1{Enter}2{Enter}");
    expect(istekler(cekirdek)).toEqual([]);
    screen.getByRole("button", { name: "Kaydet" }).focus();
    await userEvent.keyboard("{Enter}");
    await durul();
    expect(istekler(cekirdek)).toHaveLength(1);
    expect(kayitliGorunum().kor).toBe(false);

    await bas("Güvenlik ve izinler");
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Güvenlik ve izinler");
  });
});

it("the core holds the text to the sizes the slider offers", () => {
  const sayi = (ad: string) => Number(kurallar.match(new RegExp(`${ad}: u8 = (\\d+);`))?.[1]);

  expect([sayi("SMALLEST_TEXT"), sayi("LARGEST_TEXT"), sayi("TEXT_STEP")]).toEqual([
    EN_AZ_YAZI,
    EN_COK_YAZI,
    YAZI_ADIMI,
  ]);
});
