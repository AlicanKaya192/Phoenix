import { act, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DILLER, DilBaglami } from "../../dil/dil";
import type { Izin } from "../../durum/sohbet";
import type { EkipVerisi, Kenar } from "../ekip";
import type { OdaAjani } from "../odaDurumu";
import { EkipHaritasi, type EkipHaritasiProps } from "./EkipHaritasi";
import { geometri, kamera } from "./geometri";
import { projelereAyir } from "./haritaVerisi";
import { ceviriler } from "./metinler";

const SIMDI = new Date(2026, 11, 22, 12, 0).getTime();

function ajan(kimlik: string, ek: Partial<OdaAjani> = {}): OdaAjani {
  return {
    kimlik,
    klasor: "C:/kod/odyssey",
    ajan: "claude",
    ad: kimlik,
    alt: "",
    model: "opus",
    durum: "bosta",
    simdi: `${kimlik} işi`,
    arac: null,
    dosyalar: [],
    sessizDakika: null,
    baglam: null,
    turBasladiMs: null,
    oran: null,
    ...ek,
  };
}

function izin(kimlik: string): Izin {
  return {
    tur: "izin",
    istekKimligi: `istek-${kimlik}`,
    parmakIzi: `iz-${kimlik}`,
    arac: "Bash",
    girdi: { command: `komut ${kimlik}` },
    risk: "normal",
    oturumKapsami: null,
    karar: null,
    kaynak: null,
    telefonaGitti: false,
  };
}

const EKIP: EkipVerisi = {
  kenarlar: [],
  ayrinti: () => ({ mesajlar: [], kartlar: [] }),
  olayAnlari: () => [],
  simdi: () => new Date(SIMDI),
};

const harita = (ajanlar: OdaAjani[], ek: Partial<EkipHaritasiProps> = {}) => (
  <EkipHaritasi
    {...EKIP}
    ajanlar={ajanlar}
    sinir={4}
    durduruldu={false}
    onSurdur={() => {}}
    {...ek}
  />
);

const IKI_PROJE = [
  ajan("Planlayıcı", { durum: "calisiyor" }),
  ajan("Uygulayıcı", { durum: "izin", ajan: "codex" }),
  ajan("Yazar", { klasor: "C:/kod/tez" }),
  ajan("Denetçi", { klasor: "C:/kod/tez", durum: "sirada" }),
];

const dugme = (name: string | RegExp) => screen.getByRole("button", { name });
const panel = () => within(screen.getByRole("complementary"));
const tezAc = () => dugme(/^tez projesini aç/);
const carkta = () => screen.queryByRole("button", { name: /^tez projesini aç/ }) !== null;

/** The system's wish for less motion; the map then goes straight to where it should be. */
function azHareketIste(az: boolean) {
  vi.stubGlobal("matchMedia", (media: string) => ({
    matches: az,
    media,
    addEventListener: () => {},
    removeEventListener: () => {},
  }));
}

beforeEach(() => {
  azHareketIste(true);
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(null);
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the map of one project", () => {
  it("names every agent with its state and what it does", () => {
    render(
      harita([
        ajan("a", { durum: "calisiyor" }),
        ajan("b", { durum: "izin" }),
        ajan("c", { durum: "sirada" }),
        ajan("d", { durum: "askida" }),
        ajan("e", { durum: "sessiz", sessizDakika: 7 }),
        ajan("f", { durum: "bosta" }),
      ]),
    );

    for (const ad of [
      "a, Çalışıyor",
      "b, onay bekliyor",
      "c, sırada",
      "d, askıda",
      "e, 7 dk ses yok",
      "f, boşta",
    ]) {
      expect(dugme(ad)).toBeTruthy();
    }
    expect(screen.getByText("a işi")).toBeTruthy();
    expect(screen.getAllByText("Claude · opus").length).toBeGreaterThanOrEqual(6);
    expect(screen.queryByRole("button", { name: "Tüm ekip" })).toBeNull();
  });

  it("opens the card of the agent that waits at once, without taking the focus", () => {
    render(
      harita([ajan("a"), ajan("b", { durum: "izin" })], {
        ayrinti: (kimlik) => ({ mesajlar: [], kartlar: kimlik === "b" ? [izin("b")] : [] }),
      }),
    );

    expect(panel().getByRole("heading", { name: "b" })).toBeTruthy();
    expect(panel().getByText("komut b")).toBeTruthy();
    expect(document.activeElement).toBe(document.body);
  });

  it("does not open a card over the user when an approval comes later", () => {
    const { rerender } = render(harita([ajan("a"), ajan("b")]));
    rerender(harita([ajan("a"), ajan("b", { durum: "izin" })]));

    expect(screen.queryByRole("complementary")).toBeNull();
  });

  it("stays open when a second project starts", async () => {
    const { rerender } = render(harita([ajan("a")]));
    rerender(harita([ajan("a"), ajan("Yazar", { klasor: "C:/kod/tez" })]));

    expect(dugme("Tüm ekip")).toBeTruthy();
    await waitFor(() => expect(carkta()).toBe(false));
  });
});

describe("the wheel of several projects", () => {
  it("names each project with its agents and what needs the user first", () => {
    render(harita(IKI_PROJE));

    expect(dugme("odyssey projesini aç, 2 ajan, 1 onay bekliyor, 1 çalışıyor")).toBeTruthy();
    expect(dugme("tez projesini aç, 2 ajan, 1 sırada")).toBeTruthy();
    expect(dugme("Uygulayıcı, onay bekliyor")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /^Yazar/ })).toBeNull();
    expect(screen.queryByRole("complementary")).toBeNull();
  });

  it("opens a project and comes back with the path or with Escape", async () => {
    render(harita(IKI_PROJE));

    await userEvent.click(tezAc());
    await waitFor(() => expect(dugme("Yazar, boşta")).toBeTruthy());
    await waitFor(() => expect(carkta()).toBe(false));

    await userEvent.click(dugme("Tüm ekip"));
    await waitFor(() => expect(carkta()).toBe(true));
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Yazar/ })).toBeNull());

    await userEvent.click(tezAc());
    await waitFor(() => expect(carkta()).toBe(false));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(carkta()).toBe(true));
  });

  it("closes the details first and the project after", async () => {
    render(harita(IKI_PROJE));
    await userEvent.click(dugme("Uygulayıcı, onay bekliyor"));
    await waitFor(() => expect(carkta()).toBe(false));
    expect(panel().getByRole("heading", { name: "Uygulayıcı" })).toBeTruthy();

    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(dugme("Tüm ekip")).toBeTruthy();
    expect(document.activeElement).toBe(dugme("Uygulayıcı, onay bekliyor"));

    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(carkta()).toBe(true));
  });

  it("goes back to the wheel by itself when the open project's agents end", async () => {
    const { rerender } = render(harita([...IKI_PROJE, ajan("Kaşif", { klasor: "C:/kod/veri" })]));
    await userEvent.click(tezAc());
    rerender(harita([...IKI_PROJE.slice(0, 2), ajan("Kaşif", { klasor: "C:/kod/veri" })]));

    await waitFor(() => expect(dugme(/^veri projesini aç/)).toBeTruthy());
    expect(screen.queryByRole("button", { name: "Tüm ekip" })).toBeNull();
  });

  it("turns back when the change of view is interrupted, and leads to another project", async () => {
    azHareketIste(false);
    render(harita(IKI_PROJE));

    await userEvent.click(tezAc());
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(screen.queryByRole("button", { name: /^Yazar/ })).toBeNull());
    expect(carkta()).toBe(true);

    await userEvent.click(dugme(/^odyssey projesini aç/));
    await userEvent.click(dugme("Liste"));
    await userEvent.click(panel().getByRole("button", { name: /^Denetçi/ }));
    await waitFor(() => expect(dugme("Yazar, boşta")).toBeTruthy(), { timeout: 4_000 });
    expect(panel().getByRole("heading", { name: "Denetçi" })).toBeTruthy();
  });
});

describe("pressing the drawing itself", () => {
  // The size the scene takes where the page has no layout.
  const ALAN = { w: 1200, h: 700, sag: 0 };
  const projeler = projelereAyir(IKI_PROJE);

  function bas({ x, y }: { x: number; y: number }) {
    const tuval = document.querySelector("canvas") as HTMLCanvasElement;
    act(() => {
      tuval.dispatchEvent(new MouseEvent("click", { clientX: x, clientY: y, bubbles: true }));
    });
  }
  function yerler(odak: string | null, tau: 0 | 1) {
    const g = geometri(projeler, odak, tau, ALAN);
    return { g, k: kamera(g.egim, 0, { x: ALAN.w / 2, y: ALAN.h / 2 }) };
  }
  const { g: cark, k: carkBakisi } = yerler(null, 0);

  beforeEach(() => {
    const ctx = new Proxy({}, { get: () => () => {}, set: () => true });
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
  });

  it("opens an agent's details, or a project where there is no agent", async () => {
    render(harita(IKI_PROJE));
    await act(async () => {
      await new Promise(requestAnimationFrame);
    });
    const yazar = cark.ajanlar.get("Yazar")?.dugum ?? { x: 0, y: 0 };
    bas(carkBakisi(yazar, 64));
    expect(panel().getByRole("heading", { name: "Yazar" })).toBeTruthy();

    await userEvent.keyboard("{Escape}{Escape}");
    await waitFor(() => expect(carkta()).toBe(true));
    const { orta } = cark.dilimler[1] ?? { orta: 0 };
    bas(
      carkBakisi({
        x: cark.merkez.x + cark.carkR * 0.3 * Math.cos(orta),
        y: cark.merkez.y - cark.carkR * 0.3 * Math.sin(orta),
      }),
    );
    await waitFor(() => expect(carkta()).toBe(false));
    expect(dugme("Yazar, boşta")).toBeTruthy();
    expect(screen.queryByRole("complementary")).toBeNull();
  });

  it("goes a step back on an empty place", async () => {
    render(harita(IKI_PROJE));
    await userEvent.click(dugme("Uygulayıcı, onay bekliyor"));
    await waitFor(() => expect(carkta()).toBe(false));

    bas({ x: 5, y: 5 });
    expect(screen.queryByRole("complementary")).toBeNull();
    bas({ x: 5, y: 5 });
    await waitFor(() => expect(carkta()).toBe(true));
  });
});

describe("answering from the panel", () => {
  it("answers the request of the agent whose card is open", async () => {
    const izinYanitla = vi.fn(async () => {});
    render(
      harita([ajan("a", { durum: "izin" }), ajan("b", { durum: "izin" })], {
        izinYanitla,
        ayrinti: (kimlik) => ({ mesajlar: [], kartlar: [izin(kimlik)] }),
      }),
    );

    await userEvent.click(dugme("b, onay bekliyor"));
    expect(panel().queryByText("komut a")).toBeNull();
    await userEvent.click(panel().getByRole("button", { name: /Evet, bir kez/ }));
    await userEvent.click(dugme("a, onay bekliyor"));
    await userEvent.click(panel().getByRole("button", { name: /^3?2?Hayır/ }));

    expect(izinYanitla.mock.calls).toEqual([
      [expect.objectContaining({ istekKimligi: "istek-b", parmakIzi: "iz-b" }), "allow_once"],
      [expect.objectContaining({ istekKimligi: "istek-a", parmakIzi: "iz-a" }), "deny"],
    ]);
  });
});

describe("work that passes between agents", () => {
  const kenarlar: Kenar[] = [
    { kimden: "kullanici", kime: "a", tur: "gorev", sayi: 3 },
    { kimden: "a", kime: "b", tur: "devir", sayi: 2, hal: "teslim" },
    { kimden: "b", kime: "c", tur: "devir", sayi: 1, hal: "yolda" },
    { kimden: "c", kime: "a", tur: "devir", sayi: 4, hal: "hata" },
  ];

  it("is on the map with how often it happened and how it went", () => {
    const { container } = render(harita([ajan("a"), ajan("b"), ajan("c")], { kenarlar }));

    const etiketler = [...container.querySelectorAll(".dv")].map((oge) => oge.textContent);
    expect(etiketler).toEqual([
      "devir ×2teslim edildi",
      "devir ×1yolda",
      "devir ×4teslim edilemedi",
    ]);
    expect(container.querySelector(".sayac")?.textContent).toBe(
      "3 ajan · 0 çalışıyor · 7 devir · 0 onay bekliyor",
    );
  });

  it("is counted in the agent's details, the user's tasks too", async () => {
    render(harita([ajan("a"), ajan("b"), ajan("c")], { kenarlar }));
    await userEvent.click(dugme("a, boşta"));

    const deger = (ad: string) => panel().getByText(ad).nextElementSibling?.textContent;
    expect(deger("görev")).toBe("3");
    expect(deger("devir")).toBe("6");
  });
});

describe("the map without a mouse", () => {
  it("moves between agents with the arrows, opens with Enter and closes with Escape", async () => {
    render(harita([ajan("a"), ajan("b"), ajan("c")]));
    dugme("a, boşta").focus();

    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(dugme("b, boşta"));
    await userEvent.keyboard("{ArrowLeft}{ArrowLeft}");
    expect(document.activeElement).toBe(dugme("c, boşta"));

    await userEvent.keyboard("{Enter}");
    expect(document.activeElement).toBe(panel().getByRole("heading", { name: "c" }));
    await userEvent.keyboard("{Escape}");
    expect(screen.queryByRole("complementary")).toBeNull();
    expect(document.activeElement).toBe(dugme("c, boşta"));
  });

  it("starts in the wheel at the agent that waits for the user and names it", async () => {
    render(harita(IKI_PROJE));
    tezAc().focus();

    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(dugme("Uygulayıcı, onay bekliyor"));
    await userEvent.keyboard("{ArrowRight}");
    expect(document.activeElement).toBe(dugme("Yazar, boşta"));
  });

  it("leaves the keys to a field the user types in", async () => {
    render(
      harita([ajan("a", { durum: "izin" })], {
        ayrinti: () => ({
          mesajlar: [],
          kartlar: [
            {
              tur: "sir",
              istekKimligi: "s",
              parmakIzi: "i",
              komut: "npm publish",
              adlar: ["TOKEN"],
              verildi: null,
              kaynak: null,
            },
          ],
        }),
        sirYanitla: async () => {},
      }),
    );
    const alan = screen.getByLabelText("TOKEN");
    alan.focus();
    await userEvent.keyboard("{Escape}{ArrowLeft}");

    expect(document.activeElement).toBe(alan);
    expect(screen.getByRole("complementary")).toBeTruthy();
  });

  it("gives the same in lists", async () => {
    render(
      harita(IKI_PROJE, {
        kenarlar: [{ kimden: "Yazar", kime: "Denetçi", tur: "devir", sayi: 2, hal: "teslim" }],
      }),
    );
    await userEvent.click(dugme("Liste"));

    expect(document.activeElement).toBe(panel().getByRole("heading", { name: "Ekip" }));
    const tez = within(panel().getByRole("region", { name: "tez" }));
    expect(tez.getAllByRole("listitem")).toHaveLength(2);
    expect(tez.getByRole("button", { name: /Denetçi.*Denetçi işi.*Sıra bekliyor/ })).toBeTruthy();
    expect(panel().getByText("4 ajan · en çok 4 ajan aynı anda çalışır")).toBeTruthy();
    expect(panel().getByText("Yazar → Denetçi")).toBeTruthy();
    expect(panel().getByText("×2 · teslim edildi")).toBeTruthy();

    await userEvent.click(tez.getByRole("button", { name: /^Denetçi/ }));
    expect(panel().getByRole("heading", { name: "Denetçi" })).toBeTruthy();
    await waitFor(() => expect(dugme("Tüm ekip")).toBeTruthy());
  });

  it("hides the drawing from screen readers and says which states changed", () => {
    const { container, rerender } = render(harita([ajan("a", { durum: "calisiyor" }), ajan("b")]));
    const duyuru = () => container.querySelector("[aria-live=polite]")?.textContent;
    expect(container.querySelector("canvas")?.closest("[aria-hidden=true]")).toBeTruthy();
    expect(duyuru()).toBe("");

    rerender(harita([ajan("a", { durum: "izin" }), ajan("b", { durum: "calisiyor" })]));
    expect(duyuru()).toBe("a: Onay bekliyor.");
    rerender(harita([ajan("a", { durum: "calisiyor" }), ajan("b", { durum: "calisiyor" })]));
    expect(duyuru()).toBe("");
    rerender(harita([ajan("a", { durum: "bosta" }), ajan("b", { durum: "sessiz" })]));
    expect(duyuru()).toBe("a: Boşta. b: Ses yok.");
  });
});

describe("the map with nobody at work, or everybody stopped", () => {
  it("says that no agent runs and offers no session it cannot start", () => {
    render(harita([]));

    expect(screen.getByText("Çalışan ajan yok")).toBeTruthy();
    expect(screen.getByText("Yeni bir oturum başlatınca ajanlar burada görünür.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Yeni oturum" })).toBeNull();
  });

  it("shows the stopped agents and goes on from their details", async () => {
    const onSurdur = vi.fn();
    render(harita([ajan("a", { durum: "askida" })], { durduruldu: true, onSurdur }));

    await userEvent.click(dugme("a, askıda"));
    expect(panel().getByText(/^Yeni tur başlamıyor\./)).toBeTruthy();
    await userEvent.click(panel().getByRole("button", { name: "Sürdür" }));
    expect(onSurdur).toHaveBeenCalledOnce();
  });
});

describe("what moves", () => {
  const CALISAN = [ajan("a", { durum: "calisiyor" })];
  let kareIste: ReturnType<typeof vi.spyOn>;
  let gizli = false;

  beforeEach(() => {
    vi.useFakeTimers();
    gizli = false;
    vi.spyOn(document, "hidden", "get").mockImplementation(() => gizli);
    kareIste = vi.spyOn(window, "requestAnimationFrame");
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  const gecenKare = (ms: number) => {
    kareIste.mockClear();
    act(() => {
      vi.advanceTimersByTime(ms);
    });
    return kareIste.mock.calls.length;
  };
  const gorunurluk = (gorunur: boolean) => {
    gizli = !gorunur;
    document.dispatchEvent(new Event("visibilitychange"));
  };

  it("goes on while an agent works and stops when the window is hidden", () => {
    azHareketIste(false);
    render(harita(CALISAN));
    gecenKare(5_000);
    expect(gecenKare(5_000)).toBeGreaterThan(20);

    gorunurluk(false);
    expect(gecenKare(30_000)).toBe(0);
    gorunurluk(true);
    expect(gecenKare(5_000)).toBeGreaterThan(20);
  });

  it("stops when every agent rests", () => {
    azHareketIste(false);
    render(harita([ajan("a"), ajan("b", { durum: "askida" })]));
    gecenKare(5_000);

    expect(gecenKare(30_000)).toBe(0);
  });

  it("moves for work on its way between agents, but not while everything is stopped", () => {
    azHareketIste(false);
    const kenarlar: Kenar[] = [{ kimden: "a", kime: "b", tur: "devir", sayi: 1, hal: "yolda" }];
    const { rerender } = render(harita([ajan("a"), ajan("b")], { kenarlar }));
    gecenKare(5_000);
    expect(gecenKare(5_000)).toBeGreaterThan(20);

    rerender(harita([ajan("a"), ajan("b")], { kenarlar, durduruldu: true }));
    gecenKare(1_000);
    expect(gecenKare(30_000)).toBe(0);
  });

  it("stands still when the system asks for less motion, until the user starts it", () => {
    render(harita(CALISAN));
    gecenKare(1_000);
    expect(gecenKare(30_000)).toBe(0);

    act(() => dugme("Hareketi başlat").click());
    expect(gecenKare(5_000)).toBeGreaterThan(20);
    act(() => dugme("Hareketi durdur").click());
    gecenKare(1_000);
    expect(gecenKare(30_000)).toBe(0);
  });

  it("asks for no frame after the map is gone", () => {
    azHareketIste(false);
    const { unmount } = render(harita(CALISAN));
    gecenKare(1_000);
    unmount();

    expect(gecenKare(30_000)).toBe(0);
  });
});

describe("the map's colours", () => {
  it("are the theme's, and follow it when it changes", async () => {
    const cizilenler: string[] = [];
    const ctx = new Proxy(
      {},
      {
        get: () => () => {},
        set: (_hedef, ad, deger) => {
          if (ad === "fillStyle" || ad === "strokeStyle") {
            cizilenler.push(String(deger));
          }
          return true;
        },
      },
    );
    vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue(ctx as never);
    const stil = document.createElement("style");
    stil.textContent = `
      [data-tema="bir"] .harita-sahne { --codex: teal; --accent: tomato; }
      [data-tema="iki"] .harita-sahne { --codex: navy; --accent: crimson; }`;
    document.head.append(stil);
    document.documentElement.dataset.tema = "bir";

    render(harita([ajan("a", { ajan: "codex", durum: "calisiyor" })]));
    await waitFor(() => expect(cizilenler).toContain("teal"));
    expect(cizilenler).toContain("tomato");

    cizilenler.length = 0;
    document.documentElement.dataset.tema = "iki";
    await waitFor(() => expect(cizilenler).toContain("navy"));
    expect(cizilenler).toContain("crimson");
    expect(cizilenler).not.toContain("teal");
    stil.remove();
    delete document.documentElement.dataset.tema;
  });
});

describe("the map in every language", () => {
  it.each(DILLER)("%s", (dil) => {
    render(<DilBaglami value={dil}>{harita(IKI_PROJE)}</DilBaglami>);

    expect(screen.getByRole("button", { name: ceviriler[dil].liste })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: `Uygulayıcı, ${ceviriler[dil].hapEki.izin}` }),
    ).toBeTruthy();
  });
});
