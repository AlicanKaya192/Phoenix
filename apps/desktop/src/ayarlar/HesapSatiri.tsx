import { ajanRengi, Olcer, PencereOlcer, yasi } from "../kullanim/Kullanim";
import { type Kota, type KullanimDurumu, kullanimDurumu } from "../kullanim/kota";
import { useKullanimMetinleri } from "../kullanim/metinler";
import { AjanLogosu } from "../ortak/AjanLogosu";
import { AJAN_ADLARI, type AjanTuru, KURULUM_SAYFASI } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { usePolitikaMetinleri } from "../politika/metinler";
import type { PolitikaMetinleri } from "../politika/metinler/tr";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import { useSohbetMetinleri } from "../sohbet/metinler";
import type { SohbetMetinleri } from "../sohbet/metinler/tr";
import { useAyarMetinleri } from "./metinler";

const AVATAR_BOYUTU = 34;

/** What an agent that cannot be used needs from the user. */
export interface HesapEylemleri {
  /** Opens the CLI's own sign-in screen in a terminal. */
  onGiris: (ajan: AjanTuru) => void;
  onSayfaAc: (adres: string) => void;
}

interface HesapSatiriProps extends HesapEylemleri {
  rapor: AgentReport;
  kota: Kota | undefined;
  an: Date;
  /** The design's sample account, such as "2.1.332 · CLI girişi · Max"; no CLI reports its plan. */
  ornekHesap?: string;
}

/** One agent's account: its state, how much of each window is used and how old that is. */
export function HesapSatiri({ rapor, kota, an, ornekHesap, onGiris, onSayfaAc }: HesapSatiriProps) {
  const m = useAyarMetinleri();
  const s = useSohbetMetinleri();
  const k = useKullanimMetinleri();
  const politika = usePolitikaMetinleri();
  const ajan = rapor.agent;
  const { urun } = AJAN_ADLARI[ajan];
  const durum = kullanimDurumu(rapor, kota, an.getTime());
  const eksik = eksigi(rapor, s, { onGiris, onSayfaAc });

  if (rapor.state.status === "not_allowed") {
    return (
      <BagliOlmayan ajan={ajan} ad={urun} alt={hesapMetni(rapor, s, politika)} baglanabilir={false}>
        <Simge ad="lock" boyut={14} renk="var(--muted)" />
      </BagliOlmayan>
    );
  }
  if (eksik) {
    return (
      <BagliOlmayan ajan={ajan} ad={urun} alt={hesapMetni(rapor, s, politika)}>
        <IkincilDugme etiket={`${urun}: ${eksik.metin}`} onClick={eksik.onClick}>
          {eksik.metin}
        </IkincilDugme>
      </BagliOlmayan>
    );
  }
  return (
    <fieldset className="hes" aria-label={urun} style={ajanRengi(ajan)}>
      <div className="hes-kim">
        <AjanLogosu tur={ajan} boyut={AVATAR_BOYUTU} halka="var(--surface)" />
        <div className="pcol">
          <b>{urun}</b>
          <span>{ornekHesap ?? hesapMetni(rapor, s, politika)}</span>
        </div>
      </div>
      <Pencereler durum={durum} an={an} />
      <span className="hes-yas">
        {durum.anMs === null ? (
          k.bagli
        ) : (
          <>
            <Simge ad="saat" boyut={13} />
            {yasi(an.getTime() - durum.anMs, k)}
          </>
        )}
      </span>
      {ornekHesap && <IkincilDugme>{m.yonet}</IkincilDugme>}
    </fieldset>
  );
}

function Pencereler({ durum, an }: { durum: KullanimDurumu; an: Date }) {
  const k = useKullanimMetinleri();
  if (durum.hal === "bilinmiyor") {
    return (
      <div className="hes-pencereler">
        <div className="kul-pencere kul-bilinmiyor">
          <div className="kul-pbas">
            <span>{k.degerYok}</span>
            <span className="sp" />
            <span>{k.bilinmiyor}</span>
          </div>
          <Olcer yuzde={0} />
          <div className="kul-palt">{k.ilkMesajNotu}</div>
        </div>
      </div>
    );
  }
  const tek = durum.pencereler.length === 1;
  return (
    <div className={tek ? "hes-pencereler" : "hes-pencereler hes-cok"}>
      {durum.pencereler.map((pencere) => (
        <PencereOlcer
          key={pencere.pencere.name}
          durum={pencere}
          an={an}
          not={tek ? k.tekPencere : undefined}
        />
      ))}
    </div>
  );
}

interface BagliOlmayanProps {
  ajan: AjanTuru;
  ad: string;
  alt: string;
  /** Whether the user can connect it, and so see its usage here. */
  baglanabilir?: boolean;
  children: React.ReactNode;
}

/** An agent without an account to show; the button is what it needs. */
export function BagliOlmayan({ ajan, ad, alt, baglanabilir = true, children }: BagliOlmayanProps) {
  const m = useAyarMetinleri();
  return (
    <fieldset className="hes hes-soluk" aria-label={ad}>
      <div className="hes-kim">
        <AjanLogosu tur={ajan} boyut={AVATAR_BOYUTU} halka="var(--surface)" bagsiz />
        <div className="pcol">
          <b>{ad}</b>
          <span>{alt}</span>
        </div>
      </div>
      <span className="hes-yok">{baglanabilir && m.baglaninca}</span>
      {children}
    </fieldset>
  );
}

function hesapMetni(
  { state, version }: AgentReport,
  s: SohbetMetinleri,
  politika: PolitikaMetinleri,
): string {
  const surumlu = (surum: string | null, durum: string) => (surum ? `${surum} · ${durum}` : durum);
  switch (state.status) {
    case "not_allowed":
      return surumlu(version, politika.ajanDurumu);
    // Only the start of a session says so; the account itself is there.
    case "container_not_ready":
    case "ready":
      return surumlu(version, s.girisYapildi);
    case "version_untested":
      return surumlu(state.installed, s.girisYapildi);
    case "login_required":
      return surumlu(version, s.girisGerekiyor);
    case "version_unsupported":
      return surumlu(state.installed, s.desteklenmiyor);
    case "cli_missing":
      return s.kuruluDegil;
  }
}

/** The one thing to do about an agent that cannot be used; `null` where there is none. */
function eksigi(
  { agent, state }: AgentReport,
  s: SohbetMetinleri,
  { onGiris, onSayfaAc }: HesapEylemleri,
): { metin: string; onClick: () => void } | null {
  const sayfa = KURULUM_SAYFASI[agent];
  switch (state.status) {
    case "container_not_ready":
    case "ready":
    case "version_untested":
    case "not_allowed":
      return null;
    case "login_required":
      return { metin: s.terminaliAc, onClick: () => onGiris(agent) };
    case "cli_missing":
      return { metin: s.kurulumSayfasi, onClick: () => onSayfaAc(sayfa.kurulum) };
    case "version_unsupported":
      return { metin: s.nasilGuncellerim, onClick: () => onSayfaAc(sayfa.guncelleme) };
  }
}
