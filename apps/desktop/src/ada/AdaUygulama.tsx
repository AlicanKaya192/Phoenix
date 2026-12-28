import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
  BILDIRIM_GENISLIK,
  BildirimKarti,
  HazirListesi,
  PanoListesi,
  YapilacakListesi,
} from "../adaEk/EkKartlar";
import { useKayitliEk } from "../adaEk/ekAyar";
import { useHazirKomutlar } from "../adaEk/hazirKomutlar";
import { ceviriler as ekCevirileri } from "../adaEk/metinler";
import { useEkler } from "../adaEk/useEkler";
import { useYapilacaklar } from "../adaEk/yapilacaklar";
import { AdaSor, type AdaSorEkleri, bekliyorMu } from "../adaSor/AdaSor";
import { type EkListesi, useAdaSor } from "../adaSor/useAdaSor";
import { useYanSoru } from "../adaSor/useYanSoru";
import { baslangicDili } from "../dil/DilSaglayici";
import { type Dil, DilBaglami } from "../dil/dil";
import { olayEkle } from "../durum/olayEkle";
import { useSistemAzHareket } from "../gorunum/GorunumSaglayici";
import { kayitliGorunum } from "../gorunum/gorunumAyari";
import { AJAN_ADLARI } from "../ortak/ajanlar";
import type { Istemci } from "../protokol/istemci";
import type { Event } from "../protokol/uretilen/Event";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { SesliIci, sesliKutusu } from "../sesli/SesliKutu";
import { kayitliSesli, type SesliAyari, sesliyiKaydet } from "../sesli/sesliAyari";
import { type SesliHal, type SesliIzin, useSesliSohbet } from "../sesli/useSesliSohbet";
import { dosyaYazarMi, komutMu } from "../sohbet/arac";
import type { AdaDikkati, AdaKabugu, SorTusuBasisi } from "../uygulama/kabuk";
import { AdaIci, adaKutusu, IzinIstegi, Kutu, Ozet, SORMA_KUTUSU, yazilar } from "./Ada";
import { type AdaAyari, kayitliAda } from "./adaAyari";
import { type AdaIcerigi, type AdaIstegi, adaIcerigi } from "./adaIcerigi";
import { MikrofonBaglami, mikrofonYeri } from "./MikrofonDugmesi";
import { ceviriler } from "./metinler";
import { sohbetteAcmayiIste } from "./sohbetteAc";
import { useSesliHaber } from "./useSesliHaber";

/** How long the pointer rests on the island before it opens, and how long it may be away. */
const ACILMA_MS = 120;
const AYRILMA_MS = 300;
/** Idle for this long, the island that always stands there draws back to a strip. */
const SERIT_MS = 8_000;
const KAPANMA_MS = 340;
/** What was heard stays until the work it began is there to be shown, but no longer. */
const DUYDU_KALIR_MS = 1_200;
/** By then the opening has settled and the window can shrink to what it shows. */
const YERLESME_MS = 600;
/** Room in the window for the shadow and the spring's overshoot. */
const YAN_PAY = 24;
const ALT_PAY = 28;
/** The head turns this far towards the pointer, in degrees. */
const EN_COK_BAKIS = 8;

type AdaCekirdegi = Pick<Istemci, "baslat" | "istek" | "olaylariDinle" | "olaylariTamamla">;
type Gorunen = Exclude<AdaIcerigi, { tur: "yok" }>;

interface AdaUygulamaProps {
  cekirdek: AdaCekirdegi;
  kabuk: Pick<
    AdaKabugu,
    "adaYerlestir" | "adaSorulunca" | "anaPencereyiGoster" | "sesli" | "ekler"
  >;
  simdi?: () => number;
}

/** The island's own window: what the core tells, in the space it needs. */
export function AdaUygulama({ cekirdek, kabuk, simdi = Date.now }: AdaUygulamaProps) {
  const { ayar, sesli: sesliAyari, dil, azHareket, yenile } = useSecimler();
  const { oturumlar, olaylar } = useOturumlar(cekirdek);
  const [simdiMs, setSimdiMs] = useState(simdi);
  // An event may have come since the last tick.
  const an = Math.max(simdiMs, ...[...olaylar.values()].map((kayit) => kayit.at(-1)?.at_ms ?? 0));
  const enAcil = adaIcerigi(oturumlar, olaylar, an, ayar);
  const alan = useRef<HTMLDivElement>(null);

  // Hidden, nothing here runs: neither a clock nor a drawing.
  const saatGerek = enAcil.tur !== "yok" && enAcil.tur !== "bosta";
  useEffect(() => {
    if (saatGerek) {
      const zaman = setInterval(() => setSimdiMs(simdi()), 1000);
      return () => clearInterval(zaman);
    }
  }, [saatGerek, simdi]);

  useEffect(() => {
    document.documentElement.dataset.hareket = azHareket ? "az" : "tam";
  }, [azHareket]);

  const [soruluyor, setSoruluyor] = useState(false);
  const sormayiKapat = useCallback(() => setSoruluyor(false), []);
  /** The user said aloud that nothing more is to be asked; until they take it back or close Phoenix. */
  const [sormaz, setSormaz] = useState(false);
  const sor = useAdaSor({
    cekirdek,
    acik: soruluyor,
    oturumlar,
    olaylar,
    simdiMs: an,
    komut: ayar.komut,
    sormadan: sesliAyari.sormadan,
    sormaz,
  });
  const yan = useYanSoru({
    cekirdek,
    olaylar,
    is: sor.is,
    baslat: sor.baslatYanda,
    sormadan: sesliAyari.sormadan,
  });
  const ekMetni = ekCevirileri[dil];
  const [ekAyar] = useKayitliEk();
  const ekler = useEkler({ kabuk: kabuk.ekler, cekirdek, ayar: ekAyar, simdi });
  const yapilacaklar = useYapilacaklar();
  const hazir = useHazirKomutlar({
    hemenYap: kabuk.sesli?.hemenYap,
    yapilacaklar: ekAyar.yapilacaklar ? yapilacaklar : null,
    dil,
    m: ekMetni,
    simdi,
  });
  const { listeyiAc } = sor;
  const { temizle } = hazir;
  useEffect(() => {
    if (soruluyor) {
      temizle();
    }
  }, [soruluyor, temizle]);
  /** The list the user opened the box for; the box itself opens without one. */
  const [istenenListe, setIstenenListe] = useState<EkListesi | null>(null);
  useEffect(() => {
    if (soruluyor && istenenListe !== null) {
      listeyiAc(istenenListe);
      setIstenenListe(null);
    }
  }, [soruluyor, istenenListe, listeyiAc]);
  const ekListeleri: AdaSorEkleri["listeler"] = [
    ...(hazir.var
      ? [
          {
            ad: "hazir" as const,
            etiket: ekMetni.hazir,
            simge: "simsek" as const,
            icerik: <HazirListesi hazir={hazir} onYapildi={sormayiKapat} />,
          },
        ]
      : []),
    ...(ekAyar.pano
      ? [
          {
            ad: "pano" as const,
            etiket: ekMetni.pano,
            simge: "copy" as const,
            icerik: <PanoListesi ekler={ekler} dil={dil} onKopyalandi={sormayiKapat} />,
          },
        ]
      : []),
    ...(ekAyar.yapilacaklar
      ? [
          {
            ad: "yapilacaklar" as const,
            etiket: ekMetni.yapilacaklar,
            simge: "liste" as const,
            icerik: <YapilacakListesi yapilacaklar={yapilacaklar} />,
          },
        ]
      : []),
  ];
  const basilinca = useRef((_basis: SorTusuBasisi) => {});
  useEffect(() => {
    kabuk
      .adaSorulunca((basis) => basilinca.current(basis))
      .catch((hata: unknown) => {
        console.error("phoenix: the island will not hear its keys", hata);
      });
  }, [kabuk]);

  const yanitla = (bekleyen: AdaIcerigi, karar: "allow_once" | "deny") => {
    if (bekleyen.tur === "izin") {
      const { kimlik, parmakIzi } = bekleyen.istek;
      // The core knows best whether it still waits; the card goes when it says so.
      cekirdek
        .istek({
          method: "answer_permission",
          params: { request_id: kimlik, fingerprint: parmakIzi, decision: karar },
        })
        .catch((hata: unknown) => {
          console.error("phoenix: the island's answer was not taken", hata);
        });
    }
  };
  // Whoever waits for a permission is heard, whichever of the two it is.
  const yandaki = adaIcerigi(
    oturumlar.filter(({ session_id }) => session_id === yan.oturum),
    new Map(yan.oturum ? [[yan.oturum, olaylar.get(yan.oturum) ?? []]] : []),
    an,
    { neZaman: "calisirken", komut: ayar.komut },
  );
  // Of two the one that waits longer, as on the island.
  const sorulanIzin = [sor.durum, yandaki]
    .flatMap((biri) => (biri.tur === "izin" ? [biri] : []))
    .sort((bir, iki) => bir.anMs - iki.anMs)[0];
  // What is asked beside the work is answered aloud; the island goes on with the work itself.
  const isinYaninda = sor.suruyor && yan.oturum !== null && !bekliyorMu(yandaki);
  // A yes is for the card the user sees: what is asked aloud stands there, also where another waits.
  const icerik: AdaIcerigi =
    sorulanIzin && bekliyorMu(enAcil)
      ? { ...sorulanIzin, baskaBekleyen: enAcil.baskaBekleyen }
      : isinYaninda
        ? adaIcerigi(
            oturumlar,
            new Map([...olaylar].filter(([kimlik]) => kimlik !== yan.oturum)),
            an,
            ayar,
          )
        : enAcil;
  const mikrofonuAyarla = (mikrofonKapali: boolean) => {
    // The main window hears of it, and it alone has the microphone.
    sesliyiKaydet({ ...kayitliSesli(dil), mikrofonKapali });
    yenile();
  };
  const mikrofon =
    kabuk.sesli && sesliAyari.acik
      ? {
          kapali: sesliAyari.mikrofonKapali,
          onDegis: () => mikrofonuAyarla(!sesliAyari.mikrofonKapali),
        }
      : null;
  const sesli = useSesliSohbet({
    kabuk: kabuk.sesli,
    sor,
    yan,
    ayar: sesliAyari,
    arayuzDili: dil,
    paylasimdaGizle: ayar.paylasimdaGizle,
    izin: sorulanIzin ? sesliIzin(sorulanIzin.istek) : null,
    onIzin: (karar) => sorulanIzin && yanitla(sorulanIzin, karar),
    onSormadan: setSormaz,
    sormaz,
    onMikrofonKapat: () => mikrofonuAyarla(true),
    onBilgisayarAc: sor.bilgisayarAc,
    simdi,
  });
  useSormaz(cekirdek, sormaz, [sor.oturum, yan.oturum], oturumlar);
  // Taken back in the chat itself, it holds for no other either.
  const izinler = (olaylar.get(sor.oturum ?? "") ?? []).filter(({ type }) => type === "spoken_to");
  const sonIzin = izinler.at(-1);
  const geriAlindi =
    sonIzin?.type === "spoken_to" &&
    !sonIzin.asks_nothing &&
    izinler.some((biri) => biri.type === "spoken_to" && biri.asks_nothing)
      ? sonIzin.seq
      : null;
  useEffect(() => {
    if (geriAlindi !== null) {
      setSormaz(false);
    }
  }, [geriAlindi]);
  const uzakta = useUzakta(sesli.cekildi, icerik);
  const { gorunen, kapaniyor } = useKapanis(uzakta ? YOK : icerik, azHareket);
  const uzerinde = useUzerinde(ayar.uzerineGelinceAc, gorunen !== null, kapaniyor);
  const serit = useSerit(icerik.tur === "bosta" && !uzerinde.geldi);
  useEffect(() => {
    basilinca.current = (basis) => {
      if (basis === "short") {
        setSoruluyor((onceki) => !onceki);
      } else if (basis === "let_go") {
        void sesli.basiliyken(false);
      } else {
        // Who cannot be heard writes.
        void sesli.basiliyken(true).then((duyulur) => setSoruluyor(!duyulur));
      }
    };
  });
  useSesliHaber({
    icerik,
    konusulan: [sor.oturum, yan.oturum],
    sesleMi: (oturum) =>
      oturumlar.some(({ session_id, spoken }) => session_id === oturum && spoken === true),
    hepsi: sesliAyari.haberVer,
    soyle: sesli.haberVer,
  });
  const bosta = icerik.tur === "yok" || icerik.tur === "bosta";
  // What waits for the user's hand is not covered by the voice that only tells, and nothing at all by
  // the word on the microphone: its button says it as well.
  const ortulmez =
    (sesli.hal.tur === "konusuyor" && bekliyorMu(icerik)) ||
    (sesli.hal.tur === "mikrofon" && !bosta && !uzakta);
  const sesliHal = useDuyduKalir(sesli.hal.tur === "yok" || ortulmez ? null : sesli.hal, bosta);
  const suruyor = sesli.suruyor && !uzakta;
  // What waits for the user, and what they told to go away, is not covered by another program.
  const bildirim = bekliyorMu(icerik) || sesli.cekildi ? null : ekler.bildirim;
  const dikkat = soruluyor ? "asking" : sesliHal || suruyor ? "called" : "none";
  const gorunur = soruluyor || sesliHal !== null || bildirim !== null || gorunen !== null;
  useYerlesim(alan, gorunur, dikkat, kabuk.adaYerlestir, azHareket);

  const sohbeteGit = (oturum: string | null) => {
    sohbetteAcmayiIste(oturum);
    void kabuk.anaPencereyiGoster();
    setSoruluyor(false);
  };
  const ortak = {
    onayVerilebilir: ayar.onay,
    karakter: ayar.karakter,
    simdiMs: an,
    onSohbet: sohbeteGit,
    sesiDinler: sesli.izniDinler,
  };

  // One box for all of it: what changes is what stands in it, and it never comes anew meanwhile.
  const ciz = () => {
    if (soruluyor) {
      const { durum } = sor;
      const onYanit = (karar: "allow_once" | "deny") => yanitla(durum, karar);
      const baskasi = bekliyorMu(icerik) && icerik.oturum !== sor.oturum ? icerik : null;
      const hal =
        durum.tur === "izin" ? (
          <IzinIstegi {...ortak} icerik={durum} onYanit={onYanit} />
        ) : durum.tur === "yok" || durum.tur === "bosta" || durum.tur === "bitti" ? null : (
          // The question already stands above it, and is the title of its chat.
          <Ozet
            {...ortak}
            icerik={durum.tur === "hata" ? durum : { ...durum, baslik: "" }}
            onYanit={onYanit}
          />
        );
      const ici = (
        <AdaSor
          sor={sor}
          hal={hal}
          ekler={{ ...hazir, listeler: ekListeleri }}
          baskasi={baskasi && yazilar(ceviriler[dil], baskasi).baslik}
          onSohbet={sohbeteGit}
          onKapat={sormayiKapat}
        />
      );
      return { olcu: SORMA_KUTUSU, ici };
    }
    if (sesliHal) {
      const ici = (
        <SesliIci
          hal={sesliHal}
          karakter={ayar.karakter}
          ajan={AJAN_ADLARI[sor.ajan].ad}
          onSustur={sesli.sustur}
        />
      );
      return { olcu: sesliKutusu(sesliHal), ici };
    }
    if (bildirim) {
      return {
        olcu: { acik: false, genislik: BILDIRIM_GENISLIK, tur: "bildirim" as const },
        ici: <BildirimKarti bildirim={bildirim} onKapat={ekler.bildirimiKapat} />,
      };
    }
    if (!gorunen) {
      return null;
    }
    // A chat is named after its first question; who asked from here is waiting for the last.
    // What was only added to the work meanwhile is not what it is at.
    const sonSoru =
      "baslik" in gorunen
        ? gorunen.oturum === sor.oturum
          ? (sor.is?.soz ?? sor.soru)
          : gorunen.oturum === yan.oturum
            ? yan.soru
            : null
        : null;
    const ozellikler = {
      ...ortak,
      icerik: "baslik" in gorunen && sonSoru !== null ? { ...gorunen, baslik: sonSoru } : gorunen,
      acik: uzerinde.acik,
      serit,
      onYanit: (karar: "allow_once" | "deny") => yanitla(gorunen, karar),
      onSor: () => setSoruluyor(true),
      ekler: ekListeleri
        .filter(({ ad }) => ad !== "hazir")
        .map(({ ad, etiket }) => ({
          ad: etiket,
          onAc: () => {
            setIstenenListe(ad);
            setSoruluyor(true);
          },
        })),
    };
    return { olcu: adaKutusu(ozellikler), ici: <AdaIci {...ozellikler} /> };
  };
  const cizilen = ciz();
  if (!cizilen) {
    return null;
  }
  const { olcu, ici } = cizilen;
  const mikrofonluOlcu =
    mikrofon && !olcu.acik && !("serit" in olcu && olcu.serit) && olcu.tur !== "bildirim"
      ? { ...olcu, genislik: olcu.genislik + mikrofonYeri(mikrofon) }
      : olcu;
  const kendisi = !soruluyor && sesliHal === null && bildirim === null;
  return (
    <DilBaglami value={dil}>
      <div
        ref={alan}
        className={kendisi && kapaniyor ? "ada-alan kapaniyor" : "ada-alan"}
        onPointerEnter={kendisi ? uzerinde.gel : undefined}
        onPointerLeave={uzerinde.git}
        onPointerMove={(olay) => {
          const { left, width } = olay.currentTarget.getBoundingClientRect();
          const yan = ((olay.clientX - left) / width) * 2 - 1;
          olay.currentTarget.style.setProperty("--ada-bakis", `${yan * EN_COK_BAKIS}deg`);
        }}
      >
        <MikrofonBaglami value={mikrofon}>
          <Kutu {...mikrofonluOlcu}>{ici}</Kutu>
        </MikrofonBaglami>
      </div>
    </DilBaglami>
  );
}

/**
 * Keeps "heard" on the island while the work it began is on its way there: between the two nothing
 * would be shown, and the island would go and come back.
 */
function useDuyduKalir(
  hal: SesliHal | null,
  bos: boolean,
): Exclude<SesliHal, { tur: "yok" }> | null {
  const simdiki = hal === null || hal.tur === "yok" ? null : hal;
  const [kalan, setKalan] = useState<string | null>(null);
  const duyulan = simdiki?.tur === "duydu" ? simdiki.metin : null;
  useEffect(() => {
    if (duyulan !== null) {
      setKalan(duyulan);
    } else if (kalan !== null) {
      const zaman = setTimeout(() => setKalan(null), DUYDU_KALIR_MS);
      return () => clearTimeout(zaman);
    }
  }, [duyulan, kalan]);
  return simdiki ?? (bos && kalan !== null ? { tur: "duydu", metin: kalan } : null);
}

const YOK: AdaIcerigi = { tur: "yok" };

/** What there is to tell besides that somebody works; the same one keeps its name. */
function haberi(icerik: AdaIcerigi): string | null {
  switch (icerik.tur) {
    case "izin":
      return `izin ${icerik.istek.kimlik}`;
    case "cevap":
      return `cevap ${icerik.oturum} ${icerik.anMs}`;
    case "bitti":
    case "hata":
      return `${icerik.tur} ${icerik.oturum}`;
    default:
      return null;
  }
}

/**
 * Whether the island stays away: sent off, it shows no work that goes on, nor what stood there
 * already. What is new since then brings it back.
 */
function useUzakta(cekildi: boolean, icerik: AdaIcerigi): boolean {
  const haber = haberi(icerik);
  const [once, setOnce] = useState<{ cekildi: boolean; haber: string | null }>({
    cekildi: false,
    haber: null,
  });
  if (once.cekildi !== cekildi) {
    setOnce({ cekildi, haber });
  }
  const eski = once.cekildi === cekildi ? once.haber : haber;
  return cekildi && icerik.tur !== "bosta" && (haber === null || haber === eski);
}

/** Tells the core in which chats nothing more is to be asked, and where it is again. */
function useSormaz(
  cekirdek: AdaCekirdegi,
  sormaz: boolean,
  konusulan: readonly (string | null)[],
  oturumlar: readonly SessionSummary[],
): void {
  const soylenen = useRef<ReadonlySet<string>>(new Set());
  useEffect(() => {
    const soyle = (session_id: string, on: boolean) => {
      cekirdek.istek({ method: "ask_nothing", params: { session_id, on } }).catch((hata) => {
        console.error("phoenix: the chat was not told what may be done unasked", hata);
      });
    };
    if (!sormaz) {
      for (const kimlik of soylenen.current) {
        soyle(kimlik, false);
      }
      soylenen.current = new Set();
      return;
    }
    // One that was only written in so far is told once the user speaks in it.
    const yeniler = konusulan.filter(
      (kimlik): kimlik is string =>
        kimlik !== null &&
        !soylenen.current.has(kimlik) &&
        oturumlar.some(({ session_id, spoken }) => session_id === kimlik && spoken === true),
    );
    for (const kimlik of yeniler) {
      soyle(kimlik, true);
    }
    soylenen.current = new Set([...soylenen.current, ...yeniler]);
  });
}

/** What Phoenix says of a permission it needs. */
function sesliIzin({ kimlik, arac, adim, yikici }: AdaIstegi): SesliIzin {
  const is = adim ? "program" : komutMu(arac) ? "komut" : dosyaYazarMi(arac) ? "dosya" : "baska";
  // What a step does stands on its card and is said; what a command deletes does not come back.
  return { kimlik, is, oge: adim?.oge ?? null, riskli: yikici, elle: yikici && !adim };
}

interface Secimler {
  ayar: AdaAyari;
  sesli: SesliAyari;
  dil: Dil;
  azHareket: boolean;
}

/** The user's choices, read again whenever the main window saves one or this one asks for it. */
function useSecimler(): Secimler & { yenile: () => void } {
  const oku = (dil = baslangicDili(navigator.languages)) => ({
    ayar: kayitliAda(),
    sesli: kayitliSesli(dil),
    dil,
    secilenAz: kayitliGorunum().azHareket,
  });
  const [secimler, setSecimler] = useState(oku);
  const sistemAz = useSistemAzHareket();
  const yenile = () => setSecimler(oku());
  useEffect(() => {
    window.addEventListener("storage", yenile);
    return () => window.removeEventListener("storage", yenile);
  });
  return { ...secimler, azHareket: secimler.secilenAz ?? sistemAz, yenile };
}

/** The sessions and what happened in those that run. */
function useOturumlar(cekirdek: AdaCekirdegi) {
  const [oturumlar, setOturumlar] = useState<SessionSummary[]>([]);
  const [olaylar, setOlaylar] = useState<ReadonlyMap<string, readonly Event[]>>(new Map());
  const taninanlar = useRef<ReadonlySet<string>>(new Set());

  const yenile = useCallback(async () => {
    const cevap = await cekirdek.istek({ method: "list_sessions" });
    const liste = cevap.type === "sessions" ? cevap.sessions : [];
    // One that did not run then is not known to run now: its work would not be shown.
    taninanlar.current = new Set(
      liste.flatMap((oturum) =>
        oturum.title && oturum.cwd && oturum.running ? [oturum.session_id] : [],
      ),
    );
    setOturumlar(liste);
    return liste;
  }, [cekirdek]);

  useEffect(() => {
    const birak = cekirdek.olaylariDinle((olay) => {
      setOlaylar((onceki) => olayEkle(onceki, olay));
      if (
        (olay.type === "session_started" || olay.type === "user_message") &&
        !taninanlar.current.has(olay.session_id)
      ) {
        void yenile();
      }
    });
    cekirdek
      .baslat()
      .then(yenile)
      .then((liste) =>
        Promise.all(
          liste
            .filter((oturum) => oturum.running)
            .map((oturum) => cekirdek.olaylariTamamla(oturum.session_id)),
        ),
      )
      .catch((hata: unknown) => {
        console.error("phoenix: the island could not reach the core", hata);
      });
    return birak;
  }, [cekirdek, yenile]);

  return { oturumlar, olaylar };
}

/** Keeps the last content on the screen while it slides away. */
function useKapanis(icerik: AdaIcerigi, azHareket: boolean) {
  const [son, setSon] = useState<Gorunen | null>(null);
  const yok = icerik.tur === "yok";
  // biome-ignore lint/correctness/useExhaustiveDependencies: the content is new at every drawing; its kind is what counts
  useEffect(() => {
    if (icerik.tur !== "yok") {
      setSon(icerik);
      return;
    }
    const zaman = setTimeout(() => setSon(null), azHareket ? 0 : KAPANMA_MS);
    return () => clearTimeout(zaman);
  }, [icerik.tur, azHareket]);
  return { gorunen: icerik.tur === "yok" ? son : icerik, kapaniyor: yok };
}

/** Whether the pointer is on the island, and has been long enough to open it. */
function useUzerinde(acilir: boolean, gorunur: boolean, kapaniyor: boolean) {
  const [geldi, setGeldi] = useState(false);
  // What goes away under the pointer is never told that the pointer left.
  if (geldi && !gorunur) {
    setGeldi(false);
  }
  const [acik, setAcik] = useState(false);
  // It goes as it stands: what slides away neither opens nor closes.
  const duruyor = kapaniyor && gorunur;
  useEffect(() => {
    if (duruyor) {
      return;
    }
    const zaman = setTimeout(() => setAcik(geldi && acilir), geldi ? ACILMA_MS : AYRILMA_MS);
    return () => clearTimeout(zaman);
  }, [geldi, acilir, duruyor]);
  return { geldi, acik, gel: () => setGeldi(true), git: () => setGeldi(false) };
}

function useSerit(bosta: boolean): boolean {
  const [serit, setSerit] = useState(false);
  useEffect(() => {
    if (bosta) {
      const zaman = setTimeout(() => setSerit(true), SERIT_MS);
      return () => clearTimeout(zaman);
    }
    setSerit(false);
  }, [bosta]);
  return bosta && serit;
}

interface Boyut {
  width: number;
  height: number;
}

/**
 * Keeps the window as large as the island: it grows before the island does and
 * shrinks after it, so nothing is cut off and nothing beside it is covered.
 */
function useYerlesim(
  alan: { current: HTMLElement | null },
  gorunur: boolean,
  dikkat: AdaDikkati,
  yerlestir: AdaKabugu["adaYerlestir"],
  azHareket: boolean,
): void {
  const simdiki = useRef<Boyut | null>(null);
  const hedef = useRef<Boyut | null>(null);
  const sonDikkat = useRef<AdaDikkati>("none");
  const zaman = useRef<ReturnType<typeof setTimeout>>(undefined);
  useLayoutEffect(() => {
    const ada = alan.current?.querySelector<HTMLElement>(".ada") ?? null;
    const yeni =
      gorunur && ada
        ? {
            // The width it goes to; on its way there it measures something else.
            width: Number.parseFloat(ada.style.width) + 2 * YAN_PAY,
            height: ada.offsetHeight + ALT_PAY,
          }
        : null;
    if (
      yeni?.width === hedef.current?.width &&
      yeni?.height === hedef.current?.height &&
      dikkat === sonDikkat.current
    ) {
      return;
    }
    hedef.current = yeni;
    sonDikkat.current = dikkat;
    const uygula = (boyut: Boyut | null) => {
      simdiki.current = boyut;
      yerlestir(boyut, dikkat).catch((hata: unknown) => {
        console.error("phoenix: the island could not be placed", hata);
      });
    };
    clearTimeout(zaman.current);
    const onceki = simdiki.current;
    if (!yeni || !onceki || azHareket) {
      uygula(yeni);
      return;
    }
    uygula({
      width: Math.max(yeni.width, onceki.width),
      height: Math.max(yeni.height, onceki.height),
    });
    zaman.current = setTimeout(() => uygula(yeni), YERLESME_MS);
  });
  useEffect(() => () => clearTimeout(zaman.current), []);
}
