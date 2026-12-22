import { useEffect, useState } from "react";

const SORGU = "(prefers-reduced-motion: reduce)";

/** Whether the system asks for less motion; it may change while the map is open. */
export function useAzHareket(): boolean {
  const [az, setAz] = useState(() => window.matchMedia?.(SORGU).matches ?? false);
  useEffect(() => {
    const sorgu = window.matchMedia?.(SORGU);
    const degisti = () => setAz(sorgu.matches);
    sorgu?.addEventListener("change", degisti);
    return () => sorgu?.removeEventListener("change", degisti);
  }, []);
  return az;
}
