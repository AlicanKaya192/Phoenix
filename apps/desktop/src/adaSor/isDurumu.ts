import { type AdaAdimi, sonAdimlar, sonTur, surenAdim } from "../ada/adimlar";
import type { Event } from "../protokol/uretilen/Event";

/** The core keeps no more than 2,000 letters of what is said beside a message. */
const EN_UZUN_SOZ = 160;
const ADIM_SAYISI = 5;

const NE_YAPAR: Record<AdaAdimi["tur"], string> = {
  yaz: "writes",
  komut: "runs a command",
  oku: "reads",
  ara: "searches in",
  web: "looks on the web",
  bilgisayar: "works in the window",
  baska: "uses",
  test: "runs the tests",
  kur: "installs a package",
  surum: "works with git",
  derle: "builds it",
  betik: "runs a script",
  bak: "looks at files",
};

const kisa = (metin: string) => {
  const tek = metin.replace(/\s+/g, " ").trim();
  return tek.length > EN_UZUN_SOZ ? `${tek.slice(0, EN_UZUN_SOZ)}…` : tek;
};

/**
 * How the work stands, for the agent beside it: whoever asks "are you at it?" is not to wait until
 * the one at work has a moment. `null` while there is nothing to tell.
 */
export function isinDurumu(olaylar: readonly Event[], simdiMs: number): string | null {
  const tur = sonTur(olaylar);
  const [ilk] = tur;
  if (!ilk) {
    return null;
  }
  const dakika = Math.floor((simdiMs - ilk.at_ms) / 60_000);
  const adim = surenAdim(olaylar);
  const adimlar = sonAdimlar(olaylar, null).slice(-ADIM_SAYISI);
  const soz = tur.filter((olay) => olay.type === "assistant_text").at(-1);
  return [
    "How the other work stands right now:",
    dakika < 1 ? "it began less than a minute ago." : `it goes on for ${dakika} min.`,
    adim && `Of its own list it is at ${adim.sira} of ${adim.toplam}: "${kisa(adim.metin)}".`,
    adimlar.length > 0 &&
      `Its last steps, the newest last: ${adimlar
        .map(
          ({ tur, ne, biter }) =>
            `${NE_YAPAR[tur]}${ne ? ` "${kisa(ne)}"` : ""}${biter ? "" : " (at it now)"}`,
        )
        .join("; ")}.`,
    // Between two steps it thinks, or writes a long file nobody sees until it is whole.
    adimlar.every(({ biter }) => biter) && "Right now it thinks or writes the next one.",
    soz?.type === "assistant_text" && `It last said: "${kisa(soz.text)}".`,
  ]
    .filter(Boolean)
    .join(" ");
}
