import { useContext, useState } from "react";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { Grup, Satir } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { IkincilDugme } from "../ortak/Dugme";
import { SeviyeSecimi, useOdemeli } from "../ortak/isSiniri";
import type { BatchDraft } from "../protokol/uretilen/BatchDraft";
import type { Recipe } from "../protokol/uretilen/Recipe";
import type { RoutineRule } from "../protokol/uretilen/RoutineRule";
import { useRutinMetinleri } from "../rutin/metinler";
import { Kurallar } from "../rutin/RutinFormu";
import { tutarAlani, tutarOku, YIGIN_SEVIYELERI } from "../rutin/rutinDurumu";
import { ProjeSecimi } from "../tetik/ProjeSecimi";
import { useTarifMetinleri } from "./metinler";

const BES_DOLAR = 5_000_000;

interface YiginFormuProps {
  /** Those that can run. */
  tarifler: readonly Recipe[];
  projeler: readonly string[];
  proje: string;
  onKlasorSec: () => Promise<string | null>;
  /** Resolves to why it did not start. */
  onBaslat: (taslak: BatchDraft) => Promise<string | null>;
  onVazgec: () => void;
}

/** One recipe for each line the user writes. */
export function YiginFormu({
  tarifler,
  projeler,
  proje,
  onKlasorSec,
  onBaslat,
  onVazgec,
}: YiginFormuProps) {
  const m = useTarifMetinleri();
  const f = m.form;
  const odemeli = useOdemeli();
  const g = useRutinMetinleri().form;
  const dil = useContext(DilBaglami);
  const uygun = tarifler.filter(({ parameters }) => parameters.length > 0);
  const [ad, setAd] = useState("");
  const [klasor, setKlasor] = useState(proje);
  const [tarifAdi, setTarifAdi] = useState(uygun[0]?.name ?? "");
  const [parametre, setParametre] = useState<string | null>(null);
  const [degerler, setDegerler] = useState("");
  const [kurallar, setKurallar] = useState<readonly RoutineRule[]>([]);
  const [sinir, setSinir] = useState(tutarAlani(BES_DOLAR, dil));
  const [sorun, setSorun] = useState<string | null>(null);
  const [bekliyor, setBekliyor] = useState(false);
  const adlar = uygun.find(({ name }) => name === tarifAdi)?.parameters.map(({ name }) => name);
  const secili = adlar?.find((biri) => biri === parametre) ?? adlar?.[0] ?? "";
  const baslat = async () => {
    setBekliyor(true);
    setSorun(null);
    const neden = await onBaslat({
      name: ad,
      project: klasor,
      recipe: tarifAdi,
      parameter: secili,
      values: degerler.split("\n"),
      rules: [...kurallar],
      spending_limit_micro_usd: tutarOku(sinir) ?? 0,
    });
    if (neden !== null) {
      setSorun(neden);
      setBekliyor(false);
    }
  };
  return (
    <div className="rtn-form">
      <Grup baslik={f.baslik}>
        <Satir ad={g.ad}>
          <input
            className="inp rtn-genis"
            aria-label={g.ad}
            value={ad}
            onChange={(olay) => setAd(olay.target.value)}
          />
        </Satir>
        <Satir ad={g.proje} aciklama={klasor}>
          <ProjeSecimi
            etiket={g.proje}
            secili={klasor}
            projeler={projeler}
            onSec={setKlasor}
            onKlasorSec={onKlasorSec}
          />
        </Satir>
        <Satir ad={f.tarif} aciklama={uygun.length > 0 ? f.tarifAciklama : f.tarifYok}>
          {uygun.length > 0 && (
            <AcilirSecim
              etiket={f.tarif}
              secenekler={uygun.map(({ name }) => ({ deger: name, ad: name }))}
              secili={tarifAdi}
              onSec={setTarifAdi}
              mono
            />
          )}
        </Satir>
        {adlar && (
          <Satir ad={f.parametre} aciklama={f.parametreAciklama}>
            <AcilirSecim
              etiket={f.parametre}
              secenekler={adlar.map((biri) => ({ deger: biri, ad: biri }))}
              secili={secili}
              onSec={setParametre}
              mono
            />
          </Satir>
        )}
        <div className="rtn-blok">
          <span className="flbl" aria-hidden="true">
            {f.degerler}
          </span>
          <textarea
            className="inp mono rtn-gorev"
            aria-label={f.degerler}
            spellCheck={false}
            value={degerler}
            onChange={(olay) => setDegerler(olay.target.value)}
          />
          <span className="help">{f.degerlerAciklama}</span>
        </div>
      </Grup>
      <Grup baslik={g.kurallar} ek={<span className="rtn-ek">{g.kurallarAciklama}</span>}>
        <Kurallar kurallar={kurallar} onDegis={setKurallar} />
        <Satir ad={g.uymayan} aciklama={g.uymayanAciklama}>
          <span className="pill">{g.herZamanBekler}</span>
        </Satir>
      </Grup>
      <Grup baslik={g.harcama}>
        <Satir ad={odemeli ? f.sinir : m.yigin.isSiniri} aciklama={f.sinirAciklama}>
          {odemeli ? (
            <input
              className="inp mono rtn-kisa"
              aria-label={f.sinir}
              value={sinir}
              onChange={(olay) => setSinir(olay.target.value)}
            />
          ) : (
            <SeviyeSecimi
              etiket={m.yigin.isSiniri}
              seviyeler={YIGIN_SEVIYELERI}
              secili={tutarOku(sinir)}
              onSec={(mikro) => setSinir(tutarAlani(mikro, dil))}
            />
          )}
        </Satir>
      </Grup>
      {sorun && (
        <p className="dos-engel" role="alert">
          {sorun}
        </p>
      )}
      <div className="rtn-alt">
        <span className="help">{f.altNot}</span>
        <span className="sp" />
        <IkincilDugme onClick={onVazgec}>{m.pencere.vazgec}</IkincilDugme>
        <IkincilDugme
          cesit="birincil"
          devreDisi={bekliyor || uygun.length === 0}
          onClick={() => void baslat()}
        >
          {f.baslat}
        </IkincilDugme>
      </div>
    </div>
  );
}
