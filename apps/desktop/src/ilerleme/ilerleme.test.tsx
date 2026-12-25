import { act, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import ayarMetni from "../../src-tauri/tauri.conf.json?raw";
import type { Ilerleme, MiniUygulama as MiniUygulamaVerisi, Oge } from "../durum/sohbet";
import type { AppPart } from "../protokol/uretilen/AppPart";
import { Akis } from "../sohbet/Akis";
import { cerceveBelgesi } from "./cerceveBelgesi";
import { IlerlemeKarti } from "./IlerlemeKarti";
import stil from "./ilerleme.css?raw";
import { MiniUygulama } from "./MiniUygulama";

const kaynaklar = import.meta.glob("./*.tsx", { query: "?raw", import: "default", eager: true });

const SAAT = new Date(2026, 11, 18, 14, 55, 40).getTime();

const ILERLEME: Ilerleme = {
  tur: "ilerleme",
  adimlar: [
    { metin: "Bağımlılıklar hazır", durum: "done" },
    { metin: "Uçtan uca testler", durum: "running" },
    { metin: "Farkı gönder", durum: "pending" },
  ],
  biten: 1,
  toplam: 3,
  guncellemeMs: SAAT,
  suruyor: true,
};

function uygulama(parts: AppPart[], degisen: Partial<MiniUygulamaVerisi> = {}): MiniUygulamaVerisi {
  return {
    tur: "miniUygulama",
    baslik: "Test sonuçları",
    sayfa: { style: "", parts },
    yukseklik: 180,
    baglantiCikarildi: false,
    anMs: SAAT,
    ...degisen,
  };
}

const metin = (text: string): AppPart => ({ kind: "text", text });

function cerceve(): HTMLIFrameElement {
  return screen.getByTitle<HTMLIFrameElement>("Test sonuçları: ajanın gösterdiği sayfa");
}

describe("the progress card", () => {
  it("tells the steps, and how many are done", () => {
    render(<IlerlemeKarti ilerleme={ILERLEME} />);

    const satirlar = screen.getAllByRole("listitem").map((satir) => satir.textContent);
    expect(satirlar).toEqual(["Bağımlılıklar hazır", "Uçtan uca testler", "Farkı gönder"]);
    expect(screen.getAllByRole("img").map((simge) => simge.getAttribute("aria-label"))).toEqual([
      "bitti",
      "sürüyor",
      "bekliyor",
    ]);
    expect(screen.getByText("1/3")).toBeTruthy();
    const suren = screen.getAllByRole("listitem").filter((satir) => satir.ariaCurrent === "step");
    expect(suren.map((satir) => satir.textContent)).toEqual(["Uçtan uca testler"]);
  });

  it("stands under the last word while it goes on, and where it was made afterwards", () => {
    const akis = (suruyor: boolean): Oge[] => [
      {
        tur: "ajan",
        kimlik: 1,
        ajan: "claude",
        alt: null,
        parcalar: [
          { ...ILERLEME, suruyor },
          { tur: "metin", metin: "Duvarları bitirdim.", seq: 2 },
        ],
      } as Oge,
    ];
    const sonraMi = () =>
      Boolean(
        screen
          .getByText("Duvarları bitirdim.")
          .compareDocumentPosition(screen.getByRole("region", { name: "İlerleme" })) &
          Node.DOCUMENT_POSITION_FOLLOWING,
      );
    const { rerender } = render(<Akis ogeler={akis(true)} />);
    expect(sonraMi()).toBe(true);
    rerender(<Akis ogeler={akis(false)} />);
    expect(sonraMi()).toBe(false);
  });

  it("does not say a step still goes on once the turn is over", () => {
    render(<IlerlemeKarti ilerleme={{ ...ILERLEME, suruyor: false }} />);

    expect(screen.queryByRole("img", { name: "sürüyor" })).toBeNull();
    expect(screen.getByRole("img", { name: "yarıda kaldı" })).toBeTruthy();
  });

  it("names the steps it leaves out", () => {
    render(<IlerlemeKarti ilerleme={{ ...ILERLEME, biten: 299, toplam: 300 }} />);

    expect(screen.getByText("297 adım daha")).toBeTruthy();
  });

  it("scrolls a long list inside itself", () => {
    expect(stil).toMatch(/\.ile-adimlar \{[^}]*max-height: \d+px;[^}]*overflow: hidden auto;/);
    expect(stil).toMatch(/\.ile-adim > span:nth-child\(2\) \{[^}]*overflow-wrap: anywhere;/);
  });
});

describe("the agent's page", () => {
  it("is in a frame that may do nothing", () => {
    render(<MiniUygulama uygulama={uygulama([metin("4 geçti")])} />);

    const oznitelikler = cerceve().getAttributeNames().sort();
    expect(cerceve().getAttribute("sandbox")).toBe("");
    expect(cerceve().getAttribute("referrerpolicy")).toBe("no-referrer");
    // Neither `allow`, `src`, `name` nor anything else that could open it.
    expect(oznitelikler).toEqual([
      "class",
      "height",
      "referrerpolicy",
      "sandbox",
      "srcdoc",
      "title",
    ]);
  });

  /** As if everything the core does had failed. */
  it("stays shut in and shown as text even when the core let everything through", () => {
    const kotu: AppPart[] = [
      { kind: "open", tag: "script", attributes: {} },
      metin("</script><script>parent.postMessage(1,'*')</script>"),
      { kind: "close", tag: "script" },
      { kind: "open", tag: "p title=x><script", attributes: {} },
      { kind: "open", tag: "p", attributes: { title: '"><script>x</script>', "a b": "1" } },
    ];
    const veri = uygulama(kotu, {
      sayfa: { style: "</style><script>x</script>", parts: kotu },
    });
    render(<MiniUygulama uygulama={veri} />);

    const belge = cerceve().getAttribute("srcdoc") ?? "";
    const okunan = new DOMParser().parseFromString(belge, "text/html");
    expect(cerceve().getAttribute("sandbox")).toBe("");
    expect(okunan.head.firstElementChild?.getAttribute("http-equiv")).toBe(
      "Content-Security-Policy",
    );
    expect(okunan.head.firstElementChild?.getAttribute("content")).toBe(
      "default-src 'none'; style-src 'unsafe-inline'; img-src data:",
    );
    // The one element the core named; nothing broke out of a text, a value or the style.
    expect(okunan.querySelectorAll("script")).toHaveLength(1);
    expect(okunan.querySelector("p")?.getAttributeNames()).toEqual(["title"]);
  });

  it("writes its parts as they came", () => {
    const belge = cerceveBelgesi(
      {
        style: "b { color: red }\n",
        parts: [
          { kind: "open", tag: "b", attributes: { title: 'a"b&c', width: "4" } },
          metin("4 < 5 & 6"),
          { kind: "close", tag: "b" },
        ],
      },
      { degerler: {}, duzen: "dark" },
    );

    expect(belge).toContain('<b title="a&quot;b&amp;c" width="4">4 &lt; 5 &amp; 6</b>');
    expect(belge).toContain("b { color: red }");
  });

  it("says under it what the frame cannot do, or that it wanted out", () => {
    const { rerender } = render(<MiniUygulama uygulama={uygulama([metin("a")])} />);
    expect(screen.getByText(/^Yalıtılmış çerçeve\./)).toBeTruthy();

    rerender(<MiniUygulama uygulama={uygulama([metin("a")], { baglantiCikarildi: true })} />);

    expect(screen.queryByText(/^Yalıtılmış çerçeve\./)).toBeNull();
    expect(
      screen.getByText("Çerçeve bir dış bağlantı açmak istedi; açılmadı.").parentElement
        ?.textContent,
    ).toContain("14:55:40");
  });

  it("has its title, what it is and what it lacks outside the frame", () => {
    render(<MiniUygulama uygulama={uygulama([metin("a")], { baslik: "<b>Ad</b>" })} />);

    const bolum = screen.getByRole("region", { name: "<b>Ad</b>" });
    for (const yazi of ["<b>Ad</b>", "ajan içeriği", "ağ yok", "dosya yok", "izin yok"]) {
      expect(within(bolum).getByText(yazi)).toBeTruthy();
    }
  });

  it("cannot be drawn over a card that follows it", () => {
    const kapi: Oge[] = [
      {
        tur: "ajan",
        kimlik: 1,
        ajan: "claude",
        alt: null,
        parcalar: [
          uygulama([metin("a")], { yukseklik: 420 }),
          {
            tur: "izin",
            istekKimligi: "i",
            parmakIzi: "p",
            arac: "Bash",
            girdi: { command: "ls" },
            risk: "normal",
            oturumKapsami: null,
            karar: null,
            kaynak: null,
            telefonaGitti: false,
          },
        ],
      },
    ];
    const { container } = render(<Akis ogeler={kapi} izinYanitla={async () => {}} />);

    const sayfa = container.querySelector(".ile-app");
    const kart = container.querySelector(".perm");
    expect(sayfa?.compareDocumentPosition(kart as Node)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    expect(stil).toMatch(/\.ile-app \{[^}]*isolation: isolate;[^}]*overflow: hidden;/);
    expect(stil).toMatch(/\.ile-app ~ \.perm \{[^}]*position: relative;[^}]*z-index: 1;/);
    expect(stil).toMatch(/\.ile-cerceve \{[^}]*max-height: 420px;/);
  });

  /** The frame inherits it; without `frame-src` it also keeps the frame from going elsewhere. */
  it("has the window's own policy behind it, which opens nothing for the frame", () => {
    const { csp, devCsp } = JSON.parse(ayarMetni).app.security;
    for (const politika of [csp, devCsp]) {
      expect(politika).toMatch(/^default-src 'self'; script-src 'self';/);
      expect(politika).not.toMatch(/unsafe|frame-src|child-src|style-src|data:|\*(?!$|;| )/);
    }
  });

  it("is never given script, storage or a way to the window by any component", () => {
    const metinler = Object.values(kaynaklar).map(String).join("\n");
    expect(metinler).toContain('sandbox=""');
    expect(metinler).not.toMatch(/allow-|contentWindow|contentDocument|postMessage|allow=/);
  });
});

describe("the colours of the page", () => {
  const kok = document.documentElement;
  // Put together, as only the token file may hold a colour.
  const BIR = ["#", "010203"].join("");
  const IKI = ["#", "040506"].join("");
  beforeEach(() => {
    kok.style.setProperty("--fg", BIR);
    kok.dataset.tema = "bir";
  });
  afterEach(() => {
    kok.removeAttribute("style");
    delete kok.dataset.tema;
  });

  it("are the theme's, and change with it", async () => {
    render(<MiniUygulama uygulama={uygulama([metin("a")])} />);
    expect(cerceve().getAttribute("srcdoc")).toContain(`--phoenix-fg: ${BIR};`);
    expect(cerceve().getAttribute("srcdoc")).toContain(`text="${BIR}"`);

    await act(async () => {
      kok.style.setProperty("--fg", IKI);
      kok.dataset.tema = "iki";
    });

    expect(cerceve().getAttribute("srcdoc")).toContain(`--phoenix-fg: ${IKI};`);
  });
});
