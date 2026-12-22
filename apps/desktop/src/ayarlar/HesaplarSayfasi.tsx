import type { ReactNode } from "react";
import { useSimdi } from "../kullanim/Kullanim";
import type { Kota } from "../kullanim/kota";
import { Avatar } from "../ortak/Avatar";
import type { AjanTuru } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { BagliOlmayan, type HesapEylemleri, HesapSatiri } from "./HesapSatiri";
import { useAyarMetinleri } from "./metinler";
import * as ornek from "./ornekVeri";
import { Anahtar, Grup, Satir } from "./parcalar";

interface HesaplarSayfasiProps extends HesapEylemleri {
  /** What the core last said about each agent; `null` while it has not answered. */
  raporlar: readonly AgentReport[] | null;
  kotalar: ReadonlyMap<AjanTuru, Kota>;
  onYenidenTara?: () => void;
  /** How many agents may work at once; `null` while the core has not answered. */
  sinir: number | null;
  onSinir?: (sinir: number) => void;
  /** Whether the core asked to warn about a limit this high. */
  uyari: boolean;
  onUyariOkundu?: () => void;
  hata?: ReactNode;
  simdi?: () => Date;
  /** Local models and the handoff limit are not supported yet; only the design-data mode draws them. */
  tumu: boolean;
}

const SIMDIKI_AN = () => new Date();

/** The accounts and models page (v6a.py `hesap_govde`). */
export function HesaplarSayfasi({
  raporlar,
  kotalar,
  onYenidenTara,
  sinir,
  onSinir,
  uyari,
  onUyariOkundu,
  hata,
  simdi = SIMDIKI_AN,
  tumu,
  ...eylemler
}: HesaplarSayfasiProps) {
  const m = useAyarMetinleri();
  const s = useSohbetMetinleri();
  const an = useSimdi(simdi);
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
      {raporlar && (
        <Grup
          baslik={m.bagliAjanlarVeKullanim}
          ek={
            <>
              <span className="hes-not">{m.yuzdeNotu}</span>
              {yenidenTara}
            </>
          }
        >
          {raporlar.map((rapor) => (
            <HesapSatiri
              key={rapor.agent}
              rapor={rapor}
              kota={kotalar.get(rapor.agent)}
              an={an}
              ornekHesap={tumu ? ornek.HESAPLAR[rapor.agent] : undefined}
              {...eylemler}
            />
          ))}
          {tumu && (
            <BagliOlmayan {...ornek.GEMINI}>
              <IkincilDugme>{s.kurulumSayfasi}</IkincilDugme>
            </BagliOlmayan>
          )}
        </Grup>
      )}
      <div className="note2">
        <Simge ad="lock" boyut={14} />
        {`${s.girisNotu} ${m.tahminNotu}`}
      </div>
      {tumu && (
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
              <span className="hes-yok">{model.boyut}</span>
              <Anahtar acik={model.acik} etiket={model.ad} />
            </div>
          ))}
        </Grup>
      )}
      {sinir !== null && (
        <Grup baslik={m.kullanimSinirlari}>
          <Satir ad={m.ayniAnda} aciklama={m.ayniAndaAciklama}>
            <Sayac etiket={m.ayniAnda} deger={sinir} onDegistir={onSinir} />
          </Satir>
          {uyari && (
            <div className="hes-uyari" role="status">
              <Simge ad="alert" boyut={16} renk="var(--warn)" />
              <span>
                <b>{m.sinirUyariBasligi}</b> {m.sinirUyarisi(sinir)}
              </span>
              <IkincilDugme onClick={onUyariOkundu}>{m.anladim}</IkincilDugme>
            </div>
          )}
          {tumu && (
            <Satir ad={m.devirZinciri} aciklama={m.devirZinciriAciklama}>
              <Sayac etiket={m.devirZinciri} deger={ornek.DEVIR_ADIMI} />
            </Satir>
          )}
        </Grup>
      )}
      {hata}
    </>
  );
}

const EN_AZ = 1;

interface SayacProps {
  etiket: string;
  deger: number;
  onDegistir?: (deger: number) => void;
}

/** The design's stepper; it does not go below one. */
function Sayac({ etiket, deger, onDegistir }: SayacProps) {
  const m = useAyarMetinleri();
  const enAzda = deger <= EN_AZ;
  return (
    <fieldset className="stepper" aria-label={etiket}>
      <button
        type="button"
        aria-label={m.azalt}
        // Not `disabled`, which would take the keyboard's place on the page away.
        aria-disabled={enAzda || undefined}
        onClick={() => {
          if (!enAzda) {
            onDegistir?.(deger - 1);
          }
        }}
      >
        −
      </button>
      <b aria-live="polite">{deger}</b>
      <button type="button" aria-label={m.artir} onClick={() => onDegistir?.(deger + 1)}>
        +
      </button>
    </fieldset>
  );
}
