import { useId } from "react";
import { GevsetildiIsareti } from "../../ayarlar/GevsetildiIsareti";
import { Anahtar } from "../../ayarlar/parcalar";
import { IkincilDugme } from "../../ortak/Dugme";
import { klasorAdi } from "../../ortak/projeKlasoru";
import { Simge } from "../../ortak/Simge";
import { useKilitler } from "../../politika/kilitler";
import type { MergeBranch } from "../../protokol/uretilen/MergeBranch";
import type { MergeOutcome } from "../../protokol/uretilen/MergeOutcome";
import type { MergeQueue } from "../../protokol/uretilen/MergeQueue";
import type { MergeRun } from "../../protokol/uretilen/MergeRun";
import type { MergeTrial } from "../../protokol/uretilen/MergeTrial";
import { useTarihMetni } from "../../uygulama/tarihMetni";
import type { DosyaVerisi, Kim } from "../dosyalar/dosyaVerisi";
import { ajanAdi, OdaAvatari } from "../parcalar";
import { BolumSecici } from "./BolumSecici";
import {
  type BirlestirmeVerisi,
  dalinDenemesi,
  gorunur,
  kisaCommit,
  sonBasarisiz,
  suruyorMu,
} from "./birlestirmeVerisi";
import { EngelUyarisi } from "./EngelUyarisi";
import { useBirlestirmeMetinleri } from "./metinler";
import type { BirlestirmeMetinleri } from "./metinler/tr";
import { KurmaPenceresi, OnayPenceresi } from "./Pencereler";
import "../../ayarlar/ayarlar.css";
import "../../sohbet/sohbet.css";
import "../dosyalar/dosyalar.css";
import "./birlestirme.css";

const GIRINTI_PX = 22;
const EN_COK_CAKISAN = 6;

const DAL_SINIFI: Record<MergeBranch["state"]["state"], string> = {
  ready: "st-idle",
  waiting: "st-wait",
  trying: "st-acc",
  passed: "st-ok",
  culprit: "bk-hata",
  conflicted: "bk-hata",
  not_together: "bk-hata",
  nothing: "st-idle",
  missing: "bk-hata",
};

const SONUC_SINIFI: Record<MergeOutcome["outcome"], string> = {
  running: "st-acc",
  passed: "st-ok",
  failed: "bk-hata",
  timed_out: "bk-hata",
  not_started: "bk-hata",
  stopped: "st-idle",
  interrupted: "st-idle",
};

type AjanBul = (dal: string) => Kim | undefined;
type Eylemler = Omit<BirlestirmeVerisi, "kuyruk" | "pencere" | "acik" | "onBolum" | "okunamadi">;

type BirlestirmeKuyruguProps = Pick<
  DosyaVerisi,
  "klasor" | "worktreeler" | "ajanlari" | "simdi"
> & { birlestirme: BirlestirmeVerisi };

/** The merge queue in the files tab (v5e.py `_kuyruk`): the queue, what was tried, the main branch. */
export function BirlestirmeKuyrugu({
  klasor,
  worktreeler,
  ajanlari,
  simdi,
  birlestirme,
}: BirlestirmeKuyruguProps) {
  const { kuyruk, okunamadi, pencere, acik, onBolum, ...eylemler } = birlestirme;
  const ajan: AjanBul = (dal) => {
    const worktree = worktreeler.deger?.find(({ branch }) => branch === dal);
    return worktree && ajanlari(worktree.path, worktree.open_sessions)[0];
  };
  const kapat = () => eylemler.onPencere(null);
  return (
    <>
      <div className="bk-izgara" inert={pencere !== null}>
        <Serit
          klasor={klasor}
          kuyruk={kuyruk}
          okunamadi={okunamadi}
          acik={acik}
          onBolum={onBolum}
        />
        {kuyruk ? (
          <>
            <KuyrukKarti {...eylemler} kuyruk={kuyruk} pencereAcik={pencere !== null} ajan={ajan} />
            <div className="bk-yan">
              <CiktiKarti kuyruk={kuyruk} />
              <AnaDalKarti {...eylemler} kuyruk={kuyruk} simdi={simdi} />
            </div>
          </>
        ) : (
          <Durum klasor={klasor} kuyruk={kuyruk} okunamadi={okunamadi} />
        )}
      </div>
      {kuyruk && pencere?.tur === "kur" && (
        <KurmaPenceresi {...eylemler} kuyruk={kuyruk} onIptal={kapat} />
      )}
      {kuyruk && pencere?.tur === "onay" && (
        <OnayPenceresi
          {...eylemler}
          kuyruk={kuyruk}
          onay={pencere.onay}
          ajan={(dal) => <Ajan kim={ajan(dal)} />}
          onIptal={kapat}
        />
      )}
    </>
  );
}

type OkumaProps = Pick<BirlestirmeVerisi, "kuyruk" | "okunamadi"> & Pick<DosyaVerisi, "klasor">;

/** Why there is no queue to show, in one card. */
function Durum({ klasor, kuyruk, okunamadi }: OkumaProps) {
  const m = useBirlestirmeMetinleri();
  const metin =
    klasor === null
      ? m.projeYok
      : kuyruk === null
        ? m.depoDegil
        : okunamadi
          ? m.okunamadi
          : m.okunuyor;
  return (
    <section className="card dos-tam">
      <p className="help dos-metin" role="status">
        {metin}
      </p>
    </section>
  );
}

function Serit({
  klasor,
  kuyruk,
  okunamadi,
  acik,
  onBolum,
}: OkumaProps & Pick<BirlestirmeVerisi, "acik" | "onBolum">) {
  const m = useBirlestirmeMetinleri();
  const hedef = hedefi(kuyruk);
  const proje = kuyruk?.root ?? klasor;
  return (
    <div className="dos-serit bk-serit">
      <Simge ad="branch" boyut={15} />
      {hedef !== null && (
        <span className="mono dos-ad" title={hedef}>
          {hedef}
        </span>
      )}
      {proje !== null && <span className="faint dos-ad">{klasorAdi(proje)}</span>}
      {kuyruk && <SeritDurumu kuyruk={kuyruk} hedef={hedef} />}
      <span className="sp" />
      {kuyruk && okunamadi && (
        <span className="dos-ad dos-eski" role="status" title={m.okunamadi}>
          {m.okunamadi}
        </span>
      )}
      <BolumSecici acik={acik} onBolum={onBolum} />
    </div>
  );
}

function SeritDurumu({ kuyruk, hedef }: { kuyruk: MergeQueue; hedef: string | null }) {
  const m = useBirlestirmeMetinleri();
  const { on: acik, branches: dallar, run: kosu, setup } = kuyruk;
  const siradakiler = dallar.filter(({ queued }) => queued).length;
  return (
    <>
      <span className="dos-ayrac" />
      <span>{acik ? m.kuyruktaDal(siradakiler) : m.hazirDal(dallar.length)}</span>
      <span className="dos-ayrac" />
      {!acik ? (
        <span className="faint">{m.kuyrukKapali}</span>
      ) : (
        <>
          <span className="dos-ad bk-komut-ozeti">
            {m.test} <span className="mono">{setup?.command}</span>
          </span>
          {hedef !== null && (
            <span className="bk-kilit">
              <Simge ad="lock" boyut={13} />
              <span className="dos-ad">
                {suruyorMu(kosu)
                  ? m.bulunanaKadar(hedef)
                  : kosu?.approval?.current
                    ? m.onayBekliyor(hedef)
                    : m.onayindaDegisir(hedef)}
              </span>
            </span>
          )}
        </>
      )}
    </>
  );
}

interface KuyrukKartiProps extends Eylemler {
  kuyruk: MergeQueue;
  pencereAcik: boolean;
  ajan: AjanBul;
}

function KuyrukKarti({ kuyruk, pencereAcik, ajan, ...eylemler }: KuyrukKartiProps) {
  const m = useBirlestirmeMetinleri();
  const kilit = useKilitler().kuyruk;
  const baslik = useId();
  const { on: acik, allowed: izinli, branches: dallar, run: kosu, more: dahasi } = kuyruk;
  const suruyor = suruyorMu(kosu);
  return (
    <section className="card bk-kart" aria-labelledby={baslik}>
      <div className="ch">
        <h2 id={baslik}>{m.baslik}</h2>
        <span className="faint dos-ad">{m.alt}</span>
        <span className="sp" />
        {acik && <GevsetildiIsareti />}
        <span className="bk-anahtar">
          {acik ? m.acik : m.kapali}
          <Anahtar
            acik={acik}
            etiket={m.baslik}
            bekliyor={eylemler.bekliyor}
            kapali={!izinli}
            onDegistir={(yeni) => (yeni ? eylemler.onPencere({ tur: "kur" }) : eylemler.onKapat())}
          />
        </span>
      </div>
      {!izinli && <p className="help bk-satir-not">{kilit ?? m.politika}</p>}
      {acik && <KomutSatiri {...eylemler} kuyruk={kuyruk} suruyor={suruyor} />}
      {/* In the dialog it is said there. */}
      {!pencereAcik && <EngelUyarisi engel={eylemler.engel} />}
      {dallar.length === 0 ? (
        <p className="help bk-satir-not">{m.dalYok}</p>
      ) : (
        <>
          <div className="bk-satir bk-bas" aria-hidden="true">
            <span>{m.dal}</span>
            <span>{m.ajan}</span>
            <span>{m.deneme}</span>
            <span>{m.durum}</span>
          </div>
          <ul className="bk-liste">
            {dallar.map((dal) => (
              <DalSatiri
                key={dal.name}
                {...eylemler}
                dal={dal}
                kuyruk={kuyruk}
                suruyor={suruyor}
                kim={ajan(dal.name)}
              />
            ))}
          </ul>
          {dahasi > 0 && <p className="help bk-satir-not">{m.dahaVar(dahasi)}</p>}
        </>
      )}
      {!acik ? (
        <p className="help bk-satir-not">{m.kapaliNotu}</p>
      ) : (
        !dallar.some(({ queued }) => queued) && <p className="help bk-satir-not">{m.bosNotu}</p>
      )}
      {acik && kosu !== null && <Agac kosu={kosu} />}
    </section>
  );
}

function KomutSatiri({
  kuyruk,
  suruyor,
  bekliyor,
  onPencere,
  onDene,
  onDurdur,
}: Pick<Eylemler, "bekliyor" | "onPencere" | "onDene" | "onDurdur"> & {
  kuyruk: MergeQueue;
  suruyor: boolean;
}) {
  const m = useBirlestirmeMetinleri();
  const { setup, branches: dallar } = kuyruk;
  if (setup === null) {
    return null;
  }
  return (
    <div className="bk-komut">
      <div className="cmd mono">
        <span className="faint">$</span> {setup.command}
      </div>
      <span className="faint">
        {m.seninKomutun} · {m.enCok(setup.limit_minutes)}
      </span>
      <button
        type="button"
        className="lnk"
        disabled={suruyor}
        onClick={() => onPencere({ tur: "kur" })}
      >
        {m.degistir}
      </button>
      {suruyor ? (
        <IkincilDugme simge="stop" simgeBoyutu={14} onClick={onDurdur}>
          {bekliyor ? m.durduruluyor : m.durdur}
        </IkincilDugme>
      ) : (
        <IkincilDugme
          simge="play"
          simgeBoyutu={14}
          cesit="birincil"
          devreDisi={bekliyor || !dallar.some(({ queued }) => queued)}
          onClick={() => onDene(setup.command)}
        >
          {m.dene}
        </IkincilDugme>
      )}
    </div>
  );
}

interface DalSatiriProps extends Pick<Eylemler, "bekliyor" | "onEkle" | "onCikar"> {
  dal: MergeBranch;
  kuyruk: MergeQueue;
  suruyor: boolean;
  kim: Kim | undefined;
}

function DalSatiri({
  dal: { name, queued: sirada, state: hal },
  kuyruk,
  suruyor,
  bekliyor,
  kim,
  onEkle,
  onCikar,
}: DalSatiriProps) {
  const m = useBirlestirmeMetinleri();
  const { on: acik, run: kosu } = kuyruk;
  const ad = gorunur(name);
  const deneme = hal.state === "ready" ? undefined : dalinDenemesi(kosu, name);
  const denemesi = deneme && kosu ? `${kosu.number}${deneme.label}` : undefined;
  const denenen = suruyor && kosu?.branches.some((tried) => tried.name === name);
  return (
    <li>
      <div className={sirada || !acik ? "bk-satir" : "bk-satir bk-disarida"}>
        <span className="mono bk-dal" title={ad}>
          <Simge ad="branch" boyut={13} />
          <span className="dos-ad">{ad}</span>
        </span>
        <Ajan kim={kim} />
        <span className="mono faint dos-ad" title={denemesi}>
          {denemesi}
        </span>
        <span className={`st ${DAL_SINIFI[hal.state]}`}>
          <i />
          <span className="dos-ad">{m.durumlar[hal.state]}</span>
        </span>
        {acik && (
          <button
            type="button"
            className="btn2 bk-dugme"
            aria-label={sirada ? m.cikarDal(ad) : m.kuyrugaKoyDal(ad)}
            disabled={bekliyor || (sirada && denenen)}
            onClick={() => (sirada ? onCikar(name) : onEkle(name))}
          >
            {sirada ? m.cikar : m.kuyrugaKoy}
          </button>
        )}
      </div>
      {hal.state === "conflicted" && <Cakisma hal={hal} hedef={hedefi(kuyruk) ?? ""} />}
    </li>
  );
}

interface CakismaProps {
  hal: Extract<MergeBranch["state"], { state: "conflicted" }>;
  hedef: string;
}

/** Which files keep a branch from being merged, and with what. */
function Cakisma({ hal: { files, with_target }, hedef }: CakismaProps) {
  const m = useBirlestirmeMetinleri();
  if (files.length === 0) {
    return <p className="help bk-cakisma">{m.ortakGecmisYok(hedef)}</p>;
  }
  return (
    <div className="help bk-cakisma">
      {with_target ? m.hedefleCakisan(hedef) : m.oncekilerleCakisan}
      <ul className="bk-dosyalar">
        {files.slice(0, EN_COK_CAKISAN).map((yol) => (
          <li key={yol} className="mono">
            {gorunur(yol)}
          </li>
        ))}
        {files.length > EN_COK_CAKISAN && <li>{m.dahaVar(files.length - EN_COK_CAKISAN)}</li>}
      </ul>
      {m.cakismaNotu}
    </div>
  );
}

function Ajan({ kim }: { kim: Kim | undefined }) {
  return (
    <span className="acell">
      {kim ? (
        <>
          <OdaAvatari ajan={kim.ajan} ad={kim.ad} boyut={18} />
          <span className="dos-ad">{ajanAdi(kim.ajan, kim.ad)}</span>
        </>
      ) : (
        <span className="faint">—</span>
      )}
    </span>
  );
}

/** The search so far: each failed batch stands over its halves. */
function Agac({ kosu }: { kosu: MergeRun }) {
  const m = useBirlestirmeMetinleri();
  const baslik = useId();
  return (
    <>
      <span id={baslik} className="flbl bk-agac-bas">
        {m.agac(kosu.number)}
      </span>
      <ul className="bk-liste" aria-labelledby={baslik}>
        {kosu.trials.map((deneme) => {
          const { kind, depth, label, branches, outcome, finding, took_ms } = deneme;
          const dallar = branches.map(gorunur).join(", ");
          const sonuc = [m.sonuclar[outcome.outcome], finding && m.bulgular[finding]];
          return (
            <li
              key={`${kind}${label}`}
              className="bk-deneme"
              style={{ paddingLeft: depth * GIRINTI_PX }}
            >
              <Simge ad="branch" boyut={13} />
              <b className="mono dos-ad">{denemeAdi(kosu, deneme, m)}</b>
              {branches.length > 0 && (
                <span className="mono faint dos-ad" title={dallar}>
                  {depth === 0 && kind === "batch" ? m.dalSayisi(branches.length) : dallar}
                </span>
              )}
              <span className="sp" />
              {took_ms !== null && (
                <span className="faint bk-sure">{m.sure(Math.round(took_ms / 1_000))}</span>
              )}
              <span className={`st ${SONUC_SINIFI[outcome.outcome]}`}>
                <i />
                {sonuc.filter(Boolean).join(" · ")}
              </span>
            </li>
          );
        })}
      </ul>
    </>
  );
}

function denemeAdi(kosu: MergeRun, { kind, label }: MergeTrial, m: BirlestirmeMetinleri): string {
  switch (kind) {
    case "batch":
      return `${kosu.number}${label}`;
    case "target":
      return m.tekBasina(gorunur(kosu.target));
    case "final":
      return m.sonDeneme;
  }
}

/** The end of what the command wrote where it failed last, and what that led to. */
function CiktiKarti({ kuyruk: { on: acik, run: kosu } }: { kuyruk: MergeQueue }) {
  const m = useBirlestirmeMetinleri();
  const baslik = useId();
  const deneme = sonBasarisiz(kosu);
  if (!acik || !deneme || !kosu) {
    return null;
  }
  const ad = denemeAdi(kosu, deneme, m);
  const { finding: bulgu, branches: dallar, output: cikti, output_cut: kesik, outcome } = deneme;
  return (
    <section className="card bk-cikti" aria-labelledby={baslik}>
      <div className="ch">
        <h2 id={baslik} className="dos-ad">
          {m.cikti(ad)}
        </h2>
        <span className="sp" />
        <span className={`st ${SONUC_SINIFI[outcome.outcome]}`}>
          <i />
          {m.sonuclar[outcome.outcome]}
        </span>
      </div>
      {kesik && <span className="help bk-kesik">{m.ciktiKesik}</span>}
      {/* biome-ignore lint/a11y/noNoninteractiveTabindex: it scrolls, so the keyboard has to reach it */}
      <section className="cmd mono bk-log" tabIndex={0} aria-label={kosu.command}>
        <span className="faint">$ {kosu.command}</span>
        {`\n${cikti || m.ciktiYok}`}
      </section>
      {bulgu && (
        <span className="help bk-satir-not">
          {bulgu === "split"
            ? m.bolundu(ad)
            : bulgu === "culprit"
              ? m.suclu(gorunur(dallar[0] ?? ""))
              : m.birlikte}
        </span>
      )}
    </section>
  );
}

interface AnaDalKartiProps extends Pick<Eylemler, "onPencere"> {
  kuyruk: MergeQueue;
  simdi: Date;
}

function AnaDalKarti({ kuyruk, simdi, onPencere }: AnaDalKartiProps) {
  const m = useBirlestirmeMetinleri();
  const tarih = useTarihMetni(simdi);
  const baslik = useId();
  const { on: acik, run, last: son, left_folders: kalanlar } = kuyruk;
  const kosu = acik ? run : null;
  const hedef = hedefi(kuyruk);
  const onay = kosu?.approval ?? null;
  const bitis = kosu?.end ?? null;
  const [sinif, durum] = suruyorMu(kosu)
    ? sonBasarisiz(kosu)
      ? ["st-wait", m.araniyor]
      : ["st-idle", m.degismedi]
    : onay?.current
      ? ["st-acc", m.onayBekleniyor]
      : bitis === "merged"
        ? ["st-ok", m.birlesti]
        : ["st-idle", m.degismedi];
  return (
    <section className="card" aria-labelledby={baslik}>
      <div className="ch">
        <h2 id={baslik}>{m.anaDal}</h2>
        <span className="sp" />
        <span className={`st ${sinif}`} role="status">
          <i />
          {durum}
        </span>
      </div>
      <div className="bk-ana">
        <Simge ad="branch" boyut={15} />
        <span className="mono dos-ad">{hedef}</span>
        <span className="sp" />
        {son && <span className="faint">{m.sonBirlestirme(tarih(son.at_ms))}</span>}
      </div>
      {son && (
        <span className="help bk-satir-not" title={son.from}>
          {m.oncekiCommit(kisaCommit(son.from))}
        </span>
      )}
      {bitis !== null && bitis !== "passed" && bitis !== "merged" && (
        <p className="bk-bitis" role="status">
          {m.bitisler[bitis]}
        </p>
      )}
      {onay && !onay.current && (
        <p className="bk-bitis" role="status">
          {m.eskidi}
        </p>
      )}
      {onay?.current && (
        <IkincilDugme
          simge="branch"
          cesit="birincil"
          onClick={() => onPencere({ tur: "onay", onay })}
        >
          {m.incele}
        </IkincilDugme>
      )}
      {kalanlar.length > 0 && (
        <div className="help bk-satir-not">
          {m.kalanKlasorler}
          <ul className="bk-dosyalar">
            {kalanlar.map((yol) => (
              <li key={yol} className="mono">
                {yol}
              </li>
            ))}
          </ul>
        </div>
      )}
      <span className="help bk-satir-not">{m.anaDalNotu}</span>
    </section>
  );
}

/** The branch the others go into, as it is written on the screen. */
function hedefi(kuyruk: MergeQueue | null | undefined): string | null {
  const hedef = kuyruk?.setup?.target ?? kuyruk?.open_branch ?? null;
  return hedef === null ? null : gorunur(hedef);
}
