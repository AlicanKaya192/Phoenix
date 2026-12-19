import { AVATAR_HARFI, AVATAR_RENGI, type AvatarTuru } from "./ajanlar";

/** The design draws an avatar's letter at this share of its size. */
const HARF_ORANI = 0.45;

interface AvatarProps {
  harf: string;
  /** A colour token, such as `var(--claude)`. */
  renk: string;
  boyut: number;
  /** The ring that separates overlapping avatars; the colour behind them. */
  halka: string;
}

/** A round letter mark; decorative, because the agent's name is always next to it. */
export function Avatar({ harf, renk, boyut, halka }: AvatarProps) {
  return (
    <span
      className="av"
      aria-hidden="true"
      style={{
        width: boyut,
        height: boyut,
        background: renk,
        boxShadow: `0 0 0 2px ${halka}`,
        fontSize: Math.floor(boyut * HARF_ORANI),
      }}
    >
      {harf}
    </span>
  );
}

interface AjanAvatariProps {
  tur: AvatarTuru;
  boyut: number;
  halka: string;
}

export function AjanAvatari({ tur, boyut, halka }: AjanAvatariProps) {
  return <Avatar harf={AVATAR_HARFI[tur]} renk={AVATAR_RENGI[tur]} boyut={boyut} halka={halka} />;
}
