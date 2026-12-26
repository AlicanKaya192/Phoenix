import type { ReactNode } from "react";
import { ORNEK_CEKIRDEK } from "../sorulanModel/ornekModeller";
import { ORNEK_TARIFLER } from "../tarif/ornekTarifler";
import { Cerceve } from "../uygulama/Cerceve";
import { useRutinMetinleri } from "./metinler";
import * as ornek from "./ornekRutinler";
import { RutinFormu } from "./RutinFormu";
import { RutinListesi, rutinAjani } from "./RutinListesi";
import { RutinSayfasi } from "./RutinSayfasi";

const hicbirSey = () => {};
const ISLER = {
  onAcKapat: hicbirSey,
  onDuzenle: hicbirSey,
  onSil: hicbirSey,
  onKacirilan: hicbirSey,
  onIzin: hicbirSey,
  onDurdur: async () => null,
  onDene: async () => null,
  onSohbetiAc: hicbirSey,
};

/** The design's frames of the routines: the list, the warning over it, and the form. */
export function RutinTasarimi({
  hal,
  kenar,
}: {
  hal: "liste" | "uyari" | "yeni";
  kenar: ReactNode;
}) {
  const m = useRutinMetinleri();
  if (hal === "yeni") {
    return (
      <Cerceve kenar={kenar}>
        <RutinSayfasi baslik={m.form.yeniBaslik} onKapat={hicbirSey}>
          <RutinFormu
            cekirdek={ORNEK_CEKIRDEK}
            ilk={ornek.YAZILAN_RUTIN}
            projeler={ornek.ORNEK_PROJELER}
            onKlasorSec={async () => null}
            tanimlar={ornek.ORNEK_TANIMLAR}
            tarifler={ORNEK_TARIFLER.recipes}
            ajanlar={ornek.ORNEK_LISTE.agents}
            sinirsizAjanlar={ornek.ORNEK_LISTE.agents_without_limit}
            sonrakiler={async () => ornek.ORNEK_SONRAKILER}
            onKaydet={async () => null}
            onVazgec={hicbirSey}
          />
        </RutinSayfasi>
      </Cerceve>
    );
  }
  return (
    <Cerceve kenar={kenar}>
      <RutinSayfasi baslik={m.baslik} onYeni={hicbirSey} onKapat={hicbirSey}>
        <RutinListesi
          liste={ornek.ORNEK_LISTE}
          ajanAdi={(rutin) =>
            rutinAjani(
              rutin,
              ornek.ORNEK_TANIMLAR.find(({ id }) => id === rutin.draft.definition_id)?.name,
            )
          }
          isler={ISLER}
          bekliyor={false}
          ilkAcilan={hal === "uyari" ? ornek.KAPALI_RUTIN : undefined}
        />
      </RutinSayfasi>
    </Cerceve>
  );
}
