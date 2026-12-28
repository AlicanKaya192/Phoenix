import { tarayiciAdimi } from "../ajanTarayicisi/adim";
import type { Event } from "../protokol/uretilen/Event";
import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";
import { komutMu } from "../sohbet/arac";
import { yerelAdresMi } from "./oge";

/** What of an agent's work on the web can be looked at beside the chat. */
export type WebIsi =
  /** A page a server on this computer gives. */
  | { tur: "yerel"; adres: string }
  /** The browser the agent goes about in itself. */
  | { tur: "tarayici" };

/** Colours of a terminal stand in the middle of an address too. */
// biome-ignore lint/suspicious/noControlCharactersInRegex: it is what a colour begins with
const RENK = /\u001b\[[\d;]*m/g;
const ADRES =
  /https?:\/\/(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1?\])(?::\d+)?[^\s"'`<>()[\]{}|\\]*/g;

/** The last page of this computer that `metin` names. */
export function sonYerelAdres(metin: string): string | null {
  const adresler = metin.replace(RENK, "").match(ADRES) ?? [];
  const son = adresler
    .map((adres) =>
      adres
        .replace(/[.,;:!?*]+$/, "")
        // A server that listens to everyone is reached at this computer's own name.
        .replace(/\/\/(?:0\.0\.0\.0|\[::\])/, "//localhost"),
    )
    .filter(yerelAdresMi)
    .at(-1);
  return son ?? null;
}

const komutu = (girdi: JsonValue): string =>
  typeof girdi === "object" && girdi !== null && !Array.isArray(girdi)
    ? String(girdi.command ?? "")
    : "";

/** The latest of it in these events. A file that only names an address opens nothing. */
export function webIsi(olaylar: readonly Event[]): WebIsi | null {
  const komutlar = new Set(
    olaylar.flatMap((olay) =>
      olay.type === "tool_started" && komutMu(olay.tool) ? [olay.tool_use_id] : [],
    ),
  );
  for (let sira = olaylar.length - 1; sira >= 0; sira -= 1) {
    const olay = olaylar[sira];
    let metin = "";
    if (olay?.type === "tool_started") {
      const adim = tarayiciAdimi(olay.tool, olay.input);
      if (adim && adim.eylem !== "close") {
        return { tur: "tarayici" };
      }
      metin = komutMu(olay.tool) ? komutu(olay.input) : "";
    } else if (olay?.type === "tool_finished" && komutlar.has(olay.tool_use_id)) {
      metin = olay.is_error ? "" : olay.output;
    } else if (olay?.type === "assistant_text") {
      metin = olay.text;
    }
    const adres = sonYerelAdres(metin);
    if (adres !== null) {
      return { tur: "yerel", adres };
    }
  }
  return null;
}

/** One page or browser is shown by itself once, however often the agent comes back to it. */
export function webAnahtari(oturum: string, is: WebIsi): string {
  return `${oturum} ${is.tur === "yerel" ? new URL(is.adres).origin : is.tur}`;
}

const TERCIH = "phoenix.webYandaAcilir";

/** Whether what an agent opens comes up beside the chat by itself. */
export function webKendiAcilir(depo: Pick<Storage, "getItem"> = localStorage): boolean {
  try {
    return depo.getItem(TERCIH) !== "hayir";
  } catch {
    // Storage can be turned off.
    return true;
  }
}

export function webTercihiniKaydet(
  acilir: boolean,
  depo: Pick<Storage, "setItem"> = localStorage,
): void {
  try {
    depo.setItem(TERCIH, acilir ? "evet" : "hayir");
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}
