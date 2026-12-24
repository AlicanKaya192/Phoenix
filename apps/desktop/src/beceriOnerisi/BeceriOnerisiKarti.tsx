import { useContext, useState } from "react";
import { neden } from "../ayarlar/neden";
import { usePhoenixBeceriMetinleri } from "../beceriler/phoenixMetinleri";
import { Simge } from "../ortak/Simge";
import { useOneriMetinleri } from "./metinler";
import { type BeceriOnerisi, BeceriOnerisiBaglami } from "./oneriDurumu";
import "../ortak/ortak.css";
import "../sohbet/sohbet.css";
import "./beceriOnerisi.css";

interface BeceriOnerisiKartiProps {
  oneri: BeceriOnerisi;
  /** The design's sample draws the text open. */
  ilkAcik?: boolean;
}

/** A skill made of finished work. It can be added only once its whole text is open. */
export function BeceriOnerisiKarti({ oneri, ilkAcik = false }: BeceriOnerisiKartiProps) {
  const m = useOneriMetinleri();
  const sorunlar = usePhoenixBeceriMetinleri().sorun;
  const yanitla = useContext(BeceriOnerisiBaglami);
  const [acik, setAcik] = useState(ilkAcik);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const { ad, aciklama, metin, sonuc } = oneri;
  const baslik = m.baslik(ad);

  const cevapla = async (ekle: boolean) => {
    setGonderiliyor(true);
    setHata(null);
    try {
      const sorun = await yanitla?.(oneri, ekle);
      setHata(sorun ? sorunlar[sorun] : null);
    } catch (sorun) {
      setHata(neden(sorun));
    } finally {
      setGonderiliyor(false);
    }
  };

  return (
    <fieldset className="perm x4a-nt" aria-label={baslik}>
      <div className="phead">
        <Simge ad="book" boyut={16} renk="var(--muted)" />
        <b>{baslik}</b>
        <span className="sp" />
        {sonuc && <span className="pill">{sonuc === "added" ? m.eklendi : m.yokSayildi}</span>}
      </div>
      <p className="bon-ne">{aciklama}</p>
      {acik && <pre className="bon-metin mono">{metin}</pre>}
      {hata && (
        <p className="bon-hata" role="alert">
          {m.eklenemedi}. {hata}
        </p>
      )}
      {sonuc === null && <span className="bon-not">{m.ne}</span>}
      <div className="bon-dugmeler">
        {sonuc === null && yanitla && (
          <button
            type="button"
            className="btn2"
            disabled={gonderiliyor}
            onClick={() => void cevapla(false)}
          >
            {m.yokSay}
          </button>
        )}
        <button type="button" className="btn2" aria-expanded={acik} onClick={() => setAcik(!acik)}>
          {acik ? m.kapat : m.incele}
        </button>
        {sonuc === null && yanitla && acik && (
          <button
            type="button"
            className="btn2 pri"
            disabled={gonderiliyor}
            onClick={() => void cevapla(true)}
          >
            {m.ekle}
          </button>
        )}
      </div>
    </fieldset>
  );
}
