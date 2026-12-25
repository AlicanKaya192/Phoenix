import { type ReactNode, useState } from "react";
import type { AjanTuru } from "../ortak/ajanlar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { AjanSecici } from "../sohbet/YazmaKutusu";
import { alintiliMesaj } from "./alinti";
import { Belge } from "./Belge";
import type { BelgeSecimi } from "./bloklar";
import { useBelgeMetinleri } from "./metinler";
import { usePanelGenisligi } from "./PanelKenari";
import type { PanelAdi } from "./panelGenisligi";
import { YorumKutusu } from "./YorumKutusu";
import "./belge.css";

/** Who hears what the user says about a part of the document. */
export interface BelgeYorumu {
  ajan: AjanTuru;
  /** Takes the picked part and the comment as one message; rejects when it did not arrive. */
  onGonder: (mesaj: string) => Promise<void>;
  secici?: AjanSecici;
  /** A turn runs now. */
  calisiyor?: boolean;
}

interface BelgePaneliProps {
  /** Which width it remembers. */
  ad: PanelAdi;
  baslik: string;
  kapatma: string;
  onKapat: () => void;
  /** Markdown. */
  metin: string;
  /** Phoenix's own words, apart from the document. */
  ek?: ReactNode;
  /** Absent where nobody can be told, as in a chat that is only read. */
  yorum?: BelgeYorumu;
  /** The design's sample has a part picked from the start. */
  ilkSecim?: BelgeSecimi;
}

/** A document beside the chat, where a part of it can be picked and commented on. */
export function BelgePaneli({
  ad,
  baslik,
  kapatma,
  onKapat,
  metin,
  ek,
  yorum,
  ilkSecim,
}: BelgePaneliProps) {
  const m = useBelgeMetinleri();
  const { stil, kenar } = usePanelGenisligi(ad);
  const [secim, setSecim] = useState<BelgeSecimi | null>(ilkSecim ?? null);
  // It stays when the user picks another part, or none, before it is sent.
  const [yazilan, setYazilan] = useState("");

  const gonder = async () => {
    if (yorum && secim) {
      await yorum.onGonder(alintiliMesaj(secim.metin, yazilan));
      setYazilan("");
      setSecim(null);
    }
  };

  return (
    <aside className="yan-panel belge-panel" aria-label={baslik} style={stil}>
      {kenar}
      <div className="belge-bas">
        <Simge ad="file" boyut={15} renk="var(--muted)" />
        <b title={baslik}>{baslik}</b>
        <span className="sp" />
        <SimgeDugmesi simge="x" boyut={15} etiket={kapatma} onClick={onKapat} />
      </div>
      {yorum && <p className="belge-ipucu">{m.ipucu}</p>}
      <div className="belge-govde">
        <Belge
          metin={metin}
          secim={secim}
          onSec={yorum && setSecim}
          kutu={
            yorum &&
            secim && (
              <YorumKutusu
                ajan={yorum.ajan}
                secim={secim}
                yorum={yazilan}
                onYorum={setYazilan}
                onGonder={gonder}
                onVazgec={() => setSecim(null)}
                secici={yorum.secici}
                calisiyor={yorum.calisiyor}
              />
            )
          }
        />
      </div>
      {ek && <p className="belge-ek">{ek}</p>}
    </aside>
  );
}
