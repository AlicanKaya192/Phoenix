import { useCallback, useEffect, useState } from "react";
import { IkincilDugme } from "../../ortak/Dugme";
import type { Istemci } from "../../protokol/istemci";
import type { BoardCard } from "../../protokol/uretilen/BoardCard";
import type { BoardReply } from "../../protokol/uretilen/BoardReply";
import type { BoardRequest } from "../../protokol/uretilen/BoardRequest";
import type { SessionSummary } from "../../protokol/uretilen/SessionSummary";
import type { OdaAjani } from "../odaDurumu";
import type { BaslatilabilirAjanlar } from "./BaslatPaneli";
import { hataMetni } from "./hataMetni";
import { usePanoMetinleri } from "./metinler";
import { PanoSekmesi } from "./PanoSekmesi";
import { kartOturumu } from "./panoDurumu";
import "./pano.css";

interface CanliPanoProps {
  cekirdek: Pick<Istemci, "istek">;
  /** `null` where there is no project: no folder was picked, or the chat has none. */
  klasor: string | null;
  proje: string | null;
  /** The agents running now, by their events. */
  calisanlar: readonly OdaAjani[];
  oturumlar: readonly SessionSummary[];
  onListeyiYenile: () => Promise<unknown>;
  onOturumuAc?: (kimlik: string) => void;
}

/** The task board of a project, kept by the core. */
export function CanliPano({
  cekirdek,
  klasor,
  proje,
  calisanlar,
  oturumlar,
  onListeyiYenile,
  onOturumuAc,
}: CanliPanoProps) {
  const m = usePanoMetinleri();
  const [kartlar, setKartlar] = useState<BoardCard[] | null>(null);
  const [okunamadi, setOkunamadi] = useState(false);
  const [ajanlar, setAjanlar] = useState<BaslatilabilirAjanlar | null>(null);

  const iste = useCallback(
    async (request: BoardRequest): Promise<BoardReply> => {
      const cevap = await cekirdek.istek({ method: "board", params: { request } });
      if (cevap.type !== "board") {
        throw new TypeError(`the board was asked for, ${cevap.type} came`);
      }
      const { reply } = cevap;
      if (reply.kind === "cards" || reply.kind === "started") {
        setKartlar(reply.cards);
      }
      return reply;
    },
    [cekirdek],
  );

  const oku = useCallback(async () => {
    if (klasor === null) {
      return;
    }
    setOkunamadi(false);
    try {
      await iste({ kind: "cards", folder: klasor });
    } catch (hata) {
      // Only what the core or the connection said; anything else is thrown on.
      hataMetni(hata, m);
      setOkunamadi(true);
    }
  }, [iste, klasor, m]);

  useEffect(() => {
    void oku();
  }, [oku]);

  const ajanlariOku = async () => {
    try {
      const [durum, tanimlar] = await Promise.all([
        cekirdek.istek({ method: "agent_status" }),
        cekirdek.istek({ method: "get_agent_definitions" }),
      ]);
      setAjanlar({
        raporlar: durum.type === "agent_status" ? durum.agents : [],
        tanimlar: tanimlar.type === "agent_definitions" ? tanimlar.definitions : [],
      });
    } catch (hata) {
      hataMetni(hata, m);
      setAjanlar({ raporlar: [], tanimlar: [] });
    }
  };

  if (klasor === null) {
    return <p className="help pan-durum">{m.projeYok}</p>;
  }
  if (kartlar === null) {
    return okunamadi ? (
      <div className="pan-durum" role="alert">
        <p className="help">{m.okunamadi}</p>
        <IkincilDugme simge="yenile" onClick={() => void oku()}>
          {m.yenidenDene}
        </IkincilDugme>
      </div>
    ) : (
      <p className="help pan-durum" role="status">
        {m.okunuyor}
      </p>
    );
  }
  return (
    <PanoSekmesi
      cekirdek={cekirdek}
      proje={proje ?? klasor}
      klasor={klasor}
      kartlar={kartlar}
      oturumu={(kart) => kartOturumu(kart, calisanlar, oturumlar)}
      ajanlar={ajanlar}
      iste={iste}
      onBaslatildi={() => void onListeyiYenile()}
      onAjanlariOku={() => void ajanlariOku()}
      onOturumuAc={onOturumuAc}
    />
  );
}
