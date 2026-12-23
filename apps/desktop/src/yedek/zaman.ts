import { useContext } from "react";
import { DilBaglami } from "../dil/dil";
import { gunFarki } from "../durum/oturumlar";
import { useTarihMetni } from "../uygulama/tarihMetni";

/** A moment with its hour however old it is: two backups of one day differ by nothing else. */
export function useYedekZamani(simdi: Date): (ms: number) => string {
  const dil = useContext(DilBaglami);
  const yakin = useTarihMetni(simdi);
  return (ms) => {
    const an = new Date(ms);
    if (gunFarki(an, simdi) <= 1) {
      return yakin(ms);
    }
    return new Intl.DateTimeFormat(dil, {
      day: "numeric",
      month: "long",
      year: an.getFullYear() === simdi.getFullYear() ? undefined : "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    }).format(an);
  };
}

/** The same inside a sentence or after a dot. */
export function useKucukZaman(simdi: Date): (ms: number) => string {
  const dil = useContext(DilBaglami);
  const zaman = useYedekZamani(simdi);
  return (ms) => {
    const metin = zaman(ms);
    return metin.charAt(0).toLocaleLowerCase(dil) + metin.slice(1);
  };
}
