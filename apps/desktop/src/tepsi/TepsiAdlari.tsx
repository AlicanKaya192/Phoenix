import { useEffect } from "react";
import { useTepsiMetinleri } from "./metinler";

/** The lines of the menu beside the clock, as the shell takes them. */
export interface TepsiAdlariMetni {
  show: string;
  quit: string;
}

/**
 * Names the menu beside the clock in the language the interface shows. The shell does not
 * know that language; until the window has told it, the menu is in English.
 */
export function TepsiAdlari({
  adlandir,
}: {
  adlandir: (adlar: TepsiAdlariMetni) => Promise<void>;
}) {
  const { goster, cik } = useTepsiMetinleri();
  useEffect(() => {
    adlandir({ show: goster, quit: cik }).catch((hata: unknown) => {
      console.error("phoenix: the menu beside the clock keeps its names", hata);
    });
  }, [adlandir, goster, cik]);
  return null;
}
