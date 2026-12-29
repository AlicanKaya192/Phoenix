import { bilgisayarAdimi } from "../bilgisayar/adim";
import { yazdiklari } from "../dosyalar/yazdiklari";
import { type Oran, oranVarsa } from "../ilerleme/oran";
import type { Event } from "../protokol/uretilen/Event";
import type { JsonValue } from "../protokol/uretilen/serde_json/JsonValue";
import { aracHedefi, aracSimgesi, goreliYol, komutMu } from "../sohbet/arac";

/** What an agent does in one step, as anybody would call it. */
export type AdimTuru = "yaz" | "oku" | "ara" | "web" | "bilgisayar" | "baska" | "komut" | KomutTuru;
/** What a command is for, where the agent does not say it. */
type KomutTuru = "test" | "kur" | "surum" | "derle" | "betik" | "bak";

export interface AdaAdimi {
  kimlik: string;
  tur: AdimTuru;
  /**
   * With what, in words anybody understands: a file, a site, a program, or what the agent says a
   * command is for. `null` where there is only code to show.
   */
  ne: string | null;
  /** The code itself, its first line: seen for a moment as it is written. */
  kod: string | null;
  /** It is done. */
  biter: boolean;
}

/** How the tools Phoenix gives an agent are named; the user knows them by what they do. */
const KENDI_ARACLARI = "mcp__phoenix__";
const OKUR = /^(read|notebookread|view|cat)$|_read$|read_/i;

const TUR_SONU = ["turn_finished", "agent_lost", "session_ended"] as const;

/** What happened in the last turn; what the user added to it while it ran began no other. */
export function sonTur(olaylar: readonly Event[]): readonly Event[] {
  const turler = olaylar.map(({ type }) => type);
  const once = turler.slice(0, turler.lastIndexOf("user_message") + 1);
  const oncekininSonu = Math.max(...TUR_SONU.map((tur) => once.lastIndexOf(tur)));
  return olaylar.slice(turler.indexOf("user_message", oncekininSonu + 1) + 1);
}

/** That turn, without what was over already when the user asked for the next thing in it. */
function suankiIs(olaylar: readonly Event[]): readonly Event[] {
  const tur = sonTur(olaylar);
  const yeniSoz = tur.map(({ type }) => type).lastIndexOf("user_message");
  const liste = tur.slice(0, Math.max(yeniSoz, 0)).filter(listeMi).at(-1);
  return liste?.steps.every(({ state }) => state === "done") ? tur.slice(yeniSoz + 1) : tur;
}

type Liste = Extract<Event, { type: "progress_updated" }>;
const listeMi = (olay: Event): olay is Liste => olay.type === "progress_updated";

/** Where the agent is on the list of steps it keeps itself. */
export interface SurenAdim {
  metin: string;
  sira: number;
  toplam: number;
  /** How much of it is done. */
  oran: Oran | null;
  hepsi: readonly { metin: string; biter: boolean }[];
}

/** What the agent's own list says it is at, in the turn that runs. */
export function surenAdim(olaylar: readonly Event[]): SurenAdim | null {
  const liste = suankiIs(olaylar).filter(listeMi).at(-1);
  if (!liste) {
    return null;
  }
  const { steps, done, total } = liste;
  const suren = steps.findIndex(({ state }) => state === "running");
  // Between two steps none is marked: the next one is what it goes on with.
  const siradaki = steps.findIndex(({ state }) => state !== "done");
  const yer = suren >= 0 ? suren : siradaki >= 0 ? siradaki : steps.length - 1;
  const adim = steps[yer];
  return adim
    ? {
        metin: adim.text,
        sira: yer + 1,
        toplam: total,
        oran: oranVarsa(done, total),
        hepsi: steps.map(({ text, state }) => ({ metin: text, biter: state === "done" })),
      }
    : null;
}

const KOMUTLAR: readonly (readonly [RegExp, KomutTuru])[] = [
  [/\b(pytest|vitest|jest|unittest|(npm|pnpm|yarn|cargo|go|dotnet|make)( run)? test)\b/, "test"],
  [/\b((pip|pip3|npm|pnpm|yarn|cargo|winget|apt|brew) (install|add|i|ci)|uv sync)\b/, "kur"],
  [/(^|[\s;&|"'])(git|gh)\s/, "surum"],
  [/\b(tsc|webpack|cmake|msbuild|(cargo|go|dotnet|docker|vite|npm run) build)\b/, "derle"],
  [/(^|[\s;&|"'])(python3?|py|node|deno|bun|ruby|Rscript|java)(\.exe)?\s/, "betik"],
  [/(^|[\s;&|"'])(ls|dir|cat|head|tail|find|rg|grep|Get-ChildItem|Get-Content|type)\s?/, "bak"],
];

function adimTuru(arac: string, girdi: JsonValue): AdimTuru {
  if (komutMu(arac)) {
    const komut = aracHedefi(arac, girdi);
    return aciklamasi(girdi) === null
      ? (KOMUTLAR.find(([kalip]) => kalip.test(komut))?.[1] ?? "komut")
      : "komut";
  }
  switch (aracSimgesi(arac)) {
    case "edit":
      return "yaz";
    case "search":
      return "ara";
    case "globe":
      return "web";
    case "monitor":
      return "bilgisayar";
    default:
      return OKUR.test(arac) ? "oku" : "baska";
  }
}

/** What a command is for, in the words the agent itself gives with it. */
function aciklamasi(girdi: JsonValue): string | null {
  const metin =
    typeof girdi === "object" && girdi !== null && !Array.isArray(girdi) ? girdi.description : null;
  return typeof metin === "string" && metin.trim() !== "" ? metin.trim() : null;
}

/** Plain words that are searched for; a pattern is code. */
const SADE = /^[\p{L}\d][\p{L}\d ,.'-]*$/u;

function neyle(arac: string, girdi: JsonValue, klasor: string | null): string | null {
  const adim = bilgisayarAdimi(arac, girdi);
  if (adim) {
    return [adim.uygulama, adim.oge ?? adim.metin].filter(Boolean).join(" · ") || null;
  }
  if (komutMu(arac)) {
    return aciklamasi(girdi);
  }
  const hedef = aracHedefi(arac, girdi);
  if (hedef === arac || hedef.startsWith(KENDI_ARACLARI)) {
    return null;
  }
  if (/^https?:/.test(hedef)) {
    return URL.canParse(hedef) ? new URL(hedef).hostname.replace(/^www\./, "") : null;
  }
  if (aracSimgesi(arac) === "search" && !SADE.test(hedef)) {
    return null;
  }
  return goreliYol(hedef, klasor);
}

/** The first line of the code a step writes or runs. */
function kodu(arac: string, girdi: JsonValue): string | null {
  const satirlar = komutMu(arac)
    ? aracHedefi(arac, girdi).split(/\r?\n/)
    : yazdiklari(girdi).flatMap((dosya) =>
        dosya.satirlar.flatMap(({ isaret, metin }) => (isaret === "+" ? [metin] : [])),
      );
  return satirlar.map((satir) => satir.trim()).find(Boolean) ?? null;
}

/** With these an agent only looks for its own tools. */
const KENDI_ISI = new Set(["ToolSearch"]);

/** The steps of the turn that runs, the newest last. */
export function sonAdimlar(olaylar: readonly Event[], klasor: string | null): AdaAdimi[] {
  const tur = suankiIs(olaylar);
  const bitenler = new Set(
    tur.flatMap((olay) => (olay.type === "tool_finished" ? [olay.tool_use_id] : [])),
  );
  const kesildi = tur.some(({ type }) => type === "agent_lost");
  return tur.flatMap((olay) =>
    olay.type === "tool_started" && !KENDI_ISI.has(olay.tool)
      ? [
          {
            kimlik: olay.tool_use_id,
            tur: adimTuru(olay.tool, olay.input),
            ne: neyle(olay.tool, olay.input, klasor),
            kod: kodu(olay.tool, olay.input),
            biter: kesildi || bitenler.has(olay.tool_use_id),
          },
        ]
      : [],
  );
}

const uzunu = (bir: string | null, iki: string | null) =>
  (bir ?? "").length > (iki ?? "").length ? bir : iki;

/** Whether that goes on with the step before; to look at a program again is no step in it. */
function surerMi(onceki: AdaAdimi, { tur, ne }: AdaAdimi): boolean {
  if (tur !== onceki.tur || tur === "komut") {
    return false;
  }
  const [eski, yeni] = [onceki.ne ?? "", ne ?? ""];
  return tur !== "bilgisayar" || eski.startsWith(yeni) || yeni.startsWith(eski);
}

/**
 * The same as somebody would count them who keeps no list: five files read one after the other are
 * one step, and what the agent says of a command makes each its own. So does each thing it presses
 * in another program.
 */
export function sayilanAdimlar(adimlar: readonly AdaAdimi[]): AdaAdimi[] {
  const sayilan: AdaAdimi[] = [];
  for (const adim of adimlar) {
    const onceki = sayilan.at(-1);
    if (onceki && surerMi(onceki, adim)) {
      sayilan[sayilan.length - 1] = {
        ...adim,
        ne: adim.tur === "bilgisayar" ? uzunu(onceki.ne, adim.ne) : adim.ne,
        kimlik: onceki.kimlik,
        biter: onceki.biter && adim.biter,
      };
    } else {
      sayilan.push(adim);
    }
  }
  return sayilan;
}
