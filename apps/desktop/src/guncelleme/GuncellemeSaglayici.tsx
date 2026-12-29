import { createContext, type ReactNode, useContext, useEffect, useState } from "react";
import { GuncellemeBaglami } from "./baglam";
import { GuncellemeEkrani } from "./GuncellemeEkrani";
import type { GuncellemeKabugu } from "./kabuk";
import { useGuncelleme } from "./useGuncelleme";

/** Tells how many agents an installation would stop. */
export const CalisanBaglami = createContext<(calisan: number) => void>(() => {});

interface GuncellemeSaglayiciProps {
  kabuk: GuncellemeKabugu;
  surum: string;
  /** See `GuncellemeEkrani`. */
  kurulurkenNot?: string;
  children: ReactNode;
}

/** Keeps the updates over every screen, so a download goes on while the user moves about. */
export function GuncellemeSaglayici({
  kabuk,
  surum,
  kurulurkenNot,
  children,
}: GuncellemeSaglayiciProps) {
  const [calisan, setCalisan] = useState(0);
  const guncelleme = useGuncelleme(kabuk, surum, calisan);
  return (
    <GuncellemeBaglami value={guncelleme}>
      <CalisanBaglami value={setCalisan}>{children}</CalisanBaglami>
      <GuncellemeEkrani calisan={calisan} kurulurkenNot={kurulurkenNot} />
    </GuncellemeBaglami>
  );
}

/** Has the updates know how many agents work. */
export function useCalisanBildir(calisan: number): void {
  const bildir = useContext(CalisanBaglami);
  useEffect(() => bildir(calisan), [bildir, calisan]);
}
