import {
  createContext,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import type { GorunumAyari } from "./gorunumAyari";
import "./gorunum.css";

const AZ_HAREKET = "(prefers-reduced-motion: reduce)";

function sistemiIzle(degisti: () => void): () => void {
  const sorgu = window.matchMedia?.(AZ_HAREKET);
  sorgu?.addEventListener("change", degisti);
  return () => sorgu?.removeEventListener("change", degisti);
}

/** Whether the system asks for less motion; it may change while the window is open. */
export function useSistemAzHareket(): boolean {
  return useSyncExternalStore(sistemiIzle, () => window.matchMedia?.(AZ_HAREKET).matches ?? false);
}

/** The look as it stands, for the settings page and for what moves by script. */
export interface Gorunum {
  ayar: GorunumAyari;
  /** What holds now: the user's own choice, or the system's. */
  azHareket: boolean;
  onDegistir: (degisen: Partial<Omit<GorunumAyari, "azHareket">>) => void;
  onAzHareket: (az: boolean) => void;
}

/** `null` where nothing applies the look; its settings are then not shown either. */
export const GorunumBaglami = createContext<Gorunum | null>(null);

interface GorunumSaglayiciProps {
  ilkAyar: GorunumAyari;
  /** Keeps a changed choice for the next start. */
  kaydet?: (ayar: GorunumAyari) => void;
  /** Scales the window's whole content; 1 is the design's size. */
  yakinlastir?: (oran: number) => Promise<void>;
  children: ReactNode;
}

/** Applies the look by marks on the root element, which the stylesheets read. */
export function GorunumSaglayici({
  ilkAyar,
  kaydet,
  yakinlastir,
  children,
}: GorunumSaglayiciProps) {
  const [ayar, setAyar] = useState(ilkAyar);
  const sistemAz = useSistemAzHareket();
  const azHareket = ayar.azHareket ?? sistemAz;
  const { yaziBoyutu, yogunluk, kodYazisi, akici, kor } = ayar;

  useLayoutEffect(() => {
    const { dataset } = document.documentElement;
    dataset.hareket = azHareket ? "az" : "tam";
    dataset.gecis = akici && !azHareket ? "akici" : "yok";
    dataset.yogunluk = yogunluk;
    dataset.kodyazi = kodYazisi;
    if (kor) {
      delete dataset.kor;
    } else {
      dataset.kor = "yok";
    }
  }, [azHareket, akici, kor, yogunluk, kodYazisi]);

  useEffect(() => {
    // A window that cannot scale keeps the design's size; there is nothing to tell the user.
    yakinlastir?.(yaziBoyutu / 100).catch(() => {});
  }, [yakinlastir, yaziBoyutu]);

  // A saved draft changes several of them at once, one after the other.
  const guncelAyar = useRef(ayar);
  const degistir = (degisen: Partial<GorunumAyari>) => {
    const yeni = { ...guncelAyar.current, ...degisen };
    guncelAyar.current = yeni;
    setAyar(yeni);
    kaydet?.(yeni);
  };

  return (
    <GorunumBaglami
      value={{
        ayar,
        azHareket,
        onDegistir: degistir,
        // Agreeing with the system means following it again.
        onAzHareket: (az) => degistir({ azHareket: az === sistemAz ? null : az }),
      }}
    >
      {children}
    </GorunumBaglami>
  );
}
