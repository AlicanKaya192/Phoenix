import { type CSSProperties, type ReactNode, useContext, useState } from "react";
import { CamAyarlari } from "../cam/CamAyarlari";
import { DilBaglami } from "../dil/dil";
import { GorunumBaglami } from "../gorunum/GorunumSaglayici";
import { EN_AZ_YAZI, EN_COK_YAZI, YAZI_ADIMI } from "../gorunum/gorunumAyari";
import { THEMES, type ThemeChoice } from "../tema/tema";
import { AcilirSecim } from "./AcilirSecim";
import { useAyarMetinleri } from "./metinler";
import { Anahtar, Grup, Satir, Secim } from "./parcalar";

interface GorunumSayfasiProps {
  secili: ThemeChoice;
  onSec?: (secim: ThemeChoice) => void;
}

/** The appearance page (v3b.py `look_page`). */
export function GorunumSayfasi({ secili, onSec }: GorunumSayfasiProps) {
  const m = useAyarMetinleri();
  const kart = (secim: ThemeChoice, onizleme: ReactNode) => (
    <button
      key={secim}
      type="button"
      className={secim === secili ? "tcard on" : "tcard"}
      aria-pressed={secim === secili}
      onClick={() => onSec?.(secim)}
    >
      {onizleme}
      <span>{m.temalar[secim]}</span>
    </button>
  );
  return (
    <>
      <section className="sgrp" aria-label={m.tema}>
        <h3>{m.tema}</h3>
        <div className="tcards">
          {THEMES.map((tema) =>
            kart(
              tema,
              // Each preview resolves the colour tokens of the theme it shows.
              <span className="tprev" data-tema={tema}>
                <i />
                <b />
                <u />
              </span>,
            ),
          )}
          {kart(
            "sistem",
            <span className="tprev sys">
              <span className="ay-sys" data-tema="acik">
                <span data-tema="koyu" />
              </span>
            </span>,
          )}
        </div>
      </section>
      <CamAyarlari />
      <GorunumSecenekleri />
    </>
  );
}

/** Text, density and motion; nothing where no one applies them. */
function GorunumSecenekleri() {
  const m = useAyarMetinleri();
  const gorunum = useContext(GorunumBaglami);
  if (!gorunum) {
    return null;
  }
  const { ayar, azHareket, onDegistir, onAzHareket } = gorunum;
  return (
    <>
      <Grup baslik={m.yaziVeYogunluk}>
        <Satir ad={m.yaziBoyutu}>
          <YaziSurgusu
            etiket={m.yaziBoyutu}
            boyut={ayar.yaziBoyutu}
            onBoyut={(yaziBoyutu) => onDegistir({ yaziBoyutu })}
          />
        </Satir>
        <Satir ad={m.yogunluk}>
          <Secim
            etiket={m.yogunluk}
            secenekler={[
              { deger: "ferah", ad: m.ferah },
              { deger: "dengeli", ad: m.dengeli },
              { deger: "siki", ad: m.siki },
            ]}
            secili={ayar.yogunluk}
            onSec={(yogunluk) => onDegistir({ yogunluk })}
          />
        </Satir>
        <Satir ad={m.kodYaziTipi}>
          <AcilirSecim
            etiket={m.kodYaziTipi}
            secenekler={[
              { deger: "jetbrains", ad: "JetBrains Mono" },
              { deger: "sistem", ad: m.bilgisayarinYazisi },
            ]}
            secili={ayar.kodYazisi}
            onSec={(kodYazisi) => onDegistir({ kodYazisi })}
            mono
          />
        </Satir>
      </Grup>
      <Grup baslik={m.hareket}>
        <Satir ad={m.akiciGecisler} aciklama={m.akiciGecislerAciklama}>
          <Anahtar
            acik={ayar.akici}
            etiket={m.akiciGecisler}
            onDegistir={(akici) => onDegistir({ akici })}
          />
        </Satir>
        <Satir ad={m.korEfekti} aciklama={m.korEfektiAciklama}>
          <Anahtar acik={ayar.kor} etiket={m.korEfekti} onDegistir={(kor) => onDegistir({ kor })} />
        </Satir>
        <Satir ad={m.hareketiAzalt} aciklama={m.sistemAyarinaUyar}>
          <Anahtar acik={azHareket} etiket={m.hareketiAzalt} onDegistir={onAzHareket} />
        </Satir>
      </Grup>
    </>
  );
}

interface YaziSurgusuProps {
  etiket: string;
  boyut: number;
  onBoyut: (boyut: number) => void;
}

/** Changing the size moves the slider itself, so it is changed only when the handle is let go. */
function YaziSurgusu({ etiket, boyut, onBoyut }: YaziSurgusuProps) {
  const dil = useContext(DilBaglami);
  const [taslak, setTaslak] = useState<number | null>(null);
  const gorunen = taslak ?? boyut;
  const yazi = new Intl.NumberFormat(dil, { style: "percent" }).format(gorunen / 100);
  const birak = () => {
    setTaslak(null);
    if (gorunen !== boyut) {
      onBoyut(gorunen);
    }
  };
  const doluluk = `${((gorunen - EN_AZ_YAZI) / (EN_COK_YAZI - EN_AZ_YAZI)) * 100}%`;
  return (
    <input
      type="range"
      className="ay-surgu"
      style={{ "--doluluk": doluluk } as CSSProperties}
      aria-label={etiket}
      aria-valuetext={yazi}
      title={yazi}
      min={EN_AZ_YAZI}
      max={EN_COK_YAZI}
      step={YAZI_ADIMI}
      value={gorunen}
      onChange={(olay) => setTaslak(olay.currentTarget.valueAsNumber)}
      onPointerUp={birak}
      onKeyUp={birak}
      onBlur={birak}
    />
  );
}
