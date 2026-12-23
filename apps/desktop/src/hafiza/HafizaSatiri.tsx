import {
  createContext,
  type ReactNode,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { Simge } from "../ortak/Simge";
import type { MemoryEntry } from "../protokol/uretilen/MemoryEntry";
import type { HafizaSor } from "./istek";
import { useHafizaMetinleri } from "./metinler";
import "./hafiza.css";

/** What a session proposed, as the core holds it now; the session's record has only their ids. */
interface OturumunOnerileri {
  /** `null` while the core has not answered. */
  kayitlar: readonly MemoryEntry[] | null;
  /** The last request did not work. */
  olmadi: boolean;
  /** Resolves to whether the text was still the one that was answered. */
  cevapla: (kayit: MemoryEntry, kaydet: boolean) => Promise<boolean>;
}

const OneriBaglami = createContext<OturumunOnerileri | null>(null);

interface OturumHafizasiProps {
  oturum: string;
  /** The ids of the session's proposals; a new one asks again. */
  oneriler: readonly string[];
  sor: HafizaSor;
  children: ReactNode;
}

/** Reads the texts of a session's proposals once for all of its rows. */
export function OturumHafizasi({ oturum, oneriler, sor, children }: OturumHafizasiProps) {
  const [kayitlar, setKayitlar] = useState<readonly MemoryEntry[] | null>(null);
  const [olmadi, setOlmadi] = useState(false);
  const sayi = oneriler.length;

  const oku = useCallback(async () => {
    const cevap = await sor({ ask: "of_session", session_id: oturum });
    if (cevap.reply === "entries") {
      setKayitlar(cevap.entries);
    }
  }, [sor, oturum]);

  const dene = useCallback(async (is: () => Promise<boolean>) => {
    try {
      const sonuc = await is();
      setOlmadi(false);
      return sonuc;
    } catch (hata) {
      console.error("phoenix: the memory did not answer", hata);
      setOlmadi(true);
      return true;
    }
  }, []);

  useEffect(() => {
    // Proposals are only added to a record, so their number tells of a new one.
    if (sayi > 0) {
      void dene(async () => {
        await oku();
        return true;
      });
    }
  }, [sayi, oku, dene]);

  const cevapla = useCallback(
    ({ id, fingerprint }: MemoryEntry, keep: boolean) =>
      dene(async () => {
        const cevap = await sor({ ask: "answer", id, fingerprint, keep });
        await oku();
        return cevap.reply !== "changed";
      }),
    [sor, oku, dene],
  );

  const deger = useMemo(() => ({ kayitlar, olmadi, cevapla }), [kayitlar, olmadi, cevapla]);
  return <OneriBaglami value={deger}>{children}</OneriBaglami>;
}

/** A proposal where it was made. The whole text is there: a yes is to what is seen. */
export function HafizaSatiri({ kimlik }: { kimlik: string }) {
  const m = useHafizaMetinleri();
  const oneriler = useContext(OneriBaglami);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [degisti, setDegisti] = useState(false);
  const kayit = oneriler?.kayitlar?.find(({ id }) => id === kimlik);

  const cevapla = async (kaydet: boolean) => {
    if (!oneriler || !kayit) {
      return;
    }
    setGonderiliyor(true);
    setDegisti(!(await oneriler.cevapla(kayit, kaydet)));
    setGonderiliyor(false);
  };

  const baslik = () => {
    if (oneriler?.kayitlar && !kayit) {
      return m.sohbetYok;
    }
    switch (kayit?.state) {
      case "kept":
        return m.sohbetKaydedildi;
      case "archived":
        return m.arsiv;
      default:
        return m.sohbetOnerisi;
    }
  };
  const sorun = oneriler?.olmadi ? m.yapilamadi : degisti ? m.degisti : null;
  return (
    <fieldset className="hfz-sohbet" aria-label={baslik()}>
      <Simge ad="hafiza" boyut={14} />
      <p>
        <b>{baslik()}</b>
        {kayit && <span className="hfz-metin">{kayit.text}</span>}
        {sorun && <em role="alert">{sorun}</em>}
      </p>
      {kayit?.state === "waiting" && (
        <span className="hfz-dugmeler">
          <button
            type="button"
            className="btn2 hfz-kucuk"
            disabled={gonderiliyor}
            onClick={() => void cevapla(false)}
          >
            {m.reddet}
          </button>
          <button
            type="button"
            className="btn2 pri hfz-kucuk"
            disabled={gonderiliyor}
            onClick={() => void cevapla(true)}
          >
            {m.kaydet}
          </button>
        </span>
      )}
    </fieldset>
  );
}
