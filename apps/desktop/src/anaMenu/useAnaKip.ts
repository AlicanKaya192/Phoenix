import { useLayoutEffect, useState } from "react";
import type { useProjesiz } from "../projesiz/useProjesiz";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import type { AnaKip } from "./kip";
import { oturumunKipi, type Taraflar } from "./useTaraflar";

interface AnaKipGirdisi {
  taraflar: Taraflar;
  /** What the list knows of a session; `null` while it is not on it. */
  bul: (kimlik: string) => SessionSummary | null;
  /** The page a new session starts from is there. */
  yeniOturumda: boolean;
  projesiz: ReturnType<typeof useProjesiz>;
}

interface AnaKipDurumu {
  sec: (kip: AnaKip) => void;
  /** The side a session is to be opened on. One the list does not know yet moves there later. */
  yeri: (kimlik: string) => AnaKip;
  /** Whether the sidebar lists the session. */
  listelenir: (oturum: SessionSummary) => boolean;
}

/** The switch between the chats and the code. Among the chats a new session has no project. */
export function useAnaKip({ taraflar, bul, yeniOturumda, projesiz }: AnaKipGirdisi): AnaKipDurumu {
  const { kip, gec, tasi } = taraflar;
  // The last session opened, until it is known where it stands.
  const [bekleyen, setBekleyen] = useState<string | null>(null);
  const bulunan = bekleyen === null ? null : bul(bekleyen);
  const hedef = bulunan && oturumunKipi(bulunan);

  useLayoutEffect(() => {
    if (bekleyen !== null && hedef) {
      setBekleyen(null);
      if (hedef !== kip) {
        tasi(bekleyen, hedef);
      }
    }
  }, [bekleyen, hedef, kip, tasi]);

  const { acik: projesizAcik, ac: projesizAc, kapat: projesizKapat } = projesiz;
  const projesizOlmali = kip === "sohbet" && yeniOturumda;
  useLayoutEffect(() => {
    if (projesizOlmali && !projesizAcik) {
      projesizAc();
    } else if (kip === "kod" && projesizAcik) {
      projesizKapat();
    }
  }, [kip, projesizOlmali, projesizAcik, projesizAc, projesizKapat]);

  return {
    sec: (yeni) => {
      setBekleyen(null);
      gec(yeni);
    },
    yeri: (kimlik) => {
      const aday = bul(kimlik);
      const bilinen = aday && oturumunKipi(aday);
      setBekleyen(bilinen ? null : kimlik);
      return bilinen ?? kip;
    },
    listelenir: (oturum) => (oturumunKipi(oturum) ?? kip) === kip,
  };
}
