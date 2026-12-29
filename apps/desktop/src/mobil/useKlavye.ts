import { useEffect } from "react";

/** The page grows by more than this when the keyboard goes; the system's bars are lower. */
const KLAVYE = 120;

/** Whoever puts the keyboard away has stopped writing: the pages come back below the box. */
export function useKlavye(): void {
  useEffect(() => {
    let yukseklik = window.innerHeight;
    const degisti = () => {
      const artan = window.innerHeight - yukseklik;
      yukseklik = window.innerHeight;
      const odakta = document.activeElement;
      if (artan > KLAVYE && odakta instanceof HTMLTextAreaElement) {
        odakta.blur();
      }
    };
    window.addEventListener("resize", degisti);
    return () => window.removeEventListener("resize", degisti);
  }, []);
}
