import type { Dil } from "../dil/dil";
import type { HemenIstek, HemenSonuc } from "./anlikEmir";
import type { KARSILIKLAR } from "./karsiliklar";
import type { ceviriler } from "./metinler";
import type { SesliDil } from "./sesliAyari";

type AnlikMetinleri = (typeof ceviriler)[Dil]["anlik"];

/** What the island shows of something that was done; `null` where an agent may know better. */
export function anlikYazisi(
  istek: HemenIstek,
  sonuc: HemenSonuc,
  m: AnlikMetinleri,
): string | null {
  switch (sonuc.told) {
    case "loudness":
      return m.ses(sonuc.percent);
    case "brightness":
      return m.parlaklik(sonuc.percent);
    case "battery":
      return m.pil(sonuc.percent, sonuc.is_charging);
    case "opened":
      return m.aciliyor(sonuc.name);
    case "muted":
      return m.sessiz;
    case "nothing_plays":
      return istek.do === "play" ? null : m.calanYok;
    case "done":
      return "address" in istek && istek.address
        ? m.aciliyor(new URL(istek.address).hostname.replace(/^www\./, ""))
        : yapildi(istek.do, m);
    default:
      return null;
  }
}

const yapildi = (istek: HemenIstek["do"], m: AnlikMetinleri): string =>
  istek === "play" || istek === "pause" || istek === "next" || istek === "previous"
    ? m[istek]
    : istek === "screenshot"
      ? m.goruntu
      : m.tamam;

/** What is said of it; `null` where the user hears or sees it anyway. */
export function anlikSesi(
  istek: HemenIstek,
  sonuc: HemenSonuc,
  soz: (typeof KARSILIKLAR)[SesliDil],
): string | null {
  switch (sonuc.told) {
    case "loudness":
      return soz.sesDuzeyi(sonuc.percent);
    case "brightness":
      return soz.parlaklik(sonuc.percent);
    case "battery":
      return soz.pil(sonuc.percent, sonuc.is_charging);
    case "opened":
      return soz.aciyorum;
    case "nothing_plays":
      return soz.calanYok;
    case "done":
      return "address" in istek && istek.address ? soz.aciyorum : null;
    default:
      return null;
  }
}
