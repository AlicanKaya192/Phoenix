import { type BilgisayarAdimi, bilgisayarAdimi } from "../bilgisayar/adim";
import { ajanSatirlari, type OturumOlaylari, oturumKimi } from "../oda/odaDurumu";
import type { AjanTuru } from "../ortak/ajanlar";
import { klasorAdi, projeKlasoru } from "../ortak/projeKlasoru";
import type { Event } from "../protokol/uretilen/Event";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { aracHedefi, goreliYol } from "../sohbet/arac";
import type { AdaAyari } from "./adaAyari";

interface Kim {
  ajan: AjanTuru;
  /** The name of the user's agent definition; `null` for a plain agent. */
  ad: string | null;
}

interface Kimden {
  /** The session it is about. */
  oturum: string;
  kim: Kim;
}

export interface AdaIstegi {
  kimlik: string;
  parmakIzi: string;
  arac: string;
  /** The command or file; `null` while the user does not want it on the island. */
  hedef: string | null;
  /** A step in another program's window, where the user wants to see it on the island. */
  adim: BilgisayarAdimi | null;
  yikici: boolean;
}

interface Bekleyen extends Kimden {
  /** The session's title. */
  baslik: string;
  proje: string;
  /** When the agent began to wait. */
  anMs: number;
  /** How many more cards wait, in any session. */
  baskaBekleyen: number;
}

interface Calisan extends Kimden {
  baslik: string;
  calisan: number;
  /** The step it is at, where it keeps a list of them. */
  adim?: { metin: string; sira: number; toplam: number } | null;
  /** The programs it works in for what was asked last; those of earlier wishes stay open to it. */
  programlar: readonly string[];
}

/** What there is to say about the agents now, the most pressing thing first. */
export type AdaIcerigi =
  | { tur: "yok" }
  | { tur: "bosta" }
  | ({ tur: "izin"; istek: AdaIstegi } & Bekleyen)
  /** A question, a secret, a plan or a call cut off; only the chat has room for the answer. */
  | ({ tur: "cevap" } & Bekleyen)
  | ({ tur: "hata"; neden: "tur" | "kapandi" } & Kimden)
  | ({ tur: "bitti"; baslik: string } & Kimden)
  | ({ tur: "calisiyor"; hedef: string | null } & Calisan)
  | ({ tur: "dusunuyor"; arac: number } & Calisan);

/** How long a turn's end stays; a failure is given longer to be read. */
const BITTI_MS = 6_000;
const HATA_MS = 10_000;

/** The card about calls that were cut off has no request of its own; the core's ids are hex. */
const KOPMA = "kopma";

/** A card nobody has answered yet. */
type AcikKart = Extract<
  Event,
  {
    type:
      | "permission_requested"
      | "question_asked"
      | "secret_requested"
      | "plan_proposed"
      | "agent_lost";
  }
>;

function acikKartlar(olaylar: readonly Event[]): AcikKart[] {
  const acik = new Map<string, AcikKart>();
  for (const olay of olaylar) {
    switch (olay.type) {
      case "permission_requested":
        // A request a rule settles carries no fingerprint; nobody is asked.
        if (olay.fingerprint !== "") {
          acik.set(olay.request_id, olay);
        }
        break;
      case "question_asked":
      case "plan_proposed":
      case "secret_requested":
        acik.set(olay.request_id, olay);
        break;
      case "permission_resolved":
      case "question_answered":
      case "plan_resolved":
      case "secret_resolved":
        acik.delete(olay.request_id);
        break;
      case "agent_lost":
        acik.clear();
        if (olay.interrupted.length > 0) {
          acik.set(KOPMA, olay);
        }
        break;
      case "interrupted_settled":
        acik.delete(KOPMA);
        break;
      case "session_ended":
        acik.clear();
        break;
    }
  }
  return [...acik.values()];
}

const TUR_SONU = ["turn_finished", "agent_lost", "session_ended"] as const;

/** What happened in the last turn; what the user added to it while it ran began no other. */
function sonTur(olaylar: readonly Event[]): readonly Event[] {
  const turler = olaylar.map(({ type }) => type);
  const once = turler.slice(0, turler.lastIndexOf("user_message") + 1);
  const oncekininSonu = Math.max(...TUR_SONU.map((tur) => once.lastIndexOf(tur)));
  return olaylar.slice(turler.indexOf("user_message", oncekininSonu + 1) + 1);
}

/** The running turn's tools: how many it used, and the one at work. */
function turunAraclari(olaylar: readonly Event[]): { sayi: number; calisan: Event | null } {
  const acik = new Map<string, Event>();
  let sayi = 0;
  for (const olay of sonTur(olaylar)) {
    if (olay.type === "handoff_delivered") {
      sayi = 0;
      acik.clear();
    } else if (olay.type === "tool_started") {
      sayi += 1;
      acik.set(olay.tool_use_id, olay);
    } else if (olay.type === "tool_finished") {
      acik.delete(olay.tool_use_id);
    } else if (olay.type === "agent_lost") {
      acik.clear();
    }
  }
  return { sayi, calisan: [...acik.values()].at(-1) ?? null };
}

/** The island's content at `simdiMs`, by what the user wants to see there. */
export function adaIcerigi(
  oturumlar: readonly SessionSummary[],
  olaylar: OturumOlaylari,
  simdiMs: number,
  ayar: Pick<AdaAyari, "neZaman" | "komut">,
): AdaIcerigi {
  const kimden = (kimlik: string): Kimden => {
    const { ajan, ad } = oturumKimi(kimlik, oturumlar, olaylar.get(kimlik) ?? []);
    return { oturum: kimlik, kim: { ajan: ajan ?? "claude", ad } };
  };
  return (
    bekleyen(oturumlar, olaylar, ayar, kimden) ??
    yeniBiten(oturumlar, olaylar, simdiMs, kimden) ??
    calisan(oturumlar, olaylar, ayar) ??
    (ayar.neZaman === "her" ? { tur: "bosta" } : { tur: "yok" })
  );
}

function bekleyen(
  oturumlar: readonly SessionSummary[],
  olaylar: OturumOlaylari,
  ayar: Pick<AdaAyari, "komut">,
  kimden: (kimlik: string) => Kimden,
): AdaIcerigi | null {
  const kartlar = [...olaylar.values()].flatMap(acikKartlar).sort((a, b) => a.at_ms - b.at_ms);
  const [kart] = kartlar;
  if (!kart) {
    return null;
  }
  const ozet = oturumlar.find((oturum) => oturum.session_id === kart.session_id);
  const ortak: Bekleyen = {
    ...kimden(kart.session_id),
    baslik: ozet?.title ?? "",
    // The folder of a chat without a project has a name nobody gave it.
    proje: ozet && !ozet.scratch ? klasorAdi(projeKlasoru(ozet.cwd)) : "",
    anMs: kart.at_ms,
    baskaBekleyen: kartlar.length - 1,
  };
  if (kart.type !== "permission_requested") {
    return { tur: "cevap", ...ortak };
  }
  return {
    tur: "izin",
    ...ortak,
    istek: {
      kimlik: kart.request_id,
      parmakIzi: kart.fingerprint,
      arac: kart.tool,
      hedef: ayar.komut ? aracHedefi(kart.tool, kart.input) : null,
      adim: ayar.komut ? bilgisayarAdimi(kart.tool, kart.input) : null,
      yikici: kart.risk === "destructive",
    },
  };
}

function basligi(oturumlar: readonly SessionSummary[], kimlik: string): string {
  return oturumlar.find((oturum) => oturum.session_id === kimlik)?.title ?? "";
}

/** Says whether a turn runs; what is counted after its end does not. */
function turunYeriMi({ type }: Event): boolean {
  return (
    type === "user_message" ||
    type === "handoff_delivered" ||
    type === "turn_continued" ||
    type === "agent_lost" ||
    type === "turn_finished" ||
    type === "session_ended"
  );
}

function yeniBiten(
  oturumlar: readonly SessionSummary[],
  olaylar: OturumOlaylari,
  simdiMs: number,
  kimden: (kimlik: string) => Kimden,
): AdaIcerigi | null {
  const sonlar = [...olaylar.values()]
    .flatMap((kayit) => kayit.filter(turunYeriMi).at(-1) ?? [])
    .sort((a, b) => b.at_ms - a.at_ms);
  for (const olay of sonlar) {
    const gecen = simdiMs - olay.at_ms;
    if (olay.type === "session_ended" && olay.reason === "agent_exited" && gecen < HATA_MS) {
      return { tur: "hata", neden: "kapandi", ...kimden(olay.session_id) };
    }
    if (olay.type === "turn_finished" && olay.is_error && gecen < HATA_MS) {
      return { tur: "hata", neden: "tur", ...kimden(olay.session_id) };
    }
    if (olay.type === "turn_finished" && !olay.is_error && gecen < BITTI_MS) {
      const baslik = basligi(oturumlar, olay.session_id);
      return { tur: "bitti", baslik, ...kimden(olay.session_id) };
    }
  }
  return null;
}

/** The programs that are open to the session's agent. */
function acikProgramlar(olaylar: readonly Event[]): readonly string[] {
  const son = olaylar
    .filter(({ type }) => type === "computer_apps" || type === "session_ended")
    .at(-1);
  return son?.type === "computer_apps" ? son.apps : [];
}

/** Of the open programs those that were opened or worked in since the last message. */
function turunProgramlari(olaylar: readonly Event[]): readonly string[] {
  const tur = sonTur(olaylar);
  const once = acikProgramlar(olaylar.slice(0, olaylar.length - tur.length));
  const kullanilan = tur.map((olay) =>
    olay.type === "tool_started" ? bilgisayarAdimi(olay.tool, olay.input)?.uygulama : null,
  );
  return acikProgramlar(olaylar).filter((ad) => !once.includes(ad) || kullanilan.includes(ad));
}

/** What the agent's own list says it is at, in the turn that runs. */
function surenAdim(olaylar: readonly Event[]): Calisan["adim"] {
  const liste = sonTur(olaylar)
    .filter(({ type }) => type === "progress_updated")
    .at(-1);
  if (liste?.type !== "progress_updated") {
    return null;
  }
  const yer = liste.steps.findIndex(({ state }) => state === "running");
  const adim = liste.steps[yer];
  return adim ? { metin: adim.text, sira: yer + 1, toplam: liste.total } : null;
}

/** How the tools Phoenix gives an agent are named; the user knows them by what they do. */
const KENDI_ARACLARI = "mcp__phoenix__";

function calisan(
  oturumlar: readonly SessionSummary[],
  olaylar: OturumOlaylari,
  ayar: Pick<AdaAyari, "neZaman" | "komut">,
): AdaIcerigi | null {
  const calisanlar = ajanSatirlari(oturumlar, olaylar)
    .filter((ajan) => ajan.durum === "calisiyor" || ajan.durum === "sessiz")
    .map((ajan) => ({ ...ajan, programlar: acikProgramlar(olaylar.get(ajan.kimlik) ?? []) }))
    .sort(
      (a, b) =>
        Number(b.programlar.length > 0) - Number(a.programlar.length > 0) ||
        (b.turBasladiMs ?? 0) - (a.turBasladiMs ?? 0),
    );
  const [son] = calisanlar;
  // An agent at the user's computer is always told of.
  if (!son || (ayar.neZaman === "olay" && son.programlar.length === 0)) {
    return null;
  }
  const { sayi, calisan: arac } = turunAraclari(olaylar.get(son.kimlik) ?? []);
  const ortak = {
    oturum: son.kimlik,
    kim: { ajan: son.ajan, ad: son.ad },
    baslik: basligi(oturumlar, son.kimlik),
    calisan: calisanlar.length,
    adim: surenAdim(olaylar.get(son.kimlik) ?? []),
    programlar: turunProgramlari(olaylar.get(son.kimlik) ?? []),
  };
  if (arac?.type !== "tool_started") {
    return { tur: "dusunuyor", arac: sayi, ...ortak };
  }
  const hedef = aracHedefi(arac.tool, arac.input);
  const gosterilir = ayar.komut && !hedef.startsWith(KENDI_ARACLARI);
  return {
    tur: "calisiyor",
    hedef: gosterilir ? goreliYol(hedef, son.klasor) : null,
    ...ortak,
  };
}
