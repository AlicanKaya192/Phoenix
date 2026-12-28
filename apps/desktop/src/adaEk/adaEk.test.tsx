import { act, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { AdaUygulama } from "../ada/AdaUygulama";
import type { Request } from "../protokol/uretilen/Request";
import type { ResponseBody } from "../protokol/uretilen/ResponseBody";
import type { HemenIstek, HemenSonuc } from "../sesli/anlikEmir";
import type { SesliKabuk } from "../sesli/kabuk";
import type { SorTusuBasisi } from "../uygulama/kabuk";
import { EkAyarlari } from "./EkAyarlari";
import { type EkAyar, ekiKaydet, kayitliEk, VARSAYILAN_EK } from "./ekAyar";
import { listeyeYazilan } from "./hazirKomutlar";
import type { EkHaberi, EkKabugu } from "./kabuk";
import { kopyaEkle } from "./useEkler";
import { EN_COK_YAPILACAK, kayitliYapilacaklar, yapilacakEkle } from "./yapilacaklar";

const SIMDI = 1_700_000_000_000;
let tusla: (basis: SorTusuBasisi) => void;
let haberVer: (haber: EkHaberi) => void;
const istek = vi.fn<(istek: Request) => Promise<ResponseBody>>();
const hemenYap = vi.fn<(istek: HemenIstek) => Promise<HemenSonuc>>();
const ekler = {
  izle: vi.fn<EkKabugu["izle"]>(async (_, haber) => {
    haberVer = haber;
  }),
  kopyala: vi.fn<EkKabugu["kopyala"]>(async () => {}),
  programlar: vi.fn<EkKabugu["programlar"]>(async () => ["Discord", "Telegram"]),
};
const sus = async () => {};
const sesli = {
  hemenYap,
  kulagiDinle: sus,
  sesiDinle: sus,
  cevabiKapat: sus,
  hazirla: sus,
  kulagaSoyle: sus,
  sus,
} as unknown as SesliKabuk;
const kabuk = {
  adaYerlestir: vi.fn(async () => {}),
  adaSorulunca: async (haber: typeof tusla) => {
    tusla = haber;
  },
  anaPencereyiGoster: async () => {},
  sesli,
  ekler,
};
const cekirdek = {
  baslat: async () => {},
  olaylariDinle: () => () => {},
  olaylariTamamla: async () => {},
  istek,
};

async function ac(ek: Partial<EkAyar> = {}) {
  ekiKaydet({ ...VARSAYILAN_EK, ...ek });
  render(<AdaUygulama cekirdek={cekirdek} kabuk={kabuk} simdi={() => SIMDI} />);
  await act(async () => {});
}
const sorKutusu = async () => {
  await act(async () => tusla("short"));
  return screen.getByRole<HTMLTextAreaElement>("textbox", { name: "Phoenix'e sor" });
};
async function yaz(metin: string) {
  const alan = await sorKutusu();
  fireEvent.change(alan, { target: { value: metin } });
  await act(async () => {
    fireEvent.keyDown(alan, { key: "Enter" });
  });
  return alan;
}
const haber = (olan: EkHaberi) => act(async () => haberVer(olan));
const yontemler = () => istek.mock.calls.map(([biri]) => biri.method);

beforeEach(() => {
  localStorage.clear();
  localStorage.setItem("phoenix.dil", "tr");
  vi.clearAllMocks();
  hemenYap.mockResolvedValue({ told: "done" });
  istek.mockImplementation(async (biri) => {
    if (biri.method === "list_sessions") {
      return { type: "sessions", sessions: [] };
    }
    if (biri.method === "agent_status") {
      return { type: "agent_status", agents: [] };
    }
    if (biri.method === "hide_secrets") {
      const count = biri.params.text.startsWith("sk-") ? 1 : 0;
      return { type: "secrets_hidden", text: "", count };
    }
    return { type: "accepted" };
  });
});
afterEach(() => vi.useRealTimers());

describe("what the island shows beside the agents", () => {
  it("is off until the user turns it on, and then nothing is watched", async () => {
    await ac();
    expect(kayitliEk()).toEqual(VARSAYILAN_EK);
    expect(ekler.izle).not.toHaveBeenCalled();

    await sorKutusu();
    expect(screen.queryByRole("button", { name: "Pano geçmişi" })).toBeNull();
    expect(screen.queryByRole("button", { name: "Yapılacaklar" })).toBeNull();
  });

  it("keeps the last copies and puts one back at a click", async () => {
    await ac({ pano: true });
    expect(ekler.izle.mock.calls[0]?.[0]).toEqual({
      copies: true,
      programs: [],
      with_words: false,
    });
    await haber({ told: "copied", text: "git status" });
    await haber({ told: "copied", text: "sk-gizli-anahtar" });
    await sorKutusu();
    fireEvent.click(screen.getByRole("button", { name: "Pano geçmişi" }));

    const liste = within(screen.getByRole("region", { name: "Pano geçmişi" }));
    expect(liste.getByText("son 2 kopya")).toBeTruthy();
    expect(liste.getByText("•••• maskelendi")).toBeTruthy();
    expect(document.body.textContent).not.toContain("sk-gizli");
    await act(async () => {
      fireEvent.click(liste.getByRole("button", { name: "git status" }));
    });
    expect(ekler.kopyala).toHaveBeenCalledExactlyOnceWith("git status");
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("takes a copy nobody could look through for a key", async () => {
    await ac({ pano: true });
    istek.mockRejectedValueOnce(new Error("gone"));
    await haber({ told: "copied", text: "belki parola" });
    await sorKutusu();
    fireEvent.click(screen.getByRole("button", { name: "Pano geçmişi" }));

    expect(screen.getByText("•••• maskelendi")).toBeTruthy();
    expect(document.body.textContent).not.toContain("belki parola");
  });

  it("shows for a moment which program calls, and not what it says", async () => {
    vi.useFakeTimers({ now: SIMDI });
    await ac({ bildirimler: true, programlar: ["Telegram"] });
    expect(ekler.izle.mock.calls[0]?.[0].programs).toEqual(["Telegram"]);
    await haber({ told: "notified", program: "Telegram", count: 1, words: null });
    await haber({ told: "notified", program: "Telegram", count: 2, words: null });
    expect(screen.getByText("Telegram · 3 yeni bildirim")).toBeTruthy();
    expect(screen.getByText("metin gizli")).toBeTruthy();

    await act(() => vi.advanceTimersByTimeAsync(6_100));
    expect(screen.queryByText(/Telegram/)).toBeNull();
  });

  it("does at once what is written there and needs no agent", async () => {
    await ac();
    const alan = await yaz("bilgisayarı kilitle");

    expect(hemenYap).toHaveBeenCalledExactlyOnceWith({ do: "lock" });
    expect(alan.value).toBe("");
    expect(screen.getByRole("status").textContent).toBe("Tamam");
    expect(yontemler()).not.toContain("start_scratch_session");
  });

  it("leaves to the agent what it cannot do itself, and what is meant for a page", async () => {
    await ac();
    hemenYap.mockResolvedValue({ told: "unknown" });
    await yaz("bilinmeyen programı aç");
    expect(hemenYap).toHaveBeenCalledOnce();
    const baslatma = istek.mock.calls.find(([biri]) => biri.method === "start_scratch_session");
    expect(baslatma?.[0]).toMatchObject({ params: { prompt: "bilinmeyen programı aç" } });

    istek.mockClear();
    hemenYap.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Kapat (Esc)" }));
    await yaz("sayfayı yenile");
    expect(hemenYap).not.toHaveBeenCalled();
    expect(yontemler()).toContain("start_scratch_session");
  });

  it("does a ready command at a click and closes", async () => {
    await ac();
    await sorKutusu();
    fireEvent.click(screen.getByRole("button", { name: "Hazır komutlar" }));
    await act(async () => {
      fireEvent.click(screen.getByRole("button", { name: "İndirilenler'i aç" }));
    });

    expect(hemenYap).toHaveBeenCalledExactlyOnceWith({ do: "folder", which: "downloads" });
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("keeps a list of what is to be done, by hand and by a sentence", async () => {
    await ac({ yapilacaklar: true });
    await yaz("yapılacaklara süt al ekle");
    expect(screen.getByRole("status").textContent).toBe("Listeye eklendi: süt al");
    fireEvent.click(screen.getByRole("button", { name: "Yapılacaklar" }));
    const liste = within(screen.getByRole("region", { name: "Yapılacaklar" }));
    fireEvent.change(liste.getByRole("textbox", { name: "Yeni yapılacak" }), {
      target: { value: "etiketi at" },
    });
    fireEvent.click(liste.getByRole("button", { name: "Ekle" }));
    fireEvent.click(liste.getByRole("checkbox", { name: "süt al" }));

    expect(liste.getByText("1 / 2 bitti")).toBeTruthy();
    expect(kayitliYapilacaklar().map(({ metin, bitti }) => [metin, bitti])).toEqual([
      ["süt al", true],
      ["etiketi at", false],
    ]);
    fireEvent.click(liste.getByRole("button", { name: "Sil: süt al" }));
    expect(kayitliYapilacaklar()).toHaveLength(1);
  });
});

describe("the settings of the island's extras", () => {
  it("says what the clipboard history means before it is on", async () => {
    render(<EkAyarlari kabuk={ekler} />);
    fireEvent.click(screen.getByRole("switch", { name: "Pano geçmişi" }));
    expect(kayitliEk().pano).toBe(false);
    const pencere = within(screen.getByRole("dialog", { name: "Pano geçmişi açılsın mı?" }));
    expect(pencere.getByText(/parolalar dahil/)).toBeTruthy();
    fireEvent.click(pencere.getByRole("button", { name: "Aç" }));

    expect(kayitliEk().pano).toBe(true);
    fireEvent.click(screen.getByRole("switch", { name: "Pano geçmişi" }));
    expect(kayitliEk().pano).toBe(false);
  });

  it("lets the user pick whose notifications are shown", async () => {
    ekiKaydet({ ...VARSAYILAN_EK, bildirimler: true, programlar: ["WhatsApp"] });
    render(<EkAyarlari kabuk={ekler} />);
    fireEvent.click(await screen.findByRole("switch", { name: "Telegram" }));

    expect(kayitliEk().programlar).toEqual(["WhatsApp", "Telegram"]);
    fireEvent.click(screen.getByRole("switch", { name: "WhatsApp" }));
    expect(kayitliEk().programlar).toEqual(["Telegram"]);
    expect(kayitliEk().metniGizle).toBe(true);
  });

  it("says where the system lets nobody see them", async () => {
    ekler.programlar.mockResolvedValueOnce(null);
    ekiKaydet({ ...VARSAYILAN_EK, bildirimler: true });
    render(<EkAyarlari kabuk={ekler} />);

    expect(await screen.findByText(/Windows bildirimlerin okunmasına izin vermiyor/)).toBeTruthy();
  });
});

describe("the lists themselves", () => {
  it("moves up what is copied again", () => {
    const biri = (kimlik: number, metin: string | null) => ({ kimlik, metin, anMs: 0 });
    const olan = [biri(2, "b"), biri(1, "a")];
    expect(kopyaEkle(olan, biri(3, "a")).map(({ kimlik }) => kimlik)).toEqual([3, 2]);
    expect(kopyaEkle([biri(1, null)], biri(2, null))).toHaveLength(2);
  });

  it("takes no empty line, and no more than fit", () => {
    expect(yapilacakEkle([], "   ")).toEqual([]);
    const dolu = Array.from({ length: EN_COK_YAPILACAK }, (_, sira) => ({
      kimlik: `${sira}`,
      metin: "x",
      bitti: false,
    }));
    expect(yapilacakEkle(dolu, "bir tane daha")).toBe(dolu);
  });

  it.each([
    ["Yapılacaklara süt al ekle", "süt al"],
    ["listeye faturayı öde yaz.", "faturayı öde"],
    ["Add milk to my to-do list", "milk"],
    ["listeyi göster", null],
  ])("hears %j", (metin, satir) => {
    expect(listeyeYazilan(metin)).toBe(satir);
  });
});
