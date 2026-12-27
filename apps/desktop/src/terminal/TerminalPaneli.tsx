import { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import type { TerminalEkrani } from "./ekran";
import { KapatmaSorusu } from "./KapatmaSorusu";
import { useTerminalMetinleri } from "./metinler";
import { SecimKutusu } from "./SecimKutusu";
import { TerminalCercevesi } from "./TerminalCercevesi";
import type { Terminaller } from "./terminaller";

/** A quote is read with the message; more of a terminal is better written to a file. */
export const EN_UZUN_SECIM = 20_000;

/** What became of the words that were to be added to a message. */
export type EklemeSonucu = { durum: "eklendi"; gizlenen: number } | { durum: "dolu" };

interface TerminalPaneliProps {
  terminaller: Terminaller;
  /** The folder a new one opens in; `null` is the user's own. */
  klasor: string | null;
  /** It has the column beside the chat to itself. */
  dolu: boolean;
  /** Adds what the user marked to the message they are writing; absent where none is written. */
  onMesajaEkle?: (metin: string) => Promise<EklemeSonucu>;
  /** The panel goes; the terminals in it stay. */
  onGizle: () => void;
}

export function TerminalPaneli({
  terminaller,
  klasor,
  dolu,
  onMesajaEkle,
  onGizle,
}: TerminalPaneliProps) {
  const m = useTerminalMetinleri();
  const { sekmeler, secili, aciliyor, acilamadi } = useSyncExternalStore(
    terminaller.dinle,
    terminaller.durum,
  );
  const [kapanacak, setKapanacak] = useState<{ nolar: number[]; calisanlar: string[] } | null>(
    null,
  );
  const [bildirim, setBildirim] = useState<string | null>(null);
  const acik = sekmeler.find((sekme) => sekme.no === secili) ?? null;

  const yeni = () => void terminaller.ac(klasor, m.terminal);
  const ilk = useRef(yeni);
  const bosBasladi = useRef(sekmeler.length === 0);
  useEffect(() => {
    // Whoever opens the panel wants a terminal in it.
    if (bosBasladi.current) {
      bosBasladi.current = false;
      ilk.current();
    }
  }, []);

  const kapat = (nolar: number[]) => {
    for (const no of nolar) {
      terminaller.kapat(no);
    }
    setKapanacak(null);
    if (terminaller.durum().sekmeler.length === 0) {
      onGizle();
    }
  };
  const kapatmayiSor = async (nolar: number[]) => {
    const calisanlar = await terminaller.calisanlar(nolar);
    if (calisanlar.length > 0) {
      setKapanacak({ nolar, calisanlar });
    } else {
      kapat(nolar);
    }
  };

  // The user ended the last shell from within.
  const vardi = useRef(false);
  useEffect(() => {
    if (vardi.current && sekmeler.length === 0 && !aciliyor) {
      onGizle();
    }
    vardi.current = sekmeler.length > 0;
  }, [sekmeler, aciliyor, onGizle]);

  const secim = acik?.secim ?? "";
  useEffect(() => {
    if (secim !== "") {
      setBildirim(null);
    }
  }, [secim]);
  const engel = !onMesajaEkle ? m.sohbetYok : secim.length > EN_UZUN_SECIM ? m.cokUzun : null;
  const ekle = async () => {
    if (!onMesajaEkle || !acik) {
      return;
    }
    try {
      const sonuc = await onMesajaEkle(secim);
      setBildirim(sonuc.durum === "dolu" ? m.dolu : m.eklendi(sonuc.gizlenen));
      if (sonuc.durum === "eklendi") {
        acik.ekran.secimiBirak();
      }
    } catch {
      setBildirim(m.eklenemedi);
    }
  };

  return (
    <>
      <TerminalCercevesi
        dolu={dolu}
        sekmeler={sekmeler}
        secili={secili}
        onSec={(no) => terminaller.sec(no)}
        onSekmeKapat={(no) => void kapatmayiSor([no])}
        onYeni={yeni}
        onKapat={() => void kapatmayiSor(sekmeler.map(({ no }) => no))}
        secim={
          <>
            {secim !== "" && (
              <SecimKutusu
                satir={secim.split("\n").length}
                engel={engel}
                onEkle={() => void ekle()}
                onBirak={() => acik?.ekran.secimiBirak()}
              />
            )}
            <p className="trm-bildirim" role="status">
              {bildirim}
            </p>
          </>
        }
      >
        {acik ? (
          <Ekran key={acik.no} ekran={acik.ekran} />
        ) : (
          <p className="trm-bos" role={acilamadi ? "alert" : undefined}>
            {acilamadi ? m.acilamadi : m.aciliyor}
          </p>
        )}
      </TerminalCercevesi>
      {kapanacak && (
        <KapatmaSorusu
          calisanlar={kapanacak.calisanlar}
          onDurdur={() => kapat(kapanacak.nolar)}
          onGizle={() => {
            setKapanacak(null);
            onGizle();
          }}
          onVazgec={() => setKapanacak(null)}
        />
      )}
    </>
  );
}

/** Gives the terminal its place, and keeps it as large as that. */
function Ekran({ ekran }: { ekran: TerminalEkrani }) {
  const yer = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    if (!yer.current) {
      return;
    }
    ekran.yerlestir(yer.current);
    ekran.sigdir();
    ekran.odaklan();
    if (typeof ResizeObserver === "undefined") {
      return;
    }
    const boyut = new ResizeObserver(() => ekran.sigdir());
    boyut.observe(yer.current);
    return () => boyut.disconnect();
  }, [ekran]);
  return <div ref={yer} className="trm-yer" />;
}
