import { AjanAvatari, Avatar } from "../ortak/Avatar";
import { AJAN_ADLARI, type AjanTuru, AVATAR_HARFI, AVATAR_RENGI } from "../ortak/ajanlar";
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

export function ajanAdi(ajan: AjanTuru, ad: string | null): string {
  return ad ?? AJAN_ADLARI[ajan].ad;
}

/** A user's own agent shows its name's first letter in its CLI's colour. */
export function avatarHarfi(ajan: AjanTuru, ad: string | null): string {
  return ad?.charAt(0) ?? AVATAR_HARFI[ajan];
}

interface OdaAvatariProps {
  ajan: AjanTuru;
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
