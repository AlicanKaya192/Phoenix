import { useCallback, useEffect, useState } from "react";
import type { SessionSummary } from "../protokol/uretilen/SessionSummary";
import {
  bosDuzen,
  type Duzen,
  duzeniKaydet,
  geriYukle,
  ILK_DUZEN,
  kayitliDuzen,
  oturumAc,
  oturumuCikar,
  SOHBET_DUZENI,
} from "../yanYana/duzen";
import { type AnaKip, kayitliKip, kipiKaydet } from "./kip";

/** Higher than any pane among the code gets, so that a pane's number says which side it is on. */
const SOHBETIN_ILK_BOLMESI = 1_000_001;
const ILK_SOHBET_DUZENI = bosDuzen(SOHBETIN_ILK_BOLMESI);

interface Durum {
  kip: AnaKip;
  duzenler: Record<AnaKip, Duzen>;
}

type Degisim = Duzen | ((duzen: Duzen) => Duzen);

/** Chats and code, each with the panes it was left with. */
export interface Taraflar {
  kip: AnaKip;
  /** The panes of the side that is shown. */
  duzen: Duzen;
  /** Changes the panes of the side that is shown. */
  setDuzen: (yeni: Degisim) => void;
  /** Shows a side as it was left. */
  gec: (kip: AnaKip) => void;
  /** Shows a side with its panes changed. */
  ac: (kip: AnaKip, degistir: (duzen: Duzen) => Duzen) => void;
  /** For what is meant for one pane, or one session, whichever side it is on. */
  ikisinde: (degistir: (duzen: Duzen) => Duzen) => void;
  /** Moves a session that was opened before its side was known. */
  tasi: (oturum: string, kip: AnaKip) => void;
  /** Brings back the panes of the last time, and tells which sessions are in them. */
  geriYukle: (acilabilirler: readonly SessionSummary[]) => string[];
}

/** Where a session stands; `null` until its folder is known, which says whether it is a project. */
export function oturumunKipi({ scratch, cwd }: SessionSummary): AnaKip | null {
  if (scratch) {
    return "sohbet";
  }
  return cwd === "" ? null : "kod";
}

const oturumlari = ({ bolmeler }: Duzen) =>
  bolmeler.flatMap(({ oturum }) => (oturum === null ? [] : [oturum]));

/** What was kept of each side; both were one before they had panes of their own. */
function eskiDuzenler(acilabilirler: readonly SessionSummary[]): Record<AnaKip, Duzen> {
  const taraflari = new Map(acilabilirler.map((aday) => [aday.session_id, oturumunKipi(aday)]));
  const orada = (kip: AnaKip) => (oturum: string) => {
    const tarafi = taraflari.get(oturum);
    return tarafi !== undefined && (tarafi ?? kip) === kip;
  };
  const kod = kayitliDuzen();
  const ortaktaki = kod?.oturumlar.find((oturum) => oturum !== null && orada("sohbet")(oturum));
  const sohbet =
    kayitliDuzen(localStorage, SOHBET_DUZENI) ??
    (ortaktaki ? { oturumlar: [ortaktaki], odak: 0 } : null);
  return {
    kod: kod ? geriYukle(kod, orada("kod")) : ILK_DUZEN,
    sohbet: sohbet ? geriYukle(sohbet, orada("sohbet"), SOHBETIN_ILK_BOLMESI) : ILK_SOHBET_DUZENI,
  };
}

export function useTaraflar(okundu: boolean): Taraflar {
  const [{ kip, duzenler }, setDurum] = useState<Durum>(() => ({
    kip: kayitliKip(),
    duzenler: { sohbet: ILK_SOHBET_DUZENI, kod: ILK_DUZEN },
  }));

  useEffect(() => {
    if (kip !== kayitliKip()) {
      kipiKaydet(kip);
    }
  }, [kip]);
  const { kod, sohbet } = duzenler;
  useEffect(() => {
    if (okundu) {
      duzeniKaydet(kod);
    }
  }, [kod, okundu]);
  useEffect(() => {
    if (okundu) {
      duzeniKaydet(sohbet, localStorage, SOHBET_DUZENI);
    }
  }, [sohbet, okundu]);

  const ac = useCallback((yeni: AnaKip, degistir: (duzen: Duzen) => Duzen) => {
    setDurum((onceki) => ({
      kip: yeni,
      duzenler: { ...onceki.duzenler, [yeni]: degistir(onceki.duzenler[yeni]) },
    }));
  }, []);

  return {
    kip,
    duzen: duzenler[kip],
    setDuzen: useCallback((yeni) => {
      setDurum((onceki) => ({
        ...onceki,
        duzenler: {
          ...onceki.duzenler,
          [onceki.kip]: typeof yeni === "function" ? yeni(onceki.duzenler[onceki.kip]) : yeni,
        },
      }));
    }, []),
    gec: useCallback((yeni) => ac(yeni, (duzen) => duzen), [ac]),
    ac,
    ikisinde: useCallback((degistir) => {
      setDurum((onceki) => ({
        ...onceki,
        duzenler: {
          sohbet: degistir(onceki.duzenler.sohbet),
          kod: degistir(onceki.duzenler.kod),
        },
      }));
    }, []),
    tasi: useCallback((oturum, hedef) => {
      const birakilan = hedef === "kod" ? "sohbet" : "kod";
      setDurum(({ duzenler: { [birakilan]: eski, [hedef]: yeni } }) => ({
        kip: hedef,
        duzenler: {
          [birakilan]: oturumuCikar(eski, oturum),
          [hedef]: oturumAc(yeni, oturum),
        } as Record<AnaKip, Duzen>,
      }));
    }, []),
    geriYukle: useCallback((acilabilirler) => {
      const eski = eskiDuzenler(acilabilirler);
      // The user may have been quicker.
      setDurum((onceki) => ({
        ...onceki,
        duzenler: {
          kod: onceki.duzenler.kod === ILK_DUZEN ? eski.kod : onceki.duzenler.kod,
          sohbet:
            onceki.duzenler.sohbet === ILK_SOHBET_DUZENI ? eski.sohbet : onceki.duzenler.sohbet,
        },
      }));
      return [...oturumlari(eski.kod), ...oturumlari(eski.sohbet)];
    }, []),
  };
}
