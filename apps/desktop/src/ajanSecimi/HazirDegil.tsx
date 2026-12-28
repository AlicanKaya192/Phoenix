import type { ReactNode } from "react";
import { birlestir } from "../dil/dil";
import { useKapsayiciMetinleri } from "../kapsayici/metinler";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { usePolitikaMetinleri } from "../politika/metinler";
import type { AgentState } from "../protokol/uretilen/AgentState";
import { useSohbetMetinleri } from "../sohbet/metinler";

export type HazirDurum = Extract<AgentState, { status: "ready" | "version_untested" }>;

export function kullanilabilirMi(durum: AgentState): durum is HazirDurum {
  return durum.status === "ready" || durum.status === "version_untested";
}

interface HazirDegilProps {
  ajan: AjanTuru;
  durum: Exclude<AgentState, HazirDurum>;
  onYeniden: () => void;
}

/**
 * Why the agent has no models to offer. No terminal or install button: the
 * shell cannot open them yet, and a button that does nothing is not drawn.
 */
export function HazirDegil({ ajan, durum, onYeniden }: HazirDegilProps) {
  const s = useSohbetMetinleri();
  const politika = usePolitikaMetinleri();
  const kapsayici = useKapsayiciMetinleri();
  const { urun, komut } = AJAN_ADLARI[ajan];
  const icerik = (): { baslik: string; aciklama: ReactNode } => {
    switch (durum.status) {
      case "not_allowed":
        return { baslik: politika.ajanBaslik(urun), aciklama: politika.ajanAciklama };
      case "container_not_ready":
        return { baslik: kapsayici.baslamadi, aciklama: kapsayici.engel[durum.problem] };
      case "login_required":
        return { baslik: s.girisYok(urun), aciklama: s.girisAciklama(urun) };
      case "cli_missing":
        return {
          baslik: s.cliYok(urun),
          aciklama: birlestir(s.cliYokAciklama(komut, (metin) => <code>{metin}</code>)),
        };
      case "version_unsupported":
        return {
          baslik: s.surumDesteklenmiyor(urun),
          aciklama: `${s.kurulu}: ${durum.installed} · ${s.ilkSurum}: ${durum.minimum}`,
        };
    }
  };
  const { baslik, aciklama } = icerik();
  return (
    <div className="sec-panel">
      <b>{baslik}</b>
      <p>{aciklama}</p>
      {/* Trying again changes nothing while the policy file says no. */}
      {durum.status !== "not_allowed" && (
        <IkincilDugme onClick={onYeniden}>{s.yenidenDene}</IkincilDugme>
      )}
    </div>
  );
}
