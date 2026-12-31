import { type AyarTaslagi, gelenTaslak, taslakHali } from "../ayarTaslagi/taslakDurumu";
import { type Baglam, olcumden, turdan } from "../baglam/dokum";
import { type BeceriOnerisi, gelenOneri } from "../beceriOnerisi/oneriDurumu";
import type { GozlemciSozu } from "../gozlemci/GozlemciKarti";
import type { Kol } from "../kollar/kollar";
import {
  type AjanOnerisi,
  type BeceriKaynagi,
  gelenAjan,
  gelenKaynak,
} from "../kurulumOnerisi/kurulumDurumu";
import { aracDosyalari } from "../oda/odaDurumu";
import type { AjanTuru } from "../ortak/ajanlar";
import {
  adimiBitir,
  adimlar,
  type BitenAdim,
  dosyaninAdimi,
  type Onaysiz,
  type OncekiPlan,
  type Plan,
  type PlanHali,
  planAraciMi,
} from "../plan/planDurumu";
import type { AgentState } from "../protokol/uretilen/AgentState";
import type { AppPage } from "../protokol/uretilen/AppPage";
import type { AskedBefore } from "../protokol/uretilen/AskedBefore";
import type { AskedQuestion } from "../protokol/uretilen/AskedQuestion";
import type { Decision } from "../protokol/uretilen/Decision";
import type { DecisionSource } from "../protokol/uretilen/DecisionSource";
import type { Event } from "../protokol/uretilen/Event";
import type { LocalNotice } from "../protokol/uretilen/LocalNotice";
import type { MovedMessage } from "../protokol/uretilen/MovedMessage";
import type { PastPassage } from "../protokol/uretilen/PastPassage";
import type { Risk } from "../protokol/uretilen/Risk";
import type { RoomAuthor } from "../protokol/uretilen/RoomAuthor";
import type { RoutingOutcome } from "../protokol/uretilen/RoutingOutcome";
import type { SentPicture } from "../protokol/uretilen/SentPicture";
import type { StepState } from "../protokol/uretilen/StepState";
import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";

export interface Arac {
  kimlik: string;
  ad: string;
  girdi: JsonValue;
  bitti: boolean;
  hatali: boolean;
  /** A short result, such as "214 satır okundu"; only the design's sample data has one. */
  ozet: string | null;
  /** The agent's process ended while it ran; nobody knows how far it got. */
  yarida?: boolean;
  /** It waits for a yes, or was told no: it has done nothing. */
  izinsiz?: boolean;
}

/** Tool calls that followed each other, shown as "N araç kullandı". */
export interface AracGrubu {
  tur: "araclar";
  araclar: Arac[];
  /** From the first start to the last finish; `null` while one still runs. */
  sureMs: number | null;
}

export interface Izin {
  tur: "izin";
  istekKimligi: string;
  parmakIzi: string;
  arac: string;
  girdi: JsonValue;
  risk: Risk;
  /** What "do not ask again this session" would cover; `null` when such a call is always asked. */
  oturumKapsami: string | null;
  /** What a yes for the project and 24 hours would cover; absent when it cannot be given. */
  projeKapsami?: string | null;
  /** `null` while the request waits for an answer. */
  karar: Decision | null;
  kaynak: DecisionSource | null;
  /** Only the design's sample data: the request also went to the phone. */
  telefonaGitti: boolean;
  /** What the command would do; only the design's sample data has one. */
  aciklama?: string;
}

/**
 * The agent asked for values to run one command with. The values themselves
 * never come here: they go from the card straight to the core.
 */
export interface Sir {
  tur: "sir";
  istekKimligi: string;
  parmakIzi: string;
  komut: string;
  /** The names of the environment variables the command gets. */
  adlar: string[];
  /** `null` while the request waits for an answer. */
  verildi: boolean | null;
  kaynak: DecisionSource | null;
}

/** The agent asked the user something with choices, one question or more. */
export interface Soru {
  tur: "soru";
  istekKimligi: string;
  parmakIzi: string;
  sorular: AskedQuestion[];
  /** Whom the agent had asked before the user, when it was stuck in the room. */
  oncekiler?: readonly AskedBefore[];
  /** The answer to each question, by its text; `null` while it waits and when none was given. */
  yanitlar: Record<string, string> | null;
  /** `null` while the card waits for an answer. */
  kaynak: DecisionSource | null;
}

/** A piece of a short note; `kod` pieces are drawn as code. */
export interface OzetParcasi {
  metin: string;
  kod: boolean;
}

/** The agent called the same tool with the same input again and again. */
export interface Tekrar {
  tur: "tekrar";
  arac: string;
  /** The input of the last call of that tool, when one was seen. */
  girdi: JsonValue | null;
  sayi: number;
  /** The core thinks the repetition is long enough to suggest stopping. */
  durdurOner: boolean;
  /** How the calls ended; only the design's sample data has one. */
  ozet: OzetParcasi[] | null;
}

/** A call a permission rule turned down without asking. */
export interface KuralRed {
  tur: "kuralRed";
  arac: string;
  girdi: JsonValue;
}

/** A file call that would have left the folder of a session without a project. */
export interface KlasorDisi {
  tur: "klasorDisi";
  arac: string;
  girdi: JsonValue;
}

export interface AjanMetni {
  tur: "metin";
  /** The event it came with; the design's sample data has none. */
  seq?: number;
  metin: string;
}

export interface AjanDurumuParcasi {
  tur: "ajanDurumu";
  durum: AgentState;
}

export interface FarkSatiri {
  no: number;
  isaret: " " | "+" | "-";
  metin: string;
}

/** A file change; only the design's sample data has one. */
export interface Fark {
  tur: "fark";
  dosya: string;
  eklenen: number;
  silinen: number;
  satirlar: FarkSatiri[];
}

/** The agent summed the chat up; it may not say by how much. */
export interface Sikistirma {
  tur: "sikistirma";
  once: number | null;
  sonra: number | null;
}

/** What a local model's reply does not say itself. */
export interface YerelBildirimi {
  tur: "yerelBildirim";
  bildirim: LocalNotice;
}

/** MCP servers the agent has to do without, as its CLI reported. */
export interface AcilmayanSunucular {
  tur: "acilmayanSunucular";
  adlar: string[];
}

export interface IlerlemeAdimi {
  metin: string;
  durum: StepState;
  /** How far the step itself is, such as "3 / 8"; only the design's sample data has one. */
  sayac?: string;
}

/** The agent's own list of what it is doing in one turn. */
export interface Ilerleme {
  tur: "ilerleme";
  /** The first of them, when the list is very long. */
  adimlar: IlerlemeAdimi[];
  /** Counted over the whole list. */
  biten: number;
  toplam: number;
  guncellemeMs: number;
  /** The turn it belongs to still runs. */
  suruyor: boolean;
}

/** A small page the agent shows. */
export interface MiniUygulama {
  tur: "miniUygulama";
  baslik: string;
  sayfa: AppPage;
  yukseklik: number;
  /** An address outside the page was taken out of it. */
  baglantiCikarildi: boolean;
  anMs: number;
}

/**
 * Something the agent wants remembered. The record holds only which one it
 * is: its text can be deleted, and a record cannot.
 */
export interface HafizaOnerisi {
  tur: "hafiza";
  kimlik: string;
}

/** What the agent was given of the project's other sessions. */
export interface OncekiCevap {
  tur: "oncekiOturum";
  sorgu: string;
  parcalar: readonly PastPassage[];
}

/** Calls that were cut off with the agent's process; the user says what to do. */
export interface YaridaKalan {
  tur: "yaridaKalan";
  /** Where the loss is on record; the answer names it. */
  seq: number;
  araclar: Arac[];
  /** Whether they are to be made again; `null` until the user has said. */
  yeniden: boolean | null;
}

/** The agent could not be started again where it left off. */
export interface Surdurulemedi {
  tur: "surdurulemedi";
}

export type Parca =
  | YaridaKalan
  | Surdurulemedi
  | AjanMetni
  | HafizaOnerisi
  | OncekiCevap
  | AracGrubu
  | Izin
  | Sir
  | Soru
  | KuralRed
  | KlasorDisi
  | AjanDurumuParcasi
  | Fark
  | Tekrar
  | Sikistirma
  | YerelBildirimi
  | GozlemciSozu
  | AcilmayanSunucular
  | Ilerleme
  | MiniUygulama
  | Plan
  | Onaysiz
  | BitenAdim
  | AyarTaslagi
  | BeceriOnerisi
  | AjanOnerisi
  | BeceriKaynagi
  | KolParcasi
  | BelgeParcasi;

/** Where the agent wrote a document beside the chat, or changed it. */
export interface BelgeParcasi {
  tur: "belge";
  kimlik: string;
  baslik: string;
  degisti: boolean;
}

/** Where the agent gave a piece of its work to a thread. */
export interface KolParcasi {
  tur: "kol";
  kol: Kol;
}

/** The piece of another chat's work this one does. */
export interface KolIsi {
  tur: "kolGorevi";
  kimlik: number;
  gorev: string;
}

/** Where the answer of a thread set the agent going again. */
export interface KolCevabi {
  tur: "kolCevabi";
  kimlik: number;
  baslik: string;
}

export interface KullaniciMesaji {
  tur: "kullanici";
  kimlik: number;
  metin: string;
  /** Who wrote it from elsewhere, as the user calls them. */
  yazan?: { ad: string; telefondan: boolean };
  /** The pictures that went along; the record keeps what they were of, not them. */
  resimler?: SentPicture[];
}

export interface AjanBlogu {
  tur: "ajan";
  kimlik: number;
  ajan: AjanTuru;
  /** Shown after the agent's name: the model, and in the design what it is doing. */
  alt: string | null;
  parcalar: Parca[];
  /** A role the agent plays under its own name; only the design's sample data has one. */
  rol?: Rol;
  /** The routing rule that had a say in the message this answers. */
  kural?: SecilenKural | null;
}

/** What the core put on record of a routing rule; the rule itself may be gone by now. */
export interface SecilenKural {
  /** Its place in the list when it picked; `null` when no rule matched. */
  no: number | null;
  ad: string | null;
  sonuc: RoutingOutcome;
}

export interface Rol {
  ad: string;
  /** The letter its avatar shows. */
  harf: string;
}

/** One agent handing the work to another; only the design's sample data has one. */
export interface Devir {
  tur: "devir";
  kimlik: number;
  kimden: AjanTuru;
  kime: AjanTuru;
  saat: string;
}

/** Work this session handed to another; how it went is in the receiver's record. */
export interface GidenDevir {
  tur: "gidenDevir";
  kimlik: number;
  devirKimligi: string;
  kimden: AjanTuru;
  kime: AjanTuru;
  /** The receiving session. */
  alici: string;
  anMs: number;
}

/** Work another session handed to this one. */
export interface DevredilenIs {
  devirKimligi: string;
  kimden: AjanTuru;
  kime: AjanTuru;
  /** The session it came from. */
  gonderen: string;
  /** What the user wrote with it; may be empty. */
  not: string;
  /** The sender's last reply, which came along as data. */
  cevap: string | null;
  /** The whole conversation, when the user moved it here from another provider. */
  tasinan?: TasinanSohbet;
}

export interface TasinanSohbet {
  mesajlar: readonly MovedMessage[];
  /** Older messages that stayed behind because of their length. */
  disaridaKalan: number;
}

export interface GelenDevir extends DevredilenIs {
  tur: "gelenDevir";
  kimlik: number;
  anMs: number;
}

/** A question asked aloud while the agent was at work, and what another one answered. */
export interface YanSoru {
  tur: "yanSoru";
  kimlik: number;
  soru: string;
  ajan: AjanTuru;
  cevap: string;
}

/** Where a branch begins: what was said before it, in the session it came from. */
export interface CatalBasi {
  tur: "catal";
  kimlik: number;
  ajan: AjanTuru;
  anMs: number;
  /** The session it came from, and when the message it branched off at was written. */
  asil: string;
  mesajMs: number;
  mesajlar: readonly MovedMessage[];
  /** Older messages left out because of their length. */
  disaridaKalan: number;
  /** The agent is given the messages as data: its CLI does not know the conversation. */
  kopya: boolean;
}

/** Where the user approved a plan. */
export interface PlanOnayi {
  tur: "planOnayi";
  kimlik: number;
  /** How many steps it has. */
  adim: number;
  anMs: number;
}

/** The card of the task board the session was started from. */
export interface KartIsi {
  tur: "kart";
  kimlik: number;
  baslik: string;
  metin: string;
}

/** What somebody wrote to the agent in the project's room. */
export interface OdadanGelen {
  tur: "odadan";
  kimlik: number;
  kimden: RoomAuthor;
  metin: string;
}

/** Where the agent's process ended without being told to. */
export interface Kopma {
  tur: "kopma";
  kimlik: number;
  ajan: AjanTuru;
  anMs: number;
}

/** Where it was started again and knew its conversation. */
export interface YenidenBaglandi {
  tur: "yenidenBaglandi";
  kimlik: number;
  /** How many events of the session are on record. */
  kayit: number;
  anMs: number;
}

export type Oge =
  | KullaniciMesaji
  | AjanBlogu
  | Devir
  | GidenDevir
  | GelenDevir
  | YanSoru
  | CatalBasi
  | PlanOnayi
  | KartIsi
  | OdadanGelen
  | KolIsi
  | KolCevabi
  | Kopma
  | YenidenBaglandi;

/** A message written while a turn ran, waiting for the turn to finish. */
export interface SiradakiMesaj {
  kimlik: string;
  metin: string;
}

/**
 * Whether the agent can be made to hear a waiting message now. It cannot
 * before the turn ahead of it has reached the agent, and summing the
 * conversation up is a turn of its own.
 */
export function simdiGider(kuyruk: readonly SiradakiMesaj[], mesaj: SiradakiMesaj): boolean {
  const turBekliyor = kuyruk.some(({ kimlik }) => kimlik.startsWith(BEKLEYEN_TUR));
  return !turBekliyor && mesaj.metin !== "/compact";
}

export interface SohbetDurumu {
  ogeler: Oge[];
  /** `null` until the agent first tells. */
  baglam: Baglam | null;
  turSuruyor: boolean;
  bitti: boolean;
  /** Where the chat's note is in the vault; `null` while it has none. */
  not: string | null;
  /** Its agent runs in a container. */
  kapsayicida: boolean;
  /** The programs whose windows are open to the chat's agent. */
  acikProgramlar: readonly string[];
  /** The user said aloud that nothing more is to be asked here. */
  sormaz: boolean;
  /** Those of them it may only look at and point in. */
  gosterilenler: readonly string[];
  /** Whether Ctrl+Alt+Esc closes them, whatever program the user is in. */
  durdurmaTusu: boolean;
  model: string | null;
  /** What the user picked, in the CLI's own word; `null` where it was left to the agent. */
  secilenModel: string | null;
  /** How hard the user has the model work; `null` where that was left to the agent. */
  caba: string | null;
  /** The agent the session runs; its blocks carry its name. */
  ajan: AjanTuru;
  kuyruk: SiradakiMesaj[];
  /** Work handed to this session that has not reached its agent yet. */
  bekleyenDevirler: DevredilenIs[];
  /** Where the last finished turn ended; what comes after it is not finished. */
  bitenSeq: number;
  /** Where the session stands with the plan the user may want first. */
  plan: PlanHali;
  /** The routing rule that picked the model the session runs on. */
  kural: SecilenKural | null;
  /** The one that had a say in the message last taken. */
  turKurali: SecilenKural | null;
}

/** The start of a branch; `null` for any other session. */
export function catalBasi({ ogeler }: Pick<SohbetDurumu, "ogeler">): CatalBasi | null {
  return ogeler.find((oge) => oge.tur === "catal") ?? null;
}

/** The last finished text of a block, which a branch can start after. */
export function bitenMetin(blok: AjanBlogu, bitenSeq: number): Required<AjanMetni> | null {
  const bitenler = blok.parcalar.filter(
    (parca): parca is Required<AjanMetni> =>
      parca.tur === "metin" && parca.seq !== undefined && parca.seq < bitenSeq,
  );
  return bitenler.at(-1) ?? null;
}

/** The last text of the last finished reply; `null` before the first. */
export function sonBitenMetin({
  ogeler,
  bitenSeq,
}: Pick<SohbetDurumu, "ogeler" | "bitenSeq">): Required<AjanMetni> | null {
  const metinler = ogeler.flatMap((oge) =>
    oge.tur === "ajan" ? (bitenMetin(oge, bitenSeq) ?? []) : [],
  );
  return metinler.at(-1) ?? null;
}

interface Bekleyen {
  arac: string;
  girdi: JsonValue;
  aracKimligi: string | null;
}

/** What the running turn shows in one place and changes there. */
interface TurGosterimi {
  ilerleme: Ilerleme | null;
  /** By title. */
  uygulamalar: Map<string, MiniUygulama>;
  taslak: AyarTaslagi | null;
}

const BOS_GOSTERIM = (): TurGosterimi => ({
  ilerleme: null,
  uygulamalar: new Map(),
  taslak: null,
});

/** Phoenix's own tools whose call something else stands for: the page or draft shown, or the proposal. */
const YERI_TUTULANLAR: ReadonlySet<string> = new Set([
  "mcp__phoenix__show_app",
  "mcp__phoenix__propose_settings",
  "mcp__phoenix__propose_memory",
]);

/** Queue ids of a message waiting for a turn slot; the core's own ids are hex. */
const BEKLEYEN_TUR = "tur-bekliyor:";

/**
 * Builds what the chat shows from a session's events, oldest first. `ajan`
 * is the agent the window knows the session runs, until the session says so.
 */
export function sohbetDurumu(olaylar: readonly Event[], ajan: AjanTuru = "claude"): SohbetDurumu {
  const durum: SohbetDurumu = {
    ogeler: [],
    baglam: null,
    not: null,
    kapsayicida: false,
    acikProgramlar: [],
    sormaz: false,
    gosterilenler: [],
    durdurmaTusu: false,
    turSuruyor: false,
    bitti: false,
    model: null,
    secilenModel: null,
    caba: null,
    ajan,
    kuyruk: [],
    bekleyenDevirler: [],
    bitenSeq: 0,
    plan: "yok",
    kural: null,
    turKurali: null,
  };
  // Recorded just before the message it is about.
  let gelenKural: SecilenKural | null = null;
  /** Who wrote the message that comes next. */
  let yazan: KullaniciMesaji["yazan"] | null = null;
  // The last input of each tool, to show which command a repetition repeats.
  const sonGirdiler = new Map<string, JsonValue>();
  /** The calls by their id, for what the watcher says about one. */
  const cagrilar = new Map<string, { arac: string; girdi: JsonValue }>();
  // Requests a rule settled carry no fingerprint and get no card; they are
  // remembered only to name the tool if the rule turns them down.
  const kuralBekleyenleri = new Map<string, Bekleyen>();
  /** Which call each request for permission is about. */
  const izinArayan = new Map<string, string>();
  // Cards on their way to the agent, by the delivery that is told later.
  const yoldakiKartlar = new Map<string, Pick<KartIsi, "baslik" | "metin">>();
  const koldakiIsler = new Map<string, Omit<KolIsi, "kimlik"> | Omit<KolCevabi, "kimlik">>();
  const odadanGelenler = new Map<string, Pick<OdadanGelen, "kimden" | "metin">>();
  let turda = BOS_GOSTERIM();
  const turBaslat = () => {
    // A message in the middle of a turn starts no new one.
    if (!durum.turSuruyor) {
      turda = BOS_GOSTERIM();
    }
    durum.turSuruyor = true;
  };
  const turBitir = (seq: number) => {
    durum.turSuruyor = false;
    durum.bitenSeq = seq;
    if (turda.ilerleme) {
      turda.ilerleme.suruyor = false;
    }
  };
  const yeriTutulanlar = new Map<string, Arac>();
  // Calls the plan held back; a CLI may report the start of one after its refusal.
  const onaysizlar = new Set<string>();
  let klasor: string | null = null;
  let sonPlan: Plan | null = null;
  let sonOnay: OncekiPlan | null = null;
  let sonTaslak: AyarTaslagi | null = null;
  const oneriler = new Map<string, BeceriOnerisi>();
  const onerilenAjanlar = new Map<string, AjanOnerisi>();
  const kaynaklar = new Map<string, BeceriKaynagi>();
  // Calls that were cut off, until their card is drawn.
  let kopan: YaridaKalan | null = null;
  const kopaniSor = (seq: number) => {
    if (kopan && kopan.araclar.length > 0) {
      ajanBlogu(durum, seq).parcalar.push(kopan);
    }
    kopan = null;
  };

  for (const olay of olaylar) {
    switch (olay.type) {
      case "session_started":
        durum.model = olay.model;
        durum.ajan = olay.agent;
        klasor = olay.cwd;
        break;
      case "model_chosen":
        durum.secilenModel = olay.model;
        break;
      case "model_changed":
        // What the agent calls it comes with its next start.
        durum.model = olay.model;
        durum.secilenModel = olay.model;
        durum.caba = olay.effort;
        durum.kural = null;
        break;
      case "agent_changed":
        // Which model it is comes with the next event.
        durum.ajan = olay.agent;
        durum.model = null;
        durum.secilenModel = null;
        durum.caba = null;
        durum.kural = null;
        break;
      case "effort_chosen":
        durum.caba = olay.effort;
        break;
      case "model_routed":
        gelenKural = {
          no: olay.rule?.number ?? null,
          ad: olay.rule?.name ?? null,
          sonuc: olay.outcome,
        };
        durum.ajan = olay.standing.agent;
        if (olay.outcome === "picked" || olay.outcome === "approved") {
          durum.kural = gelenKural;
        }
        break;
      case "plan_gate_changed":
        durum.plan = !olay.on ? "yok" : olay.follows ? "izliyor" : "isteniyor";
        sonPlan = null;
        sonOnay = null;
        break;
      case "plan_proposed":
        sonPlan = {
          tur: "plan",
          istekKimligi: olay.request_id,
          parmakIzi: olay.fingerprint,
          satirlar: olay.lines,
          not: olay.note,
          onceki: sonOnay,
          onay: null,
          kaynak: null,
        };
        ajanBlogu(durum, olay.seq).parcalar.push(sonPlan);
        durum.plan = sonOnay ? "yeniden" : "bekliyor";
        break;
      case "plan_resolved": {
        const plan = planKarti(durum, olay.request_id);
        if (!plan) {
          break;
        }
        plan.onay = olay.approved;
        plan.kaynak = olay.source;
        if (olay.approved) {
          sonOnay = { satirlar: plan.satirlar, anMs: olay.at_ms };
          durum.ogeler.push({
            tur: "planOnayi",
            kimlik: olay.seq,
            adim: adimlar(plan.satirlar).length,
            anMs: olay.at_ms,
          });
        }
        // The answer to a plan that was replaced says nothing of the one that waits.
        if (plan === sonPlan) {
          durum.plan = olay.approved ? "onayli" : "isteniyor";
        }
        break;
      }
      case "plan_step_finished": {
        const plan = planKarti(durum, olay.request_id);
        const biten = plan && adimlar(plan.satirlar)[olay.step - 1];
        if (biten) {
          plan.satirlar = adimiBitir(plan.satirlar, olay.step);
          ajanBlogu(durum, olay.seq).parcalar.push({
            tur: "bitenAdim",
            adim: olay.step,
            metin: biten.text,
          });
        }
        break;
      }
      case "settings_drafted": {
        const yeni = gelenTaslak(olay, sonTaslak);
        // The open card of the same turn changes in place, like the turn's page.
        if (turda.taslak && taslakHali(turda.taslak) === "acik") {
          Object.assign(turda.taslak, yeni);
        } else {
          if (sonTaslak) {
            sonTaslak.eskidi = true;
          }
          turda.taslak = yeni;
          ajanBlogu(durum, olay.seq).parcalar.push(yeni);
        }
        sonTaslak = turda.taslak;
        break;
      }
      case "settings_draft_settled":
        // The core settles only the latest.
        if (sonTaslak?.taslakKimligi === olay.draft_id) {
          sonTaslak.sonuc = olay.outcome;
        }
        break;
      case "skill_suggested": {
        const oneri = gelenOneri(olay);
        oneriler.set(oneri.oneriKimligi, oneri);
        ajanBlogu(durum, olay.seq).parcalar.push(oneri);
        break;
      }
      case "skill_suggestion_settled": {
        const oneri = oneriler.get(olay.suggestion_id);
        if (oneri) {
          oneri.sonuc = olay.outcome;
        }
        break;
      }
      case "agent_suggested": {
        const oneri = gelenAjan(olay);
        onerilenAjanlar.set(oneri.oneriKimligi, oneri);
        ajanBlogu(durum, olay.seq).parcalar.push(oneri);
        break;
      }
      case "agent_suggestion_settled": {
        const oneri = onerilenAjanlar.get(olay.suggestion_id);
        if (oneri) {
          oneri.sonuc = olay.outcome;
        }
        break;
      }
      case "skill_source_suggested": {
        const kaynak = gelenKaynak(olay);
        kaynaklar.set(kaynak.oneriKimligi, kaynak);
        ajanBlogu(durum, olay.seq).parcalar.push(kaynak);
        break;
      }
      case "skill_source_read": {
        const kaynak = kaynaklar.get(olay.suggestion_id);
        if (kaynak) {
          kaynak.bulunan = { parmakIzi: olay.fingerprint, bulgu: olay.finds };
        }
        break;
      }
      case "skill_source_settled": {
        const kaynak = kaynaklar.get(olay.suggestion_id);
        if (kaynak) {
          kaynak.sonuc = { eklenen: olay.added, eklenmeyen: olay.refused };
        }
        break;
      }
      case "user_message":
        durum.kuyruk = durum.kuyruk.filter((mesaj) => !mesaj.kimlik.startsWith(BEKLEYEN_TUR));
        durum.ogeler.push({
          tur: "kullanici",
          kimlik: olay.seq,
          metin: olay.text,
          ...(yazan !== null && { yazan }),
        });
        yazan = null;
        durum.turKurali = gelenKural;
        gelenKural = null;
        turBaslat();
        break;
      // It stands on record right before the words.
      case "written_by_bridge":
        yazan = { ad: olay.name, telefondan: olay.by_phone ?? false };
        break;
      case "pictures_sent": {
        const mesaj = [...durum.ogeler].reverse().find((oge) => oge.tur === "kullanici");
        if (mesaj) {
          mesaj.resimler = olay.pictures;
        }
        break;
      }
      case "handoff_sent":
        durum.ogeler.push({
          tur: "gidenDevir",
          kimlik: olay.seq,
          devirKimligi: olay.handoff_id,
          kimden: durum.ajan,
          kime: olay.to_agent,
          alici: olay.to_session_id,
          anMs: olay.at_ms,
        });
        break;
      case "handoff_received":
        durum.bekleyenDevirler.push({
          devirKimligi: olay.handoff_id,
          kimden: olay.from_agent,
          kime: durum.ajan,
          gonderen: olay.from_session_id,
          not: olay.note,
          cevap: olay.shared,
        });
        break;
      case "conversation_received":
        durum.bekleyenDevirler.push({
          devirKimligi: olay.handoff_id,
          kimden: olay.from_agent,
          kime: durum.ajan,
          gonderen: olay.from_session_id,
          not: olay.title,
          cevap: null,
          tasinan: { mesajlar: olay.messages, disaridaKalan: olay.left_out },
        });
        break;
      case "card_received":
        yoldakiKartlar.set(olay.handoff_id, { baslik: olay.title, metin: olay.details });
        break;
      case "thread_of":
        koldakiIsler.set(olay.handoff_id, { tur: "kolGorevi", gorev: olay.task });
        break;
      case "thread_started":
        ajanBlogu(durum, olay.seq).parcalar.push({
          tur: "kol",
          kol: { kimlik: olay.thread_session_id, baslik: olay.title },
        });
        break;
      case "document_written": {
        // What the user changes by hand is seen in the document itself.
        if (olay.by === "user") {
          break;
        }
        const { parcalar } = ajanBlogu(durum, olay.seq);
        const satir: BelgeParcasi = {
          tur: "belge",
          kimlik: olay.document_id,
          baslik: olay.title,
          degisti: olay.version > 1,
        };
        // One row for all the changes of one piece of work.
        const eski = parcalar.findIndex(
          (parca) => parca.tur === "belge" && parca.kimlik === olay.document_id,
        );
        if (eski === -1) {
          parcalar.push(satir);
        } else {
          parcalar[eski] = { ...satir, degisti: (parcalar[eski] as BelgeParcasi).degisti };
        }
        break;
      }
      case "thread_answered":
        koldakiIsler.set(olay.handoff_id, { tur: "kolCevabi", baslik: olay.title });
        break;
      case "room_received":
        odadanGelenler.set(olay.handoff_id, { kimden: olay.from, metin: olay.text });
        break;
      case "session_forked":
        // What came before it was said of a message of the other session.
        gelenKural = null;
        durum.ajan = olay.agent;
        durum.ogeler.push({
          tur: "catal",
          kimlik: olay.seq,
          ajan: olay.agent,
          anMs: olay.at_ms,
          asil: olay.from_session_id,
          mesajMs: olay.from_at_ms,
          mesajlar: olay.messages,
          disaridaKalan: olay.left_out,
          kopya: olay.copied,
        });
        break;
      case "fork_copied": {
        const bas = catalBasi(durum);
        if (bas) {
          bas.kopya = true;
        }
        break;
      }
      case "handoff_delivered": {
        // The words that came from there are the work itself.
        yazan = null;
        const kart = yoldakiKartlar.get(olay.handoff_id);
        const odadan = odadanGelenler.get(olay.handoff_id);
        const is = devriAl(durum, olay.handoff_id);
        const kolda = koldakiIsler.get(olay.handoff_id);
        if (kolda) {
          durum.kuyruk = durum.kuyruk.filter((mesaj) => !mesaj.kimlik.startsWith(BEKLEYEN_TUR));
          durum.ogeler.push({ ...kolda, kimlik: olay.seq });
        } else if (odadan) {
          durum.kuyruk = durum.kuyruk.filter((mesaj) => !mesaj.kimlik.startsWith(BEKLEYEN_TUR));
          durum.ogeler.push({ tur: "odadan", kimlik: olay.seq, ...odadan });
        } else if (kart) {
          durum.kuyruk = durum.kuyruk.filter((mesaj) => !mesaj.kimlik.startsWith(BEKLEYEN_TUR));
          durum.ogeler.push({ tur: "kart", kimlik: olay.seq, ...kart });
        } else if (is) {
          durum.ogeler.push({ tur: "gelenDevir", kimlik: olay.seq, anMs: olay.at_ms, ...is });
        }
        // A turn on handed over work starts without a user message.
        durum.turKurali = null;
        turBaslat();
        break;
      }
      case "handoff_failed":
        devriAl(durum, olay.handoff_id);
        break;
      case "turn_waiting": {
        // Shown with the queued messages until it reaches the agent; the text
        // of handed over work is framed for the agent, so its own row stands for it,
        // and a card's title for a card. A turn that only goes on has no text at all.
        const metin = olay.handoff_id
          ? (yoldakiKartlar.get(olay.handoff_id)?.baslik ??
            odadanGelenler.get(olay.handoff_id)?.metin)
          : olay.text;
        if (metin !== undefined && metin !== "") {
          durum.kuyruk.push({ kimlik: `${BEKLEYEN_TUR}${olay.seq}`, metin });
        }
        break;
      }
      case "assistant_text":
        ajanBlogu(durum, olay.seq).parcalar.push({
          tur: "metin",
          seq: olay.seq,
          metin: olay.text,
        });
        break;
      // Without a number: the whole reply that follows is what a search finds.
      case "assistant_typing":
        if (olay.text !== "") {
          ajanBlogu(durum, olay.seq).parcalar.push({ tur: "metin", metin: olay.text });
        }
        break;
      case "watcher_warned":
        ajanBlogu(durum, olay.seq).parcalar.push({
          tur: "gozlemci",
          soz: {
            tur: "uyari",
            model: olay.model,
            metin: olay.text,
            cagri: cagrilar.get(olay.tool_use_id ?? "") ?? null,
          },
        });
        break;
      case "watcher_missed":
        ajanBlogu(durum, olay.seq).parcalar.push({
          tur: "gozlemci",
          soz: { tur: "bakamadi", neden: olay.reason },
        });
        break;
      case "local_reply_notice":
        ajanBlogu(durum, olay.seq).parcalar.push({ tur: "yerelBildirim", bildirim: olay.notice });
        break;
      case "mcp_servers_failed":
        ajanBlogu(durum, olay.seq).parcalar.push({
          tur: "acilmayanSunucular",
          adlar: olay.names,
        });
        break;
      case "tool_started":
        sonGirdiler.set(olay.tool, olay.input);
        cagrilar.set(olay.tool_use_id, { arac: olay.tool, girdi: olay.input });
        // Their own card or line says what these did.
        if (planAraciMi(olay.tool) || onaysizlar.has(olay.tool_use_id)) {
          break;
        }
        aracBaslat(durum, yeriTutulanlar, olay);
        break;
      case "tool_finished": {
        const yeriTutulan = yeriTutulanlar.get(olay.tool_use_id);
        yeriTutulanlar.delete(olay.tool_use_id);
        if (yeriTutulan && olay.is_error) {
          aracGrubu(durum, olay.seq, olay.at_ms).araclar.push(yeriTutulan);
        }
        araciBitir(durum, olay.tool_use_id, olay.is_error, olay.at_ms);
        break;
      }
      case "progress_updated": {
        const yeni: Ilerleme = {
          tur: "ilerleme",
          adimlar: olay.steps.map(({ text, state }) => ({ metin: text, durum: state })),
          biten: olay.done,
          toplam: olay.total,
          guncellemeMs: olay.at_ms,
          suruyor: durum.turSuruyor,
        };
        if (turda.ilerleme) {
          Object.assign(turda.ilerleme, yeni);
        } else {
          turda.ilerleme = yeni;
          ajanBlogu(durum, olay.seq).parcalar.push(yeni);
        }
        break;
      }
      case "app_shown": {
        const yeni: MiniUygulama = {
          tur: "miniUygulama",
          baslik: olay.title,
          sayfa: olay.page,
          yukseklik: olay.height,
          baglantiCikarildi: olay.link_removed,
          anMs: olay.at_ms,
        };
        const onceki = turda.uygulamalar.get(olay.title);
        if (onceki) {
          Object.assign(onceki, yeni);
        } else {
          turda.uygulamalar.set(olay.title, yeni);
          ajanBlogu(durum, olay.seq).parcalar.push(yeni);
        }
        break;
      }
      case "memory_proposed":
        ajanBlogu(durum, olay.seq).parcalar.push({ tur: "hafiza", kimlik: olay.memory_id });
        break;
      case "past_sessions_read":
        ajanBlogu(durum, olay.seq).parcalar.push({
          tur: "oncekiOturum",
          sorgu: olay.query,
          parcalar: olay.passages,
        });
        break;
      case "permission_requested":
        izinsizYap(durum, olay.tool_use_id, true);
        if (olay.tool_use_id !== null) {
          izinArayan.set(olay.request_id, olay.tool_use_id);
        }
        if (olay.fingerprint === "") {
          kuralBekleyenleri.set(olay.request_id, {
            arac: olay.tool,
            girdi: olay.input,
            aracKimligi: olay.tool_use_id,
          });
          break;
        }
        ajanBlogu(durum, olay.seq).parcalar.push({
          tur: "izin",
          istekKimligi: olay.request_id,
          parmakIzi: olay.fingerprint,
          arac: olay.tool,
          girdi: olay.input,
          risk: olay.risk,
          // Absent when such a call is asked every time.
          oturumKapsami: olay.session_scope ?? null,
          projeKapsami: olay.project_scope ?? null,
          karar: null,
          kaynak: null,
          telefonaGitti: false,
        });
        break;
      case "permission_resolved": {
        if (olay.decision !== "deny") {
          izinsizYap(durum, izinArayan.get(olay.request_id) ?? null, false);
        }
        const kuralla = kuralBekleyenleri.get(olay.request_id);
        kuralBekleyenleri.delete(olay.request_id);
        if (kuralla && olay.decision === "deny") {
          const { arac, girdi, aracKimligi } = kuralla;
          if (olay.source === "plan") {
            const dosyalar = aracDosyalari(girdi);
            const satirlar = sonPlan?.satirlar ?? [];
            const adim = dosyalar.map((dosya) => dosyaninAdimi(satirlar, dosya, klasor));
            if (aracKimligi !== null) {
              onaysizlar.add(aracKimligi);
            }
            onaysiziGoster(durum, olay.seq, aracKimligi, {
              tur: "onaysiz",
              arac,
              girdi,
              adim: adim.find((no) => no !== null) ?? null,
            });
          } else {
            const tur = olay.source === "folder" ? "klasorDisi" : "kuralRed";
            ajanBlogu(durum, olay.seq).parcalar.push({ tur, arac, girdi });
          }
        }
        izniCoz(durum, olay.request_id, olay.decision, olay.source);
        break;
      }
      case "secret_requested":
        ajanBlogu(durum, olay.seq).parcalar.push({
          tur: "sir",
          istekKimligi: olay.request_id,
          parmakIzi: olay.fingerprint,
          komut: olay.command,
          adlar: olay.names,
          verildi: null,
          kaynak: null,
        });
        break;
      case "secret_resolved":
        for (const parca of parcalar(durum)) {
          if (parca.tur === "sir" && parca.istekKimligi === olay.request_id) {
            parca.verildi = olay.given;
            parca.kaynak = olay.source;
          }
        }
        break;
      case "question_asked":
        ajanBlogu(durum, olay.seq).parcalar.push({
          tur: "soru",
          istekKimligi: olay.request_id,
          parmakIzi: olay.fingerprint,
          sorular: olay.questions,
          ...(olay.escalated && { oncekiler: olay.escalated }),
          yanitlar: null,
          kaynak: null,
        });
        break;
      case "question_answered":
        for (const parca of parcalar(durum)) {
          if (parca.tur === "soru" && parca.istekKimligi === olay.request_id) {
            parca.yanitlar = olay.answers as Record<string, string> | null;
            parca.kaynak = olay.source;
          }
        }
        break;
      case "turn_finished":
        turBitir(olay.seq);
        durum.baglam = turdan(olay.context, durum.baglam);
        break;
      case "note_saved":
        durum.not = olay.path;
        break;
      case "in_container":
        durum.kapsayicida = true;
        break;
      case "answered_beside":
        durum.ogeler.push({
          tur: "yanSoru",
          kimlik: olay.seq,
          soru: olay.question,
          ajan: durum.ajan,
          cevap: olay.text,
        });
        break;
      case "spoken_to":
        durum.sormaz = olay.asks_nothing ?? false;
        break;
      case "computer_apps":
        durum.acikProgramlar = olay.apps;
        durum.gosterilenler = olay.only_shown ?? [];
        durum.durdurmaTusu = olay.stop_key;
        break;
      // It stands on the screen, not in the chat; the tool's call is told of there.
      case "computer_pointed":
        break;
      case "context_measured":
        durum.baglam = olcumden(olay.context, durum.baglam);
        break;
      case "context_compacted":
        ajanBlogu(durum, olay.seq).parcalar.push({
          tur: "sikistirma",
          once: olay.before_tokens,
          sonra: olay.after_tokens,
        });
        break;
      case "agent_state_changed":
        if (olay.state.status !== "ready") {
          ajanBlogu(durum, olay.seq).parcalar.push({ tur: "ajanDurumu", durum: olay.state });
        }
        break;
      case "agent_lost":
        turBitir(olay.seq);
        bekleyenleriKapat(durum);
        durum.ogeler.push({
          tur: "kopma",
          kimlik: olay.seq,
          ajan: durum.ajan,
          anMs: olay.at_ms,
        });
        kopan = {
          tur: "yaridaKalan",
          seq: olay.seq,
          araclar: yaridaBirak(durum, olay.interrupted),
          yeniden: null,
        };
        break;
      case "agent_reconnected":
        durum.ogeler.push({
          tur: "yenidenBaglandi",
          kimlik: olay.seq,
          kayit: olay.recorded,
          anMs: olay.at_ms,
        });
        kopaniSor(olay.seq);
        break;
      case "agent_not_reconnected":
        kopan = null;
        ajanBlogu(durum, olay.seq).parcalar.push({ tur: "surdurulemedi" });
        break;
      case "interrupted_settled":
        for (const parca of parcalar(durum)) {
          if (parca.tur === "yaridaKalan" && parca.yeniden === null) {
            parca.yeniden = olay.again;
          }
        }
        break;
      case "turn_continued":
        turBaslat();
        break;
      case "session_ended":
        turBitir(olay.seq);
        durum.bitti = true;
        durum.acikProgramlar = [];
        // Phoenix itself was ended in the turn; the next message starts the agent again.
        kopaniSor(olay.seq);
        // Nobody can answer the card any more.
        if (durum.plan === "bekliyor" || durum.plan === "yeniden") {
          durum.plan = "isteniyor";
        }
        break;
      case "message_queued":
        if (!olay.handoff_id) {
          durum.kuyruk.push({ kimlik: olay.message_id, metin: olay.text });
        }
        break;
      case "message_dequeued":
        durum.kuyruk = durum.kuyruk.filter((mesaj) => mesaj.kimlik !== olay.message_id);
        break;
      case "repeated_tool_call":
        tekrarla(durum, olay.seq, {
          tur: "tekrar",
          arac: olay.tool,
          girdi: sonGirdiler.get(olay.tool) ?? null,
          sayi: olay.count,
          durdurOner: olay.stop_suggested,
          ozet: null,
        });
        break;
      // The account is the same in every session; the sidebar reads its usage.
      case "quota_updated":
      // The run that waits for it says so, from the core's list.
      case "quota_reached":
        break;
    }
  }
  return durum;
}

function izinsizYap(durum: SohbetDurumu, aracKimligi: string | null, izinsiz: boolean): void {
  for (const parca of parcalar(durum)) {
    const arac =
      parca.tur === "araclar" && parca.araclar.find(({ kimlik }) => kimlik === aracKimligi);
    if (arac) {
      arac.izinsiz = izinsiz;
    }
  }
}

/** Marks the calls that were cut off, and gives them. */
function yaridaBirak(durum: SohbetDurumu, kimlikler: readonly string[]): Arac[] {
  const yarida: Arac[] = [];
  for (const parca of parcalar(durum)) {
    for (const arac of parca.tur === "araclar" ? parca.araclar : []) {
      if (!arac.bitti && kimlikler.includes(arac.kimlik)) {
        arac.yarida = true;
        yarida.push(arac);
      }
    }
  }
  return yarida;
}

/** The agent that asked is gone: nobody hears an answer to its cards. */
function bekleyenleriKapat(durum: SohbetDurumu): void {
  for (const parca of parcalar(durum)) {
    if (parca.tur === "izin" && parca.karar === null) {
      parca.karar = "deny";
      parca.kaynak = "error";
    } else if (parca.tur === "sir" && parca.verildi === null) {
      parca.verildi = false;
      parca.kaynak = "error";
    } else if (parca.tur === "soru" && parca.kaynak === null) {
      parca.kaynak = "error";
    } else if (parca.tur === "plan" && parca.onay === null) {
      parca.onay = false;
      parca.kaynak = "error";
    }
  }
  if (durum.plan === "bekliyor" || durum.plan === "yeniden") {
    durum.plan = "isteniyor";
  }
}

/** Takes waiting work out of the line; it arrived, or never will. */
function devriAl(durum: SohbetDurumu, kimlik: string): DevredilenIs | undefined {
  const is = durum.bekleyenDevirler.find((aday) => aday.devirKimligi === kimlik);
  durum.bekleyenDevirler = durum.bekleyenDevirler.filter((aday) => aday !== is);
  return is;
}

/** A repetition that goes on updates its warning instead of adding another. */
function tekrarla(durum: SohbetDurumu, seq: number, tekrar: Tekrar): void {
  const parcalar = ajanBlogu(durum, seq).parcalar;
  const son = parcalar.at(-1);
  if (son?.tur === "tekrar" && son.arac === tekrar.arac) {
    parcalar[parcalar.length - 1] = tekrar;
    return;
  }
  parcalar.push(tekrar);
}

/** The agent block the next part goes into; opens one after a user message. */
function ajanBlogu(durum: SohbetDurumu, seq: number): AjanBlogu {
  const son = durum.ogeler.at(-1);
  if (son?.tur === "ajan") {
    return son;
  }
  const yeni: AjanBlogu = {
    tur: "ajan",
    kimlik: seq,
    ajan: durum.ajan,
    alt: durum.model,
    parcalar: [],
    kural: durum.turKurali,
  };
  durum.ogeler.push(yeni);
  return yeni;
}

// The start of each running group, to time it once its last tool finishes.
const grupBaslangici = new WeakMap<AracGrubu, number>();

function aracGrubu(durum: SohbetDurumu, seq: number, anMs: number): AracGrubu {
  const blok = ajanBlogu(durum, seq);
  const son = blok.parcalar.at(-1);
  if (son?.tur === "araclar") {
    son.sureMs = null;
    return son;
  }
  const yeni: AracGrubu = { tur: "araclar", araclar: [], sureMs: null };
  grupBaslangici.set(yeni, anMs);
  blok.parcalar.push(yeni);
  return yeni;
}

/** Adds the call to the running group; one that something else stands for waits for its end. */
function aracBaslat(
  durum: SohbetDurumu,
  yeriTutulanlar: Map<string, Arac>,
  olay: Extract<Event, { type: "tool_started" }>,
): void {
  const arac: Arac = {
    kimlik: olay.tool_use_id,
    ad: olay.tool,
    girdi: olay.input,
    bitti: false,
    hatali: false,
    ozet: null,
  };
  if (YERI_TUTULANLAR.has(olay.tool)) {
    yeriTutulanlar.set(arac.kimlik, arac);
    return;
  }
  aracGrubu(durum, olay.seq, olay.at_ms).araclar.push(arac);
}

function araciBitir(durum: SohbetDurumu, kimlik: string, hatali: boolean, anMs: number): void {
  for (const grup of parcalar(durum)) {
    if (grup.tur !== "araclar") {
      continue;
    }
    const arac = grup.araclar.find((aday) => aday.kimlik === kimlik);
    if (arac) {
      arac.bitti = true;
      arac.hatali = hatali;
      const baslangic = grupBaslangici.get(grup);
      if (baslangic !== undefined && grup.araclar.every((aday) => aday.bitti)) {
        grup.sureMs = anMs - baslangic;
      }
      return;
    }
  }
}

function planKarti(durum: SohbetDurumu, istekKimligi: string): Plan | undefined {
  for (const parca of parcalar(durum)) {
    if (parca.tur === "plan" && parca.istekKimligi === istekKimligi) {
      return parca;
    }
  }
  return undefined;
}

/** A call that never ran is no tool the agent used: its refusal takes its place. */
function onaysiziGoster(
  durum: SohbetDurumu,
  seq: number,
  aracKimligi: string | null,
  onaysiz: Onaysiz,
): void {
  const { parcalar } = ajanBlogu(durum, seq);
  const yer = parcalar.findIndex(
    (parca) =>
      parca.tur === "araclar" && parca.araclar.some(({ kimlik }) => kimlik === aracKimligi),
  );
  const grup = parcalar[yer];
  if (grup?.tur === "araclar") {
    grup.araclar = grup.araclar.filter(({ kimlik }) => kimlik !== aracKimligi);
    if (grup.araclar.length === 0) {
      parcalar[yer] = onaysiz;
      return;
    }
  }
  parcalar.push(onaysiz);
}

function izniCoz(
  durum: SohbetDurumu,
  istekKimligi: string,
  karar: Decision,
  kaynak: DecisionSource,
): void {
  for (const parca of parcalar(durum)) {
    if (parca.tur === "izin" && parca.istekKimligi === istekKimligi) {
      parca.karar = karar;
      parca.kaynak = kaynak;
    }
  }
}

function* parcalar(durum: SohbetDurumu): Generator<Parca> {
  for (const oge of durum.ogeler) {
    if (oge.tur === "ajan") {
      yield* oge.parcalar;
    }
  }
}
