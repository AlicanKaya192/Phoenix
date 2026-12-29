import { type ReactNode, useId } from "react";
import { useAnaMenuMetinleri } from "../anaMenu/metinler";
import type { CanliSayfa } from "../ayarlar/Ayarlar";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { odagiIcerideTut, useIlkOdak } from "../ortak/pencereOdagi";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import { useRehberMetinleri } from "./metinler";
import "../uygulama/iceAktarma.css";
import "./rehber.css";
import {
  AdaSahnesi,
  AjanSahnesi,
  IzinSahnesi,
  KisayolSahnesi,
  SesliSahne,
  TarafSahnesi,
  TelefonSahnesi,
  VaultSahnesi,
} from "./Sahneler";

interface Bolum {
  ad: string;
  simge: SimgeAdi;
  baslik: string;
  metin: string;
  sahne: ReactNode;
  /** Where what it tells about is set up. */
  ayar?: { sayfa: CanliSayfa; dugme: string };
}

interface RehberProps {
  /** Which part is shown, counted from 0. */
  sira: number;
  onSira: (sira: number) => void;
  /** What the core says of the agents on this computer; `null` until it has answered. */
  ajanlar: readonly AgentReport[] | null;
  onAyar: (sayfa: CanliSayfa) => void;
  onKapat: () => void;
}

/** Shows somebody new what Phoenix can do, and leads to where each of it is switched on. */
export function Rehber({ sira, onSira, ajanlar, onAyar, onKapat }: RehberProps) {
  const m = useRehberMetinleri();
  const { sohbet, kod } = useAnaMenuMetinleri();
  const baslik = useId();
  const ileri = useIlkOdak<HTMLButtonElement>();
  const bolumler: readonly Bolum[] = [
    {
      ...m.ajanlar,
      simge: "bot",
      sahne: <AjanSahnesi raporlar={ajanlar} />,
      ayar: { sayfa: "hesaplar", dugme: m.ajanlar.dugme },
    },
    {
      ad: m.taraflar.ad(sohbet, kod),
      baslik: m.taraflar.baslik(sohbet, kod),
      metin: m.taraflar.metin(sohbet, kod),
      simge: "chat",
      sahne: <TarafSahnesi />,
    },
    {
      ...m.izin,
      simge: "shield",
      sahne: <IzinSahnesi />,
      ayar: { sayfa: "guvenlik", dugme: m.izin.dugme },
    },
    {
      ...m.ada,
      simge: "island",
      sahne: <AdaSahnesi />,
      ayar: { sayfa: "ada", dugme: m.ada.dugme },
    },
    {
      ...m.sesli,
      simge: "mic",
      sahne: <SesliSahne />,
      ayar: { sayfa: "ada", dugme: m.sesli.dugme },
    },
    {
      ...m.vault,
      simge: "book",
      sahne: <VaultSahnesi />,
      ayar: { sayfa: "vault", dugme: m.vault.dugme },
    },
    {
      ...m.telefon,
      simge: "phone",
      sahne: <TelefonSahnesi />,
      ayar: { sayfa: "telefon", dugme: m.telefon.dugme },
    },
    {
      ...m.kisayollar,
      simge: "kbd",
      sahne: <KisayolSahnesi />,
      ayar: { sayfa: "kisayollar", dugme: m.kisayollar.dugme },
    },
  ];
  const son = bolumler.length - 1;
  const bolum = bolumler[sira] ?? bolumler[0];
  if (!bolum) {
    return null;
  }
  const { ayar } = bolum;
  return (
    <div className="x4a-dim">
      <div
        className="reh-pencere"
        role="dialog"
        aria-modal="true"
        aria-label={m.baslik}
        aria-describedby={baslik}
        data-odak="icinde"
        onKeyDown={(olay) => {
          odagiIcerideTut(olay);
          if (olay.key === "Escape") {
            onKapat();
          }
        }}
      >
        <nav className="reh-bolumler" aria-label={m.bolumler}>
          <h2>{m.baslik}</h2>
          {bolumler.map(({ ad, simge }, yeri) => (
            <button
              key={ad}
              type="button"
              aria-current={yeri === sira ? "step" : undefined}
              onClick={() => onSira(yeri)}
            >
              <Simge ad={simge} boyut={16} />
              <span>{ad}</span>
            </button>
          ))}
        </nav>
        <div className="reh-icerik">
          <SimgeDugmesi simge="x" etiket={m.kapat} onClick={onKapat} />
          {bolum.sahne}
          <div className="reh-anlati" id={baslik} aria-live="polite">
            <h3>{bolum.baslik}</h3>
            <p>{bolum.metin}</p>
          </div>
          <div className="reh-alt">
            {ayar && (
              <IkincilDugme simge="gear" onClick={() => onAyar(ayar.sayfa)}>
                {ayar.dugme}
              </IkincilDugme>
            )}
            <span className="sp" />
            <span className="reh-sayi">{m.kacinci(sira + 1, bolumler.length)}</span>
            {sira > 0 && <IkincilDugme onClick={() => onSira(sira - 1)}>{m.geri}</IkincilDugme>}
            <button
              ref={ileri}
              type="button"
              className="btn2 pri"
              onClick={() => (sira === son ? onKapat() : onSira(sira + 1))}
            >
              {sira === son ? m.basla : m.ileri}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
