import { useCallback, useEffect, useRef, useState } from "react";
import { IstekHatasi, type Istemci } from "../protokol/istemci";
import type { SessionTree } from "../protokol/uretilen/SessionTree";
import { SorulanModelSecimi } from "../sorulanModel/SorulanModelSecimi";
import { useAgacMetinleri } from "./metinler";
import { OturumAgaci } from "./OturumAgaci";
import { kayitliOzetleyen, ozetleyeniKaydet } from "./ozetleyen";

/** Events come in bursts while an agent works; the tree is read once they pause. */
const YENILEME_MS = 1_500;

interface CanliAgacProps {
  cekirdek: Pick<Istemci, "istek">;
  oturum: string;
  /** Changes whenever a session was added or went on. */
  vesile: unknown;
  onAc: (oturum: string) => void;
  onKapat: () => void;
  simdi: () => Date;
}

/** What the core reads out of the records about a session's branches and its origin. */
export function CanliAgac({ cekirdek, oturum, vesile, onAc, onKapat, simdi }: CanliAgacProps) {
  const m = useAgacMetinleri();
  const [agac, setAgac] = useState<SessionTree | null>(null);
  const [okunamadi, setOkunamadi] = useState(false);
  const [ozetlenen, setOzetlenen] = useState<string | null>(null);
  const [ozetiOlmayan, setOzetiOlmayan] = useState<string | null>(null);
  const [ozetleyen, setOzetleyen] = useState(kayitliOzetleyen);
  const okuma = useRef(0);

  const oku = useCallback(async () => {
    okuma.current += 1;
    const sira = okuma.current;
    try {
      const cevap = await cekirdek.istek({
        method: "get_session_tree",
        params: { session_id: oturum },
      });
      if (sira === okuma.current && cevap.type === "session_tree") {
        setAgac(cevap.tree);
        setOkunamadi(false);
      }
    } catch {
      if (sira === okuma.current) {
        setAgac(null);
        setOkunamadi(true);
      }
    }
  }, [cekirdek, oturum]);

  useEffect(() => {
    void oku();
  }, [oku]);
  // biome-ignore lint/correctness/useExhaustiveDependencies: `vesile` is the reason to read again
  useEffect(() => {
    const bekleme = setTimeout(() => void oku(), YENILEME_MS);
    return () => clearTimeout(bekleme);
  }, [oku, vesile]);

  const ozetCikar = async (dal: string) => {
    setOzetlenen(dal);
    setOzetiOlmayan(null);
    try {
      await cekirdek.istek({
        method: "summarise_branch",
        params: { session_id: dal, model: ozetleyen },
      });
    } catch (hata) {
      setOzetiOlmayan(dal);
      if (!(hata instanceof IstekHatasi)) {
        console.error("phoenix: the branch could not be summed up", hata);
      }
    }
    setOzetlenen(null);
    await oku();
  };

  return (
    <OturumAgaci
      agac={agac}
      okunamadi={okunamadi}
      secili={oturum}
      ozetlenen={ozetlenen}
      ozetiOlmayan={ozetiOlmayan}
      onAc={onAc}
      onOzetCikar={(dal) => void ozetCikar(dal)}
      onKapat={onKapat}
      ozetleyen={
        <SorulanModelSecimi
          cekirdek={cekirdek}
          etiket={m.ozetleyen}
          secili={ozetleyen}
          bekliyor={ozetlenen !== null}
          onSec={(model) => {
            setOzetleyen(model);
            ozetleyeniKaydet(model);
          }}
        />
      }
      simdi={simdi()}
    />
  );
}
