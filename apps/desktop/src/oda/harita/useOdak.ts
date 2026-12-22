import { useCallback, useState } from "react";
import type { HaritaProjesi } from "./haritaVerisi";

interface OdakDurumu {
  /** The project that is open or on its way in or out; `null` is the wheel. */
  odak: string | null;
  acik: boolean;
  /** The project to open once the wheel is back. */
  sonra: string | null;
}

const CARK: OdakDurumu = { odak: null, acik: false, sonra: null };

const acilan = (odak: string): OdakDurumu => ({ odak, acik: true, sonra: null });

export interface Odak extends OdakDurumu {
  projeAc: (anahtar: string) => void;
  carkaDon: () => void;
  /** The scene has reached the wheel. */
  carkaVarildi: () => void;
}

/**
 * Which project the map shows. A single project is always open; it stays open
 * when a second one starts, so the user does not lose their place.
 */
export function useOdak(projeler: readonly HaritaProjesi[], ilkOdak: string | null): Odak {
  const [durum, setDurum] = useState(() => (ilkOdak === null ? CARK : acilan(ilkOdak)));
  const tek = projeler.length === 1 ? projeler[0]?.anahtar : undefined;
  const gecersiz = durum.odak !== null && !projeler.some((proje) => proje.anahtar === durum.odak);
  let gecerli = gecersiz ? CARK : durum;
  if (tek !== undefined && !(durum.odak === tek && durum.acik)) {
    gecerli = acilan(tek);
  }
  if (gecerli !== durum) {
    setDurum(gecerli);
  }

  const projeAc = useCallback((anahtar: string) => {
    setDurum((onceki) =>
      onceki.odak === null || onceki.odak === anahtar
        ? acilan(anahtar)
        : // From one open project to another the way leads through the wheel.
          { odak: onceki.odak, acik: false, sonra: anahtar },
    );
  }, []);
  const carkaDon = useCallback(() => {
    setDurum((onceki) => ({ ...onceki, acik: false, sonra: null }));
  }, []);
  const carkaVarildi = useCallback(() => {
    setDurum((onceki) => {
      if (onceki.acik) {
        return onceki;
      }
      return onceki.sonra === null ? CARK : acilan(onceki.sonra);
    });
  }, []);
  return { ...gecerli, projeAc, carkaDon, carkaVarildi };
}
