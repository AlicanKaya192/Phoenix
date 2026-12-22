import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { DILLER, type Dil, DilBaglami, dilSec } from "./dil";

const KAYIT_ANAHTARI = "phoenix.dil";

/** The language the user picked; the system's own when they picked none. */
export function baslangicDili(
  sistemDilleri: readonly string[],
  depo: Pick<Storage, "getItem"> = localStorage,
): Dil {
  try {
    const kayitli = depo.getItem(KAYIT_ANAHTARI);
    return DILLER.find((dil) => dil === kayitli) ?? dilSec(sistemDilleri);
  } catch {
    // Storage can be turned off; the system's language still works.
    return dilSec(sistemDilleri);
  }
}

function kaydet(dil: Dil): void {
  try {
    localStorage.setItem(KAYIT_ANAHTARI, dil);
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}

const DegistirBaglami = createContext<(dil: Dil) => void>(() => {});

/** The language the interface shows and how to change it. */
export function useDilSecimi(): [dil: Dil, degistir: (dil: Dil) => void] {
  return [useContext(DilBaglami), useContext(DegistirBaglami)];
}

/** Shows everything under it in one language, which the user can change at any time. */
export function DilSaglayici({ ilkDil, children }: { ilkDil: Dil; children: ReactNode }) {
  const [dil, setDil] = useState(ilkDil);
  // Screen readers and hyphenation follow the page's language.
  useEffect(() => {
    document.documentElement.lang = dil;
  }, [dil]);
  const degistir = (yeni: Dil) => {
    setDil(yeni);
    kaydet(yeni);
  };
  return (
    <DegistirBaglami value={degistir}>
      <DilBaglami value={dil}>{children}</DilBaglami>
    </DegistirBaglami>
  );
}
