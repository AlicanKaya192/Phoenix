import { useEffect, useState } from "react";
import { IkincilDugme } from "../ortak/Dugme";
import { useKilitler } from "../politika/kilitler";
import type { Istemci } from "../protokol/istemci";
import type { TriggerRequest } from "../protokol/uretilen/TriggerRequest";
import { GirisKapisi, type GorevAdi } from "./GirisKapisi";
import { GitHubKapisi } from "./GitHubKapisi";
import { KaliciTalimatlar } from "./KaliciTalimatlar";
import { Kancalar } from "./Kancalar";
import { useTetikMetinleri } from "./metinler";
import { useTetikler } from "./useTetikler";
import "../rutin/rutin.css";
import "./tetik.css";

interface TetikleyicilerProps {
  cekirdek: Pick<Istemci, "istek">;
  /** The folders of the projects Phoenix knows. */
  projeler: readonly string[];
  /** The project that is open. */
  proje: string | null;
  onKlasorSec?: () => Promise<string | null>;
  simdi?: () => Date;
  /** The dialog the design's sample shows open. */
  ilkPencere?: "kanca" | "uyari";
}

/** What sets work off beside the clock: all of it off until the user turns it on. */
export function Tetikleyiciler({
  cekirdek,
  projeler,
  proje,
  onKlasorSec,
  simdi = () => new Date(),
  ilkPencere,
}: TetikleyicilerProps) {
  const m = useTetikMetinleri();
  const { tetikleyici: kilit } = useKilitler();
  const { liste, okunamadi, iste, yenile } = useTetikler(cekirdek, true);
  const gorevler = useGorevler(cekirdek);
  const [bekliyor, setBekliyor] = useState(false);
  const [sorun, setSorun] = useState<string | null>(null);

  const onIste = async (istek: TriggerRequest): Promise<string | null> => {
    setBekliyor(true);
    const cevap = await iste(istek);
    setBekliyor(false);
    const neden =
      cevap === null ? m.olmadi : cevap.kind === "refused" ? m.redler[cevap.refusal] : null;
    setSorun(neden);
    return neden;
  };
  const onKopyala = async () => {
    const cevap = await iste({ kind: "copy_key" });
    if (cevap?.kind !== "key") {
      setSorun(cevap?.kind === "refused" ? m.redler[cevap.refusal] : m.olmadi);
      return false;
    }
    await navigator.clipboard.writeText(cevap.value);
    return true;
  };

  if (liste === null) {
    return okunamadi ? (
      <div role="alert">
        <p className="help">{m.okunamadi}</p>
        <IkincilDugme simge="yenile" onClick={() => void yenile()}>
          {m.yenidenDene}
        </IkincilDugme>
      </div>
    ) : (
      <p className="help" role="status">
        {m.okunuyor}
      </p>
    );
  }
  const ortak = {
    kilit,
    bekliyor,
    onIste,
    proje: proje ?? "",
    projeler,
    onKlasorSec,
  };
  return (
    <>
      {sorun && (
        <p className="dos-engel" role="alert">
          {sorun}
        </p>
      )}
      <GirisKapisi
        kapi={liste.webhook}
        gorevler={gorevler}
        kilit={kilit}
        bekliyor={bekliyor}
        onIste={onIste}
        onKopyala={onKopyala}
        ilkUyari={ilkPencere === "uyari"}
      />
      <GitHubKapisi
        liste={liste}
        gorevler={gorevler}
        kilit={kilit}
        bekliyor={bekliyor}
        onIste={onIste}
      />
      <Kancalar liste={liste} {...ortak} ilkEkleme={ilkPencere === "kanca"} />
      <KaliciTalimatlar liste={liste} {...ortak} simdi={simdi()} />
    </>
  );
}

/** The scheduled tasks a request can start. */
function useGorevler(cekirdek: Pick<Istemci, "istek">): GorevAdi[] {
  const [gorevler, setGorevler] = useState<GorevAdi[]>([]);
  useEffect(() => {
    let gecerli = true;
    cekirdek
      .istek({ method: "routines", params: { request: { kind: "look" } } })
      .then((cevap) => {
        if (gecerli && cevap.type === "routines" && cevap.reply.kind === "listing") {
          setGorevler(
            cevap.reply.listing.routines.map(({ id, draft }) => ({ id, ad: draft.name })),
          );
        }
      })
      // The page then says that there is none to start.
      .catch(() => {});
    return () => {
      gecerli = false;
    };
  }, [cekirdek]);
  return gorevler;
}
