import { useDilSecimi } from "../dil/DilSaglayici";
import { DILLER, type Dil } from "../dil/dil";
import { Simge } from "../ortak/Simge";
import { AcilirSecim } from "./AcilirSecim";
import { useAyarMetinleri } from "./metinler";

/** Language names are written in their own language, whatever the interface speaks. */
const KENDI_ADLARI: Record<Dil, string> = {
  tr: "Türkçe",
  en: "English",
  zh: "中文",
  ko: "한국어",
  ja: "日本語",
  de: "Deutsch",
  "pt-BR": "Português (Brasil)",
  id: "Bahasa Indonesia",
  ru: "Русский",
  fr: "Français",
};

/** The language field and its list (v6b.py `dil_dugmesi`, `dil_listesi`). */
export function DilSecici({ ilkAcik }: { ilkAcik?: boolean }) {
  const m = useAyarMetinleri();
  const [dil, degistir] = useDilSecimi();
  const adlar = new Intl.DisplayNames(dil, { type: "language", languageDisplay: "standard" });
  return (
    <AcilirSecim
      etiket={m.dil}
      secenekler={DILLER.map((aday) => ({
        deger: aday,
        ad: KENDI_ADLARI[aday],
        dil: aday,
        not: adlar.of(aday),
      }))}
      secili={dil}
      onSec={degistir}
      simge={<Simge ad="globe" boyut={15} />}
      ilkAcik={ilkAcik}
    />
  );
}
