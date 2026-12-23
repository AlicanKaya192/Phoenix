import type { AgentDefinition } from "../protokol/uretilen/AgentDefinition";
import type { AgentRole } from "../protokol/uretilen/AgentRole";
import type { AgentStanding } from "../protokol/uretilen/AgentStanding";
import type { Guideline } from "../protokol/uretilen/Guideline";

/** In characters; more does not fit the lists that show it. */
export const EN_UZUN_AD = 40;

/** What the core holds about the user's agents. */
export interface Ekip {
  tanimlar: readonly AgentDefinition[];
  roller: readonly AgentRole[];
  /** One for each agent: what is left of its permissions, and what it starts with. */
  durumlar: readonly AgentStanding[];
  kurallar: readonly Guideline[];
}

/**
 * What the pages ask for. A change is a function of what is there when its
 * turn comes, so one made while another is being saved loses nothing.
 */
export interface EkipEylemleri {
  tanimEkle: (tanim: AgentDefinition) => void;
  tanimDegistir: (id: string, degisim: (eski: AgentDefinition) => AgentDefinition) => void;
  /** Takes the agent's own rules with it. */
  tanimSil: (id: string) => void;
  rolEkle: (rol: AgentRole) => void;
  rolDegistir: (id: string, degisim: (eski: AgentRole) => AgentRole) => void;
  /** Takes the role from its agents first. */
  rolSil: (id: string) => void;
  /** Adds the rule, or puts it in the place of the one with its id. */
  kuralKaydet: (kural: Guideline) => void;
  kuralSil: (id: string) => void;
}

export function ajaninKurallari(ekip: Ekip, id: string): Guideline[] {
  return ekip.kurallar.filter(({ scope }) => scope.kind === "agent" && scope.definition_id === id);
}

/** `ad`, with a number after it when something is called that already. */
export function bosAd(ad: string, alinmis: readonly { name: string }[]): string {
  const adlar = new Set(alinmis.map(({ name }) => name));
  let aday = ad;
  for (let sira = 2; adlar.has(aday); sira += 1) {
    aday = `${ad} ${sira}`;
  }
  return aday;
}

/** The letter an avatar stands for a name with, in the language of the page. */
export function basHarf(ad: string): string {
  const dil = document.documentElement.lang || undefined;
  return ([...ad.trim()][0] ?? "?").toLocaleUpperCase(dil);
}

export function yeniKimlik(): string {
  return crypto.randomUUID();
}
