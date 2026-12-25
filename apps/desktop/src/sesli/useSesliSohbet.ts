import { useEffect, useRef, useState } from "react";
import type { HaberTuru } from "../ada/useSesliHaber";
import type { AdaSorDurumu, SorSorunu, YeniYer } from "../adaSor/useAdaSor";
import type { YanSoru } from "../adaSor/useYanSoru";
import type { Dil } from "../dil/dil";
import { BILGISAYAR_GEREK, ONA_DEGIL } from "../durum/yanSozler";
import {
  type AnlikEmir,
  anlikEmirler,
  bittiMi,
  type HemenIstek,
  type HemenSonuc,
  saatSozu,
  tarihSozu,
} from "./anlikEmir";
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
  izinYaniti,
  KARSILIKLAR,
  kendiSozsuz,
  kendiSozuMu,
  sonSozMu,
  susMu,
  vedaMi,
} from "./karsiliklar";
import { ceviriler } from "./metinler";
import type { SesliAyari } from "./sesliAyari";
import { projeIstegi, type SohbetEmri, sohbetEmri } from "./sohbetEmri";
import { soylenenCevap } from "./sorulan";
import { isSonu, soylenecek } from "./soylenecek";
import { kayitliTarayici, TARAYICI_ADI, tarayiciyiKaydet } from "./tarayici";

/** Said again within this time, it goes on in the same chat. */
const SURER_MS = 10 * 60_000;
/** Silence longer than this after a question makes one ask whether it was heard at all. */
const SESSIZ_MS = 1_200;
/** So much at once is an answer, and no longer a remark between two steps. */
const CEVAP_HARFI = 160;
/** Long enough to read why it did not go. */
const SORUN_MS = 8_000;
/** Two or three words are read sooner. */
const YAPILAN_MS = 3_000;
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

export type SesliHal =
  | { tur: "yok" }
  | { tur: "dinliyor" }
  /** It was understood so, and is on its way to the agent. */
  | { tur: "duydu"; metin: string }
  | { tur: "gitmedi"; neden: SorSorunu }
  /** Phoenix did it itself. */
  | { tur: "yapildi"; metin: string }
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
    | "sorulan"
    | "cevapla"
    | "ajan"
  >;
  /** Answers beside the work what has nothing to do with it. */
  yan: Pick<YanSoru, "sor" | "durdur" | "kaldir" | "yolda" | "suruyor" | "sonuclar">;
  ayar: SesliAyari;
  /** The language of what Phoenix adds to the agent's words. */
  arayuzDili: Dil;
  paylasimdaGizle: boolean;
  izin?: SesliIzin | null;
  onIzin?: (karar: "allow_once" | "deny") => void;
  /** Lets agents work in the windows of other programs; rejects where that cannot be. */
  onBilgisayarAc?: () => Promise<void>;
  simdi: () => number;
}

/** What is said again and again, and at once. */
const hazirSozler = (dil: SesliAyari["dil"]) => {
  const { buyur, bekle, cekilir, durdu, aciyorum } = KARSILIKLAR[dil];
  return [...buyur, ...bekle.bak, ...bekle.yap, ...cekilir, durdu, aciyorum];
};

/** What the island shows of something that was done. */
const gorunen = (istek: string, m: (typeof ceviriler)[Dil]["anlik"]): string =>
  istek === "play" || istek === "pause" || istek === "next" || istek === "previous"
    ? m[istek]
    : istek === "screenshot"
      ? m.goruntu
      : m.tamam;

/** Where the user named a browser for all sites, a site is opened in that one. */
const secilenTarayicida = (istek: HemenIstek): HemenIstek => {
  const browser = "address" in istek && istek.address ? kayitliTarayici() : null;
  return browser && (istek.do === "open" || istek.do === "browse") && istek.address
    ? { do: "browse", browser, address: istek.address, ...(istek.do === "browse" && istek) }
    : istek;
};

/** What came of it, as the agent reads it; `null` for what is of no use to it. */
const neYapildi = (istek: HemenIstek, sonuc: HemenSonuc): string | null => {
  if (sonuc.told === "opened") {
    return `opened the program ${sonuc.name}`;
  }
  if (sonuc.told === "done" && "address" in istek && istek.address) {
    const browser = istek.do === "browse" && istek.browser;
    const nerede = browser ? TARAYICI_ADI[browser] : "the browser the system opens links in";
    return `opened ${istek.address} in ${nerede}`;
  }
  return null;
};

/** What the agent is told beside the user's words; it knows nothing of what Phoenix does alone. */
const ajanaYanina = (yapilanlar: readonly string[]): string | null => {
  const tarayici = kayitliTarayici();
  const sozler = [
    yapilanlar.length > 0 &&
      `A moment ago the user said this and Phoenix did it itself: ${yapilanlar.join("; ")}. It is open now: go on there, and do not open it again.`,
    tarayici && `The user wants websites in ${TARAYICI_ADI[tarayici]}, in no other browser.`,
  ].filter(Boolean);
  return sozler.length > 0 ? sozler.join(" ") : null;
};

const bildir = (hata: unknown) => {
  console.error("phoenix: speaking with the user failed", hata);
};

/**
 * Takes what the user says to the agent, and its answer back to them: aloud or in writing. A
 * permission is given by voice only when Phoenix asked for it just before, and never one for what
 * may not be undone.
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
  onBilgisayarAc,
  simdi,
}: SesliGirdisi): {
  hal: SesliHal;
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
  /** Says what became of another chat. */
  haberVer: (tur: HaberTuru, baslik: string) => void;
} {
  const [dinliyor, setDinliyor] = useState(false);
  const [konusuyor, setKonusuyor] = useState(false);
  /** What Phoenix did itself, for as long as it takes to read. */
  const [yapilan, setYapilan] = useState<string | null>(null);
  const yapildi = useRef(0);
  /** The answer that is given aloud or in writing: which question, how much of it was given. */
  const [sozlu, setSozlu] = useState(false);
  const sozluMu = useRef(false);
  const verilen = useRef({ harf: 0, bitti: true });
  const dilsiz = useRef(false);
  /** The agent's question the user hears now: its request, and the answers so far. */
  const cevaplanan = useRef<{ kimlik: string; cevaplar: Record<string, string> } | null>(null);
  const [soruSirasi, setSoruSirasi] = useState(0);
  /** Once it is quiet, whatever the user says is the answer, without the name. */
  const cevapBekler = useRef(false);
  /** Once the answer was given, the talk goes on without the name. */
  const surdurur = useRef(false);
  /** The user is listened to because of that, and may only want to end it. */
  const surduruyor = useRef(false);
  /** Something is said, or is about to be. */
  const seste = useRef(false);
  /** Nobody answered at once: what is no answer may not be meant for it, and is passed over. */
  const izinUzadi = useRef(false);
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
  /** The agent works, and nothing is asked of the user: what they say meanwhile is for it. */
  const calisiyor = useRef(false);
  /** Its turn is not over, whatever it waits for. */
  const turVar = useRef(false);
  /** The user is listened to while it works. */
  const kulakAcik = useRef(false);
  /** Whom the user heard last; what they say next goes on with that. */
  const sonKonusan = useRef<"is" | "yan">("is");
  /** So much of what came beside the work was dealt with; the rest is given unless sent away. */
  const yandan = useRef({ kac: 0, dilsiz: false, sordu: false });
  /** An answer from beside the work is what is being said. */
  const yandanSoyler = useRef(false);
  const karsilikSirasi = useRef(0);
  const sessizlik = useRef<ReturnType<typeof setTimeout>>(undefined);
  const sonMs = useRef(Number.NEGATIVE_INFINITY);

  /** The keys are held, or the last words said meanwhile are on their way. */
  const basili = useRef(false);
  const duyulunca = useRef((_haber: KulakHaberi) => {});
  const dinlemeyeBasla = useRef(() => {});
  const surdur = useRef(() => {});
  const sohbetSec = useRef((_emir: SohbetEmri) => {});
  const isteDinle = useRef(() => {});
  /** Nobody is to be heard any more, once nothing is left to be said. */
  const dinlendir = useRef(() => {});
  /** Phoenix has said everything it had to say. */
  const sustu = useRef(() => {});
  /** Says it; `false` when it cannot be said. */
  const seslendir = useRef(async (_metin: string): Promise<boolean> => false);
  const karsilikVer = useRef(async (_secenekler: readonly string[]) => false);
  const cekil = useRef((_isDurdu: boolean) => {});
  const cevapVer = useRef((_metin: string) => {});
  const ajanaSor = useRef((_metin: string) => {});
  const iseSoyle = useRef((_metin: string) => {});
  /** The same for the work of a project, which begins a chat of its own. */
  const projeyeSoyle = useRef((_metin: string, _yer: true | YeniYer) => {});
  const bekletme = useRef((_metin: string) => {});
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
  /** The wish for which Phoenix asked whether to switch the computer on. */
  const bilgisayarIster = useRef<{ metin: string; anMs: number } | null>(null);
  const hatirlaticiKur = useRef((_ne: string | null, _zaman: Zaman) => {});
  const hatirlat = useRef((_emir: HatirlatmaEmri) => {});
  /** Shows what was done, and says it where that is of use. */
  const yaptim = useRef((_gorunen: string, _soylenen: string | null) => {});
  const guncel = useRef({ sor, yan, ayar, izin, onIzin, onBilgisayarAc });
  const hatirlaticilar = useHatirlatici(simdi, ({ ne }: Hatirlatma) => {
    const metin = geldiSozu(ne, ayar.dil);
    // Whoever is not at the computer now finds it there later.
    const cevap = { question: "Phoenix", text: metin, is_whole: true, asks: true };
    kabuk?.cevabiGoster(cevap, paylasimdaGizle).catch(bildir);
    if (ayar.acik && ayar.cevap === "sesli") {
      seslendir.current(metin).catch(bildir);
    }
  });
  useEffect(() => {
    guncel.current = { sor, yan, ayar, izin, onIzin, onBilgisayarAc };
    dinlemeyeBasla.current = () => {
      cevapBekler.current = false;
      kulakAcik.current = false;
      if (!ayar.acik || basili.current) {
        return;
      }
      setDinliyor(true);
      kabuk?.kulagaSoyle("open").catch(bildir);
    };
    isteDinle.current = () => {
      const dinlenir = ayar.acik && !basili.current;
      if (dinlenir && calisiyor.current && !seste.current && !cevapBekler.current) {
        kulakAcik.current = true;
        kabuk?.kulagaSoyle("attend").catch(bildir);
      }
    };
    surdur.current = () => {
      if (surdurur.current && verilen.current.bitti && !seste.current) {
        surduruyor.current = true;
        dinlemeyeBasla.current();
      } else {
        dinlendir.current();
        isteDinle.current();
      }
    };
    dinlendir.current = () => {
      // What it is about to say ends that as well, and until then somebody may go on speaking.
      if (kulakAcik.current && !calisiyor.current && !seste.current) {
        kulakAcik.current = false;
        kabuk?.kulagaSoyle("forget").catch(bildir);
      }
    };
    sustu.current = () => {
      if (cevapBekler.current) {
        dinlemeyeBasla.current();
      } else {
        surdur.current();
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
      surdurur.current = false;
      cevapBekler.current = false;
      cevaplanan.current = null;
      cekiliyor.current = true;
      calisiyor.current = false;
      clearTimeout(sessizlik.current);
      setDinliyor(false);
      kulakAcik.current = false;
      kabuk?.kulagaSoyle("forget").catch(bildir);
      if (ayar.cevap === "sesli") {
        const soylenir = isDurdu
          ? seslendir.current(KARSILIKLAR[ayar.dil].durdu)
          : karsilikVer.current(KARSILIKLAR[ayar.dil].cekilir);
        soylenir.catch(bildir);
      }
    };
    yaptim.current = (gorunen, soylenen) => {
      setYapilan(gorunen);
      yapildi.current = simdi();
      surdurur.current = true;
      // Waits while it is said.
      const sessiz = () => surdur.current();
      if (soylenen === null || ayar.cevap !== "sesli") {
        sessiz();
        return;
      }
      seslendir.current(soylenen).then(sessiz).catch(bildir);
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
        yaptim.current(hangiSehir, hangiSehir);
        sonHava.current = { soru, anMs: simdi(), soruldu: true };
        return;
      }
      bekletme.current(metin);
      const sonuc = await kabuk
        ?.hemenYap({ do: "weather", place: yer, language: ayar.dil, date: gunun(an, sonra) })
        .catch((hata: unknown) => bildir(hata));
      if (sonuc?.told !== "weather") {
        ajanaSor.current(metin);
        return;
      }
      clearTimeout(sessizlik.current);
      sehriKaydet(yer);
      sonHava.current = { soru: { ...soru, yer }, anMs: simdi(), soruldu: false };
      const soz = (yaziyla: boolean) =>
        havaSozu(sonuc, { yagis: soru.yagis, sonra, an }, ayar.dil, yaziyla);
      yaptim.current(soz(false), soz(true));
    };
    hatirlaticiKur.current = (ne, zaman) => {
      const an = new Date(simdi());
      const biri = { ne, anMs: aniBul(zaman, an) };
      hatirlaticilar.kur(biri);
      const soz = (yaziyla: boolean) => kurulduSozu(biri, an, ayar.dil, yaziyla);
      yaptim.current(soz(false), soz(true));
    };
    hatirlat.current = (emir) => {
      const { neZaman, hatirlatmaz } = KARSILIKLAR[ayar.dil];
      if (emir.tur === "kur") {
        hatirlaticiKur.current(emir.ne, emir.zaman);
      } else if (emir.tur === "ne_zaman") {
        yaptim.current(neZaman, neZaman);
        zamaniSorulan.current = { ne: emir.ne, anMs: simdi() };
      } else if (emir.tur === "iptal") {
        const soz = hatirlatmaz(hatirlaticilar.iptal() > 0);
        yaptim.current(soz, soz);
      } else {
        const an = new Date(simdi());
        const soz = (yaziyla: boolean) =>
          hangileriSozu(hatirlaticilar.kurulular(), an, ayar.dil, yaziyla);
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
        const gorunen: Intl.DateTimeFormatOptions =
          emir.tur === "saat" ? { timeStyle: "short" } : { dateStyle: "full" };
        yaptim.current(
          new Intl.DateTimeFormat(arayuzDili, gorunen).format(an),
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
          if (sonuc.told === "loudness") {
            yaptim.current(m.ses(sonuc.percent), soz.sesDuzeyi(sonuc.percent));
          } else if (sonuc.told === "brightness") {
            yaptim.current(m.parlaklik(sonuc.percent), soz.parlaklik(sonuc.percent));
          } else if (sonuc.told === "battery") {
            const { percent, is_charging } = sonuc;
            yaptim.current(m.pil(percent, is_charging), soz.pil(percent, is_charging));
          } else if (sonuc.told === "done" && "address" in istek && istek.address) {
            const site = new URL(istek.address).hostname.replace(/^www\./, "");
            yaptim.current(m.aciliyor(site), soz.aciyorum);
          } else if (sonuc.told === "opened") {
            yaptim.current(m.aciliyor(sonuc.name), soz.aciyorum);
          } else if (sonuc.told === "muted") {
            yaptim.current(m.sessiz, null);
          } else if (sonuc.told === "nothing_plays" && istek.do !== "play") {
            yaptim.current(m.calanYok, soz.calanYok);
          } else if (sonuc.told === "done") {
            // The user hears or sees it.
            yaptim.current(gorunen(istek.do, m), null);
          } else {
            ajanaSor.current(metin);
          }
        })
        .catch((hata: unknown) => {
          bildir(hata);
          ajanaSor.current(metin);
        });
    };
    sohbetSec.current = (emir) => {
      const soz = KARSILIKLAR[ayar.dil];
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
        yaptim.current(karsilik, karsilik);
      }
    };
    bekletme.current = (metin) => {
      clearTimeout(sessizlik.current);
      const bekleme = beklemeTuru(metin);
      if (ayar.cevap === "sesli" && bekleme) {
        sessizlik.current = setTimeout(() => {
          karsilikVer.current(KARSILIKLAR[ayar.dil].bekle[bekleme]).catch(bildir);
        }, SESSIZ_MS);
      }
    };
    ajanaSor.current = (metin) => {
      const { sordu } = yandan.current;
      yandan.current = { ...yandan.current, sordu: false };
      const eskidi = simdi() - sonMs.current > SURER_MS;
      // What it is about cannot always be told by the words: the agent beside hands it over then.
      const yana = sordu || (turVar.current ? !iseEkMi(metin) : sonKonusan.current === "yan");
      if (!yana || yeniIstendi.current || (eskidi && !turVar.current)) {
        iseSoyle.current(metin);
        return;
      }
      yan.sor(metin);
      yandan.current = { ...yandan.current, dilsiz: false };
      sonMs.current = simdi();
      surdurur.current = true;
      bekletme.current(metin);
    };
    iseSoyle.current = (metin) => {
      const arayaSoyledi = calisiyor.current && !yeniIstendi.current;
      const yanina = ajanaYanina(
        kendiYaptigi.current
          .filter(({ anMs }) => simdi() - anMs < YAPILAN_SURER_MS)
          .map(({ ne }) => ne),
      );
      kendiYaptigi.current = [];
      if (yanina === null) {
        sor.sor(metin, yeniIstendi.current);
      } else {
        sor.sor(metin, yeniIstendi.current, yanina);
      }
      yeniIstendi.current = false;
      verilen.current = { harf: 0, bitti: false };
      dilsiz.current = false;
      sonKonusan.current = "is";
      sonMs.current = simdi();
      sozluMu.current = true;
      surdurur.current = true;
      setSozlu(true);
      clearTimeout(sessizlik.current);
      // Whoever adds something to work that goes on knows that it goes on.
      if (!arayaSoyledi) {
        bekletme.current(metin);
      }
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
    duyulunca.current = (duyulan) => {
      if (duyulan.told === "so_far") {
        const kendisi = sozuKesildi.current && kendiSozuMu(duyulan.text, sonSoylenenler.current);
        const durur = turVar.current && durMu(duyulan.text);
        if (!kendisi && (durur || bittiMi(duyulan.text))) {
          kabuk.kulagaSoyle("take").catch(bildir);
        }
        return;
      }
      const haber =
        duyulan.told === "wants" && sozuKesildi.current
          ? { ...duyulan, text: sonSoylenenler.current.reduce(kendiSozsuz, duyulan.text) }
          : duyulan;
      const { sor, yan, ayar, izin, onIzin, onBilgisayarAc } = guncel.current;
      const sesle = ayar.cevap === "sesli";
      setYapilan(null);
      if (haber.told === "over") {
        sozuKesildi.current = true;
        setDinliyor(true);
        return;
      }
      const kesti = sozuKesildi.current;
      sozuKesildi.current = false;
      const kendisi =
        haber.told === "wants" && kesti && kendiSozuMu(haber.text, sonSoylenenler.current);
      if (haber.told === "idle" && !kesti) {
        setDinliyor(false);
        return;
      }
      if (haber.told === "nobody" || haber.told === "idle" || kendisi) {
        setDinliyor(false);
        kabuk.sozeDevam().catch(bildir);
        if (!seste.current) {
          sustu.current();
        }
        return;
      }
      if (kesti) {
        kabuk.sus().catch(bildir);
      }
      setDinliyor(haber.told === "called" || haber.told === "waits");
      cekiliyor.current = false;
      if (haber.told === "wants") {
        // Said sooner than Phoenix had asked for it to the end.
        cevapBekler.current = false;
      }
      const istenen = bilgisayarIster.current;
      if (haber.told === "wants" || haber.told === "nothing") {
        bilgisayarIster.current = null;
      }
      const surdurdu = surduruyor.current;
      surduruyor.current = false;
      if (haber.told === "ready" && sesle) {
        kabuk.hazirla(hazirSozler(ayar.dil), ayar.ses, ayar.dil).catch(bildir);
      }
      if (haber.told === "called" || haber.told === "nothing") {
        surdurur.current = false;
      }
      // The card still waits, and so does the ear.
      if (haber.told === "nothing" && sozluMu.current && izin && !izin.elle) {
        izinUzadi.current = true;
        dinlemeyeBasla.current();
        return;
      }
      if (haber.told === "waits" && sesle) {
        cevapBekler.current = true;
        karsilikVer.current(KARSILIKLAR[ayar.dil].buyur).catch(bildir);
      }
      // Over an answer from beside the work, "enough" is said of that answer.
      if (haber.told === "wants" && kesti && yandanSoyler.current && susMu(haber.text)) {
        return;
      }
      if (haber.told === "wants" && turVar.current && durMu(haber.text)) {
        sor.durdur();
        yan.durdur();
        cekil.current(true);
        return;
      }
      const yerine = haber.told === "wants" && turVar.current ? durVeSonra(haber.text) : null;
      if (yerine !== null) {
        sor.durdur();
        yan.durdur();
        iseSoyle.current(yerine);
        return;
      }
      // Where the agent asked something, "stop" is an answer to it.
      const soruldu =
        yandan.current.sordu || sor.yanit.trim().endsWith("?") || sor.sorulan !== null;
      if (haber.told === "wants" && kesti && !soruldu && !izin && susMu(haber.text)) {
        // It is said in the chat; the work goes on, and so does the listening while it does.
        verilen.current = { ...verilen.current, bitti: true };
        dilsiz.current = true;
        surdurur.current = false;
        return;
      }
      if (haber.told === "wants" && (cekilMi(haber.text) || (!soruldu && durMu(haber.text)))) {
        cekil.current(false);
        return;
      }
      if (haber.told === "wants" && sozluMu.current && sor.sorulan) {
        cevapVer.current(haber.text);
        return;
      }
      if (haber.told !== "wants") {
        return;
      }
      const acilsin =
        istenen && simdi() - istenen.anMs < BILGISAYAR_SURER_MS ? acYaniti(haber.text) : null;
      if (istenen && acilsin) {
        const { bilgisayarKapali, bilgisayarAcilmadi } = KARSILIKLAR[ayar.dil];
        if (acilsin === "deny" || !onBilgisayarAc) {
          yaptim.current(bilgisayarKapali, bilgisayarKapali);
          return;
        }
        onBilgisayarAc()
          .then(() => {
            // Codex takes tools only as a chat begins.
            yeniIstendi.current = sor.ajan === "codex";
            iseSoyle.current(istenen.metin);
          })
          .catch((hata: unknown) => {
            bildir(hata);
            yaptim.current(bilgisayarAcilmadi, bilgisayarAcilmadi);
          });
        return;
      }
      if (!soruldu && !izin && bosSozMu(haber.text)) {
        dinlemeyeBasla.current();
        return;
      }
      if (
        !izin &&
        simdi() - izinGitti.current < SOZ_YOLDA_MS &&
        izinYaniti(haber.text) === "allow_once"
      ) {
        return;
      }
      const karar = sozluMu.current && izin ? izinYaniti(haber.text) : null;
      if (izin?.elle && karar) {
        // A no takes nothing away that would not come back.
        if (karar === "deny") {
          onIzin?.(karar);
        } else if (sesle && !dilsiz.current) {
          seslendir.current(KARSILIKLAR[ayar.dil].elinle).catch(bildir);
        }
        return;
      }
      if (sozluMu.current && izin && !izin.elle) {
        if (karar) {
          onIzin?.(karar);
        } else if (sesle && !dilsiz.current && !izinUzadi.current) {
          cevapBekler.current = true;
          seslendir.current(KARSILIKLAR[ayar.dil].anlamadim).catch(bildir);
        } else {
          dinlemeyeBasla.current();
        }
        return;
      }
      if (!soruldu && turVar.current && sonKonusan.current === "yan" && sonSozMu(haber.text)) {
        return;
      }
      if (surdurdu && !soruldu && sonSozMu(haber.text)) {
        surdurur.current = false;
        kabuk.kulagaSoyle("forget").catch(bildir);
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
      const sohbet = sohbetEmri(haber.text);
      // While it works, "go on with this" is said of the work.
      if (sohbet && !(turVar.current && sohbet.tur === "devam" && sohbet.ad === null)) {
        sohbetSec.current(sohbet);
        return;
      }
      const emirler = anlikEmirler(haber.text);
      const ad = emirler?.some(({ emir }) => emir.tur === "kabuk" && emir.istek.do === "open");
      // To a question of the agent's, a program's name is an answer.
      if (emirler && !(ad && soruldu)) {
        emirler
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
        ajanaSor.current(haber.text);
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
        if (told === "speaking" && !cevapBekler.current) {
          setDinliyor(false);
        }
        if (told === "speaking" && cevaplanan.current) {
          cevapBekler.current = true;
        }
        if (told !== "speaking" && !sozuKesildi.current) {
          sustu.current();
        }
      })
      .catch(bildir);
    return () => clearTimeout(sessizlik.current);
  }, [kabuk, simdi]);

  // The ear says that it is ready only once; another voice has to learn them anew.
  useEffect(() => {
    if (kabuk && ayar.acik && ayar.cevap === "sesli") {
      kabuk.hazirla(hazirSozler(ayar.dil), ayar.ses, ayar.dil).catch(bildir);
    }
  }, [kabuk, ayar.acik, ayar.cevap, ayar.ses, ayar.dil]);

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
      surdurur.current = false;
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
    if (yandanGelen.every(({ tur }) => tur !== "cevap")) {
      guncel.current.yan.kaldir();
    }
    for (const sonuc of yeniler) {
      clearTimeout(sessizlik.current);
      if (sonuc.tur === "ise") {
        iseSoyle.current(sonuc.soru);
      } else if (sonuc.tur === "proje") {
        projeyeSoyle.current(sonuc.soru, true);
      } else if (sonuc.tur === "cevap" && !yandan.current.dilsiz) {
        const { soru: question, metin: text } = sonuc;
        const yaz = () => {
          const cevap = { question, text, is_whole: true, asks: false };
          kabuk.cevabiGoster(cevap, paylasimdaGizle).catch(bildir);
          surdur.current();
        };
        sonMs.current = simdi();
        sonKonusan.current = "yan";
        yandan.current = { ...yandan.current, sordu: text.endsWith("?") };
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
    if (bitti && vedaMi(sonSozu)) {
      surdurur.current = false;
    }
    sonMs.current = simdi();
    const isaretli = sonSozu.trimStart().startsWith("[[");
    if (isaretli && !bitti) {
      return;
    }
    if (isaretli && sonSozu.trim().startsWith(ONA_DEGIL)) {
      clearTimeout(sessizlik.current);
      verilen.current = { harf: yazilan.length, bitti };
      surdur.current();
      return;
    }
    if (isaretli && sonSozu.trim().startsWith(BILGISAYAR_GEREK)) {
      clearTimeout(sessizlik.current);
      verilen.current = { harf: yazilan.length, bitti };
      bilgisayarIster.current = { metin: soru, anMs: simdi() };
      const { bilgisayarAcayimMi } = KARSILIKLAR[guncel.current.ayar.dil];
      const goster = () => {
        const cevap = { question: soru, text: bilgisayarAcayimMi, is_whole: true, asks: true };
        kabuk.cevabiGoster(cevap, paylasimdaGizle).catch(bildir);
        dinlemeyeBasla.current();
      };
      if (yaziyla || dilsiz.current) {
        goster();
        return;
      }
      cevapBekler.current = true;
      seslendir
        .current(bilgisayarAcayimMi)
        .then((soylenir) => soylenir || goster())
        .catch(bildir);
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
    if (yaziyla || dilsiz.current) {
      verilen.current = { harf: yazilan.length, bitti };
      yaz();
      surdur.current();
      return;
    }
    // What it says between two steps is of no use to whoever sees them done.
    if (!bitti && sorusu === null && (isYapti || sonSozu.length < CEVAP_HARFI)) {
      return;
    }
    const { metin, sonra } = soylenecek(yazilan, Math.max(harf, sonuc), !yaziliyor);
    verilen.current = { harf: sonra, bitti };
    if (metin === "") {
      surdur.current();
      return;
    }
    seslendir
      .current(isYapti ? isSonu(metin) : metin)
      .then((soylenir) => {
        if (!soylenir) {
          // The user is to get the answer all the same.
          dilsiz.current = true;
          yaz();
          surdur.current();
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
      cevapBekler.current = false;
      setSoruSirasi(0);
      return;
    }
    if (cevaplanan.current?.kimlik !== sorulanKimlik) {
      cevaplanan.current = { kimlik: sorulanKimlik, cevaplar: {} };
    }
    if (yaziyla || dilsiz.current) {
      dinlemeyeBasla.current();
      return;
    }
    cevapBekler.current = true;
    seslendir
      .current(sorusu)
      .then((soylenir) => {
        if (!soylenir) {
          dinlemeyeBasla.current();
        }
      })
      .catch(bildir);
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
  const isVar = surer && (izinKimligi === null || izinElle) && sorulanKimlik === null;
  useEffect(() => {
    turVar.current = surer;
  }, [surer]);
  useEffect(() => {
    calisiyor.current = isVar;
    if (isVar) {
      isteDinle.current();
      return;
    }
    // Nobody is to be heard once it is done, but for whoever is waited for.
    dinlendir.current();
  }, [isVar]);
  const izinIsi = izin?.is ?? "baska";
  const izinOgesi = izin?.oge ?? null;
  useEffect(() => {
    if (!kabuk || izinKimligi === null) {
      return;
    }
    clearTimeout(sessizlik.current);
    izinUzadi.current = false;
    const { izin: isler, riskli, kabulMu, basayimMi, elinle } = KARSILIKLAR[ayar.dil];
    if (!yaziyla && !dilsiz.current) {
      cevapBekler.current = !izinElle;
      const soru = izinElle ? [elinle] : izinRiskli ? [riskli, kabulMu] : [kabulMu];
      const sozu =
        izinOgesi !== null && !izinElle
          ? basayimMi(izinOgesi)
          : [isler[izinIsi], ...soru].join(" ");
      seslendir.current(sozu).catch(bildir);
    } else if (!izinElle) {
      dinlemeyeBasla.current();
    }
    return () => {
      izinGitti.current = simdi();
      // Answered by hand meanwhile: nobody is asked any more.
      cevapBekler.current = false;
      setDinliyor(false);
      kabuk.kulagaSoyle("forget").catch(bildir);
      isteDinle.current();
    };
  }, [kabuk, izinKimligi, izinIsi, izinOgesi, izinElle, izinRiskli, yaziyla, ayar.dil, simdi]);

  // The card itself says what is waited for.
  const hal: SesliHal =
    yapilan !== null
      ? { tur: "yapildi", metin: yapilan }
      : izinKimligi !== null
        ? { tur: "yok" }
        : dinliyor
          ? { tur: "dinliyor" }
          : gitmedi
            ? { tur: "gitmedi", neden: sorun }
            : yan.yolda !== null
              ? { tur: "duydu", metin: yan.yolda }
              : sozlu && yolda && soru !== null
                ? { tur: "duydu", metin: soru }
                : konusuyor
                  ? { tur: "konusuyor" }
                  : { tur: "yok" };
  return {
    hal,
    izniDinler: izinKimligi !== null && !izinElle && dinliyor,
    suruyor: surer,
    haberVer: (tur, baslik) => {
      if (ayar.acik && ayar.cevap === "sesli") {
        const sohbet = baslik === "" ? null : kisaBaslik(baslik);
        seslendir.current(KARSILIKLAR[ayar.dil].haber[tur](sohbet)).catch(bildir);
      }
    },
    basiliyken: async (basar) => {
      if (!kabuk) {
        return false;
      }
      if (!basar) {
        await kabuk.dikteBitir().catch(bildir);
        return true;
      }
      const sozler: string[] = [];
      basili.current = true;
      cevapBekler.current = false;
      kabuk.sus().catch(bildir);
      const birak = () => {
        basili.current = false;
        setDinliyor(false);
      };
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
      surdurur.current = false;
      sozuKesildi.current = false;
      clearTimeout(sessizlik.current);
      kabuk?.sus().catch(bildir);
    },
  };
}
