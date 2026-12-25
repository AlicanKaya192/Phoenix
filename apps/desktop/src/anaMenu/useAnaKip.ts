import { useEffect, useLayoutEffect, useState } from "react";
import type { useProjesiz } from "../projesiz/useProjesiz";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import { type AnaKip, kayitliKip, kipiKaydet } from "./kip";

interface AnaKipGirdisi {
  /** What the list knows of a session; `null` while it is not on it. */
  bul: (kimlik: string) => SessionSummary | null;
  /** The page a new session starts from is there. */
  yeniOturumda: boolean;
  projesiz: ReturnType<typeof useProjesiz>;
}

interface AnaKipDurumu {
  kip: AnaKip;
  sec: (kip: AnaKip) => void;
  /** Turns the switch to where a session that was just opened stands. */
  uy: (kimlik: string) => void;
  /** Whether the sidebar lists the session. */
  listelenir: (oturum: SessionSummary) => boolean;
}

/** Where a session stands; `null` until its folder is known, which says whether it is a project. */
function oturumunKipi({ scratch, cwd }: SessionSummary): AnaKip | null {
  if (scratch) {
    return "sohbet";
  }
  return cwd === "" ? null : "kod";
}

/** The sidebar's switch, kept between starts. Among the chats a new session has no project. */
export function useAnaKip({ bul, yeniOturumda, projesiz }: AnaKipGirdisi): AnaKipDurumu {
  const [kip, setKip] = useState(kayitliKip);
  // The last session opened, until the switch stands where it is.
  const [uyulacak, setUyulacak] = useState<string | null>(null);
  const uyulan = uyulacak === null ? null : bul(uyulacak);
  const hedef = uyulan && oturumunKipi(uyulan);

  useEffect(() => {
    if (kip !== kayitliKip()) {
      kipiKaydet(kip);
    }
  }, [kip]);

  useLayoutEffect(() => {
    if (hedef) {
      setKip(hedef);
      setUyulacak(null);
    }
  }, [hedef]);

  const { acik: projesizAcik, ac: projesizAc } = projesiz;
  const projesizOlmali = kip === "sohbet" && yeniOturumda && !projesizAcik;
  useLayoutEffect(() => {
    if (projesizOlmali) {
      projesizAc();
    }
  }, [projesizOlmali, projesizAc]);

  return {
    kip,
    sec: (yeni) => {
      setKip(yeni);
      setUyulacak(null);
      if (yeni === "kod") {
        projesiz.kapat();
      }
    },
    uy: setUyulacak,
    listelenir: (oturum) => kip === "kod" || oturumunKipi(oturum) !== "kod",
  };
}
