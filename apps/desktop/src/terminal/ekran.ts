import { FitAddon } from "@xterm/addon-fit";
import { type ITheme, Terminal } from "@xterm/xterm";
import "@xterm/xterm/css/xterm.css";
import { watchTheme } from "../tema/tema";
import type { TerminalBoyutu } from "./kabuk";

export interface EkranOlaylari {
  yazildi: (metin: string) => void;
  boyutlandi: (boyut: TerminalBoyutu) => void;
  secildi: (metin: string) => void;
  /** The name a program gives the window it runs in. */
  adlandi: (ad: string) => void;
  baglantiAc: (adres: string) => void;
}

/** Draws one terminal. It keeps what was shown while it stands nowhere. */
export interface TerminalEkrani {
  yerlestir: (yer: HTMLElement) => void;
  /** Fills its place; answers how many letters fit. */
  sigdir: () => TerminalBoyutu;
  goster: (bayt: Uint8Array, cizildi: () => void) => void;
  secimiBirak: () => void;
  odaklan: () => void;
  kapat: () => void;
}

const YAZI_BOYU = 12.5;
const SATIR_ARASI = 1.35;
const GERIYE_SATIR = 5_000;
/** WCAG's for text; programs pick their colours for a black or a white window. */
const EN_AZ_KARSITLIK = 4.5;
/** The first pseudo console that moves the lines itself when it is resized. */
const KENDI_KAYDIRAN_KONSOL = 21_376;

/** The terminal's sixteen colours out of the theme's own. */
function renkler(): ITheme {
  const stil = getComputedStyle(document.documentElement);
  const renk = (ad: string) => stil.getPropertyValue(ad).trim() || undefined;
  const [kirmizi, yesil, sari] = [renk("--err"), renk("--ok"), renk("--warn")];
  const [mavi, mor, turkuaz] = [renk("--gemini"), renk("--local"), renk("--codex")];
  return {
    background: renk("--side"),
    foreground: renk("--fg"),
    cursor: renk("--accent"),
    cursorAccent: renk("--side"),
    selectionBackground: renk("--line"),
    black: renk("--raised"),
    brightBlack: renk("--faint"),
    white: renk("--muted"),
    brightWhite: renk("--fg"),
    red: kirmizi,
    brightRed: kirmizi,
    green: yesil,
    brightGreen: yesil,
    yellow: sari,
    brightYellow: sari,
    blue: mavi,
    brightBlue: mavi,
    magenta: mor,
    brightMagenta: mor,
    cyan: turkuaz,
    brightCyan: turkuaz,
  };
}

/**
 * The page's document, whose `style` elements are style sheets instead. The terminal writes
 * its rules into such elements, and the window's content policy takes none from a page.
 */
function kurallariTutanBelge(): { belge: Document; birak: () => void } {
  const levhalar = new Set<CSSStyleSheet>();
  const stilOgesi = () => {
    // A `style` without a rule in it would be reported as refused, too.
    const oge = document.createElement("template");
    const levha = new CSSStyleSheet();
    levhalar.add(levha);
    document.adoptedStyleSheets = [...document.adoptedStyleSheets, levha];
    Object.defineProperty(oge, "textContent", { set: (metin: string) => levha.replaceSync(metin) });
    return oge;
  };
  const belge = new Proxy(document, {
    get(hedef, ad) {
      if (ad === "createElement") {
        return (etiket: string) => (etiket === "style" ? stilOgesi() : hedef.createElement(etiket));
      }
      const deger: unknown = Reflect.get(hedef, ad, hedef);
      return typeof deger === "function" ? deger.bind(hedef) : deger;
    },
  });
  return {
    belge,
    birak: () => {
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(
        (levha) => !levhalar.has(levha),
      );
    },
  };
}

/** Whether the page takes the key, and not the program in the terminal. */
export function sayfaninTusu(olay: KeyboardEvent, secimVar: boolean): boolean {
  if (!olay.ctrlKey || olay.altKey) {
    return false;
  }
  const tus = olay.key.toLowerCase();
  // Phoenix's own shortcuts; no program is asked for these.
  return olay.shiftKey || tus === "v" || (tus === "c" && secimVar);
}

export function ekranAc(ad: string, olaylar: EkranOlaylari): TerminalEkrani {
  const { belge, birak } = kurallariTutanBelge();
  const terminal = new Terminal({
    allowProposedApi: false,
    cursorBlink: document.documentElement.dataset.hareket === "tam",
    documentOverride: belge,
    fontFamily: getComputedStyle(document.documentElement).getPropertyValue("--kod-yazi").trim(),
    fontSize: YAZI_BOYU,
    lineHeight: SATIR_ARASI,
    linkHandler: { activate: (_olay, adres) => olaylar.baglantiAc(adres) },
    minimumContrastRatio: EN_AZ_KARSITLIK,
    scrollback: GERIYE_SATIR,
    theme: renkler(),
    ...(navigator.userAgent.includes("Windows") && {
      windowsPty: { backend: "conpty", buildNumber: KENDI_KAYDIRAN_KONSOL } as const,
    }),
  });
  const sigdirici = new FitAddon();
  terminal.loadAddon(sigdirici);
  terminal.onData(olaylar.yazildi);
  terminal.onResize(({ cols, rows }) => olaylar.boyutlandi({ columns: cols, rows }));
  terminal.onSelectionChange(() => olaylar.secildi(terminal.getSelection()));
  terminal.onTitleChange(olaylar.adlandi);
  terminal.attachCustomKeyEventHandler((olay) => {
    if (!sayfaninTusu(olay, terminal.hasSelection())) {
      return true;
    }
    if (olay.type === "keydown" && olay.key.toLowerCase() === "c" && terminal.hasSelection()) {
      olay.preventDefault();
      void navigator.clipboard.writeText(terminal.getSelection());
      terminal.clearSelection();
    }
    return false;
  });
  const temayiBirak = watchTheme(() => {
    terminal.options.theme = renkler();
  });
  const kutu = document.createElement("div");
  kutu.className = "trm-ekran";

  return {
    yerlestir: (yer) => {
      yer.append(kutu);
      if (!terminal.element) {
        terminal.open(kutu);
        terminal.textarea?.setAttribute("aria-label", ad);
      }
    },
    sigdir: () => {
      sigdirici.fit();
      return { columns: terminal.cols, rows: terminal.rows };
    },
    goster: (bayt, cizildi) => terminal.write(bayt, cizildi),
    secimiBirak: () => terminal.clearSelection(),
    odaklan: () => terminal.focus(),
    kapat: () => {
      temayiBirak();
      terminal.dispose();
      kutu.remove();
      birak();
    },
  };
}
