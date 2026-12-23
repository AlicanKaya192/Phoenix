import { useIlkOdak } from "../../ortak/pencereOdagi";
import { Simge } from "../../ortak/Simge";
import type { BoardCard } from "../../protokol/uretilen/BoardCard";
import { ajanAdi } from "../parcalar";
import { usePanoMetinleri } from "./metinler";
import { PanoPenceresi } from "./PanoPenceresi";
import type { KartOturumu } from "./panoDurumu";

interface SilmePenceresiProps {
  kart: BoardCard;
  oturum: KartOturumu | null;
  sorun: string | null;
  suruyor: boolean;
  onSil: () => void;
  onKapat: () => void;
}

/** Says what stays before a card is deleted: its worktree, its branch and its agent. */
export function SilmePenceresi({
  kart,
  oturum,
  sorun,
  suruyor,
  onSil,
  onKapat,
}: SilmePenceresiProps) {
  const m = usePanoMetinleri();
  const iptal = useIlkOdak<HTMLButtonElement>();
  const calisan = oturum && oturum.hal !== "durmus" ? oturum : null;
  return (
    <PanoPenceresi
      simge="cop"
      baslik={m.silinsinMi}
      sorun={sorun}
      suruyor={suruyor}
      onKapat={onKapat}
      iptalRef={iptal}
      onayDugmesi={
        <button type="button" className="btn2 dos-onay" disabled={suruyor} onClick={onSil}>
          {m.sil}
        </button>
      }
    >
      <div className="cmd pan-kesik" title={kart.title}>
        {kart.title}
      </div>
      {(kart.branch !== null || calisan) && (
        <div className="dos-olacaklar">
          {kart.branch !== null && (
            <div className="dos-olacak">
              <Simge ad="branch" boyut={14} />
              <span>
                {m.dalKalir.once} <span className="mono">{kart.branch}</span> {m.dalKalir.sonra}
              </span>
            </div>
          )}
          {calisan && (
            <div className="dos-olacak">
              <Simge ad="bot" boyut={14} />
              <span>{m.surdurur(ajanAdi(calisan.ajan, calisan.ad))}</span>
            </div>
          )}
        </div>
      )}
      <span className="help">{kart.branch === null ? m.yalnizKart : m.worktreeNotu}</span>
    </PanoPenceresi>
  );
}
