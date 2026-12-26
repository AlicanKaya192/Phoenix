import { type ReactNode, useContext, useState } from "react";
import { DilBaglami } from "../dil/dil";
import { IkincilDugme } from "../ortak/Dugme";
import { useOdemeli } from "../ortak/isSiniri";
import { Simge } from "../ortak/Simge";
import type { Batch } from "../protokol/uretilen/Batch";
import type { BatchState } from "../protokol/uretilen/BatchState";
import type { BatchTaskState } from "../protokol/uretilen/BatchTaskState";
import type { RunQuestion } from "../protokol/uretilen/RunQuestion";
import { tutarAlani, tutarOku, tutarYaz, yuzdeYaz } from "../rutin/rutinDurumu";
import { useTarifMetinleri } from "./metinler";

const ACIK: ReadonlySet<BatchState> = new Set(["running", "needs_user", "waits_for_quota"]);
const RENK: Partial<Record<BatchState, string>> = {
  running: "rtn-acc",
  needs_user: "rtn-wait",
  waits_for_quota: "rtn-wait",
  finished: "rtn-ok",
  stopped: "rtn-idle",
};
const GOREV_RENGI: Record<BatchTaskState, string> = {
  waiting: "rtn-idle",
  running: "rtn-acc",
  done: "rtn-ok",
  skipped: "rtn-idle",
};

export interface YiginIsleri {
  onDurdur: (yigin: Batch) => void;
  /** Without a limit it goes on without one. */
  onSurdur: (yigin: Batch, sinir: number | null) => void;
  onKaldir: (yigin: Batch) => void;
  onIzin: (soru: RunQuestion, izin: boolean) => void;
  onSohbetiAc: (oturum: string) => void;
}

interface YiginSayfasiProps {
  yiginlar: readonly Batch[];
  bekliyor: boolean;
  isler: YiginIsleri;
}

/** The batches, and how each task of the one that is picked went (v5a.py `yigin_govde`). */
export function YiginSayfasi({ yiginlar, bekliyor, isler }: YiginSayfasiProps) {
  const m = useTarifMetinleri();
  const y = m.yigin;
  const [secilen, setSecilen] = useState<string | null>(null);
  const secili = yiginlar.find(({ id }) => id === secilen) ?? yiginlar[0];
  if (!secili) {
    return <p className="help">{y.yok}</p>;
  }
  return (
    <div className="trf-yiginlar">
      <section className="trf-liste" aria-label={y.liste}>
        <h2>{y.liste}</h2>
        {yiginlar.map((yigin) => (
          <button
            key={yigin.id}
            type="button"
            className="trf-yigin"
            aria-pressed={yigin.id === secili.id}
            onClick={() => setSecilen(yigin.id)}
          >
            <span className="pcol">
              <b>{yigin.draft.name}</b>
              <span>
                {yigin.draft.recipe} · {y.biten(sayi(yigin, "done"), yigin.tasks.length)}
              </span>
            </span>
            <YiginDurumu yigin={yigin} />
          </button>
        ))}
      </section>
      <YiginAyrintisi key={secili.id} yigin={secili} bekliyor={bekliyor} isler={isler} />
    </div>
  );
}

const sayi = ({ tasks }: Batch, durum: BatchTaskState) =>
  tasks.filter(({ state }) => state === durum).length;

function YiginDurumu({ yigin }: { yigin: Batch }) {
  const m = useTarifMetinleri();
  const durum = yigin.state;
  // One that left a task out has ended, but not well.
  const eksikBitti = durum === "finished" && sayi(yigin, "skipped") > 0;
  return (
    <span className={`st ${eksikBitti ? "rtn-wait" : (RENK[durum] ?? "rtn-hata")}`}>
      <i />
      {m.yigin.durumlar[durum]}
    </span>
  );
}

interface YiginAyrintisiProps {
  yigin: Batch;
  bekliyor: boolean;
  isler: YiginIsleri;
}

function YiginAyrintisi({ yigin, bekliyor, isler }: YiginAyrintisiProps) {
  const m = useTarifMetinleri();
  const y = m.yigin;
  const odemeli = useOdemeli();
  const harcama = odemeli ? y.toplam : y.kullanilan;
  const dil = useContext(DilBaglami);
  const { draft, state, tasks, spent_micro_usd: harcanan, question, changes, branch } = yigin;
  const sinir = draft.spending_limit_micro_usd;
  const acik = ACIK.has(state);
  const kalan = sayi(yigin, "waiting");
  const [yeniSinir, setYeniSinir] = useState(tutarAlani(sinir ?? 0, dil));
  const oran = sinir === null ? 0 : Math.min(100, Math.round((harcanan / sinir) * 100));
  const atlananlar = tasks.filter(({ state: durum }) => durum === "skipped");
  return (
    <section className="trf-ayrinti" aria-label={draft.name}>
      <div className="trf-bas">
        <h2>{draft.name}</h2>
        <span className="faint mono tet-kesik">{branch ?? draft.recipe}</span>
        <span className="sp" />
        {acik ? (
          <IkincilDugme devreDisi={bekliyor} onClick={() => isler.onDurdur(yigin)}>
            {y.durdur}
          </IkincilDugme>
        ) : (
          <IkincilDugme devreDisi={bekliyor} onClick={() => isler.onKaldir(yigin)}>
            {y.kaldir}
          </IkincilDugme>
        )}
      </div>
      {sinir !== null && (
        <div className="trf-harcama">
          <span className="faint">{harcama}</span>
          <span
            className="bar"
            role="progressbar"
            aria-label={harcama}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={oran}
          >
            <i style={{ width: `${oran}%` }} />
          </span>
          <span className="mono">
            {odemeli ? `${tutarYaz(harcanan, dil)} / ${tutarYaz(sinir, dil)}` : yuzdeYaz(oran, dil)}
          </span>
        </div>
      )}
      <p className="help">{y.aciklama}</p>
      {question && (
        <div className="trf-soru">
          <div className="cmd mono rtn-komut">{question.about ?? question.tool}</div>
          <div className="rtn-eylem">
            <span>{y.bekleyen}</span>
            <IkincilDugme devreDisi={bekliyor} onClick={() => isler.onIzin(question, false)}>
              {y.reddet}
            </IkincilDugme>
            <IkincilDugme
              cesit="birincil"
              devreDisi={bekliyor}
              onClick={() => isler.onIzin(question, true)}
            >
              {y.birKez}
            </IkincilDugme>
          </div>
        </div>
      )}
      <table className="trf-tablo">
        <thead>
          <tr>
            <th scope="col">{y.sutun.deger(draft.parameter)}</th>
            <th scope="col">{y.sutun.deneme}</th>
            <th scope="col">{y.sutun.durum}</th>
          </tr>
        </thead>
        <tbody>
          {tasks.map((gorev) => {
            const { session_id: oturum } = gorev;
            return (
              <tr key={gorev.value}>
                <td>
                  {oturum ? (
                    <button
                      type="button"
                      className="lnk mono"
                      title={y.sohbetiAc}
                      onClick={() => isler.onSohbetiAc(oturum)}
                    >
                      {gorev.value}
                    </button>
                  ) : (
                    <span className="mono">{gorev.value}</span>
                  )}
                </td>
                <td className="mono faint">{gorev.tries || "—"}</td>
                <td>
                  <span className={`st ${GOREV_RENGI[gorev.state]}`}>
                    <i />
                    {y.gorevDurumlari[gorev.state]}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <section className="trf-rapor" aria-label={y.rapor}>
        <span className="flbl">{y.rapor}</span>
        <RaporSatiri simge="check">
          {y.bitti(sayi(yigin, "done"))}
          {changes && ` · ${y.degisti(changes.files, changes.lines)}`}
        </RaporSatiri>
        {atlananlar.map(({ value, tries, said }) => (
          <RaporSatiri key={value} simge="alert">
            <span className="mono">{value}</span> {y.atlandi(tries)}
            {said && <pre className="mono">{said}</pre>}
          </RaporSatiri>
        ))}
        {kalan > 0 && <RaporSatiri simge="saat">{y.kaldi(kalan)}</RaporSatiri>}
      </section>
      {!acik && kalan > 0 && (
        <div className="trf-surdur">
          {odemeli && sinir !== null && (
            <label>
              <span className="faint">{y.yeniSinir}</span>
              <input
                className="inp mono rtn-kisa"
                value={yeniSinir}
                onChange={(olay) => setYeniSinir(olay.target.value)}
              />
            </label>
          )}
          <IkincilDugme
            cesit="birincil"
            devreDisi={bekliyor}
            onClick={() =>
              isler.onSurdur(
                yigin,
                sinir === null ? null : odemeli ? (tutarOku(yeniSinir) ?? 0) : harcanan + sinir,
              )
            }
          >
            {y.surdur}
          </IkincilDugme>
        </div>
      )}
    </section>
  );
}

interface RaporSatiriProps {
  simge: "check" | "alert" | "saat";
  children: ReactNode;
}

function RaporSatiri({ simge, children }: RaporSatiriProps) {
  return (
    <div className={simge === "alert" ? "trf-dikkat" : undefined}>
      <Simge ad={simge} boyut={14} kalinlik={2} />
      <div>{children}</div>
    </div>
  );
}
