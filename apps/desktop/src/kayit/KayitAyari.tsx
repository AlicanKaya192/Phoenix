import { useContext } from "react";
import { Satir, Secim } from "../ayarlar/parcalar";
import { KayitBaglami } from "./KayitSaglayici";
import { useKayitMetinleri } from "./metinler";

/** The settings' row for the question of a new chat; none where nobody asks it. */
export function KayitAyari() {
  const m = useKayitMetinleri();
  const kayit = useContext(KayitBaglami);
  if (!kayit) {
    return null;
  }
  return (
    <Satir ad={m.ayar} aciklama={m.ayarAciklama}>
      <Secim
        etiket={m.ayar}
        secenekler={[
          { deger: "sor", ad: m.sor },
          { deger: "hep", ad: m.hep },
          { deger: "hic", ad: m.hic },
        ]}
        secili={kayit.tercih}
        onSec={kayit.onDegistir}
      />
    </Satir>
  );
}
