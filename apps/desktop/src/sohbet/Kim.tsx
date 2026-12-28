import type { Rol, SecilenKural } from "../durum/sohbet";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { Avatar } from "../ortak/Avatar";
import { AJAN_ADLARI, type AjanTuru, AVATAR_RENGI } from "../ortak/ajanlar";
import { KuralRozeti } from "../yonlendirme/KuralRozeti";

interface KimProps {
  ajan: AjanTuru;
  alt: string | null;
  /** A role the agent plays: its name and letter, in the agent's colour. */
  rol?: Rol;
  /** The routing rule that had a say in the message it answers. */
  kural?: SecilenKural | null;
}

/** The line that opens an agent's block: avatar, name and what it is doing. */
export function Kim({ ajan, alt, rol, kural }: KimProps) {
  return (
    <div className="who">
      {rol ? (
        <Avatar harf={rol.harf} renk={AVATAR_RENGI[ajan]} boyut={22} halka="var(--bg)" />
      ) : (
        <AjanLogosu tur={ajan} boyut={22} halka="var(--bg)" />
      )}
      <b>{rol?.ad ?? AJAN_ADLARI[ajan].ad}</b>
      {alt && <span>{alt}</span>}
      {kural && <KuralRozeti kural={kural} />}
    </div>
  );
}
