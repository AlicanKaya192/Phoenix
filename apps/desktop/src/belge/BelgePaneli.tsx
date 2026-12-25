import { type ReactNode, useState } from "react";
import type { AjanTuru } from "../ortak/ajanlar";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { DocumentChoices } from "../protokol/uretilen/DocumentChoices";
import type { AjanSecici } from "../sohbet/YazmaKutusu";
import { alintiliMesaj } from "./alinti";
import { Belge } from "./Belge";
import { BicimCubugu } from "./BicimCubugu";
import type { BelgeSecimi } from "./bloklar";
import { hucreyiYaz } from "./duzenle";
import { useBelgeMetinleri } from "./metinler";
import { usePanelGenisligi } from "./PanelKenari";
import type { PanelAdi } from "./panelGenisligi";
import { HucreBaglami, type HucreIslevleri } from "./SecmeliHucre";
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

/** What the user changes by hand; the agent is not asked. */
export interface BelgeDuzenleme {
  secenekler: readonly DocumentChoices[];
  /** Takes the whole new Markdown; rejects when it was not kept. */
  onKaydet: (metin: string) => Promise<void>;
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
  /** Absent where the document is only read or commented on. */
  duzenleme?: BelgeDuzenleme;
  /** The design's sample has a part picked from the start. */
  ilkSecim?: BelgeSecimi;
}

/** A document beside the chat, where a part of it can be picked and commented on. */
export function BelgePaneli({
  ad,
  baslik,
  kapatma,
  onKapat,
  metin: gelenMetin,
  ek,
  yorum,
  duzenleme,
  ilkSecim,
}: BelgePaneliProps) {
  const m = useBelgeMetinleri();
  const { stil, kenar } = usePanelGenisligi(ad);
  const [secim, setSecim] = useState<BelgeSecimi | null>(ilkSecim ?? null);
  // It stays when the user picks another part, or none, before it is sent.
  const [yazilan, setYazilan] = useState("");
  const { metin, mesgul, kaydedilmedi, kaydet } = useElleDuzenleme(gelenMetin, duzenleme);
  const hucreler: HucreIslevleri | null = duzenleme
    ? {
        secenekler: duzenleme.secenekler,
        onSec: (yer, secilen) => kaydet(hucreyiYaz(metin, yer, secilen)),
        mesgul,
      }
    : null;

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
      {yorum && <p className="belge-ipucu">{duzenleme ? m.duzenlemeIpucu : m.ipucu}</p>}
      {kaydedilmedi && (
        <p className="belge-gitmedi belge-kaydedilmedi" role="alert">
          <Simge ad="alert" boyut={14} />
          {m.kaydedilmedi}
        </p>
      )}
      <div className="belge-govde">
        <HucreBaglami value={hucreler}>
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
                  bicimler={
                    secim.yer &&
                    !mesgul && (
                      <BicimCubugu
                        key={`${secim.yer.bas}-${secim.metin}-${secim.yer.kacinci}`}
                        kaynak={metin}
                        yer={secim.yer}
                        onDegistir={(yeni) => {
                          setSecim(null);
                          kaydet(yeni);
                        }}
                      />
                    )
                  }
                />
              )
            }
          />
        </HucreBaglami>
      </div>
      {ek && <p className="belge-ek">{ek}</p>}
    </aside>
  );
}

/** The document as the user has it, from the moment they change it until the core has kept it. */
function useElleDuzenleme(gelen: string, duzenleme: BelgeDuzenleme | undefined) {
  const [yerel, setYerel] = useState<{ once: string; metin: string } | null>(null);
  const [kaydedilmedi, setKaydedilmedi] = useState(false);
  // Another version has come: it is the one that counts, the user's own or the agent's.
  const suren = yerel?.once === gelen ? yerel : null;

  const kaydet = async (metin: string) => {
    if (!duzenleme || suren || metin === gelen) {
      return;
    }
    setYerel({ once: gelen, metin });
    setKaydedilmedi(false);
    try {
      await duzenleme.onKaydet(metin);
    } catch (hata) {
      console.error("phoenix: the change to the document was not kept", hata);
      setYerel(null);
      setKaydedilmedi(true);
    }
  };
  return {
    metin: suren?.metin ?? gelen,
    mesgul: suren !== null,
    kaydedilmedi,
    kaydet: (metin: string) => void kaydet(metin),
  };
}
