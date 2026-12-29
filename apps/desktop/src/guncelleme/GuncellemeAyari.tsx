import { useContext } from "react";
import { useAyarMetinleri } from "../ayarlar/metinler";
import { Anahtar, Grup, Satir } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { IkincilDugme } from "../ortak/Dugme";
import { GuncellemeBaglami } from "./baglam";
import { useGuncellemeMetinleri } from "./metinler";
import { inenYuzde } from "./paket";

/** The updates on the about page (v4b.py `hakkinda`). */
export function GuncellemeAyari() {
  const g = useContext(GuncellemeBaglami);
  const m = useAyarMetinleri();
  const gm = useGuncellemeMetinleri();
  const dil = useContext(DilBaglami);
  if (!g) {
    return null;
  }
  const { hal, surum, denetim, sonDenetimMs } = g;
  const zaman = (ms: number) =>
    new Intl.DateTimeFormat(dil, { dateStyle: "medium", timeStyle: "short" }).format(ms);
  const son = sonDenetimMs === null ? "" : m.sonDenetim(zaman(sonDenetimMs));
  const durum = (): string => {
    if (surum && hal.tur === "olmadi") {
      return gm.neden[hal.neden];
    }
    if (surum && hal.tur === "hazir") {
      return gm.hazir(surum.version);
    }
    if (surum && hal.tur === "iniyor") {
      return [gm.iniyor(surum.version), inenYuzde(hal.paket, dil)].filter(Boolean).join(" ");
    }
    if (surum && hal.tur === "bekliyor") {
      return gm.bekliyor(surum.version);
    }
    if (denetim === "suruyor") {
      return gm.bakiliyor;
    }
    if (denetim === "ulasilamadi") {
      return gm.ulasilamadi;
    }
    return [denetim === "guncel" && gm.enYeni, son].filter(Boolean).join(" · ");
  };
  const dugme = () => {
    switch (hal.tur) {
      case "hazir":
        return (
          <IkincilDugme cesit="birincil" onClick={g.indir}>
            {gm.guncelle}
          </IkincilDugme>
        );
      case "iniyor":
        return <IkincilDugme onClick={() => g.arkadaSursun(false)}>{gm.goster}</IkincilDugme>;
      case "bekliyor":
        return <IkincilDugme onClick={g.simdiKur}>{gm.simdiKur}</IkincilDugme>;
      case "olmadi":
      case "yarim":
        return <IkincilDugme onClick={g.yenidenDene}>{gm.yenidenDene}</IkincilDugme>;
      default:
        return (
          <IkincilDugme devreDisi={denetim === "suruyor"} onClick={g.denetle}>
            {m.guncellemeleriDenetle}
          </IkincilDugme>
        );
    }
  };
  return (
    <Grup baslik={m.guncelleme}>
      <Satir ad={m.guncellemeler} aciklama={durum()}>
        {dugme()}
      </Satir>
      <Satir ad={m.acilistaDenetle} aciklama={m.acilistaDenetleAciklama}>
        <Anahtar
          acik={g.kendiligindenBakar}
          etiket={m.acilistaDenetle}
          onDegistir={g.kendiligindenBak}
        />
      </Satir>
    </Grup>
  );
}
