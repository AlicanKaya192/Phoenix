import type { ReactNode } from "react";
import { useSimdi } from "../kullanim/Kullanim";
import type { Kota } from "../kullanim/kota";
import type { AjanTuru } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { BagliOlmayan, type HesapEylemleri, HesapSatiri } from "./HesapSatiri";
import { useAyarMetinleri } from "./metinler";
import * as ornek from "./ornekVeri";
import { Grup, Satir } from "./parcalar";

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
  /** The models on this computer; none until the core has answered. */
  yerelModeller?: ReactNode;
  /** The rules that pick a model. */
  yonlendirme?: ReactNode;
  /** The handoff limit is not supported yet; only the design-data mode draws it. */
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
  yerelModeller,
  yonlendirme,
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
      {yerelModeller}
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
      {yonlendirme}
    </>
  );
}

const EN_AZ = 1;

interface SayacProps {
  etiket: string;
  deger: number;
  /** As far as it goes. */
  enCok?: number;
  onDegistir?: (deger: number) => void;
}

/** The design's stepper; it does not go below one. */
export function Sayac({ etiket, deger, enCok = Number.POSITIVE_INFINITY, onDegistir }: SayacProps) {
  const m = useAyarMetinleri();
  const enAzda = deger <= EN_AZ;
  const enCokta = deger >= enCok;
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
      <button
        type="button"
        aria-label={m.artir}
        aria-disabled={enCokta || undefined}
        onClick={() => {
          if (!enCokta) {
            onDegistir?.(deger + 1);
          }
        }}
      >
        +
      </button>
    </fieldset>
  );
}
