import { useContext, useState } from "react";
import { Anahtar } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { useOdemeli, useSeviyeAdi } from "../ortak/isSiniri";
import { Simge } from "../ortak/Simge";
import type { Routine } from "../protokol/uretilen/Routine";
import type { RoutineListing } from "../protokol/uretilen/RoutineListing";
import type { RoutineRun } from "../protokol/uretilen/RoutineRun";
import type { RunOutcome } from "../protokol/uretilen/RunOutcome";
import { KotaEylemi } from "../sonra/KotaBekleyisi";
import { useRutinMetinleri } from "./metinler";
import { RutinPenceresi } from "./RutinPenceresi";
import {
  anMetni,
  GOREV_SEVIYELERI,
  izinVerenVar,
  SONUC_RENGI,
  saatYaz,
  sonCalistirma,
  tutarYaz,
  zamanMetni,
} from "./rutinDurumu";

const OGE = "[role=menuitem]";
/** So many runs stand there before the user asks for all. */
const ILK_CALISTIRMALAR = 5;

export interface RutinIsleri {
  onAcKapat: (rutin: Routine, acik: boolean) => void;
  onDuzenle: (rutin: Routine) => void;
  onSil: (rutin: Routine) => void;
  onKacirilan: (rutin: Routine, calistir: boolean) => void;
  onIzin: (calistirma: RoutineRun, izin: boolean) => void;
  /** Each resolves to why nothing has changed, or `null` once it has. */
  onDurdur: (calistirma: RoutineRun) => Promise<string | null>;
  onDene: (calistirma: RoutineRun) => Promise<string | null>;
  onSohbetiAc: (oturum: string) => void;
}

interface RutinListesiProps {
  liste: RoutineListing;
  /** The name of the user's agent a routine runs as. */
  ajanAdi: (rutin: Routine) => string;
  isler: RutinIsleri;
  /** A request is under way; the switches wait for it. */
  bekliyor: boolean;
  /** The design's sample shows the warning open. */
  ilkAcilan?: Routine;
}

/** What is scheduled, what was missed and how each run went (v5a.py `rutin_listesi`). */
export function RutinListesi({ liste, ajanAdi, isler, bekliyor, ilkAcilan }: RutinListesiProps) {
  const m = useRutinMetinleri();
  const [acilan, setAcilan] = useState<Routine | null>(ilkAcilan ?? null);
  const [silinen, setSilinen] = useState<Routine | null>(null);
  const { routines: rutinler, runs: calistirmalar } = liste;
  return (
    <>
      {!liste.allowed && (
        <div className="note2" role="status">
          <Simge ad="lock" boyut={14} />
          {m.politika}
        </div>
      )}
      {rutinler.map(
        (rutin) =>
          rutin.missed && (
            <Kacirilan
              key={rutin.id}
              rutin={rutin}
              acilisMs={liste.opened_ms}
              bekliyor={bekliyor}
              onCevap={(calistir) => isler.onKacirilan(rutin, calistir)}
            />
          ),
      )}
      {rutinler.length === 0 ? (
        <div className="x4a-empty rtn-bos">
          <Simge ad="saat" boyut={18} />
          <b>{m.bosBaslik}</b>
          <span>{m.bosAciklama}</span>
        </div>
      ) : (
        <section className="sgrp" aria-label={m.sayi(rutinler.length)}>
          <h3>
            {m.sayi(rutinler.length)}
            <span className="rtn-ek">{m.kapaliGelir}</span>
          </h3>
          <div className="rtn-kaydir">
            <table className="sgbox rtn-tablo">
              <thead>
                <tr className="rtn-satir rtn-rutin rtn-bas">
                  <th scope="col">{m.sutunlar.gorev}</th>
                  <th scope="col">{m.sutunlar.zaman}</th>
                  <th scope="col">{m.sutunlar.sonraki}</th>
                  <th scope="col">{m.sutunlar.son}</th>
                  <th scope="col">
                    <span className="rtn-gizli">{m.sutunlar.acik}</span>
                  </th>
                  <th scope="col">
                    <span className="rtn-gizli">{m.sutunlar.islemler}</span>
                  </th>
                </tr>
              </thead>
              <tbody>
                {rutinler.map((rutin) => (
                  <RutinSatiri
                    key={rutin.id}
                    rutin={rutin}
                    alt={ajanAdi(rutin)}
                    son={sonCalistirma(rutin, calistirmalar)?.outcome ?? null}
                    bekliyor={bekliyor}
                    acilmaz={!liste.allowed && !rutin.on}
                    onAcKapat={(acik) => (acik ? setAcilan(rutin) : isler.onAcKapat(rutin, false))}
                    onDuzenle={() => isler.onDuzenle(rutin)}
                    onSil={() => setSilinen(rutin)}
                  />
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
      <Gecmis calistirmalar={calistirmalar} isler={isler} bekliyor={bekliyor} />
      <div className="note2">
        <Simge ad="shield" boyut={14} />
        <span>{m.siki}</span>
      </div>
      {acilan && (
        <AcmaUyarisi
          rutin={acilan}
          ajan={ajanAdi(acilan)}
          kapsayicida={liste.contained}
          onKapat={() => setAcilan(null)}
          onAc={() => {
            setAcilan(null);
            isler.onAcKapat(acilan, true);
          }}
        />
      )}
      {silinen && (
        <RutinPenceresi
          simge="cop"
          baslik={m.silBaslik(silinen.draft.name)}
          onKapat={() => setSilinen(null)}
          onayDugmesi={
            <button
              type="button"
              className="btn2 dos-onay"
              onClick={() => {
                setSilinen(null);
                isler.onSil(silinen);
              }}
            >
              {m.sil}
            </button>
          }
        >
          <p className="rtn-ne">{m.silAciklama}</p>
        </RutinPenceresi>
      )}
    </>
  );
}

function Sonuc({ sonuc }: { sonuc: RunOutcome | null }) {
  const m = useRutinMetinleri();
  return (
    <span className={`st rtn-${sonuc ? SONUC_RENGI[sonuc] : "idle"}`}>
      <i />
      {sonuc ? m.sonuclar[sonuc] : m.hicCalismadi}
    </span>
  );
}

interface RutinSatiriProps {
  rutin: Routine;
  alt: string;
  son: RunOutcome | null;
  bekliyor: boolean;
  acilmaz: boolean;
  onAcKapat: (acik: boolean) => void;
  onDuzenle: () => void;
  onSil: () => void;
}

function RutinSatiri({
  rutin,
  alt,
  son,
  bekliyor,
  acilmaz,
  onAcKapat,
  onDuzenle,
  onSil,
}: RutinSatiriProps) {
  const m = useRutinMetinleri();
  const dil = useContext(DilBaglami);
  const { draft, on, next_ms } = rutin;
  return (
    <tr className="rtn-satir rtn-rutin">
      <td className="pcol">
        <b title={draft.name}>{draft.name}</b>
        <span title={draft.task}>
          {alt} · {draft.task}
        </span>
      </td>
      <td className={draft.schedule.kind === "cron" ? "mono rtn-kesik" : "rtn-kesik"}>
        {zamanMetni(draft.schedule, m, dil)}
      </td>
      <td className="faint">{on && next_ms !== null ? anMetni(next_ms, dil) : m.kapali}</td>
      <td>
        <Sonuc sonuc={rutin.missed ? "missed" : son} />
      </td>
      <td>
        <Anahtar
          acik={on}
          etiket={m.acKapat(draft.name)}
          bekliyor={bekliyor}
          kapali={acilmaz}
          onDegistir={onAcKapat}
        />
      </td>
      <td>
        <SatirMenusu ad={draft.name} onDuzenle={onDuzenle} onSil={onSil} />
      </td>
    </tr>
  );
}

function SatirMenusu({
  ad,
  onDuzenle,
  onSil,
}: {
  ad: string;
  onDuzenle: () => void;
  onSil: () => void;
}) {
  const m = useRutinMetinleri();
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();
  const ogeler = [
    { simge: "edit", ad: m.duzenle, is: onDuzenle },
    { simge: "cop", ad: m.sil, is: onSil },
  ] as const;
  return (
    <div className="rtn-menu">
      <SimgeDugmesi
        ref={dugme}
        simge="dots"
        boyut={15}
        etiket={m.secenekler(ad)}
        onClick={degistir}
      />
      {acik && (
        <div
          ref={menu}
          className="acilir-kutu"
          role="menu"
          aria-label={m.secenekler(ad)}
          onKeyDown={(olay) => oklarlaGez(olay, OGE)}
        >
          {ogeler.map((oge) => (
            <button
              key={oge.ad}
              type="button"
              role="menuitem"
              className="acilir-oge"
              onClick={() => {
                kapat();
                oge.is();
              }}
            >
              <Simge ad={oge.simge} boyut={15} />
              <span>{oge.ad}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

interface KacirilanProps {
  rutin: Routine;
  acilisMs: number;
  bekliyor: boolean;
  onCevap: (calistir: boolean) => void;
}

function Kacirilan({ rutin, acilisMs, bekliyor, onCevap }: KacirilanProps) {
  const m = useRutinMetinleri();
  const dil = useContext(DilBaglami);
  if (!rutin.missed) {
    return null;
  }
  const { due_ms, while_closed } = rutin.missed;
  const acilis = new Date(acilisMs);
  return (
    <section className="rtn-kacan" aria-label={rutin.draft.name}>
      <div className="phead">
        <Simge ad="saat" boyut={16} renk="var(--warn)" />
        <b>{m.kacti(rutin.draft.name, anMetni(due_ms, dil))}</b>
        <span className="sp" />
        {while_closed && (
          <span className="faint">
            {m.acildi(saatYaz(acilis.getHours() * 60 + acilis.getMinutes()))}
          </span>
        )}
      </div>
      <div className="rtn-eylem">
        <span>{while_closed ? m.kapaliydi : m.uykudaydi}</span>
        <IkincilDugme devreDisi={bekliyor} onClick={() => onCevap(false)}>
          {m.atla}
        </IkincilDugme>
        <IkincilDugme cesit="birincil" devreDisi={bekliyor} onClick={() => onCevap(true)}>
          {m.simdiCalistir}
        </IkincilDugme>
      </div>
    </section>
  );
}

interface GecmisProps {
  calistirmalar: readonly RoutineRun[];
  isler: RutinIsleri;
  bekliyor: boolean;
}

function Gecmis({ calistirmalar, isler, bekliyor }: GecmisProps) {
  const m = useRutinMetinleri();
  const [tumu, setTumu] = useState(false);
  const odemeli = useOdemeli();
  const gorunen = tumu ? calistirmalar : calistirmalar.slice(0, ILK_CALISTIRMALAR);
  return (
    <section className="sgrp" aria-label={m.gecmis}>
      <h3>
        {m.gecmis}
        <span className="sp" />
        {calistirmalar.length > ILK_CALISTIRMALAR && (
          <button type="button" className="lnk" onClick={() => setTumu(!tumu)}>
            {tumu ? m.dahaAz : m.tumu}
          </button>
        )}
      </h3>
      {calistirmalar.length === 0 ? (
        <p className="help">{m.gecmisBos}</p>
      ) : (
        <div className="rtn-kaydir">
          <table className={odemeli ? "sgbox rtn-tablo" : "sgbox rtn-tablo rtn-uyelik"}>
            <thead>
              <tr className="rtn-satir rtn-calistirma rtn-bas">
                <th scope="col">{m.sutunlar.zaman}</th>
                <th scope="col">{m.sutunlar.gorev}</th>
                <th scope="col">{m.sutunlar.sonuc}</th>
                <th scope="col">{m.sutunlar.ayrinti}</th>
                {odemeli && (
                  <th scope="col" className="rtn-sag">
                    {m.sutunlar.harcama}
                  </th>
                )}
                <th scope="col" className="rtn-dal">
                  {m.sutunlar.dal}
                </th>
              </tr>
            </thead>
            {gorunen.map((calistirma) => (
              <Calistirma
                key={calistirma.id}
                calistirma={calistirma}
                bekliyor={bekliyor}
                isler={isler}
              />
            ))}
          </table>
        </div>
      )}
    </section>
  );
}

interface CalistirmaProps {
  calistirma: RoutineRun;
  bekliyor: boolean;
  isler: RutinIsleri;
}

function Calistirma({ calistirma, bekliyor, isler }: CalistirmaProps) {
  const m = useRutinMetinleri();
  const dil = useContext(DilBaglami);
  const { outcome, question, quota, session_id, branch, spent_micro_usd, said } = calistirma;
  const odemeli = useOdemeli();
  // One that never came to an agent has spent nothing there is to know of.
  const harcama = session_id === null && outcome !== "spending_unknown" ? "—" : m.bilinmiyor;
  return (
    <tbody>
      <tr className="rtn-satir rtn-calistirma">
        <td className="mono faint">{anMetni(calistirma.at_ms, dil)}</td>
        <td className="rtn-kesik" title={calistirma.name}>
          {session_id ? (
            <button
              type="button"
              className="lnk rtn-ad"
              title={m.sohbetiAc}
              onClick={() => isler.onSohbetiAc(session_id)}
            >
              {calistirma.name}
            </button>
          ) : (
            calistirma.name
          )}
        </td>
        <td>
          <Sonuc sonuc={outcome} />
        </td>
        <td className="rtn-soluk" title={said ?? undefined}>
          {m.ayrintilar[outcome]}
        </td>
        {odemeli && (
          <td className="mono rtn-sag">
            {spent_micro_usd === null ? harcama : tutarYaz(spent_micro_usd, dil)}
          </td>
        )}
        <td className="mono faint rtn-kesik rtn-dal" title={branch ?? undefined}>
          {branch ?? "—"}
        </td>
      </tr>
      {outcome === "needs_user" && session_id && (
        <tr className="rtn-bekleyen">
          <td colSpan={6}>
            {question && (
              <div className="cmd mono rtn-komut">{question.about ?? question.tool}</div>
            )}
            <div className="rtn-eylem">
              <span>{question ? m.kuralDisi : m.sohbetteBekliyor}</span>
              <IkincilDugme onClick={() => isler.onSohbetiAc(session_id)}>
                {m.sohbetiAc}
              </IkincilDugme>
              {question && (
                <>
                  <IkincilDugme
                    devreDisi={bekliyor}
                    onClick={() => isler.onIzin(calistirma, false)}
                  >
                    {m.reddet}
                  </IkincilDugme>
                  <IkincilDugme
                    cesit="birincil"
                    devreDisi={bekliyor}
                    onClick={() => isler.onIzin(calistirma, true)}
                  >
                    {m.birKezIzin}
                  </IkincilDugme>
                </>
              )}
            </div>
          </td>
        </tr>
      )}
      {quota && (
        <tr className="rtn-bekleyen">
          <td colSpan={6}>
            <KotaEylemi
              quota={quota}
              onDurdur={() => isler.onDurdur(calistirma)}
              onDene={() => isler.onDene(calistirma)}
            />
          </td>
        </tr>
      )}
    </tbody>
  );
}

interface AcmaUyarisiProps {
  rutin: Routine;
  ajan: string;
  kapsayicida: boolean;
  onKapat: () => void;
  onAc: () => void;
}

/** What it means to let the routine run with nobody there (v5a.py `uyari_penceresi`). */
function AcmaUyarisi({ rutin, ajan, kapsayicida, onKapat, onAc }: AcmaUyarisiProps) {
  const m = useRutinMetinleri();
  const dil = useContext(DilBaglami);
  const { name, schedule, rules, refuses_unnamed, beyond_rules, in_project } = rutin.draft;
  const { spending_limit_micro_usd } = rutin.draft;
  const kuralsiz = refuses_unnamed ? m.uyari.kuralsizRed : m.uyari.kuralsiz;
  const odemeli = useOdemeli();
  const seviyeAdi = useSeviyeAdi();
  // A crontab line is one word here, however many columns it has.
  const zaman = zamanMetni(schedule, m, dil).replaceAll(" ", "\u00a0");
  const riskler = [
    beyond_rules ? m.uyari.genelde : izinVerenVar(rules) ? m.uyari.sinir : kuralsiz,
    ...(in_project ? [m.uyari.yerinde] : []),
    ...(rules.some(({ kind }) => kind === "any_command")
      ? [`${m.form.turAdlari.any_command}.`]
      : []),
    spending_limit_micro_usd === null
      ? m.uyari.sinirsiz
      : odemeli
        ? m.uyari.enCok(tutarYaz(spending_limit_micro_usd, dil))
        : m.uyari.enCokIs(seviyeAdi(spending_limit_micro_usd, GOREV_SEVIYELERI)),
    ...(kapsayicida ? [] : [m.uyari.yalitimsiz]),
  ];
  return (
    <RutinPenceresi
      simge="saat"
      baslik={m.uyari.baslik(name)}
      onKapat={onKapat}
      onayDugmesi={
        <button type="button" className="btn2 pri" onClick={onAc}>
          {m.uyari.ac}
        </button>
      }
    >
      <p className="rtn-ne">{m.uyari.ne(zaman, ajan)}</p>
      <p className="rtn-risk">
        <Simge ad="alert" boyut={15} />
        <span>{riskler.join(" ")}</span>
      </p>
      <div className="rtn-koruma">
        <span className="flbl">{m.uyari.koruma}</span>
        {[
          ...(in_project ? [] : [m.uyari.dal]),
          refuses_unnamed ? m.uyari.reddedilir : m.uyari.bekler,
          ...(spending_limit_micro_usd === null ? [] : [m.uyari.harcama]),
        ].map((koruma) => (
          <div key={koruma}>
            <Simge ad="check" boyut={14} kalinlik={2} />
            <span>{koruma}</span>
          </div>
        ))}
      </div>
    </RutinPenceresi>
  );
}

export function rutinAjani(rutin: Routine, tanimAdi: string | undefined): string {
  const program = AJAN_ADLARI[rutin.draft.agent].ad;
  return tanimAdi ? `${tanimAdi} · ${program}` : program;
}
