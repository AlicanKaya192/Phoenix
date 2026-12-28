import { type MouseEvent, type ReactNode, useCallback, useState } from "react";
import { type MenuOgesi, menuYeri, SagTikMenusu } from "../ortak/SagTikMenusu";
import { type AgacSatiri, dosyaAdi } from "./agac";
import { useVaultMetinleri } from "./metinler";

/** A note or folder the user wants gone. */
export type SilinenSatir = Pick<AgacSatiri, "yol" | "klasorMu">;

interface NotMenusu {
  /** The open menu, to be drawn beside the rows. */
  menu: ReactNode;
  menuAc: (satir: SilinenSatir, olay: MouseEvent<HTMLElement>) => void;
}

/** The menu a click with the right button opens on a note or a folder. */
export function useNotMenusu(
  onAc: (yol: string) => void,
  onSil?: (satir: SilinenSatir) => void,
): NotMenusu {
  const m = useVaultMetinleri();
  const [acik, setAcik] = useState<(SilinenSatir & { x: number; y: number }) | null>(null);
  const kapat = useCallback(() => setAcik(null), []);
  const gruplar = ({ yol, klasorMu }: SilinenSatir): MenuOgesi[][] => {
    const ac: MenuOgesi = { simge: "note", ad: m.notuAc, is: () => onAc(yol) };
    const sil: MenuOgesi = {
      simge: "cop",
      ad: m.copeTasi,
      tus: "backspace",
      tehlikeli: true,
      is: () => onSil?.({ yol, klasorMu }),
    };
    return klasorMu ? [[sil]] : [[ac], [sil]];
  };
  return {
    menu: acik && (
      <SagTikMenusu
        key={acik.yol}
        etiket={dosyaAdi(acik.yol)}
        x={acik.x}
        y={acik.y}
        gruplar={gruplar(acik)}
        onKapat={kapat}
      />
    ),
    menuAc: ({ yol, klasorMu }, olay) => {
      olay.preventDefault();
      if (onSil) {
        setAcik({ yol, klasorMu, ...menuYeri(olay) });
      }
    },
  };
}
