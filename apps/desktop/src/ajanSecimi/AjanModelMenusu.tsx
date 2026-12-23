import { type KeyboardEvent, type ReactNode, useEffect, useRef, useState } from "react";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { birlestir } from "../dil/dil";
import { AjanAvatari } from "../ortak/Avatar";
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
import { YerelPaneli, YerelSatiri } from "../yerel/YerelSecenekleri";
import { useYonlendirmeMetinleri } from "../yonlendirme/metinler";
import "./ajanSecimi.css";
import { useSecimMetinleri } from "./metinler";
import type { SecimMetinleri } from "./metinler/tr";

/** What is known of an agent's models; each CLI is asked when its list is first looked at. */
export type ModelListesi =
  { durum: "yukleniyor" } | { durum: "alinamadi" } | { durum: "hazir"; modeller: AgentModel[] };

type HazirDurum = Extract<AgentState, { status: "ready" | "version_untested" }>;

function kullanilabilirMi(durum: AgentState): durum is HazirDurum {
  return durum.status === "ready" || durum.status === "version_untested";
}

interface AjanModelMenusuProps {
  raporlar: readonly AgentReport[];
  secilenAjan: AjanTuru;
  /** `null` leaves the model to the agent. */
  secilenModel: AgentModel | null;
  listeler: ReadonlyMap<AjanTuru, ModelListesi>;
  onAjan: (ajan: AjanTuru) => void;
  onModel: (ajan: AjanTuru, model: AgentModel | null) => void;
  /** Asks the agent's CLI for its models, again if it has been asked before. */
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

/** The agent and model a new session starts with, as the CLIs themselves list them. */
export function AjanModelMenusu({
  raporlar,
  secilenAjan,
  secilenModel,
  listeler,
  onAjan,
  onModel,
  onListele,
  onYenidenTara,
  onHesaplar,
  yerel,
  kurallar,
}: AjanModelMenusuProps) {
  const m = useSecimMetinleri();
  const yonlendirme = useYonlendirmeMetinleri();
  // While the rules pick, no agent is the chosen one.
  const elle = !kurallar?.secili;
  const s = useSohbetMetinleri();
  const a = useAyarMetinleri();
  const politika = usePolitikaMetinleri();
  const kok = useRef<HTMLDivElement>(null);
  // An agent that cannot start can still be looked at, to see why.
  const [bakilan, setBakilan] = useState(secilenAjan);
  const rapor = raporlar.find((aday) => aday.agent === bakilan);
  const liste = listeler.get(bakilan);
  const hazir = rapor !== undefined && kullanilabilirMi(rapor.state);

  useEffect(() => {
    kok.current?.querySelector<HTMLElement>(".sec-ajan.on")?.focus();
  }, []);

  useEffect(() => {
    if (hazir && !liste) {
      onListele(bakilan);
    }
  }, [hazir, liste, bakilan, onListele]);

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
      <fieldset className="sec-sol" aria-label={s.ajan}>
        <div className="sec-etiket" aria-hidden="true">
          {s.ajan}
        </div>
        {kurallar && (
          <button
            type="button"
            className="sec-ajan sec-kurallar"
            aria-pressed={kurallar.secili}
            onClick={kurallar.onSec}
          >
            <Simge ad="sliders" boyut={16} />
            <span className="sec-ad">
              <b>{yonlendirme.kurallarSecsin}</b>
            </span>
            {kurallar.secili && <Simge ad="check" boyut={15} kalinlik={2.4} renk="var(--accent)" />}
          </button>
        )}
        {raporlar.map((aday) => (
          <AjanSatiri
            key={aday.agent}
            rapor={aday}
            bakilan={aday.agent === bakilan}
            secili={elle && aday.agent === secilenAjan}
            onBas={() => ajanaBas(aday)}
          />
        ))}
        {yerel && (
          <YerelSatiri
            yerel={yerel.modeller}
            bakilan={bakilan === "local"}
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
        <button type="button" className="sec-hesaplar" onClick={onHesaplar}>
          <Simge ad="key" boyut={14} />
          {a.sayfalar.hesaplar}
        </button>
      </fieldset>
      {yerel && bakilan === "local" ? (
        <YerelPaneli
          yerel={yerel.modeller}
          araniyor={yerel.araniyor}
          secili={secilenAjan === "local" ? (secilenModel?.id ?? null) : null}
          onSec={(model) => onModel("local", secimModeli(model))}
          onAra={odaklanipYap(yerel.onAra)}
          onTara={odaklanipYap(yerel.onTara)}
          onHesaplar={onHesaplar}
        />
      ) : (
        <div className="sec-sag">
          <div className="sec-bas">
            <b>{AJAN_ADLARI[bakilan].urun}</b>
            <span className="sec-bilgi">
              {hazir && liste?.durum === "yukleniyor" && (
                <Halka yuzde={28} boyut={14} kalinlik={2} />
              )}
              {rapor && !hazir
                ? durumMetni(rapor.state, m, politika)
                : listeMetni(liste, bakilan, m)}
            </span>
            <span className="sp" />
            {hazir && liste?.durum === "hazir" && (
              <SimgeDugmesi simge="yenile" boyut={15} etiket={m.yenile} onClick={yenidenListele} />
            )}
          </div>
          {rapor && !kullanilabilirMi(rapor.state) ? (
            <HazirDegil ajan={bakilan} durum={rapor.state} onYeniden={onYenidenTara} />
          ) : (
            <Modeller
              ajan={bakilan}
              liste={liste}
              secimYok={!elle}
              secili={bakilan === secilenAjan ? secilenModel : null}
              onSec={(model) => onModel(bakilan, model)}
              onYeniden={yenidenListele}
            />
          )}
        </div>
      )}
      <div className="sec-alt" aria-hidden="true">
        <kbd>↑</kbd>
        <kbd>↓</kbd>
        <em>{m.gez}</em>
        <kbd>←</kbd>
        <kbd>→</kbd>
        <em>{m.sutun}</em>
        <kbd>Enter</kbd>
        <em>{m.sec}</em>
        <kbd>Esc</kbd>
        <em>{m.kapat}</em>
      </div>
    </div>
  );
}

/** Up and down move within a column; left and right go to the other one's current row. */
function okTusu(olay: KeyboardEvent, kok: HTMLElement | null): void {
  const sutunlar = [".sec-sol", ".sec-sag"].map((secici) => [
    ...(kok?.querySelectorAll<HTMLElement>(`${secici} button:enabled`) ?? []),
  ]);
  const odak = document.activeElement as HTMLElement;
  const sutun = sutunlar.findIndex((dugmeler) => dugmeler.includes(odak));
  const dugmeler = sutunlar[sutun];
  if (!dugmeler) {
    return;
  }
  const sira = dugmeler.indexOf(odak);
  const yan = (hedef: number) => {
    const oteki = sutunlar[hedef] ?? [];
    return oteki.find((dugme) => dugme.getAttribute("aria-pressed") === "true") ?? oteki[0];
  };
  const hedefler: Record<string, HTMLElement | undefined> = {
    ArrowUp: dugmeler[sira - 1],
    ArrowDown: dugmeler[sira + 1],
    ArrowLeft: sutun === 1 ? yan(0) : undefined,
    ArrowRight: sutun === 0 ? yan(1) : undefined,
  };
  if (olay.key in hedefler) {
    olay.preventDefault();
    hedefler[olay.key]?.focus();
  }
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

function listeMetni(liste: ModelListesi | undefined, ajan: AjanTuru, m: SecimMetinleri): string {
  switch (liste?.durum) {
    case "hazir":
      return m.model(liste.modeller.length);
    case "alinamadi":
      return m.listeYok;
    default:
      return m.yukleniyor(AJAN_ADLARI[ajan].urun);
  }
}

interface AjanSatiriProps {
  rapor: AgentReport;
  bakilan: boolean;
  secili: boolean;
  onBas: () => void;
}

function AjanSatiri({ rapor, bakilan, secili, onBas }: AjanSatiriProps) {
  const m = useSecimMetinleri();
  const politika = usePolitikaMetinleri();
  const durum = rapor.state.status;
  return (
    <button
      type="button"
      className={`sec-ajan sec-${durum}${bakilan ? " on" : ""}`}
      aria-pressed={secili}
      onClick={onBas}
    >
      <AjanAvatari tur={rapor.agent} boyut={26} halka={bakilan ? "var(--raised)" : "var(--side)"} />
      <span className="sec-ad">
        <b>{AJAN_ADLARI[rapor.agent].urun}</b>
        <span className="sec-durum">
          {durum === "ready" && <Simge ad="check" boyut={11} kalinlik={2.6} renk="var(--ok)" />}
          {durum === "version_untested" && <i className="sec-kor" />}
          {durum === "cli_missing" && <i className="sec-kul" />}
          {durum === "login_required" && <Simge ad="key" boyut={12} kalinlik={2} />}
          {durum === "version_unsupported" && <Simge ad="alert" boyut={12} kalinlik={2} />}
          {durum === "not_allowed" && <Simge ad="lock" boyut={12} kalinlik={2} />}
          <span>{durumMetni(rapor.state, m, politika)}</span>
        </span>
      </span>
      {secili && <Simge ad="check" boyut={15} kalinlik={2.4} renk="var(--accent)" />}
    </button>
  );
}

interface ModellerProps {
  ajan: AjanTuru;
  liste: ModelListesi | undefined;
  /** The rules pick, so no row is marked. */
  secimYok: boolean;
  secili: AgentModel | null;
  onSec: (model: AgentModel | null) => void;
  onYeniden: () => void;
}

/** Widths, in percent, of the lines drawn while the list is on its way. */
const ISKELET = [
  [44, 68],
  [52, 40],
  [36, 58],
] as const;

function Modeller({ ajan, liste, secimYok, secili, onSec, onYeniden }: ModellerProps) {
  const m = useSecimMetinleri();
  const s = useSohbetMetinleri();
  const { urun } = AJAN_ADLARI[ajan];
  const modeller = liste?.durum === "hazir" ? liste.modeller : [];
  const varsayilanListede = modeller.some((model) => model.is_default);
  return (
    <fieldset
      className="sec-modeller"
      aria-label={urun}
      aria-busy={liste === undefined || liste.durum === "yukleniyor"}
    >
      {!varsayilanListede && (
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
      {(liste === undefined || liste.durum === "yukleniyor") &&
        ISKELET.map(([ad, aciklama]) => (
          <div key={ad} className="sec-model sec-iskelet" aria-hidden="true">
            <i className="sec-nokta" />
            <span className="sec-ad">
              <i style={{ width: `${ad}%` }} />
              <i style={{ width: `${aciklama}%` }} />
            </span>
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
      title={ad}
      onClick={onBas}
    >
      <i className="sec-nokta" />
      <span className="sec-ad">
        <b className={kod ? "mono" : undefined}>{ad}</b>
        {aciklama && <span className="sec-aciklama">{aciklama}</span>}
      </span>
      {rozet && <span className="pill">{rozet}</span>}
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
    <div className="sec-panel">
      <span className="sec-simge">
        <Simge ad={simge} boyut={18} renk="var(--warn)" />
      </span>
      <b>{baslik}</b>
      <p>{aciklama}</p>
      {/* Trying again changes nothing while the policy file says no. */}
      {durum.status !== "not_allowed" && (
        <IkincilDugme onClick={onYeniden}>{s.yenidenDene}</IkincilDugme>
      )}
    </div>
  );
}
