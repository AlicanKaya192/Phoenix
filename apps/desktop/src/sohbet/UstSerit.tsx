import type { ReactNode } from "react";
import { useDevirMetinleri } from "../devir/metinler";
import { AjanAvatari } from "../ortak/Avatar";
import type { AvatarTuru } from "../ortak/ajanlar";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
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
  /** Before the title: opens the sidebar where the panes took its place. */
  bas?: ReactNode;
  /** How many panes stand side by side; absent where there is nothing to put there. */
  duzen?: ReactNode;
  /** With more than one pane the control room stays, even while an empty one is focused. */
  bolmeli?: boolean;
  /** No room for the agents and the control room's name. */
  dar?: boolean;
}

/** The chat header. Its menu is drawn but not wired yet. */
export function UstSerit({
  baslik,
  dal,
  ajanlar,
  ek,
  onKontrolOdasi,
  onDevret,
  bas,
  duzen,
  bolmeli = false,
  dar = false,
}: UstSeritProps) {
  const m = useSohbetMetinleri();
  const devir = useDevirMetinleri();
  return (
    <header className="top">
      {bas}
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
      {ajanlar.length > 0 && !dar && (
        <span className="stack big">
          {ajanlar.map((ajan) => (
            <AjanAvatari key={ajan} tur={ajan} boyut={24} halka="var(--bg)" />
          ))}
        </span>
      )}
      {duzen}
      {dar ? (
        <SimgeDugmesi simge="grid" etiket={m.kontrolOdasi} onClick={onKontrolOdasi} />
      ) : (
        (ajanlar.length > 0 || bolmeli) && (
          <IkincilDugme simge="grid" onClick={onKontrolOdasi}>
            {m.kontrolOdasi}
          </IkincilDugme>
        )
      )}
    </header>
  );
}
