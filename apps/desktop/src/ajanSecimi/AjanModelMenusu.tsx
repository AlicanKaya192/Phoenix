import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { birlestir } from "../dil/dil";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { Halka } from "../ortak/Halka";
import { Simge, type SimgeAdi } from "../ortak/Simge";
import { usePolitikaMetinleri } from "../politika/metinler";
import type { PolitikaMetinleri } from "../politika/metinler/tr";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { AgentState } from "../protokol/uretilen/AgentState";
import type { LocalModels } from "../protokol/uretilen/LocalModels";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { secimModeli } from "../yerel/modeller";
import { useYerelDurumu, YerelPaneli } from "../yerel/YerelSecenekleri";
import { useYonlendirmeMetinleri } from "../yonlendirme/metinler";
import { type AjanIsareti, AjanSatiri } from "./AjanSatiri";
import "./ajanSecimi.css";
import { CabaSecimi } from "./CabaSecimi";
import { useSecimMetinleri } from "./metinler";
import type { SecimMetinleri } from "./metinler/tr";
import type { ModelListesi } from "./modelListeleri";

type HazirDurum = Extract<AgentState, { status: "ready" | "version_untested" }>;

function kullanilabilirMi(durum: AgentState): durum is HazirDurum {
  return durum.status === "ready" || durum.status === "version_untested";
}

interface AjanModelMenusuProps {
  raporlar: readonly AgentReport[];
  secilenAjan: AjanTuru;
  /** `null` leaves the model to the agent. */
  secilenModel: AgentModel | null;
  /** How hard that model is to work; `null` leaves it to the agent. */
  secilenCaba: string | null;
  listeler: ReadonlyMap<AjanTuru, ModelListesi>;
  onAjan: (ajan: AjanTuru) => void;
  onModel: (ajan: AjanTuru, model: AgentModel | null) => void;
  onCaba: (caba: string | null) => void;
  /** An agent's list is on the screen. */
  onBak: (ajan: AjanTuru) => void;
  /** Asks the agent's CLI for its models again. */
  onListele: (ajan: AjanTuru) => void;
  onYenidenTara: () => void;
  onHesaplar: () => void;
  /** The models on this computer; without it the menu has no place for them. */
  yerel?: YerelSecimi;
  /** The way back to the routing rules, while they are on. */
  kurallar?: { secili: boolean; onSec: () => void };
}

interface YerelSecimi {
  modeller: LocalModels;
  araniyor: boolean;
  /** Turns the search on. */
  onAra: () => void;
  onTara: () => void;
}

/** The agent, the model and the effort a new session starts with, as the CLIs list them. */
export function AjanModelMenusu({
  raporlar,
  secilenAjan,
  secilenModel,
  secilenCaba,
  listeler,
  onAjan,
  onModel,
  onCaba,
  onBak,
  onListele,
  onYenidenTara,
  onHesaplar,
  yerel,
  kurallar,
}: AjanModelMenusuProps) {
  const m = useSecimMetinleri();
  const yonlendirme = useYonlendirmeMetinleri();
  const s = useSohbetMetinleri();
  const a = useAyarMetinleri();
  const politika = usePolitikaMetinleri();
  const yerelDurumu = useYerelDurumu(yerel?.modeller ?? null, yerel?.araniyor ?? false);
  // While the rules pick, no agent is the chosen one.
  const elle = !kurallar?.secili;
  const kok = useRef<HTMLDivElement>(null);
  // An agent that cannot start can still be looked at, to see why.
  const [bakilan, setBakilan] = useState(secilenAjan);
  const kurallaraBakilir = !elle && bakilan === secilenAjan;
  const yereleBakilir = yerel !== undefined && bakilan === "local";
  const rapor = raporlar.find((aday) => aday.agent === bakilan);
  const liste = listeler.get(bakilan);
  const hazir = rapor !== undefined && kullanilabilirMi(rapor.state);
  const { urun } = AJAN_ADLARI[bakilan];

  const modeller = liste?.durum === "hazir" ? liste.modeller : [];
  const secili = elle && bakilan === secilenAjan;
  const calisan = secilenModel ?? modeller.find((model) => model.is_default);
  const cabalar = secili && hazir ? calisan?.efforts : undefined;

  useEffect(() => {
    kok.current?.querySelector<HTMLElement>(".sec-ajan.on")?.focus();
  }, []);

  useEffect(() => {
    if (hazir) {
      onBak(bakilan);
    }
  }, [hazir, bakilan, onBak]);

  // The chosen model may stand further down a long list.
  // biome-ignore lint/correctness/useExhaustiveDependencies: another agent has another list
  useEffect(() => {
    kok.current?.querySelector(".sec-model.on")?.scrollIntoView?.({ block: "nearest" });
  }, [bakilan, liste?.durum]);

  const ajanaBas = (secilen: AgentReport) => {
    setBakilan(secilen.agent);
    if (kullanilabilirMi(secilen.state)) {
      onAjan(secilen.agent);
    }
  };

  // The button that asked goes away while the answer is on its way; the focus must not go with it.
  const odaklanipYap = (yap: () => void) => () => {
    kok.current?.querySelector<HTMLElement>(".sec-ajan.on")?.focus();
    yap();
  };
  const yenidenListele = odaklanipYap(() => onListele(bakilan));

  return (
    <div
      ref={kok}
      className="sec-menu"
      role="dialog"
      aria-label={m.menu}
      onKeyDown={(olay) => okTusu(olay, kok.current)}
    >
      <fieldset className="sec-ajanlar" aria-label={s.ajan} data-sira="0" data-yon="dikey">
        {kurallar && (
          <button
            type="button"
            className={kurallaraBakilir ? "sec-ajan on" : "sec-ajan"}
            aria-pressed={kurallar.secili}
            title={yonlendirme.kurallarSecsin}
            onClick={kurallar.onSec}
          >
            <Simge ad="sliders" boyut={16} />
            <span>{yonlendirme.kurallarSecsin}</span>
          </button>
        )}
        {raporlar.map((aday) => (
          <AjanSatiri
            key={aday.agent}
            ajan={aday.agent}
            durum={durumMetni(aday.state, m, politika)}
            isaret={ISARETLER[aday.state.status]}
            bakilan={!kurallaraBakilir && aday.agent === bakilan}
            secili={elle && aday.agent === secilenAjan}
            onBas={() => ajanaBas(aday)}
          />
        ))}
        {yerel && (
          <AjanSatiri
            ajan="local"
            durum={yerelDurumu.kisa}
            isaret={yerelDurumu.modelVar ? null : "yok"}
            bakilan={yereleBakilir}
            secili={elle && secilenAjan === "local"}
            onBas={() => {
              setBakilan("local");
              // Servers come and go outside this window.
              if (yerel.modeller.find) {
                yerel.onTara();
              }
            }}
          />
        )}
      </fieldset>
      {yereleBakilir ? (
        <YerelPaneli
          yerel={yerel.modeller}
          araniyor={yerel.araniyor}
          secili={secilenAjan === "local" ? (secilenModel?.id ?? null) : null}
          onSec={(model) => onModel("local", secimModeli(model))}
          onAra={odaklanipYap(yerel.onAra)}
          onTara={odaklanipYap(yerel.onTara)}
          onHesaplar={onHesaplar}
        />
      ) : rapor && !kullanilabilirMi(rapor.state) ? (
        <HazirDegil ajan={bakilan} durum={rapor.state} onYeniden={onYenidenTara} />
      ) : (
        <Modeller
          urun={urun}
          hepsiAyri={bakilan === "plugin"}
          liste={liste}
          secimYok={!elle}
          secili={bakilan === secilenAjan ? secilenModel : null}
          onSec={(model) => onModel(bakilan, model)}
          onYeniden={yenidenListele}
        />
      )}
      {cabalar && (
        <CabaSecimi ajan={bakilan} duzeyler={cabalar} secili={secilenCaba} onSec={onCaba} />
      )}
      <div className="sec-alt" data-sira="2" data-yon="yatay">
        <button type="button" onClick={onHesaplar}>
          <Simge ad="key" boyut={13} />
          <span>{a.sayfalar.hesaplar}</span>
        </button>
        <span className="sp" />
        {yereleBakilir ? (
          <>
            <span className="sec-bilgi" role="status">
              {yerelDurumu.bilgi}
            </span>
            {yerelDurumu.modelVar && (
              <SimgeDugmesi
                simge="yenile"
                boyut={14}
                etiket={s.yenidenTara}
                onClick={yerel.onTara}
              />
            )}
          </>
        ) : (
          hazir && (
            <>
              {(!liste || liste.durum === "yukleniyor") && (
                <Halka yuzde={28} boyut={13} kalinlik={2} />
              )}
              <span className="sec-bilgi" role="status">
                {listeMetni(liste, urun, m)}
              </span>
              {liste?.durum === "hazir" && (
                <SimgeDugmesi
                  simge="yenile"
                  boyut={14}
                  etiket={m.yenile}
                  onClick={yenidenListele}
                />
              )}
            </>
          )
        )}
      </div>
    </div>
  );
}

const ISARETLER: Record<AgentState["status"], AjanIsareti> = {
  ready: null,
  version_untested: null,
  login_required: "uyari",
  version_unsupported: "hata",
  cli_missing: "yok",
  not_allowed: "yok",
};

/**
 * The arrows go along a part of the menu, as its `data-yon` says, and across it
 * to the next one: beside it in the same `data-sira`, or in the one above or below.
 */
function okTusu(olay: KeyboardEvent, kok: HTMLElement | null): void {
  const adim = { ArrowUp: -1, ArrowLeft: -1, ArrowDown: 1, ArrowRight: 1 }[olay.key];
  const bolumler = [...(kok?.querySelectorAll<HTMLElement>("[data-sira]") ?? [])]
    .map((bolum) => ({
      sira: Number(bolum.dataset.sira),
      dikey: bolum.dataset.yon === "dikey",
      dugmeler: [...bolum.querySelectorAll<HTMLElement>("button:enabled")],
    }))
    .filter(({ dugmeler }) => dugmeler.length > 0);
  const odak = document.activeElement as HTMLElement;
  const yer = bolumler.findIndex(({ dugmeler }) => dugmeler.includes(odak));
  const bolum = bolumler[yer];
  if (!bolum || !adim) {
    return;
  }
  olay.preventDefault();
  const dikeyTus = olay.key === "ArrowUp" || olay.key === "ArrowDown";
  const siradaki = bolum.dugmeler[bolum.dugmeler.indexOf(odak) + adim];
  if (bolum.dikey === dikeyTus && siradaki) {
    siradaki.focus();
    return;
  }
  const uygun = ({ sira }: { sira: number }) =>
    dikeyTus ? (sira - bolum.sira) * adim > 0 : sira === bolum.sira;
  const yonde = adim > 0 ? bolumler.slice(yer + 1) : bolumler.slice(0, yer).reverse();
  const oteki = yonde.find(uygun);
  const basili = oteki?.dugmeler.find((dugme) => dugme.getAttribute("aria-pressed") === "true");
  (basili ?? oteki?.dugmeler[0])?.focus();
}

function durumMetni(durum: AgentState, m: SecimMetinleri, politika: PolitikaMetinleri): string {
  return {
    not_allowed: politika.ajanDurumu,
    ready: m.hazir,
    version_untested: m.denenmemis,
    login_required: m.giris,
    cli_missing: m.kuruluDegil,
    version_unsupported: m.surumEski,
  }[durum.status];
}

function listeMetni(liste: ModelListesi | undefined, urun: string, m: SecimMetinleri): string {
  switch (liste?.durum) {
    case "hazir":
      return {
        suruyor: m.yenileniyor,
        olmadi: m.yenilenemedi,
        yok: m.model(liste.modeller.length),
      }[liste.yenileme ?? "yok"];
    case "alinamadi":
      return m.listeYok;
    default:
      return m.yukleniyor(urun);
  }
}

function Secili() {
  return <Simge ad="check" boyut={14} kalinlik={2.4} renk="var(--accent)" />;
}

interface ModellerProps {
  urun: string;
  /** Each is an agent of its own, so none stands for the others. */
  hepsiAyri: boolean;
  liste: ModelListesi | undefined;
  /** The rules pick, so no row is marked. */
  secimYok: boolean;
  secili: AgentModel | null;
  onSec: (model: AgentModel | null) => void;
  onYeniden: () => void;
}

/** Widths, in percent, of the lines drawn while the list is on its way. */
const ISKELET = [62, 48, 70, 54] as const;

function Modeller({ urun, hepsiAyri, liste, secimYok, secili, onSec, onYeniden }: ModellerProps) {
  const m = useSecimMetinleri();
  const s = useSohbetMetinleri();
  const modeller = liste?.durum === "hazir" ? liste.modeller : [];
  const yukleniyor = liste === undefined || liste.durum === "yukleniyor";
  const varsayilanListede = modeller.some((model) => model.is_default);
  return (
    <fieldset
      className="sec-modeller"
      aria-label={urun}
      aria-busy={yukleniyor}
      data-sira="0"
      data-yon="dikey"
    >
      {!varsayilanListede && !hepsiAyri && (
        <ModelSatiri
          ad={m.varsayilanModel}
          aciklama={m.kendisiSecer(urun)}
          secili={!secimYok && secili === null}
          onBas={() => onSec(null)}
        />
      )}
      {modeller.map((model) => (
        <ModelSatiri
          key={model.id}
          ad={model.name}
          aciklama={model.description}
          kod={model.name === model.id}
          rozet={model.is_default ? m.varsayilan : null}
          secili={!secimYok && (secili ? secili.id === model.id : model.is_default)}
          onBas={() => onSec(model.is_default ? null : model)}
        />
      ))}
      {yukleniyor &&
        ISKELET.map((en) => (
          <div key={en} className="sec-iskelet" aria-hidden="true">
            <i style={{ width: `${en}%` }} />
          </div>
        ))}
      {liste?.durum === "alinamadi" && (
        <div className="sec-hata" role="alert">
          <Simge ad="alert" boyut={16} renk="var(--err)" />
          <div>
            <b>{m.alinamadi}</b>
            <p>{m.alinamadiAciklama(urun)}</p>
            <IkincilDugme simge="yenile" simgeBoyutu={14} onClick={onYeniden}>
              {s.yenidenDene}
            </IkincilDugme>
          </div>
        </div>
      )}
    </fieldset>
  );
}

interface ModelSatiriProps {
  ad: string;
  aciklama: string;
  /** The CLI gave only an id, so it is drawn as one. */
  kod?: boolean;
  rozet?: string | null;
  secili: boolean;
  onBas: () => void;
}

function ModelSatiri({ ad, aciklama, kod = false, rozet, secili, onBas }: ModelSatiriProps) {
  return (
    <button
      type="button"
      className={secili ? "sec-model on" : "sec-model"}
      aria-pressed={secili}
      title={[ad, aciklama].filter(Boolean).join(" · ")}
      onClick={onBas}
    >
      <b className={kod ? "mono" : undefined}>{ad}</b>
      <span className="sec-aciklama">{aciklama}</span>
      {rozet && <span className="sec-rozet">{rozet}</span>}
      {secili && <Secili />}
    </button>
  );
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
function HazirDegil({ ajan, durum, onYeniden }: HazirDegilProps) {
  const s = useSohbetMetinleri();
  const politika = usePolitikaMetinleri();
  const { urun, komut } = AJAN_ADLARI[ajan];
  const icerik = (): { simge: SimgeAdi; baslik: string; aciklama: ReactNode } => {
    switch (durum.status) {
      case "not_allowed":
        return {
          simge: "lock",
          baslik: politika.ajanBaslik(urun),
          aciklama: politika.ajanAciklama,
        };
      case "login_required":
        return { simge: "key", baslik: s.girisYok(urun), aciklama: s.girisAciklama(urun) };
      case "cli_missing":
        return {
          simge: "search",
          baslik: s.cliYok(urun),
          aciklama: birlestir(s.cliYokAciklama(komut, (metin) => <code>{metin}</code>)),
        };
      case "version_unsupported":
        return {
          simge: "alert",
          baslik: s.surumDesteklenmiyor(urun),
          aciklama: `${s.kurulu}: ${durum.installed} · ${s.ilkSurum}: ${durum.minimum}`,
        };
    }
  };
  const { simge, baslik, aciklama } = icerik();
  return (
    <div className="sec-panel" data-sira="0" data-yon="dikey">
      <b>
        <Simge ad={simge} boyut={16} renk="var(--warn)" />
        {baslik}
      </b>
      <p>{aciklama}</p>
      {/* Trying again changes nothing while the policy file says no. */}
      {durum.status !== "not_allowed" && (
        <IkincilDugme onClick={onYeniden}>{s.yenidenDene}</IkincilDugme>
      )}
    </div>
  );
}
