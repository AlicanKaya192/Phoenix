import { useContext, useState } from "react";
import { useAdaSorMetinleri } from "../adaSor/metinler";
import { Satir } from "../ayarlar/parcalar";
import { DuzenlemeSatiri } from "../komutlar/KisayollarSayfasi";
import { KisayolBaglami, useKisayolYazimi } from "../komutlar/kisayollar";
import { useKomutAdlari } from "../komutlar/komutAdlari";
import { KOMUT_KIMLIKLERI } from "../komutlar/komutlar";
import { useKomutMetinleri } from "../komutlar/metinler";
import { Tuslar } from "../komutlar/Tuslar";
import { ayniMi, type Kisayol, kisayolEngeli } from "../komutlar/tus";
import { useSesliMetinleri } from "./metinler";
import { SesliBaglami } from "./SesliSaglayici";

/**
 * The keys that switch the microphone off and on, in whatever program one is; nothing where Phoenix
 * cannot be spoken to. `aciklama` stands under the name instead of what the settings say of it.
 */
export function MikrofonTusu({ aciklama }: { aciklama?: string }) {
  const { ayar: m } = useSesliMetinleri();
  // They may be taken as the keys to ask with may.
  const { ayar: tusMetni } = useAdaSorMetinleri();
  const komut = useKomutMetinleri();
  const adlar = useKomutAdlari();
  const yaz = useKisayolYazimi();
  const { kisayollar } = useContext(KisayolBaglami);
  const sesli = useContext(SesliBaglami);
  const [acik, setAcik] = useState(false);
  const [red, setRed] = useState<{ tuslar: string[]; neden: string } | null>(null);
  if (!sesli) {
    return null;
  }
  const { tusDurumu, onDegistir } = sesli;
  const { mikrofonTusu } = sesli.ayar;

  const bitir = () => {
    setRed(null);
    setAcik(false);
  };
  const ata = (yeni: Kisayol | null) => {
    onDegistir({ mikrofonTusu: yeni });
    bitir();
  };
  const dene = (basilan: Kisayol | "sistem") => {
    if (basilan === "sistem") {
      setRed({ tuslar: [], neden: komut.kabulEdilmez.sistem });
      return;
    }
    const tuslar = yaz(basilan);
    const engel = kisayolEngeli(basilan);
    // It would be taken away from Phoenix's own window as well.
    const cakisan = KOMUT_KIMLIKLERI.find((kimlik) => {
      const biri = kisayollar[kimlik];
      return biri !== null && ayniMi(biri, basilan);
    });
    if (engel) {
      setRed({ tuslar, neden: komut.kabulEdilmez[engel] });
    } else if (cakisan) {
      setRed({ tuslar, neden: komut.cakisiyor(tuslar.join(" "), adlar[cakisan]) });
    } else {
      ata(basilan);
    }
  };

  if (acik) {
    return (
      <DuzenlemeSatiri
        ad={m.mikrofonTusu}
        red={red}
        onTus={dene}
        onKaldir={mikrofonTusu ? () => ata(null) : undefined}
        onIptal={bitir}
      />
    );
  }
  const sorun = { taken: tusMetni.baskasinda, unsupported: tusMetni.yok };
  const tuslar = yaz(mikrofonTusu);
  return (
    <Satir
      ad={m.mikrofonTusu}
      aciklama={
        tusDurumu === "taken" || tusDurumu === "unsupported"
          ? sorun[tusDurumu]
          : (aciklama ?? m.mikrofonTusuAciklama)
      }
    >
      {tuslar.length > 0 ? (
        <Tuslar adlar={tuslar} />
      ) : (
        <span className="ks-yok">{komut.atanmadi}</span>
      )}
      <button
        type="button"
        className="btn2 ks-dugme"
        aria-label={komut.degistir(m.mikrofonTusu)}
        onClick={() => setAcik(true)}
      >
        {tuslar.length > 0 ? m.tusDegistir : m.tusAta}
      </button>
    </Satir>
  );
}
