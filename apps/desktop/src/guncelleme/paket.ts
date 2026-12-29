import type { Dil } from "../dil/dil";
import type { GelenPaket } from "./kabuk";

const MB = 1_000_000;
const DAKIKA_SN = 60;
/** Before that the speed says nothing yet. */
const HIZ_ICIN_MS = 1_500;

/** How much has come, of a hundred; `null` while the size is not known. */
export function inenOran(paket: GelenPaket | null): number | null {
  return paket?.of ? Math.min((paket.bytes / paket.of) * 100, 100) : null;
}

export function inenYuzde(paket: GelenPaket | null, dil: Dil): string | null {
  const oran = inenOran(paket);
  return oran === null
    ? null
    : new Intl.NumberFormat(dil, { style: "percent" }).format(Math.floor(oran) / 100);
}

/** How large, how fast and how much longer, in the units of the user's language. */
export function inisSatiri(
  paket: GelenPaket,
  gecenMs: number,
  dil: Dil,
  kaldi: (sure: string) => string,
): string {
  const sayi = (deger: number, basamak: number) =>
    new Intl.NumberFormat(dil, { maximumFractionDigits: basamak }).format(deger);
  const birim = (deger: number, unit: string) =>
    new Intl.NumberFormat(dil, { style: "unit", unit, unitDisplay: "short" }).format(deger);
  const inen = sayi(paket.bytes / MB, 0);
  const parcalar = [paket.of === null ? `${inen} MB` : `${inen} / ${sayi(paket.of / MB, 0)} MB`];
  if (gecenMs >= HIZ_ICIN_MS) {
    const saniyede = (paket.bytes / gecenMs) * 1_000;
    parcalar.push(`${sayi(saniyede / MB, 1)} MB/s`);
    if (paket.of !== null && saniyede > 0) {
      const kalan = Math.ceil((paket.of - paket.bytes) / saniyede);
      parcalar.push(
        kaldi(
          kalan < DAKIKA_SN
            ? birim(kalan, "second")
            : birim(Math.ceil(kalan / DAKIKA_SN), "minute"),
        ),
      );
    }
  }
  return parcalar.join(" · ");
}
