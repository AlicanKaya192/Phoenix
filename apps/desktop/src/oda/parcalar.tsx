import { AjanAvatari, Avatar } from "../ortak/Avatar";
import { AJAN_ADLARI, AVATAR_HARFI, AVATAR_RENGI, type AvatarTuru } from "../ortak/ajanlar";
import type { AjanHali } from "./odaDurumu";

export const YUZEY = "var(--surface)";

export const HAL_RENGI: Record<AjanHali, string> = {
  calisiyor: "ok",
  izin: "acc",
  sirada: "wait",
  askida: "wait",
  sessiz: "wait",
  bosta: "idle",
};

/** Local models are only in the design's sample data so far. */
const YEREL_AD = "Yerel";

export function ajanAdi(ajan: AvatarTuru, ad: string | null): string {
  return ad ?? (ajan === "yerel" ? YEREL_AD : AJAN_ADLARI[ajan].ad);
}

/** A user's own agent shows its name's first letter in its CLI's colour. */
export function avatarHarfi(ajan: AvatarTuru, ad: string | null): string {
  return ad?.charAt(0) ?? AVATAR_HARFI[ajan];
}

interface OdaAvatariProps {
  ajan: AvatarTuru;
  ad: string | null;
  boyut: number;
}

export function OdaAvatari({ ajan, ad, boyut }: OdaAvatariProps) {
  return ad === null ? (
    <AjanAvatari tur={ajan} boyut={boyut} halka={YUZEY} />
  ) : (
    <Avatar harf={avatarHarfi(ajan, ad)} renk={AVATAR_RENGI[ajan]} boyut={boyut} halka={YUZEY} />
  );
}
