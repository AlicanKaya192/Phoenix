import { Avatar } from "../ortak/Avatar";
import { Simge } from "../ortak/Simge";
import type { AjanSatiri } from "../sohbet/IlkAcilis";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { useAyarMetinleri } from "./metinler";
import * as ornek from "./ornekVeri";
import { Anahtar, Grup, Satir } from "./parcalar";

/** An agent row; the design-data mode adds the sign-in kind and a "Yönet" button. */
export interface HesapSatiri extends AjanSatiri {
  giris?: string;
}

interface HesaplarSayfasiProps {
  /** The detected agents; `null` while the core has not answered. */
  ajanlar: readonly HesapSatiri[] | null;
  onYenidenTara?: () => void;
  /** API keys, local models and limits are not supported yet; only the design-data mode draws them. */
  tumu: boolean;
}

/** The accounts and models page (v3.py `accounts_page`). */
export function HesaplarSayfasi({ ajanlar, onYenidenTara, tumu }: HesaplarSayfasiProps) {
  const m = useAyarMetinleri();
  const s = useSohbetMetinleri();
  const yenidenTara = (
    <>
      <span className="sp" />
      <button type="button" className="lnk" onClick={onYenidenTara}>
        {s.yenidenTara}
      </button>
    </>
  );
  return (
    <>
      {ajanlar && (
        // The design puts "Yeniden tara" on the local models; the live app has only agents to rescan.
        <Grup baslik={s.bagliAjanlar} ek={tumu ? undefined : yenidenTara}>
          {ajanlar.map((ajan) => (
            <div className="acc" key={ajan.ad}>
              <Avatar harf={ajan.harf} renk={ajan.renk} boyut={34} halka="var(--surface)" />
              <div className="pcol">
                <b>{ajan.ad}</b>
                <span>{ajan.surum}</span>
              </div>
              <span className="sp" />
              {ajan.giris && <span className="faint">{ajan.giris}</span>}
              <span className={`st st-${ajan.durum}`}>
                <i />
                {ajan.durumMetni}
              </span>
              {tumu && (
                <button type="button" className="btn2">
                  {m.yonet}
                </button>
              )}
            </div>
          ))}
        </Grup>
      )}
      <div className="note2">
        <Simge ad="lock" boyut={14} />
        {tumu ? m.hesapNotu : s.girisNotu}
      </div>
      {tumu && (
        <>
          <Grup baslik={m.yerelModeller} ek={yenidenTara}>
            <Satir ad={m.otomatikBul} aciklama={m.otomatikBulAciklama}>
              <Anahtar acik etiket={m.otomatikBul} />
            </Satir>
            {ornek.YEREL_MODELLER.map((model) => (
              <div className="acc" key={model.ad}>
                <Avatar harf="Q" renk="var(--local)" boyut={34} halka="var(--surface)" />
                <div className="pcol">
                  <b className="mono">{model.ad}</b>
                  <span>{model.kaynak}</span>
                </div>
                <span className="sp" />
                <span className="faint">{model.boyut}</span>
                <Anahtar acik={model.acik} etiket={model.ad} />
              </div>
            ))}
          </Grup>
          <Grup baslik={m.kullanimSinirlari}>
            <Satir ad={m.ayniAnda} aciklama={m.ayniAndaAciklama}>
              <Sayac deger={ornek.AYNI_ANDA} />
            </Satir>
            <Satir ad={m.devirZinciri} aciklama={m.devirZinciriAciklama}>
              <Sayac deger={ornek.DEVIR_ADIMI} />
            </Satir>
          </Grup>
        </>
      )}
    </>
  );
}

function Sayac({ deger }: { deger: number }) {
  const m = useAyarMetinleri();
  return (
    <span className="stepper">
      <button type="button" aria-label={m.azalt}>
        −
      </button>
      <b>{deger}</b>
      <button type="button" aria-label={m.artir}>
        +
      </button>
    </span>
  );
}
