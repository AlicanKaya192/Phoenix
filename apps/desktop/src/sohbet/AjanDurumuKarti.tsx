import type { ReactNode } from "react";
import { birlestir } from "../dil/dil";
import { useKapsayiciMetinleri } from "../kapsayici/metinler";
import { AJAN_ADLARI, type AjanTuru, KURULUM_SAYFASI } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { usePolitikaMetinleri } from "../politika/metinler";
import type { AgentState } from "../protokol/uretilen/AgentState";
import { useSohbetMetinleri } from "./metinler";

/** Every state but `ready`, which needs no card. */
export type HazirOlmayanDurum = Exclude<AgentState, { status: "ready" }>;

export function hazirDegilMi(durum: AgentState): durum is HazirOlmayanDurum {
  return durum.status !== "ready";
}

interface KartProps {
  cesit: "hata" | "uyari";
  simge: SimgeAdi;
  baslik: string;
  sag?: ReactNode;
  children: ReactNode;
}

function Kart({ cesit, simge, baslik, sag, children }: KartProps) {
  const renk = cesit === "hata" ? "var(--err)" : "var(--warn)";
  return (
    <div className={cesit === "hata" ? "perm x4a-err" : "perm x4a-warn"} role="alert">
      <div className="phead">
        <Simge ad={simge} boyut={16} renk={renk} />
        <b>{baslik}</b>
        <span className="sp" />
        {sag}
      </div>
      {children}
    </div>
  );
}

interface AjanDurumuKartiProps {
  ajan: AjanTuru;
  durum: HazirOlmayanDurum;
  /** Tries to start the agent again. */
  onYeniden?: () => void;
  /** Opens the CLI's own sign-in screen in a terminal. */
  onGiris?: () => void;
  /** Opens the CLI's own install or update page. */
  onSayfaAc?: (adres: string) => void;
}

/** Why an agent cannot run, with the design's texts and buttons. */
export function AjanDurumuKarti({
  ajan,
  durum,
  onYeniden,
  onGiris,
  onSayfaAc,
}: AjanDurumuKartiProps) {
  const m = useSohbetMetinleri();
  const politika = usePolitikaMetinleri();
  const kapsayici = useKapsayiciMetinleri();
  const { ad, urun, komut } = AJAN_ADLARI[ajan];
  const { kurulum, guncelleme } = KURULUM_SAYFASI[ajan];

  switch (durum.status) {
    case "not_allowed":
      return (
        <Kart cesit="hata" simge="lock" baslik={politika.ajanBaslik(urun)}>
          <div className="x4a-act">
            <span>{politika.ajanAciklama}</span>
          </div>
        </Kart>
      );
    case "container_not_ready":
      return (
        <Kart cesit="hata" simge="shield" baslik={kapsayici.baslamadi}>
          <div className="x4a-act">
            <span>{kapsayici.engel[durum.problem]}</span>
            <IkincilDugme onClick={onYeniden}>{m.yenidenDene}</IkincilDugme>
          </div>
        </Kart>
      );
    case "cli_missing":
      return (
        <Kart cesit="hata" simge="alert" baslik={m.cliYok(urun)}>
          <div className="x4a-act">
            <span>{birlestir(m.cliYokAciklama(komut, (metin) => <code>{metin}</code>))}</span>
            <IkincilDugme onClick={onYeniden}>{m.yenidenAra}</IkincilDugme>
            <IkincilDugme simge="globe" onClick={() => onSayfaAc?.(kurulum)}>
              {m.kurulumSayfasi}
            </IkincilDugme>
          </div>
        </Kart>
      );
    case "login_required":
      return (
        <Kart cesit="uyari" simge="key" baslik={m.girisYok(urun)}>
          <div className="x4a-act">
            <span>{m.girisAciklama(urun)}</span>
            <IkincilDugme onClick={onYeniden}>{m.yenidenDene}</IkincilDugme>
            <IkincilDugme simge="term" onClick={onGiris}>
              {m.terminaliAc}
            </IkincilDugme>
          </div>
        </Kart>
      );
    case "version_unsupported":
      return (
        <Kart
          cesit="hata"
          simge="alert"
          baslik={m.surumDesteklenmiyor(urun)}
          sag={<span className="pill">{m.oturumBaslatilmadi}</span>}
        >
          <div className="x4a-act">
            <span className="x4a-ver">
              <span className="faint">{m.kurulu}</span>
              <b className="mono">{durum.installed}</b>
              <span className="faint">{m.ilkSurum}</span>
              <b className="mono">{durum.minimum}</b>
            </span>
            <IkincilDugme onClick={() => onSayfaAc?.(guncelleme)}>
              {m.nasilGuncellerim}
            </IkincilDugme>
          </div>
        </Kart>
      );
    case "version_untested":
      return (
        <Kart
          cesit="uyari"
          simge="info"
          baslik={m.surumTaninmiyor(ad)}
          sag={<span className="faint mono">{m.denenen(durum.installed, durum.newest_known)}</span>}
        >
          <div className="x4a-act">
            <span>{m.surumTaninmiyorAciklama(ad)}</span>
          </div>
        </Kart>
      );
  }
}
