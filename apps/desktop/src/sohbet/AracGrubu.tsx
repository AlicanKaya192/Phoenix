import { useContext, useState } from "react";
import { tarayiciAdimi } from "../ajanTarayicisi/adim";
import { useTarayiciMetinleri } from "../ajanTarayicisi/metinler";
import { useBelgelerMetinleri } from "../belgeler/metinler";
import { bilgisayarAdimi } from "../bilgisayar/adim";
import { useBilgisayarMetinleri } from "../bilgisayar/metinler";
import type { AracGrubu as AracGrubuVerisi } from "../durum/sohbet";
import { useHafizaMetinleri } from "../hafiza/metinler";
import { useKolMetinleri } from "../kollar/metinler";
import { YaridaRozeti } from "../kopma/KopmaSatirlari";
import { useOdaEylemi } from "../oda/ekipOdasi/OdadanMesaj";
import { useOncekiMetinleri } from "../onceki/metinler";
import { Simge } from "../ortak/Simge";
import { telefonAdimi } from "../telefonIsi/adim";
import { useTelefonIsiMetinleri } from "../telefonIsi/metinler";
import {
  aracHedefi,
  aracSimgesi,
  BELGE_YAZMA,
  BELGEYE_BAKMA,
  goreliYol,
  HAFIZA_ARAMASI,
  KlasorBaglami,
  KOL_BASLATMA,
  KOLLARA_BAKMA,
  ONCEKI_ARAMASI,
} from "./arac";
import { useSohbetMetinleri } from "./metinler";

/** A closed group shows only its latest calls, as the design does. */
const KAPALIYKEN_GORUNEN = 2;
const SANIYE_MS = 1_000;

export function AracGrubu({ grup }: { grup: AracGrubuVerisi }) {
  const m = useSohbetMetinleri();
  const { ara } = useHafizaMetinleri();
  const { arac: onceki } = useOncekiMetinleri();
  const { arac: kol } = useKolMetinleri();
  const { arac: belge } = useBelgelerMetinleri();
  /** Calls whose input says less than their name does. */
  const adlariyla: Record<string, string> = {
    [HAFIZA_ARAMASI]: ara,
    [ONCEKI_ARAMASI]: onceki,
    [KOL_BASLATMA]: kol.basladi,
    [KOLLARA_BAKMA]: kol.bakti,
    [BELGE_YAZMA]: belge.yazdi,
    [BELGEYE_BAKMA]: belge.bakti,
  };
  const odaEylemi = useOdaEylemi();
  const bilgisayar = useBilgisayarMetinleri();
  const tarayici = useTarayiciMetinleri();
  const telefon = useTelefonIsiMetinleri();
  const klasor = useContext(KlasorBaglami);
  const [acik, setAcik] = useState(false);
  const bilgisayarSozu = ({ ad, girdi, izinsiz }: AracGrubuVerisi["araclar"][number]) => {
    const gezinme = tarayiciAdimi(ad, girdi);
    if (gezinme !== null) {
      const yapilan = izinsiz ? null : tarayici.adimlar[gezinme.eylem];
      return [gezinme.adres, yapilan].filter(Boolean).join(" · ") || tarayici.baslik;
    }
    const telefonda = telefonAdimi(ad, girdi);
    if (telefonda !== null) {
      const yapilan = izinsiz ? null : telefon.adimlar[telefonda.eylem];
      return [telefon.baslik, telefonda.uygulama, yapilan].filter(Boolean).join(" · ");
    }
    const adim = bilgisayarAdimi(ad, girdi);
    if (adim === null) {
      return null;
    }
    const yapilan = izinsiz ? null : bilgisayar.adimlar[adim.eylem];
    return [adim.uygulama, yapilan].filter(Boolean).join(" · ") || bilgisayar.baslik;
  };
  const gizli = acik ? 0 : Math.max(0, grup.araclar.length - KAPALIYKEN_GORUNEN);

  const gorunen = grup.araclar.slice(gizli);

  return (
    <div className="tools">
      <div className={acik ? "tools-satirlar acik" : "tools-satirlar"}>
        <button type="button" className="thead" aria-expanded={acik} onClick={() => setAcik(!acik)}>
          <Simge ad={acik ? "chev" : "chevr"} boyut={14} />
          <span>{m.aracKullandi(grup.araclar.length)}</span>
          {gizli > 0 && <span className="faint">{m.gizli(gizli)}</span>}
          {grup.sureMs !== null && (
            <span className="faint">{m.sure(Math.round(grup.sureMs / SANIYE_MS))}</span>
          )}
        </button>
        {gorunen.map((arac) => {
          // What was looked for is not in the record, so the call has only its name.
          const hedef =
            adlariyla[arac.ad] ??
            odaEylemi(arac.ad, arac.girdi) ??
            bilgisayarSozu(arac) ??
            aracHedefi(arac.ad, arac.girdi);
          return (
            <div
              className={gorunen.length === 1 ? "tline tools-satir tek" : "tline tools-satir"}
              key={arac.kimlik}
            >
              <Simge ad={aracSimgesi(arac.ad)} boyut={14} />
              <span className="mono tools-hedef" title={hedef}>
                {goreliYol(hedef, klasor)}
              </span>
              {arac.ozet && <span className="tools-ozet">{arac.ozet}</span>}
              {arac.yarida && <YaridaRozeti />}
            </div>
          );
        })}
      </div>
    </div>
  );
}
