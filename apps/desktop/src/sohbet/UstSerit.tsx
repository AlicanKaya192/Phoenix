import type { ReactNode } from "react";
import { useDevirMetinleri } from "../devir/metinler";
import { AjanAvatari } from "../ortak/Avatar";
import type { AvatarTuru } from "../ortak/ajanlar";
import { IkincilDugme } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useSohbetMetinleri } from "./metinler";

interface UstSeritProps {
  baslik: string;
  /** The session's git branch; nothing reports one yet outside the sample data. */
  dal: string | null;
  /** The agents in the session; a new session shows none and no control room. */
  ajanlar: AvatarTuru[];
  /** Shown before the agents, such as the sleep indicator of the sample data. */
  ek?: ReactNode;
  onKontrolOdasi?: () => void;
  /** Hands the session's work to another; absent where there is nothing to hand over. */
  onDevret?: () => void;
}

/** The chat header. Its menu is drawn but not wired yet. */
export function UstSerit({ baslik, dal, ajanlar, ek, onKontrolOdasi, onDevret }: UstSeritProps) {
  const m = useSohbetMetinleri();
  const devir = useDevirMetinleri();
  return (
    <header className="top">
      <button type="button" className="ttl">
        <span>{baslik}</span>
        <Simge ad="chev" boyut={14} />
      </button>
      {dal && (
        <span className="meta mono">
          <Simge ad="branch" boyut={14} />
          <span>{dal}</span>
        </span>
      )}
      <span className="sp" />
      {ek}
      {onDevret && (
        <IkincilDugme simge="devret" onClick={onDevret}>
          {devir.devret}
        </IkincilDugme>
      )}
      {ajanlar.length > 0 && (
        <>
          <span className="stack big">
            {ajanlar.map((ajan) => (
              <AjanAvatari key={ajan} tur={ajan} boyut={24} halka="var(--bg)" />
            ))}
          </span>
          <IkincilDugme simge="grid" onClick={onKontrolOdasi}>
            {m.kontrolOdasi}
          </IkincilDugme>
        </>
      )}
    </header>
  );
}
