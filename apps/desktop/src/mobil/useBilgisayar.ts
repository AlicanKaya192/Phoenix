import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { olayEkle } from "../durum/olayEkle";
import { enYeniKotalar, type Kota } from "../kullanim/kota";
import type { AjanTuru } from "../ortak/ajanlar";
import type { AgentModel } from "../protokol/uretilen/AgentModel";
import type { AgentQuota } from "../protokol/uretilen/AgentQuota";
import type { Event } from "../protokol/uretilen/Event";
import type { PhoneAnswer } from "../protokol/uretilen/PhoneAnswer";
import type { PhoneCall } from "../protokol/uretilen/PhoneCall";
import type { PhoneRights } from "../protokol/uretilen/PhoneRights";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { type Hat, type MobilKabuk, telefonunAdi, telefonunElleriVar } from "./kabuk";
import { kayitlariBirlestir, sonSira } from "./kayitlar";

const YETKISIZ: PhoneRights = {
  writes: false,
  answers: false,
  used: false,
  reads_vault: false,
};
/** Several events in a row change the list once. */
const LISTE_BEKLER_MS = 400;
/** As `PHONE_PROTOCOL_VERSION` of the core. */
const SURUM = 3;

export interface Bilgisayar {
  /** `null` until the shell has told. */
  hat: Hat | null;
  ad: string | null;
  yetki: PhoneRights;
  /** `null` until the computer has told. */
  sohbetler: SessionSummary[] | null;
  kayitlar: ReadonlyMap<string, readonly Event[]>;
  kaydiGetir: (kimlik: string) => Promise<void>;
  cagir: (cagri: PhoneCall) => Promise<PhoneAnswer>;
  /** What each agent offers, once it was asked for. */
  modeller: ReadonlyMap<AjanTuru, AgentModel[]>;
  modelleriGetir: (ajan: AjanTuru) => Promise<void>;
  /** How much of each account is used, as its CLI has last said. */
  kotalar: ReadonlyMap<AjanTuru, Kota>;
  /** Has the CLIs asked again, which takes seconds. */
  kotalariSor: () => Promise<void>;
  /** Looks at the shell again, after a pairing or a farewell. */
  yenile: () => Promise<void>;
}

/** The paired computer as this phone sees it, for as long as the page is open. */
export function useBilgisayar(kabuk: MobilKabuk): Bilgisayar {
  const [hat, setHat] = useState<Hat | null>(null);
  const [ad, setAd] = useState<string | null>(null);
  const [yetki, setYetki] = useState(YETKISIZ);
  const [sohbetler, setSohbetler] = useState<SessionSummary[] | null>(null);
  const [kayitliKotalar, setKayitliKotalar] = useState<AgentQuota[]>([]);
  const [kayitlar, setKayitlar] = useState<ReadonlyMap<string, readonly Event[]>>(new Map());
  /** The records of now, for what is not drawn again with them. */
  const eldeki = useRef(kayitlar);
  eldeki.current = kayitlar;
  const listeSaati = useRef<ReturnType<typeof setTimeout>>(undefined);

  const [modeller, setModeller] = useState<ReadonlyMap<AjanTuru, AgentModel[]>>(new Map());
  const bilinenModeller = useRef(modeller);
  bilinenModeller.current = modeller;

  const cagir = kabuk.cagir;

  const modelleriGetir = useCallback(
    async (ajan: AjanTuru) => {
      if (bilinenModeller.current.has(ajan)) {
        return;
      }
      const cevap = await cagir({ do: "models", agent: ajan });
      if (cevap.kind === "models") {
        setModeller((once) => new Map(once).set(ajan, cevap.models));
      }
    },
    [cagir],
  );

  const kotalariGetir = useCallback(
    async (cagri: Extract<PhoneCall, { do: "quotas" | "ask_quotas" }>) => {
      const cevap = await cagir(cagri);
      if (cevap.kind === "quotas") {
        setKayitliKotalar(cevap.quotas);
      }
    },
    [cagir],
  );
  const kotalariSor = useCallback(
    () => kotalariGetir({ do: "ask_quotas", utc_offset_mins: -new Date().getTimezoneOffset() }),
    [kotalariGetir],
  );
  const kotalar = useMemo(() => {
    const ajanlar = new Map((sohbetler ?? []).map(({ session_id, agent }) => [session_id, agent]));
    return enYeniKotalar(kayitliKotalar, kayitlar, (oturum) => ajanlar.get(oturum) ?? null);
  }, [kayitliKotalar, kayitlar, sohbetler]);

  const kaydiGetir = useCallback(
    async (kimlik: string) => {
      const after_seq = sonSira(eldeki.current.get(kimlik) ?? []);
      const cevap = await cagir({ do: "record", session_id: kimlik, after_seq });
      if (cevap.kind === "record") {
        setKayitlar((once) =>
          new Map(once).set(kimlik, kayitlariBirlestir(once.get(kimlik) ?? [], cevap.events)),
        );
      }
    },
    [cagir],
  );

  const listeyiGetir = useCallback(async () => {
    const cevap = await cagir({ do: "chats" });
    if (cevap.kind !== "chats") {
      return;
    }
    setSohbetler(cevap.sessions);
    // A card may wait in any that runs; the others are read when they are opened.
    const suren = cevap.sessions.filter(({ running }) => running).map((it) => it.session_id);
    const bilinen = [...eldeki.current.keys()];
    const gorunen = new Set(cevap.sessions.map((it) => it.session_id));
    setKayitlar((once) => new Map([...once].filter(([kimlik]) => gorunen.has(kimlik))));
    const eksik = new Set([...suren, ...bilinen].filter((kimlik) => gorunen.has(kimlik)));
    await Promise.all([...eksik].map(kaydiGetir));
  }, [cagir, kaydiGetir]);

  const listeyiIste = useCallback(() => {
    clearTimeout(listeSaati.current);
    listeSaati.current = setTimeout(() => {
      listeyiGetir().catch((hata: unknown) => console.warn("phoenix: no list of chats", hata));
    }, LISTE_BEKLER_MS);
  }, [listeyiGetir]);

  const tanis = useCallback(async () => {
    const cevap = await cagir({
      do: "hello",
      version: SURUM,
      name: telefonunAdi(),
      hands: telefonunElleriVar(),
    });
    if (cevap.kind === "welcome") {
      setYetki(cevap.rights);
      setAd(cevap.computer);
    }
    await Promise.all([listeyiGetir(), kotalariGetir({ do: "quotas" })]);
  }, [cagir, listeyiGetir, kotalariGetir]);

  const hatDegisti = useCallback(
    (yeni: Hat) => {
      setHat(yeni);
      if (yeni === "connected") {
        tanis().catch((hata: unknown) => console.warn("phoenix: not introduced", hata));
      } else if (yeni === "not_paired" || yeni === "sent_away") {
        setModeller(new Map());
        setKayitliKotalar([]);
        setAd(null);
        setSohbetler(null);
        setKayitlar(new Map());
        setYetki(YETKISIZ);
      }
    },
    [tanis],
  );

  const yenile = useCallback(async () => {
    const { line, computer } = await kabuk.durum();
    setAd(computer);
    hatDegisti(line);
  }, [kabuk, hatDegisti]);

  useEffect(() => {
    let gecerli = true;
    let birak: (() => void) | undefined;
    const kur = async () => {
      const bitir = await kabuk.dinle((haber) => {
        if (haber.kind === "line") {
          hatDegisti(haber.state);
          return;
        }
        const { message } = haber;
        if (message.kind === "changed") {
          setYetki(message.rights);
          listeyiIste();
        } else if (message.kind === "happened") {
          const { event } = message;
          // One whose record is not here yet is read whole when it is needed.
          setKayitlar((once) => (once.has(event.session_id) ? olayEkle(once, event) : once));
          if (event.type !== "assistant_typing") {
            listeyiIste();
          }
        }
      });
      if (gecerli) {
        birak = bitir;
        await yenile();
      } else {
        bitir();
      }
    };
    kur().catch((hata: unknown) => console.error("phoenix: the shell does not answer", hata));
    // Android lets the line go while the app is not seen.
    const gorundu = () => {
      if (document.visibilityState === "visible") {
        void kabuk.uyandir();
      }
    };
    document.addEventListener("visibilitychange", gorundu);
    return () => {
      gecerli = false;
      birak?.();
      clearTimeout(listeSaati.current);
      document.removeEventListener("visibilitychange", gorundu);
    };
  }, [kabuk, hatDegisti, listeyiIste, yenile]);

  return {
    hat,
    ad,
    yetki,
    sohbetler,
    kayitlar,
    kaydiGetir,
    cagir,
    modeller,
    modelleriGetir,
    kotalar,
    kotalariSor,
    yenile,
  };
}
