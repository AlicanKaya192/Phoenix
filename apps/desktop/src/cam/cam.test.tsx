import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GorunumSayfasi } from "../ayarlar/GorunumSayfasi";
import { DILLER, DilBaglami } from "../dil/dil";
import { applyTheme } from "../tema/tema";
import type { ArkaPlanDosyasi, ArkaPlanSecimi, CamKabugu } from "../uygulama/kabuk";
import { CamSaglayici } from "./CamSaglayici";
import { type CamAyari, camAyariniKaydet, kayitliCamAyari, VARSAYILAN_CAM } from "./camAyari";
import { CokBuyukGorsel, type CozulenGorsel } from "./gorselCoz";
import { ceviriler } from "./metinler";
import type { Uclar } from "./okunurluk";

const ACIK: CamAyari = { ...VARSAYILAN_CAM, acik: true };
const DOSYADAN: CamAyari = { ...ACIK, dosyadan: true };
const SIYAH_BEYAZ: Uclar = { enKoyu: [0, 0, 0], enAcik: [255, 255, 255] };
const KARANLIK: Uclar = { enKoyu: [0, 0, 0], enAcik: [10, 10, 10] };

const hazir = (name = "manzara.jpg"): ArkaPlanDosyasi => ({
  status: "ready",
  name,
  dosya: new Blob(["x"]),
});

let secim: ArkaPlanSecimi;
let dosya: ArkaPlanDosyasi;
let kabuk: { [Ad in keyof CamKabugu]: ReturnType<typeof vi.fn<CamKabugu[Ad]>> };
let coz: ReturnType<typeof vi.fn<(dosya: Blob) => Promise<CozulenGorsel>>>;

beforeEach(() => {
  localStorage.clear();
  applyTheme("phoenix");
  secim = { status: "stored" };
  dosya = hazir();
  kabuk = { arkaPlanSec: vi.fn(async () => secim), arkaPlanOku: vi.fn(async () => dosya) };
  coz = vi.fn(async () => ({ tuval: document.createElement("canvas"), uclar: SIYAH_BEYAZ }));
  // jsdom has no drawing surface and says so on every call.
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

function ac(ilkAyar = kayitliCamAyari()) {
  return render(
    <CamSaglayici kabuk={kabuk} ilkAyar={ilkAyar} kaydet={camAyariniKaydet} coz={coz}>
      <GorunumSayfasi secili="phoenix" tumu={false} />
    </CamSaglayici>,
  );
}

const kok = document.documentElement;
const anahtar = () => screen.getByRole("switch", { name: "Arka plan görseli ve cam" });
const dugme = (name: string | RegExp) => screen.getByRole("button", { name });
const basili = (name: string | RegExp) => dugme(name).getAttribute("aria-pressed") === "true";
const kaydirac = (name: string) => screen.getByRole<HTMLInputElement>("slider", { name });
const ortu = () => kok.style.getPropertyValue("--cam-ortu");
const uyari = () => screen.getByRole("status").textContent;
const arkaPlan = () => document.querySelector(".cam-arkaplan");

describe("the glass", () => {
  it("is off in a new installation and leaves no mark on the window", () => {
    ac();

    expect(anahtar().getAttribute("aria-checked")).toBe("false");
    expect(kok.dataset.cam).toBeUndefined();
    expect(kok.getAttribute("style") ?? "").toBe("");
    expect(arkaPlan()).toBeNull();
    expect(screen.queryByRole("slider")).toBeNull();
    expect(kabuk.arkaPlanOku).not.toHaveBeenCalled();
  });

  it("starts with Kor vadisi behind the chat and the sidebar", async () => {
    ac();
    await userEvent.click(anahtar());

    expect(kok.dataset.cam).toBe("hepsi");
    expect(arkaPlan()?.querySelector("svg")).toBeTruthy();
    expect(basili("Kor vadisi")).toBe(true);
    expect(ortu()).toBe("59%");
    expect(kok.style.getPropertyValue("--cam-bulaniklik")).toBe("24px");
  });

  it("goes without a trace when it is switched off", async () => {
    ac(ACIK);
    await userEvent.click(anahtar());

    expect(kok.dataset.cam).toBeUndefined();
    expect(kok.getAttribute("style") ?? "").toBe("");
    expect(arkaPlan()).toBeNull();
  });

  it("can be the sidebar's alone", async () => {
    ac(ACIK);
    await userEvent.click(dugme("Yalnızca kenar çubuğu"));

    expect(kok.dataset.cam).toBe("kenar");
    expect(basili("Yalnızca kenar çubuğu")).toBe(true);
  });

  it("comes back at the next start as it was left", async () => {
    const { unmount } = ac();
    await userEvent.click(anahtar());
    await userEvent.click(dugme("Öğle yaylası"));
    fireEvent.change(kaydirac("Örtü"), { target: { value: "90" } });
    fireEvent.change(kaydirac("Bulanıklık"), { target: { value: "10" } });
    await userEvent.click(dugme("Yalnızca kenar çubuğu"));
    unmount();

    ac();

    expect(kok.dataset.cam).toBe("kenar");
    expect(basili("Öğle yaylası")).toBe(true);
    expect(ortu()).toBe("90%");
    expect(kok.style.getPropertyValue("--cam-bulaniklik")).toBe("10px");
  });

  it("works for this session when nothing can be stored", async () => {
    const kapali = () => {
      throw new Error("storage is off");
    };
    vi.stubGlobal("localStorage", { getItem: kapali, setItem: kapali });
    ac();

    await userEvent.click(anahtar());

    expect(kok.dataset.cam).toBe("hepsi");
  });
});

describe("the cover", () => {
  it("cannot go under what the picture needs, whatever moves the slider", () => {
    ac(ACIK);
    const kol = kaydirac("Örtü");
    expect(kol.min).toBe("56");
    expect(screen.getByText("taban %56")).toBeTruthy();

    fireEvent.change(kol, { target: { value: "56" } });
    expect(ortu()).toBe("56%");
    // Past the browser's own limit, as a script or a broken control could send it.
    kol.min = "0";
    fireEvent.change(kol, { target: { value: "10" } });

    expect(ortu()).toBe("56%");
    expect(kol.getAttribute("aria-valuetext")).toBe("%56");
  });

  it("rises with a harder picture and says so", async () => {
    ac(ACIK);
    expect(uyari()).toBe("");

    await userEvent.click(dugme("Öğle yaylası"));

    expect(ortu()).toBe("72%");
    expect(uyari()).toContain("Bu görselde çok açık ve çok koyu yerler var.");
    expect(uyari()).toContain("%72 değerinin altına inerse");
  });

  it("comes back with the calmer picture, and the warning goes", async () => {
    ac(ACIK);
    await userEvent.click(dugme("Öğle yaylası"));
    await userEvent.click(dugme("Kor vadisi"));

    expect(ortu()).toBe("59%");
    expect(uyari()).toBe("");
  });

  it("says nothing when the cover was thick enough already", async () => {
    ac({ ...ACIK, ortu: 80 });
    await userEvent.click(dugme("Öğle yaylası"));

    expect(ortu()).toBe("80%");
    expect(uyari()).toBe("");
  });

  it("follows the theme, and does not blame the picture's contrast for it", async () => {
    ac({ ...ACIK, ortu: 59 });

    await act(async () => applyTheme("acik"));

    expect(ortu()).toBe("66%");
    expect(uyari()).toContain("Bu görsel daha yüksek örtü istiyor.");
  });

  it("shows the calculated contrast, and shows it again when the cover moves", () => {
    ac(ACIK);
    const olcer = within(screen.getByRole("region", { name: "Okunurluk" }));
    expect(olcer.getByText("6,9:1")).toBeTruthy();
    expect(olcer.getByText("4,8:1")).toBeTruthy();

    fireEvent.change(kaydirac("Örtü"), { target: { value: "100" } });

    // The design's generator gives 14.80 and 10.34 for a panel that hides the picture.
    expect(olcer.queryByText("6,9:1")).toBeNull();
    expect(olcer.getByText("14,8:1")).toBeTruthy();
    expect(olcer.getByText("10,3:1")).toBeTruthy();
  });
});

describe("the user's own picture", () => {
  it("is asked for without a file name and then shown and measured", async () => {
    ac(ACIK);
    await userEvent.click(dugme("Dosyadan seç"));

    await waitFor(() => expect(basili(/^manzara\.jpg/)).toBe(true));
    expect(kabuk.arkaPlanSec.mock.calls).toEqual([[]]);
    expect(kabuk.arkaPlanOku.mock.calls).toEqual([[]]);
    expect(arkaPlan()?.querySelector("canvas")).toBeTruthy();
    expect(basili("Kor vadisi")).toBe(false);
    expect(ortu()).toBe("72%");
  });

  it("lets a dark picture have a thinner cover than a hard one", async () => {
    coz.mockResolvedValue({ tuval: document.createElement("canvas"), uclar: KARANLIK });
    ac(DOSYADAN);

    await waitFor(() => expect(kaydirac("Örtü").min).toBe("0"));
  });

  it("keeps the window opaque until the picture is read at the start", async () => {
    let bitir: (dosya: ArkaPlanDosyasi) => void = () => {};
    kabuk.arkaPlanOku.mockReturnValue(
      new Promise((tamam) => {
        bitir = tamam;
      }),
    );
    ac(DOSYADAN);
    expect(kok.dataset.cam).toBeUndefined();

    await act(async () => bitir(hazir()));

    expect(kok.dataset.cam).toBe("hepsi");
  });

  it("gives way to the ready-made one when the file is gone, and can be picked again", async () => {
    dosya = { status: "unusable", name: "manzara.jpg", problem: "missing" };
    ac({ ...DOSYADAN, manzara: "ogle-yaylasi" });

    await screen.findByText("manzara.jpg bulunamadı");
    expect(kok.dataset.cam).toBe("hepsi");
    expect(basili("Öğle yaylası")).toBe(true);
    expect(uyari()).toContain("Seçtiğin dosya yerinde yok. Hazır görsele dönüldü.");

    dosya = hazir("kıyı.png");
    await userEvent.click(dugme("Yeniden seç"));

    await waitFor(() => expect(basili(/^kıyı\.png/)).toBe(true));
    expect(uyari()).not.toContain("yerinde yok");
  });

  it.each([
    ["unsupported", "Yalnızca PNG, JPEG ve WebP görselleri açılır."],
    ["too_large", "En çok 20 MB ve 64 megapiksel olabilir."],
  ] as const)("stays as it was when the new file is refused: %s", async (problem, metin) => {
    ac(ACIK);
    secim = { status: "refused", name: "cizim.svg", problem };
    await userEvent.click(dugme("Dosyadan seç"));

    await waitFor(() => expect(uyari()).toContain(metin));
    expect(uyari()).not.toContain("Hazır görsele dönüldü.");
    expect(basili("Kor vadisi")).toBe(true);
    expect(kabuk.arkaPlanOku).not.toHaveBeenCalled();
  });

  it.each([
    ["does not open", new Error("broken"), "Görsel açılamadı."],
    ["is too large to unpack", new CokBuyukGorsel("9×9"), "Görsel çok büyük."],
  ])("is not used when it %s", async (_, hata, metin) => {
    coz.mockRejectedValue(hata);
    ac(DOSYADAN);

    await waitFor(() => expect(uyari()).toContain(metin));
    expect(basili("Kor vadisi")).toBe(true);
    expect(screen.getByText("manzara.jpg açılamadı")).toBeTruthy();
  });

  it("tells when the shell itself cannot answer", async () => {
    kabuk.arkaPlanSec.mockRejectedValue(new Error("no shell"));
    ac(ACIK);
    await userEvent.click(dugme("Dosyadan seç"));

    await waitFor(() => expect(uyari()).toContain("Görsel alınamadı."));
  });

  it("changes nothing when the dialog is closed", async () => {
    secim = { status: "cancelled" };
    ac(ACIK);
    await userEvent.click(dugme("Dosyadan seç"));

    expect(basili("Kor vadisi")).toBe(true);
    expect(uyari()).toBe("");
    expect(kabuk.arkaPlanOku).not.toHaveBeenCalled();
  });

  it("opens one dialog at a time and keeps what is chosen meanwhile", async () => {
    let kapat: (secim: ArkaPlanSecimi) => void = () => {};
    kabuk.arkaPlanSec.mockReturnValue(
      new Promise((tamam) => {
        kapat = tamam;
      }),
    );
    ac(ACIK);
    await userEvent.click(dugme("Dosyadan seç"));
    await userEvent.click(dugme("Dosyadan seç"));
    expect(kabuk.arkaPlanSec).toHaveBeenCalledTimes(1);

    await userEvent.click(dugme("Yalnızca kenar çubuğu"));
    await act(async () => kapat({ status: "stored" }));

    expect(basili(/^manzara\.jpg/)).toBe(true);
    expect(kok.dataset.cam).toBe("kenar");
  });
});

describe("a system that asks for less transparency", () => {
  function sistem(azalt: boolean) {
    const dinleyenler = new Set<() => void>();
    const sorgu = {
      matches: azalt,
      addEventListener: (_: string, dinleyen: () => void) => dinleyenler.add(dinleyen),
      removeEventListener: (_: string, dinleyen: () => void) => dinleyenler.delete(dinleyen),
    };
    vi.stubGlobal(
      "matchMedia",
      vi.fn((metin: string) =>
        metin === "(prefers-reduced-transparency: reduce)" ? sorgu : { matches: false },
      ),
    );
    return (yeni: boolean) =>
      act(() => {
        sorgu.matches = yeni;
        for (const dinleyen of dinleyenler) {
          dinleyen();
        }
      });
  }

  it("gets no glass, and the settings say why", () => {
    sistem(true);
    ac(ACIK);

    expect(kok.dataset.cam).toBeUndefined();
    expect(arkaPlan()).toBeNull();
    expect(document.querySelector(".cam-panel")).toBeNull();
    expect(anahtar().getAttribute("aria-checked")).toBe("true");
    expect(
      screen.getByText("Sisteminde saydamlık azaltıldığı için cam şu an uygulanmıyor."),
    ).toBeTruthy();
  });

  it("is followed while Phoenix is open", () => {
    const degistir = sistem(false);
    ac(ACIK);
    expect(kok.dataset.cam).toBe("hepsi");

    degistir(true);
    expect(kok.dataset.cam).toBeUndefined();

    degistir(false);
    expect(kok.dataset.cam).toBe("hepsi");
  });
});

it.each(DILLER)("the settings are written in %s", (dil) => {
  render(
    <DilBaglami value={dil}>
      <CamSaglayici kabuk={kabuk} ilkAyar={ACIK} coz={coz}>
        <GorunumSayfasi secili="phoenix" tumu={false} />
      </CamSaglayici>
    </DilBaglami>,
  );

  expect(screen.getByText(ceviriler[dil].dip)).toBeTruthy();
  expect(screen.getByRole("slider", { name: ceviriler[dil].ortu })).toBeTruthy();
});

it("is not offered where nothing draws it", () => {
  render(<GorunumSayfasi secili="phoenix" tumu={false} />);

  expect(screen.queryByRole("switch")).toBeNull();
});
