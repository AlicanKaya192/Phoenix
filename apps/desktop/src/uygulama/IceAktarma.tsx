import { useContext, useId, useState } from "react";
import { DilBaglami } from "../dil/dil";
import { gunFarki } from "../durum/oturumlar";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { AgentHistoryEntry } from "../protokol/uretilen/AgentHistoryEntry";
import { useUygulamaMetinleri } from "./metinler";
import "./iceAktarma.css";

interface IceAktarmaProps {
  girdiler: readonly AgentHistoryEntry[];
  /** The sessions are still being read from the disk. */
  okunuyor?: boolean;
  simdi: Date;
  /** The chosen sessions' ids; the dialog does not close itself. */
  onEkle: (kimlikler: string[]) => void;
  onKapat: () => void;
  /** Sessions chosen when the dialog opens; the design's sample shows two. */
  baslangicSecimi?: readonly string[];
}

/**
 * The agent CLI's own sessions, to put into Phoenix's list. Sessions already
 * in the list are shown but cannot be chosen again.
 */
export function IceAktarma({
  girdiler,
  okunuyor = false,
  simdi,
  onEkle,
  onKapat,
  baslangicSecimi = [],
}: IceAktarmaProps) {
  const m = useUygulamaMetinleri();
  const dil = useContext(DilBaglami);
  const baslikKimligi = useId();
  const [arama, setArama] = useState("");
  const [secili, setSecili] = useState<ReadonlySet<string>>(new Set(baslangicSecimi));

  const aranan = arama.trim().toLocaleLowerCase(dil);
  const gorunen = girdiler.filter(
    (girdi) =>
      girdi.title.toLocaleLowerCase(dil).includes(aranan) ||
      girdi.cwd.toLocaleLowerCase(dil).includes(aranan),
  );

  const degistir = (kimlik: string) =>
    setSecili((onceki) => {
      const sonraki = new Set(onceki);
      if (!sonraki.delete(kimlik)) {
        sonraki.add(kimlik);
      }
      return sonraki;
    });

  const tarih = (ms: number): string => {
    const an = new Date(ms);
    const fark = gunFarki(an, simdi);
    if (fark <= 1) {
      const saat = new Intl.DateTimeFormat(dil, {
        hour: "2-digit",
        minute: "2-digit",
        hourCycle: "h23",
      }).format(an);
      return fark <= 0 ? m.bugunSaat(saat) : m.dunSaat(saat);
    }
    return new Intl.DateTimeFormat(dil, { day: "numeric", month: "short" }).format(an);
  };

  return (
    <div className="x4a-dim">
      <div
        className="x4a-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby={baslikKimligi}
        onKeyDown={(olay) => {
          if (olay.key === "Escape") {
            onKapat();
          }
        }}
      >
        <div className="x4a-mhead">
          <Simge ad="folder" boyut={18} />
          <h3 id={baslikKimligi}>{m.iceAktarBaslik(AJAN_ADLARI.claude.urun)}</h3>
          <span className="sp" />
          <SimgeDugmesi simge="x" etiket={m.kapat} onClick={onKapat} />
        </div>
        <label className="ssearch">
          <Simge ad="search" boyut={15} />
          <input
            type="search"
            placeholder={m.aramaYerTutucu}
            value={arama}
            onChange={(olay) => setArama(olay.target.value)}
          />
          <span className="faint" role="status">
            {okunuyor && girdiler.length === 0
              ? m.oturumlarOkunuyor
              : m.oturumSayisi(girdiler.length)}
          </span>
        </label>
        <div className="x4a-list">
          {gorunen.map((girdi) => {
            const kimlik = girdi.agent_session_id;
            const acik = secili.has(kimlik);
            const sinif = girdi.in_list ? " off" : acik ? " on" : "";
            return (
              <label key={kimlik} className={`x4a-irow${sinif}`}>
                <input
                  type="checkbox"
                  className="x4a-cb-girdi"
                  checked={acik}
                  disabled={girdi.in_list}
                  aria-label={girdi.title}
                  onChange={() => degistir(kimlik)}
                />
                <span className={acik ? "x4a-cb on" : "x4a-cb"} aria-hidden="true">
                  {acik && <Simge ad="check" boyut={12} kalinlik={2.6} />}
                </span>
                <span className="pcol">
                  <b>{girdi.title}</b>
                  <span className="mono">{girdi.cwd}</span>
                </span>
                <span className="sp" />
                {girdi.in_list && <span className="pill">{m.listede}</span>}
                <span className="faint">{tarih(girdi.last_active_ms)}</span>
              </label>
            );
          })}
        </div>
        <div className="help x4a-help">
          <Simge ad="lock" boyut={13} />
          {m.iceAktarYardim}
        </div>
        <div className="x4a-mfoot">
          <span className="faint">{m.seciliSayisi(secili.size)}</span>
          <span className="sp" />
          <IkincilDugme onClick={onKapat}>{m.vazgec}</IkincilDugme>
          <IkincilDugme
            cesit="birincil"
            devreDisi={secili.size === 0}
            onClick={() => onEkle([...secili])}
          >
            {m.listeyeEkle}
          </IkincilDugme>
        </div>
      </div>
    </div>
  );
}
