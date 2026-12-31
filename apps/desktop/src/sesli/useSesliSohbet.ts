import { useEffect, useRef, useState } from "react";
import type { AdaSorDurumu, SorSorunu, YeniYer } from "../adaSor/useAdaSor";
import type { Kullanilan } from "../adaSor/useKullanilan";
import type { YanSoru } from "../adaSor/useYanSoru";
import { ajanModelVeCaba, cabaAdi } from "../ajanSecimi/cabalar";
import { ceviriler as secimCevirileri } from "../ajanSecimi/metinler";
import type { Dil } from "../dil/dil";
import { yollariKisalt } from "../dosyalar/dosyaYolu";
import { BASKA_MODEL, BILGISAYAR_GEREK, ONA_DEGIL } from "../durum/yanSozler";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import {
  type AnlikEmir,
  anlikEmirler,
  bittiMi,
  type HemenIstek,
  type HemenSonuc,
  saatSozu,
  saatYazisi,
  tarihSozu,
} from "./anlikEmir";
import { anlikSesi, anlikYazisi } from "./anlikSonuc";
import { dildeKonus } from "./diller";
import {
  aniBul,
  geldiSozu,
  type Hatirlatma,
  type HatirlatmaEmri,
  hangileriSozu,
  kurulduSozu,
  neZamanCevabi,
  useHatirlatici,
  type Zaman,
} from "./hatirlatici";
import {
  gunun,
  type HavaSorusu,
  havaEki,
  havaSozu,
  kacGunSonra,
  kayitliSehir,
  sehriKaydet,
} from "./hava";
import type { KulakHaberi, SesHaberi, SesliKabuk } from "./kabuk";
import {
  acYaniti,
  beklemeTuru,
  bosSozMu,
  cekilMi,
  durMu,
  durVeSonra,
  type IzinIsi,
  iseEkMi,
  isiDurdurMu,
  izinYaniti,
  KARSILIKLAR,
  kendiSozsuz,
  kendiSozuMu,
  mikrofonKapatMi,
  sonSozMu,
  susMu,
  topluOnay,
  vazgecMi,
  yapilaninMi,
  yeterMi,
  yineSorMu,
} from "./karsiliklar";
import { ceviriler } from "./metinler";
import {
  anlasilanModel,
  type ModelEmri,
  modelAnilirMi,
  modelEmri,
  type YapacakOlan,
  yapacakOlan,
} from "./modelEmri";
import { adiSesli } from "./sayi";
import { anaDil, type SesliAyari } from "./sesliAyari";
import { programiDaVarMi } from "./siteler";
import { projeIstegi, type SohbetEmri, sohbetEmri } from "./sohbetEmri";
import { soylenenCevap } from "./sorulan";
import { ilkCumle, isSonu, soylenecek } from "./soylenecek";
import { kayitliTarayici, TARAYICI_ADI, tarayiciyiKaydet } from "./tarayici";
import { hazirTepkiler, tepkiler } from "./tepki";

/** Said again within this time, it goes on in the same chat. */
const SURER_MS = 10 * 60_000;
/** Silence longer than this after a wish makes one ask whether it was heard at all. */
const SESSIZ_MS = 400;
/** So much at once is an answer, and no longer a remark between two steps. */
const CEVAP_HARFI = 160;
/** Long enough to read why it did not go. */
const SORUN_MS = 8_000;
/** Two or three words are read sooner. */
const YAPILAN_MS = 3_000;
/** A reminder later than this went by while Phoenix was closed: it is shown, and nobody is startled. */
const GEC_KALAN_MS = 2 * 60_000;
/** So many sentences of its own Phoenix knows again. */
const HATIRLANAN = 4;

/** What the island shows of the talk; the agent's work it shows as always. */
/** A chat is named by what was first said in it, which may go on and on. */
const BASLIK_KELIMESI = 6;

function kisaBaslik(baslik: string): string {
  return baslik
    .replace(/[.!?…]+$/, "")
    .split(/\s+/)
    .slice(0, BASLIK_KELIMESI)
    .join(" ");
}

/** So long after the weather was told, "and tomorrow?" is asked of it. */
const HAVA_SURER_MS = 60_000;
/** So long after Phoenix asked when, a time is the answer. */
const NE_ZAMAN_SURER_MS = 30_000;
/** The same for whether to switch the computer on. */
const BILGISAYAR_SURER_MS = 30_000;
/** What Phoenix did itself so long before still belongs to what the user says. */
const YAPILAN_SURER_MS = 5 * 60_000;
/** A word that was begun before a card went is heard so long after it. */
const SOZ_YOLDA_MS = 4_000;
/** So long a card is answered without the name; a "yes" to a friend later on is none to it. */
const ADSIZ_YANIT_MS = 25_000;
/** What was added to work that goes on is shown so long; then what the work is at. */
const EKLENEN_MS = 3_000;

export type SesliHal =
  | { tur: "yok" }
  | { tur: "dinliyor" }
  /** It was understood so, and is on its way to the agent. */
  | { tur: "duydu"; metin: string }
  | { tur: "gitmedi"; neden: SorSorunu }
  /** Phoenix did it itself. */
  | { tur: "yapildi"; metin: string }
  | { tur: "mikrofon"; metin: string }
  | { tur: "konusuyor" };

type Kabuk = Pick<
  SesliKabuk,
  | "kulagiDinle"
  | "kulagaSoyle"
  | "hazirla"
  | "soyle"
  | "sus"
  | "sozeDevam"
  | "hemenYap"
  | "sesiDinle"
  | "cevabiGoster"
  | "dikteBaslat"
  | "dikteBitir"
>;

/** A permission the chat waits for. */
export interface SesliIzin {
  kimlik: string;
  is: IzinIsi;
  /** The button it is for, by the name its program gives it. */
  oge?: string | null;
  /** The user is told so before they answer. */
  riskli?: boolean;
  /** What it does may not be undone: only the user's hand gives it. */
  elle: boolean;
}

interface SesliGirdisi {
  /** Absent where Phoenix cannot be spoken to. */
  kabuk: Kabuk | undefined;
  sor: Pick<
    AdaSorDurumu,
    | "sor"
    | "devamEt"
    | "baskaProje"
    | "durdur"
    | "soru"
    | "yanit"
    | "sonuc"
    | "suruyor"
    | "isYapti"
    | "yaziliyor"
    | "yolda"
    | "sorun"
    | "yazildi"
    | "sorulan"
    | "cevapla"
    | "ajan"
    | "isDurumu"
    | "kullanilan"
    | "modeller"
    | "olacagi"
    | "modelDegistir"
    | "ayril"
    | "oncekineDon"
    | "klasoru"
  >;
  /** Answers beside the work what has nothing to do with it. */
  yan: Pick<YanSoru, "sor" | "durdur" | "kaldir" | "yolda" | "suruyor" | "sonuclar">;
  ayar: SesliAyari;
  /** The language of what Phoenix adds to the agent's words. */
  arayuzDili: Dil;
  paylasimdaGizle: boolean;
  izin?: SesliIzin | null;
  onIzin?: (karar: "allow_once" | "deny") => void;
  /** The user wants no question from now on, or wants to be asked again. */
  onSormadan?: (sormadan: boolean) => void;
  /** Whether that holds now. */
  sormaz?: boolean;
  /** The user wants the microphone off, and said so. */
  onMikrofonKapat?: () => void;
  /** Lets agents work in the windows of other programs; rejects where that cannot be. */
  onBilgisayarAc?: () => Promise<void>;
  simdi: () => number;
}

/** What is said again and again, and at once. */
const hazirSozler = (dil: SesliAyari["dil"]) => {
  const { buyur, cekilir, durdu, aciyorum } = KARSILIKLAR[dil];
  return [...buyur, ...cekilir, durdu, aciyorum, ...hazirTepkiler(dil)];
};

/** Where the user named a browser for all sites, a site is opened in that one. */
const secilenTarayicida = (istek: HemenIstek): HemenIstek => {
  const browser = kayitliTarayici();
  if (!browser || (istek.do !== "open" && istek.do !== "browse") || !istek.address) {
    return istek;
  }
  return istek.do === "browse" || programiDaVarMi(istek.address)
    ? { browser, ...istek }
    : { do: "browse", browser, address: istek.address };
};

/** What came of it, as the agent reads it; `null` for what is of no use to it. */
const neYapildi = (istek: HemenIstek, sonuc: HemenSonuc): string | null => {
  if (sonuc.told === "opened") {
    return `opened the program ${sonuc.name}`;
  }
  if (sonuc.told === "done" && "address" in istek && istek.address) {
    const nerede = istek.browser
      ? TARAYICI_ADI[istek.browser]
      : "the browser the system opens links in";
    return `opened ${istek.address} in ${nerede}`;
  }
  return null;
};

/** So much of what the user said before is told to whom they give the work. */
const ONCEKI_SOZ = 400;
/** The work is told by what was said before. */
const ONU_MU = /(?:^|\s)(?:bunu|şunu|onu|bunları|onları|bu|şu|it|this|that|them)(?=$|[\s,.])/i;

/** Told to whom the user named for a piece of work: it was not there as they spoke of it. */
const verileneYanina = (metin: string, onceki: string | null): string =>
  [
    "The user speaks with another agent through Phoenix and named you for this piece of work. The name in their words is yours: do all of it yourself and hand it to nobody.",
    onceki !== null && ONU_MU.test(metin)
      ? `Just before, they said: “${onceki.slice(0, ONCEKI_SOZ)}”`
      : "",
  ]
    .filter(Boolean)
    .join(" ");

/** What the agent is told beside the user's words; it knows nothing of what Phoenix does alone. */
const ajanaYanina = (yapilanlar: readonly string[], arkada: boolean): string | null => {
  const tarayici = kayitliTarayici();
  const sozler = [
    yapilanlar.length > 0 &&
      `A moment ago the user said this and Phoenix did it itself: ${yapilanlar.join("; ")}. It is open now: go on there, a site in that same tab, and do not open it again.`,
    arkada &&
      "They do not want their computer used for this. Do it behind, with files, commands and the web, as far as that goes. Answer [[computer]] again only where nothing of it can be done so.",
    tarayici && `The user wants websites in ${TARAYICI_ADI[tarayici]}, in no other browser.`,
  ].filter(Boolean);
  return sozler.length > 0 ? sozler.join(" ") : null;
};

/** Done without a word that would have to be heard. */
const sessizMi = (emir: AnlikEmir): boolean =>
  emir.tur === "kabuk" && emir.istek.do !== "battery" && emir.istek.do !== "weather";

/** Whether whom the user named is whom they speak with already. */
const ayniMi = (kim: YapacakOlan, kullanilan: Kullanilan): boolean =>
  kim.ajan === kullanilan.ajan && (kim.model === null || kim.model.id === kullanilan.model?.id);

const bildir = (hata: unknown) => {
  console.error("phoenix: speaking with the user failed", hata);
};

/**
 * Takes what the user says to the agent, and its answer back to them: aloud or in writing. Each
 * thing said to Phoenix begins with its name; only what it asks itself is answered without. A
 * permission is given by voice only while its card stands, and never one for what may not be
 * undone.
 */
export function useSesliSohbet({
  kabuk,
  sor,
  yan,
  ayar,
  arayuzDili,
  paylasimdaGizle,
  izin = null,
  onIzin,
  onSormadan,
  sormaz = false,
  onMikrofonKapat,
  onBilgisayarAc,
  simdi,
}: SesliGirdisi): {
  hal: SesliHal;
  /** It was sent away and not called since: the work goes on, and nobody wants to see it. */
  cekildi: boolean;
  /** A yes or a no to the permission would be heard now. */
  izniDinler: boolean;
  /** The turn that began with the voice still runs. */
  suruyor: boolean;
  sustur: () => void;
  /**
   * What is said from `true` to `false` is meant, name or none, and the microphone is on no longer
   * than that. `false` comes back where nothing can be heard.
   */
  basiliyken: (basili: boolean) => Promise<boolean>;
} {
  dildeKonus(ayar.dil);
  const [dinliyor, setDinliyor] = useState(false);
  const [konusuyor, setKonusuyor] = useState(false);
  /** What Phoenix did itself, for as long as it takes to read. */
  const [yapilan, setYapilan] = useState<string | null>(null);
  /** What was done last was to take the microphone away, or to give it back. */
  const [mikrofonda, setMikrofonda] = useState(false);
  const yapildi = useRef(0);
  /** The answer that is given aloud or in writing: which question, how much of it was given. */
  const [sozluBasladi, setSozlu] = useState(false);
  // The user may write on in the chat they spoke in, and what they write is answered there.
  const sozlu = sozluBasladi && (!sor.yazildi || sor.sorun !== null);
  const sozluMu = useRef(false);
  const verilen = useRef({ harf: 0, bitti: true });
  /** The first the agent says to that is still to come: it is said while it goes on working. */
  const ilkSoz = useRef(false);
  /** Phoenix said itself that it begins: what the agent says of that is not said again. */
  const basladiDendi = useRef(false);
  const tepkiSirasi = useRef<number | null>(null);
  const dilsiz = useRef(false);
  /** The agent's question the user hears now: its request, and the answers so far. */
  const cevaplanan = useRef<{ kimlik: string; cevaplar: Record<string, string> } | null>(null);
  const [soruSirasi, setSoruSirasi] = useState(0);
  /** What the ear takes without the name, for Phoenix asked something or was only called. */
  const adsiz = useRef<"open" | "ask" | null>(null);
  /** The name was all that was said; Phoenix answers to it and listens on. */
  const cagrildi = useRef(false);
  /** The card that stood as the user began to speak: a yes is for that one. */
  const cagrilanKart = useRef<string | null | undefined>(undefined);
  /** A sound and no word came after the name; it is waited for once more, and only once. */
  const bosSoz = useRef(false);
  /** What Phoenix was saying is held, and goes on once that small thing is done. */
  const surecek = useRef(false);
  /** Something is said, or is about to be. */
  const seste = useRef(false);
  /** The next wish begins another chat; until the user wants that, all go to one. */
  const yeniIstendi = useRef<boolean | YeniYer>(false);
  /** When the last card went: a yes said meanwhile was for it. */
  const izinGitti = useRef(Number.NEGATIVE_INFINITY);
  /** Somebody speaks over Phoenix, which holds its tongue until it is known what they say. */
  const sozuKesildi = useRef(false);
  /** What it said last, the newest first: they may still be on their way out. */
  const sonSoylenenler = useRef<readonly string[]>([]);
  /** It says goodbye, and that is nothing to look at. */
  const cekiliyor = useRef(false);
  const [cekildi, setCekildi] = useState(false);
  const uzakta = useRef(false);
  /** Its turn is not over, whatever it waits for. */
  const turVar = useRef(false);
  /** Whom the user heard last; what they say next goes on with that. */
  const sonKonusan = useRef<"is" | "yan">("is");
  /** So much of what came beside the work was dealt with; the rest is given unless sent away. */
  const yandan = useRef({ kac: 0, dilsiz: false, sordu: false });
  /** An answer from beside the work is what is being said. */
  const yandanSoyler = useRef(false);
  const karsilikSirasi = useRef(0);
  const sessizlik = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sonMs = useRef(Number.NEGATIVE_INFINITY);

  const duyulunca = useRef((_haber: KulakHaberi) => {});
  /** Phoenix asked something: what is said next needs no name. */
  const cevapBekle = useRef((_neyi: "open" | "ask") => {});
  /** Nothing is asked any more. */
  const cevapBekleme = useRef(() => {});
  const sohbetSec = useRef((_emir: SohbetEmri) => {});
  /** Says it; `false` when it cannot be said. */
  const seslendir = useRef(async (_metin: string): Promise<boolean> => false);
  const karsilikVer = useRef(async (_secenekler: readonly string[]) => false);
  const cekil = useRef((_isDurdu: boolean) => {});
  /** Whether what the user wants from now on is to be done unasked. */
  const sormadanYap = useRef((_sormadan: boolean) => {});
  const cevapVer = useRef((_metin: string) => {});
  const ajanaSor = useRef((_metin: string) => {});
  const iseSoyle = useRef((_metin: string, _ajana?: string) => {});
  const yanaSoyle = useRef((_metin: string) => {});
  /** The same for the work of a project, which begins a chat of its own. */
  const projeyeSoyle = useRef((_metin: string, _yer: true | YeniYer) => {});
  /** Tells the model, or has another one from now on. */
  const modelSoyle = useRef(async (_emir: ModelEmri) => {});
  /** The agent took what was said for the wish for another model. */
  const baskaModel = useRef((_soru: string, _adi: string) => {});
  /** Gives this one piece of work to whom the user named. */
  const verIsi = useRef((_metin: string, _kim: YapacakOlan) => {});
  /** The work that is spoken of is another's than whom the user speaks with. */
  const baskasinda = useRef(false);
  /** Whether there is something to say to it. */
  const bekletme = useRef((_metin: string): boolean => false);
  /** Does it, or hands on to the agent what was said. */
  const hemenYap = useRef(async (_emir: AnlikEmir, _soz: string) => {});
  /** Tells the weather, or asks for the place; what nobody there knows is for the agent. */
  const havaSoyle = useRef(async (_soru: HavaSorusu, _soz: string) => {});
  /** The last thing said was about the weather; `soruldu`: Phoenix waits for the place. */
  const sonHava = useRef<{ soru: HavaSorusu; anMs: number; soruldu: boolean } | null>(null);
  /** What a reminder is for that Phoenix just asked the time of. */
  const zamaniSorulan = useRef<{ ne: string; anMs: number } | null>(null);
  /** What Phoenix did itself, for the agent to know; the newest last. */
  const kendiYaptigi = useRef<readonly { ne: string; anMs: number }[]>([]);
  /** What of it went along with which words: they may have to be sent again. */
  const verilenNot = useRef<{ metin: string; yapilanlar: readonly string[] } | null>(null);
  const yaninaAl = useRef((_metin: string): string | null => null);
  /** The wish for which Phoenix asked whether to switch the computer on. */
  const bilgisayarIster = useRef<{ metin: string; anMs: number; yandan: boolean } | null>(null);
  /**
   * The wish it was switched on for, or that is to be done without: where that was of no use, it is
   * not tried again and again.
   */
  const denendi = useRef<{ metin: string; arkada: boolean } | null>(null);
  const arkadaKalsin = useRef<string | null>(null);
  /** What the user wants needs the windows of other programs, and that is switched off. */
  const bilgisayarGerek = useRef((_soru: string, _yandan: boolean) => {});
  const bilgisayariAc = useRef((_soru: string, _yandan: boolean, _soyle: boolean) => {});
  const bilgisayarSaati = useRef<ReturnType<typeof setTimeout>>(undefined);
  const hatirlaticiKur = useRef((_ne: string | null, _zaman: Zaman) => {});
  const hatirlat = useRef((_emir: HatirlatmaEmri) => {});
  /** Shows what was done, and says it where that is of use; `sorar`: it is a question. */
  const yaptim = useRef((_gorunen: string, _soylenen: string | null, _sorar = false) => {});
  const guncel = useRef({ sor, yan, ayar, izin, onIzin, sormaz });
  const onMikrofon = useRef(onMikrofonKapat);
  const hatirlaticilar = useHatirlatici(simdi, ({ ne, anMs }: Hatirlatma) => {
    const metin = geldiSozu(ne, anaDil(ayar.dil));
    // Whoever is not at the computer now finds it there later.
    const cevap = { question: "Phoenix", text: metin, is_whole: true, asks: true };
    kabuk?.cevabiGoster(cevap, paylasimdaGizle).catch(bildir);
    const gecikti = simdi() - anMs > GEC_KALAN_MS;
    if (ayar.acik && ayar.cevap === "sesli" && !gecikti) {
      seslendir.current(metin).catch(bildir);
    }
  });
  useEffect(() => {
    guncel.current = { sor, yan, ayar, izin, onIzin, sormaz };
    onMikrofon.current = onMikrofonKapat;
    cevapBekle.current = (neyi) => {
      if (!ayar.acik || ayar.mikrofonKapali) {
        return;
      }
      adsiz.current = neyi;
      setDinliyor(true);
      kabuk?.kulagaSoyle(neyi).catch(bildir);
    };
    cevapBekleme.current = () => {
      if (adsiz.current !== null) {
        adsiz.current = null;
        setDinliyor(false);
        kabuk?.kulagaSoyle("forget").catch(bildir);
      }
    };
    seslendir.current = async (metin) => {
      clearTimeout(sessizlik.current);
      seste.current = true;
      yandanSoyler.current = false;
      sonSoylenenler.current = [metin, ...sonSoylenenler.current].slice(0, HATIRLANAN);
      const soylenir = (await kabuk?.soyle(metin, ayar.ses, ayar.dil)) ?? false;
      if (!soylenir) {
        seste.current = false;
      }
      return soylenir;
    };
    karsilikVer.current = (secenekler) => {
      karsilikSirasi.current += 1;
      return seslendir.current(secenekler[karsilikSirasi.current % secenekler.length] ?? "");
    };
    cekil.current = (isDurdu) => {
      // What is still to come of the answer stands in the chat.
      verilen.current = { ...verilen.current, bitti: true };
      dilsiz.current = true;
      yandan.current = { ...yandan.current, dilsiz: true, sordu: false };
      cevaplanan.current = null;
      cekiliyor.current = true;
      uzakta.current = true;
      setCekildi(true);
      clearTimeout(sessizlik.current);
      cevapBekleme.current();
      if (ayar.cevap === "sesli") {
        const soylenir = isDurdu
          ? seslendir.current(KARSILIKLAR[ayar.dil].durdu)
          : karsilikVer.current(KARSILIKLAR[ayar.dil].cekilir);
        soylenir.catch(bildir);
      }
    };
    sormadanYap.current = (sormadan) => {
      const { sormam, sorarim, elinle } = KARSILIKLAR[ayar.dil];
      onSormadan?.(sormadan);
      if (sormadan && izin && !izin.elle) {
        onIzin?.("allow_once");
      }
      const soz = sormadan ? sormam : sorarim;
      yaptim.current(soz, sormadan && izin?.elle ? `${soz} ${elinle}` : soz);
    };
    yaptim.current = (gorunen, soylenen, sorar = false) => {
      setYapilan(gorunen);
      setMikrofonda(false);
      yapildi.current = simdi();
      if (sorar) {
        cevapBekle.current("open");
      }
      if (surecek.current) {
        // The user sees it done, and hears the rest of what Phoenix was saying.
        surecek.current = false;
        kabuk?.sozeDevam().catch(bildir);
      } else if (soylenen !== null && ayar.cevap === "sesli") {
        seslendir.current(soylenen).catch(bildir);
      }
    };
    havaSoyle.current = async (soru, metin) => {
      const an = new Date(simdi());
      const yer = soru.yer ?? kayitliSehir();
      const sonra = kacGunSonra(soru.gun, an);
      if (sonra === null) {
        ajanaSor.current(metin);
        return;
      }
      if (yer === null) {
        const { hangiSehir } = KARSILIKLAR[ayar.dil];
        yaptim.current(hangiSehir, hangiSehir, true);
        sonHava.current = { soru, anMs: simdi(), soruldu: true };
        return;
      }
      bekletme.current(metin);
      const sonuc = await kabuk
        ?.hemenYap({
          do: "weather",
          place: yer,
          language: anaDil(ayar.dil),
          date: gunun(an, sonra),
        })
        .catch((hata: unknown) => bildir(hata));
      if (sonuc?.told !== "weather") {
        ajanaSor.current(metin);
        return;
      }
      clearTimeout(sessizlik.current);
      sehriKaydet(yer);
      sonHava.current = { soru: { ...soru, yer }, anMs: simdi(), soruldu: false };
      const soz = (yaziyla: boolean) =>
        havaSozu(sonuc, { yagis: soru.yagis, sonra, an }, anaDil(ayar.dil), yaziyla);
      yaptim.current(soz(false), soz(true));
    };
    hatirlaticiKur.current = (ne, zaman) => {
      const an = new Date(simdi());
      const biri = { ne, anMs: aniBul(zaman, an) };
      hatirlaticilar.kur(biri);
      const soz = (yaziyla: boolean) => kurulduSozu(biri, an, anaDil(ayar.dil), yaziyla);
      yaptim.current(soz(false), soz(true));
    };
    hatirlat.current = (emir) => {
      const { neZaman, hatirlatmaz } = KARSILIKLAR[ayar.dil];
      if (emir.tur === "kur") {
        hatirlaticiKur.current(emir.ne, emir.zaman);
      } else if (emir.tur === "ne_zaman") {
        yaptim.current(neZaman, neZaman, true);
        zamaniSorulan.current = { ne: emir.ne, anMs: simdi() };
      } else if (emir.tur === "iptal") {
        const soz = hatirlatmaz(hatirlaticilar.iptal() > 0);
        yaptim.current(soz, soz);
      } else {
        const an = new Date(simdi());
        const soz = (yaziyla: boolean) =>
          hangileriSozu(hatirlaticilar.kurulular(), an, anaDil(ayar.dil), yaziyla);
        yaptim.current(soz(false), soz(true));
      }
    };
    hemenYap.current = async (emir, metin) => {
      if (emir.tur === "hatirlatma") {
        hatirlat.current(emir.emir);
        return;
      }
      if (emir.tur === "hava") {
        await havaSoyle.current(emir.soru, metin);
        return;
      }
      if (emir.tur === "tarayici") {
        tarayiciyiKaydet(emir.tarayici);
        const soz = KARSILIKLAR[ayar.dil].tarayicida(TARAYICI_ADI[emir.tarayici]);
        yaptim.current(soz, soz);
        return;
      }
      if (emir.tur !== "kabuk") {
        const an = new Date(simdi());
        yaptim.current(
          saatYazisi(emir.tur, an, arayuzDili),
          (emir.tur === "saat" ? saatSozu : tarihSozu)(an, ayar.dil),
        );
        return;
      }
      const istek = secilenTarayicida(emir.istek);
      const m = ceviriler[arayuzDili].anlik;
      const soz = KARSILIKLAR[ayar.dil];
      await kabuk
        ?.hemenYap(istek)
        .then((sonuc) => {
          const ne = neYapildi(istek, sonuc);
          if (ne) {
            const yeni = { ne: `“${metin}”: ${ne}`, anMs: simdi() };
            kendiYaptigi.current = [...kendiYaptigi.current, yeni].slice(-HATIRLANAN);
          }
          const yazi = anlikYazisi(istek, sonuc, m);
          if (yazi !== null) {
            yaptim.current(yazi, anlikSesi(istek, sonuc, soz));
          } else {
            ajanaSor.current(metin);
          }
        })
        .catch((hata: unknown) => {
          bildir(hata);
          ajanaSor.current(metin);
        });
    };
    const modelSozu = ({ ajan, ad, caba }: Kullanilan) => {
      const m = secimCevirileri[ayar.dil];
      return [
        adiSesli(ad ?? AJAN_ADLARI[ajan].ad, ayar.dil),
        caba && cabaAdi(m, ajan, caba).toLocaleLowerCase(ayar.dil),
      ] as const;
    };
    const modelYazisi = (biri: Kullanilan) => ajanModelVeCaba(secimCevirileri[arayuzDili], biri);
    modelSoyle.current = async (emir) => {
      const { suAnki, modelOldu, modelYok, modelOlmadi, modelCalisiyor } = KARSILIKLAR[ayar.dil];
      if (emir.tur === "hangi") {
        yaptim.current(modelYazisi(sor.kullanilan), suAnki(...modelSozu(sor.kullanilan)));
        return;
      }
      if (emir.tur === "yok") {
        yaptim.current(modelYok, modelYok);
        return;
      }
      const sonuc = await sor.modelDegistir(
        emir.tur === "caba" ? { caba: emir.caba } : { ...emir },
      );
      if (sonuc.tur !== "oldu") {
        const neden = sonuc.tur === "calisiyor" ? modelCalisiyor : modelOlmadi;
        yaptim.current(neden, neden);
        return;
      }
      baskasinda.current = false;
      yandan.current = { ...yandan.current, sordu: false };
      sonKonusan.current = "is";
      if (emir.kalan === "") {
        const soz = modelOldu(...modelSozu(sonuc.kullanilan));
        yaptim.current(modelYazisi(sonuc.kullanilan), soz);
      } else {
        iseSoyle.current(emir.kalan);
      }
    };
    baskaModel.current = (soru, adi) => {
      // Only the user changes it: nothing an agent has read does.
      const emir = modelAnilirMi(soru, sor.modeller)
        ? anlasilanModel(adi, sor.modeller, sor.kullanilan.ajan)
        : ({ tur: "yok" } as const);
      modelSoyle.current(emir).catch(bildir);
    };
    verIsi.current = (metin, kim) => {
      const { oYapacak } = KARSILIKLAR[ayar.dil];
      const ad = projeIstegi(metin)?.ad;
      const klasor = (ad ? sor.baskaProje(ad)?.klasor : undefined) ?? sor.klasoru() ?? undefined;
      const onceki = sor.soru;
      if (!baskasinda.current) {
        sor.ayril();
      }
      baskasinda.current = true;
      yeniIstendi.current = { ...(klasor !== undefined && { klasor }), kim };
      yandan.current = { ...yandan.current, sordu: false };
      iseSoyle.current(metin, verileneYanina(metin, onceki));
      clearTimeout(sessizlik.current);
      basladiDendi.current = true;
      const olacak = sor.olacagi(kim);
      const [adi] = modelSozu(kim.model ? olacak : { ...olacak, ad: null });
      yaptim.current(modelYazisi(olacak), oYapacak(adi));
    };
    sohbetSec.current = (emir) => {
      const soz = KARSILIKLAR[ayar.dil];
      baskasinda.current = false;
      yeniIstendi.current = emir.tur === "yeni";
      sonKonusan.current = "is";
      yandan.current = { ...yandan.current, sordu: false };
      const baslik = emir.tur === "devam" ? sor.devamEt(emir.ad) : null;
      if (emir.tur === "devam" && baslik === null) {
        yaptim.current(soz.sohbetYok, soz.sohbetYok);
      } else if (emir.kalan !== "") {
        iseSoyle.current(emir.kalan);
      } else {
        const karsilik = baslik === null ? soz.yeniSohbet : soz.devam(kisaBaslik(baslik));
        yaptim.current(karsilik, karsilik, baslik === null);
      }
    };
    bekletme.current = (metin) => {
      clearTimeout(sessizlik.current);
      const secenekler = tepkiler(metin, ayar.dil);
      if (ayar.cevap !== "sesli" || secenekler === null) {
        return false;
      }
      // Not the same first one each time Phoenix is started.
      const sira = tepkiSirasi.current ?? simdi();
      tepkiSirasi.current = sira + 1;
      sessizlik.current = setTimeout(() => {
        seslendir.current(secenekler[sira % secenekler.length] ?? "").catch(bildir);
      }, SESSIZ_MS);
      return true;
    };
    ajanaSor.current = (metin) => {
      if (surecek.current) {
        // It was no small thing after all.
        surecek.current = false;
        kabuk?.sus().catch(bildir);
      }
      const { sordu } = yandan.current;
      yandan.current = { ...yandan.current, sordu: false };
      const eskidi = simdi() - sonMs.current > SURER_MS;
      // What it is about cannot always be told by the words: the agent beside hands it over then.
      if (baskasinda.current && !turVar.current && (eskidi || !yapilaninMi(metin))) {
        // That work is done; they speak on with whom they spoke before.
        baskasinda.current = false;
        sor.oncekineDon();
        iseSoyle.current(metin);
        return;
      }
      const yana = sordu || (turVar.current ? !iseEkMi(metin) : sonKonusan.current === "yan");
      if (!yana || yeniIstendi.current || (eskidi && !turVar.current)) {
        iseSoyle.current(metin);
        return;
      }
      yanaSoyle.current(metin);
      yandan.current = { ...yandan.current, dilsiz: false };
      sonMs.current = simdi();
      bekletme.current(metin);
    };
    yaninaAl.current = (metin) => {
      const yeniler = kendiYaptigi.current
        .filter(({ anMs }) => simdi() - anMs < YAPILAN_SURER_MS)
        .map(({ ne }) => ne);
      const onceki = verilenNot.current?.metin === metin ? verilenNot.current.yapilanlar : [];
      const yapilanlar = [...onceki, ...yeniler];
      kendiYaptigi.current = [];
      verilenNot.current = { metin, yapilanlar };
      const arkada = arkadaKalsin.current === metin;
      arkadaKalsin.current = null;
      return ajanaYanina(yapilanlar, arkada);
    };
    yanaSoyle.current = (metin) => {
      const durumu = sor.suruyor ? sor.isDurumu() : null;
      const yanina = [yaninaAl.current(metin), durumu].filter(Boolean).join(" ") || null;
      if (yanina === null) {
        yan.sor(metin);
      } else {
        yan.sor(metin, yanina);
      }
    };
    iseSoyle.current = (metin, ajana) => {
      const arayaSoyledi = turVar.current && !yeniIstendi.current;
      const yanina = [ajana, yaninaAl.current(metin)].filter(Boolean).join(" ") || null;
      if (yanina === null) {
        sor.sor(metin, yeniIstendi.current);
      } else {
        sor.sor(metin, yeniIstendi.current, yanina);
      }
      yeniIstendi.current = false;
      verilen.current = { harf: 0, bitti: false };
      ilkSoz.current = true;
      dilsiz.current = false;
      sonKonusan.current = "is";
      sonMs.current = simdi();
      sozluMu.current = true;
      setSozlu(true);
      clearTimeout(sessizlik.current);
      // Whoever adds something to work that goes on knows that it goes on.
      basladiDendi.current = !arayaSoyledi && bekletme.current(metin);
    };
    bilgisayariAc.current = (metin, yandan, soyle) => {
      const { bilgisayarAcildi, bilgisayarAcilmadi } = KARSILIKLAR[ayar.dil];
      denendi.current = { metin, arkada: false };
      (onBilgisayarAc?.() ?? Promise.reject(new Error("the setting cannot be changed here")))
        .then(() => {
          // Codex takes tools only as a chat begins.
          const yeniden = sor.ajan === "codex";
          if (yandan && !yeniden) {
            yanaSoyle.current(metin);
          } else {
            yeniIstendi.current = yeniden;
            iseSoyle.current(metin);
          }
          if (soyle) {
            clearTimeout(sessizlik.current);
            yaptim.current(bilgisayarAcildi, bilgisayarAcildi);
          }
        })
        .catch((hata: unknown) => {
          bildir(hata);
          yaptim.current(bilgisayarAcilmadi, bilgisayarAcilmadi);
        });
    };
    bilgisayarGerek.current = (metin, yandan) => {
      const { bilgisayarAcayimMi, bilgisayarAcilmadi, arkadaOlmaz } = KARSILIKLAR[ayar.dil];
      clearTimeout(sessizlik.current);
      if (denendi.current?.metin === metin) {
        const soz = denendi.current.arkada ? arkadaOlmaz : bilgisayarAcilmadi;
        denendi.current = null;
        yaptim.current(soz, soz);
        return;
      }
      if (ayar.sormadan) {
        // They said what they want a moment ago, and want no question for that.
        bilgisayariAc.current(metin, yandan, true);
        return;
      }
      bilgisayarIster.current = { metin, anMs: simdi(), yandan };
      cevapBekle.current("ask");
      bilgisayarSaati.current = setTimeout(() => {
        // Nobody answered: what is said from now on is not for it.
        if (bilgisayarIster.current) {
          bilgisayarIster.current = null;
          cevapBekleme.current();
        }
      }, BILGISAYAR_SURER_MS);
      const goster = () => {
        const cevap = { question: metin, text: bilgisayarAcayimMi, is_whole: true, asks: true };
        kabuk?.cevabiGoster(cevap, paylasimdaGizle).catch(bildir);
      };
      if (ayar.cevap === "yazi" || dilsiz.current) {
        goster();
        return;
      }
      seslendir
        .current(bilgisayarAcayimMi)
        .then((soylenir) => soylenir || goster())
        .catch(bildir);
    };
    projeyeSoyle.current = (metin, yer) => {
      yeniIstendi.current = yer;
      yandan.current = { ...yandan.current, sordu: false };
      iseSoyle.current(metin);
    };
    cevapVer.current = (metin) => {
      const { sorulan } = sor;
      const biri = sorulan?.questions[soruSirasi];
      if (!sorulan || !biri || cevaplanan.current?.kimlik !== sorulan.request_id) {
        return;
      }
      const cevaplar = {
        ...cevaplanan.current.cevaplar,
        [biri.question]: soylenenCevap(biri, metin),
      };
      cevaplanan.current = { ...cevaplanan.current, cevaplar };
      if (soruSirasi + 1 < sorulan.questions.length) {
        setSoruSirasi(soruSirasi + 1);
      } else {
        cevaplanan.current = null;
        sor.cevapla(sorulan, cevaplar);
      }
    };
  });

  useEffect(() => {
    if (!kabuk) {
      return;
    }
    const geriGel = () => {
      uzakta.current = false;
      setCekildi(false);
    };
    /** Takes it as the answer to the question that stands; `false` where it is none. */
    const yanitla = (metin: string, isimsiz = false): boolean => {
      const { izin, onIzin, ayar } = guncel.current;
      if (sozluMu.current && izin && isimsiz && topluOnay(metin, true)) {
        sormadanYap.current(true);
        return true;
      }
      const karar = sozluMu.current && izin ? izinYaniti(metin, isimsiz) : null;
      if (izin && karar) {
        if (izin.elle && karar === "allow_once") {
          return false;
        }
        const baskasina =
          cagrilanKart.current !== undefined && cagrilanKart.current !== izin.kimlik;
        // Another card took its place while they said it: a yes is not for that one.
        if (karar === "deny" || !baskasina) {
          onIzin?.(karar);
        }
        return true;
      }
      const istenen = bilgisayarIster.current;
      const vazgecti = istenen !== null && vazgecMi(metin);
      const acilsin =
        istenen && simdi() - istenen.anMs < BILGISAYAR_SURER_MS ? acYaniti(metin, isimsiz) : null;
      if (!istenen || !(acilsin || vazgecti)) {
        return false;
      }
      bilgisayarIster.current = null;
      cevapBekleme.current();
      const { arkadaYapiyorum, vazgecildi } = KARSILIKLAR[ayar.dil];
      if (vazgecti) {
        yaptim.current(vazgecildi, vazgecildi);
      } else if (acilsin === "deny") {
        denendi.current = { metin: istenen.metin, arkada: true };
        arkadaKalsin.current = istenen.metin;
        (istenen.yandan ? yanaSoyle : iseSoyle).current(istenen.metin);
        clearTimeout(sessizlik.current);
        yaptim.current(arkadaYapiyorum, arkadaYapiyorum);
      } else {
        bilgisayariAc.current(istenen.metin, istenen.yandan, false);
      }
      return true;
    };
    duyulunca.current = (duyulan) => {
      if (duyulan.told === "so_far") {
        const kendisi = sozuKesildi.current && kendiSozuMu(duyulan.text, sonSoylenenler.current);
        const durur = turVar.current && durMu(duyulan.text);
        if (!duyulan.nameless && !kendisi && (durur || bittiMi(duyulan.text))) {
          kabuk.kulagaSoyle("take").catch(bildir);
        }
        return;
      }
      const haber =
        duyulan.told === "wants" && sozuKesildi.current
          ? { ...duyulan, text: sonSoylenenler.current.reduce(kendiSozsuz, duyulan.text) }
          : duyulan;
      const { sor, yan, ayar, izin } = guncel.current;
      const sesle = ayar.cevap === "sesli";
      if (haber.told === "over") {
        sozuKesildi.current = true;
        cagrilanKart.current = izin?.kimlik ?? null;
        setDinliyor(true);
        return;
      }
      const kesti = sozuKesildi.current;
      const kendisi =
        haber.told === "wants" && kesti && kendiSozuMu(haber.text, sonSoylenenler.current);
      const baskasina = haber.told === "wants" && haber.nameless === true;
      if (haber.told === "nobody" || haber.told === "idle" || kendisi || baskasina) {
        sozuKesildi.current = false;
        cagrilanKart.current = undefined;
        if (baskasina && !kendisi && yanitla(haber.text, true)) {
          if (kesti) {
            kabuk.sus().catch(bildir);
          }
          return;
        }
        // The question stands on, whoever they spoke to.
        setDinliyor(adsiz.current !== null && !seste.current);
        if (kesti) {
          kabuk.sozeDevam().catch(bildir);
        }
        return;
      }
      if (haber.told === "called") {
        setYapilan(null);
        cagrilanKart.current = izin?.kimlik ?? null;
        cekiliyor.current = false;
        geriGel();
        setDinliyor(true);
        return;
      }
      if (haber.told === "waits" || haber.told === "wants") {
        geriGel();
      }
      sozuKesildi.current = false;
      setYapilan(null);
      cagrildi.current = false;
      if (adsiz.current === "open" || haber.told === "deaf") {
        adsiz.current = null;
      }
      const emirler = haber.told === "wants" ? anlikEmirler(haber.text) : null;
      const soruldu =
        yandan.current.sordu || sor.yanit.trim().endsWith("?") || sor.sorulan !== null;
      // To a question of the agent's, a program's name is an answer.
      const ad = emirler?.some(({ emir }) => emir.tur === "kabuk" && emir.istek.do === "open");
      const anlik = emirler && !(ad && soruldu) ? emirler : null;
      surecek.current = kesti && (anlik?.every(({ emir }) => sessizMi(emir)) ?? false);
      if (kesti && !surecek.current) {
        kabuk.sus().catch(bildir);
      }
      setDinliyor(haber.told === "waits" || adsiz.current !== null);
      cekiliyor.current = false;
      if (haber.told === "ready" && sesle) {
        kabuk.hazirla(hazirSozler(ayar.dil), ayar.ses, ayar.dil).catch(bildir);
      }
      if (haber.told === "waits") {
        // The ear listens on by itself.
        cagrildi.current = true;
        bosSoz.current = false;
        if (sesle) {
          karsilikVer.current(KARSILIKLAR[ayar.dil].buyur).catch(bildir);
        }
      }
      if (haber.told === "wants" && mikrofonKapatMi(haber.text)) {
        const { mikrofonKapandi } = KARSILIKLAR[ayar.dil];
        yaptim.current(mikrofonKapandi, mikrofonKapandi);
        onMikrofon.current?.();
        return;
      }
      if (haber.told !== "wants") {
        cagrilanKart.current = haber.told === "waits" ? (izin?.kimlik ?? null) : undefined;
        return;
      }
      const toplu = topluOnay(haber.text);
      if (toplu || (guncel.current.sormaz && yineSorMu(haber.text))) {
        cagrilanKart.current = undefined;
        sormadanYap.current(toplu !== null);
        if (toplu === "ve_is") {
          ajanaSor.current(haber.text);
        }
        return;
      }
      // While a card stands, a no is said of the card; only a plain "stop" ends the work.
      const kartaMi = sozluMu.current && izin !== null && !isiDurdurMu(haber.text);
      const yanitlandi = kartaMi && yanitla(haber.text);
      cagrilanKart.current = undefined;
      if (yanitlandi) {
        return;
      }
      // Over an answer from beside the work, "enough" is said of that answer.
      if (kesti && yandanSoyler.current && susMu(haber.text)) {
        return;
      }
      if (turVar.current && durMu(haber.text) && !(kesti && yeterMi(haber.text))) {
        sor.durdur();
        yan.durdur();
        cekil.current(true);
        return;
      }
      const yerine = turVar.current ? durVeSonra(haber.text) : null;
      if (yerine !== null) {
        sor.durdur();
        yan.durdur();
        iseSoyle.current(yerine);
        return;
      }
      // Where the agent asked something, "stop" is an answer to it.
      if (kesti && !soruldu && !izin && susMu(haber.text)) {
        // It is said in the chat; the work goes on.
        verilen.current = { ...verilen.current, bitti: true };
        dilsiz.current = true;
        return;
      }
      if (bilgisayarIster.current && yanitla(haber.text)) {
        return;
      }
      if (cekilMi(haber.text) || (!soruldu && durMu(haber.text))) {
        cekil.current(false);
        return;
      }
      if (sozluMu.current && sor.sorulan) {
        cevapVer.current(haber.text);
        return;
      }
      if (yanitla(haber.text)) {
        return;
      }
      if (bilgisayarIster.current) {
        // They want something else instead.
        bilgisayarIster.current = null;
        cevapBekleme.current();
      }
      if (!soruldu && !izin && bosSozMu(haber.text)) {
        // They may still be about to say it.
        if (!bosSoz.current) {
          bosSoz.current = true;
          cevapBekle.current("open");
        }
        return;
      }
      bosSoz.current = false;
      if (
        !izin &&
        simdi() - izinGitti.current < SOZ_YOLDA_MS &&
        izinYaniti(haber.text) === "allow_once"
      ) {
        return;
      }
      const karar = sozluMu.current && izin ? izinYaniti(haber.text) : null;
      if (izin?.elle && karar) {
        if (sesle && !dilsiz.current) {
          seslendir.current(KARSILIKLAR[ayar.dil].elinle).catch(bildir);
        }
        return;
      }
      // It was said to Phoenix, but is neither an answer nor a wish.
      if (sozluMu.current && izin && !izin.elle && !anlik && beklemeTuru(haber.text) === null) {
        if (sesle && !dilsiz.current) {
          seslendir.current(KARSILIKLAR[ayar.dil].anlamadim).catch(bildir);
        }
        return;
      }
      if (!soruldu && turVar.current && sonKonusan.current === "yan" && sonSozMu(haber.text)) {
        return;
      }
      const sorulan = zamaniSorulan.current;
      zamaniSorulan.current = null;
      const zaman =
        sorulan && simdi() - sorulan.anMs < NE_ZAMAN_SURER_MS ? neZamanCevabi(haber.text) : null;
      if (sorulan && zaman) {
        hatirlaticiKur.current(sorulan.ne, zaman);
        return;
      }
      const onceki = sonHava.current;
      sonHava.current = null;
      const havadan = onceki !== null && simdi() - onceki.anMs < HAVA_SURER_MS;
      const ek = havadan ? havaEki(haber.text, onceki.soru, onceki.soruldu) : null;
      if (ek) {
        havaSoyle.current(ek, haber.text).catch(bildir);
        return;
      }
      const modelden = modelEmri(haber.text, sor.modeller, sor.kullanilan.ajan);
      if (modelden) {
        modelSoyle.current(modelden).catch(bildir);
        return;
      }
      const istenen = yapacakOlan(haber.text, sor.modeller, sor.kullanilan.ajan);
      if (istenen && !ayniMi(istenen, sor.kullanilan)) {
        verIsi.current(istenen.metin, istenen);
        return;
      }
      const sohbet = sohbetEmri(haber.text);
      // While it works, "go on with this" is said of the work.
      if (sohbet && !(turVar.current && sohbet.tur === "devam" && sohbet.ad === null)) {
        sohbetSec.current(sohbet);
        return;
      }
      if (anlik) {
        anlik
          .reduce(
            (once, { emir, soz }) => once.then(() => hemenYap.current(emir, soz)),
            Promise.resolve(),
          )
          .catch(bildir);
        return;
      }
      const proje = soruldu ? null : projeIstegi(haber.text);
      const yer = proje && (proje.ad === null || sor.baskaProje(proje.ad));
      if (yer) {
        projeyeSoyle.current(haber.text, yer);
      } else {
        ajanaSor.current(istenen?.metin ?? haber.text);
      }
      // The agent stands still until then, and the user may not see why.
      if (izin?.elle && sesle) {
        clearTimeout(sessizlik.current);
        seslendir.current(KARSILIKLAR[ayar.dil].elinle).catch(bildir);
      }
    };
    kabuk.kulagiDinle((duyulan) => duyulunca.current(duyulan)).catch(bildir);
    kabuk
      .sesiDinle(({ told }: SesHaberi) => {
        setKonusuyor(told === "speaking" && !cekiliyor.current);
        seste.current = told === "speaking";
        if (told === "mute") {
          dilsiz.current = true;
        }
        if (told === "speaking" && !cagrildi.current && adsiz.current !== "ask") {
          setDinliyor(false);
        }
        if (told !== "speaking" && !sozuKesildi.current) {
          // Whoever is waited for is heard from now on; the ear does so by itself.
          setDinliyor(cagrildi.current || adsiz.current !== null);
        }
      })
      .catch(bildir);
    return () => {
      clearTimeout(sessizlik.current);
      clearTimeout(bilgisayarSaati.current);
    };
  }, [kabuk, simdi]);

  // The ear says that it is ready only once; another voice has to learn them anew.
  useEffect(() => {
    if (kabuk && ayar.acik && ayar.cevap === "sesli") {
      kabuk.hazirla(hazirSozler(ayar.dil), ayar.ses, ayar.dil).catch(bildir);
    }
  }, [kabuk, ayar.acik, ayar.cevap, ayar.ses, ayar.dil]);

  const { mikrofonKapali } = ayar;
  const oncekiMikrofon = useRef(mikrofonKapali);
  useEffect(() => {
    if (oncekiMikrofon.current === mikrofonKapali) {
      return;
    }
    oncekiMikrofon.current = mikrofonKapali;
    const { kapandi, acildi } = ceviriler[arayuzDili].mikrofon;
    setYapilan(mikrofonKapali ? kapandi : acildi);
    setMikrofonda(true);
    yapildi.current = simdi();
    if (mikrofonKapali) {
      if (sozuKesildi.current) {
        // Whoever spoke over Phoenix will not be heard to the end; it would wait for that forever.
        sozuKesildi.current = false;
        kabuk?.sozeDevam().catch(bildir);
      }
      // Nobody is heard, so nobody is waited for.
      adsiz.current = null;
      cagrildi.current = false;
      setDinliyor(false);
    }
  }, [kabuk, mikrofonKapali, arayuzDili, simdi]);

  const { soru, yanit: yazilan, sonuc, isYapti, suruyor, yaziliyor, yolda, sorun, sorulan } = sor;
  const siradaki = sozlu ? sorulan?.questions[soruSirasi] : undefined;
  const sorusu = siradaki
    ? [
        siradaki.question,
        siradaki.options.length > 0 ? ceviriler[arayuzDili].secenekler : "",
        ...siradaki.options.map(({ label }) => `- ${label}`),
      ]
        .filter(Boolean)
        .join("\n")
    : null;
  const sorulanKimlik = sorulan?.request_id ?? null;
  const yaziyla = ayar.cevap === "yazi";
  const gitmedi = sozlu && sorun !== null;
  useEffect(() => {
    if (gitmedi) {
      clearTimeout(sessizlik.current);
      const zaman = setTimeout(() => {
        sozluMu.current = false;
        setSozlu(false);
      }, SORUN_MS);
      return () => clearTimeout(zaman);
    }
  }, [gitmedi]);
  const yanSurer = yan.yolda !== null || yan.suruyor;
  const surer = sozlu && ((sorun === null && (yolda || suruyor)) || yanSurer);
  const yandanGelen = yan.sonuclar;
  useEffect(() => {
    const yeniler = yandanGelen.slice(yandan.current.kac);
    yandan.current = { ...yandan.current, kac: yandanGelen.length };
    if (!kabuk || yeniler.length === 0) {
      return;
    }
    if (yandanGelen.every(({ tur }) => tur !== "cevap" && tur !== "bilgisayar")) {
      guncel.current.yan.kaldir();
    }
    for (const sonuc of yeniler) {
      clearTimeout(sessizlik.current);
      if (sonuc.tur === "ise") {
        iseSoyle.current(sonuc.soru);
      } else if (sonuc.tur === "bilgisayar" && !yandan.current.dilsiz) {
        bilgisayarGerek.current(sonuc.soru, true);
      } else if (sonuc.tur === "proje") {
        projeyeSoyle.current(sonuc.soru, true);
      } else if (sonuc.tur === "cevap" && !yandan.current.dilsiz) {
        const { soru: question, metin: text } = sonuc;
        const yaz = () => {
          const cevap = { question, text, is_whole: true, asks: false };
          kabuk.cevabiGoster(cevap, paylasimdaGizle).catch(bildir);
        };
        sonMs.current = simdi();
        sonKonusan.current = "yan";
        const sordu = text.endsWith("?");
        yandan.current = { ...yandan.current, sordu };
        if (sordu) {
          cevapBekle.current("open");
        }
        if (yaziyla) {
          yaz();
          continue;
        }
        seslendir
          .current(text)
          .then((soylenir) => soylenir || yaz())
          .catch(bildir);
        yandanSoyler.current = true;
      }
    }
  }, [kabuk, yandanGelen, yaziyla, paylasimdaGizle, simdi]);
  useEffect(() => {
    const { harf, bitti: verildi } = verilen.current;
    if (!kabuk || !sozlu || yolda || verildi || soru === null) {
      return;
    }
    const bitti = !suruyor;
    if (bitti) {
      sonKonusan.current = "is";
    }
    const sonSozu = yazilan.slice(sonuc);
    sonMs.current = simdi();
    const isaretli = sonSozu.trimStart().startsWith("[[");
    if (isaretli && !bitti) {
      return;
    }
    if (isaretli && sonSozu.trim().startsWith(ONA_DEGIL)) {
      clearTimeout(sessizlik.current);
      verilen.current = { harf: yazilan.length, bitti };
      return;
    }
    if (isaretli && sonSozu.trim().startsWith(BILGISAYAR_GEREK)) {
      verilen.current = { harf: yazilan.length, bitti };
      bilgisayarGerek.current(soru, false);
      return;
    }
    if (isaretli && sonSozu.trim().startsWith(BASKA_MODEL)) {
      clearTimeout(sessizlik.current);
      verilen.current = { harf: yazilan.length, bitti };
      baskaModel.current(soru, sonSozu.trim().slice(BASKA_MODEL.length));
      return;
    }
    const yaz = () => {
      const text = [yazilan, sorusu ?? ""].filter(Boolean).join("\n\n");
      if (text !== "") {
        const cevap = {
          question: soru,
          text,
          is_whole: bitti || sorusu !== null,
          asks: sorusu !== null,
        };
        kabuk.cevabiGoster(cevap, paylasimdaGizle).catch(bildir);
      }
    };
    if (bitti || sorusu !== null) {
      clearTimeout(sessizlik.current);
    }
    if (bitti && !dilsiz.current && yollariKisalt(sonSozu).trim().endsWith("?")) {
      cevapBekle.current("open");
    }
    if (yaziyla || dilsiz.current) {
      verilen.current = { harf: yazilan.length, bitti };
      yaz();
      return;
    }
    if (ilkSoz.current && !basladiDendi.current && !bitti && sorusu === null && !isYapti) {
      // What it is about to do, or what it says to a word put in: the user waits for that now.
      const ilk = ilkCumle(yazilan, !yaziliyor);
      if (ilk !== null) {
        ilkSoz.current = false;
        verilen.current = { harf: ilk.length, bitti };
        seslendir.current(yollariKisalt(ilk.trim())).catch(bildir);
        return;
      }
    }
    // What it says between two steps is of no use to whoever sees them done.
    if (!bitti && sorusu === null && (isYapti || sonSozu.length < CEVAP_HARFI)) {
      return;
    }
    const { metin, sonra } = soylenecek(yazilan, Math.max(harf, sonuc), !yaziliyor);
    verilen.current = { harf: sonra, bitti };
    if (metin === "") {
      return;
    }
    seslendir
      .current(isYapti ? isSonu(metin) : metin)
      .then((soylenir) => {
        if (!soylenir) {
          // The user is to get the answer all the same.
          dilsiz.current = true;
          yaz();
        }
      })
      .catch(bildir);
  }, [
    kabuk,
    sozlu,
    soru,
    yazilan,
    sonuc,
    sorusu,
    suruyor,
    isYapti,
    yaziliyor,
    yolda,
    yaziyla,
    paylasimdaGizle,
    simdi,
  ]);

  // After the effect above, so that the question is said after the words before it.
  useEffect(() => {
    if (!kabuk || sorulanKimlik === null || sorusu === null) {
      cevaplanan.current = null;
      setSoruSirasi(0);
      // Answered in the chat meanwhile, it is not asked here any more.
      cevapBekleme.current();
      return;
    }
    if (cevaplanan.current?.kimlik !== sorulanKimlik) {
      cevaplanan.current = { kimlik: sorulanKimlik, cevaplar: {} };
    }
    cevapBekle.current("open");
    if (!yaziyla && !dilsiz.current) {
      seslendir.current(sorusu).catch(bildir);
    }
  }, [kabuk, sorulanKimlik, sorusu, yaziyla]);

  useEffect(() => {
    // As long as it is said, and then no longer than it would have stood there anyway.
    if (yapilan !== null && !konusuyor) {
      const kalan = yapildi.current + YAPILAN_MS - simdi();
      const zaman = setTimeout(() => setYapilan(null), Math.max(0, kalan));
      return () => clearTimeout(zaman);
    }
  }, [yapilan, konusuyor, simdi]);

  const izinKimligi = sozlu ? (izin?.kimlik ?? null) : null;
  const izinElle = izin?.elle ?? false;
  const izinRiskli = izin?.riskli ?? false;
  useEffect(() => {
    turVar.current = surer;
  }, [surer]);
  const izinIsi = izin?.is ?? "baska";
  const izinOgesi = izin?.oge ?? null;
  useEffect(() => {
    if (!kabuk || izinKimligi === null) {
      return;
    }
    clearTimeout(sessizlik.current);
    const { izin: isler, riskli, kabulMu, basayimMi, elinle } = KARSILIKLAR[ayar.dil];
    // Whoever sent it away talks to somebody else, and says the name to answer.
    if (!izinElle && !uzakta.current) {
      // Before a word of the question is said: who sees the card may answer at once.
      cevapBekle.current("ask");
    }
    const yeter = setTimeout(() => cevapBekleme.current(), ADSIZ_YANIT_MS);
    if (!yaziyla && !dilsiz.current) {
      const soru = izinElle ? [elinle] : izinRiskli ? [riskli, kabulMu] : [kabulMu];
      const sozu =
        izinOgesi !== null && !izinElle
          ? basayimMi(izinOgesi)
          : [isler[izinIsi], ...soru].join(" ");
      seslendir.current(sozu).catch(bildir);
    }
    return () => {
      clearTimeout(yeter);
      izinGitti.current = simdi();
      // Answered by hand meanwhile: nobody is asked any more.
      cevapBekleme.current();
    };
  }, [kabuk, izinKimligi, izinIsi, izinOgesi, izinElle, izinRiskli, yaziyla, ayar.dil, simdi]);

  const duyulan = yan.yolda ?? (sozlu && yolda ? soru : null);
  const eklenen = suruyor ? duyulan : null;
  // The agent takes it between two steps, and one of those may last for minutes.
  const [gorulen, setGorulen] = useState<string | null>(null);
  useEffect(() => {
    if (eklenen === null) {
      setGorulen(null);
      return;
    }
    const zaman = setTimeout(() => setGorulen(eklenen), EKLENEN_MS);
    return () => clearTimeout(zaman);
  }, [eklenen]);

  // The card itself says what is waited for.
  const hal: SesliHal = cekildi
    ? { tur: "yok" }
    : yapilan !== null
      ? { tur: mikrofonda ? "mikrofon" : "yapildi", metin: yapilan }
      : izinKimligi !== null
        ? { tur: "yok" }
        : dinliyor
          ? { tur: "dinliyor" }
          : gitmedi
            ? { tur: "gitmedi", neden: sorun }
            : duyulan !== null && duyulan !== gorulen
              ? { tur: "duydu", metin: duyulan }
              : konusuyor
                ? { tur: "konusuyor" }
                : { tur: "yok" };
  return {
    hal,
    cekildi,
    izniDinler: izinKimligi !== null && !izinElle && dinliyor,
    suruyor: surer,
    basiliyken: async (basar) => {
      if (!kabuk) {
        return false;
      }
      if (!basar) {
        await kabuk.dikteBitir().catch(bildir);
        return true;
      }
      const sozler: string[] = [];
      uzakta.current = false;
      setCekildi(false);
      cagrilanKart.current = guncel.current.izin?.kimlik ?? null;
      kabuk.sus().catch(bildir);
      const birak = () => setDinliyor(false);
      const durum = await kabuk
        .dikteBaslat(ayar.dil, (haber) => {
          if (haber.told === "writes") {
            setYapilan(null);
            setDinliyor(true);
          } else if (haber.told === "written") {
            sozler.push(haber.text.trim());
          } else {
            birak();
            if (haber.told === "wrote" && sozler.length > 0) {
              duyulunca.current({ told: "wants", text: sozler.join(" ") });
            }
          }
        })
        .catch((hata: unknown) => bildir(hata));
      if (durum !== "started") {
        birak();
      }
      return durum === "started";
    },
    sustur: () => {
      verilen.current = { ...verilen.current, bitti: true };
      sozuKesildi.current = false;
      clearTimeout(sessizlik.current);
      kabuk?.sus().catch(bildir);
    },
  };
}
