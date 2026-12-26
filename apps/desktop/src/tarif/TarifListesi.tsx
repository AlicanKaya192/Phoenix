import { useState } from "react";
import { Sayac } from "../ayarlar/HesaplarSayfasi";
import { Grup, Satir } from "../ayarlar/parcalar";
import { oklarlaGez, useAcilirMenu } from "../ortak/acilirMenu";
import { SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { Recipe } from "../protokol/uretilen/Recipe";
import type { RecipeListing } from "../protokol/uretilen/RecipeListing";
import type { Routine } from "../protokol/uretilen/Routine";
import { RutinPenceresi } from "../rutin/RutinPenceresi";
import { useTarifMetinleri } from "./metinler";
import { sorunYaz } from "./sorun";

const EN_DERIN = 10;

interface TarifListesiProps {
  liste: RecipeListing;
  rutinler: readonly Routine[];
  onOnayla: (tarif: Recipe) => void;
  onSil: (tarif: Recipe) => void;
  onDerinlik: (derinlik: number) => void;
}

/** The recipes of this computer and the limits they are held to (v5a.py `tarif_listesi`). */
export function TarifListesi({ liste, rutinler, onOnayla, onSil, onDerinlik }: TarifListesiProps) {
  const m = useTarifMetinleri();
  const t = m.tarif;
  const [silinen, setSilinen] = useState<Recipe | null>(null);
  const kullananlar = (ad: string) =>
    [
      ...rutinler.filter(({ draft }) => draft.recipe?.name === ad).map(({ draft }) => draft.name),
      ...liste.recipes
        .filter(({ steps }) => steps.some((adim) => adim.kind === "recipe" && adim.name === ad))
        .map(({ name }) => name),
      ...liste.batches
        .filter(({ draft }) => draft.recipe === ad)
        .map(({ draft }) => t.yigin(draft.name)),
    ].join(", ");
  const icerik = ({ steps, step_count, parameters }: Recipe) => {
    const alt = steps.filter(({ kind }) => kind === "recipe").length;
    return [
      t.adim(step_count || steps.length),
      ...(alt > 0 ? [t.altTarif(alt)] : []),
      ...parameters.map(({ name }) => `{${name}}`),
    ].join(" · ");
  };
  return (
    <>
      <Grup baslik={t.sayi(liste.recipes.length)}>
        {liste.recipes.length === 0 ? (
          <p className="tet-dip trf-ilk">{t.yok}</p>
        ) : (
          <>
            <div className="trf-satir tet-bas" aria-hidden="true">
              <span>{t.sutun.tarif}</span>
              <span>{t.sutun.icerik}</span>
              <span>{t.sutun.kullanan}</span>
              <span>{t.sutun.durum}</span>
            </div>
            <ul className="tet-liste">
              {liste.recipes.map((tarif) => (
                <li key={tarif.name} className="trf-satir">
                  <span className="mono tet-kesik" title={tarif.name}>
                    {tarif.name}
                  </span>
                  <span className="rtn-soluk">{icerik(tarif)}</span>
                  <span className="rtn-soluk tet-kesik">{kullananlar(tarif.name) || "—"}</span>
                  <span className="tet-durum">
                    <span className={`st ${tarif.approved ? "rtn-ok" : "rtn-wait"}`}>
                      <i />
                      {tarif.approved ? t.onayli : t.onayBekliyor}
                    </span>
                    {tarif.problem && (
                      <span className="tet-kotu">{sorunYaz(m.sorunlar, tarif.problem)}</span>
                    )}
                  </span>
                  <TarifMenusu
                    tarif={tarif}
                    onOnayla={() => onOnayla(tarif)}
                    onSil={() => setSilinen(tarif)}
                  />
                </li>
              ))}
            </ul>
          </>
        )}
        <p className="tet-dip">
          {t.dipnot}
          {liste.folder && <span className="mono trf-klasor">{liste.folder}</span>}
        </p>
      </Grup>
      <Grup baslik={t.sinirlar}>
        <Satir ad={t.derinlik} aciklama={t.derinlikAciklama}>
          <Sayac etiket={t.derinlik} deger={liste.depth} enCok={EN_DERIN} onDegistir={onDerinlik} />
        </Satir>
        <Satir ad={t.dongu} aciklama={t.donguAciklama}>
          <span className="pill">{t.herZamanReddedilir}</span>
        </Satir>
        <Satir ad={t.degerler} aciklama={t.degerlerAciklama}>
          <span className="pill">{t.herZamanAcik}</span>
        </Satir>
      </Grup>
      {silinen && (
        <RutinPenceresi
          simge="cop"
          baslik={t.silBaslik(silinen.name)}
          onKapat={() => setSilinen(null)}
          onayDugmesi={
            <button
              type="button"
              className="btn2 dos-onay"
              onClick={() => {
                setSilinen(null);
                onSil(silinen);
              }}
            >
              {t.sil}
            </button>
          }
        >
          <p className="rtn-ne">{t.silAciklama}</p>
        </RutinPenceresi>
      )}
    </>
  );
}

interface TarifMenusuProps {
  tarif: Recipe;
  onOnayla: () => void;
  onSil: () => void;
}

function TarifMenusu({ tarif, onOnayla, onSil }: TarifMenusuProps) {
  const t = useTarifMetinleri().tarif;
  const { acik, dugme, menu, degistir, kapat } = useAcilirMenu();
  const ogeler = [
    { simge: "check", ad: tarif.approved ? t.bak : t.onayla, is: onOnayla } as const,
    { simge: "cop", ad: t.sil, is: onSil } as const,
  ];
  return (
    <div className="rtn-menu">
      <SimgeDugmesi
        ref={dugme}
        simge="dots"
        boyut={15}
        etiket={t.secenekler(tarif.name)}
        onClick={degistir}
      />
      {acik && (
        <div
          ref={menu}
          className="acilir-kutu"
          role="menu"
          aria-label={t.secenekler(tarif.name)}
          onKeyDown={(olay) => oklarlaGez(olay, "[role=menuitem]")}
        >
          {ogeler.map((oge) => (
            <button
              key={oge.ad}
              type="button"
              role="menuitem"
              className="acilir-oge"
              onClick={() => {
                kapat();
                oge.is();
              }}
            >
              <Simge ad={oge.simge} boyut={15} />
              <span>{oge.ad}</span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
