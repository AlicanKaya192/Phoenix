import type { Istemci } from "../protokol/istemci";
import type { BeceriKaynagi, KurulumIslevleri } from "./kurulumDurumu";

/** What the cards of the session `oturum` ask of the core. */
export function kurulumIslevleri(
  cekirdek: Pick<Istemci, "istek">,
  oturum: string,
): KurulumIslevleri {
  const kart = (oneriKimligi: string, fingerprint: string) => ({
    session_id: oturum,
    suggestion_id: oneriKimligi,
    fingerprint,
  });
  // The list stands for itself once there is one; before that only the address was shown.
  const gorulen = ({ bulunan, adresIzi }: BeceriKaynagi) => bulunan?.parmakIzi ?? adresIzi;
  return {
    cekirdek,
    ajaniYanitla: async (oneri, secim) => {
      const cevap = await cekirdek.istek({
        method: "answer_agent_suggestion",
        params: {
          ...kart(oneri.oneriKimligi, oneri.parmakIzi),
          add: secim !== null,
          ...(secim && { choice: secim }),
        },
      });
      return cevap.type === "agent_suggestion_answered" ? cevap.adding : null;
    },
    adreseBak: async (kaynak) => {
      await cekirdek.istek({
        method: "look_at_skill_source",
        params: kart(kaynak.oneriKimligi, kaynak.adresIzi),
      });
    },
    becerileriEkle: async (kaynak, ids) => {
      const cevap = await cekirdek.istek({
        method: "answer_skill_source",
        params: { ...kart(kaynak.oneriKimligi, gorulen(kaynak)), ids },
      });
      return cevap.type === "skill_source_answered" ? cevap.refused : [];
    },
  };
}
