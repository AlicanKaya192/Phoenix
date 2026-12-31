import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import { useSohbetMetinleri } from "../sohbet/metinler";
import { useSecimMetinleri } from "./metinler";
import type { SecimMetinleri } from "./metinler/tr";
import type { ModelListesi } from "./modelListeleri";
import { Secenek } from "./satirlar";

/** What the menu shows at once; the others are beside it. */
const GORUNEN = 5;

/** The models that stand in the menu itself, and those behind "more"; the chosen one is seen. */
export function modelleriBol(
  modeller: readonly AgentModel[],
  secili: AgentModel | null,
): { gorunen: readonly AgentModel[]; kalan: readonly AgentModel[] } {
  if (modeller.length <= GORUNEN + 1) {
    return { gorunen: modeller, kalan: [] };
  }
  const gorunurMu = (model: AgentModel, sira: number) => sira < GORUNEN || model.id === secili?.id;
  return {
    gorunen: modeller.filter(gorunurMu),
    kalan: modeller.filter((model, sira) => !gorunurMu(model, sira)),
  };
}

/**
 * Claude's CLI calls its own choice "Default (recommended)" and says in the description which
 * model that is; the user is to see the model.
 */
export function modelAdlari(
  model: AgentModel,
  m: SecimMetinleri,
): { ad: string; rozet: string | null } {
  if (!model.is_default) {
    return { ad: model.name, rozet: null };
  }
  const [asil, ...sonrasi] = model.description.split(" · ");
  return /^default\b/i.test(model.name)
    ? { ad: m.cabaVarsayilan, rozet: sonrasi.length > 0 && asil ? asil : null }
    : { ad: model.name, rozet: m.varsayilan };
}

interface ModelSatirlariProps {
  modeller: readonly AgentModel[];
  /** The rules pick, or another agent works, so no row is marked. */
  secimYok: boolean;
  secili: AgentModel | null;
  /** Whether digits pick them. */
  rakamli?: boolean;
  onSec: (model: AgentModel | null) => void;
}

export function ModelSatirlari({
  modeller,
  secimYok,
  secili,
  rakamli = false,
  onSec,
}: ModelSatirlariProps) {
  const m = useSecimMetinleri();
  return modeller.map((model, sira) => {
    const { ad, rozet } = modelAdlari(model, m);
    return (
      <Secenek
        key={model.id}
        secili={!secimYok && (secili ? secili.id === model.id : model.is_default)}
        title={[model.name, model.description].filter(Boolean).join(" · ")}
        rakam={rakamli ? sira + 1 : undefined}
        onBas={() => onSec(model.is_default ? null : model)}
      >
        <span className="sec-ad">{ad}</span>
        {rozet && <span className="sec-rozet">{rozet}</span>}
      </Secenek>
    );
  });
}

interface ModellerProps extends Omit<ModelSatirlariProps, "modeller"> {
  urun: string;
  /** Each is an agent of its own, so none stands for the others. */
  hepsiAyri: boolean;
  liste: ModelListesi | undefined;
  /** Those of the list that are drawn here. */
  gorunen: readonly AgentModel[];
  onYeniden: () => void;
}

/** Widths, in percent, of the lines drawn while the list is on its way. */
const ISKELET = [46, 34, 52] as const;

/** The models of one agent, as its CLI lists them. */
export function Modeller({
  urun,
  hepsiAyri,
  liste,
  gorunen,
  onYeniden,
  ...satirlar
}: ModellerProps) {
  const m = useSecimMetinleri();
  const s = useSohbetMetinleri();
  const { secimYok, secili, onSec } = satirlar;
  const yukleniyor = liste === undefined || liste.durum === "yukleniyor";
  const varsayilanListede =
    liste?.durum === "hazir" && liste.modeller.some((model) => model.is_default);
  return (
    <fieldset className="sec-liste" aria-label={urun} aria-busy={yukleniyor}>
      {!varsayilanListede && !hepsiAyri && (
        <Secenek
          secili={!secimYok && secili === null}
          title={m.kendisiSecer(urun)}
          onBas={() => onSec(null)}
        >
          <span className="sec-ad">{m.varsayilanModel}</span>
        </Secenek>
      )}
      <ModelSatirlari modeller={gorunen} {...satirlar} />
      {yukleniyor &&
        ISKELET.map((en) => (
          <div key={en} className="sec-iskelet" aria-hidden="true">
            <i style={{ width: `${en}%` }} />
          </div>
        ))}
      {liste?.durum === "alinamadi" && (
        <div className="sec-olmadi" role="alert">
          <b>
            <Simge ad="alert" boyut={15} renk="var(--err)" />
            {m.alinamadi}
          </b>
          <p>{m.alinamadiAciklama(urun)}</p>
          <IkincilDugme simge="yenile" simgeBoyutu={14} onClick={onYeniden}>
            {s.yenidenDene}
          </IkincilDugme>
        </div>
      )}
    </fieldset>
  );
}
