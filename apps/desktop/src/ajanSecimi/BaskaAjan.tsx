import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { useSecimMetinleri } from "./metinler";

/** What a chat that goes on can do about an agent it was not begun with. */
export interface BaskaAjanIsleri {
  /** Whether the chat can be moved there; `off` where the user has not allowed that yet. */
  tasinir: (ajan: AjanTuru) => "yes" | "off" | "never";
  onTasi: (ajan: AjanTuru) => void;
  /** Where moving chats is allowed. */
  onAyar: () => void;
  onYeni: (ajan: AjanTuru) => void;
}

interface BaskaAjanProps {
  ajan: AjanTuru;
  simdiki: AjanTuru;
  isler: BaskaAjanIsleri;
}

/** In place of its models: a chat stays with its agent until it is moved. */
export function BaskaAjan({ ajan, simdiki, isler }: BaskaAjanProps) {
  const { baska: m } = useSecimMetinleri();
  const { ad } = AJAN_ADLARI[ajan];
  const tasinir = isler.tasinir(ajan);
  return (
    <div className="sec-panel">
      <b>{m.baslik(AJAN_ADLARI[simdiki].ad)}</b>
      <p>{{ yes: m.tasinir(ad), off: m.kapali(ad), never: m.tasinmaz(ad) }[tasinir]}</p>
      {tasinir === "yes" && (
        <IkincilDugme cesit="birincil" onClick={() => isler.onTasi(ajan)}>
          {m.tasi(ad)}
        </IkincilDugme>
      )}
      {tasinir === "off" && <IkincilDugme onClick={isler.onAyar}>{m.ayar}</IkincilDugme>}
      <IkincilDugme onClick={() => isler.onYeni(ajan)}>{m.yeni(ad)}</IkincilDugme>
    </div>
  );
}
