import { useCallback, useEffect, useRef, useState } from "react";
import type { Istemci } from "../protokol/istemci";
import type { EkAyar } from "./ekAyar";
import type { EkHaberi, EkKabugu } from "./kabuk";

export interface Kopya {
  kimlik: number;
  /** `null` for what looks like a key: it is not kept. */
  metin: string | null;
  anMs: number;
}

export interface GelenBildirim {
  program: string;
  sayi: number;
  /** What the last one says, where the user wants to see it. */
  metin: string | null;
}

export const EN_COK_KOPYA = 20;
/** Long enough to be read at a glance. */
export const BILDIRIM_MS = 6_000;

/** The newest first; what is copied again only moves up. */
export function kopyaEkle(kopyalar: readonly Kopya[], yeni: Kopya): Kopya[] {
  const kalan = kopyalar.filter(({ metin }) => metin === null || metin !== yeni.metin);
  return [yeni, ...kalan].slice(0, EN_COK_KOPYA);
}

interface EklerSecenekleri {
  kabuk: EkKabugu | undefined;
  cekirdek: Pick<Istemci, "istek">;
  ayar: EkAyar;
  simdi: () => number;
}

/** What was copied and which program calls, for as long as Phoenix runs; nothing is written down. */
export function useEkler({ kabuk, cekirdek, ayar, simdi }: EklerSecenekleri) {
  const [kopyalar, setKopyalar] = useState<readonly Kopya[]>([]);
  const [bildirim, setBildirim] = useState<GelenBildirim | null>(null);
  const sira = useRef(0);
  const { pano, bildirimler, metniGizle } = ayar;
  const programlar = JSON.stringify(bildirimler ? ayar.programlar : []);

  const gelince = useRef((_haber: EkHaberi) => {});
  useEffect(() => {
    gelince.current = (haber) => {
      if (haber.told === "notified") {
        const { program, count, words } = haber;
        setBildirim((onceki) => ({
          program,
          sayi: count + (onceki?.program === program ? onceki.sayi : 0),
          metin: words,
        }));
        return;
      }
      sira.current += 1;
      const kopya = { kimlik: sira.current, anMs: simdi() };
      cekirdek
        .istek({ method: "hide_secrets", params: { text: haber.text } })
        // What nobody has looked through is taken for a key.
        .then((cevap) => cevap.type === "secrets_hidden" && cevap.count === 0)
        .catch(() => false)
        .then((temiz) =>
          setKopyalar((olanlar) =>
            kopyaEkle(olanlar, { ...kopya, metin: temiz ? haber.text : null }),
          ),
        );
    };
  });

  const izlendi = useRef(false);
  useEffect(() => {
    const istenen = { copies: pano, programs: JSON.parse(programlar), with_words: !metniGizle };
    const bos = !pano && istenen.programs.length === 0;
    if (!kabuk || (bos && !izlendi.current)) {
      return;
    }
    izlendi.current = true;
    kabuk
      .izle(istenen, (haber) => gelince.current(haber))
      .catch((hata: unknown) => {
        console.error("phoenix: the island cannot watch what else there is", hata);
      });
  }, [kabuk, pano, programlar, metniGizle]);

  // Turned off, it forgets what it had.
  useEffect(() => {
    if (!pano) {
      setKopyalar([]);
    }
  }, [pano]);

  useEffect(() => {
    if (bildirim) {
      const zaman = setTimeout(() => setBildirim(null), BILDIRIM_MS);
      return () => clearTimeout(zaman);
    }
  }, [bildirim]);

  return {
    kopyalar,
    bildirim: bildirimler ? bildirim : null,
    bildirimiKapat: useCallback(() => setBildirim(null), []),
    kopyala: async (metin: string) => {
      await kabuk?.kopyala(metin);
    },
    unut: (kimlik: number) =>
      setKopyalar((olanlar) => olanlar.filter((biri) => biri.kimlik !== kimlik)),
    hepsiniUnut: () => setKopyalar([]),
  };
}

export type Ekler = ReturnType<typeof useEkler>;
