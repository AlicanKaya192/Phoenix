import { useEffect, useRef, useState } from "react";
import type { Hat } from "./kabuk";

/** The line is often away for a moment, as when the user comes back to the app. */
const BEKLER_MS = 3_000;

/** Whether a line that was there is gone, and does not come back at once. */
export function useKopma(hat: Hat | null): boolean {
  const [koptu, setKoptu] = useState(false);
  const bagliydi = useRef(false);
  useEffect(() => {
    if (hat === "connected") {
      bagliydi.current = true;
    } else if (hat === "calling" && bagliydi.current) {
      const saat = setTimeout(() => setKoptu(true), BEKLER_MS);
      return () => clearTimeout(saat);
    } else {
      bagliydi.current = false;
    }
    setKoptu(false);
  }, [hat]);
  return koptu;
}
