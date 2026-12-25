import { useEffect, useRef } from "react";
import type { AdaIcerigi } from "./adaIcerigi";
import { gorunuyorMu } from "./sesliSohbetKaydi";

export type HaberTuru = "bitti" | "izin" | "cevap" | "hata";

interface SesliHaberGirdisi {
  icerik: AdaIcerigi;
  /** The chats whose answers are said anyway. */
  konusulan: readonly (string | null)[];
  /** Whether the user began it by voice, and so waits to hear of it. */
  sesleMi: (oturum: string) => boolean;
  /** The user wants to hear of every chat. */
  hepsi: boolean;
  soyle: (tur: HaberTuru, baslik: string) => void;
}

const baslikli = (icerik: AdaIcerigi) => ("baslik" in icerik ? icerik.baslik : "");

/** Says once what became of a chat that nobody hears or sees. */
export function useSesliHaber({
  icerik,
  konusulan,
  sesleMi,
  hepsi,
  soyle,
}: SesliHaberGirdisi): void {
  const { tur } = icerik;
  const haberli = tur === "bitti" || tur === "izin" || tur === "cevap" || tur === "hata";
  const oturum = haberli ? icerik.oturum : null;
  // The same chat may ask for another permission right after the first.
  const kimlik = haberli ? `${tur} ${oturum} ${tur === "izin" ? icerik.istek.kimlik : ""}` : null;
  const guncel = useRef(() => {});
  useEffect(() => {
    guncel.current = () => {
      if (!haberli || oturum === null || konusulan.includes(oturum) || gorunuyorMu(oturum)) {
        return;
      }
      if (hepsi || sesleMi(oturum)) {
        soyle(tur, baslikli(icerik));
      }
    };
  });
  useEffect(() => {
    if (kimlik !== null) {
      guncel.current();
    }
  }, [kimlik]);
}
