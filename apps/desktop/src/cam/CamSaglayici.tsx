import {
  createContext,
  type ReactNode,
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { THEMES, type Theme } from "../tema/tema";
import type { ArkaPlanSorunu, CamKabugu } from "../uygulama/kabuk";
import { CamGorseli } from "./CamGorseli";
import type { CamAyari } from "./camAyari";
import { CokBuyukGorsel, type CozulenGorsel, gorseliCoz } from "./gorselCoz";
import { camKontrasti, camTabani, type Kontrastlar, TAM_ORTU, type Uclar } from "./okunurluk";
import { MANZARA_UCLARI, type Manzara, temaPaleti } from "./palet";
import "./cam.css";

/** The picture behind the window. */
export type Gorsel =
  { tur: "manzara"; manzara: Manzara } | { tur: "dosya"; ad: string; tuval: HTMLCanvasElement };

export interface DosyaSorunu {
  /** Unknown when the shell could not even answer. */
  ad: string | null;
  neden: ArkaPlanSorunu | "failed";
}

/** The glass as it stands, for the settings page. */
export interface CamGorunumu {
  ayar: CamAyari;
  /** The system asks for less transparency, so no glass is drawn whatever the switch says. */
  saydamlikAzaltilmis: boolean;
  gorsel: Gorsel;
  uclar: Uclar;
  /** The user's own picture is chosen but a ready-made one stands in for it. */
  hazirDonuldu: boolean;
  dosyaSorunu: DosyaSorunu | null;
  /** The thinnest cover that keeps the text readable; the slider ends there. */
  taban: number;
  /** The cover in use, never under `taban`. */
  ortu: number;
  /** The user asked for a thinner cover than this picture allows. */
  ortuCekildi: boolean;
  bulaniklik: number;
  kontrastlar: Kontrastlar;
  onDegistir: (degisen: Partial<Pick<CamAyari, "acik" | "ortu" | "bulaniklik" | "yer">>) => void;
  onManzara: (manzara: Manzara) => void;
  onDosyaSec: () => void;
}

/** `null` where nothing draws the glass; its settings are then not shown either. */
export const CamBaglami = createContext<CamGorunumu | null>(null);

/** How much the cover starts above the lowest one (v6e.py `cam_ortu`). */
const TABAN_PAYI = 3;
/** The design's blur for each background; the user's own picture takes the stronger one. */
const BULANIKLIK = { "kor-vadisi": 24, "ogle-yaylasi": 28, dosya: 28 } as const;

const AZ_SAYDAMLIK = "(prefers-reduced-transparency: reduce)";

function azSaydamligiIzle(degisti: () => void): () => void {
  const sorgu = window.matchMedia?.(AZ_SAYDAMLIK);
  sorgu?.addEventListener("change", degisti);
  return () => sorgu?.removeEventListener("change", degisti);
}

function temayiIzle(degisti: () => void): () => void {
  const gozcu = new MutationObserver(degisti);
  gozcu.observe(document.documentElement, { attributeFilter: ["data-tema"] });
  return () => gozcu.disconnect();
}

function kokTemasi(): Theme {
  const { tema } = document.documentElement.dataset;
  return THEMES.find((aday) => aday === tema) ?? "phoenix";
}

type OkunanDosya =
  { dosya: CozulenGorsel & { ad: string }; sorun: null } | { dosya: null; sorun: DosyaSorunu };

/** Reads the kept picture; whatever goes wrong is an answer, not an error. */
async function dosyayiOku(
  kabuk: CamKabugu,
  coz: (dosya: Blob) => Promise<CozulenGorsel>,
): Promise<OkunanDosya> {
  const sorunlu = (ad: string | null, neden: DosyaSorunu["neden"]): OkunanDosya => ({
    dosya: null,
    sorun: { ad, neden },
  });
  try {
    const cevap = await kabuk.arkaPlanOku();
    if (cevap.status === "none") {
      return sorunlu(null, "missing");
    }
    if (cevap.status === "unusable") {
      return sorunlu(cevap.name, cevap.problem);
    }
    try {
      return { dosya: { ad: cevap.name, ...(await coz(cevap.dosya)) }, sorun: null };
    } catch (hata) {
      return sorunlu(cevap.name, hata instanceof CokBuyukGorsel ? "too_large" : "unreadable");
    }
  } catch {
    return sorunlu(null, "failed");
  }
}

interface CamSaglayiciProps {
  kabuk: CamKabugu;
  ilkAyar: CamAyari;
  /** Keeps a changed choice for the next start. */
  kaydet?: (ayar: CamAyari) => void;
  /** Opens a picture; tests pass their own, as they have no drawing surface. */
  coz?: (dosya: Blob) => Promise<CozulenGorsel>;
  children: ReactNode;
}

/**
 * Puts the picture behind the window and turns the panels to glass, by marks on
 * the root element that `cam.css` reads. While the glass is off there are none.
 */
export function CamSaglayici({
  kabuk,
  ilkAyar,
  kaydet,
  coz = gorseliCoz,
  children,
}: CamSaglayiciProps) {
  const [ayar, setAyar] = useState(ilkAyar);
  /** `undefined` until the kept picture is read, `null` when it cannot be shown. */
  const [dosya, setDosya] = useState<OkunanDosya["dosya"] | undefined>(undefined);
  const [dosyaSorunu, setDosyaSorunu] = useState<DosyaSorunu | null>(null);
  const saydamlikAzaltilmis = useSyncExternalStore(
    azSaydamligiIzle,
    () => window.matchMedia?.(AZ_SAYDAMLIK).matches ?? false,
  );
  const tema = useSyncExternalStore(temayiIzle, kokTemasi);

  const dosyayiYerlestir = useCallback((okunan: OkunanDosya) => {
    setDosya(okunan.dosya);
    setDosyaSorunu(okunan.sorun);
  }, []);

  const dosyaBekleniyor = ayar.acik && ayar.dosyadan && dosya === undefined;
  useEffect(() => {
    if (!dosyaBekleniyor) {
      return;
    }
    let birakildi = false;
    void dosyayiOku(kabuk, coz).then((okunan) => {
      if (!birakildi) {
        dosyayiYerlestir(okunan);
      }
    });
    return () => {
      birakildi = true;
    };
  }, [dosyaBekleniyor, kabuk, coz, dosyayiYerlestir]);

  const kendiGorseli = ayar.dosyadan ? dosya : null;
  const gorsel: Gorsel = kendiGorseli
    ? { tur: "dosya", ad: kendiGorseli.ad, tuval: kendiGorseli.tuval }
    : { tur: "manzara", manzara: ayar.manzara };
  const uclar = kendiGorseli?.uclar ?? MANZARA_UCLARI[ayar.manzara];
  const palet = temaPaleti(tema);
  const taban = camTabani(palet, uclar, ayar.yer);
  const ortu = Math.min(TAM_ORTU, Math.max(taban, ayar.ortu ?? taban + TABAN_PAYI));
  const bulaniklik =
    ayar.bulaniklik ?? BULANIKLIK[gorsel.tur === "dosya" ? "dosya" : gorsel.manzara];
  const uygulanir = ayar.acik && !saydamlikAzaltilmis && !dosyaBekleniyor;

  useLayoutEffect(() => {
    if (!uygulanir) {
      return;
    }
    const kok = document.documentElement;
    kok.dataset.cam = ayar.yer;
    kok.style.setProperty("--cam-ortu", `${ortu}%`);
    kok.style.setProperty("--cam-bulaniklik", `${bulaniklik}px`);
    return () => {
      delete kok.dataset.cam;
      kok.style.removeProperty("--cam-ortu");
      kok.style.removeProperty("--cam-bulaniklik");
    };
  }, [uygulanir, ayar.yer, ortu, bulaniklik]);

  // The file dialog can stay open for long; what is chosen meanwhile must not be lost.
  const guncelAyar = useRef(ayar);
  const degistir = (degisen: Partial<CamAyari>) => {
    const yeni = { ...guncelAyar.current, ...degisen };
    guncelAyar.current = yeni;
    setAyar(yeni);
    kaydet?.(yeni);
  };

  /** The next picture starts from the cover in use, so the user sees when it has to rise. */
  const gorseliDegistir = (degisen: Pick<CamAyari, "dosyadan"> & Partial<CamAyari>) =>
    degistir({ ortu: guncelAyar.current.ortu ?? ortu, ...degisen });

  const secimAcik = useRef(false);
  const dosyaSec = async () => {
    if (secimAcik.current) {
      return;
    }
    secimAcik.current = true;
    try {
      const secim = await kabuk.arkaPlanSec();
      if (secim.status === "refused") {
        setDosyaSorunu({ ad: secim.name, neden: secim.problem });
      } else if (secim.status === "stored") {
        const okunan = await dosyayiOku(kabuk, coz);
        dosyayiYerlestir(okunan);
        if (okunan.dosya) {
          gorseliDegistir({ dosyadan: true });
        }
      }
    } catch {
      setDosyaSorunu({ ad: null, neden: "failed" });
    } finally {
      secimAcik.current = false;
    }
  };

  const gorunum: CamGorunumu = {
    ayar,
    saydamlikAzaltilmis,
    gorsel,
    uclar,
    hazirDonuldu: ayar.dosyadan && dosya === null,
    dosyaSorunu,
    taban,
    ortu,
    ortuCekildi: ayar.ortu !== null && ayar.ortu < taban,
    bulaniklik,
    kontrastlar: camKontrasti(palet, ortu, uclar, ayar.yer),
    onDegistir: degistir,
    onManzara: (manzara) => {
      setDosya(undefined);
      setDosyaSorunu(null);
      gorseliDegistir({ manzara, dosyadan: false });
    },
    onDosyaSec: () => void dosyaSec(),
  };

  return (
    <CamBaglami value={gorunum}>
      {uygulanir && (
        <div className="cam-arkaplan" aria-hidden="true">
          <CamGorseli gorsel={gorsel} enCok={Number.POSITIVE_INFINITY} />
        </div>
      )}
      {children}
    </CamBaglami>
  );
}
