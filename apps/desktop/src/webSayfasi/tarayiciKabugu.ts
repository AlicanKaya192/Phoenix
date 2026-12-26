// What stands in for the desktop shell in a tab of the user's browser: how
// the tab is let in, and what of the shell a page can do by itself.
import { DILLER, type Dil } from "../dil/dil";
import type { CekirdekBaglantisi } from "../protokol/istemci";
import { THEMES, type ThemeChoice } from "../tema/tema";
import type { Kabuk } from "../uygulama/kabuk";
import type { PencereIsi } from "./sekme";

/** As the core's door names them (`phoenixd/src/web_page`). */
const GIRIS = "/gir";
const TANIMA = "/tani";
const KONUSMA = "konus";

const ANAHTAR_KAYDI = "phoenix.sekme";
const YASAK = 403;

/** What the window put into the address for the tab it opens. */
export interface Davet {
  kod: string;
  dil: Dil | null;
  tema: ThemeChoice | null;
}

/** The address the window opens: what stands after `#` goes to no server. */
export function davetAdresi(url: string, dil: string, tema: string): string {
  return `${url}/${dil}/${tema}`;
}

export function davetiOku(hash: string): Davet | null {
  const [kod, dil, tema] = hash.replace(/^#/, "").split("/");
  return kod
    ? {
        kod,
        dil: DILLER.find((aday) => aday === dil) ?? null,
        tema: ([...THEMES, "sistem"] as const).find((aday) => aday === tema) ?? null,
      }
    : null;
}

export type SekmeHali = "iceride" | "disarida" | "kopuk";

interface Girdiler {
  port: number;
  /** It keeps the key for this tab alone, and only until the tab is closed. */
  depo: Pick<Storage, "getItem" | "setItem" | "removeItem">;
  sor: (yol: string, govde: string) => Promise<Response>;
  onHal: (hal: SekmeHali) => void;
}

/** Whether the tab is let in, asked again before each connection. */
export class SekmeGirisi {
  readonly #girdiler: Girdiler;

  constructor(girdiler: Girdiler) {
    this.#girdiler = girdiler;
  }

  /** Trades the code of the address for a key; without one an earlier key may still hold. */
  async gir(davet: Davet | null): Promise<void> {
    if (!davet) {
      return;
    }
    const cevap = await this.#girdiler.sor(GIRIS, davet.kod);
    if (cevap.ok) {
      const { key } = (await cevap.json()) as { key: string };
      this.#girdiler.depo.setItem(ANAHTAR_KAYDI, key);
    }
  }

  /** Never settles for a tab that was not let in: it has nothing to try again. */
  async baglanti(): Promise<CekirdekBaglantisi> {
    const { port, depo, sor, onHal } = this.#girdiler;
    const token = depo.getItem(ANAHTAR_KAYDI);
    if (token !== null) {
      let cevap: Response;
      try {
        cevap = await sor(TANIMA, token);
      } catch (hata) {
        onHal("kopuk");
        throw hata;
      }
      if (cevap.ok) {
        onHal("iceride");
        return { port, token, yol: KONUSMA };
      }
      if (cevap.status !== YASAK) {
        throw new Error(`the page's door answered with ${cevap.status}`);
      }
      depo.removeItem(ANAHTAR_KAYDI);
    }
    onHal("disarida");
    return new Promise(() => {});
  }
}

/** Opens only what the desktop shell would hand to the browser too. */
function yeniSekmedeAc(adres: string): void {
  const url = URL.canParse(adres) ? new URL(adres) : null;
  if (url?.protocol !== "https:") {
    throw new Error("only https addresses are opened");
  }
  window.open(url.href, "_blank", "noopener,noreferrer");
}

/** The shell of a tab. What the user would see at the computer only is left to the window. */
export function tarayiciKabugu(
  giris: Pick<SekmeGirisi, "baglanti">,
  penceredeYapilir: (neden: PencereIsi) => void,
): Kabuk {
  const hicbirSey = async () => {};
  return {
    cekirdekBaglantisi: () => giris.baglanti(),
    klasorSec: async () => {
      penceredeYapilir("kabuk");
      return null;
    },
    disaridaAc: async (adres) => yeniSekmedeAc(adres),
    girisTerminaliAc: async () => penceredeYapilir("kabuk"),
    // The window shows it on the user's profile already.
    discordDurumu: hicbirSey,
    // The browser draws the frame.
    pencereDurumu: async () => ({ kendiCercevesi: false, kaplamis: false }),
    pencereyiKucult: hicbirSey,
    pencereyiKapla: hicbirSey,
    pencereyiKapat: hicbirSey,
  };
}
