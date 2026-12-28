import { type ReactNode, useContext, useEffect, useId, useState } from "react";
import { useModelListeleri } from "../ajanSecimi/modelListeleri";
import { AcilirSecim } from "../ayarlar/AcilirSecim";
import { GevsetildiIsareti } from "../ayarlar/GevsetildiIsareti";
import { Anahtar, Grup, Satir, Secim } from "../ayarlar/parcalar";
import { DilBaglami } from "../dil/dil";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { klasorAdi } from "../ortak/projeKlasoru";
import { Simge } from "../ortak/Simge";
import type { Istemci } from "../protokol/istemci";
import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { AgentKind } from "../protokol/uretilen/AgentKind";
import type { OutsideHours } from "../protokol/uretilen/OutsideHours";
import type { Recipe } from "../protokol/uretilen/Recipe";
import type { RecipeUse } from "../protokol/uretilen/RecipeUse";
import type { RoutineDraft } from "../protokol/uretilen/RoutineDraft";
import type { RoutineRule } from "../protokol/uretilen/RoutineRule";
import type { RoutineSchedule } from "../protokol/uretilen/RoutineSchedule";
import type { RuleDecision } from "../protokol/uretilen/RuleDecision";
import type { Weekday } from "../protokol/uretilen/Weekday";
import type { WhenMissed } from "../protokol/uretilen/WhenMissed";
import { useTarifMetinleri } from "../tarif/metinler";
import { useRutinMetinleri } from "./metinler";
import {
  anMetni,
  GOREV_SEVIYELERI,
  GUNLER,
  gunAdi,
  saatOku,
  saatYaz,
  tutarAlani,
} from "./rutinDurumu";
import { SinirAlani, sinirOku } from "./SinirAlani";

/** The core is asked for the next times once the typing has paused. */
const YAZMA_ARASI_MS = 250;
const VARSAYILAN = "";
const DOLAR = 1_000_000;
/** Runs that are closer than this are told of: they eat the quota. */
const SIK_MS = 15 * 60_000;
/** What no field that cannot be read may be taken for; the core refuses it. */
const OKUNAMAYAN = 24 * 60;

type Siklik = RoutineSchedule["kind"];
type KuralTuru = RoutineRule["kind"];
const SIKLIKLAR: readonly Siklik[] = ["daily", "weekly", "every", "cron"];
const KURAL_TURLERI: readonly KuralTuru[] = [
  "command",
  "any_command",
  "read_files",
  "change_files",
  "use_web",
];
const KARARLAR: readonly RuleDecision[] = ["allow", "ask", "deny"];
const KARAR_SINIFI: Record<RuleDecision, string> = {
  allow: "x4b-ok",
  ask: "x4b-warn",
  deny: "x4b-err",
};

export const BOS_TASLAK: RoutineDraft = {
  name: "",
  project: "",
  agent: "claude",
  model: null,
  definition_id: null,
  task: "",
  recipe: null,
  schedule: { kind: "weekly", days: ["friday"], at: 9 * 60 },
  hours: null,
  outside_hours: "skip",
  when_missed: "ask",
  rules: [],
  refuses_unnamed: false,
  beyond_rules: false,
  in_project: false,
  spending_limit_micro_usd: DOLAR,
};

/** What becomes of a request no rule names, in a routine or a batch. */
export function UymayanSatiri({
  reddedilir,
  onDegis,
}: {
  reddedilir: boolean;
  onDegis: (reddedilir: boolean) => void;
}) {
  const f = useRutinMetinleri().form;
  return (
    <Satir ad={f.uymayan} aciklama={f.uymayanAciklama}>
      <Secim
        etiket={f.uymayan}
        secenekler={(["bekle", "reddet"] as const).map((deger) => ({
          deger,
          ad: f.uymayanSecenekleri[deger],
        }))}
        secili={reddedilir ? "reddet" : "bekle"}
        onSec={(secilen) => onDegis(secilen === "reddet")}
      />
    </Satir>
  );
}

interface RutinFormuProps {
  cekirdek: Pick<Istemci, "istek">;
  /** What is changed; an empty one for a new routine. */
  ilk: RoutineDraft;
  /** The folders of the projects Phoenix knows. */
  projeler: readonly string[];
  /** Lets the user pick another folder. */
  onKlasorSec: () => Promise<string | null>;
  tanimlar: readonly AgentDefinition[];
  tarifler: readonly Recipe[];
  /** Whose spending is known: only these can be held to a limit. */
  ajanlar: readonly AgentKind[];
  /** Those there are to choose from without one. */
  sinirsizAjanlar: readonly AgentKind[];
  /** Every run begins in a container. */
  kapsayicida?: boolean;
  /** `null` when the core cannot read the schedule. */
  sonrakiler: (zaman: RoutineSchedule) => Promise<number[] | null>;
  /** Resolves to why it was not kept, or `null` once it was. */
  onKaydet: (taslak: RoutineDraft) => Promise<string | null>;
  onVazgec: () => void;
}

/** Its values are those of the recipe unless the user writes others. */
const tarifle = (name: string): RoutineDraft["recipe"] => ({ name, values: {} });

/** A new routine, or a change to one (v5a.py `yeni_rutin`). */
export function RutinFormu({
  cekirdek,
  ilk,
  projeler,
  onKlasorSec,
  tanimlar,
  tarifler,
  ajanlar,
  sinirsizAjanlar,
  kapsayicida = false,
  sonrakiler,
  onKaydet,
  onVazgec,
}: RutinFormuProps) {
  const m = useRutinMetinleri();
  const f = m.form;
  const t = useTarifMetinleri().gorev;
  const dil = useContext(DilBaglami);
  const [taslak, setTaslak] = useState(ilk);
  const [eklenen, setEklenen] = useState<string | null>(null);
  const [saat, setSaat] = useState(saatYaz("at" in ilk.schedule ? ilk.schedule.at : 9 * 60));
  const [aralik, setAralik] = useState(
    ilk.schedule.kind === "every" ? String(ilk.schedule.minutes) : "360",
  );
  const [cron, setCron] = useState(
    ilk.schedule.kind === "cron" ? ilk.schedule.expression : "0 18 * * 5",
  );
  const [gunler, setGunler] = useState<readonly Weekday[]>(
    ilk.schedule.kind === "weekly" ? ilk.schedule.days : ["friday"],
  );
  const [siklik, setSiklik] = useState<Siklik>(ilk.schedule.kind);
  const [saatli, setSaatli] = useState(ilk.hours !== null);
  const [baslangic, setBaslangic] = useState(saatYaz(ilk.hours?.from ?? 9 * 60));
  const [bitis, setBitis] = useState(saatYaz(ilk.hours?.to ?? 19 * 60));
  const [sinirli, setSinirli] = useState(ilk.spending_limit_micro_usd !== null);
  const [sinir, setSinir] = useState(tutarAlani(ilk.spending_limit_micro_usd ?? DOLAR, dil));
  const [zamanlar, setZamanlar] = useState<number[] | null>([]);
  const [sorun, setSorun] = useState<string | null>(null);
  const [kaydediliyor, setKaydediliyor] = useState(false);
  const degistir = (yeni: Partial<RoutineDraft>) => setTaslak((onceki) => ({ ...onceki, ...yeni }));

  const zamanlama = (): RoutineSchedule => {
    const at = saatOku(saat) ?? OKUNAMAYAN;
    switch (siklik) {
      case "daily":
        return { kind: "daily", at };
      case "weekly":
        return { kind: "weekly", days: GUNLER.filter((gun) => gunler.includes(gun)), at };
      case "every":
        return { kind: "every", minutes: /^\d{1,6}$/.test(aralik.trim()) ? Number(aralik) : 0 };
      case "cron":
        return { kind: "cron", expression: cron };
    }
  };
  const zamanAnahtari = JSON.stringify(zamanlama());

  useEffect(() => {
    let eskidi = false;
    const sor = async () => {
      const gelen = await sonrakiler(JSON.parse(zamanAnahtari) as RoutineSchedule);
      if (!eskidi) {
        setZamanlar(gelen);
      }
    };
    const zaman = setTimeout(() => void sor(), YAZMA_ARASI_MS);
    return () => {
      eskidi = true;
      clearTimeout(zaman);
    };
  }, [sonrakiler, zamanAnahtari]);

  const { listeler, bak } = useModelListeleri(cekirdek);
  const { agent: ajan } = taslak;
  useEffect(() => bak(ajan), [ajan, bak]);
  const liste = listeler.get(ajan);
  const modeller = (liste?.durum === "hazir" ? liste.modeller : []).map(({ id, name }) => ({
    deger: id,
    ad: name,
  }));
  if (taslak.model && !modeller.some(({ deger }) => deger === taslak.model)) {
    modeller.unshift({ deger: taslak.model, ad: taslak.model });
  }

  const klasorler = [
    ...new Set([taslak.project, eklenen, ...projeler].filter((yol): yol is string => !!yol)),
  ];
  const baskaKlasor = async () => {
    const yol = await onKlasorSec();
    if (yol) {
      setEklenen(yol);
      degistir({ project: yol });
    }
  };

  const kaydet = async () => {
    setKaydediliyor(true);
    setSorun(null);
    const neden = await onKaydet({
      ...taslak,
      schedule: zamanlama(),
      hours: saatli
        ? { from: saatOku(baslangic) ?? OKUNAMAYAN, to: saatOku(bitis) ?? OKUNAMAYAN }
        : null,
      spending_limit_micro_usd: sinirOku(sinirli, sinir),
    });
    // Once it is kept the form is gone.
    if (neden !== null) {
      setSorun(neden);
      setKaydediliyor(false);
    }
  };

  const secilebilir = sinirli ? ajanlar : sinirsizAjanlar;
  const sinirla = (acik: boolean) => {
    setSinirli(acik);
    // One that cannot be held to a limit is no choice any more.
    const [ilki] = ajanlar;
    if (acik && ilki && !ajanlar.includes(ajan)) {
      degistir({ agent: ilki, model: null });
    }
  };
  const cokSik = zamanlar?.some((an, sira) => sira > 0 && an - (zamanlar[sira - 1] ?? 0) < SIK_MS);

  const ajanSecenekleri = secilebilir.flatMap((tur) => {
    const { ad } = AJAN_ADLARI[tur];
    return [
      { deger: `${tur}/`, ad: f.rolsuz(ad) },
      ...tanimlar.map(({ id, name }) => ({ deger: `${tur}/${id}`, ad: `${name} · ${ad}` })),
    ];
  });

  return (
    <div className="rtn-form">
      <Grup baslik={m.sutunlar.gorev} ek={<span className="rtn-ek">{f.kapaliKaydedilir}</span>}>
        <Satir ad={f.ad}>
          <input
            className="inp rtn-genis"
            aria-label={f.ad}
            value={taslak.name}
            onChange={(olay) => degistir({ name: olay.target.value })}
          />
        </Satir>
        <Satir ad={f.proje} aciklama={taslak.project}>
          {klasorler.length > 0 && (
            <AcilirSecim
              etiket={f.proje}
              secenekler={[
                ...(taslak.project ? [] : [{ deger: VARSAYILAN, ad: f.projeSec }]),
                ...klasorler.map((yol) => ({ deger: yol, ad: klasorAdi(yol) })),
              ]}
              secili={taslak.project}
              onSec={(project) => degistir({ project })}
            />
          )}
          <IkincilDugme simge="folder" onClick={() => void baskaKlasor()}>
            {f.baskaKlasor}
          </IkincilDugme>
        </Satir>
        <Satir ad={t.neYapsin} aciklama={t.neYapsinAciklama}>
          <Secim
            etiket={t.neYapsin}
            secenekler={[
              { deger: "metin", ad: t.metin },
              { deger: "tarif", ad: t.tarif },
            ]}
            secili={taslak.recipe ? "tarif" : "metin"}
            onSec={(secilen) =>
              degistir({ recipe: secilen === "tarif" ? tarifle(tarifler[0]?.name ?? "") : null })
            }
          />
        </Satir>
        {taslak.recipe ? (
          <TarifAlanlari
            secili={taslak.recipe}
            tarifler={tarifler}
            onDegis={(recipe) => degistir({ recipe })}
          />
        ) : (
          <>
            <Satir ad={f.ajan} aciklama={f.ajanAciklama}>
              <AcilirSecim
                etiket={f.ajan}
                secenekler={ajanSecenekleri}
                secili={`${ajan}/${taslak.definition_id ?? ""}`}
                onSec={(secilen) => {
                  const [tur, tanim] = secilen.split("/");
                  const agent = secilebilir.find((aday) => aday === tur) ?? ajan;
                  const verilen = tanimlar.find(({ id }) => id === tanim)?.runs_on;
                  degistir({
                    agent,
                    definition_id: tanim || null,
                    model:
                      verilen?.agent === agent
                        ? verilen.model
                        : agent === ajan
                          ? taslak.model
                          : null,
                  });
                }}
              />
            </Satir>
            <Satir ad={f.model}>
              <AcilirSecim
                etiket={f.model}
                secenekler={[{ deger: VARSAYILAN, ad: f.varsayilanModel }, ...modeller]}
                secili={taslak.model ?? VARSAYILAN}
                onSec={(secilen) => degistir({ model: secilen || null })}
              />
            </Satir>
            <Blok baslik={f.gorev}>
              <textarea
                className="inp rtn-gorev"
                aria-label={f.gorev}
                placeholder={f.gorevIpucu}
                value={taslak.task}
                onChange={(olay) => degistir({ task: olay.target.value })}
              />
            </Blok>
          </>
        )}
      </Grup>

      <Grup baslik={f.zaman}>
        <Satir ad={f.siklik}>
          <Secim
            etiket={f.siklik}
            secenekler={SIKLIKLAR.map((deger) => ({ deger, ad: f.sikliklar[deger] }))}
            secili={siklik}
            onSec={setSiklik}
          />
        </Satir>
        {siklik === "weekly" && (
          <Satir ad={f.gunler}>
            <fieldset className="rtn-gunler" aria-label={f.gunler}>
              {GUNLER.map((gun) => (
                <button
                  key={gun}
                  type="button"
                  className="mchip"
                  aria-pressed={gunler.includes(gun)}
                  onClick={() =>
                    setGunler(
                      gunler.includes(gun)
                        ? gunler.filter((secili) => secili !== gun)
                        : [...gunler, gun],
                    )
                  }
                >
                  {gunAdi(gun, dil)}
                </button>
              ))}
            </fieldset>
          </Satir>
        )}
        {(siklik === "daily" || siklik === "weekly") && (
          <Satir ad={f.saat} aciklama={f.saatAciklama}>
            <KisaAlan etiket={f.saat} deger={saat} onDegis={setSaat} />
          </Satir>
        )}
        {siklik === "every" && (
          <Satir ad={f.aralik} aciklama={f.aralikAciklama}>
            <KisaAlan etiket={f.aralik} deger={aralik} onDegis={setAralik} />
          </Satir>
        )}
        {siklik === "cron" && (
          <Satir ad={f.cron} aciklama={f.cronAciklama}>
            <KisaAlan etiket={f.cron} deger={cron} onDegis={setCron} genis />
          </Satir>
        )}
        <Blok baslik={f.sonrakiler}>
          <span className="rtn-sonraki" aria-live="polite">
            {zamanlar === null ? (
              <span className="rtn-gecersiz">{m.redler.bad_schedule}</span>
            ) : (
              zamanlar.map((an) => <span key={an}>{anMetni(an, dil)}</span>)
            )}
          </span>
          {cokSik && (
            <div className="rtn-uyari">
              <Simge ad="alert" boyut={15} />
              <span>{f.cokSik}</span>
            </div>
          )}
        </Blok>
      </Grup>

      <Grup baslik={f.calismaSaatleri}>
        <Satir ad={f.yalnizSaatlerde} aciklama={f.yalnizAciklama}>
          {saatli && (
            <>
              <KisaAlan etiket={f.baslangic} deger={baslangic} onDegis={setBaslangic} />
              <span className="faint">–</span>
              <KisaAlan etiket={f.bitis} deger={bitis} onDegis={setBitis} />
            </>
          )}
          <Anahtar acik={saatli} etiket={f.yalnizSaatlerde} onDegistir={setSaatli} />
        </Satir>
        {saatli && (
          <Satir ad={f.disinda} aciklama={f.disindaAciklama}>
            <Secim<OutsideHours>
              etiket={f.disinda}
              secenekler={(["wait", "skip"] as const).map((deger) => ({
                deger,
                ad: f.disindaSecenekleri[deger],
              }))}
              secili={taslak.outside_hours}
              onSec={(outside_hours) => degistir({ outside_hours })}
            />
          </Satir>
        )}
      </Grup>

      <Grup baslik={f.kacirilan}>
        <Satir ad={f.kacarsa} aciklama={f.kacarsaAciklama}>
          <Secim<WhenMissed>
            etiket={f.kacarsa}
            secenekler={(["ask", "skip"] as const).map((deger) => ({
              deger,
              ad: f.kacarsaSecenekleri[deger],
            }))}
            secili={taslak.when_missed}
            onSec={(when_missed) => degistir({ when_missed })}
          />
        </Satir>
      </Grup>

      <Grup baslik={f.kurallar} ek={<span className="rtn-ek">{f.kurallarAciklama}</span>}>
        <Kurallar kurallar={taslak.rules} onDegis={(rules) => degistir({ rules })} />
        <UymayanSatiri
          reddedilir={taslak.refuses_unnamed}
          onDegis={(refuses_unnamed) => degistir({ refuses_unnamed })}
        />
        <Satir
          ad={f.sikiKip}
          aciklama={f.sikiKipAciklama}
          isaret={taslak.beyond_rules && <GevsetildiIsareti />}
        >
          <Anahtar
            etiket={f.sikiKip}
            acik={!taslak.beyond_rules}
            onDegistir={(siki) => degistir({ beyond_rules: !siki })}
          />
        </Satir>
      </Grup>

      <Grup baslik={f.harcama}>
        <SinirAlani
          sinirli={sinirli}
          onSinirli={sinirla}
          deger={sinir}
          onDeger={setSinir}
          ad={f.sinir}
          seviyeAdi={f.isSiniri}
          aciklama={f.sinirAciklama}
          seviyeler={GOREV_SEVIYELERI}
        />
        {sinirli && <Satir ad={f.bilinmezse} aciklama={f.bilinmezseAciklama} />}
      </Grup>

      <Grup baslik={f.yalitim}>
        <Satir
          ad={f.kendiDali}
          aciklama={f.kendiDaliAciklama}
          isaret={taslak.in_project && <GevsetildiIsareti />}
        >
          <Anahtar
            etiket={f.kendiDali}
            acik={!taslak.in_project}
            onDegistir={(ayri) => degistir({ in_project: !ayri })}
          />
        </Satir>
        {!kapsayicida && (
          <div className="rtn-uyari">
            <Simge ad="alert" boyut={15} />
            <span>{m.yalitimsizAciklama}</span>
          </div>
        )}
      </Grup>

      {sorun && (
        <p className="dos-engel" role="alert">
          {sorun}
        </p>
      )}
      <div className="rtn-alt">
        <span className="help">{f.altNot}</span>
        <span className="sp" />
        <IkincilDugme onClick={onVazgec}>{m.vazgec}</IkincilDugme>
        <IkincilDugme cesit="birincil" devreDisi={kaydediliyor} onClick={() => void kaydet()}>
          {f.kaydet}
        </IkincilDugme>
      </div>
    </div>
  );
}

function Blok({ baslik, children }: { baslik: string; children: ReactNode }) {
  return (
    <div className="rtn-blok">
      <span className="flbl" aria-hidden="true">
        {baslik}
      </span>
      {children}
    </div>
  );
}

interface TarifAlanlariProps {
  secili: RecipeUse;
  tarifler: readonly Recipe[];
  onDegis: (secili: RecipeUse) => void;
}

/** Which recipe, and the values that are to be others than its own. */
function TarifAlanlari({ secili, tarifler, onDegis }: TarifAlanlariProps) {
  const m = useTarifMetinleri();
  const tarif = tarifler.find(({ name }) => name === secili.name);
  const adlar = tarifler.map(({ name }) => name);
  return (
    <>
      <Satir ad={m.gorev.tarif} aciklama={tarifler.length > 0 ? "" : m.tarif.yok}>
        {adlar.length > 0 && (
          <AcilirSecim
            etiket={m.gorev.tarif}
            secenekler={[
              ...(tarif ? [] : [{ deger: secili.name, ad: secili.name || m.gorev.tarifSec }]),
              ...adlar.map((ad) => ({ deger: ad, ad })),
            ]}
            secili={secili.name}
            onSec={(name) => onDegis({ name, values: {} })}
            mono
          />
        )}
      </Satir>
      {tarif?.parameters.map(({ name, usual }) => (
        <Satir key={name} ad={`{${name}}`}>
          <input
            className="inp mono rtn-genis"
            aria-label={name}
            placeholder={usual}
            value={secili.values[name] ?? ""}
            onChange={(olay) => {
              const { [name]: _eski, ...oteki } = secili.values;
              const yeni = olay.target.value;
              onDegis({
                name: secili.name,
                values: yeni === "" ? oteki : { ...oteki, [name]: yeni },
              });
            }}
          />
        </Satir>
      ))}
    </>
  );
}

interface KisaAlanProps {
  etiket: string;
  deger: string;
  onDegis: (deger: string) => void;
  genis?: boolean;
}

function KisaAlan({ etiket, deger, onDegis, genis = false }: KisaAlanProps) {
  return (
    <input
      className={genis ? "inp mono rtn-genis" : "inp mono rtn-kisa"}
      aria-label={etiket}
      value={deger}
      spellCheck={false}
      onChange={(olay) => onDegis(olay.target.value)}
    />
  );
}

interface KurallarProps {
  kurallar: readonly RoutineRule[];
  onDegis: (kurallar: RoutineRule[]) => void;
}

export function Kurallar({ kurallar, onDegis }: KurallarProps) {
  const m = useRutinMetinleri();
  const f = m.form;
  const kimlik = useId();
  const [ekleniyor, setEkleniyor] = useState(false);
  const [tur, setTur] = useState<KuralTuru>("command");
  const [kalip, setKalip] = useState("");
  const [karar, setKarar] = useState<RuleDecision>("allow");
  const yazi = (kural: RoutineRule) =>
    kural.kind === "command" ? kural.pattern : f.turAdlari[kural.kind];
  const anahtar = (kural: RoutineRule) => JSON.stringify(kural);
  const ekle = () => {
    const kural: RoutineRule =
      tur === "command" ? { kind: tur, pattern: kalip.trim(), decision: karar } : { kind: tur };
    if (!kurallar.some((eski) => anahtar(eski) === anahtar(kural))) {
      onDegis([...kurallar, kural]);
    }
    setKalip("");
    setEkleniyor(false);
  };
  return (
    <div className="rtn-blok">
      {kurallar.length === 0 ? (
        <span className="help">{f.kuralYok}</span>
      ) : (
        <ul className="rtn-kurallar">
          {kurallar.map((kural) => {
            const izin = kural.kind === "command" ? kural.decision : "allow";
            return (
              <li key={anahtar(kural)}>
                <span className={kural.kind === "command" ? "mono rtn-kesik" : "rtn-kesik"}>
                  {yazi(kural)}
                </span>
                <span className={`pill ${KARAR_SINIFI[izin]}`}>{f.kararlar[izin]}</span>
                <button
                  type="button"
                  className="btn2 danger"
                  aria-label={f.kuraliKaldir(yazi(kural))}
                  onClick={() => onDegis(kurallar.filter((biri) => biri !== kural))}
                >
                  {f.kaldir}
                </button>
              </li>
            );
          })}
        </ul>
      )}
      {ekleniyor ? (
        <fieldset className="rtn-yenikural" aria-labelledby={kimlik}>
          <legend id={kimlik} className="rtn-gizli">
            {f.kuralEkle}
          </legend>
          <Secim
            etiket={f.kuralTuru}
            secenekler={KURAL_TURLERI.map((deger) => ({ deger, ad: f.turler[deger] }))}
            secili={tur}
            onSec={setTur}
          />
          {tur === "command" && (
            <>
              <input
                className="inp mono rtn-kalip"
                aria-label={f.komut}
                placeholder={f.komutIpucu}
                value={kalip}
                spellCheck={false}
                onChange={(olay) => setKalip(olay.target.value)}
              />
              <Secim
                etiket={f.karar}
                secenekler={KARARLAR.map((deger) => ({ deger, ad: f.kararlar[deger] }))}
                secili={karar}
                onSec={setKarar}
              />
            </>
          )}
          <span className="sp" />
          <IkincilDugme onClick={() => setEkleniyor(false)}>{m.vazgec}</IkincilDugme>
          <IkincilDugme
            cesit="birincil"
            devreDisi={tur === "command" && kalip.trim() === ""}
            onClick={ekle}
          >
            {f.ekle}
          </IkincilDugme>
        </fieldset>
      ) : (
        <button type="button" className="lnk rtn-ekle" onClick={() => setEkleniyor(true)}>
          <Simge ad="plus" boyut={13} kalinlik={2} />
          {f.kuralEkle}
        </button>
      )}
    </div>
  );
}
