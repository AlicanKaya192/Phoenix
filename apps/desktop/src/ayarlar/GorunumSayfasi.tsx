import type { ReactNode } from "react";
import { CamAyarlari } from "../cam/CamAyarlari";
import { THEMES, type ThemeChoice } from "../tema/tema";
import { useAyarMetinleri } from "./metinler";
import * as ornek from "./ornekVeri";
import { Acilir, Anahtar, Grup, Satir, Secim } from "./parcalar";

interface GorunumSayfasiProps {
  secili: ThemeChoice;
  onSec?: (secim: ThemeChoice) => void;
  /** Text size, density and motion are not supported yet; only the design-data mode draws them. */
  tumu: boolean;
}

/** The appearance page (v3b.py `look_page`). */
export function GorunumSayfasi({ secili, onSec, tumu }: GorunumSayfasiProps) {
  const m = useAyarMetinleri();
  const yogunluklar = [
    { deger: "ferah", ad: m.ferah },
    { deger: "dengeli", ad: m.dengeli },
    { deger: "siki", ad: m.siki },
  ] as const;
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
      {tumu && (
        <>
          <Grup baslik={m.yaziVeYogunluk}>
            <Satir ad={m.yaziBoyutu}>
              <span
                className="slider"
                role="slider"
                tabIndex={0}
                aria-label={m.yaziBoyutu}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={ornek.YAZI_BOYUTU}
              >
                <i style={{ width: `${ornek.YAZI_BOYUTU}%` }} />
                <b style={{ left: `${ornek.YAZI_BOYUTU}%` }} />
              </span>
            </Satir>
            <Satir ad={m.yogunluk}>
              <Secim etiket={m.yogunluk} secenekler={yogunluklar} secili="dengeli" />
            </Satir>
            <Satir ad={m.kodYaziTipi}>
              <Acilir deger={ornek.KOD_YAZI_TIPI} mono />
            </Satir>
          </Grup>
          <Grup baslik={m.hareket}>
            <Satir ad={m.akiciGecisler} aciklama={m.akiciGecislerAciklama}>
              <Anahtar acik etiket={m.akiciGecisler} />
            </Satir>
            <Satir ad={m.korEfekti} aciklama={m.korEfektiAciklama}>
              <Anahtar acik etiket={m.korEfekti} />
            </Satir>
            <Satir ad={m.hareketiAzalt} aciklama={m.sistemAyarinaUyar}>
              <Anahtar acik etiket={m.hareketiAzalt} />
            </Satir>
          </Grup>
        </>
      )}
    </>
  );
}
