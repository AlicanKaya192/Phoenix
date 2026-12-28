import type { ReactNode } from "react";
import { useCanliMetinleri } from "../canli/metinler";
import { useDevirMetinleri } from "../devir/metinler";
import { IlerlemeCubugu } from "../ilerleme/IlerlemeCubugu";
import type { Oran } from "../ilerleme/oran";
import { VaultIsareti } from "../kayit/KayitSorusu";
import { useOnizlemeMetinleri } from "../onizleme/metinler";
import { AjanLogosu } from "../ortak/AjanLogosu";
import type { AjanTuru } from "../ortak/ajanlar";
import { IkincilDugme, SimgeDugmesi } from "../ortak/Dugme";
import { Simge } from "../ortak/Simge";
import { useSurukleme } from "../pencere/usePencere";
import { useTerminalMetinleri } from "../terminal/metinler";
import { useSohbetMetinleri } from "./metinler";
import { OturumMenusu, type OturumMenusuIslevleri } from "./OturumMenusu";

interface UstSeritProps {
  baslik: string;
  /** What the title's menu opens; without it the title is only read. */
  menu?: OturumMenusuIslevleri;
  /** The git branch of the session's folder; `null` outside a repository. */
  dal: string | null;
  /** Opens the chat's note in the vault; absent while it has none. */
  onNot?: () => void;
  /** The agents in the session; a new session shows none. */
  ajanlar: AjanTuru[];
  /** How far the agent is with what it does now; `null` where nobody can tell. */
  oran?: Oran | null;
  /** Shown before the agents, such as the sleep indicator of the sample data. */
  ek?: ReactNode;
  onKontrolOdasi?: () => void;
  /** Shows and hides the user's terminal; absent where the shell can open none. */
  terminal?: { acik: boolean; onDegistir: () => void };
  /** Shows and hides what the agent writes and runs right now; absent without a chat. */
  canli?: { acik: boolean; onDegistir: () => void };
  /** Shows and hides the page the agent works on; absent where there is none to show. */
  web?: { acik: boolean; onDegistir: () => void };
  /** Hands the session's work to another; absent where there is nothing to hand over. */
  onDevret?: () => void;
  /** Before the title: opens the sidebar where the panes took its place. */
  bas?: ReactNode;
  /** How many panes stand side by side; absent where there is nothing to put there. */
  duzen?: ReactNode;
  /** No room for the agents and the control room's name. */
  dar?: boolean;
  /** The session's agent is at work; the ember line shows it. */
  calisiyor?: boolean;
}

/** The chat header. */
export function UstSerit({
  baslik,
  menu,
  dal,
  onNot,
  ajanlar,
  oran = null,
  ek,
  onKontrolOdasi,
  terminal,
  canli,
  web,
  onDevret,
  bas,
  duzen,
  dar = false,
  calisiyor = false,
}: UstSeritProps) {
  const m = useSohbetMetinleri();
  const devir = useDevirMetinleri();
  const terminalMetni = useTerminalMetinleri();
  const canliMetni = useCanliMetinleri();
  const { onizleme } = useOnizlemeMetinleri();
  const surukleme = useSurukleme();
  return (
    <header className="top" {...surukleme} data-calisiyor={calisiyor || undefined}>
      {bas}
      <OturumMenusu baslik={baslik} islevler={menu} />
      {onNot && <VaultIsareti onAc={onNot} />}
      {dal && (
        <span className="meta mono">
          <Simge ad="branch" boyut={14} />
          <span>{dal}</span>
        </span>
      )}
      <span className="sp" />
      {oran && <IlerlemeCubugu oran={oran} />}
      {ek}
      {onDevret && (
        <IkincilDugme simge="devret" onClick={onDevret}>
          {devir.devret}
        </IkincilDugme>
      )}
      {ajanlar.length > 0 && !dar && (
        <span className="stack big">
          {ajanlar.map((ajan) => (
            <AjanLogosu key={ajan} tur={ajan} boyut={24} halka="var(--bg)" />
          ))}
        </span>
      )}
      {canli && (
        <button
          type="button"
          className={canli.acik ? "ibtn on" : "ibtn"}
          aria-label={canliMetni.ad}
          aria-pressed={canli.acik}
          title={canliMetni.ad}
          onClick={canli.onDegistir}
        >
          <Simge ad="kod" boyut={16} />
        </button>
      )}
      {web && (
        <button
          type="button"
          className={web.acik ? "ibtn on" : "ibtn"}
          aria-label={onizleme}
          aria-pressed={web.acik}
          title={onizleme}
          onClick={web.onDegistir}
        >
          <Simge ad="globe" boyut={16} />
        </button>
      )}
      {terminal && (
        <button
          type="button"
          className={terminal.acik ? "ibtn on" : "ibtn"}
          aria-label={terminalMetni.terminal}
          aria-pressed={terminal.acik}
          title={terminalMetni.terminal}
          onClick={terminal.onDegistir}
        >
          <Simge ad="term" boyut={16} />
        </button>
      )}
      {duzen}
      {dar ? (
        <SimgeDugmesi simge="grid" etiket={m.kontrolOdasi} onClick={onKontrolOdasi} />
      ) : (
        <IkincilDugme simge="grid" onClick={onKontrolOdasi}>
          {m.kontrolOdasi}
        </IkincilDugme>
      )}
    </header>
  );
}
