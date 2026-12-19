import { Logo } from "../ortak/Logo";
import { Simge } from "../ortak/Simge";
import { useAyarMetinleri } from "./metinler";
import * as ornek from "./ornekVeri";
import { Anahtar, GecisSatiri, Grup, Satir } from "./parcalar";

/** The brand's name is the same in every language. */
const MARKA = "Phoenix";

interface HakkindaSayfasiProps {
  surum: string;
  /** Updates, notices and links do not exist yet; only the design-data mode draws them. */
  tumu: boolean;
}

/** The about page (v4b.py `hakkinda`). */
export function HakkindaSayfasi({ surum, tumu }: HakkindaSayfasiProps) {
  const m = useAyarMetinleri();
  return (
    <>
      <div className="vhero">
        <Logo size={48} />
        <div className="pcol">
          <b className="x4b-ver">{`${MARKA} ${surum}`}</b>
        </div>
      </div>
      {tumu && (
        <>
          <Grup baslik={m.guncelleme}>
            <Satir ad={m.guncellemeler} aciklama={m.sonDenetim(ornek.SON_DENETIM)}>
              <button type="button" className="btn2">
                {m.guncellemeleriDenetle}
              </button>
            </Satir>
            <Satir ad={m.acilistaDenetle} aciklama={m.acilistaDenetleAciklama}>
              <Anahtar acik etiket={m.acilistaDenetle} />
            </Satir>
          </Grup>
          <Grup baslik={m.phoenixHakkinda}>
            <div className="srow2">
              <div className="lbl">
                <span>{m.baglantisizlik}</span>
              </div>
            </div>
            <GecisSatiri ad={m.surumNotlari} />
            <GecisSatiri ad={m.kaynakKodu} />
            <GecisSatiri ad={m.acikKaynak} />
          </Grup>
          <Grup baslik={m.gizlilik}>
            <Satir ad={m.veriGondermez} aciklama={m.tekAgIstegi}>
              <Simge ad="shield" boyut={16} />
            </Satir>
          </Grup>
        </>
      )}
    </>
  );
}
