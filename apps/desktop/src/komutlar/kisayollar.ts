import { createContext, useContext } from "react";
import { DilBaglami } from "../dil/dil";
import { type Kisayollar, type KisayolSonucu, kullanilanKisayollar } from "./kisayolAyari";
import type { KomutKimligi } from "./komutlar";
import { useKomutMetinleri } from "./metinler";
import { type Kisayol, kisayolMetni } from "./tus";

export interface KisayolSecimi {
  kisayollar: Kisayollar;
  /** Gives a command new keys, unless they cannot be a shortcut or another command has them. */
  degistir: (kimlik: KomutKimligi, kisayol: Kisayol) => KisayolSonucu;
  kaldir: (kimlik: KomutKimligi) => void;
  /** `null` where the command has no default. */
  sifirla: (kimlik: KomutKimligi) => KisayolSonucu | null;
}

/** Without a provider, as in the design-data mode, the defaults are shown and nothing changes. */
export const KisayolBaglami = createContext<KisayolSecimi>({
  kisayollar: kullanilanKisayollar({}),
  degistir: (_, kisayol) => ({ kisayol }),
  kaldir: () => {},
  sifirla: () => null,
});

/** Writes keys one by one in the interface's language. */
export function useKisayolYazimi(): (kisayol: Kisayol | null) => string[] {
  const { tuslar } = useKomutMetinleri();
  const dil = useContext(DilBaglami);
  return (kisayol) => (kisayol ? kisayolMetni(kisayol, tuslar, dil) : []);
}

/** A command's shortcut as a menu shows it, such as "Ctrl N"; `null` when it has none. */
export function useKisayolYazisi(kimlik: KomutKimligi): string | null {
  const { kisayollar } = useContext(KisayolBaglami);
  return useKisayolYazimi()(kisayollar[kimlik]).join(" ") || null;
}
