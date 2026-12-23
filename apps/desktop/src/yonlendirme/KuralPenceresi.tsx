import { type ReactNode, useEffect, useId, useState } from "react";
import type { ModelListesi } from "../ajanSecimi/AjanModelMenusu";
import { type AcilirSecenek, AcilirSecim } from "../ayarlar/AcilirSecim";
import { Anahtar, Secim } from "../ayarlar/parcalar";
import { McpPencere } from "../mcp/McpPencere";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { Simge } from "../ortak/Simge";
import { SAGLAYICILAR } from "../politika/kilitler";
import type { RoutingRule } from "../protokol/uretilen/RoutingRule";
import type { RoutingTarget } from "../protokol/uretilen/RoutingTarget";
import { acikModeller } from "../yerel/modeller";
import {
  type Bilinenler,
  hedefAdi,
  hedefEksigi,
  hedefSorunu,
  KADEMELER,
  type KuralTaslagi,
  kosulOzeti,
  kuralEksigi,
  rakamlar,
  sorunMetni,
  taslagiOku,
  taslak,
} from "./kural";
import { useYonlendirmeMetinleri } from "./metinler";

interface OrtakProps {
  bilinenler: Bilinenler;
  /** Asks the agent's CLI for its models. */
  onListele: (ajan: AjanTuru) => void;
  /** Why the core did not take it. */
  sorun?: string | null;
  suruyor?: boolean;
  onKapat: () => void;
}

interface KuralPenceresiProps extends OrtakProps {
  /** The rule that is changed; without one a new one is added. */
  kural: RoutingRule | null;
  /** What a new rule starts from. */
  varsayilan: RoutingTarget;
  onKaydet: (kural: Omit<RoutingRule, "id">) => void;
}

/** Writes a rule. The design has no form for it, so it is made of the settings' own parts. */
export function KuralPenceresi({ kural, varsayilan, onKaydet, ...ortak }: KuralPenceresiProps) {
  const m = useYonlendirmeMetinleri();
  const f = m.form;
  const kimlik = useId();
  const [yazilan, setYazilan] = useState(() => taslak(kural, varsayilan));
  const yaz = (yeni: Partial<KuralTaslagi>) => setYazilan((onceki) => ({ ...onceki, ...yeni }));
  const eksik = kuralEksigi(yazilan);
  const kosul = taslagiOku(yazilan);
  const ozet = kosulOzeti(m, kosul);

  return (
    <FormPenceresi
      {...ortak}
      baslik={kural ? f.duzenle : f.yeni}
      eksik={eksik && f.eksik[eksik]}
      ozet={ozet}
      onKaydet={() => onKaydet({ name: yazilan.ad.trim(), when: kosul, to: yazilan.hedef })}
    >
      <div className="field">
        <label className="flbl" htmlFor={`${kimlik}-ad`}>
          {f.ad}
        </label>
        <input
          id={`${kimlik}-ad`}
          className="inp"
          value={yazilan.ad}
          maxLength={120}
          aria-describedby={`${kimlik}-ad-yardim`}
          onChange={(olay) => yaz({ ad: olay.target.value })}
        />
        <span className="help" id={`${kimlik}-ad-yardim`}>
          {f.adYardimi}
        </span>
      </div>
      {(
        [
          ["biri", f.biri],
          ["hepsi", f.hepsi],
        ] as const
      ).map(([alan, etiket]) => (
        <div className="field" key={alan}>
          <label className="flbl" htmlFor={`${kimlik}-${alan}`}>
            {etiket}
          </label>
          <input
            id={`${kimlik}-${alan}`}
            className="inp"
            value={yazilan[alan]}
            spellCheck={false}
            aria-describedby={`${kimlik}-kelime-yardim`}
            onChange={(olay) => yaz({ [alan]: olay.target.value })}
          />
        </div>
      ))}
      <span className="help ynl-yardim" id={`${kimlik}-kelime-yardim`}>
        {f.kelimeYardimi}
      </span>
      <div className="ynl-iki">
        <SinirAlani
          etiket={f.uzunluk}
          enAz={yazilan.enAzHarf}
          enCok={yazilan.enCokHarf}
          onEnAz={(enAzHarf) => yaz({ enAzHarf })}
          onEnCok={(enCokHarf) => yaz({ enCokHarf })}
        />
        <SinirAlani
          etiket={f.dosya}
          enAz={yazilan.enAzDosya}
          enCok={yazilan.enCokDosya}
          onEnAz={(enAzDosya) => yaz({ enAzDosya })}
          onEnCok={(enCokDosya) => yaz({ enCokDosya })}
        />
      </div>
      <div className="ynl-plan">
        <span>{f.plan}</span>
        <Anahtar acik={yazilan.plan} etiket={f.plan} onDegistir={(plan) => yaz({ plan })} />
      </div>
      <HedefAlanlari
        hedef={yazilan.hedef}
        onHedef={(hedef) => yaz({ hedef })}
        bilinenler={ortak.bilinenler}
        onListele={ortak.onListele}
      />
    </FormPenceresi>
  );
}

interface VarsayilanPenceresiProps extends OrtakProps {
  hedef: RoutingTarget;
  onKaydet: (hedef: RoutingTarget) => void;
}

/** What a new chat starts with when no rule matches. */
export function VarsayilanPenceresi({ hedef, onKaydet, ...ortak }: VarsayilanPenceresiProps) {
  const m = useYonlendirmeMetinleri();
  const [secilen, setSecilen] = useState(hedef);
  const eksik = hedefEksigi(secilen);
  return (
    <FormPenceresi
      {...ortak}
      baslik={m.form.varsayilan}
      eksik={eksik && m.form.eksik[eksik]}
      ozet={m.hicbiriAciklama}
      onKaydet={() => onKaydet(secilen)}
    >
      <HedefAlanlari
        hedef={secilen}
        onHedef={setSecilen}
        bilinenler={ortak.bilinenler}
        onListele={ortak.onListele}
      />
    </FormPenceresi>
  );
}

interface FormPenceresiProps extends OrtakProps {
  baslik: string;
  /** What is still missing; it stands where the summary would. */
  eksik: string | null;
  ozet: string;
  onKaydet: () => void;
  children: ReactNode;
}

function FormPenceresi({
  baslik,
  eksik,
  ozet,
  sorun = null,
  suruyor = false,
  onKaydet,
  onKapat,
  children,
}: FormPenceresiProps) {
  const m = useYonlendirmeMetinleri();
  const kimlik = useId();
  return (
    <McpPencere
      simge="sliders"
      baslik={baslik}
      genis
      suruyor={suruyor}
      sorun={sorun}
      onKapat={onKapat}
      dugmeler={
        <button
          type="submit"
          form={kimlik}
          className="btn2 pri"
          disabled={eksik !== null}
          aria-disabled={suruyor || undefined}
        >
          {m.form.kaydet}
        </button>
      }
    >
      <form
        id={kimlik}
        className="mcp-form ynl-form"
        autoComplete="off"
        onSubmit={(olay) => {
          olay.preventDefault();
          if (eksik === null && !suruyor) {
            onKaydet();
          }
        }}
      >
        {children}
        <p className="ynl-ozet" aria-live="polite">
          <Simge ad="info" boyut={14} />
          <span>{eksik ?? ozet}</span>
        </p>
      </form>
    </McpPencere>
  );
}

interface SinirAlaniProps {
  etiket: string;
  enAz: string;
  enCok: string;
  onEnAz: (deger: string) => void;
  onEnCok: (deger: string) => void;
}

function SinirAlani({ etiket, enAz, enCok, onEnAz, onEnCok }: SinirAlaniProps) {
  const { form } = useYonlendirmeMetinleri();
  const alan = (ad: string, deger: string, onDeger: (deger: string) => void) => (
    <label className="ynl-sinir">
      <span>{ad}</span>
      <input
        className="inp"
        inputMode="numeric"
        value={deger}
        aria-label={`${etiket}: ${ad}`}
        onChange={(olay) => onDeger(rakamlar(olay.target.value))}
      />
    </label>
  );
  return (
    <fieldset className="ynl-sinirlar">
      <legend className="flbl">{etiket}</legend>
      <div>
        {alan(form.enAz, enAz, onEnAz)}
        {alan(form.enCok, enCok, onEnCok)}
      </div>
    </fieldset>
  );
}

interface HedefAlanlariProps extends Pick<OrtakProps, "bilinenler" | "onListele"> {
  hedef: RoutingTarget;
  onHedef: (hedef: RoutingTarget) => void;
}

/** The value of the choice that leaves the model to the agent; no model id is empty. */
const KENDI_SECER = "";

function HedefAlanlari({ hedef, onHedef, bilinenler, onListele }: HedefAlanlariProps) {
  const m = useYonlendirmeMetinleri();
  const f = m.form;
  const { agent, model } = hedef;
  const liste = bilinenler.listeler.get(agent);
  const sorun = hedefSorunu(hedef, bilinenler);

  useEffect(() => {
    if (agent !== "local" && !liste) {
      onListele(agent);
    }
  }, [agent, liste, onListele]);

  const secenekler = modelSecenekleri();
  function modelSecenekleri(): AcilirSecenek<string>[] {
    const bulunan: AcilirSecenek<string>[] =
      agent === "local"
        ? acikModeller(bilinenler.yerel).map(({ id, name }) => ({ deger: id, ad: name }))
        : [
            { deger: KENDI_SECER, ad: m.kendiSecer(AJAN_ADLARI[agent].ad) },
            ...(liste?.durum === "hazir"
              ? liste.modeller
                  .filter((aday) => !aday.is_default)
                  .map(({ id, name }) => ({ deger: id, ad: name }))
              : []),
          ];
    const secili = model ?? KENDI_SECER;
    if (bulunan.some((aday) => aday.deger === secili)) {
      return bulunan;
    }
    // What the rule holds stays in sight, also where it can no longer be chosen.
    return [
      model === null
        ? { deger: KENDI_SECER, ad: f.eksik.model }
        : { deger: model, ad: hedefAdi(m, hedef), not: f.listedeYok },
      ...bulunan,
    ];
  }

  return (
    <>
      <div className="field">
        <span className="flbl">{f.kademe}</span>
        <Secim
          etiket={f.kademe}
          secenekler={KADEMELER.map((kademe) => ({ deger: kademe, ad: m.kademeler[kademe] }))}
          secili={hedef.tier}
          onSec={(tier) => onHedef({ ...hedef, tier })}
        />
        <span className="help">{f.kademeYardimi}</span>
      </div>
      <div className="field">
        <span className="flbl">{f.ajan}</span>
        <Secim
          etiket={f.ajan}
          secenekler={SAGLAYICILAR.map((ajan) => ({ deger: ajan, ad: AJAN_ADLARI[ajan].ad }))}
          secili={agent}
          onSec={(yeni) => {
            if (yeni !== agent) {
              onHedef({ ...hedef, agent: yeni, model: null });
            }
          }}
        />
      </div>
      <div className="field">
        <span className="flbl">{f.model}</span>
        <AcilirSecim
          etiket={f.model}
          secenekler={secenekler}
          secili={model ?? KENDI_SECER}
          onSec={(secilen) => onHedef({ ...hedef, model: secilen || null })}
        />
        <span className="help" role="status">
          {sorun ? sorunMetni(m, sorun, hedef) : listeNotu(m.form, agent, liste)}
        </span>
      </div>
    </>
  );
}

function listeNotu(
  f: ReturnType<typeof useYonlendirmeMetinleri>["form"],
  ajan: AjanTuru,
  liste: ModelListesi | undefined,
): string {
  if (ajan === "local" || liste?.durum === "hazir") {
    return "";
  }
  return liste?.durum === "alinamadi" ? f.modelAlinamadi : f.modelYukleniyor;
}
