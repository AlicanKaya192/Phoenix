import { createContext, useContext } from "react";
import { DilBaglami } from "../dil/dil";
import type { DevirSonucu } from "../durum/devir";
import { gunFarki } from "../durum/oturumlar";
import type { GidenDevir } from "../durum/sohbet";

/** What the handoff rows need from outside the chat they are in. */
export interface DevirIslevleri {
  /** `null` while the receiver's record is not here yet. */
  sonuc: (devir: GidenDevir) => DevirSonucu | null;
  /** The title of a session; `null` when it is not in the list. */
  baslik: (oturum: string) => string | null;
  onAc: (oturum: string) => void;
  onYenidenDevret: (devir: GidenDevir, not: string) => void;
  simdi: Date;
}

export const DevirBaglami = createContext<DevirIslevleri>({
  sonuc: () => null,
  baslik: () => null,
  onAc: () => {},
  onYenidenDevret: () => {},
  simdi: new Date(),
});

/** A moment as the rows write it: the time, with the day before it unless it is today. */
export function useZaman(): (an: Date) => string {
  return useZamanYazisi(useContext(DevirBaglami).simdi);
}

/** The same for what is drawn outside a chat. */
export function useZamanYazisi(simdi: Date): (an: Date) => string {
  const dil = useContext(DilBaglami);
  return (an) => {
    const saat = { hour: "2-digit", minute: "2-digit", hourCycle: "h23" } as const;
    const bicim =
      gunFarki(an, simdi) === 0 ? saat : ({ day: "numeric", month: "short", ...saat } as const);
    return new Intl.DateTimeFormat(dil, bicim).format(an);
  };
}
