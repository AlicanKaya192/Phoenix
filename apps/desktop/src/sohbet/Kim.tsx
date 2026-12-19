import { AjanAvatari } from "../ortak/Avatar";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";

/** The line that opens an agent's block: avatar, name and what it is doing. */
export function Kim({ ajan, alt }: { ajan: AjanTuru; alt: string | null }) {
  return (
    <div className="who">
      <AjanAvatari tur={ajan} boyut={22} halka="var(--bg)" />
      <b>{AJAN_ADLARI[ajan].ad}</b>
      {alt && <span>{alt}</span>}
    </div>
  );
}
