import { useContext, useState } from "react";
import type { YaridaKalan } from "../durum/sohbet";
import { Simge } from "../ortak/Simge";
import { aracHedefi, goreliYol, KlasorBaglami, komutMu } from "../sohbet/arac";
import { useRakamTuslari } from "../sohbet/useRakamTuslari";
import { KopmaBaglami } from "./baglam";
import { useKopmaMetinleri } from "./metinler";
import "./kopma.css";

interface YaridaKalanKartiProps {
  kalan: YaridaKalan;
  ajanAdi: string;
  /** The waiting card that answers the 1 and 2 keys; only one at a time. */
  etkin: boolean;
}

/** Calls that were cut off with the agent's process. Phoenix runs none of them itself. */
export function YaridaKalanKarti({ kalan, ajanAdi, etkin }: YaridaKalanKartiProps) {
  const m = useKopmaMetinleri();
  const klasor = useContext(KlasorBaglami);
  const islevler = useContext(KopmaBaglami);
  const [gonderiliyor, setGonderiliyor] = useState(false);
  const [vurgu, setVurgu] = useState(0);
  const bekliyor = kalan.yeniden === null;
  const acik = islevler !== null && bekliyor && !gonderiliyor;

  const yinele = async () => {
    if (!acik) {
      return;
    }
    setGonderiliyor(true);
    try {
      await islevler.yinele(kalan.seq);
    } catch (hata) {
      console.error("phoenix: the calls were not made again", hata);
      setGonderiliyor(false);
    }
  };
  const secenekler = [
    { metin: m.yenidenCalistir, sec: () => void yinele() },
    { metin: m.baskaSoyle, sec: () => islevler?.mesajYaz() },
  ];
  useRakamTuslari(etkin && acik, (sira) => {
    const secenek = secenekler[sira];
    secenek?.sec();
    return secenek !== undefined;
  });

  const baslik = m.baslik(kalan.araclar.length);
  return (
    <fieldset className="perm x4a-warn kop-kart" aria-label={baslik}>
      <div className="phead">
        <Simge ad="alert" boyut={16} renk="var(--warn)" />
        <b>{baslik}</b>
        <span className="sp" />
        <span className="faint">
          {bekliyor ? m.seninKararin(ajanAdi) : kalan.yeniden ? m.yinelendi : m.yinelenmedi}
        </span>
      </div>
      <div className="kop-cagrilar">
        {kalan.araclar.map((arac) => (
          <div className="cmd mono" key={arac.kimlik}>
            {komutMu(arac.ad) && <span className="faint">$ </span>}
            {goreliYol(aracHedefi(arac.ad, arac.girdi), klasor)}
          </div>
        ))}
      </div>
      {bekliyor && <p className="kop-aciklama">{m.aciklama(kalan.araclar.length)}</p>}
      {bekliyor && islevler && (
        <div className="opts">
          {secenekler.map(({ metin, sec }, yer) => (
            <button
              key={metin}
              type="button"
              className={yer === vurgu ? "opt sel" : "opt"}
              disabled={!acik}
              onClick={sec}
              onMouseEnter={() => setVurgu(yer)}
              onFocus={() => setVurgu(yer)}
            >
              <span className="k">{yer + 1}</span>
              {metin}
            </button>
          ))}
        </div>
      )}
    </fieldset>
  );
}
