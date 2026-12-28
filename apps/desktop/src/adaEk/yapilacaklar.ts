import { useState } from "react";

export interface Yapilacak {
  kimlik: string;
  metin: string;
  bitti: boolean;
}

export const YAPILACAK_KAYDI = "phoenix.yapilacaklar";
export const EN_COK_YAPILACAK = 50;
const EN_UZUN = 200;

const yapilacakMi = (deger: unknown): deger is Yapilacak => {
  const biri = deger as Partial<Yapilacak> | null;
  return (
    typeof biri?.kimlik === "string" &&
    typeof biri.metin === "string" &&
    typeof biri.bitti === "boolean"
  );
};

/** The user's list; it stays on this computer, and no agent is told of it. */
export function kayitliYapilacaklar(depo: Pick<Storage, "getItem"> = localStorage): Yapilacak[] {
  try {
    const ham: unknown = JSON.parse(depo.getItem(YAPILACAK_KAYDI) ?? "[]");
    return Array.isArray(ham) ? ham.filter(yapilacakMi) : [];
  } catch {
    return [];
  }
}

/** With one more at its end; the same list where that is nothing, or the list is full. */
export function yapilacakEkle(
  liste: readonly Yapilacak[],
  metin: string,
  kimlik: string = crypto.randomUUID(),
): readonly Yapilacak[] {
  const yazilan = metin.replace(/\s+/g, " ").trim().slice(0, EN_UZUN);
  return yazilan === "" || liste.length >= EN_COK_YAPILACAK
    ? liste
    : [...liste, { kimlik, metin: yazilan, bitti: false }];
}

export function useYapilacaklar() {
  const [liste, setListe] = useState<readonly Yapilacak[]>(kayitliYapilacaklar);
  const yaz = (yeni: readonly Yapilacak[]) => {
    setListe(yeni);
    try {
      localStorage.setItem(YAPILACAK_KAYDI, JSON.stringify(yeni));
    } catch {
      // Without storage the list lasts until the window closes.
    }
  };
  return {
    liste,
    /** Whether it is on the list now. */
    ekle: (metin: string): boolean => {
      const yeni = yapilacakEkle(liste, metin);
      yaz(yeni);
      return yeni !== liste;
    },
    isaretle: (kimlik: string) =>
      yaz(liste.map((biri) => (biri.kimlik === kimlik ? { ...biri, bitti: !biri.bitti } : biri))),
    sil: (kimlik: string) => yaz(liste.filter((biri) => biri.kimlik !== kimlik)),
  };
}

export type Yapilacaklar = ReturnType<typeof useYapilacaklar>;
