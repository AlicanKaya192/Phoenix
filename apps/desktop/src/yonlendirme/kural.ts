import type { ModelListesi } from "../ajanSecimi/AjanModelMenusu";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import { modelAdi } from "../ortak/modelAdi";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { LocalModels } from "../protokol/uretilen/LocalModels";
import type { ModelTier } from "../protokol/uretilen/ModelTier";
import type { PolicyReport } from "../protokol/uretilen/PolicyReport";
import type { RoutingConditions } from "../protokol/uretilen/RoutingConditions";
import type { RoutingProblem } from "../protokol/uretilen/RoutingProblem";
import type { RoutingRule } from "../protokol/uretilen/RoutingRule";
import type { RoutingTarget } from "../protokol/uretilen/RoutingTarget";
import { acikModeller } from "../yerel/modeller";
import type { YonlendirmeMetinleri } from "./metinler";

/** In the user's order of cost, the least first; the core knows the same one. */
export const KADEMELER: readonly ModelTier[] = ["light", "medium", "heavy"];

/** "02": a rule's place as the design writes it. */
export function siraNo(sira: number): string {
  return String(sira).padStart(2, "0");
}

/** A model as the chat and the rules name it: "Claude Sonnet 5.5", "Codex · gpt-6-codex". */
export function hedefAdi(
  m: YonlendirmeMetinleri,
  { agent, model }: { agent: AjanTuru; model: string | null },
): string {
  const { ad } = AJAN_ADLARI[agent];
  if (model === null) {
    return m.kendiSecer(ad);
  }
  if (agent === "local") {
    // The id begins with the server the model is on.
    return `${ad} · ${model.slice(model.indexOf("/") + 1)}`;
  }
  const okunur = modelAdi(model);
  return okunur === model ? `${ad} · ${model}` : `${ad} ${okunur}`;
}

/** What a rule looks at, as one sentence. */
export function kosulOzeti(m: YonlendirmeMetinleri, kosul: RoutingConditions): string {
  const kelimeler = (liste: readonly string[]) => liste.join(", ");
  const sinir = (
    metin: YonlendirmeMetinleri["ozet"]["uzunluk"],
    enAz: number | null,
    enCok: number | null,
  ) => {
    if (enAz !== null && enCok !== null) {
      return metin.arasi(enAz, enCok);
    }
    if (enAz !== null) {
      return metin.enAz(enAz);
    }
    return enCok === null ? null : metin.enCok(enCok);
  };
  return [
    kosul.any_words.length > 0 && m.ozet.biri(kelimeler(kosul.any_words)),
    kosul.all_words.length > 0 && m.ozet.hepsi(kelimeler(kosul.all_words)),
    sinir(m.ozet.uzunluk, kosul.min_chars, kosul.max_chars),
    sinir(m.ozet.dosya, kosul.min_files, kosul.max_files),
    kosul.plan_first && m.ozet.plan,
  ]
    .filter(Boolean)
    .join("; ");
}

/** What the window knows of the agents and their models. */
export interface Bilinenler {
  raporlar: readonly AgentReport[] | null;
  yerel: LocalModels | null;
  listeler: ReadonlyMap<AjanTuru, ModelListesi>;
  politika: PolicyReport | null;
}

/**
 * Why the core would stop a job a rule sends to `hedef`, as far as the window
 * can tell; `null` when nothing speaks against it. The core decides.
 */
export function hedefSorunu(
  { agent, model }: RoutingTarget,
  { raporlar, yerel, listeler, politika }: Bilinenler,
): RoutingProblem | null {
  if (politika && !politika.limits.providers.includes(agent)) {
    return { kind: "locked_by_policy" };
  }
  if (agent === "local") {
    const acik = acikModeller(yerel).some(({ id }) => id === model);
    return yerel === null || acik ? null : { kind: "local_model_off" };
  }
  const durum = raporlar?.find((rapor) => rapor.agent === agent)?.state;
  if (durum?.status === "not_allowed") {
    return { kind: "locked_by_policy" };
  }
  if (durum && durum.status !== "ready" && durum.status !== "version_untested") {
    return { kind: "agent_not_ready", state: durum };
  }
  const liste = listeler.get(agent);
  const listede =
    model === null || liste?.durum !== "hazir" || liste.modeller.some((aday) => aday.id === model);
  return listede ? null : { kind: "model_gone" };
}

export function sorunMetni(
  m: YonlendirmeMetinleri,
  sorun: RoutingProblem,
  hedef: RoutingTarget,
): string {
  const urun = AJAN_ADLARI[hedef.agent].urun;
  const model = hedefAdi(m, hedef);
  switch (sorun.kind) {
    case "model_gone":
      return m.sorun.model_gone(model);
    case "local_model_off":
      return m.sorun.local_model_off(model);
    default:
      return m.sorun[sorun.kind](urun);
  }
}

/** The list with one rule a place up or down; the same list where it cannot go. */
export function kuraliTasi(
  kurallar: readonly RoutingRule[],
  kimlik: string,
  yon: -1 | 1,
): readonly RoutingRule[] {
  const sira = kurallar.findIndex((kural) => kural.id === kimlik);
  const hedef = sira + yon;
  const [kural, komsu] = [kurallar[sira], kurallar[hedef]];
  if (!kural || !komsu) {
    return kurallar;
  }
  const yeni = [...kurallar];
  yeni[hedef] = kural;
  yeni[sira] = komsu;
  return yeni;
}

/** A rule while it is being written: every field holds what was typed. */
export interface KuralTaslagi {
  ad: string;
  biri: string;
  hepsi: string;
  enAzHarf: string;
  enCokHarf: string;
  enAzDosya: string;
  enCokDosya: string;
  plan: boolean;
  hedef: RoutingTarget;
}

const yazi = (sayi: number | null) => (sayi === null ? "" : String(sayi));

export function taslak(kural: RoutingRule | null, hedef: RoutingTarget): KuralTaslagi {
  const kosul = kural?.when;
  return {
    ad: kural?.name ?? "",
    biri: kosul?.any_words.join(", ") ?? "",
    hepsi: kosul?.all_words.join(", ") ?? "",
    enAzHarf: yazi(kosul?.min_chars ?? null),
    enCokHarf: yazi(kosul?.max_chars ?? null),
    enAzDosya: yazi(kosul?.min_files ?? null),
    enCokDosya: yazi(kosul?.max_files ?? null),
    plan: kosul?.plan_first ?? false,
    hedef: kural?.to ?? hedef,
  };
}

/** The words between commas, each once; the commas of other scripts too. */
function kelimeler(metin: string): string[] {
  const hepsi = metin.split(/[,;、，；\n]/).map((kelime) => kelime.trim());
  return [...new Set(hepsi.filter((kelime) => /[\p{L}\p{N}]/u.test(kelime)))];
}

/** More digits than this fit in no message and in no number of the core's. */
const EN_COK_BASAMAK = 7;

/** What a number field keeps of what is typed into it. */
export function rakamlar(metin: string): string {
  return metin.replace(/\D/g, "").slice(0, EN_COK_BASAMAK);
}

const sayi = (metin: string) => (metin === "" ? null : Number(metin));
/** "At least none" asks for nothing, so it is no condition. */
const enAz = (metin: string) => sayi(metin) || null;

export function taslagiOku(yazilan: KuralTaslagi): RoutingConditions {
  return {
    any_words: kelimeler(yazilan.biri),
    all_words: kelimeler(yazilan.hepsi),
    min_chars: enAz(yazilan.enAzHarf),
    max_chars: sayi(yazilan.enCokHarf),
    min_files: enAz(yazilan.enAzDosya),
    max_files: sayi(yazilan.enCokDosya),
    plan_first: yazilan.plan,
  };
}

export type Eksik = keyof YonlendirmeMetinleri["form"]["eksik"];

export function hedefEksigi({ agent, model }: RoutingTarget): Eksik | null {
  return agent === "local" && model === null ? "model" : null;
}

/** What is still to be filled in; the core refuses the rule without it. */
export function kuralEksigi(yazilan: KuralTaslagi): Eksik | null {
  const kosul = taslagiOku(yazilan);
  if (yazilan.ad.trim() === "") {
    return "ad";
  }
  if (kosulBos(kosul)) {
    return "kosul";
  }
  const tersMi = (alt: number | null, ust: number | null) =>
    alt !== null && ust !== null && alt > ust;
  if (tersMi(kosul.min_chars, kosul.max_chars) || tersMi(kosul.min_files, kosul.max_files)) {
    return "sira";
  }
  return hedefEksigi(yazilan.hedef);
}

function kosulBos({ any_words, all_words, plan_first, ...sinirlar }: RoutingConditions): boolean {
  return (
    any_words.length === 0 &&
    all_words.length === 0 &&
    !plan_first &&
    Object.values(sinirlar).every((sinir) => sinir === null)
  );
}
