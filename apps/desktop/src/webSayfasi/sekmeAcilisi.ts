import { dilAyarla } from "../dil/DilSaglayici";
import { saveThemeChoice } from "../tema/tema";
import { type Davet, davetiOku } from "./tarayiciKabugu";

/** Asks the door the page came from; the browser says by itself whose page asks. */
export function webSor(yol: string, govde: string): Promise<Response> {
  return fetch(yol, { method: "POST", body: govde, cache: "no-store" });
}

/**
 * Takes the invitation out of the address, so that it is in no history, and
 * takes over the look the user has in the window.
 */
export function davetiAl(
  adres: Pick<Location, "hash" | "pathname">,
  gecmis: Pick<History, "replaceState">,
): Davet | null {
  const davet = davetiOku(adres.hash);
  gecmis.replaceState(null, "", adres.pathname);
  if (davet?.dil) {
    dilAyarla(davet.dil);
  }
  if (davet?.tema) {
    saveThemeChoice(davet.tema);
  }
  return davet;
}
