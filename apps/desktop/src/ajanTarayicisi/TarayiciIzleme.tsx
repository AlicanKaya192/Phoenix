import { useEffect, useState } from "react";
import { usePanelGenisligi } from "../belge/PanelKenari";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { Istemci } from "../protokol/istemci";
import type { BrowserView } from "../protokol/uretilen/BrowserView";
import { Goruntu } from "../resim/Goruntu";
import { useTarayiciMetinleri } from "./metinler";
import "../onizleme/onizleme.css";
import "./ajanTarayicisi.css";

/** Often enough to follow the steps of an agent. */
export const IZLEME_ARASI_MS = 1_000;

type Gorunen = Extract<BrowserView, { state: "shown" }>;

/** What the chat's browser shows, for as long as somebody looks; the last picture stays. */
function useIzlenen(cekirdek: Pick<Istemci, "istek">, oturum: string) {
  const [gorunen, setGorunen] = useState<Gorunen | null>(null);
  const [kapali, setKapali] = useState(false);
  useEffect(() => {
    let gecerli = true;
    let sonraki: ReturnType<typeof setTimeout> | undefined;
    const bak = async () => {
      try {
        const cevap = await cekirdek.istek({
          method: "browser",
          params: { request: { kind: "watch", session_id: oturum } },
        });
        if (gecerli && cevap.type === "browser" && cevap.reply.kind === "view") {
          const { view } = cevap.reply;
          setKapali(view.state === "closed");
          if (view.state === "shown") {
            setGorunen(view);
          }
        }
      } catch (hata) {
        // The next look may succeed; what was seen last stays meanwhile.
        console.error("phoenix: the agent's browser could not be looked at", hata);
      }
      if (gecerli) {
        sonraki = setTimeout(() => void bak(), IZLEME_ARASI_MS);
      }
    };
    void bak();
    return () => {
      gecerli = false;
      clearTimeout(sonraki);
    };
  }, [cekirdek, oturum]);
  return { gorunen, kapali };
}

interface TarayiciIzlemeProps {
  cekirdek: Pick<Istemci, "istek">;
  oturum: string;
  onKapat: () => void;
}

/** Beside the chat: the page the agent is on in its own browser. It is only looked at. */
export function TarayiciIzleme({ cekirdek, oturum, onKapat }: TarayiciIzlemeProps) {
  const { izle: m } = useTarayiciMetinleri();
  const { stil, kenar } = usePanelGenisligi("tarayici");
  const { gorunen, kapali } = useIzlenen(cekirdek, oturum);
  return (
    <aside className="yan-panel onz" aria-label={m.baslik} style={stil}>
      {kenar}
      <div className="onz-bas">
        <span className="onz-adres">
          <Simge ad="globe" boyut={14} />
          <span className="mono izl-site">{gorunen?.site ?? m.baslik}</span>
        </span>
        <SimgeDugmesi simge="x" boyut={15} etiket={m.kapat} onClick={onKapat} />
      </div>
      <div className="onz-alan izl-alan">
        {gorunen ? (
          <Goruntu png={gorunen.png} alt={m.sayfa(gorunen.site ?? "")} />
        ) : (
          <div className="onz-bos">
            <span>{kapali ? m.kapali : m.bekliyor}</span>
          </div>
        )}
      </div>
      <div className="onz-alt" role="status">
        <Simge ad="info" boyut={13} />
        <span>{gorunen && kapali ? m.kapandi : m.yalnizBakilir}</span>
      </div>
    </aside>
  );
}
