import type { BulunanSurum } from "./kabuk";
import type { Guncelleme, GuncellemeHali } from "./useGuncelleme";

const hicbirSey = () => {};

export const ORNEK_SURUM: BulunanSurum = {
  version: "0.4.0",
  notes: JSON.stringify({
    tr: [
      "Tur sürerken yazdığın mesajlar kuyrukta bekler",
      "Claude Code oturumları içe aktarılır, yalnızca okunur",
      "Yıkıcı komutlar ayrı uyarıyla sorulur",
    ],
    en: [
      "Messages you write during a turn wait in a queue",
      "Claude Code sessions are imported and only read",
      "Destructive commands are asked for with a warning of their own",
    ],
  }),
};

/** An update for the design-data mode and the tests. */
export function ornekGuncelleme(hal: GuncellemeHali, degisen?: Partial<Guncelleme>): Guncelleme {
  return {
    hal,
    surum: ORNEK_SURUM,
    denetim: "bos",
    sonDenetimMs: new Date(2026, 11, 17, 14, 20).getTime(),
    kendiligindenBakar: true,
    kendiligindenBak: hicbirSey,
    denetle: hicbirSey,
    yenidenDene: hicbirSey,
    indir: hicbirSey,
    vazgec: hicbirSey,
    arkadaSursun: hicbirSey,
    simdiKur: hicbirSey,
    ajanlariBekle: hicbirSey,
    kapat: hicbirSey,
    ...degisen,
  };
}
