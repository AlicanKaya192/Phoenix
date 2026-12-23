import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DILLER, DilBaglami } from "../dil/dil";
import type { DraftAnswer } from "../protokol/uretilen/DraftAnswer";
import type { DraftRow } from "../protokol/uretilen/DraftRow";
import type { LookChoice } from "../protokol/uretilen/LookChoice";
import { AyarTaslagiKarti, YENI_DUGME_BEKLEMESI_MS } from "./AyarTaslagiKarti";
import stil from "./ayarTaslagi.css?raw";
import { ceviriler } from "./metinler";
import { type AyarTaslagi, AyarTaslagiBaglami, type TaslakIslevleri } from "./taslakDurumu";
import type { SimdikiGorunum } from "./useGorunumDurumu";

const SIMDI: SimdikiGorunum = {
  theme: { setting: "theme", value: "phoenix" },
  text_size: { setting: "text_size", value: 100 },
  density: { setting: "density", value: "balanced" },
  code_font: { setting: "code_font", value: "jetbrains_mono" },
  smooth_transitions: { setting: "smooth_transitions", value: true },
  ember_glow: { setting: "ember_glow", value: true },
  reduced_motion: { setting: "reduced_motion", value: false },
  glass: { setting: "glass", value: false },
};

const degisim = (to: LookChoice): DraftRow => ({ kind: "change", to });
const BUYUT = degisim({ setting: "text_size", value: 110 });
const KOYU = degisim({ setting: "theme", value: "dark" });
const IZIN: DraftRow = {
  kind: "locked",
  area: "permission_cards",
  name: "permission_cards",
  value: "never ask",
};
const BILINMEYEN: DraftRow = {
  kind: "locked",
  area: null,
  name: "<b>shell</b>",
  value: "never_ask",
};

const taslak = (degisen: Partial<AyarTaslagi> = {}): AyarTaslagi => ({
  tur: "ayarTaslagi",
  taslakKimligi: "t1",
  parmakIzi: "iz",
  satirlar: [BUYUT, KOYU],
  sonuc: null,
  eskidi: false,
  yerineGecti: false,
  ...degisen,
});

const yanitla = vi.fn<(taslak: AyarTaslagi, yanit: DraftAnswer) => Promise<void>>();
const sayfaAc = vi.fn();

function Ekran({ kart, ...islevler }: { kart: AyarTaslagi } & Partial<TaslakIslevleri>) {
  return (
    <AyarTaslagiBaglami value={{ simdi: SIMDI, yanitla, sayfaAc, ...islevler }}>
      <AyarTaslagiKarti taslak={kart} />
    </AyarTaslagiBaglami>
  );
}

beforeEach(() => {
  vi.useFakeTimers();
  yanitla.mockReset().mockResolvedValue(undefined);
  sayfaAc.mockReset();
});
afterEach(() => vi.useRealTimers());

const satirlar = () => screen.getAllByRole("listitem").map((satir) => satir.textContent);
const dugme = (name: string) => screen.getByRole<HTMLButtonElement>("button", { name });
const dugmeler = () => screen.queryAllByRole("button").map((aday) => aday.textContent);
const bekle = (ms: number) => act(() => vi.advanceTimersByTime(ms));
const bas = (name: string) => act(async () => dugme(name).click());

describe("the rows of a draft", () => {
  it("hold what is set now against the new value, in Phoenix's own words", () => {
    render(<Ekran kart={taslak()} />);

    expect(satirlar()).toEqual(["Yazı boyutu%100%110fark", "TemaPhoenixKoyufark"]);
    expect(screen.getByRole("group", { name: "Ayar taslağı" })).toBeTruthy();
  });

  it("follow the setting when it changes while the card is open", () => {
    const { rerender } = render(<Ekran kart={taslak()} />);

    rerender(
      <Ekran
        kart={taslak()}
        simdi={{ ...SIMDI, text_size: { setting: "text_size", value: 125 } }}
      />,
    );
    expect(satirlar()[0]).toBe("Yazı boyutu%125%110fark");

    rerender(
      <Ekran
        kart={taslak()}
        simdi={{ ...SIMDI, text_size: { setting: "text_size", value: 110 } }}
      />,
    );
    expect(satirlar()[0]).toBe("Yazı boyutu%110zaten böyle");
  });

  it("name every kind of value", () => {
    render(
      <Ekran
        kart={taslak({
          satirlar: [
            degisim({ setting: "density", value: "compact" }),
            degisim({ setting: "code_font", value: "system" }),
            degisim({ setting: "ember_glow", value: false }),
            degisim({ setting: "glass", value: true }),
          ],
        })}
      />,
    );

    expect(satirlar()).toEqual([
      "YoğunlukDengeliSıkıfark",
      "Kod yazı tipiJetBrains MonoBilgisayarın yazı tipifark",
      "Kor efektiAçıkKapalıfark",
      "Arka plan görseli ve camKapalıAçıkfark",
    ]);
  });

  it("lock what no draft can change, by Phoenix's name or else by the agent's as plain text", () => {
    render(<Ekran kart={taslak({ satirlar: [BUYUT, IZIN, BILINMEYEN] })} />);

    expect(satirlar().slice(1)).toEqual([
      "İzin kartlarınever asktaslakla değişmez",
      "<b>shell</b>never_asktaslakla değişmez",
    ]);
    expect(
      screen.getByText(/^Güvenlik ve izin ayarları taslakla değiştirilemez; onları Ayarlar'da/),
    ).toBeTruthy();
  });

  it("say which value a setting cannot have", () => {
    render(
      <Ekran
        kart={taslak({ satirlar: [KOYU, { kind: "unfit", setting: "text_size", value: "20" }] })}
      />,
    );

    expect(satirlar()[1]).toBe("Yazı boyutu20bu değer verilemez");
  });
});

describe("saving a draft", () => {
  it("is asked for only by the button, with what each setting is at that moment", async () => {
    render(
      <Ekran
        kart={taslak()}
        simdi={{ ...SIMDI, text_size: { setting: "text_size", value: 90 } }}
      />,
    );
    for (const key of ["1", "2", "Enter", "y", "a"]) {
      fireEvent.keyDown(document.body, { key });
      fireEvent.keyUp(document.body, { key });
    }
    expect(yanitla).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(document.body);

    await bas("Kaydet");

    const before = [{ setting: "text_size", value: 90 }, SIMDI.theme];
    expect(yanitla.mock.calls).toEqual([[taslak(), { kind: "save", before }]]);
    expect(dugme("Kaydet").disabled).toBe(true);
  });

  it("does nothing for a moment when the draft under the button has changed", async () => {
    const { rerender } = render(<Ekran kart={taslak()} />);
    expect(dugme("Kaydet").disabled).toBe(false);

    const yeni = taslak({ taslakKimligi: "t2", satirlar: [KOYU], yerineGecti: true });
    rerender(<Ekran kart={yeni} />);

    expect(dugme("Kaydet").disabled).toBe(true);
    await bas("Kaydet");
    bekle(YENI_DUGME_BEKLEMESI_MS - 1);
    expect(dugme("Kaydet").disabled).toBe(true);
    bekle(1);
    await bas("Kaydet");
    expect(yanitla.mock.calls).toEqual([[yeni, { kind: "save", before: [SIMDI.theme] }]]);
  });

  it("does nothing for a moment on a card that took the place of an open one", () => {
    render(<Ekran kart={taslak({ yerineGecti: true })} />);

    expect(dugme("Kaydet").disabled).toBe(true);
    expect(dugme("İptal").disabled).toBe(false);
    bekle(YENI_DUGME_BEKLEMESI_MS);
    expect(dugme("Kaydet").disabled).toBe(false);
  });

  it("is not offered for what is already so, nor where nobody knows what is set", () => {
    const { rerender } = render(
      <Ekran
        kart={taslak({ satirlar: [KOYU] })}
        simdi={{ ...SIMDI, theme: { setting: "theme", value: "dark" } }}
      />,
    );
    expect(dugme("Kaydet").disabled).toBe(true);

    rerender(<Ekran kart={taslak()} simdi={{ ...SIMDI, text_size: null }} />);
    expect(dugme("Kaydet").disabled).toBe(true);
  });

  it("says so when it was not taken, and can be tried again", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    yanitla.mockRejectedValueOnce(new Error("no such draft is open"));
    render(<Ekran kart={taslak()} />);

    await bas("Kaydet");

    expect(screen.getByRole("status").textContent).toMatch(/Hiçbir ayar değişmedi\.$/);
    expect(dugme("Kaydet").disabled).toBe(false);
  });

  it("can be declined", async () => {
    render(<Ekran kart={taslak()} />);

    await bas("İptal");

    expect(yanitla.mock.calls).toEqual([[taslak(), { kind: "dismiss" }]]);
  });
});

describe("a draft with nothing to save", () => {
  it("offers no Save and leads to where the user changes it", async () => {
    render(<Ekran kart={taslak({ satirlar: [IZIN] })} />);

    expect(screen.getByRole("group", { name: "Bu taslak uygulanamaz" })).toBeTruthy();
    expect(satirlar()).toEqual(["İzin kartlarınever asklistenin dışında"]);
    expect(dugme("Kaydet").disabled).toBe(true);
    await bas("Güvenlik ve izinler");
    expect(sayfaAc.mock.calls).toEqual([["guvenlik"]]);
    await bas("Kapat");
    expect(yanitla.mock.calls).toEqual([[taslak({ satirlar: [IZIN] }), { kind: "dismiss" }]]);
  });

  it("leads to the settings where Phoenix has no page for it", async () => {
    render(<Ekran kart={taslak({ satirlar: [BILINMEYEN] })} />);

    await bas("Ayarlar");

    expect(sayfaAc.mock.calls).toEqual([["genel"]]);
  });

  it("says that a value does not fit when nothing is locked", () => {
    render(
      <Ekran kart={taslak({ satirlar: [{ kind: "unfit", setting: "text_size", value: "20" }] })} />,
    );

    expect(screen.getByText("Önerilen değer bu ayarın sınırlarının dışında.")).toBeTruthy();
    expect(dugmeler()).toEqual(["Kapat", "Kaydet"]);
  });
});

describe("a settled draft", () => {
  const ONCE: LookChoice[] = [
    { setting: "text_size", value: 95 },
    { setting: "theme", value: "light" },
  ];
  const kaydedilen = taslak({ sonuc: { kind: "saved", before: ONCE } });

  it("shows what there was before, whatever is set now, and can be undone", async () => {
    render(<Ekran kart={kaydedilen} />);

    expect(screen.getByText("kaydedildi")).toBeTruthy();
    expect(satirlar()).toEqual(["Yazı boyutu%95%110fark", "TemaAçıkKoyufark"]);
    expect(dugmeler()).toEqual(["Geri al"]);
    await bas("Geri al");
    expect(yanitla.mock.calls).toEqual([[kaydedilen, { kind: "undo" }]]);
  });

  /** Both buttons stand in the same corner. */
  it("is not undone by the second click of a double click on Save", async () => {
    const { rerender } = render(<Ekran kart={taslak()} />);
    await bas("Kaydet");
    rerender(<Ekran kart={kaydedilen} />);

    expect(dugme("Geri al").disabled).toBe(true);
    bekle(YENI_DUGME_BEKLEMESI_MS);
    expect(dugme("Geri al").disabled).toBe(false);
  });

  it.each([
    ["geri alındı", taslak({ sonuc: { kind: "undone" } })],
    ["iptal edildi", taslak({ sonuc: { kind: "dismissed" } })],
    ["yerine yenisi geldi", taslak({ eskidi: true })],
    ["kaydedildi", taslak({ ...kaydedilen, eskidi: true })],
  ])("has no buttons once it is over: %s", (hal, kart) => {
    render(<Ekran kart={kart} />);

    expect(screen.getByText(hal)).toBeTruthy();
    expect(dugmeler()).toEqual([]);
  });

  it("is only shown where the session cannot be answered from", () => {
    const { rerender } = render(<Ekran kart={taslak()} yanitla={undefined} />);
    expect(dugmeler()).toEqual([]);

    rerender(<AyarTaslagiKarti taslak={taslak({ satirlar: [KOYU, IZIN] })} />);
    expect(dugmeler()).toEqual([]);
    expect(satirlar()[0]).toBe("TemaKoyufark");
  });
});

describe("the card's texts and rows", () => {
  it.each(DILLER)("are written in %s", (dil) => {
    render(
      <DilBaglami value={dil}>
        <Ekran kart={taslak()} />
      </DilBaglami>,
    );

    expect(screen.getByRole("group", { name: ceviriler[dil].baslik })).toBeTruthy();
    expect(screen.getByText(ceviriler[dil].degismez)).toBeTruthy();
  });

  it("break instead of pushing the chat aside", () => {
    const kural = (secici: string) => stil.split(`\n${secici} {`)[1]?.split("}")[0] ?? "";

    expect(kural(".ayt-satir")).toContain("flex-wrap: wrap");
    for (const secici of [".ayt-ad", ".ayt-deger"]) {
      expect(kural(secici)).toContain("overflow-wrap: anywhere");
      expect(kural(secici)).toContain("min-width: 0");
    }
    expect(kural(".ayt-dugmeler")).toContain("flex-wrap: wrap");
    expect(kural(".ayt-bas")).toContain("flex-wrap: wrap");
  });
});
