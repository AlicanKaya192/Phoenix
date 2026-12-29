import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DilBaglami } from "../dil/dil";
import { GuncellemeAyari } from "./GuncellemeAyari";
import { GuncellemeSaglayici, useCalisanBildir } from "./GuncellemeSaglayici";
import { GuncellemeSeridi } from "./GuncellemeSeridi";
import type { BulunanSurum, GelenPaket } from "./kabuk";
import { guncellemeKaydi, guncellemeyiKaydet } from "./kayit";
import { ceviriler } from "./metinler";
import { inisSatiri } from "./paket";
import { BAKIS_ARASI_MS, BITTI_SAYILIR_MS, ILK_BAKIS_MS } from "./useGuncelleme";
import { yenilikler } from "./yenilikler";

const m = ceviriler.tr;
const YENI: BulunanSurum = {
  version: "0.2.0",
  notes: JSON.stringify({ tr: ["Kuyruk"], en: ["Queue"] }),
};

const kabuk = {
  bak: vi.fn<() => Promise<BulunanSurum | null>>(),
  indir: vi.fn<(gelen: (paket: GelenPaket) => void) => Promise<void>>(),
  durdur: vi.fn(async () => {}),
  kur: vi.fn<() => Promise<void>>(),
};

function Sayfa({ calisan }: { calisan: number }) {
  useCalisanBildir(calisan);
  return (
    <>
      <GuncellemeSeridi />
      <GuncellemeAyari />
    </>
  );
}

const agac = (calisan: number) => (
  <GuncellemeSaglayici kabuk={kabuk} surum="0.1.0">
    <Sayfa calisan={calisan} />
  </GuncellemeSaglayici>
);
const ciz = (calisan = 0) => {
  const cizilen = render(agac(calisan));
  return { calisan: (sayi: number) => cizilen.rerender(agac(sayi)), kapat: cizilen.unmount };
};
const gec = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const bas = (ad: string) =>
  act(async () => {
    const [dugme] = screen.getAllByRole("button", { name: ad });
    fireEvent.click(dugme as HTMLElement);
  });

beforeEach(() => {
  vi.useFakeTimers();
  vi.clearAllMocks();
  localStorage.clear();
  kabuk.bak.mockResolvedValue(YENI);
  kabuk.indir.mockResolvedValue();
  // The page goes with the version that runs.
  kabuk.kur.mockReturnValue(new Promise(() => {}));
});
afterEach(() => vi.useRealTimers());

describe("looking for a new version", () => {
  it("happens by itself, and fetches nothing", async () => {
    ciz();
    expect(kabuk.bak).not.toHaveBeenCalled();
    await gec(ILK_BAKIS_MS);
    expect(screen.getByRole("status").textContent).toContain("Phoenix 0.2.0 hazır");
    expect(kabuk.indir).not.toHaveBeenCalled();
    await gec(BAKIS_ARASI_MS);
    expect(kabuk.bak).toHaveBeenCalledTimes(2);
  });

  it("stays off once it is switched off", async () => {
    const ilk = ciz();
    fireEvent.click(screen.getByRole("switch"));
    ilk.kapat();
    ciz();
    await gec(ILK_BAKIS_MS + BAKIS_ARASI_MS);
    expect(kabuk.bak).not.toHaveBeenCalled();
  });

  it("is silent without a connection unless the user asked", async () => {
    kabuk.bak.mockRejectedValue("unreachable");
    ciz();
    await gec(ILK_BAKIS_MS);
    expect(screen.queryByText(m.ulasilamadi)).toBeNull();
    await bas("Güncellemeleri denetle");
    expect(screen.getByText(m.ulasilamadi)).toBeTruthy();
  });

  it("says that this is the newest", async () => {
    kabuk.bak.mockResolvedValue(null);
    ciz();
    await bas("Güncellemeleri denetle");
    expect(screen.getByText(/^Phoenix güncel · Son denetim: /)).toBeTruthy();
    expect(screen.queryByRole("status")).toBeNull();
  });

  it("does not offer a version again by itself that was waved away", async () => {
    ciz();
    await gec(ILK_BAKIS_MS);
    await bas(m.kapat);
    await gec(BAKIS_ARASI_MS);
    expect(screen.queryByRole("status")).toBeNull();
    await bas("Güncellemeleri denetle");
    expect(screen.getByRole("status")).toBeTruthy();
  });
});

describe("updating", () => {
  const basla = async (calisan = 0) => {
    const sayfa = ciz(calisan);
    await gec(ILK_BAKIS_MS);
    await bas(m.guncelle);
    return sayfa;
  };

  it("installs once the package is there when no agent works", async () => {
    await basla();
    expect(kabuk.kur).toHaveBeenCalledOnce();
    expect(screen.getByText(m.kuruluyorAlt)).toBeTruthy();
    expect(guncellemeKaydi().kurulan).toEqual(YENI);
  });

  it("shows how far it is and can go on behind the chat", async () => {
    let gelen: (paket: GelenPaket) => void = () => {};
    kabuk.indir.mockImplementation((haber) => {
      gelen = haber;
      return new Promise(() => {});
    });
    await basla();
    act(() => gelen({ bytes: 31_000_000, of: 62_000_000 }));
    expect(screen.getByRole("dialog").textContent).toContain("%50");
    expect(screen.getByRole("dialog").textContent).toContain("31 / 62 MB");
    await bas(m.arkada);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(screen.getByRole("status").textContent).toContain("%50");
  });

  it("goes back to the offer when the user stops it", async () => {
    let bitir: (neden: string) => void = () => {};
    kabuk.indir.mockReturnValue(
      new Promise((_, reddet) => {
        bitir = reddet;
      }),
    );
    kabuk.durdur.mockImplementation(async () => bitir("stopped"));
    await basla();
    await bas(m.vazgec);
    expect(screen.getByRole("status").textContent).toContain("hazır");
    expect(kabuk.kur).not.toHaveBeenCalled();
  });

  it("does not stop agents that work before the user said so", async () => {
    await basla(2);
    expect(screen.getByRole("dialog").textContent).toContain("2 ajan çalışıyor");
    expect(kabuk.kur).not.toHaveBeenCalled();
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "2" });
    expect(kabuk.kur).toHaveBeenCalledOnce();
  });

  it("waits for the agents, also for the message one is given right after", async () => {
    const { calisan } = await basla(1);
    fireEvent.keyDown(screen.getByRole("dialog"), { key: "1" });
    calisan(0);
    await gec(BITTI_SAYILIR_MS / 2);
    calisan(1);
    await gec(BITTI_SAYILIR_MS * 2);
    expect(kabuk.kur).not.toHaveBeenCalled();
    calisan(0);
    await gec(BITTI_SAYILIR_MS);
    expect(kabuk.kur).toHaveBeenCalledOnce();
  });

  it("says why nothing was installed", async () => {
    kabuk.indir.mockRejectedValue("not_ours");
    await basla();
    expect(screen.getByRole("status").textContent).toContain(m.neden.not_ours);
    expect(kabuk.kur).not.toHaveBeenCalled();
  });

  it("does not take a version for installed that was not", async () => {
    kabuk.kur.mockRejectedValue("core_busy");
    await basla();
    expect(screen.getByRole("status").textContent).toContain(m.neden.core_busy);
    expect(guncellemeKaydi().kurulan).toBeNull();
  });
});

describe("the start after an installation", () => {
  const sonraki = (version: string) => {
    guncellemeyiKaydet({ ...guncellemeKaydi(), kurulan: { ...YENI, version } });
    ciz();
  };

  it("tells of the new version once", () => {
    sonraki("0.1.0");
    expect(screen.getByRole("status").textContent).toContain(m.guncellendi("0.1.0"));
    expect(guncellemeKaydi().kurulan).toBeNull();
  });

  it("offers to try again when the old version is still there", async () => {
    sonraki("0.2.0");
    expect(screen.getByRole("status").textContent).toContain(m.yarim("0.2.0"));
    const [dene] = screen.getAllByRole("button", { name: m.yenidenDene });
    await act(async () => {
      fireEvent.click(dene as HTMLElement);
    });
    expect(kabuk.kur).toHaveBeenCalledOnce();
  });
});

describe("what is new", () => {
  it("comes in the user's language, or else in English", () => {
    expect(yenilikler(YENI.notes, "tr")).toEqual(["Kuyruk"]);
    expect(yenilikler(YENI.notes, "ru")).toEqual(["Queue"]);
  });

  it("is shown line by line when it is no list, and never without end", () => {
    expect(yenilikler("## New\n- One\n\n* Two", "tr")).toEqual(["New", "One", "Two"]);
    expect(yenilikler("a\n".repeat(50), "tr")).toHaveLength(8);
    expect(yenilikler("[1, 2", "tr")).toEqual(["[1, 2"]);
    expect(yenilikler(null, "tr")).toEqual([]);
  });

  it("says how fast it comes only once that is known", () => {
    const paket = { bytes: 30_000_000, of: 60_000_000 };
    expect(inisSatiri(paket, 500, "tr", m.kaldi)).toBe("30 / 60 MB");
    expect(inisSatiri(paket, 10_000, "tr", m.kaldi)).toBe("30 / 60 MB · 3 MB/s · 10 sn. kaldı");
    expect(inisSatiri({ ...paket, of: null }, 500, "tr", m.kaldi)).toBe("30 MB");
  });
});

it("has the strip in every language", () => {
  for (const metin of Object.values(ceviriler)) {
    expect(metin.hazir("9.9.9")).toContain("9.9.9");
    expect(metin.calisiyor(3)).toContain("3");
  }
  render(
    <DilBaglami value="en">
      <GuncellemeSeridi />
    </DilBaglami>,
  );
  expect(screen.queryByRole("status")).toBeNull();
});
