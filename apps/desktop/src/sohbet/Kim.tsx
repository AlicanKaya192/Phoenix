import type { Rol } from "../durum/sohbet";
import { AjanAvatari, Avatar } from "../ortak/Avatar";
import { AJAN_ADLARI, type AjanTuru, AVATAR_RENGI } from "../ortak/ajanlar";

interface KimProps {
  ajan: AjanTuru;
  alt: string | null;
  /** A role the agent plays: its name and letter, in the agent's colour. */
  rol?: Rol;
}

/** The line that opens an agent's block: avatar, name and what it is doing. */
export function Kim({ ajan, alt, rol }: KimProps) {
  return (
    <div className="who">
      {rol ? (
        <Avatar harf={rol.harf} renk={AVATAR_RENGI[ajan]} boyut={22} halka="var(--bg)" />
      ) : (
        <AjanAvatari tur={ajan} boyut={22} halka="var(--bg)" />
      )}
      <b>{rol?.ad ?? AJAN_ADLARI[ajan].ad}</b>
      {alt && <span>{alt}</span>}
    </div>
  );
}
