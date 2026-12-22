import type { ComponentProps } from "react";
import { AYAR_SAYFALARI, AyarlarKabugu } from "./AyarlarKabugu";
import { GenelSayfasi } from "./GenelSayfasi";
import { GorunumSayfasi } from "./GorunumSayfasi";
import { GuvenlikSayfasi } from "./GuvenlikSayfasi";
import { HakkindaSayfasi } from "./HakkindaSayfasi";
import { HesaplarSayfasi } from "./HesaplarSayfasi";
import { KomutKurallari } from "./KomutKurallari";
import * as ornek from "./ornekVeri";

const ETKISIZ = () => {};

export type AyarEkrani =
  "genel" | "gorunum" | "hesaplar" | "hesaplar-uyari" | "guvenlik" | "komut-kurallari" | "hakkinda";

/** The view of a page that its menu entry stands for. */
const MENU_SAYFASI = { "komut-kurallari": "guvenlik", "hesaplar-uyari": "hesaplar" } as const;

/** A settings page exactly as the design draws it, sample data and unsupported controls included. */
export function AyarlarTasarimi({ ekran }: { ekran: AyarEkrani }) {
  return (
    <AyarlarKabugu
      sayfalar={AYAR_SAYFALARI}
      aktif={
        ekran === "komut-kurallari" || ekran === "hesaplar-uyari" ? MENU_SAYFASI[ekran] : ekran
      }
      tasarim
    >
      <Govde ekran={ekran} />
    </AyarlarKabugu>
  );
}

function Govde({ ekran }: { ekran: AyarEkrani }) {
  switch (ekran) {
    case "genel":
      return <GenelSayfasi acilistaBaslat={false} tumu />;
    case "gorunum":
      return <GorunumSayfasi secili="phoenix" tumu />;
    case "hesaplar":
      return <OrnekHesaplar kotalar={ornek.KOTALAR} sinir={ornek.AYNI_ANDA} uyari={false} />;
    case "hesaplar-uyari":
      return <OrnekHesaplar kotalar={ornek.DOLAN_KOTALAR} sinir={ornek.COK_AJAN} uyari />;
    case "guvenlik":
      return <GuvenlikSayfasi kabuk="ask_always" dosya="free_in_project" tumu />;
    case "komut-kurallari":
      return <KomutKurallari kurallar={ornek.KURALLAR} tumu />;
    case "hakkinda":
      return <HakkindaSayfasi surum={ornek.SURUM} tumu />;
  }
}

type OrnekHesaplarProps = Pick<
  ComponentProps<typeof HesaplarSayfasi>,
  "kotalar" | "sinir" | "uyari"
>;

function OrnekHesaplar(ornekler: OrnekHesaplarProps) {
  return (
    <HesaplarSayfasi
      raporlar={ornek.HESAP_RAPORLARI}
      onGiris={ETKISIZ}
      onSayfaAc={ETKISIZ}
      simdi={() => ornek.HESAP_SIMDI}
      tumu
      {...ornekler}
    />
  );
}
