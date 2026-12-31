import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { DILLER, type Dil, DilBaglami, dilSec } from "./dil";

const KAYIT_ANAHTARI = "phoenix.dil";

declare global {
  interface Window {
    /** The language picked in the installer; the shell sets it before the page runs. */
    __PHOENIX_DIL__?: string;
  }
}

const bilinen = (ad: string | null | undefined) => DILLER.find((dil) => dil === ad);

/** The language the user picked, here or else in the installer; the system's own without that. */
export function baslangicDili(
  sistemDilleri: readonly string[],
  depo: Pick<Storage, "getItem"> = localStorage,
): Dil {
  let kayitli: string | null = null;
  try {
    kayitli = depo.getItem(KAYIT_ANAHTARI);
  } catch {
    // Storage can be turned off; the other two still work.
  }
  return bilinen(kayitli) ?? bilinen(window.__PHOENIX_DIL__) ?? dilSec(sistemDilleri);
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
