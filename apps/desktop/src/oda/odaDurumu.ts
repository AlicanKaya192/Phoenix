import { type Baglam, olcumden, turdan } from "../baglam/dokum";
import { type Oran, oranVarsa } from "../ilerleme/oran";
import { AJAN_ADLARI, type AjanTuru } from "../ortak/ajanlar";
import type { SimgeAdi } from "../ortak/Simge";
import type { Event } from "../protokol/uretilen/Event";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";
import { aracHedefi, aracSimgesi, goreliYol, komutMu } from "../sohbet/arac";

/** `izin` waits for the user, `sirada` for a free place, `sessiz` may be stuck. */
export type AjanHali = "calisiyor" | "izin" | "sirada" | "askida" | "sessiz" | "bosta";

/** A file an agent's tool named. */
export interface DokunulanDosya {
  yol: string;
  eylem: Eylem;
  anMs: number;
}

export interface OdaAjani {
  kimlik: string;
  /** The folder its session works in. */
  klasor: string;
  ajan: AjanTuru;
  /** The name of the user's agent definition; `null` for a plain agent. */
  ad: string | null;
  /** The line under the name; tells two sessions of one agent apart. */
  alt: string;
  model: string | null;
  durum: AjanHali;
  /** What it works on: a tool's target, the message it answers, or its session. */
  simdi: string;
  /** What it used last, or a shield while it waits for the user. */
  arac: SimgeAdi | null;
  /** The files its tools named last, the latest first. */
  dosyalar: DokunulanDosya[];
  /** How far it is by its own list; `null` where it keeps none or does nothing now. */
  oran: Oran | null;
  /** How long it has been quiet, while it is. */
  sessizDakika: number | null;
  /** `null` until a turn reports its token use. */
  baglam: Baglam | null;
  /** When the running turn started. */
  turBasladiMs: number | null;
}

export interface OdaMesaji {
  kimlik: string;
  kimden: AjanTuru;
  kime: AjanTuru;
  metin: string;
  anMs: number;
}

export type Eylem =
  "okudu" | "duzenledi" | "yazdi" | "calistirdi" | "aradi" | "kullandi" | "izinIstedi" | "devretti";

export interface Etkinlik {
  kimlik: string;
  anMs: number;
  ajan: AjanTuru;
  ad: string | null;
  simge: SimgeAdi;
  eylem: Eylem;
  hedef: string;
}

export type OturumOlaylari = ReadonlyMap<string, readonly Event[]>;

const DAKIKA_SN = 60;
/** The card about calls that were cut off has no request of its own; the core's ids are hex. */
const KOPMA = "kopma";
// As many as the design's cards hold.
const MESAJ_SAYISI = 4;
const ETKINLIK_SAYISI = 8;
const DOSYA_SAYISI = 5;

const ARAC_EYLEMI: Record<string, Eylem> = {
  Read: "okudu",
  Edit: "duzenledi",
  MultiEdit: "duzenledi",
  NotebookEdit: "duzenledi",
  fileChange: "duzenledi",
  Write: "yazdi",
  Grep: "aradi",
  Glob: "aradi",
  WebSearch: "aradi",
};

export function aracEylemi(arac: string): Eylem {
  return komutMu(arac) ? "calistirdi" : (ARAC_EYLEMI[arac] ?? "kullandi");
}

function ilkSatir(metin: string): string {
  return metin.trim().split("\n", 1)[0] ?? "";
}

/** The files a call names; a folder it searches or a command's words are not counted. */
export function aracDosyalari(girdi: JsonValue): string[] {
  if (typeof girdi !== "object" || girdi === null || Array.isArray(girdi)) {
    return [];
  }
  const degisenler = Array.isArray(girdi.changes) ? girdi.changes : [];
  const yollar = degisenler.map((degisen) =>
    typeof degisen === "object" && degisen !== null && !Array.isArray(degisen)
      ? degisen.path
      : null,
  );
  return [girdi.file_path, girdi.notebook_path, ...yollar].filter(
    (yol): yol is string => typeof yol === "string" && yol !== "",
  );
}

/** A path inside the session's folder is read more easily without that folder. */
function kisaYol(yol: string, klasor: string): string {
  const duz = yol.replaceAll("\\", "/");
  const kok = `${klasor.replaceAll("\\", "/").replace(/\/+$/, "")}/`;
  return duz.toLowerCase().startsWith(kok.toLowerCase()) ? duz.slice(kok.length) : duz;
}

/** What one session's events add up to, whether or not it still runs. */
interface OturumHali {
  bitti: boolean;
  ajan: AjanTuru | null;
  ad: string | null;
  model: string | null;
  turBasladiMs: number | null;
  sirada: boolean;
  askida: boolean;
  sessizSn: number | null;
  /** What each open card is about. */
  acikKartlar: Map<string, string>;
  is: string | null;
  arac: SimgeAdi | null;
  dosyalar: DokunulanDosya[];
  oran: Oran | null;
  baglam: Baglam | null;
}

function oturumHali(olaylar: readonly Event[]): OturumHali {
  const hal: OturumHali = {
    bitti: false,
    ajan: null,
    ad: null,
    model: null,
    turBasladiMs: null,
    sirada: false,
    askida: false,
    sessizSn: null,
    acikKartlar: new Map(),
    is: null,
    arac: null,
    dosyalar: [],
    oran: null,
    baglam: null,
  };
  // What each handoff asked for, until it reaches the agent.
  const devirler = new Map<string, string>();
  for (const olay of olaylar) {
    hal.sessizSn = olay.type === "agent_quiet" ? olay.quiet_secs : null;
    switch (olay.type) {
      case "session_started":
        hal.bitti = false;
        hal.ajan = olay.agent;
        hal.model = olay.model ?? hal.model;
        break;
      case "agent_changed":
        hal.ajan = olay.agent;
        hal.model = null;
        break;
      case "definition_chosen":
        hal.ad = olay.name;
        break;
      case "model_chosen":
        hal.model = olay.model;
        break;
      case "turn_waiting":
        hal.sirada = true;
        // The text of handed over work is framed for the agent; its note says what it is.
        hal.is = olay.handoff_id ? (devirler.get(olay.handoff_id) ?? null) : ilkSatir(olay.text);
        break;
      case "turn_continued":
        hal.sirada = false;
        hal.turBasladiMs = olay.at_ms;
        break;
      case "agent_lost":
        hal.turBasladiMs = null;
        hal.oran = null;
        hal.askida = false;
        hal.acikKartlar.clear();
        // The user says what becomes of the calls that were cut off.
        if (olay.interrupted.length > 0) {
          hal.acikKartlar.set(KOPMA, hal.is ?? "");
        }
        break;
      case "interrupted_settled":
        hal.acikKartlar.delete(KOPMA);
        break;
      case "user_message":
        hal.sirada = false;
        hal.turBasladiMs = olay.at_ms;
        hal.is = ilkSatir(olay.text);
        break;
      case "handoff_received":
        devirler.set(olay.handoff_id, ilkSatir(olay.note));
        break;
      case "conversation_received":
      case "card_received":
        devirler.set(olay.handoff_id, ilkSatir(olay.title));
        break;
      case "room_received":
        devirler.set(olay.handoff_id, ilkSatir(olay.text));
        break;
      case "handoff_delivered":
        // A turn on handed over work starts without a user message.
        hal.sirada = false;
        hal.turBasladiMs = olay.at_ms;
        hal.is = devirler.get(olay.handoff_id) ?? null;
        break;
      case "tool_started":
        hal.is = aracHedefi(olay.tool, olay.input);
        hal.arac = aracSimgesi(olay.tool);
        for (const yol of aracDosyalari(olay.input)) {
          const dosya = { yol, eylem: aracEylemi(olay.tool), anMs: olay.at_ms };
          hal.dosyalar = [dosya, ...hal.dosyalar.filter((eski) => eski.yol !== yol)];
        }
        break;
      case "progress_updated":
        hal.oran = oranVarsa(olay.done, olay.total);
        break;
      case "permission_requested":
        // A request a rule settles carries no fingerprint; nobody is asked.
        if (olay.fingerprint !== "") {
          hal.acikKartlar.set(olay.request_id, aracHedefi(olay.tool, olay.input));
        }
        break;
      case "secret_requested":
        hal.acikKartlar.set(olay.request_id, olay.command);
        break;
      case "question_asked":
        hal.acikKartlar.set(olay.request_id, olay.questions[0]?.question ?? "");
        break;
      case "plan_proposed":
        hal.acikKartlar.set(olay.request_id, olay.lines[0]?.text ?? "");
        break;
      case "permission_resolved":
      case "secret_resolved":
      case "question_answered":
      case "plan_resolved":
        hal.acikKartlar.delete(olay.request_id);
        break;
      case "agent_suspended":
        hal.askida = true;
        break;
      case "agent_resumed":
        hal.askida = false;
        break;
      case "turn_finished":
        hal.turBasladiMs = null;
        hal.oran = null;
        hal.baglam = turdan(olay.context, hal.baglam);
        break;
      case "context_measured":
        hal.baglam = olcumden(olay.context, hal.baglam);
        break;
      case "session_ended":
        hal.bitti = true;
        hal.turBasladiMs = null;
        hal.oran = null;
        hal.sirada = false;
        hal.askida = false;
        hal.acikKartlar.clear();
        break;
    }
  }
  return hal;
}

function ajanHali(hal: OturumHali): AjanHali {
  if (hal.askida) {
    return "askida";
  }
  if (hal.acikKartlar.size > 0) {
    return "izin";
  }
  if (hal.turBasladiMs !== null) {
    return hal.sessizSn === null ? "calisiyor" : "sessiz";
  }
  return hal.sirada ? "sirada" : "bosta";
}

/** The agents running now, one per session, in the order of the session list. */
export function ajanSatirlari(
  oturumlar: readonly SessionSummary[],
  olaylar: OturumOlaylari,
): OdaAjani[] {
  return oturumlar.flatMap((oturum) => {
    const hal = oturumHali(olaylar.get(oturum.session_id) ?? []);
    // The list may be older than the events: the end is seen there first.
    if (!oturum.running || hal.bitti) {
      return [];
    }
    const ajan = hal.ajan ?? oturum.agent ?? "claude";
    const durum = ajanHali(hal);
    const kart = [...hal.acikKartlar.values()].at(-1);
    return [
      {
        kimlik: oturum.session_id,
        klasor: oturum.cwd,
        ajan,
        ad: hal.ad,
        alt: hal.ad === null ? oturum.title : AJAN_ADLARI[ajan].ad,
        model: hal.model,
        durum,
        simdi: durum === "bosta" ? oturum.title : (kart ?? hal.is ?? oturum.title),
        arac: durum === "izin" ? "shield" : hal.arac,
        dosyalar: hal.dosyalar
          .slice(0, DOSYA_SAYISI)
          .map((dosya) => ({ ...dosya, yol: kisaYol(dosya.yol, oturum.cwd) })),
        oran: hal.oran,
        sessizDakika:
          durum === "sessiz" && hal.sessizSn !== null ? Math.floor(hal.sessizSn / DAKIKA_SN) : null,
        baglam: hal.baglam,
        turBasladiMs: hal.turBasladiMs,
      },
    ];
  });
}

/** The latest handoffs, oldest first. The receiver's record has the note. */
export function ajanlarArasi(
  oturumlar: readonly SessionSummary[],
  olaylar: OturumOlaylari,
): OdaMesaji[] {
  const mesajlar = [...olaylar].flatMap(([kimlik, kayit]) => {
    const ajan = oturumHali(kayit).ajan ?? ozetAjani(oturumlar, kimlik);
    return kayit.flatMap((olay) =>
      olay.type === "handoff_received"
        ? [
            {
              kimlik: olay.handoff_id,
              kimden: olay.from_agent,
              kime: ajan,
              metin: olay.note,
              anMs: olay.at_ms,
            },
          ]
        : [],
    );
  });
  return mesajlar.sort((a, b) => a.anMs - b.anMs).slice(-MESAJ_SAYISI);
}

/** What the agents did last, newest first. */
export function etkinlikler(
  oturumlar: readonly SessionSummary[],
  olaylar: OturumOlaylari,
): Etkinlik[] {
  const hepsi = [...olaylar].flatMap(([kimlik, kayit]) => {
    const { ajan, ad, klasor } = oturumKimi(kimlik, oturumlar, kayit);
    const kim = { ajan: ajan ?? "claude", ad };
    return oturumEtkinlikleri(kayit).map((etkinlik) => ({
      ...etkinlik,
      ...kim,
      hedef: goreliYol(etkinlik.hedef, klasor),
    }));
  });
  return hepsi
    .sort((a, b) => b.anMs - a.anMs || b.seq - a.seq)
    .slice(0, ETKINLIK_SAYISI)
    .map(({ seq, ...etkinlik }) => etkinlik);
}

type IsimsizEtkinlik = Omit<Etkinlik, "ajan" | "ad"> & { seq: number };

function oturumEtkinlikleri(kayit: readonly Event[]): IsimsizEtkinlik[] {
  const acikAraclar = new Map<string, Extract<Event, { type: "tool_started" }>>();
  const liste: IsimsizEtkinlik[] = [];
  const ekle = (olay: Event, simge: SimgeAdi, eylem: Eylem, hedef: string) =>
    liste.push({
      kimlik: `${olay.session_id}:${olay.seq}`,
      seq: olay.seq,
      anMs: olay.at_ms,
      simge,
      eylem,
      hedef,
    });
  for (const olay of kayit) {
    if (olay.type === "tool_started") {
      acikAraclar.set(olay.tool_use_id, olay);
    } else if (olay.type === "tool_finished") {
      const arac = acikAraclar.get(olay.tool_use_id);
      if (arac && !olay.is_error) {
        const hedef = aracHedefi(arac.tool, arac.input);
        ekle(olay, aracSimgesi(arac.tool), aracEylemi(arac.tool), hedef);
      }
    } else if (olay.type === "permission_requested" && olay.fingerprint !== "") {
      ekle(olay, "shield", "izinIstedi", aracHedefi(olay.tool, olay.input));
    } else if (olay.type === "handoff_sent") {
      ekle(olay, "arrow", "devretti", `→ ${AJAN_ADLARI[olay.to_agent].ad}`);
    }
  }
  return liste;
}

/** Whose session it is and where it works; `null` for what neither list nor record says. */
export function oturumKimi(
  kimlik: string,
  oturumlar: readonly SessionSummary[],
  kayit: readonly Event[],
): { ajan: AjanTuru | null; ad: string | null; klasor: string | null } {
  const ozet = oturumlar.find((oturum) => oturum.session_id === kimlik);
  const kim = { ajan: ozet?.agent ?? null, ad: null as string | null, klasor: ozet?.cwd ?? null };
  for (const olay of kayit) {
    if (olay.type === "session_started") {
      kim.ajan = olay.agent;
      kim.klasor = olay.cwd;
    } else if (olay.type === "agent_changed") {
      kim.ajan = olay.agent;
    } else if (olay.type === "definition_chosen") {
      kim.ad = olay.name;
    }
  }
  return kim;
}

function ozetAjani(oturumlar: readonly SessionSummary[], kimlik: string): AjanTuru {
  return oturumlar.find((oturum) => oturum.session_id === kimlik)?.agent ?? "claude";
}
