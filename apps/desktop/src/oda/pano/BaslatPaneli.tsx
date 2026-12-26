import { useEffect, useId, useState } from "react";
import { useModelListeleri } from "../../ajanSecimi/modelListeleri";
import { AcilirSecim } from "../../ayarlar/AcilirSecim";
import { TanimAvatari } from "../../ekip/TanimAvatari";
import { AJAN_ADLARI, type AjanTuru, aracAlirMi } from "../../ortak/ajanlar";
import { SimgeDugmesi } from "../../ortak/Dugme";
import { useIlkOdak } from "../../ortak/pencereOdagi";
import { Simge } from "../../ortak/Simge";
import type { Istemci } from "../../protokol/istemci";
import type { AgentDefinition } from "../../protokol/uretilen/AgentDefinition";
import type { AgentReport } from "../../protokol/uretilen/AgentReport";
import type { BoardCard } from "../../protokol/uretilen/BoardCard";
import type { BoardReply } from "../../protokol/uretilen/BoardReply";
import type { BoardRequest } from "../../protokol/uretilen/BoardRequest";
import type { CardStartPlan } from "../../protokol/uretilen/CardStartPlan";
import type { StartAccess } from "../../protokol/uretilen/StartAccess";
import { hataMetni } from "./hataMetni";
import { usePanoMetinleri } from "./metinler";

/** Git is asked about the branch once the typing has paused. */
const YAZMA_ARASI_MS = 250;

export interface BaslatilabilirAjanlar {
  raporlar: readonly AgentReport[];
  /** The agents the user set up; they name no program, so that is chosen beside them. */
  tanimlar: readonly AgentDefinition[];
}

interface BaslatPaneliProps {
  cekirdek: Pick<Istemci, "istek">;
  kart: BoardCard;
  /** `null` until the core has said. */
  ajanlar: BaslatilabilirAjanlar | null;
  iste: (istek: BoardRequest) => Promise<BoardReply>;
  onBasladi: () => void;
  onKapat: () => void;
}

/** The option that leaves the model to the agent. */
const VARSAYILAN = "";

function hazirMi(rapor: AgentReport): boolean {
  return rapor.state.status === "ready" || rapor.state.status === "version_untested";
}

/** Starts an agent from a card: who it is, where it works and what it may do there. */
export function BaslatPaneli({
  cekirdek,
  kart,
  ajanlar,
  iste,
  onBasladi,
  onKapat,
}: BaslatPaneliProps) {
  const m = usePanoMetinleri();
  const kimlik = useId();
  const panel = useIlkOdak<HTMLElement>();
  const [secilenAjan, setSecilenAjan] = useState<AjanTuru | null>(null);
  /** `undefined` until the user picks: then the first of their agents is meant. */
  const [secilenTanim, setSecilenTanim] = useState<string | null | undefined>(undefined);
  const [secilenModel, setSecilenModel] = useState<{ ajan: AjanTuru; model: string } | null>(null);
  /** `null` leaves the name to Phoenix. */
  const [yazilanDal, setYazilanDal] = useState<string | null>(null);
  const [plan, setPlan] = useState<CardStartPlan | null>(null);
  const [sorun, setSorun] = useState<string | null>(null);
  const [baslatiliyor, setBaslatiliyor] = useState(false);

  // A local model has no tools to work in a worktree with; a plugin's agent is picked in a chat.
  const programlar = (ajanlar?.raporlar ?? []).filter((rapor) => aracAlirMi(rapor.agent));
  const tanimlar = ajanlar?.tanimlar ?? [];
  const tanim = secilenTanim === undefined ? (tanimlar[0]?.id ?? null) : secilenTanim;
  // What the user gave their agent holds until something else is picked here.
  const verilen = tanimlar.find(({ id }) => id === tanim)?.runs_on;
  const verilenOlur = programlar.some((rapor) => rapor.agent === verilen?.agent && hazirMi(rapor));
  const ajan =
    secilenAjan ??
    (verilen && verilenOlur ? verilen.agent : programlar.find(hazirMi)?.agent) ??
    null;
  const model =
    secilenModel?.ajan === ajan
      ? secilenModel.model
      : verilen?.agent === ajan
        ? verilen.model
        : VARSAYILAN;
  const { listeler, bak } = useModelListeleri(cekirdek);
  useEffect(() => {
    if (ajan) {
      bak(ajan);
    }
  }, [ajan, bak]);
  const liste = ajan ? listeler.get(ajan) : undefined;
  const modeller = (liste?.durum === "hazir" ? liste.modeller : []).map(({ id, name }) => ({
    deger: id,
    ad: name,
  }));
  if (model !== VARSAYILAN && !modeller.some(({ deger }) => deger === model)) {
    modeller.unshift({ deger: model, ad: model });
  }

  // biome-ignore lint/correctness/useExhaustiveDependencies: another title gives another branch
  useEffect(() => {
    if (ajan === null) {
      return;
    }
    let eskidi = false;
    const sor = async () => {
      try {
        const cevap = await iste({
          kind: "prepare_start",
          id: kart.id,
          agent: ajan,
          definition_id: tanim,
          branch: yazilanDal,
        });
        if (eskidi) {
          return;
        }
        setPlan(cevap.kind === "start_plan" ? cevap.plan : null);
        setSorun(cevap.kind === "refused" ? m.redler[cevap.refusal] : null);
      } catch (hata) {
        if (!eskidi) {
          setPlan(null);
          setSorun(hataMetni(hata, m));
        }
      }
    };
    const zaman = setTimeout(() => void sor(), yazilanDal === null ? 0 : YAZMA_ARASI_MS);
    return () => {
      eskidi = true;
      clearTimeout(zaman);
    };
  }, [iste, kart.id, kart.title, ajan, tanim, yazilanDal, m]);

  const dal = yazilanDal ?? plan?.branch ?? "";
  // What was asked about an earlier name says nothing about this one.
  const guncel = plan?.branch === dal ? plan : null;
  const baslat = async () => {
    if (ajan === null || guncel === null || guncel.problem !== null || baslatiliyor) {
      return;
    }
    setBaslatiliyor(true);
    setSorun(null);
    try {
      const cevap = await iste({
        kind: "start",
        id: kart.id,
        agent: ajan,
        ...(model !== VARSAYILAN && { model }),
        definition_id: tanim,
        branch: dal,
      });
      if (cevap.kind === "started") {
        onBasladi();
        return;
      }
      setSorun(cevap.kind === "refused" ? m.redler[cevap.refusal] : m.hatalar.genel);
    } catch (hata) {
      setSorun(hataMetni(hata, m));
    }
    setBaslatiliyor(false);
  };

  return (
    <section
      ref={panel}
      tabIndex={-1}
      className="card pan-baslat"
      aria-labelledby={`${kimlik}-ad`}
      onKeyDown={(olay) => {
        if (olay.key === "Escape") {
          onKapat();
        }
      }}
    >
      <div className="ch">
        <h2 id={`${kimlik}-ad`}>{m.karttanBaslat}</h2>
        <span className="sp" />
        <SimgeDugmesi simge="x" boyut={15} etiket={m.kapat} onClick={onKapat} />
      </div>
      <div className="pan-govde">
        <div className="pan-alan">
          <span className="flbl">{m.kart}</span>
          <b className="pan-baslikyazi">{kart.title}</b>
        </div>
        <div className="pan-veri">
          <span>{m.veriNotu}</span>
          <p>{kart.details || m.metinsiz}</p>
        </div>
        {tanimlar.length > 0 && (
          <fieldset className="pan-alan" aria-label={m.ajan}>
            <span className="flbl" aria-hidden="true">
              {m.ajan}
            </span>
            <div className="pan-cipler">
              {tanimlar.map(({ id, name, character }) => (
                <button
                  key={id}
                  type="button"
                  className={id === tanim ? "pan-cip pan-ajancip on" : "pan-cip pan-ajancip"}
                  aria-pressed={id === tanim}
                  onClick={() => {
                    setSecilenTanim(id === tanim ? null : id);
                    setSecilenAjan(null);
                    setSecilenModel(null);
                  }}
                >
                  <TanimAvatari tanim={{ name, character }} boyut={20} halka="transparent" />
                  <span>
                    {id === tanim && ajan !== null ? `${name} · ${AJAN_ADLARI[ajan].ad}` : name}
                  </span>
                </button>
              ))}
            </div>
          </fieldset>
        )}
        <fieldset className="pan-alan" aria-label={tanimlar.length > 0 ? m.calistiran : m.ajan}>
          <span className="flbl" aria-hidden="true">
            {tanimlar.length > 0 ? m.calistiran : m.ajan}
          </span>
          {ajanlar === null ? (
            <span className="help">{m.ajanlarOkunuyor}</span>
          ) : ajan === null ? (
            <span className="help">{m.ajanYok}</span>
          ) : (
            <div className="pan-cipler">
              {programlar.map((rapor) => (
                <button
                  key={rapor.agent}
                  type="button"
                  className={rapor.agent === ajan ? "pan-cip on" : "pan-cip"}
                  aria-pressed={rapor.agent === ajan}
                  disabled={!hazirMi(rapor)}
                  title={hazirMi(rapor) ? undefined : m.hazirDegil}
                  onClick={() => setSecilenAjan(rapor.agent)}
                >
                  {AJAN_ADLARI[rapor.agent].ad}
                </button>
              ))}
            </div>
          )}
        </fieldset>
        {ajan !== null && (
          <div className="pan-alan">
            <span className="flbl" aria-hidden="true">
              {m.model}
            </span>
            <AcilirSecim
              etiket={m.model}
              secenekler={[{ deger: VARSAYILAN, ad: m.varsayilanModel }, ...modeller]}
              secili={model}
              onSec={(secilen) => setSecilenModel({ ajan, model: secilen })}
            />
          </div>
        )}
        <div className="pan-alan">
          <span className="flbl">{m.calismaAlani}</span>
          <div className="pan-yer">
            <div className="pan-yersatir">
              <Simge ad="branch" boyut={14} />
              <input
                className="mono"
                aria-label={m.dalAdi}
                aria-invalid={guncel !== null && guncel.problem !== null}
                value={dal}
                disabled={plan === null && yazilanDal === null}
                spellCheck={false}
                onChange={(olay) => setYazilanDal(olay.target.value)}
                onKeyDown={(olay) => {
                  if (olay.key === "Enter" && !olay.nativeEvent.isComposing) {
                    void baslat();
                  }
                }}
              />
              {plan?.base && <span className="faint pan-kesik">← {plan.base}</span>}
            </div>
            <div className="pan-yersatir">
              <Simge ad="folder" boyut={14} />
              <span className="mono pan-yol" title={guncel?.folder || undefined}>
                {guncel?.folder ? <bdi>{guncel.folder}</bdi> : "—"}
              </span>
            </div>
          </div>
          {guncel && guncel.problem !== null && (
            <span className="pan-dalsorunu" role="alert">
              {m.redler[guncel.problem]}
            </span>
          )}
          {ajan !== null && guncel === null && sorun === null && (
            <span className="help">{m.dalHazirlaniyor}</span>
          )}
        </div>
        {plan && <IzinSatirlari erisim={plan.access} />}
        {sorun && (
          <p className="dos-engel" role="alert">
            {sorun}
          </p>
        )}
      </div>
      <div className="dos-dugmeler">
        <button type="button" className="btn2" onClick={onKapat}>
          {m.iptal}
        </button>
        <button
          type="button"
          className="btn2 pri"
          disabled={guncel === null || guncel.problem !== null || baslatiliyor}
          onClick={() => void baslat()}
        >
          <Simge ad="bot" boyut={15} />
          {baslatiliyor ? m.baslatiliyor : m.ajaniBaslat}
        </button>
      </div>
    </section>
  );
}

/** What the core says this agent may do by itself, under the settings that hold now. */
function IzinSatirlari({ erisim }: { erisim: StartAccess }) {
  const { izin } = usePanoMetinleri();
  const komutlarSerbest = erisim.commands === "unasked" || erisim.commands === "agent_decides";
  const kurallarGecerli = erisim.commands === "asked" || erisim.commands === "safe_unasked";
  return (
    <div className="pan-izinler">
      <span className={komutlarSerbest ? "pan-izin gevsek" : "pan-izin"}>
        <Simge ad="shield" boyut={14} />
        <span>{izin.komutlar[erisim.commands]}</span>
      </span>
      {erisim.allow_rules && kurallarGecerli && (
        <span className="pan-izin">
          <Simge ad="liste" boyut={14} />
          <span>{izin.kurallar}</span>
        </span>
      )}
      <span className={erisim.files === "everywhere_unasked" ? "pan-izin gevsek" : "pan-izin"}>
        <Simge ad="file" boyut={14} />
        <span>{izin.dosyalar[erisim.files]}</span>
      </span>
    </div>
  );
}
