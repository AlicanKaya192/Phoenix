import { useState } from "react";
import { HESAP_RAPORLARI } from "../ayarlar/ornekVeri";
import { SesliBaglami } from "../sesli/SesliSaglayici";
import { ORNEK_SESLI } from "../sesli/SesliTasarimi";
import type { SesliAyari } from "../sesli/sesliAyari";
import { Rehber } from "./Rehber";

/** The introduction in the design-data mode. */
export function RehberTasarimi() {
  const [sira, setSira] = useState(0);
  const [ayar, setAyar] = useState(ORNEK_SESLI.ayar);
  const sesli = {
    ...ORNEK_SESLI,
    ayar,
    onDegistir: (degisen: Partial<SesliAyari>) => setAyar({ ...ayar, ...degisen }),
  };
  return (
    <SesliBaglami value={sesli}>
      <Rehber
        sira={sira}
        onSira={setSira}
        ajanlar={HESAP_RAPORLARI}
        onAyar={() => {}}
        onVaultAc={() => {}}
        onKapat={() => setSira(0)}
      />
    </SesliBaglami>
  );
}
