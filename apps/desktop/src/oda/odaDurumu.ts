import type { Baglam } from "../durum/sohbet";
import { AJAN_ADLARI, type AjanTuru, type AvatarTuru } from "../ortak/ajanlar";
import type { SimgeAdi } from "../ortak/Simge";
import type { Event } from "../protokol/uretilen/Event";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { aracHedefi, aracSimgesi, komutMu } from "../sohbet/arac";

/** `izin` waits for the user, `sirada` for a free place, `sessiz` may be stuck. */
export type AjanHali = "calisiyor" | "izin" | "sirada" | "askida" | "sessiz" | "bosta";

export interface OdaAjani {
  kimlik: string;
  ajan: AvatarTuru;
  /** The name of the user's agent definition; `null` for a plain agent. */
  ad: string | null;
  /** The line under the name; tells two sessions of one agent apart. */
  alt: string;
  model: string | null;
  durum: AjanHali;
  /** What it works on: a tool's target, the message it answers, or its session. */
  simdi: string;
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
// As many as the design's cards hold.
const MESAJ_SAYISI = 4;
const ETKINLIK_SAYISI = 8;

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

function aracEylemi(arac: string): Eylem {
  return komutMu(arac) ? "calistirdi" : (ARAC_EYLEMI[arac] ?? "kullandi");
}

function ilkSatir(metin: string): string {
  return metin.trim().split("\n", 1)[0] ?? "";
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
  /** The target of each open approval or secret card. */
  acikKartlar: Map<string, string>;
  is: string | null;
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
      case "user_message":
        hal.sirada = false;
        hal.turBasladiMs = olay.at_ms;
        hal.is = ilkSatir(olay.text);
        break;
      case "handoff_received":
        devirler.set(olay.handoff_id, ilkSatir(olay.note));
        break;
      case "handoff_delivered":
        // A turn on handed over work starts without a user message.
        hal.sirada = false;
        hal.turBasladiMs = olay.at_ms;
        hal.is = devirler.get(olay.handoff_id) ?? null;
        break;
      case "tool_started":
        hal.is = aracHedefi(olay.tool, olay.input);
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
      case "permission_resolved":
      case "secret_resolved":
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
        hal.baglam = olay.context && {
          yuzde: Math.round((olay.context.used_tokens / olay.context.window_tokens) * 100),
          kullanilan: olay.context.used_tokens,
          pencere: olay.context.window_tokens,
        };
        break;
      case "session_ended":
        hal.bitti = true;
        hal.turBasladiMs = null;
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
        ajan,
        ad: hal.ad,
        alt: hal.ad === null ? oturum.title : AJAN_ADLARI[ajan].ad,
        model: hal.model,
        durum,
        simdi: durum === "bosta" ? oturum.title : (kart ?? hal.is ?? oturum.title),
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
    const { ajan, ad } = oturumHali(kayit);
    const kim = { ajan: ajan ?? ozetAjani(oturumlar, kimlik), ad };
    return oturumEtkinlikleri(kayit).map((etkinlik) => ({ ...etkinlik, ...kim }));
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

function ozetAjani(oturumlar: readonly SessionSummary[], kimlik: string): AjanTuru {
  return oturumlar.find((oturum) => oturum.session_id === kimlik)?.agent ?? "claude";
}
