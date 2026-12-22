import type { ComponentProps } from "react";
import { VARSAYILAN } from "../codexIzinleri/erisim";
import { DilBaglami } from "../dil/dil";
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
  | "genel"
  | "dil"
  | "dil-almanca"
  | "gorunum"
  | "hesaplar"
  | "hesaplar-uyari"
  | "guvenlik"
  | "yardim"
  | "komut-kurallari"
  | "hakkinda"
  | CodexEkrani;

/** The frames of Codex's settings: at rest, before each loosening, and loosened. */
const CODEX_EKRANLARI = {
  codex: {},
  "codex-gevsetilirken": { codexSorusu: "when_needed" },
  "codex-gevsetildi": { codex: { erisim: ornek.GEVSEK_CODEX, uyariGizli: true } },
  "codex-hic": { codexSorusu: "never" },
  "codex-her-yer": { codexSorusu: "everywhere" },
} as const;
type CodexEkrani = keyof typeof CODEX_EKRANLARI;

function codexMi(ekran: AyarEkrani): ekran is CodexEkrani {
  return ekran in CODEX_EKRANLARI;
}

/** The page whose menu entry stands for a view. */
function menuSayfasi(ekran: AyarEkrani) {
  if (ekran === "komut-kurallari" || ekran === "yardim" || codexMi(ekran)) {
    return "guvenlik";
  }
  if (ekran === "dil" || ekran === "dil-almanca") {
    return "genel";
  }
  return ekran === "hesaplar-uyari" ? "hesaplar" : ekran;
}

/** A settings page exactly as the design draws it, sample data and unsupported controls included. */
export function AyarlarTasarimi({ ekran }: { ekran: AyarEkrani }) {
  if (ekran === "dil-almanca") {
    return (
      <DilBaglami value="de">
        <AyarlarTasarimi ekran="genel" />
      </DilBaglami>
    );
  }
  return (
    <AyarlarKabugu sayfalar={AYAR_SAYFALARI} aktif={menuSayfasi(ekran)} tasarim>
      <Govde ekran={ekran} />
    </AyarlarKabugu>
  );
}

function Govde({ ekran }: { ekran: AyarEkrani }) {
  if (codexMi(ekran)) {
    return (
      <GuvenlikSayfasi
        kabuk="ask_always"
        dosya="free_in_project"
        codex={{ erisim: VARSAYILAN, uyariGizli: false }}
        {...CODEX_EKRANLARI[ekran]}
        tumu
      />
    );
  }
  switch (ekran) {
    case "genel":
    case "dil-almanca":
      return <GenelSayfasi acilistaBaslat={false} tumu />;
    case "dil":
      return <GenelSayfasi acilistaBaslat={false} dilAcik tumu />;
    case "gorunum":
      return <GorunumSayfasi secili="phoenix" tumu />;
    case "hesaplar":
      return <OrnekHesaplar kotalar={ornek.KOTALAR} sinir={ornek.AYNI_ANDA} uyari={false} />;
    case "hesaplar-uyari":
      return <OrnekHesaplar kotalar={ornek.DOLAN_KOTALAR} sinir={ornek.COK_AJAN} uyari />;
    case "guvenlik":
      return <GuvenlikSayfasi kabuk="ask_always" dosya="free_in_project" tumu />;
    case "yardim":
      return <GuvenlikSayfasi kabuk="ask_always" dosya="free_in_project" yardimAcik tumu />;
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
