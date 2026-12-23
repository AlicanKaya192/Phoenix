import { createContext, type ReactNode, useState } from "react";
import type { KayitTercihi } from "./kayitTercihi";

export interface KayitSecimi {
  tercih: KayitTercihi;
  onDegistir: (tercih: KayitTercihi) => void;
}

/** `null` where nobody asks; no chat gets a note then. */
export const KayitBaglami = createContext<KayitSecimi | null>(null);

interface KayitSaglayiciProps {
  ilkTercih: KayitTercihi;
  /** Keeps a changed choice for the next start. */
  kaydet: (tercih: KayitTercihi) => void;
  children: ReactNode;
}

export function KayitSaglayici({ ilkTercih, kaydet, children }: KayitSaglayiciProps) {
  const [tercih, setTercih] = useState(ilkTercih);
  const degistir = (yeni: KayitTercihi) => {
    setTercih(yeni);
    kaydet(yeni);
  };
  return <KayitBaglami value={{ tercih, onDegistir: degistir }}>{children}</KayitBaglami>;
}
