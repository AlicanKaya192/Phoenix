import { useState } from "react";
import { neden } from "../ayarlar/neden";

/** Runs one answer of a card at a time and keeps why the last one failed. */
export function useYanit() {
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);

  /** `is` resolves to why nothing came of it, or to `null`. */
  const yanitla = async (is: () => Promise<string | null>) => {
    setGonderiliyor(true);
    setHata(null);
    try {
      setHata(await is());
    } catch (sorun) {
      setHata(neden(sorun));
    } finally {
      setGonderiliyor(false);
    }
  };
  return { gonderiliyor, hata, yanitla };
}
