import { type KeyboardEvent, useId, useState } from "react";
import { useIlkOdak } from "../../ortak/pencereOdagi";
import type { BoardCard } from "../../protokol/uretilen/BoardCard";
import type { CardDraft } from "../../protokol/uretilen/CardDraft";
import { usePanoMetinleri } from "./metinler";
import { PanoPenceresi } from "./PanoPenceresi";

/** As the core counts them (`phoenix-protocol/src/board.rs`); past them it refuses. */
const EN_UZUN_BASLIK = 200;
const EN_UZUN_METIN = 20_000;
const EN_UZUN_ETIKET = 30;

interface KartDuzenleyiciProps {
  /** `null` for a new card. */
  kart: BoardCard | null;
  sorun: string | null;
  suruyor: boolean;
  onKaydet: (taslak: CardDraft) => void;
  onKapat: () => void;
}

/** Where a card is written; the design has the board, but not this dialog. */
export function KartDuzenleyici({ kart, sorun, suruyor, onKaydet, onKapat }: KartDuzenleyiciProps) {
  const m = usePanoMetinleri();
  const kimlik = useId();
  const ilk = useIlkOdak<HTMLInputElement>();
  const [title, setTitle] = useState(kart?.title ?? "");
  const [details, setDetails] = useState(kart?.details ?? "");
  const [label, setLabel] = useState(kart?.label ?? "");
  const eksik = title.trim() === "";
  const kaydet = () => {
    if (!eksik && !suruyor) {
      onKaydet({ title, details, label });
    }
  };
  const enterKaydeder = (olay: KeyboardEvent) => {
    // A word still being put together (Japanese, for one) is ended by Enter, not the card.
    if (olay.key === "Enter" && !olay.nativeEvent.isComposing) {
      olay.preventDefault();
      kaydet();
    }
  };
  return (
    <PanoPenceresi
      simge={kart ? "edit" : "plus"}
      baslik={kart ? m.kartiDuzenle : m.yeniKart}
      sorun={sorun}
      suruyor={suruyor}
      onKapat={onKapat}
      onayDugmesi={
        <button type="button" className="btn2 pri" disabled={eksik || suruyor} onClick={kaydet}>
          {kart ? m.kaydet : m.ekle}
        </button>
      }
    >
      <div className="pan-alan">
        <label className="flbl" htmlFor={`${kimlik}-baslik`}>
          {m.baslik}
        </label>
        <input
          ref={ilk}
          id={`${kimlik}-baslik`}
          className="inp"
          value={title}
          maxLength={EN_UZUN_BASLIK}
          onChange={(olay) => setTitle(olay.target.value)}
          onKeyDown={enterKaydeder}
        />
      </div>
      <div className="pan-alan">
        <label className="flbl" htmlFor={`${kimlik}-metin`}>
          {m.metin}
        </label>
        <textarea
          id={`${kimlik}-metin`}
          className="inp pan-yazi"
          value={details}
          maxLength={EN_UZUN_METIN}
          placeholder={m.metinIpucu}
          onChange={(olay) => setDetails(olay.target.value)}
          onKeyDown={(olay) => {
            if (olay.ctrlKey) {
              enterKaydeder(olay);
            }
          }}
        />
      </div>
      <div className="pan-alan">
        <label className="flbl" htmlFor={`${kimlik}-etiket`}>
          {m.etiket}
        </label>
        <input
          id={`${kimlik}-etiket`}
          className="inp"
          value={label}
          maxLength={EN_UZUN_ETIKET}
          placeholder={m.etiketIpucu}
          onChange={(olay) => setLabel(olay.target.value)}
          onKeyDown={enterKaydeder}
        />
      </div>
    </PanoPenceresi>
  );
}
