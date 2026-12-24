import { KayitHatasi } from "../ayarlar/GuvenlikSayfasi";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { EkipSayfasi } from "./EkipSayfasi";
import { type EkipCekirdegi, useEkip } from "./useEkip";

/** The agents and roles with the core behind them; what is shown is what the core holds. */
export function CanliEkip({ cekirdek }: { cekirdek: EkipCekirdegi }) {
  const a = useAyarMetinleri();
  const { ekip, hata, eylemler } = useEkip(cekirdek);
  const hataKarti = hata && (
    <KayitHatasi baslik={hata.okurken ? a.okunamadi : a.kaydedilemedi} neden={hata.neden} />
  );
  return ekip ? (
    <EkipSayfasi cekirdek={cekirdek} ekip={ekip} eylemler={eylemler} hata={hataKarti} />
  ) : (
    hataKarti
  );
}
