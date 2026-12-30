import { useContext, useState } from "react";
import { Simge } from "../ortak/Simge";
import { type AjanOnerisi, KurulumBaglami } from "./kurulumDurumu";
import { useKurulumMetinleri } from "./metinler";
import { useYanit } from "./useYanit";
import "../ortak/ortak.css";
import "../sohbet/sohbet.css";
import "../beceriOnerisi/beceriOnerisi.css";

/** In characters; a longer role is opened before the agent can be added. */
const KISA_ROL = 280;

/** An agent another one suggests. It can be added only once its whole role is in view. */
export function AjanOnerisiKarti({ oneri }: { oneri: AjanOnerisi }) {
  const m = useKurulumMetinleri();
  const islevler = useContext(KurulumBaglami);
  const { gonderiliyor, hata, yanitla } = useYanit();
  const { ad, rol, sonuc } = oneri;
  const uzun = rol.length > KISA_ROL;
  const [acik, setAcik] = useState(false);
  const baslik = m.ajan.baslik(ad);
  const cevaplanir = sonuc === null && islevler !== null;

  const cevapla = (ekle: boolean) =>
    yanitla(async () => {
      const olan = await islevler?.ajaniYanitla(oneri, ekle);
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
      {uzun ? acik && <pre className="bon-metin">{rol}</pre> : <p className="bon-ne">{rol}</p>}
      {hata && (
        <p className="bon-hata" role="alert">
          {m.ajan.eklenemedi}. {hata}
        </p>
      )}
      {sonuc === null && <span className="bon-not">{m.ajan.yetki}</span>}
      {sonuc === "added" && <span className="bon-not">{m.ajan.nerede}</span>}
      <div className="bon-dugmeler">
        {cevaplanir && (
          <button
            type="button"
            className="btn2"
            disabled={gonderiliyor}
            onClick={() => void cevapla(false)}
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
        {cevaplanir && (acik || !uzun) && (
          <button
            type="button"
            className="btn2 pri"
            disabled={gonderiliyor}
            onClick={() => void cevapla(true)}
          >
            {m.ajan.ekle}
          </button>
        )}
      </div>
    </fieldset>
  );
}
