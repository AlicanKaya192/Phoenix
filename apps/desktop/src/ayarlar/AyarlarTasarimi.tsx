import { AYAR_SAYFALARI, AyarlarKabugu } from "./AyarlarKabugu";
import { GenelSayfasi } from "./GenelSayfasi";
import { GorunumSayfasi } from "./GorunumSayfasi";
import { GuvenlikSayfasi } from "./GuvenlikSayfasi";
import { HakkindaSayfasi } from "./HakkindaSayfasi";
import { HesaplarSayfasi } from "./HesaplarSayfasi";
import { KomutKurallari } from "./KomutKurallari";
import * as ornek from "./ornekVeri";

export type AyarEkrani =
  "genel" | "gorunum" | "hesaplar" | "guvenlik" | "komut-kurallari" | "hakkinda";

/** A settings page exactly as the design draws it, sample data and unsupported controls included. */
export function AyarlarTasarimi({ ekran }: { ekran: AyarEkrani }) {
  return (
    <AyarlarKabugu
      sayfalar={AYAR_SAYFALARI}
      aktif={ekran === "komut-kurallari" ? "guvenlik" : ekran}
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
      return <HesaplarSayfasi ajanlar={ornek.HESAPLAR} tumu />;
    case "guvenlik":
      return <GuvenlikSayfasi kabuk="ask_always" dosya="free_in_project" tumu />;
    case "komut-kurallari":
      return <KomutKurallari kurallar={ornek.KURALLAR} tumu />;
    case "hakkinda":
      return <HakkindaSayfasi surum={ornek.SURUM} tumu />;
  }
}
