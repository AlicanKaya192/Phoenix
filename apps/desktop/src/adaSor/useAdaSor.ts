import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { type AdaIcerigi, adaIcerigi } from "../ada/adaIcerigi";
import { acikSohbet, kayitliSesliSohbet, sesliSohbetiKaydet } from "../ada/sesliSohbetKaydi";
import { secildi } from "../ajanSecimi/enYeni";
import { useModelListeleri } from "../ajanSecimi/modelListeleri";
import { cabaAnahtari, type SonSecim, secimiKaydet } from "../ajanSecimi/sonSecim";
import { elleSecildi } from "../ajanSecimi/yeniModel";
import { useMetinler } from "../dil/dil";
import { sohbetMi } from "../durum/oturumlar";
import { sohbetDurumu } from "../durum/sohbet";
import { kayitliTercih } from "../kayit/kayitTercihi";
import { ceviriler as kayitCevirileri } from "../kayit/metinler";
import { notCevabi } from "../kayit/notCevabi";
import type { OturumOlaylari } from "../oda/odaDurumu";
import type { AjanTuru } from "../ortak/ajanlar";
import { klasorAdi, projeAnahtari, projeKlasoru } from "../ortak/projeKlasoru";
import { projesizCalisirMi } from "../projesiz/useProjesiz";
import { IstekHatasi, type Istemci } from "../protokol/istemci";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { AgentReport } from "../protokol/uretilen/AgentReport";
import type { ComputerUse } from "../protokol/uretilen/ComputerUse";
import type { Event } from "../protokol/uretilen/Event";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { type Secilen, uygunCaba } from "../sesli/modelEmri";
import { adiyla } from "../sesli/sohbetEmri";
import { acikModeller, secimModeli } from "../yerel/modeller";
import { useYerelModeller } from "../yerel/useYerelModeller";
import { adaninBaslangici, adaninSecimi } from "./baslangic";
import { isinDurumu } from "./isDurumu";
import { useBilgisayarIzni } from "./useBilgisayarIzni";
import { type Kullanilan, useKullanilan } from "./useKullanilan";
import type { SurenIs } from "./useYanSoru";

/** What is open below the box to pick from. */
export type Liste = "model" | "yer" | "bilgisayar" | EkListesi | null;
/** What else stands on the island; to look at, not to pick for the question. */
export type EkListesi = "hazir" | "pano" | "yapilacaklar";
export const EK_LISTELERI: readonly EkListesi[] = ["hazir", "pano", "yapilacaklar"];

const TUR_BASI = ["user_message", "handoff_delivered", "turn_continued"] as const;
const TUR_SONU = ["turn_finished", "agent_lost", "session_ended"] as const;

/** Whether the agent has not finished with the last message; by its events alone. */
export function turSuruyorMu(olaylar: readonly Event[]): boolean {
  const turler = olaylar.map(({ type }) => type);
  const basi = Math.max(...TUR_BASI.map((tur) => turler.lastIndexOf(tur)));
  return basi > Math.max(...TUR_SONU.map((tur) => turler.lastIndexOf(tur)));
}

/** A question of the agent's that nobody has answered yet. */
export type BekleyenSoru = Extract<Event, { type: "question_asked" }>;

export function bekleyenSoru(olaylar: readonly Event[]): BekleyenSoru | null {
  let bekleyen: BekleyenSoru | null = null;
  for (const olay of olaylar) {
    if (olay.type === "question_asked") {
      bekleyen = olay;
    } else if (
      (olay.type === "question_answered" && olay.request_id === bekleyen?.request_id) ||
      olay.type === "agent_lost" ||
      olay.type === "session_ended"
    ) {
      bekleyen = null;
    }
  }
  return bekleyen;
}

/** Tools that change something the user sees, by the names the agents give them. */
const IS_ARACI =
  /use_computer|^(write|edit|multiedit|notebookedit|bash|powershell|shell)$|command|file_?change|patch/i;

/** Whether the agent did something for the last message, and did not only look things up. */
export function isYaptiMi(olaylar: readonly Event[]): boolean {
  const basi = olaylar.map(({ type }) => type).lastIndexOf("user_message");
  return olaylar
    .slice(basi + 1)
    .some((olay) => olay.type === "tool_started" && IS_ARACI.test(olay.tool));
}

/** Why the question did not go, or a choice was not taken. */
export type SorSorunu = "projeGerek" | "baslamadi" | "gitmedi" | "bilgisayarOlmadi";

/** The projects of the chats, the last used first; no folder of a chat without one. */
export function sonProjeler(oturumlar: readonly SessionSummary[]): string[] {
  const projeler = new Map<string, string>();
  for (const { cwd, scratch } of [...oturumlar].sort(
    (a, b) => b.last_event_at_ms - a.last_event_at_ms,
  )) {
    const anahtar = projeAnahtari(cwd);
    if (cwd && !scratch && !projeler.has(anahtar)) {
      projeler.set(anahtar, projeKlasoru(cwd));
    }
  }
  return [...projeler.values()];
}

/** So many of the things said last are known to have been said; the others are long answered. */
const HATIRLANAN_SOZ = 20;

/** Between two parts of an answer. */
const ARA = "\n\n";

interface Yanit {
  yanit: string;
  /** Where its last words begin: those that nothing the agent did stands between. */
  sonuc: number;
}

type Ogeler = ReturnType<typeof sohbetDurumu>["ogeler"];

/** What the agent says in these. */
function yaniti(ogeler: Ogeler): Yanit {
  const parcalar = ogeler.flatMap((oge) => (oge.tur === "ajan" ? oge.parcalar : []));
  const metni = (olanlar: typeof parcalar) =>
    olanlar.flatMap((parca) => (parca.tur === "metin" ? [parca.metin] : [])).join(ARA);
  const turler = parcalar.map(({ tur }) => tur === "metin");
  const son = turler.lastIndexOf(true);
  const once = metni(parcalar.slice(0, son < 0 ? 0 : turler.lastIndexOf(false, son) + 1));
  return { yanit: metni(parcalar), sonuc: once === "" ? 0 : once.length + ARA.length };
}

/** Every question that reached the agent, and what it said to it. */
export function butunYanitlar(
  olaylar: readonly Event[],
  ajan: AjanTuru,
): (Yanit & { soru: string })[] {
  const { ogeler } = sohbetDurumu(olaylar, ajan);
  const yerler = ogeler.flatMap((oge, yer) =>
    oge.tur === "kullanici" ? [{ soru: oge.metin, yer }] : [],
  );
  return yerler.map(({ soru, yer }, kacinci) => ({
    soru,
    ...yaniti(ogeler.slice(yer + 1, yerler[kacinci + 1]?.yer)),
  }));
}

/** The last question that reached the agent and what it has said to it so far. */
export function sonYanit(
  olaylar: readonly Event[],
  ajan: AjanTuru,
): Yanit & { soru: string | null; sira: number } {
  const yanitlar = butunYanitlar(olaylar, ajan);
  const son = yanitlar.at(-1) ?? { soru: null, ...yaniti(sohbetDurumu(olaylar, ajan).ogeler) };
  return { ...son, sira: yanitlar.length };
}

/** Whom a chat begins with. */
interface Kiminle {
  ajan: AjanTuru;
  model: AgentModel | null;
  caba: string | null;
}

/** Another chat that is to begin. */
export interface YeniYer {
  /** The folder of a project of the user's. */
  klasor?: string;
  /** Whom the user named for this one; it is not whom they go on speaking with. */
  kim?: Secilen;
}

/** What came of the wish for another model; `calisiyor`: the one before has not finished. */
export type ModelSonucu =
  { tur: "olmadi" } | { tur: "calisiyor" } | { tur: "oldu"; kullanilan: Kullanilan };

/** Whoever names a model and no effort wants it to try. */
const SOYLENMEYEN_CABA = "high";

/** What was said while the one before was still on its way. */
interface Siradaki {
  istem: string;
  yeni: boolean | YeniYer;
  aside?: string;
}

/** A chat the island began, and whose it is. */
export interface SorulanOturum {
  kimlik: string;
  ajan: AjanTuru;
  /** It was not begun just now, and its agent may not know that it is spoken to. */
  surdurulen?: boolean;
}

interface AdaSorGirdisi {
  cekirdek: Pick<Istemci, "istek">;
  acik: boolean;
  oturumlar: readonly SessionSummary[];
  olaylar: OturumOlaylari;
  simdiMs: number;
  /** Whether the command itself may stand on the island. */
  komut: boolean;
  /** What is asked for aloud is done without a question where it can be made good again. */
  sormadan?: boolean;
  /** The user said that they want no question at all. */
  sormaz?: boolean;
}

/** One question after another on the island: whom, where, and what came back. */
export function useAdaSor({
  cekirdek,
  acik,
  oturumlar,
  olaylar,
  simdiMs,
  komut,
  sormadan = false,
  sormaz = false,
}: AdaSorGirdisi) {
  const kayitMetni = useMetinler(kayitCevirileri);
  const [metin, setMetin] = useState("");
  const [secim, setGorunenSecim] = useState<SonSecim>(adaninSecimi);
  /** The same before the page is drawn: what is said right after the choice goes by it. */
  const secili = useRef(secim);
  /** The agent the user went over to aloud; it holds until a chat of its own is begun. */
  const sesleSecilen = useRef<AjanTuru | null>(null);
  /** No chat was begun with that one yet: the next new one is its. */
  const sesleBekleyen = useRef(false);
  const baslangic = useRef(JSON.stringify(adaninBaslangici()));
  const setSecim = useCallback((yeni: SonSecim) => {
    secili.current = yeni;
    setGorunenSecim(yeni);
  }, []);
  // `undefined` until the user picks a place; the agent then decides whether it needs one.
  const [istenenYer, setIstenenYer] = useState<string | null | undefined>(undefined);
  /** `null` where the user is not asked in every chat. */
  const [kayit, setKayit] = useState<boolean | null>(null);
  const [raporlar, setRaporlar] = useState<AgentReport[]>([]);
  const [oturum, setGorunenOturum] = useState<SorulanOturum | null>(null);
  /** The same before the page is drawn: what is said with the choice of a chat goes to that one. */
  const simdiki = useRef(oturum);
  const setOturum = useCallback((yeni: SorulanOturum | null) => {
    simdiki.current = yeni;
    setGorunenOturum(yeni);
  }, []);
  /** What the user began last; what they add to it meanwhile is no new work. */
  const [is, setIs] = useState<SurenIs | null>(null);
  /** The question on its way, and which one of the chat it will be. */
  const [gonderilen, setGonderilen] = useState<{ metin: string; sira: number } | null>(null);
  /** What was said aloud, the newest first; everything else in a chat was written. */
  const [soylenenler, setSoylenenler] = useState<readonly string[]>([]);
  const [sorun, setSorun] = useState<SorSorunu | null>(null);
  // Kept here, where the island's window is told how high it is: clicks reach no more of it.
  const [liste, listeyiAc] = useState<Liste>(null);
  const yolda = useRef(false);
  /** Said while the one before was still on its way; they go after it, in the same chat. */
  const [sirada, setSirada] = useState<readonly Siradaki[]>([]);
  const [varan, setVaran] = useState(0);

  const { listeler, bak, yenile } = useModelListeleri(cekirdek);
  const { yerel, araniyor, tara, aramayiAyarla } = useYerelModeller(cekirdek);

  const bilgisayar = useBilgisayarIzni(cekirdek, acik);
  const bilgisayarSec = (kip: ComputerUse) => {
    setSorun(null);
    bilgisayar.sec(kip).catch((hata: unknown) => {
      setSorun("bilgisayarOlmadi");
      if (!(hata instanceof IstekHatasi)) {
        console.error("phoenix: the island could not change what agents may do", hata);
      }
    });
  };

  const ajanlariTara = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "agent_status" });
    if (cevap.type === "agent_status") {
      // Which plugin's agent it is to be is picked in the window.
      setRaporlar(cevap.agents.filter(({ agent }) => agent !== "plugin"));
    }
  }, [cekirdek]);

  const yeniSoru = useCallback(() => {
    setOturum(null);
    setGonderilen(null);
    setSorun(null);
    listeyiAc(null);
    setIstenenYer(undefined);
    setKayit(kayitliTercih() === "sor" ? false : null);
    // The last chat may have been started in the main window.
    setSecim(adaninSecimi());
    sesleSecilen.current = null;
  }, [setOturum, setSecim]);
  useEffect(() => {
    // What is picked in the main window is also for what is said here.
    const oku = () => {
      const yeni = JSON.stringify(adaninBaslangici());
      const degisti = yeni !== baslangic.current;
      baslangic.current = yeni;
      if (degisti && !yolda.current) {
        // The user wants another one from now on, whom they speak with so far aside.
        sesleSecilen.current = null;
        setOturum(null);
        setGonderilen(null);
      }
      if (!acik && sesleSecilen.current === null) {
        setSecim(adaninSecimi());
      }
    };
    window.addEventListener("storage", oku);
    return () => window.removeEventListener("storage", oku);
  }, [acik, setSecim, setOturum]);

  useEffect(() => {
    if (!acik) {
      return;
    }
    yeniSoru();
    Promise.all([ajanlariTara(), tara()]).catch((hata: unknown) => {
      // Without an answer the last choice stands; starting tells the rest.
      console.error("phoenix: the island could not ask which agents are there", hata);
    });
  }, [acik, yeniSoru, ajanlariTara, tara]);

  const [ilkYerel] = acikModeller(yerel);
  const kiminle = (secim: SonSecim): Kiminle => {
    const ajan = secim.ajan ?? "claude";
    const model =
      secim.modeller.get(ajan) ?? (ajan === "local" && ilkYerel ? secimModeli(ilkYerel) : null);
    return { ajan, model, caba: secim.cabalar.get(cabaAnahtari(ajan, model)) ?? null };
  };
  const { ajan, model, caba } = kiminle(secim);
  const sec = (yeni: SonSecim) => {
    setSecim(yeni);
    setSorun(null);
    // With one of its own the island leaves the main window's alone.
    if (!adaninBaslangici().runs_on) {
      secimiKaydet(yeni);
    }
  };

  const projeler = useMemo(() => sonProjeler(oturumlar), [oturumlar]);
  /** `null` is without a project, which not every agent can be. */
  const yeri = (kimin: AjanTuru) =>
    projesizCalisirMi(kimin) ? (istenenYer ?? null) : (istenenYer ?? projeler[0] ?? null);
  const projesizOlur = projesizCalisirMi(ajan);
  const yer = yeri(ajan);

  /** `surenIs` is the work the chat is to stand beside. */
  const baslat = async (
    istem: string,
    yazildi: boolean,
    {
      surenIs,
      klasor,
      aside,
      kim = kiminle(secili.current),
    }: { surenIs?: string; klasor?: string; aside?: string; kim?: Kiminle } = {},
  ): Promise<SorulanOturum | null> => {
    const { ajan, model, caba } = kim;
    const params = {
      prompt: istem,
      agent: ajan,
      model: model?.id ?? null,
      ...(caba && { effort: caba }),
      definition_id: null,
      ...cevap(yazildi, surenIs, aside),
    };
    // Beside other work no folder is shared with it unless the agent needs one.
    const nerede = klasor ?? (surenIs !== undefined && projesizCalisirMi(ajan) ? null : yeri(ajan));
    const gelen = await cekirdek.istek(
      nerede === null
        ? { method: "start_scratch_session", params }
        : { method: "start_session", params: { cwd: nerede, ...params } },
    );
    return gelen.type === "session_started" ? { kimlik: gelen.session_id, ajan } : null;
  };
  /** Who speaks sees no switch to press: such a chat is recorded, unless the user wants none to be. */
  const cevap = (yazildi: boolean, surenIs?: string, aside?: string) => {
    const tercih = kayitliTercih();
    const kaydedilsin = yazildi ? (kayit ?? tercih === "hep") : tercih !== "hic";
    const note = notCevabi(kaydedilsin, kayitMetni, new Date(simdiMs));
    const yaninda = surenIs !== undefined && {
      beside: surenIs,
      ...(oturum && { beside_session: oturum.kimlik }),
    };
    const spoken = {
      goes_ahead: sormadan,
      ...(sormaz && { asks_nothing: true }),
      ...yaninda,
      ...(aside && { aside }),
    };
    return { choices: { note, ...(!yazildi && { spoken }) } };
  };

  /** `null`: the chat goes on whoever it is with, for what the settings name is for new ones. */
  const beklenenAjan = (): AjanTuru | null =>
    adaninBaslangici().runs_on ? sesleSecilen.current : kiminle(secili.current).ajan;
  /** The change just made, until the list of the chats has it. */
  const gecti = useRef<SorulanOturum | null>(null);
  useEffect(() => {
    const { kimlik, ajan } = gecti.current ?? {};
    if (oturumlar.some(({ session_id, agent }) => session_id === kimlik && agent === ajan)) {
      gecti.current = null;
    }
  }, [oturumlar]);
  /** Another one may go on with the chat than the one it was last spoken in with. */
  const suankiAjani = ({ kimlik, ajan }: SorulanOturum): AjanTuru =>
    gecti.current?.kimlik === kimlik
      ? gecti.current.ajan
      : (oturumlar.find(({ session_id }) => session_id === kimlik)?.agent ?? ajan);
  /** The chat that was last spoken in, also before Phoenix was closed; not with another agent. */
  const sonSesli = (ajan = beklenenAjan()): SorulanOturum | null => {
    const kayitli = kayitliSesliSohbet();
    const duran = oturumlar.find(
      ({ session_id, removed }) => session_id === kayitli?.kimlik && !removed,
    );
    if (!kayitli || !duran) {
      return null;
    }
    const kimin = suankiAjani(kayitli);
    return ajan === null || kimin === ajan ? { ...kayitli, ajan: kimin, surdurulen: true } : null;
  };

  /** What the user named, with the effort it is to work with. */
  const secilen = ({ ajan, model: istenen, caba }: Secilen): Kiminle => {
    const model = istenen ?? secili.current.modeller.get(ajan) ?? null;
    const liste = modeller.get(ajan) ?? [];
    const bakilan = liste.find(({ id, is_default }) => (model ? id === model.id : is_default));
    const efforts = (bakilan ?? model)?.efforts;
    return { ajan, model, caba: uygunCaba(caba ?? SOYLENMEYEN_CABA, efforts) };
  };
  const hatirla = ({ ajan, model, caba }: Kiminle) => {
    const modeller = new Map(secili.current.modeller);
    const cabalar = new Map(secili.current.cabalar);
    const liste = listeler.get(ajan);
    if (model) {
      modeller.set(ajan, secildi(model, liste));
    }
    if (caba) {
      cabalar.set(cabaAnahtari(ajan, model), caba);
    } else {
      cabalar.delete(cabaAnahtari(ajan, model));
    }
    sec({ ajan, modeller, cabalar });
    elleSecildi(ajan, model, liste);
  };

  /** Whether the user has it still: the main window tells nobody what it takes off the list. */
  const duruyorMu = async (kimlik: string): Promise<boolean> => {
    const cevap = await cekirdek.istek({ method: "list_sessions" });
    return (
      cevap.type !== "sessions" ||
      cevap.sessions.some(({ session_id, removed }) => session_id === kimlik && !removed)
    );
  };

  /**
   * `yeni` leaves the chat before; what was said aloud takes nothing from the box. `aside` is for
   * the agent alone.
   */
  const gonder = async (
    istem: string,
    yeni: boolean | YeniYer = false,
    yazildi = true,
    aside?: string,
  ) => {
    if (istem === "" || yolda.current) {
      return;
    }
    if (!yazildi) {
      setSoylenenler((olanlar) => [istem, ...olanlar].slice(0, HATIRLANAN_SOZ));
    }
    let surmekte = yeni ? null : (simdiki.current ?? (yazildi ? null : sonSesli()));
    const { klasor, kim: istenen } = typeof yeni === "object" ? yeni : {};
    if (yeni && !istenen) {
      if (adaninBaslangici().runs_on && !sesleBekleyen.current) {
        sesleSecilen.current = null;
        setSecim(adaninSecimi());
      }
      sesleBekleyen.current = false;
    }
    const kim = istenen ? secilen(istenen) : kiminle(secili.current);
    if (surmekte && !yazildi) {
      yolda.current = true;
      // Shown as heard at once, and not only when it is known where it goes.
      const { ajan: kimin, kimlik } = surmekte;
      setGonderilen({ metin: istem, sira: sonYanit(olaylar.get(kimlik) ?? [], kimin).sira + 1 });
      // Where the core gives no answer, sending tells why.
      const duruyor = await duruyorMu(surmekte.kimlik).catch(() => true);
      yolda.current = false;
      surmekte = duruyor ? surmekte : null;
    }
    if (
      !surmekte &&
      klasor === undefined &&
      yeri(kim.ajan) === null &&
      !projesizCalisirMi(kim.ajan)
    ) {
      setSorun("projeGerek");
      return;
    }
    yolda.current = true;
    setSorun(null);
    const onceki = surmekte ? (olaylar.get(surmekte.kimlik) ?? []) : [];
    const surerken = turSuruyorMu(onceki);
    if (!surerken) {
      setIs((eski) => ({ sira: (eski?.sira ?? 0) + 1, soz: istem }));
    }
    setGonderilen({ metin: istem, sira: surmekte ? sonYanit(onceki, surmekte.ajan).sira + 1 : 1 });
    if (yazildi) {
      setMetin("");
    }
    try {
      if (surmekte) {
        setOturum(surmekte);
        await cekirdek.istek({
          method: "send_message",
          params: {
            session_id: surmekte.kimlik,
            text: istem,
            // Whoever speaks wants it done another way now, not afterwards.
            delivery: !yazildi && surerken ? "interject" : "queue",
            ...(!yazildi &&
              (surmekte.surdurulen || aside) && {
                spoken: { goes_ahead: sormadan, ...(aside && { aside }) },
              }),
          },
        });
      } else {
        setOturum(null);
        const yeniOturum = await baslat(istem, yazildi, { klasor, aside, kim });
        if (yeniOturum) {
          setOturum(yeniOturum);
          // Whom one piece of work was given to is not whom the user speaks with from then on.
          if (!yazildi && !istenen) {
            sesliSohbetiKaydet(yeniOturum);
          }
        }
      }
    } catch (hata) {
      // What was written comes back, before anything written since.
      setMetin((sonraki) => (sonraki ? `${istem}\n${sonraki}` : istem));
      setGonderilen(null);
      setSorun(surmekte ? "gitmedi" : "baslamadi");
      if (!(hata instanceof IstekHatasi)) {
        console.error("phoenix: the island's question was not taken", hata);
      }
    } finally {
      yolda.current = false;
      setVaran((kac) => kac + 1);
    }
  };
  const gonderici = useRef(gonder);
  useEffect(() => {
    gonderici.current = gonder;
  });
  // biome-ignore lint/correctness/useExhaustiveDependencies: `varan` tells that the way is free
  useEffect(() => {
    const [ilk, ...kalan] = sirada;
    if (ilk !== undefined && !yolda.current) {
      setSirada(kalan);
      void gonderici.current(ilk.istem, ilk.yeni, false, ilk.aside);
    }
  }, [sirada, varan]);

  const { kullanilan, modeller, modeli } = useKullanilan({
    cekirdek,
    sohbet: oturum ?? sonSesli(),
    olaylar,
    secim: { ajan, model, caba },
    listeler,
  });
  /** The chat the user spoke in before they gave a piece of work to another. */
  const oncekiSohbet = useRef<SorulanOturum | null>(null);

  const kayitlar = oturum ? (olaylar.get(oturum.kimlik) ?? []) : [];
  const gelen = oturum ? sonYanit(kayitlar, oturum.ajan) : null;
  // Until the agent has the new question, the answer to the one before is not its answer.
  const yoldaki = gonderilen && (gelen?.sira ?? 0) < gonderilen.sira ? gonderilen : null;
  const durum: AdaIcerigi = oturum
    ? adaIcerigi(
        oturumlar.filter(({ session_id }) => session_id === oturum.kimlik),
        new Map([[oturum.kimlik, kayitlar]]),
        simdiMs,
        { neZaman: "calisirken", komut },
      )
    : { tur: "yok" };

  const soru = yoldaki ? yoldaki.metin : (gelen?.soru ?? null);
  // A local model has no tools, and Codex takes them only as a chat begins.
  const kimde = oturum?.ajan ?? ajan;
  const bilgisayarOlur = kimde !== "local" && !(oturum && kimde === "codex");

  return {
    metin,
    yaz: setMetin,
    liste,
    listeyiAc,
    gonder: (yazilan = metin) => void gonder(yazilan.trim()),
    /**
     * The same for what the user said aloud; `yeni` begins another chat with it, in a project where
     * it names one. What comes while the one before is still on its way follows it.
     */
    sor: (istem: string, yeni: boolean | YeniYer, aside?: string) => {
      if (yolda.current) {
        setSirada((olanlar) => [...olanlar, { istem: istem.trim(), yeni, aside }]);
      } else {
        void gonder(istem.trim(), yeni, false, aside);
      }
    },
    /**
     * What is said next goes to the chat of that name; `null` is the one that is open in the main
     * window. Gives its title, or `null` where there is none.
     */
    devamEt: (ad: string | null): string | null => {
      const adaylar = oturumlar.flatMap((biri) =>
        biri.removed || !sohbetMi(biri) || !biri.agent
          ? []
          : [{ ...biri, agent: biri.agent, proje: biri.scratch ? "" : projeKlasoru(biri.cwd) }],
      );
      const acik = adaylar.find(({ session_id }) => session_id === acikSohbet());
      const bulunan = ad === null ? (acik ?? adiyla("", adaylar)) : adiyla(ad, adaylar);
      if (!bulunan) {
        return null;
      }
      const devam = { kimlik: bulunan.session_id, ajan: bulunan.agent };
      setGonderilen(null);
      setSorun(null);
      setOturum({ ...devam, surdurulen: true });
      sesliSohbetiKaydet(devam);
      return bulunan.title;
    },
    /** The folder of the project of that name, unless the user speaks in a chat of it already. */
    baskaProje: (ad: string): YeniYer | null => {
      const adaylar = projeler.map((klasor, sira) => ({
        klasor,
        title: "",
        proje: klasorAdi(klasor),
        last_event_at_ms: -sira,
      }));
      const klasor = adiyla(ad, adaylar)?.klasor;
      const buradaki = oturumlar.find(
        ({ session_id }) => session_id === (simdiki.current ?? sonSesli())?.kimlik,
      );
      const ayni =
        klasor !== undefined && buradaki && projeAnahtari(buradaki.cwd) === projeAnahtari(klasor);
      return klasor === undefined || ayni ? null : { klasor };
    },
    /** Whom the user speaks with. */
    kullanilan,
    /** What each agent has to offer, by the last list of it. */
    modeller,
    /** What that one would work with, where the user names no effort. */
    olacagi: (istenen: Secilen): Kullanilan => modeli(secilen(istenen)),
    /** From now on the user speaks with that model, in the chat they are in. */
    modelDegistir: async (istenen: Partial<Secilen>): Promise<ModelSonucu> => {
      const suren = simdiki.current ?? sonSesli();
      const surenAjan = suren && suankiAjani(suren);
      const ajan = istenen.ajan ?? surenAjan ?? kiminle(secili.current).ajan;
      const model = istenen.model ?? (istenen.ajan ? null : kullanilan.model);
      const yeni = secilen({ ajan, model, caba: istenen.caba ?? null });
      if (suren && (await duruyorMu(suren.kimlik).catch(() => true))) {
        try {
          await cekirdek.istek({
            method: "change_model",
            params: {
              session_id: suren.kimlik,
              ...(ajan !== surenAjan && { agent: ajan }),
              model: yeni.model?.id ?? null,
              effort: yeni.caba,
            },
          });
        } catch (hata) {
          if (!(hata instanceof IstekHatasi)) {
            console.error("phoenix: the island could not change the model", hata);
          }
          const calisiyor = hata instanceof IstekHatasi && hata.kod === "agent_at_work";
          return { tur: calisiyor ? "calisiyor" : "olmadi" };
        }
        const suruyor = { ...suren, ajan };
        gecti.current = suruyor;
        if (simdiki.current) {
          setOturum(suruyor);
        }
        sesliSohbetiKaydet({ kimlik: suren.kimlik, ajan });
      }
      setSorun(null);
      sesleSecilen.current = ajan;
      sesleBekleyen.current = !suren;
      hatirla(yeni);
      return { tur: "oldu", kullanilan: modeli(yeni) };
    },
    /** Begins to be left for a piece of work of another's; `oncekineDon` goes back to it. */
    ayril: () => {
      oncekiSohbet.current = simdiki.current ?? sonSesli();
    },
    oncekineDon: () => {
      setOturum(oncekiSohbet.current);
      setGonderilen(null);
      oncekiSohbet.current = null;
    },
    /** The project the user speaks in; `null` without one. */
    klasoru: (): string | null => {
      const kimlik = (simdiki.current ?? sonSesli())?.kimlik;
      const biri = oturumlar.find(({ session_id }) => session_id === kimlik);
      return biri?.cwd && !biri.scratch ? projeKlasoru(biri.cwd) : null;
    },
    /** Stops the work at once; the next message goes on in the same chat. */
    durdur: () => {
      setSirada([]);
      if (oturum) {
        cekirdek
          .istek({ method: "stop_session", params: { session_id: oturum.kimlik } })
          .catch((hata: unknown) => {
            console.error("phoenix: the island could not stop the work", hata);
          });
      }
    },
    yeniSoru,
    is,
    /** Begins a chat beside the work that goes on, and leaves that alone. */
    baslatYanda: (istem: string, surenIs: string, aside?: string) =>
      baslat(istem, false, { surenIs, aside }),
    ajan: oturum?.ajan ?? ajan,
    model,
    caba,
    raporlar,
    listeler,
    bak,
    listele: (kimin: AjanTuru) => void yenile(kimin),
    yenidenTara: () => void Promise.all([ajanlariTara(), tara()]),
    yerel: yerel && {
      modeller: yerel,
      araniyor,
      onAra: () => void aramayiAyarla(true),
      onTara: () => void tara(),
    },
    modelSec: (kimin: AjanTuru, yeni: AgentModel | null) => {
      const modeller = new Map(secim.modeller);
      if (yeni) {
        modeller.set(kimin, secildi(yeni, listeler.get(kimin)));
      } else {
        modeller.delete(kimin);
      }
      sec({ ...secim, ajan: kimin, modeller });
      // After the choice: the main window would take the older one for the choice until then.
      elleSecildi(kimin, yeni, listeler.get(kimin));
    },
    cabaSec: (yeni: string | null) => {
      const cabalar = new Map(secim.cabalar);
      if (yeni) {
        cabalar.set(cabaAnahtari(ajan, model), yeni);
      } else {
        cabalar.delete(cabaAnahtari(ajan, model));
      }
      sec({ ...secim, ajan, cabalar });
    },
    projeler,
    projesizOlur,
    yer,
    yerSec: (yeni: string | null) => {
      setIstenenYer(yeni);
      setSorun(null);
    },
    kayit,
    kayitSec: setKayit,
    /** Whether it may use the computer; `null` where that cannot be chosen now. */
    bilgisayar: bilgisayarOlur ? bilgisayar.kip : null,
    bilgisayarSec,
    /** The user said yes to it; rejects where the core does not let them. */
    bilgisayarAc: () => bilgisayar.sec("ask_risky_only"),
    oturum: oturum?.kimlik ?? null,
    soru,
    /** The chat went on with something that was not said aloud. */
    yazildi: soru !== null && !soylenenler.includes(soru.trim()),
    yanit: yoldaki ? "" : (gelen?.yanit ?? ""),
    sonuc: yoldaki ? 0 : (gelen?.sonuc ?? 0),
    durum,
    /** The question has not reached the agent yet. */
    yolda: yoldaki !== null,
    /** The agent still works on its answer. */
    suruyor: turSuruyorMu(kayitlar),
    /** How the work stands, for whoever is asked about it beside. */
    isDurumu: () => isinDurumu(kayitlar, simdiMs),
    /** What it was asked for was work, not an answer. */
    isYapti: isYaptiMi(kayitlar),
    sorulan: bekleyenSoru(kayitlar),
    /** Answers a question of the agent's; never a permission, a plan or a secret. */
    cevapla: ({ request_id, fingerprint }: BekleyenSoru, answers: Record<string, string>) => {
      cekirdek
        .istek({ method: "answer_question", params: { request_id, fingerprint, answers } })
        .catch((hata: unknown) => {
          // It may have been answered in the chat meanwhile.
          console.error("phoenix: the answer to the question was not taken", hata);
        });
    },
    /** The answer ends in the middle of what the agent writes. */
    yaziliyor: kayitlar.some(({ type }) => type === "assistant_typing"),
    sorun,
  };
}

export type AdaSorDurumu = ReturnType<typeof useAdaSor>;
