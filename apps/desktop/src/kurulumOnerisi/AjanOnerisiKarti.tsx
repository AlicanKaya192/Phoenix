import { useContext, useState } from "react";
import { Anahtar } from "../ayarlar/parcalar";
import { useEkipMetinleri } from "../ekip/metinler";
import { YETKILER } from "../ekip/yetkiler";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { AgentChoice } from "../protokol/uretilen/AgentChoice";
import { SorulanModelSecimi } from "../sorulanModel/SorulanModelSecimi";
import { type AjanOnerisi, KurulumBaglami } from "./kurulumDurumu";
import { useKurulumMetinleri } from "./metinler";
import { useYanit } from "./useYanit";
import "../ortak/ortak.css";
import "../sohbet/sohbet.css";
import "../beceriOnerisi/beceriOnerisi.css";
import "./kurulumOnerisi.css";

/** In characters; of a longer role only the beginning stands there until it is opened. */
const KISA_ROL = 280;

/** An agent another one suggests: the user chooses what it may do and on which model, and adds it. */
export function AjanOnerisiKarti({ oneri }: { oneri: AjanOnerisi }) {
  const m = useKurulumMetinleri();
  const ekip = useEkipMetinleri();
  const islevler = useContext(KurulumBaglami);
  const { gonderiliyor, hata, yanitla } = useYanit();
  const { ad, rol, sonuc } = oneri;
  const [secim, setSecim] = useState<AgentChoice>(oneri.secim);
  const uzun = rol.length > KISA_ROL;
  const [acik, setAcik] = useState(false);
  const baslik = m.ajan.baslik(ad);
  const cevaplanir = sonuc === null && islevler !== null;

  const cevapla = (secilen: AgentChoice | null) =>
    yanitla(async () => {
      const olan = await islevler?.ajaniYanitla(oneri, secilen);
      return olan === "taken" ? m.ajan.adAlinmis : null;
    });

  return (
    <fieldset className="perm x4a-nt" aria-label={baslik}>
      <div className="phead">
        <Simge ad="ekip" boyut={16} renk="var(--muted)" />
        <b>{baslik}</b>
        <span className="sp" />
        {sonuc && <span className="pill">{sonuc === "added" ? m.eklendi : m.eklenmedi}</span>}
      </div>
      {acik ? (
        <pre className="bon-metin">{rol}</pre>
      ) : (
        <p className="bon-ne">{uzun ? `${rol.slice(0, KISA_ROL).trimEnd()}…` : rol}</p>
      )}
      {cevaplanir && (
        <>
          <div className="kon-secim">
            <span className="kon-baslik">{m.ajan.model}</span>
            <div className="kon-model">
              <SorulanModelSecimi
                cekirdek={islevler.cekirdek}
                etiket={m.ajan.model}
                secili={secim.runs_on ?? null}
                onSec={(runs_on) => setSecim({ ...secim, runs_on })}
              />
              {secim.runs_on && (
                <IkincilDugme onClick={() => setSecim({ permissions: secim.permissions })}>
                  {ekip.modelsiz}
                </IkincilDugme>
              )}
            </div>
            {!secim.runs_on && <span className="bon-not">{ekip.modelYok}</span>}
          </div>
          <div className="kon-secim">
            <span className="kon-baslik">{m.ajan.yetkiler}</span>
            <ul className="kon-yetkiler">
              {YETKILER.map((yetki) => (
                <li key={yetki}>
                  <Anahtar
                    acik={secim.permissions[yetki]}
                    etiket={ekip.yetki[yetki]}
                    onDegistir={(olur) =>
                      setSecim({ ...secim, permissions: { ...secim.permissions, [yetki]: olur } })
                    }
                  />
                  <span>{ekip.yetki[yetki]}</span>
                </li>
              ))}
            </ul>
          </div>
          <span className="bon-not">{m.ajan.sec}</span>
        </>
      )}
      {hata && (
        <p className="bon-hata" role="alert">
          {m.ajan.eklenemedi}. {hata}
        </p>
      )}
      {sonuc === "added" && <span className="bon-not">{m.ajan.nerede}</span>}
      <div className="bon-dugmeler">
        {cevaplanir && (
          <button
            type="button"
            className="btn2"
            disabled={gonderiliyor}
            onClick={() => void cevapla(null)}
          >
            {m.ekleme}
          </button>
        )}
        {uzun && (
          <button
            type="button"
            className="btn2"
            aria-expanded={acik}
            onClick={() => setAcik(!acik)}
          >
            {acik ? m.ajan.roluKapat : m.ajan.roluAc}
          </button>
        )}
        {cevaplanir && (
          <button
            type="button"
            className="btn2 pri"
            disabled={gonderiliyor}
            onClick={() => void cevapla(secim)}
          >
            {m.ajan.ekle}
          </button>
        )}
      </div>
    </fieldset>
  );
}
