import { useEffect, useRef, useState } from "react";
import type { AdaSorDurumu, SorSorunu } from "../adaSor/useAdaSor";
import type { Dil } from "../dil/dil";
import type { SesHaberi, SesliKabuk } from "./kabuk";
import { ceviriler } from "./metinler";
import type { SesliAyari } from "./sesliAyari";
import { soylenenCevap } from "./sorulan";
import { soylenecek } from "./soylenecek";

/** Said again within this time, it goes on in the same chat. */
const SURER_MS = 10 * 60_000;
/** Long enough to read why it did not go. */
const SORUN_MS = 8_000;

/** What the island shows of the talk; the agent's work it shows as always. */
export type SesliHal =
  | { tur: "yok" }
  | { tur: "dinliyor" }
  /** It was understood so, and is on its way to the agent. */
  | { tur: "duydu"; metin: string }
  | { tur: "gitmedi"; neden: SorSorunu }
  | { tur: "konusuyor" };

type Kabuk = Pick<
  SesliKabuk,
  "kulagiDinle" | "kulagaSoyle" | "soyle" | "sus" | "sesiDinle" | "cevabiGoster"
>;

interface SesliGirdisi {
  /** Absent where Phoenix cannot be spoken to. */
  kabuk: Kabuk | undefined;
  sor: Pick<
    AdaSorDurumu,
    "sor" | "soru" | "yanit" | "suruyor" | "yaziliyor" | "yolda" | "sorun" | "sorulan" | "cevapla"
  >;
  ayar: SesliAyari;
  /** The language of what Phoenix adds to the agent's words. */
  arayuzDili: Dil;
  paylasimdaGizle: boolean;
  simdi: () => number;
}

const bildir = (hata: unknown) => {
  console.error("phoenix: speaking with the user failed", hata);
};

/**
 * Takes what the user says to the agent, and its answer back to them: aloud or in writing. The
 * voice only asks and tells; a permission is given by hand alone.
 */
export function useSesliSohbet({
  kabuk,
  sor,
  ayar,
  arayuzDili,
  paylasimdaGizle,
  simdi,
}: SesliGirdisi): {
  hal: SesliHal;
  /** The turn that began with the voice still runs. */
  suruyor: boolean;
  sustur: () => void;
} {
  const [dinliyor, setDinliyor] = useState(false);
  const [konusuyor, setKonusuyor] = useState(false);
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
  const sonMs = useRef(Number.NEGATIVE_INFINITY);

  const dinlemeyeBasla = useRef(() => {});
  const cevapVer = useRef((_metin: string) => {});
  const guncel = useRef({ sor, ayar });
  useEffect(() => {
    guncel.current = { sor, ayar };
    dinlemeyeBasla.current = () => {
      cevapBekler.current = false;
      setDinliyor(true);
      kabuk?.kulagaSoyle("open").catch(bildir);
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
    kabuk
      .kulagiDinle((haber) => {
        const { sor, ayar } = guncel.current;
        setDinliyor(haber.told === "called");
        if (haber.told === "called" && ayar.cevap === "sesli") {
          // Its models take a moment; by the answer it is ready.
          kabuk.soyle(null, ayar.ses, ayar.dil).catch(bildir);
        }
        if (haber.told === "wants" && sozluMu.current && sor.sorulan) {
          cevapVer.current(haber.text);
          return;
        }
        if (haber.told === "wants" && sor.sor(haber.text, simdi() - sonMs.current > SURER_MS)) {
          verilen.current = { harf: 0, bitti: false };
          dilsiz.current = false;
          sonMs.current = simdi();
          sozluMu.current = true;
          setSozlu(true);
        }
      })
      .catch(bildir);
    kabuk
      .sesiDinle(({ told }: SesHaberi) => {
        setKonusuyor(told === "speaking");
        if (told === "mute") {
          dilsiz.current = true;
        }
        if (told === "speaking" && cevaplanan.current) {
          cevapBekler.current = true;
        }
        // It would hear itself, and take it for the user.
        kabuk.kulagaSoyle(told === "speaking" ? "pause" : "resume").catch(bildir);
        if (told !== "speaking" && cevapBekler.current) {
          dinlemeyeBasla.current();
        }
      })
      .catch(bildir);
  }, [kabuk, simdi]);

  const { soru, yanit: yazilan, suruyor, yaziliyor, yolda, sorun, sorulan } = sor;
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
      const zaman = setTimeout(() => {
        sozluMu.current = false;
        setSozlu(false);
      }, SORUN_MS);
      return () => clearTimeout(zaman);
    }
  }, [gitmedi]);
  const surer = sozlu && sorun === null && (yolda || suruyor);
  useEffect(() => {
    const { harf, bitti: verildi } = verilen.current;
    if (!kabuk || !sozlu || yolda || verildi || soru === null) {
      return;
    }
    const bitti = !suruyor;
    sonMs.current = simdi();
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
    if (yaziyla || dilsiz.current) {
      verilen.current = { harf: yazilan.length, bitti };
      yaz();
      return;
    }
    const { metin, sonra } = soylenecek(yazilan, harf, !yaziliyor);
    verilen.current = { harf: sonra, bitti };
    if (metin !== "") {
      kabuk
        .soyle(metin, ayar.ses, ayar.dil)
        .then((soylenir) => {
          if (!soylenir) {
            // The user is to get the answer all the same.
            dilsiz.current = true;
            yaz();
          }
        })
        .catch(bildir);
    }
  }, [
    kabuk,
    sozlu,
    soru,
    yazilan,
    sorusu,
    suruyor,
    yaziliyor,
    yolda,
    yaziyla,
    ayar.ses,
    ayar.dil,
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
    kabuk
      .soyle(sorusu, ayar.ses, ayar.dil)
      .then((soylenir) => {
        if (!soylenir) {
          dinlemeyeBasla.current();
        }
      })
      .catch(bildir);
  }, [kabuk, sorulanKimlik, sorusu, yaziyla, ayar.ses, ayar.dil]);

  const hal: SesliHal = dinliyor
    ? { tur: "dinliyor" }
    : gitmedi
      ? { tur: "gitmedi", neden: sorun }
      : sozlu && yolda && soru !== null
        ? { tur: "duydu", metin: soru }
        : konusuyor
          ? { tur: "konusuyor" }
          : { tur: "yok" };
  return {
    hal,
    suruyor: surer,
    sustur: () => {
      verilen.current = { ...verilen.current, bitti: true };
      kabuk?.sus().catch(bildir);
    },
  };
}
