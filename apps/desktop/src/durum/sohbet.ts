import type { AjanTuru } from "../ortak/ajanlar";
import type { AgentState } from "../protokol/uretilen/AgentState";
import type { Decision } from "../protokol/uretilen/Decision";
import type { DecisionSource } from "../protokol/uretilen/DecisionSource";
import type { Event } from "../protokol/uretilen/Event";
import type { Risk } from "../protokol/uretilen/Risk";
import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";

export interface Arac {
  kimlik: string;
  ad: string;
  girdi: JsonValue;
  bitti: boolean;
  hatali: boolean;
  /** A short result, such as "214 satır okundu"; only the design's sample data has one. */
  ozet: string | null;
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
  /** `null` while the request waits for an answer. */
  karar: Decision | null;
  kaynak: DecisionSource | null;
  /** Only the design's sample data: the request also went to the phone. */
  telefonaGitti: boolean;
}

/** A call a permission rule turned down without asking. */
export interface KuralRed {
  tur: "kuralRed";
  arac: string;
  girdi: JsonValue;
}

export interface AjanMetni {
  tur: "metin";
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

export type Parca = AjanMetni | AracGrubu | Izin | KuralRed | AjanDurumuParcasi | Fark;

export interface KullaniciMesaji {
  tur: "kullanici";
  kimlik: number;
  metin: string;
}

export interface AjanBlogu {
  tur: "ajan";
  kimlik: number;
  ajan: AjanTuru;
  /** Shown after the agent's name: the model, and in the design what it is doing. */
  alt: string | null;
  parcalar: Parca[];
}

/** One agent handing the work to another; only the design's sample data has one. */
export interface Devir {
  tur: "devir";
  kimlik: number;
  kimden: AjanTuru;
  kime: AjanTuru;
  saat: string;
}

export type Oge = KullaniciMesaji | AjanBlogu | Devir;

export interface Baglam {
  /** Share of the context window in use, rounded to a whole percent. */
  yuzde: number;
  kullanilan: number;
  pencere: number;
}

export interface SohbetDurumu {
  ogeler: Oge[];
  /** `null` until a turn reports its token use. */
  baglam: Baglam | null;
  turSuruyor: boolean;
  bitti: boolean;
  model: string | null;
}

interface Bekleyen {
  arac: string;
  girdi: JsonValue;
}

/** Builds what the chat shows from a session's events, oldest first. */
export function sohbetDurumu(olaylar: readonly Event[]): SohbetDurumu {
  const durum: SohbetDurumu = {
    ogeler: [],
    baglam: null,
    turSuruyor: false,
    bitti: false,
    model: null,
  };
  // Requests a rule settled carry no fingerprint and get no card; they are
  // remembered only to name the tool if the rule turns them down.
  const kuralBekleyenleri = new Map<string, Bekleyen>();

  for (const olay of olaylar) {
    switch (olay.type) {
      case "session_started":
        durum.model = olay.model;
        break;
      case "user_message":
        durum.ogeler.push({ tur: "kullanici", kimlik: olay.seq, metin: olay.text });
        durum.turSuruyor = true;
        break;
      case "assistant_text":
        ajanBlogu(durum, olay.seq).parcalar.push({ tur: "metin", metin: olay.text });
        break;
      case "tool_started":
        aracGrubu(durum, olay.seq, olay.at_ms).araclar.push({
          kimlik: olay.tool_use_id,
          ad: olay.tool,
          girdi: olay.input,
          bitti: false,
          hatali: false,
          ozet: null,
        });
        break;
      case "tool_finished":
        araciBitir(durum, olay.tool_use_id, olay.is_error, olay.at_ms);
        break;
      case "permission_requested":
        if (olay.fingerprint === "") {
          kuralBekleyenleri.set(olay.request_id, { arac: olay.tool, girdi: olay.input });
          break;
        }
        ajanBlogu(durum, olay.seq).parcalar.push({
          tur: "izin",
          istekKimligi: olay.request_id,
          parmakIzi: olay.fingerprint,
          arac: olay.tool,
          girdi: olay.input,
          risk: olay.risk,
          karar: null,
          kaynak: null,
          telefonaGitti: false,
        });
        break;
      case "permission_resolved": {
        const kuralla = kuralBekleyenleri.get(olay.request_id);
        kuralBekleyenleri.delete(olay.request_id);
        if (kuralla && olay.decision === "deny") {
          ajanBlogu(durum, olay.seq).parcalar.push({ tur: "kuralRed", ...kuralla });
        }
        izniCoz(durum, olay.request_id, olay.decision, olay.source);
        break;
      }
      case "turn_finished":
        durum.turSuruyor = false;
        durum.baglam = olay.context && {
          yuzde: Math.round((olay.context.used_tokens / olay.context.window_tokens) * 100),
          kullanilan: olay.context.used_tokens,
          pencere: olay.context.window_tokens,
        };
        break;
      case "agent_state_changed":
        if (olay.state.status !== "ready") {
          ajanBlogu(durum, olay.seq).parcalar.push({ tur: "ajanDurumu", durum: olay.state });
        }
        break;
      case "session_ended":
        durum.turSuruyor = false;
        durum.bitti = true;
        break;
      // The queue, quota and loop warnings belong to screens not built yet.
      case "message_queued":
      case "message_dequeued":
      case "quota_updated":
      case "repeated_tool_call":
        break;
    }
  }
  return durum;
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
    ajan: "claude",
    alt: durum.model,
    parcalar: [],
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
