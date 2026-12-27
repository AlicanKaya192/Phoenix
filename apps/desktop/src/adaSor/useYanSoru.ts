import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { kaldirildiginiBildir } from "../ada/sohbetteAc";
import { BILGISAYAR_GEREK, ISE_AIT, ONA_DEGIL, PROJE } from "../durum/yanSozler";
import type { OturumOlaylari } from "../oda/odaDurumu";
import type { Istemci } from "../protokol/istemci";
import type { Event } from "../protokol/uretilen/Event";
import { butunYanitlar, type SorulanOturum, turSuruyorMu } from "./useAdaSor";

/** What came of something the user said while the work went on. */
export type YanSonuc =
  | { tur: "cevap"; soru: string; metin: string }
  /** It is about the work after all, and belongs to the agent at it. */
  | { tur: "ise"; soru: string }
  /** It is a project of its own, and gets a chat of its own. */
  | { tur: "proje"; soru: string }
  /** It needs the windows of other programs, and that is switched off. */
  | { tur: "bilgisayar"; soru: string }
  | { tur: "hic" };

export function yanSonucu(soru: string, yanit: string): YanSonuc {
  const metin = yanit.trim();
  if (metin.startsWith(ISE_AIT)) {
    return { tur: "ise", soru };
  }
  if (metin.startsWith(PROJE)) {
    return { tur: "proje", soru };
  }
  if (metin.startsWith(BILGISAYAR_GEREK)) {
    return { tur: "bilgisayar", soru };
  }
  return metin === "" || metin.startsWith(ONA_DEGIL)
    ? { tur: "hic" }
    : { tur: "cevap", soru, metin };
}

/** The work that goes on meanwhile. */
export interface SurenIs {
  /** Another one whenever the user begins something new. */
  sira: number;
  /** What the user asked for. */
  soz: string;
}

interface YanSoruGirdisi {
  cekirdek: Pick<Istemci, "istek">;
  olaylar: OturumOlaylari;
  is: SurenIs | null;
  /** `aside` is for the agent alone. */
  baslat: (istem: string, surenIs: string, aside?: string) => Promise<SorulanOturum | null>;
  /** What can be made good again is done there without asking. */
  sormadan: boolean;
}

const YOK: readonly Event[] = [];

/** Answers what has nothing to do with the work that goes on, in a chat of its own beside it. */
export function useYanSoru({ cekirdek, olaylar, is, baslat, sormadan }: YanSoruGirdisi) {
  const [oturum, setOturum] = useState<(SorulanOturum & { is: number }) | null>(null);
  /** Said, and not yet with the agent. */
  const [yolda, setYolda] = useState<readonly string[]>([]);
  /** So many messages the chat was given. */
  const [verilen, setVerilen] = useState(0);
  /** Every message goes after the one before. */
  const kuyruk = useRef(Promise.resolve());
  const simdiki = useRef(oturum);

  const guncel = useRef({ is, baslat, sormadan });
  useEffect(() => {
    guncel.current = { is, baslat, sormadan };
  });

  const sor = useCallback(
    (metin: string, aside?: string) => {
      setYolda((onceki) => [...onceki, metin]);
      const gonder = async () => {
        const { is, baslat, sormadan } = guncel.current;
        if (simdiki.current && simdiki.current.is === (is?.sira ?? 0)) {
          await cekirdek.istek({
            method: "send_message",
            params: {
              session_id: simdiki.current.kimlik,
              text: metin,
              delivery: "queue",
              ...(aside && { spoken: { goes_ahead: sormadan, aside } }),
            },
          });
          setVerilen((kac) => kac + 1);
          return;
        }
        const yeni = await baslat(metin, is?.soz ?? "", aside);
        simdiki.current = yeni && { ...yeni, is: is?.sira ?? 0 };
        setOturum(simdiki.current);
        setVerilen(yeni ? 1 : 0);
      };
      kuyruk.current = kuyruk.current
        .then(gonder)
        .catch((hata: unknown) => {
          console.error("phoenix: what was said beside the work did not go", hata);
        })
        .finally(() => setYolda(([, ...kalan]) => kalan));
    },
    [cekirdek],
  );

  const kayitlar = oturum ? (olaylar.get(oturum.kimlik) ?? YOK) : YOK;
  const yanitlar = useMemo(
    () => (oturum ? butunYanitlar(kayitlar, oturum.ajan) : []),
    [oturum, kayitlar],
  );
  const calisir = turSuruyorMu(kayitlar);
  const kapandi = kayitlar.at(-1)?.type === "session_ended";
  const sonuclar: readonly YanSonuc[] = useMemo(
    () =>
      yanitlar
        .slice(0, calisir ? -1 : undefined)
        .map(({ soru, yanit, sonuc }) => yanSonucu(soru, yanit.slice(sonuc))),
    [yanitlar, calisir],
  );
  const suruyor = calisir || (yanitlar.length < verilen && !kapandi);

  return {
    sor,
    oturum: oturum?.kimlik ?? null,
    /** The last thing said that the agent does not have yet. */
    yolda: yolda.at(-1) ?? null,
    suruyor,
    /** What was asked last. */
    soru: yanitlar.at(-1)?.soru ?? null,
    /** What came of each, in the order it was said. */
    sonuclar,
    durdur: () => {
      if (oturum && suruyor) {
        cekirdek
          .istek({ method: "stop_session", params: { session_id: oturum.kimlik } })
          .catch((hata: unknown) => {
            console.error("phoenix: the answer beside the work could not be stopped", hata);
          });
      }
    },
    /** Takes the chat off the list; nothing was answered in it. */
    kaldir: () => {
      if (oturum) {
        cekirdek
          .istek({ method: "remove_session", params: { session_id: oturum.kimlik } })
          .then(() => kaldirildiginiBildir(oturum.kimlik))
          .catch((hata: unknown) => {
            console.error("phoenix: a chat without an answer stays on the list", hata);
          });
      }
    },
  };
}

export type YanSoru = ReturnType<typeof useYanSoru>;
