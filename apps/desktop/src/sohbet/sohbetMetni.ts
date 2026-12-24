import { sohbetDurumu } from "../durum/sohbet";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import type { Event } from "../protokol/uretilen/Event";

/** The words of a chat as Markdown, without what the agent did between them. */
export function sohbetMetni(olaylar: readonly Event[], ajan: AjanTuru, sen: string): string {
  return sohbetDurumu(olaylar, ajan)
    .ogeler.flatMap((oge) => {
      if (oge.tur === "kullanici") {
        return [`**${sen}:** ${oge.metin}`];
      }
      if (oge.tur !== "ajan") {
        return [];
      }
      const metin = oge.parcalar.flatMap((parca) => (parca.tur === "metin" ? [parca.metin] : []));
      return metin.length > 0 ? [`**${AJAN_ADLARI[ajan].ad}:** ${metin.join("\n\n")}`] : [];
    })
    .join("\n\n");
}
