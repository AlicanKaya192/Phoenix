import { useCallback, useEffect, useRef, useState } from "react";
import type { BulunanSurum, GelenPaket, GuncellemeKabugu, GuncellemeSorunu } from "./kabuk";
import { guncellemeKaydi, guncellemeyiKaydet } from "./kayit";

/** The start is for the user's chats; the question for a new version comes after it. */
export const ILK_BAKIS_MS = 8_000;
export const BAKIS_ARASI_MS = 6 * 60 * 60 * 1_000;
/** An agent that is done may be given the next message at once. */
export const BITTI_SAYILIR_MS = 3_000;

export type GuncellemeHali =
  | { tur: "yok" }
  | { tur: "hazir" }
  | { tur: "iniyor"; paket: GelenPaket | null; baslangicMs: number; arkada: boolean }
  /** Fetched, but agents work: the user says whether to wait for them. */
  | { tur: "soruluyor" }
  | { tur: "bekliyor" }
  | { tur: "kuruluyor" }
  | { tur: "olmadi"; neden: GuncellemeSorunu }
  /** What became of the version the last start was closed for. */
  | { tur: "guncellendi" }
  | { tur: "yarim" };

export type Denetim = "bos" | "suruyor" | "guncel" | "ulasilamadi";

export interface Guncelleme {
  hal: GuncellemeHali;
  /** The version all of it is about. */
  surum: BulunanSurum | null;
  denetim: Denetim;
  sonDenetimMs: number | null;
  kendiligindenBakar: boolean;
  kendiligindenBak: (acik: boolean) => void;
  denetle: () => void;
  /** Looks again and fetches what it finds; for a version that could not be installed. */
  yenidenDene: () => void;
  indir: () => void;
  /** Stops the fetching, or no longer waits for the agents. */
  vazgec: () => void;
  arkadaSursun: (arkada: boolean) => void;
  /** Agents that still work are stopped. */
  simdiKur: () => void;
  ajanlariBekle: () => void;
  /** Says no more of it until something else happens. */
  kapat: () => void;
}

const SORUNLAR: readonly GuncellemeSorunu[] = [
  "unreachable",
  "not_ours",
  "stopped",
  "core_busy",
  "not_installed",
  "no_permission",
];

function sorunu(hata: unknown): GuncellemeSorunu {
  return SORUNLAR.find((sorun) => sorun === hata) ?? "unreachable";
}

function ilkHal(calisanSurum: string, kurulan: BulunanSurum | null): GuncellemeHali {
  if (kurulan === null) {
    return { tur: "yok" };
  }
  return { tur: kurulan.version === calisanSurum ? "guncellendi" : "yarim" };
}

/**
 * Takes Phoenix from one version to the next: it looks by itself, and does all the rest only when
 * the user says so. `calisan` counts the agents an installation would stop.
 */
export function useGuncelleme(
  kabuk: GuncellemeKabugu,
  calisanSurum: string,
  calisan: number,
): Guncelleme {
  const [kayit, setKayit] = useState(guncellemeKaydi);
  const [hal, setHal] = useState(() => ilkHal(calisanSurum, kayit.kurulan));
  const [surum, setSurum] = useState(kayit.kurulan);
  const [denetim, setDenetim] = useState<Denetim>("bos");
  const guncel = useRef({ hal, kayit, calisan, surum });
  guncel.current = { hal, kayit, calisan, surum };
  const kapatilan = useRef<string | null>(null);

  const kaydet = useCallback((degisen: Partial<typeof kayit>) => {
    const yeni = { ...guncel.current.kayit, ...degisen };
    guncel.current.kayit = yeni;
    setKayit(yeni);
    guncellemeyiKaydet(yeni);
  }, []);

  /** Resolves to whether there is a newer version. */
  const bak = useCallback(
    async (kullaniciIstedi: boolean): Promise<boolean> => {
      setDenetim("suruyor");
      try {
        const bulunan = await kabuk.bak();
        setDenetim(bulunan ? "bos" : "guncel");
        kaydet({ sonDenetimMs: Date.now() });
        if (bulunan && (kullaniciIstedi || kapatilan.current !== bulunan.version)) {
          setSurum(bulunan);
          setHal({ tur: "hazir" });
        }
        return bulunan !== null;
      } catch {
        // Nobody asked: a computer without a connection is no news.
        setDenetim(kullaniciIstedi ? "ulasilamadi" : "bos");
        return false;
      }
    },
    [kabuk, kaydet],
  );

  // What the start before this one left is told once.
  useEffect(() => {
    if (guncel.current.kayit.kurulan) {
      kaydet({ kurulan: null });
    }
  }, [kaydet]);

  const { kendiligindenBakar } = kayit;
  useEffect(() => {
    if (!kendiligindenBakar) {
      return;
    }
    const bosta = () => {
      const { tur } = guncel.current.hal;
      return tur === "yok" || tur === "hazir" || tur === "guncellendi";
    };
    const kendiliginden = () => {
      if (bosta()) {
        void bak(false);
      }
    };
    const ilk = setTimeout(kendiliginden, ILK_BAKIS_MS);
    const sonraki = setInterval(kendiliginden, BAKIS_ARASI_MS);
    return () => {
      clearTimeout(ilk);
      clearInterval(sonraki);
    };
  }, [kendiligindenBakar, bak]);

  /** What the user stopped is offered again as it was. */
  const olmadi = useCallback((hata: unknown) => {
    const neden = sorunu(hata);
    setHal(neden === "stopped" ? { tur: "hazir" } : { tur: "olmadi", neden });
  }, []);

  const kur = useCallback(async () => {
    setHal({ tur: "kuruluyor" });
    kaydet({ kurulan: guncel.current.surum });
    try {
      await kabuk.kur();
    } catch (hata) {
      kaydet({ kurulan: null });
      olmadi(hata);
    }
  }, [kabuk, kaydet, olmadi]);

  const indir = useCallback(async () => {
    setHal({ tur: "iniyor", paket: null, baslangicMs: Date.now(), arkada: false });
    try {
      await kabuk.indir((paket) =>
        setHal((once) => (once.tur === "iniyor" ? { ...once, paket } : once)),
      );
      if (guncel.current.calisan > 0) {
        setHal({ tur: "soruluyor" });
      } else {
        await kur();
      }
    } catch (hata) {
      olmadi(hata);
    }
  }, [kabuk, kur, olmadi]);

  const bekliyor = hal.tur === "bekliyor" && calisan === 0;
  useEffect(() => {
    if (bekliyor) {
      const sure = setTimeout(() => void kur(), BITTI_SAYILIR_MS);
      return () => clearTimeout(sure);
    }
  }, [bekliyor, kur]);

  return {
    hal,
    surum,
    denetim,
    sonDenetimMs: kayit.sonDenetimMs,
    kendiligindenBakar,
    kendiligindenBak: (acik) => kaydet({ kendiligindenBakar: acik }),
    denetle: () => void bak(true),
    yenidenDene: () => void bak(true).then((yeniVar) => (yeniVar ? indir() : undefined)),
    indir: () => void indir(),
    vazgec: () => {
      if (hal.tur === "iniyor") {
        void kabuk.durdur();
      } else {
        setHal({ tur: "hazir" });
      }
    },
    arkadaSursun: (arkada) =>
      setHal((once) => (once.tur === "iniyor" ? { ...once, arkada } : once)),
    simdiKur: () => void kur(),
    ajanlariBekle: () => setHal({ tur: "bekliyor" }),
    kapat: () => {
      kapatilan.current = surum?.version ?? null;
      setHal({ tur: "yok" });
    },
  };
}
