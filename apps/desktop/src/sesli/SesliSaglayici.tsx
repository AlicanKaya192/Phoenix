import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { AdaBaglami } from "../ada/AdaSaglayici";
import type { SorTusuDurumu } from "../uygulama/kabuk";
import type {
  IndirmeSonu,
  KulakDurumu,
  SagirlikNedeni,
  SesDosyalari,
  SesliKabuk,
  SesParcasi,
} from "./kabuk";
import { kayitliSesli, SESLI_KAYDI, type SesliAyari } from "./sesliAyari";

type Kabuk = Pick<
  SesliKabuk,
  | "kulakAyarla"
  | "kulagiDinle"
  | "mikrofonTusu"
  | "dikteBaslat"
  | "dikteBitir"
  | "soyle"
  | "sus"
  | "sesDosyalari"
  | "sesDosyalariniIndir"
  | "indirmeyiDurdur"
  | "cevabiOrtala"
>;

export interface SesliSecimi {
  ayar: SesliAyari;
  onDegistir: (degisen: Partial<SesliAyari>) => void;
  /** Whether the ear hears; why not, where it said so. */
  kulak: { durum: KulakDurumu; hazir: boolean; neden: SagirlikNedeni | null };
  /** What became of the keys for the microphone. */
  tusDurumu: SorTusuDurumu;
  dosyalar: SesDosyalari | null;
  inen: { parca: SesParcasi; bayt: number } | null;
  indirmeSorunu: { parca: SesParcasi; neden: Exclude<IndirmeSonu, "done" | "stopped"> } | null;
  onIndir: (parca: SesParcasi) => void;
  onDurdur: () => void;
  onDene: (metin: string) => void;
  onOrtala: () => void;
  /** Takes dictation, also while Phoenix itself is not listened for. */
  dikte: Pick<SesliKabuk, "dikteBaslat" | "dikteBitir">;
}

/** `null` where Phoenix cannot be spoken to; its settings are then not shown either. */
export const SesliBaglami = createContext<SesliSecimi | null>(null);

interface SesliSaglayiciProps {
  kabuk: Kabuk;
  ilkAyar: SesliAyari;
  /** Keeps a changed choice, where the island's own page reads it too. */
  kaydet: (ayar: SesliAyari) => void;
  children: ReactNode;
}

const bildir = (hata: unknown) => {
  console.error("phoenix: speaking with Phoenix could not be set up", hata);
};

/** Has the shell listen for Phoenix's name as the user wants it, and fetch what that needs. */
export function SesliSaglayici({ kabuk, ilkAyar, kaydet, children }: SesliSaglayiciProps) {
  // Without the island there is nobody to speak to.
  const adaAcik = useContext(AdaBaglami)?.ayar.goster ?? false;
  const [ayar, setAyar] = useState(ilkAyar);
  const [durum, setDurum] = useState<KulakDurumu>("off");
  const [hazir, setHazir] = useState(false);
  const [neden, setNeden] = useState<SagirlikNedeni | null>(null);
  const [dosyalar, setDosyalar] = useState<SesDosyalari | null>(null);
  const [inen, setInen] = useState<SesliSecimi["inen"]>(null);
  const [indirmeSorunu, setIndirmeSorunu] = useState<SesliSecimi["indirmeSorunu"]>(null);
  const iniyor = useRef(false);

  const dosyalaraBak = useCallback(
    () => kabuk.sesDosyalari().then(setDosyalar).catch(bildir),
    [kabuk],
  );
  useEffect(() => {
    void dosyalaraBak();
    kabuk
      .kulagiDinle((haber) => {
        if (haber.told === "ready") {
          setHazir(true);
          setNeden(null);
        } else if (haber.told === "deaf") {
          setHazir(false);
          setNeden(haber.why);
          if (haber.why === "no_model") {
            // The shell has thrown out what was broken, so it can be fetched again.
            void dosyalaraBak();
          }
        }
      })
      .catch(bildir);
  }, [kabuk, dosyalaraBak]);

  const guncelAyar = useRef(ayar);
  useEffect(() => {
    guncelAyar.current = ayar;
  });
  const degistir = useCallback(
    (degisen: Partial<SesliAyari>) => {
      const yeni = { ...guncelAyar.current, ...degisen };
      guncelAyar.current = yeni;
      setAyar(yeni);
      kaydet(yeni);
    },
    [kaydet],
  );
  useEffect(() => {
    // The island has a button for the microphone, and keeps it as this page does.
    const oku = ({ key }: StorageEvent) => {
      if (key === SESLI_KAYDI) {
        setAyar((onceki) => kayitliSesli(onceki.dil));
      }
    };
    window.addEventListener("storage", oku);
    return () => window.removeEventListener("storage", oku);
  }, []);
  const [tusDurumu, setTusDurumu] = useState<SorTusuDurumu>("off");
  const tus = ayar.acik && adaAcik && ayar.mikrofonTusu !== "kapali" ? ayar.mikrofonTusu : null;
  useEffect(() => {
    let gecerli = true;
    kabuk
      .mikrofonTusu(tus, () => degistir({ mikrofonKapali: !guncelAyar.current.mikrofonKapali }))
      .then((yeni) => gecerli && setTusDurumu(yeni))
      .catch(bildir);
    return () => {
      gecerli = false;
    };
  }, [kabuk, tus, degistir]);

  const dil = ayar.acik && !ayar.mikrofonKapali && adaAcik ? ayar.dil : null;
  const dinlemeHazir = dosyalar?.hearing.is_there ?? false;
  const kartHazir = dosyalar?.on_card?.is_there ?? false;
  // biome-ignore lint/correctness/useExhaustiveDependencies: once its files are there, the ear is started anew
  useEffect(() => {
    let gecerli = true;
    setHazir(false);
    setNeden(null);
    kabuk
      .kulakAyarla(dil)
      .then((yeni) => gecerli && setDurum(yeni))
      .catch(bildir);
    return () => {
      gecerli = false;
    };
  }, [kabuk, dil, dinlemeHazir, kartHazir]);

  const indir = async (parca: SesParcasi) => {
    if (iniyor.current) {
      return;
    }
    iniyor.current = true;
    setIndirmeSorunu(null);
    setInen({ parca, bayt: 0 });
    try {
      const son = await kabuk.sesDosyalariniIndir(parca, (bayt) => setInen({ parca, bayt }));
      if (son !== "done" && son !== "stopped") {
        setIndirmeSorunu({ parca, neden: son });
      }
    } catch (hata) {
      setIndirmeSorunu({ parca, neden: "unreachable" });
      bildir(hata);
    } finally {
      iniyor.current = false;
      setInen(null);
      await dosyalaraBak();
    }
  };

  const deger: SesliSecimi = {
    ayar,
    onDegistir: degistir,
    kulak: { durum, hazir, neden },
    tusDurumu,
    dosyalar,
    inen,
    indirmeSorunu,
    onIndir: (parca) => void indir(parca),
    onDurdur: () => void kabuk.indirmeyiDurdur().catch(bildir),
    onDene: (metin) => {
      kabuk
        .sus()
        .then(() => kabuk.soyle(metin, ayar.ses, ayar.dil))
        .catch(bildir);
    },
    onOrtala: () => void kabuk.cevabiOrtala().catch(bildir),
    dikte: kabuk,
  };
  return <SesliBaglami value={deger}>{children}</SesliBaglami>;
}
