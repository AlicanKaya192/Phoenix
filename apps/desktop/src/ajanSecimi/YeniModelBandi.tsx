import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import { useSecimMetinleri } from "./metinler";
import type { ModelHaberi } from "./yeniModel";
import "./ajanSecimi.css";

interface YeniModelBandiProps {
  haberler: readonly ModelHaberi[];
  onKapat: (ajan: AjanTuru) => void;
}

/** Above a chat: which agent goes on with another model, until the user has read it. */
export function YeniModelBandi({ haberler, onKapat }: YeniModelBandiProps) {
  const m = useSecimMetinleri().yeniModel;
  return haberler.map(({ ajan, eski, yeni, yeniSurum }) => (
    <div key={ajan} className="ymb" role="status">
      <AjanLogosu tur={ajan} boyut={20} halka="var(--bg)" />
      <b>{yeniSurum ? m.cikti(yeni) : m.degisti(yeni)}</b>
      <span className="faint">{m.aciklama(AJAN_ADLARI[ajan].ad, eski)}</span>
      <button
        type="button"
        className="ibtn"
        aria-label={`${m.kapat}: ${yeni}`}
        title={m.kapat}
        onClick={() => onKapat(ajan)}
      >
        <Simge ad="x" boyut={14} />
      </button>
    </div>
  ));
}
