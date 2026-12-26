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

export function dilAyarla(dil: Dil): void {
  try {
    localStorage.setItem(KAYIT_ANAHTARI, dil);
  } catch {
    // Without storage the choice lasts until the window closes.
  }
}

function sayfaDiliniYaz(dil: Dil): void {
  document.documentElement.lang = dil;
}

const DegistirBaglami = createContext<(dil: Dil) => void>(() => {});

/** The language the interface shows and how to change it. */
export function useDilSecimi(): [dil: Dil, degistir: (dil: Dil) => void] {
  return [useContext(DilBaglami), useContext(DegistirBaglami)];
}

/** Shows everything under it in one language, which the user can change at any time. */
export function DilSaglayici({ ilkDil, children }: { ilkDil: Dil; children: ReactNode }) {
  const [dil, setDil] = useState(ilkDil);
  // Screen readers and hyphenation follow the page's language, and so does the name of a
  // local model (ortak/ajanlar.ts): it is set before anything is drawn in the new language.
  useState(() => sayfaDiliniYaz(ilkDil));
  useEffect(() => sayfaDiliniYaz(dil), [dil]);
  const degistir = (yeni: Dil) => {
    sayfaDiliniYaz(yeni);
    setDil(yeni);
    dilAyarla(yeni);
  };
  return (
    <DegistirBaglami value={degistir}>
      <DilBaglami value={dil}>{children}</DilBaglami>
    </DegistirBaglami>
  );
}
