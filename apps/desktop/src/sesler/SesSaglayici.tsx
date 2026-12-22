import { createContext, type ReactNode, useCallback, useEffect, useRef, useState } from "react";
import type { Istemci } from "../protokol/istemci";
import type { DosyaEngeli, SesKabugu } from "../uygulama/kabuk";
import {
  SES_OLAYLARI,
  type SesAyari,
  type SesOlayi,
  type SesSecimi,
  VARSAYILAN_SESLER,
  yedekSes,
} from "./sesAyari";
import type { SesCalar } from "./sesCalar";
import { SesToplayici, sesOlayi } from "./sesOlayi";

export interface ZilSorunu {
  /** Unknown when the shell could not even answer. */
  ad: string | null;
  neden: DosyaEngeli | "failed";
}

/** The notification sounds as they stand, for the settings page. */
export interface SesGorunumu {
  ayar: SesAyari;
  /** The name of the user's own sound, once it is open. */
  zil: string | null;
  zilSorunu: ZilSorunu | null;
  /** The user's own sound is chosen but a ready-made one is played in its place. */
  hazirDonuldu: boolean;
  onDegistir: (degisen: Partial<Pick<SesAyari, "acik" | "duzey">>) => void;
  onOlay: (olay: SesOlayi, secim: SesSecimi) => void;
  /** Plays what the event would; nothing while the sounds are off. */
  onDinle: (olay: SesOlayi) => void;
  onZilSec: () => void;
  /** Leaves the user's own sound; the events that had it go back to theirs. */
  onZilBirak: () => void;
}

/** `null` where no sound can be made; its settings are then not shown either. */
export const SesBaglami = createContext<SesGorunumu | null>(null);

/** An event older than this comes from the record, not from now. */
const YENI_MS = 10_000;

interface Zil {
  ad: string;
  tampon: AudioBuffer;
}
type OkunanZil = { zil: Zil; sorun: null } | { zil: null; sorun: ZilSorunu };

/** Reads the kept sound; whatever goes wrong is an answer, not an error. */
async function ziliOku(kabuk: SesKabugu, calar: SesCalar): Promise<OkunanZil> {
  const sorunlu = (ad: string | null, neden: ZilSorunu["neden"]): OkunanZil => ({
    zil: null,
    sorun: { ad, neden },
  });
  try {
    const cevap = await kabuk.zilOku();
    if (cevap.status === "none") {
      return sorunlu(null, "missing");
    }
    if (cevap.status === "unusable") {
      return sorunlu(cevap.name, cevap.problem);
    }
    try {
      return { zil: { ad: cevap.name, tampon: await calar.coz(cevap.dosya) }, sorun: null };
    } catch {
      return sorunlu(cevap.name, "unreadable");
    }
  } catch {
    return sorunlu(null, "failed");
  }
}

interface SesSaglayiciProps {
  cekirdek: Pick<Istemci, "olaylariDinle">;
  kabuk: SesKabugu;
  calar: SesCalar;
  ilkAyar: SesAyari;
  /** Keeps a changed choice for the next start. */
  kaydet?: (ayar: SesAyari) => void;
  children: ReactNode;
}

/** Makes a sound when an agent needs the user or is done, as the user wants it. */
export function SesSaglayici({
  cekirdek,
  kabuk,
  calar,
  ilkAyar,
  kaydet,
  children,
}: SesSaglayiciProps) {
  const [ayar, setAyar] = useState(ilkAyar);
  /** `undefined` until the kept sound is read, `null` when it cannot be played. */
  const [zil, setZil] = useState<Zil | null | undefined>(undefined);
  const [zilSorunu, setZilSorunu] = useState<ZilSorunu | null>(null);
  // Events and the file dialog come in between drawings; they need what holds now.
  const guncel = useRef({ ayar, zil });
  guncel.current.zil = zil;

  const degistir = (degisen: Partial<SesAyari>) => {
    const yeni = { ...guncel.current.ayar, ...degisen };
    guncel.current.ayar = yeni;
    setAyar(yeni);
    kaydet?.(yeni);
    if (!yeni.acik) {
      calar.sus();
    }
  };

  const zilBekleniyor = ayar.acik && ayar.dosyadan && zil === undefined;
  useEffect(() => {
    if (!zilBekleniyor) {
      return;
    }
    let birakildi = false;
    void ziliOku(kabuk, calar).then((okunan) => {
      if (!birakildi) {
        setZil(okunan.zil);
        setZilSorunu(okunan.sorun);
      }
    });
    return () => {
      birakildi = true;
    };
  }, [zilBekleniyor, kabuk, calar]);

  const cal = useCallback(
    (olay: SesOlayi) => {
      const { ayar: simdiki, zil: acikZil } = guncel.current;
      const secim = simdiki.olaylar[olay];
      if (!simdiki.acik || secim === "yok") {
        return;
      }
      const ses = secim === "ozel" ? (acikZil?.tampon ?? yedekSes(olay)) : secim;
      calar.cal(ses, simdiki.duzey).catch((hata: unknown) => {
        console.error("phoenix: the notification sound could not be played", hata);
      });
    },
    [calar],
  );

  useEffect(() => {
    const toplayici = new SesToplayici(cal);
    const birak = cekirdek.olaylariDinle((olay) => {
      const tur = sesOlayi(olay);
      const { acik, olaylar } = guncel.current.ayar;
      // One without a sound must not take the place of one that has.
      const sesli = acik && tur !== null && olaylar[tur] !== "yok";
      if (sesli && Math.abs(Date.now() - olay.at_ms) < YENI_MS) {
        toplayici.ekle(tur);
      }
    });
    return () => {
      birak();
      toplayici.birak();
    };
  }, [cekirdek, cal]);

  const secimAcik = useRef(false);
  const zilSec = async () => {
    if (secimAcik.current) {
      return;
    }
    secimAcik.current = true;
    try {
      const secim = await kabuk.zilSec();
      if (secim.status === "refused") {
        setZilSorunu({ ad: secim.name, neden: secim.problem });
      } else if (secim.status === "stored") {
        const okunan = await ziliOku(kabuk, calar);
        setZil(okunan.zil);
        setZilSorunu(okunan.sorun);
        if (okunan.zil) {
          degistir({ dosyadan: true });
        }
      }
    } catch {
      setZilSorunu({ ad: null, neden: "failed" });
    } finally {
      secimAcik.current = false;
    }
  };

  const zilBirak = () => {
    const { olaylar } = guncel.current.ayar;
    const ozelsiz = { ...olaylar };
    for (const olay of SES_OLAYLARI) {
      if (ozelsiz[olay] === "ozel") {
        ozelsiz[olay] = VARSAYILAN_SESLER.olaylar[olay];
      }
    }
    setZil(undefined);
    setZilSorunu(null);
    degistir({ dosyadan: false, olaylar: ozelsiz });
  };

  const gorunum: SesGorunumu = {
    ayar,
    zil: ayar.dosyadan ? (zil?.ad ?? null) : null,
    zilSorunu,
    hazirDonuldu: ayar.dosyadan && zil === null,
    onDegistir: degistir,
    onOlay: (olay, secim) =>
      degistir({ olaylar: { ...guncel.current.ayar.olaylar, [olay]: secim } }),
    onDinle: cal,
    onZilSec: () => void zilSec(),
    onZilBirak: zilBirak,
  };

  return <SesBaglami value={gorunum}>{children}</SesBaglami>;
}
