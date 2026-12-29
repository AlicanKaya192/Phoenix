import { useState } from "react";
import { HESAP_RAPORLARI } from "../ayarlar/ornekVeri";
import { Rehber } from "./Rehber";

/** The introduction in the design-data mode. */
export function RehberTasarimi() {
  const [sira, setSira] = useState(0);
  return (
    <Rehber
      sira={sira}
      onSira={setSira}
      ajanlar={HESAP_RAPORLARI}
      onAyar={() => {}}
      onVaultAc={() => {}}
      onKapat={() => setSira(0)}
    />
  );
}
