import { createContext, useContext, useEffect, useMemo, useState } from "react";

export interface PencereDurumu {
  /** Phoenix draws the frame; false where the system still does. */
  kendiCercevesi: boolean;
  /** The window fills the screen. */
  kaplamis: boolean;
}

/** What the title bar needs from the desktop shell. */
export interface PencereKabugu {
  pencereDurumu(): Promise<PencereDurumu>;
  pencereyiKucult(): Promise<void>;
  /** Fills the screen, or brings the earlier size back. */
  pencereyiKapla(): Promise<void>;
  pencereyiKapat(): Promise<void>;
}

export interface PencereGorunumu extends PencereDurumu {
  odakta: boolean;
  onKucult: () => void;
  onKapla: () => void;
  onKapat: () => void;
}

const hicbirSey = () => {};

/** An ordinary window whose buttons do nothing; the sample screens keep it. */
export const ORNEK_PENCERE: PencereGorunumu = {
  kendiCercevesi: true,
  kaplamis: false,
  odakta: true,
  onKucult: hicbirSey,
  onKapla: hicbirSey,
  onKapat: hicbirSey,
};

/** Where something else draws the frame, such as the user's browser. */
export const PENCERESIZ: PencereGorunumu = { ...ORNEK_PENCERE, kendiCercevesi: false };

export const PencereBaglami = createContext<PencereGorunumu>(ORNEK_PENCERE);

/** For a screen's header, which is one line with the title bar: the window is moved by it too. */
export function useSurukleme(): { "data-tauri-drag-region"?: "deep" } {
  return useContext(PencereBaglami).kendiCercevesi ? { "data-tauri-drag-region": "deep" } : {};
}

/** Follows the desktop window, for `PencereBaglami`. */
export function usePencere(kabuk: PencereKabugu): PencereGorunumu {
  const [durum, setDurum] = useState<PencereDurumu>({ kendiCercevesi: false, kaplamis: false });
  const [odakta, setOdakta] = useState(() => document.hasFocus());

  // Filling the screen and coming back both change the size, however it was done:
  // the button, a double click, the keyboard or a drag to the screen's edge.
  useEffect(() => {
    const oku = () =>
      void kabuk.pencereDurumu().then(setDurum, (hata: unknown) => {
        console.error("phoenix: could not read the window's state", hata);
      });
    oku();
    window.addEventListener("resize", oku);
    return () => window.removeEventListener("resize", oku);
  }, [kabuk]);

  useEffect(() => {
    const odaklandi = () => setOdakta(true);
    const odakGitti = () => setOdakta(false);
    window.addEventListener("focus", odaklandi);
    window.addEventListener("blur", odakGitti);
    return () => {
      window.removeEventListener("focus", odaklandi);
      window.removeEventListener("blur", odakGitti);
    };
  }, []);

  return useMemo(
    () => ({
      ...durum,
      odakta,
      onKucult: () => void kabuk.pencereyiKucult(),
      onKapla: () => void kabuk.pencereyiKapla(),
      onKapat: () => void kabuk.pencereyiKapat(),
    }),
    [durum, odakta, kabuk],
  );
}
