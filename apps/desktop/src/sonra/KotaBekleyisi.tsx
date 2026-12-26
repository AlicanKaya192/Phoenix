import { Fragment, useContext, useState } from "react";
import { birlestir, DilBaglami } from "../dil/dil";
import { type Kota, kullanimDurumu } from "../kullanim/kota";
import { AJAN_ADLARI, type AjanTuru, aracAlirMi } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { QuotaWait } from "../protokol/uretilen/QuotaWait";
import type { RoutineRun } from "../protokol/uretilen/RoutineRun";
import { useSonraMetinleri } from "./metinler";
import { anYaz, basHarf } from "./sonraDurumu";
import "./sonra.css";

/** What is known of the usage of an agent that does not wait: whole percent, or nothing. */
export interface OtekiKota {
  ajan: AjanTuru;
  yuzde: number | null;
}

/** The other agents that could be used now. A share whose time has passed says nothing any more. */
export function otekiKotalar(
  raporlar: readonly AgentReport[],
  kotalar: ReadonlyMap<AjanTuru, Kota>,
  bekleyen: AjanTuru,
  simdi: Date,
): OtekiKota[] {
  return raporlar
    .filter(({ agent }) => agent !== bekleyen && aracAlirMi(agent))
    .map((rapor) => ({
      ajan: rapor.agent,
      durum: kullanimDurumu(rapor, kotalar.get(rapor.agent), simdi.getTime()),
    }))
    .filter(({ durum }) => durum.hal !== "yok")
    .map(({ ajan, durum }) => ({
      ajan,
      yuzde: durum.hal === "yenilendi" ? null : (durum.ana?.yuzde ?? null),
    }));
}

interface KotaBandiProps {
  calistirma: RoutineRun;
  quota: QuotaWait;
  ajan: AjanTuru;
  otekiler: readonly OtekiKota[];
  simdi: Date;
}

/** Under the header of a run that waits for usage (v5a.py `kota_bekletme`). */
export function KotaBandi({ calistirma, quota, ajan, otekiler, simdi }: KotaBandiProps) {
  const m = useSonraMetinleri();
  const dil = useContext(DilBaglami);
  const yenilenme = quota.resets_at_ms;
  return (
    <div className="snr-bant" role="status">
      <Simge ad="saat" boyut={15} renk="var(--warn)" />
      <b>{m.gorev.bekliyor}</b>
      <span className="faint snr-kesik">
        {calistirma.name} · {m.gorev.beri(anYaz(quota.since_ms, simdi, dil))}
      </span>
      <span className="sp" />
      <span className="snr-kota">
        <span className="faint">{m.gorev.kota}</span>
        <b>{AJAN_ADLARI[ajan].ad}</b>
        <span>{m.gorev.doldu(yenilenme === null ? null : anYaz(yenilenme, simdi, dil))}</span>
        {otekiler.map(({ ajan: oteki, yuzde }) => (
          <Fragment key={oteki}>
            <i />
            <b>{AJAN_ADLARI[oteki].ad}</b>
            <span>{yuzde === null ? m.gorev.bilinmiyor : m.gorev.yuzde(yuzde)}</span>
          </Fragment>
        ))}
      </span>
    </div>
  );
}

export interface BekleyenIsleri {
  /** Each resolves to why nothing has changed, or `null` once it has. */
  onDurdur: () => Promise<string | null>;
  onDene: () => Promise<string | null>;
}

interface KotaKartiProps extends BekleyenIsleri {
  quota: QuotaWait;
  ajan: AjanTuru;
  simdi: Date;
}

/** At the end of that run's chat: why it stands still, and what the user can do. */
export function KotaKarti({ quota, ajan, simdi, onDurdur, onDene }: KotaKartiProps) {
  const m = useSonraMetinleri();
  const dil = useContext(DilBaglami);
  const { ad, urun } = AJAN_ADLARI[ajan];
  const yenilenme = quota.resets_at_ms;
  return (
    <section className="perm snr-kart" aria-label={m.gorev.kartBaslik(ad)}>
      <div className="phead">
        <Simge ad="saat" boyut={16} renk="var(--warn)" />
        <b>{m.gorev.kartBaslik(ad)}</b>
        <span className="sp" />
        <span className="faint">
          {yenilenme === null
            ? m.gorev.yenilenmeBilinmiyor
            : m.gorev.yenilenme(anYaz(yenilenme, simdi, dil), urun)}
        </span>
      </div>
      <KotaEylemi quota={quota} onDurdur={onDurdur} onDene={onDene} />
    </section>
  );
}

/** What becomes of the run, and the buttons; also in the history of the runs. */
export function KotaEylemi({ quota, onDurdur, onDene }: BekleyenIsleri & { quota: QuotaWait }) {
  const m = useSonraMetinleri();
  const [bekliyor, setBekliyor] = useState(false);
  const [sorun, setSorun] = useState<string | null>(null);
  const yap = async (is: () => Promise<string | null>) => {
    setBekliyor(true);
    setSorun(await is());
    setBekliyor(false);
  };
  return (
    <>
      <div className="snr-eylem">
        <span>{quota.resets_at_ms === null ? m.gorev.sorulur : m.gorev.surer}</span>
        <IkincilDugme devreDisi={bekliyor} onClick={() => void yap(onDurdur)}>
          {m.gorev.durdur}
        </IkincilDugme>
        <IkincilDugme devreDisi={bekliyor} onClick={() => void yap(onDene)}>
          {m.gorev.dene}
        </IkincilDugme>
      </div>
      {sorun && (
        <p className="snr-sorun" role="alert">
          {sorun}
        </p>
      )}
    </>
  );
}

/** At the top of a run's chat: which task began it, and that nobody watched. */
export function GorevBaslangici({ calistirma, simdi }: { calistirma: RoutineRun; simdi: Date }) {
  const m = useSonraMetinleri();
  const dil = useContext(DilBaglami);
  return (
    <div className="snr-baslangic">
      <Simge ad="saat" boyut={14} />
      <span>{birlestir(m.gorev.baslatti(<b>{calistirma.name}</b>))}</span>
      <span className="faint">
        {basHarf(anYaz(calistirma.at_ms, simdi, dil), dil)} · {m.gorev.kosullar}
      </span>
    </div>
  );
}
